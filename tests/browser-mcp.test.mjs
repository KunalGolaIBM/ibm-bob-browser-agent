import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import os from 'node:os';
import { resolve } from 'node:path';
import { mkdtemp, readFile, rm, symlink, unlink } from 'node:fs/promises';

const socketPath = resolve(os.tmpdir(), `ibm-bob-browser-test-${process.pid}.sock`);
process.env.BOB_BROWSER_BRIDGE_SOCKET = socketPath;
const { dispatchMcp, callExtension, writeResearchExport } = await import('../companion/browser-mcp.mjs');

test('MCP initialize and tools/list expose the first bidirectional browser tools', async () => {
  const init = await dispatchMcp({ jsonrpc: '2.0', id: 1, method: 'initialize' });
  assert.equal(init.result.serverInfo.name, 'ibm-bob-browser-agent');
  assert.ok(init.result.capabilities.tools);
  const listing = await dispatchMcp({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.deepEqual(listing.result.tools.map((tool) => tool.name), ['list_tabs', 'open_search', 'capture_screenshot', 'capture_image', 'read_video_transcript', 'read_page', 'inspect_elements', 'capture_page', 'get_captured_pages', 'export_research']);
});

test('Bob Shell profile exposes only read tools and rejects navigation/export tools', async () => {
  const previous = process.env.BOB_BROWSER_MCP_PROFILE;
  process.env.BOB_BROWSER_MCP_PROFILE = 'shell-read-only';
  try {
    const listing = await dispatchMcp({ jsonrpc: '2.0', id: 20, method: 'tools/list' });
    assert.deepEqual(listing.result.tools.map((tool) => tool.name), [
      'capture_screenshot', 'capture_image', 'read_video_transcript', 'read_page', 'inspect_elements', 'get_captured_pages',
    ]);
    const blocked = await dispatchMcp({ jsonrpc: '2.0', id: 21, method: 'tools/call', params: { name: 'open_search', arguments: { query: 'should not run' } } });
    assert.equal(blocked.result.isError, true);
    assert.match(blocked.result.content[0].text, /Unknown tool/);
  } finally {
    if (previous === undefined) delete process.env.BOB_BROWSER_MCP_PROFILE;
    else process.env.BOB_BROWSER_MCP_PROFILE = previous;
  }
});

test('MCP tool calls round-trip over the private companion socket', async () => {
  await unlink(socketPath).catch(() => {});
  const server = net.createServer((socket) => {
    let buffer = '';
    socket.setEncoding('utf8');
    socket.on('data', (chunk) => {
      buffer += chunk;
      const end = buffer.indexOf('\n');
      if (end < 0) return;
      const request = JSON.parse(buffer.slice(0, end));
      assert.equal(request.type, 'browser-call');
      assert.equal(request.tool, 'open_search');
      socket.end(`${JSON.stringify({ requestId: request.requestId, result: { tabId: 17, query: request.arguments.query } })}\n`);
    });
  });
  await new Promise((resolveListen, reject) => server.listen(socketPath, (error) => error ? reject(error) : resolveListen()));
  try {
    const response = await dispatchMcp({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'open_search', arguments: { query: 'MCP browser bridge' } } });
    assert.equal(response.result.structuredContent.tabId, 17);
    assert.match(response.result.content[0].text, /MCP browser bridge/);
  } finally {
    await new Promise((resolveClose) => server.close(resolveClose));
    await unlink(socketPath).catch(() => {});
  }
});

test('MCP unknown tools fail without contacting the extension', async () => {
  const response = await dispatchMcp({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'run_arbitrary_code', arguments: {} } });
  assert.equal(response.result.isError, true);
  assert.match(response.result.content[0].text, /Unknown tool/);
});

test('screenshot responses contain MCP image content and do not duplicate base64 in metadata', async () => {
  await unlink(socketPath).catch(() => {});
  const server = net.createServer((socket) => {
    let buffer = '';
    socket.setEncoding('utf8');
    socket.on('data', (chunk) => {
      buffer += chunk;
      const end = buffer.indexOf('\n');
      if (end < 0) return;
      const request = JSON.parse(buffer.slice(0, end));
      socket.end(`${JSON.stringify({ requestId: request.requestId, result: { mimeType: 'image/jpeg', data: 'aW1hZ2U=', title: 'Demo', url: 'https://example.test', capturedAt: '2026-12-01T00:00:00.000Z', captureType: 'visible-viewport' } })}\n`);
    });
  });
  await new Promise((resolveListen, reject) => server.listen(socketPath, (error) => error ? reject(error) : resolveListen()));
  try {
    const response = await dispatchMcp({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'capture_screenshot', arguments: {} } });
    assert.deepEqual(response.result.content[0], { type: 'image', data: 'aW1hZ2U=', mimeType: 'image/jpeg' });
    assert.equal(response.result.structuredContent.title, 'Demo');
    assert.equal(Object.hasOwn(response.result.structuredContent, 'data'), false);
  } finally {
    await new Promise((resolveClose) => server.close(resolveClose));
    await unlink(socketPath).catch(() => {});
  }
});

test('research export writes Markdown and JSON only inside the selected workspace folder', async () => {
  const originalCwd = process.cwd();
  const root = await mkdtemp(resolve(os.tmpdir(), `bob-research-export-${process.pid}-`));
  const outside = await mkdtemp(resolve(os.tmpdir(), `bob-research-outside-${process.pid}-`));
  process.chdir(root);
  const bundle = { format: 'ibm-bob-browser-agent-research', formatVersion: 1, exportedAt: '2026-12-01T00:00:00.000Z', conversationId: 'chat-1', title: 'Example research', messages: [{ role: 'user', text: 'Summarize this source.' }], sources: [{ title: 'Example', url: 'https://example.test', text: 'Captured page text' }] };
  try {
    await assert.rejects(() => writeResearchExport(bundle, { directory: '../outside', fileName: 'bad' }), /relative folder path/);
    await symlink(outside, resolve(root, 'linked'));
    await assert.rejects(() => writeResearchExport(bundle, { directory: 'linked/escape', fileName: 'bad' }), /real directories/);
    const receipt = await writeResearchExport(bundle, { directory: 'notes/exports', fileName: 'research-test' });
    assert.equal(receipt.sourceCount, 1);
    assert.match(await readFile(receipt.markdownPath, 'utf8'), /Captured page text/);
    assert.equal(JSON.parse(await readFile(receipt.jsonPath, 'utf8')).conversationId, 'chat-1');
    await assert.rejects(() => writeResearchExport(bundle, { directory: 'notes/exports', fileName: 'research-test' }), /already exists/);
  } finally {
    process.chdir(originalCwd);
    await rm(root, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});
