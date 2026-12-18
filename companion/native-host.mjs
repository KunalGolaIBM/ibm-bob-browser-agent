#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile, chmod, rename, unlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import { StreamableHttpMcpClient } from './mcp-client.mjs';
import { buildBobArguments, parseBobAnswer, parseBobStreamEvent, parseBobVersion } from './bob-cli.mjs';
import { buildBobPrompt } from './prompt.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(here, '..');
const envPath = resolve(projectRoot, '.env');
const dataDirectory = resolve(process.env.BOB_COMPANION_DATA_DIR || resolve(here, 'data'));
const sessionFile = resolve(dataDirectory, 'conversations.json');
const workspace = resolve(dataDirectory, 'workspace');
const isolatedBobHome = resolve(dataDirectory, 'bob-shell-home');
const browserToolsLicenseMarker = resolve(isolatedBobHome, '.license-accepted');
const MAX_FRAME_BYTES = 128 * 1024;
const MAX_NATIVE_MESSAGE_BYTES = 2 * 1024 * 1024;
const MAX_PAGE_CONTEXTS = 4;
const MAX_CONTEXT_PAGE_CHARS = 12_000;
const MAX_QUESTION_CHARS = 8_000;
const MAX_SAVED_MEMORY_CHARS = 12_000;
const MAX_OUTPUT_BYTES = 512 * 1024;
const MAX_HISTORY_TURNS = 8;
const MAX_HISTORY_CHARS = 32_000;
const REQUEST_TIMEOUT_MS = 150_000;
const MAX_CONCURRENT_JOBS = 1;
const JOBS = new Map();
const BOB_PROCESSES = new Map();
const CANCELLED_REQUESTS = new Set();
const MCP_CLIENTS = new Map();
const MCP_CLIENT_IDLE_TTL_MS = 10 * 60 * 1000;
const browserBridgeSocket = resolve(process.env.BOB_BROWSER_BRIDGE_SOCKET || resolve(dataDirectory, 'browser-bridge.sock'));
const browserBridgeReplies = new Map();
let browserBridgeServer;

function startBrowserBridge() {
  browserBridgeServer = net.createServer((socket) => {
    socket.setEncoding('utf8');
    let pending = '';
    socket.on('data', (chunk) => {
      pending += chunk;
      if (Buffer.byteLength(pending, 'utf8') > 64 * 1024) { socket.destroy(); return; }
      let newline;
      while ((newline = pending.indexOf('\n')) >= 0) {
        const line = pending.slice(0, newline); pending = pending.slice(newline + 1);
        void (async () => {
          let request;
          try { request = JSON.parse(line); } catch { socket.write(`${JSON.stringify({ error: 'Invalid bridge request.' })}\n`); return; }
          if (request?.type !== 'browser-call' || typeof request.requestId !== 'string' || !/^[a-zA-Z0-9._:-]{1,128}$/.test(request.requestId)) {
            socket.write(`${JSON.stringify({ error: 'Invalid bridge request.' })}\n`); return;
          }
          if (browserBridgeReplies.has(request.requestId)) { socket.write(`${JSON.stringify({ error: 'Duplicate request ID.' })}\n`); return; }
          const timer = setTimeout(() => {
            browserBridgeReplies.delete(request.requestId);
            socket.write(`${JSON.stringify({ requestId: request.requestId, error: 'The extension did not answer within 30 seconds. Keep its side panel open and retry.' })}\n`);
          }, 30_000);
          browserBridgeReplies.set(request.requestId, { socket, timer });
          writeFrame({ type: 'browser-command', requestId: request.requestId, tool: request.tool, arguments: request.arguments || {} });
        })();
      }
    });
  });
  browserBridgeServer.on('error', () => {});
  browserBridgeServer.listen(browserBridgeSocket, () => {
    void chmod(browserBridgeSocket, 0o600).catch(() => {});
  });
}

async function removeStaleBrowserBridgeSocket() {
  const listening = await new Promise((resolveListening) => {
    const probe = net.createConnection(browserBridgeSocket);
    probe.once('connect', () => { probe.destroy(); resolveListening(true); });
    probe.once('error', () => { probe.destroy(); resolveListening(false); });
  });
  if (!listening) await unlink(browserBridgeSocket).catch(() => {});
}

function handleBrowserResult(message) {
  if (typeof message?.requestId !== 'string') return;
  const pendingReply = browserBridgeReplies.get(message.requestId);
  if (!pendingReply) return;
  clearTimeout(pendingReply.timer);
  browserBridgeReplies.delete(message.requestId);
  if (!pendingReply.socket.destroyed) pendingReply.socket.write(`${JSON.stringify({ requestId: message.requestId, result: message.result, error: message.error })}\n`);
}

// A small dotenv-compatible parser: no shell expansion, command substitution, or logging.
async function loadLocalEnv(path) {
  let source;
  try { source = await readFile(path, 'utf8'); }
  catch (error) {
    if (error.code === 'ENOENT') return;
    throw new Error('Local companion .env could not be read.');
  }
  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const match = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    const [, key, rawValue] = match;
    if (Object.hasOwn(process.env, key)) continue;
    let value = rawValue.trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, '').trim();
    }
    process.env[key] = value;
  }
}

function writeFrame(value) {
  const body = Buffer.from(JSON.stringify(value), 'utf8');
  const header = Buffer.alloc(4);
  header.writeUInt32LE(body.length, 0);
  process.stdout.write(Buffer.concat([header, body]));
}

function readFrames(onFrame) {
  let pending = Buffer.alloc(0);
  let expected = null;
  process.stdin.on('data', (chunk) => {
    pending = Buffer.concat([pending, chunk]);
    while (true) {
      if (expected === null) {
        if (pending.length < 4) break;
        expected = pending.readUInt32LE(0);
        pending = pending.subarray(4);
        if (expected < 2 || expected > MAX_NATIVE_MESSAGE_BYTES) {
          writeFrame({ type: 'error', requestId: 'unknown', error: 'Message exceeds the local companion size limit.' });
          process.exitCode = 1;
          process.stdin.destroy();
          return;
        }
      }
      if (pending.length < expected) break;
      const frame = pending.subarray(0, expected);
      pending = pending.subarray(expected);
      expected = null;
      try { onFrame(JSON.parse(frame.toString('utf8'))); }
      catch { writeFrame({ type: 'error', requestId: 'unknown', error: 'Invalid message sent to the local companion.' }); }
    }
  });
}

function cleanString(value, maxLength) {
  return typeof value === 'string' ? value.slice(0, maxLength) : '';
}

function validRequest(message) {
  return message && typeof message === 'object' && !Array.isArray(message)
    && message.type === 'chat'
    && typeof message.requestId === 'string' && /^[a-zA-Z0-9._:-]{1,128}$/.test(message.requestId)
    && typeof message.conversationId === 'string' && /^[a-zA-Z0-9._:-]{1,128}$/.test(message.conversationId)
    && typeof message.text === 'string' && message.text.trim().length > 0;
}

async function readConversations() {
  try {
    const raw = await readFile(sessionFile, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    return {};
  }
}

async function saveConversations(conversations) {
  await mkdir(dirname(sessionFile), { recursive: true, mode: 0o700 });
  const temp = `${sessionFile}.${process.pid}.tmp`;
  await writeFile(temp, JSON.stringify(conversations), { mode: 0o600 });
  await chmod(temp, 0o600).catch(() => {});
  await rename(temp, sessionFile);
  await chmod(sessionFile, 0o600).catch(() => {});

}

function buildPrompt(question, pages, history, memory, browserTools = false) {
  const capturedPages = pages.slice(0, MAX_PAGE_CONTEXTS).map((page) => ({
    title: cleanString(page?.title, 1_000),
    url: cleanString(page?.url, 4_096),
    captured_at: cleanString(page?.capturedAt, 64),
    selected_text: cleanString(page?.selectedText, 4_000),
    visible_text: cleanString(page?.text, MAX_CONTEXT_PAGE_CHARS),
    headings: Array.isArray(page?.headings) ? page.headings.slice(0, 15).map((item) => ({ level: Number(item?.level) || 0, text: cleanString(item?.text, 140) })) : [],
    links: Array.isArray(page?.links) ? page.links.slice(0, 12).map((item) => ({ text: cleanString(item?.text, 100), url: cleanString(item?.url, 400) })) : [],
    tables: Array.isArray(page?.tables) ? page.tables.slice(0, 2).map((table) => ({
      caption: cleanString(table?.caption, 120),
      rows: Array.isArray(table?.rows) ? table.rows.slice(0, 5).map((row) => Array.isArray(row) ? row.slice(0, 5).map((cell) => cleanString(cell, 80)) : []) : [],
    })) : [],
    images: Array.isArray(page?.images) ? page.images.slice(0, 8).map((item) => ({ alt: cleanString(item?.alt, 120), src: cleanString(item?.src, 350), width: Number(item?.width) || 0, height: Number(item?.height) || 0 })) : [],
    videos: Array.isArray(page?.videos) ? page.videos.slice(0, 3).map((item) => ({
      title: cleanString(item?.title, 120), poster: cleanString(item?.poster, 350), duration_seconds: Number(item?.durationSeconds) || null,
      captions: Array.isArray(item?.captions) ? item.captions.slice(0, 2).map((track) => ({
        language: cleanString(track?.language, 16), label: cleanString(track?.label, 60),
        segments: Array.isArray(track?.segments) ? track.segments.slice(0, 60).map((segment) => ({ start_seconds: Number(segment?.start) || 0, text: cleanString(segment?.text, 350) })) : [],
      })) : [],
    })) : [],
    audio: Array.isArray(page?.audio) ? page.audio.slice(0, 3).map((item) => ({ title: cleanString(item?.title, 120), duration_seconds: Number(item?.durationSeconds) || null, captions_available: Boolean(item?.captionsAvailable) })) : [],
    deep_scan: Boolean(page?.deepScan),
    deep_scan_complete: page?.deepScan ? Boolean(page?.deepScanComplete) : null,
    scroll_height: Math.min(Number(page?.scrollHeight) || 0, 200_000),
  }));
  const context = {
    conversation_history: history.slice(-MAX_HISTORY_TURNS),
    captured_pages: capturedPages,
  };
  return buildBobPrompt(question, context, memory, { browserTools });
}

async function ensureBrowserMcpConfig() {
  const bobConfigDirectory = resolve(workspace, '.bob');
  await mkdir(bobConfigDirectory, { recursive: true, mode: 0o700 });
  await chmod(bobConfigDirectory, 0o700).catch(() => {});
  const config = {
    mcpServers: {
      ibm_bob_browser: {
        command: process.execPath,
        args: [resolve(here, 'browser-mcp.mjs')],
        cwd: projectRoot,
        env: {
          BOB_BROWSER_BRIDGE_SOCKET: browserBridgeSocket,
          BOB_BROWSER_MCP_PROFILE: 'shell-read-only',
        },
        disabled: false,
      },
    },
  };
  const configPath = resolve(bobConfigDirectory, 'mcp.json');
  await writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
  await chmod(configPath, 0o600).catch(() => {});
}

async function runBob(prompt, version, requestId, { browserTools = false } = {}) {
  const command = process.env.BOB_COMMAND || 'bob';
  let args;
  try {
    args = buildBobArguments(version, {
      maxCost: process.env.BOB_MAX_COST || '0.5',
      maxTurns: process.env.BOB_MAX_TURNS || '5',
      legacyMaxCoins: process.env.BOB_MAX_COINS || '0.5',
      teamId: process.env.BOB_TEAM_ID || '',
      browserTools,
    });
  } catch (error) { throw error; }
  if (CANCELLED_REQUESTS.has(requestId)) return { cancelled: true };
  if (browserTools && version?.major < 2) throw new Error('Browser tools require Bob Shell 2 or later.');
  let acceptLicense = false;
  const childEnv = Object.fromEntries(
    ['PATH', 'HOME', 'USER', 'LOGNAME', 'TMPDIR', 'LANG', 'LC_ALL', 'BOB_API_KEY', 'BOB_TEAM_ID']
      .filter((key) => process.env[key] !== undefined)
      .map((key) => [key, process.env[key]])
      .concat([['BOB_LOG_LEVEL', 'error']]),
  );
  if (browserTools) {
    await ensureBrowserMcpConfig();
    await mkdir(isolatedBobHome, { recursive: true, mode: 0o700 });
    await chmod(isolatedBobHome, 0o700).catch(() => {});
    childEnv.HOME = isolatedBobHome;
    try { await readFile(browserToolsLicenseMarker); }
    catch { acceptLicense = true; args.push('--accept-license'); }
  }
  return new Promise((resolveResult, reject) => {
    const child = spawn(command, args, {
      cwd: workspace,
      env: childEnv,
      stdio: ['pipe', 'pipe', 'ignore'],
      shell: false,
      windowsHide: true,
    });
    let stdout = '';
    let pendingLine = '';
    let settled = false;
    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error); else resolveResult(result);
    };
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      finish(new Error('Bob Shell request timed out.'));
    }, REQUEST_TIMEOUT_MS);
    BOB_PROCESSES.set(requestId, child);
    child.on('error', () => finish(new Error('Bob Shell could not be started. Check BOB_COMMAND and Bob Shell installation.')));
    child.stdout.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      stdout += text;
      if (Buffer.byteLength(stdout, 'utf8') > MAX_OUTPUT_BYTES) {
        child.kill('SIGTERM');
        finish(new Error('Bob Shell response exceeded the local output limit.'));
        return;
      }
      pendingLine += text;
      const lines = pendingLine.split(/\r?\n/);
      pendingLine = lines.pop() || '';
      for (const line of lines) {
        const event = parseBobStreamEvent(line);
        if (event?.delta) writeFrame({ type: 'delta', requestId, text: event.delta });
      }
    });
    child.on('close', async (code) => {
      BOB_PROCESSES.delete(requestId);
      if (CANCELLED_REQUESTS.has(requestId)) return finish(null, { cancelled: true });
      if (settled) return;
      if (code !== 0) return finish(new Error(`Bob Shell exited with status ${code ?? 'unknown'}. Check authentication, cost limits, and runtime setup.`));
      try {
        const answer = parseBobAnswer(stdout);
        if (browserTools && acceptLicense) {
          await writeFile(browserToolsLicenseMarker, 'IBM Bob Shell license accepted by the user.\n', { mode: 0o600 });
          await chmod(browserToolsLicenseMarker, 0o600).catch(() => {});
        }
        finish(null, { answer });
      } catch (error) { finish(error); }
    });
    child.stdin.on('error', () => {});
    // Bob Shell v2 accepts the task text via stdin for `bob run`; v1 reads
    // stdin after the empty --prompt switch. Do not place page text in argv.
    child.stdin.end(prompt, 'utf8');
  });
}

let bobCliVersionPromise;
let detectedBobCliVersion;
async function detectBobCliVersion() {
  if (detectedBobCliVersion) return detectedBobCliVersion;
  if (!bobCliVersionPromise) {
    bobCliVersionPromise = new Promise((resolveVersion, rejectVersion) => {
      const command = process.env.BOB_COMMAND || 'bob';
      const child = spawn(command, ['--version'], {
        env: Object.fromEntries(['PATH', 'HOME', 'USER', 'LOGNAME', 'TMPDIR', 'LANG', 'LC_ALL'].filter((key) => process.env[key] !== undefined).map((key) => [key, process.env[key]])),
        stdio: ['ignore', 'pipe', 'ignore'], shell: false, windowsHide: true,
      });
      let output = '';
      const timeout = setTimeout(() => { child.kill('SIGTERM'); rejectVersion(new Error('Bob Shell version check timed out.')); }, 8_000);
      child.stdout.on('data', (chunk) => { output += chunk.toString('utf8').slice(0, 1_000); });
      child.on('error', () => { clearTimeout(timeout); rejectVersion(new Error('Bob Shell could not be started. Check BOB_COMMAND and installation.')); });
      child.on('close', (code) => {
        clearTimeout(timeout);
        const version = code === 0 ? parseBobVersion(output) : null;
        if (version) resolveVersion(version);
        else rejectVersion(new Error('Could not determine Bob Shell version. Check `bob --version`.'));
      });
    });
    bobCliVersionPromise = bobCliVersionPromise.then((version) => {
      detectedBobCliVersion = version;
      return version;
    }).catch((error) => {
      bobCliVersionPromise = null;
      throw error;
    });
  }
  return bobCliVersionPromise;
}

async function handleChat(message) {
  const requestId = message.requestId;
  if (!validRequest(message)) {
    writeFrame({ type: 'error', requestId: cleanString(message?.requestId, 128) || 'unknown', error: 'Invalid chat request.' });
    return;
  }
  if (!process.env.BOB_API_KEY) {
    writeFrame({ type: 'error', requestId, error: 'BOB_API_KEY is missing. Add an Inference-scoped Bob Shell key to the local .env file.' });
    return;
  }
  if (JOBS.has(requestId)) {
    writeFrame({ type: 'error', requestId, error: 'A request with this ID is already running.' });
    return;
  }
  if (JOBS.size >= MAX_CONCURRENT_JOBS) {
    writeFrame({ type: 'error', requestId, error: 'Another Bob Shell request is already running. Try again when it finishes.' });
    return;
  }
  const userText = message.text.trim().slice(0, MAX_QUESTION_CHARS);
  const pages = Array.isArray(message.pages) ? message.pages.slice(0, MAX_PAGE_CONTEXTS) : [];
  const memory = typeof message.memory === 'string' ? message.memory.slice(0, MAX_SAVED_MEMORY_CHARS) : '';
  const totalInput = Buffer.byteLength(JSON.stringify({ text: userText, pages, memory }), 'utf8');
  if (totalInput > MAX_FRAME_BYTES - 2_048) {
    writeFrame({ type: 'error', requestId, error: 'Question and page context exceed the local request limit.' });
    return;
  }
  const job = (async () => {
    writeFrame({ type: 'status', requestId, state: 'started' });
    try {
      const conversations = await readConversations();
      const history = Array.isArray(conversations[message.conversationId]) ? conversations[message.conversationId] : [];
      const browserTools = message.browserTools === true;
      const prompt = buildPrompt(userText, pages, history, memory, browserTools);
      const bobVersion = await detectBobCliVersion();
      const result = await runBob(prompt, bobVersion, requestId, { browserTools });
      if (result.cancelled || CANCELLED_REQUESTS.has(requestId)) {
        writeFrame({ type: 'cancelled', requestId });
        return;
      }
      const nextHistory = [
        ...history,
        { role: 'user', text: userText },
        { role: 'assistant', text: result.answer.slice(0, 12_000) },
      ].slice(-MAX_HISTORY_TURNS * 2);
      const charCount = nextHistory.reduce((sum, item) => sum + cleanString(item.text, 12_000).length, 0);
      conversations[message.conversationId] = charCount <= MAX_HISTORY_CHARS ? nextHistory : nextHistory.slice(-4);
      await saveConversations(conversations);
      writeFrame({ type: 'answer', requestId, conversationId: message.conversationId, answer: result.answer });
    } catch (error) {
      // Never relay stderr, environment values, or raw process output to the extension.
      const safeError = error instanceof Error ? error.message : 'Bob Shell request failed.';
      writeFrame({ type: 'error', requestId, error: safeError });
    } finally {
      CANCELLED_REQUESTS.delete(requestId);
      BOB_PROCESSES.delete(requestId);
    }
  })();
  JOBS.set(requestId, job);
  try { await job; } finally { JOBS.delete(requestId); }
}

function handleCancel(message) {
  if (!validMcpRequestId(message)) return;
  const requestId = message.targetRequestId;
  if (typeof requestId !== 'string' || !JOBS.has(requestId)) return;
  CANCELLED_REQUESTS.add(requestId);
  const child = BOB_PROCESSES.get(requestId);
  if (child) child.kill('SIGTERM');
}

function validMcpRequestId(message) {
  return message && typeof message.requestId === 'string' && /^[a-zA-Z0-9._:-]{1,128}$/.test(message.requestId);
}

async function handleMcpConnect(message) {
  if (!validMcpRequestId(message)) return;
  try {
    if (MCP_CLIENTS.size >= 5) throw new Error('Close an existing MCP test connection before adding another.');
    const client = new StreamableHttpMcpClient(message.server);
    const initialized = await client.initialize();
    const tools = await client.listTools();
    const connectionId = crypto.randomUUID();
    retainMcpClient(connectionId, client);
    writeFrame({ type: 'mcp-tools', requestId: message.requestId, connectionId, serverInfo: initialized.serverInfo, protocolVersion: initialized.protocolVersion, tools });
  } catch (error) {
    writeFrame({ type: 'error', requestId: message.requestId, error: error instanceof Error ? error.message : 'MCP connection failed.' });
  }
}

function retainMcpClient(connectionId, client) {
  const previous = MCP_CLIENTS.get(connectionId);
  if (previous) clearTimeout(previous.expiryTimer);
  const entry = { client, expiryTimer: null };
  entry.expiryTimer = setTimeout(() => MCP_CLIENTS.delete(connectionId), MCP_CLIENT_IDLE_TTL_MS);
  entry.expiryTimer.unref?.();
  MCP_CLIENTS.set(connectionId, entry);
}

async function handleMcpCall(message) {
  if (!validMcpRequestId(message)) return;
  try {
    const entry = MCP_CLIENTS.get(message.connectionId);
    if (!entry) throw new Error('MCP connection expired. Test the connection again.');
    if (message.userApproved !== true) throw new Error('This MCP call needs explicit user approval.');
    retainMcpClient(message.connectionId, entry.client);
    const result = await entry.client.callTool(message.toolName, message.arguments, { userApproved: true });
    writeFrame({ type: 'mcp-result', requestId: message.requestId, result });
  } catch (error) {
    writeFrame({ type: 'error', requestId: message.requestId, error: error instanceof Error ? error.message : 'MCP tool call failed.' });
  }
}

function handleMcpDisconnect(message) {
  if (!validMcpRequestId(message)) return;
  const entry = MCP_CLIENTS.get(message.connectionId);
  if (entry) clearTimeout(entry.expiryTimer);
  const removed = MCP_CLIENTS.delete(message.connectionId);
  writeFrame({ type: 'mcp-disconnected', requestId: message.requestId, disconnected: removed });
}

async function main() {
  if (process.platform !== 'darwin') {
    writeFrame({ type: 'error', requestId: 'startup', error: 'This companion setup currently supports macOS Chrome only.' });
    return;
  }
  try {
    await loadLocalEnv(envPath);
    await mkdir(workspace, { recursive: true, mode: 0o700 });
    await chmod(workspace, 0o700).catch(() => {});
    await removeStaleBrowserBridgeSocket();
    startBrowserBridge();
  } catch {
    writeFrame({ type: 'error', requestId: 'startup', error: 'Local Bob companion initialization failed. Check file permissions and setup.' });
    return;
  }
  readFrames((message) => {
    if (message?.type === 'ping' && typeof message.requestId === 'string') {
      writeFrame({ type: 'status', requestId: message.requestId, state: 'ready' });
      return;
    }
    if (message?.type === 'mcp-connect') { void handleMcpConnect(message); return; }
    if (message?.type === 'mcp-call') { void handleMcpCall(message); return; }
    if (message?.type === 'mcp-disconnect') { handleMcpDisconnect(message); return; }
    if (message?.type === 'browser-result') { handleBrowserResult(message); return; }
    if (message?.type === 'cancel') { handleCancel(message); return; }
    void handleChat(message);
  });
}

main().catch(() => {
  writeFrame({ type: 'error', requestId: 'startup', error: 'Local Bob companion failed to start.' });
});

process.stdin.on('end', () => {
  browserBridgeServer?.close();
  void unlink(browserBridgeSocket).catch(() => {});
});

process.on('uncaughtException', () => {
  // Do not write diagnostics to stdout: Native Messaging stdout is the binary protocol.
  process.exitCode = 1;
});
