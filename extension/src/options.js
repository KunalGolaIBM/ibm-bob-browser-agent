import { normalizeConversationMode } from './conversation-context.js';
import { isValidBobHiveMemberId, prepareMcpToolArguments, redactMcpToolArguments } from './bobhive-args.js';
import { createBackup, mergeBackup, parseBackup } from './data-portability.js';
import { applyPreferences, normalizePreferences } from './preferences.js';

const status = document.querySelector('#settings-status');
const radios = [...document.querySelectorAll('input[name="conversation-mode"]')];
const autoFollow = document.querySelector('#auto-follow-pages');
const autoFollowAccess = document.querySelector('#auto-follow-access');
const includeCapturedPages = document.querySelector('#include-captured-pages');
const bobShellBrowserTools = document.querySelector('#bob-shell-browser-tools');
const browserToolsStatus = document.querySelector('#bob-shell-browser-tools-status');
const backupStatus = document.querySelector('#backup-status');
const mcpStatus = document.querySelector('#mcp-status');
const AUTO_PAGE_ACCESS = { permissions: ['tabs'], origins: ['http://*/*', 'https://*/*'] };
let mcpPort = null;
let mcpConnectionId = '';
let mcpTools = [];
let selectedMcpTool = null;
let pendingMcpArguments = null;
let mcpCredentials = { member: '', key: '' };
const mcpPending = new Map();

function getMcpPort() {
  if (mcpPort) return mcpPort;
  const port = chrome.runtime.connectNative('com.ibm.bob_browser_agent');
  mcpPort = port;
  port.onMessage.addListener((message) => {
    const pending = mcpPending.get(message?.requestId);
    if (!pending) return;
    if (message.type === 'mcp-tools' || message.type === 'mcp-result' || message.type === 'mcp-disconnected') {
      clearTimeout(pending.timeout);
      mcpPending.delete(message.requestId);
      pending.resolve(message);
    } else if (message.type === 'error') {
      clearTimeout(pending.timeout);
      mcpPending.delete(message.requestId);
      pending.reject(new Error(message.error || 'MCP operation failed.'));
    }
  });
  port.onDisconnect.addListener(() => {
    const message = chrome.runtime.lastError?.message || 'The local companion disconnected.';
    mcpPort = null;
    for (const [id, pending] of mcpPending) {
      clearTimeout(pending.timeout);
      mcpPending.delete(id);
      pending.reject(new Error(message));
    }
  });
  return port;
}

function sendMcp(message) {
  return new Promise((resolve, reject) => {
    const requestId = crypto.randomUUID();
    const timeout = setTimeout(() => {
      mcpPending.delete(requestId);
      reject(new Error('MCP request timed out.'));
    }, 60_000);
    mcpPending.set(requestId, { resolve, reject, timeout });
    try { getMcpPort().postMessage({ ...message, requestId }); }
    catch (error) { clearTimeout(timeout); mcpPending.delete(requestId); reject(error); }
  });
}

function showMcpTools(message) {
  mcpConnectionId = message.connectionId;
  mcpTools = message.tools || [];
  document.querySelector('#mcp-tools-section').hidden = false;
  document.querySelector('#mcp-server-title').textContent = `${message.serverInfo?.name || 'MCP server'} tools (${mcpTools.length})`;
  const listProjects = mcpTools.find((tool) => tool.name === 'list_projects');
  const registerMember = mcpTools.find((tool) => tool.name === 'register_member');
  const isBobHive = message.serverInfo?.name?.toLowerCase() === 'bobhive';
  document.querySelector('#bobhive-actions').hidden = !(isBobHive && listProjects);
  document.querySelector('#bobhive-registration').hidden = !(isBobHive && registerMember);
  const list = document.querySelector('#mcp-tool-list');
  list.replaceChildren();
  for (const tool of mcpTools) {
    const card = document.createElement('article');
    card.className = 'mcp-tool-card';
    const title = document.createElement('strong');
    title.textContent = tool.name;
    const description = document.createElement('p');
    description.textContent = tool.description || 'No description provided by this MCP server.';
    const schema = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Input schema';
    const schemaText = document.createElement('pre');
    schemaText.textContent = JSON.stringify(tool.inputSchema, null, 2);
    schema.append(summary, schemaText);
    const select = document.createElement('button');
    select.className = 'secondary-button';
    select.type = 'button';
    select.textContent = 'Prepare tool call';
    select.addEventListener('click', () => {
      selectMcpTool(tool);
    });
    card.append(title, description, schema, select);
    list.append(card);
  }
}

function selectMcpTool(tool) {
  selectedMcpTool = tool;
  document.querySelector('#mcp-selected-tool').textContent = `Run ${tool.name}`;
  document.querySelector('#mcp-selected-description').textContent = tool.description || '';
  document.querySelector('#mcp-arguments').value = '{}';
  document.querySelector('#mcp-result').hidden = true;
  document.querySelector('#mcp-call-panel').hidden = false;
}

function reviewMcpToolCall(tool, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    mcpStatus.textContent = 'Tool arguments must be a JSON object.';
    return;
  }
  selectedMcpTool = tool;
  pendingMcpArguments = prepareMcpToolArguments(tool, input, mcpCredentials);
  document.querySelector('#mcp-approval-description').textContent = `${tool.name}: ${tool.description || 'The server did not describe this tool.'} The server may read or change remote data.`;
  const previewArguments = redactMcpToolArguments(pendingMcpArguments);
  document.querySelector('#mcp-approval-arguments').textContent = JSON.stringify(previewArguments, null, 2);
  if (pendingMcpArguments.member_key) {
    document.querySelector('#mcp-approval-description').textContent += ' Your Bob Hive key will be sent with this approved call and is hidden in this preview.';
  }
  if (tool.name === 'register_member') {
    document.querySelector('#mcp-approval-description').textContent += ' This creates a Bob Hive member and returns a key. Registering an existing ID may rotate its key and invalidate the old one.';
  }
  document.querySelector('#mcp-approval-dialog').showModal();
}

document.querySelector('#bobhive-list-projects').addEventListener('click', () => {
  const tool = mcpTools.find((candidate) => candidate.name === 'list_projects');
  if (!tool || !mcpConnectionId) return;
  if (!mcpCredentials.member || !mcpCredentials.key) {
    mcpStatus.textContent = 'Enter your Bob Hive member and key, then connect again before listing your projects.';
    return;
  }
  reviewMcpToolCall(tool, {});
});

document.querySelector('#bobhive-register').addEventListener('click', () => {
  const tool = mcpTools.find((candidate) => candidate.name === 'register_member');
  const member = document.querySelector('#bobhive-register-id').value.trim();
  if (!tool || !mcpConnectionId) return;
  if (!isValidBobHiveMemberId(member)) {
    mcpStatus.textContent = 'Member IDs must be 1–40 characters using lowercase letters, numbers, hyphens, or underscores.';
    return;
  }
  reviewMcpToolCall(tool, { member });
});

document.querySelector('#mcp-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const name = document.querySelector('#mcp-name').value.trim() || 'MCP server';
  const url = document.querySelector('#mcp-url').value.trim();
  const member = document.querySelector('#bobhive-member').value.trim();
  const key = document.querySelector('#bobhive-key').value;
  const headersText = document.querySelector('#mcp-headers').value.trim();
  const button = document.querySelector('#mcp-connect');
  if (Boolean(member) !== Boolean(key)) {
    mcpStatus.textContent = 'Enter both the Bob Hive member and key, or leave both blank.';
    return;
  }
  mcpCredentials = { member: '', key: '' };
  button.disabled = true;
  mcpStatus.textContent = 'Connecting to the MCP server and discovering tools…';
  try {
    const headers = headersText ? JSON.parse(headersText) : {};
    if (!headers || typeof headers !== 'object' || Array.isArray(headers)) throw new Error('Additional headers must be a JSON object.');
    if (member) headers['x-bobhive-member'] = member;
    if (key) headers['x-bobhive-key'] = key;
    if (mcpConnectionId) await sendMcp({ type: 'mcp-disconnect', connectionId: mcpConnectionId }).catch(() => {});
    const response = await sendMcp({ type: 'mcp-connect', server: { name, type: 'streamable-http', url, headers } });
    mcpCredentials = { member, key };
    document.querySelector('#bobhive-key').value = '';
    document.querySelector('#bobhive-member').value = '';
    document.querySelector('#mcp-headers').value = '';
    await chrome.storage.local.set({ mcpServerProfile: { name, type: 'streamable-http', url } });
    showMcpTools(response);
    mcpStatus.textContent = `Connected to ${response.serverInfo?.name || name}. Credentials were not saved.`;
  } catch (error) {
    mcpStatus.textContent = `MCP connection failed: ${error.message}`;
  } finally { button.disabled = false; }
});

document.querySelector('#mcp-run-tool').addEventListener('click', () => {
  if (!selectedMcpTool || !mcpConnectionId) return;
  try {
    const input = JSON.parse(document.querySelector('#mcp-arguments').value || '{}');
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      mcpStatus.textContent = 'Tool arguments must be a JSON object.';
      return;
    }
    reviewMcpToolCall(selectedMcpTool, input);
  }
  catch { mcpStatus.textContent = 'Tool arguments must be valid JSON.'; return; }
});

document.querySelector('#mcp-cancel-call').addEventListener('click', () => {
  pendingMcpArguments = null;
  document.querySelector('#mcp-approval-dialog').close();
});

document.querySelector('#mcp-approve-call').addEventListener('click', async () => {
  if (!selectedMcpTool || !mcpConnectionId || !pendingMcpArguments) return;
  const approvedTool = selectedMcpTool;
  const approvedArguments = pendingMcpArguments;
  const approvedConnectionId = mcpConnectionId;
  const button = document.querySelector('#mcp-run-tool');
  button.disabled = true;
  document.querySelector('#mcp-approval-dialog').close();
  mcpStatus.textContent = `Running ${selectedMcpTool.name}…`;
  try {
    const response = await sendMcp({ type: 'mcp-call', connectionId: approvedConnectionId, toolName: approvedTool.name, arguments: approvedArguments, userApproved: true });
    const result = document.querySelector('#mcp-result');
    result.textContent = JSON.stringify(response.result, null, 2);
    result.hidden = false;
    mcpStatus.textContent = response.result?.isError
      ? 'The MCP tool returned an error result.'
      : approvedTool.name === 'register_member'
        ? 'Registration completed. The result may include your new key; copy and store it securely now. The extension did not save it.'
        : 'MCP tool completed.';
  } catch (error) {
    mcpStatus.textContent = `MCP tool failed: ${error.message}`;
  } finally { pendingMcpArguments = null; button.disabled = false; }
});

async function refreshAutoFollow() {
  const stored = await chrome.storage.local.get('autoFollowPages');
  const enabled = stored.autoFollowPages === true;
  const granted = await chrome.permissions.contains(AUTO_PAGE_ACCESS);
  autoFollow.checked = enabled && granted;
  if (enabled && !granted) {
    await chrome.storage.local.set({ autoFollowPages: false });
    autoFollowAccess.textContent = 'Chrome access was revoked. Automatic capture is off.';
  } else {
    autoFollowAccess.textContent = granted
      ? enabled
        ? 'On. Chrome has granted access to tabs and HTTP/HTTPS pages; page changes are added automatically.'
        : 'Page access is granted. Add page works on the active tab; automatic following is still off.'
      : 'Off. Add page will ask Chrome for access when first used; enable this to capture page changes automatically.';
  }
}

async function loadSettings() {
  const stored = await chrome.storage.local.get(['conversationMode', 'mcpServerProfile', 'appearancePreferences', 'savedMemory', 'includeCapturedPagesByDefault', 'bobShellBrowserTools']);
  const mode = normalizeConversationMode(stored.conversationMode);
  for (const radio of radios) radio.checked = radio.value === mode;
  if (stored.mcpServerProfile) {
    document.querySelector('#mcp-name').value = stored.mcpServerProfile.name || '';
    document.querySelector('#mcp-url').value = stored.mcpServerProfile.url || '';
  }
  const preferences = normalizePreferences(stored.appearancePreferences);
  applyPreferences(document.body, preferences);
  document.querySelector('#theme-preference').value = preferences.theme;
  document.querySelector('#animations-preference').checked = preferences.animations;
  document.querySelector('#sounds-preference').checked = preferences.sounds;
  document.querySelector('#saved-memory').value = typeof stored.savedMemory === 'string' ? stored.savedMemory.slice(0, 12_000) : '';
  includeCapturedPages.checked = stored.includeCapturedPagesByDefault !== false;
  bobShellBrowserTools.checked = stored.bobShellBrowserTools === true;
  browserToolsStatus.textContent = bobShellBrowserTools.checked
    ? 'On. Bob Shell can use the restricted browser read tools with each message.'
    : 'Off. Browser content is available only through pages you add to the chat.';
  await refreshAutoFollow();
}

includeCapturedPages.addEventListener('change', async () => {
  try {
    await chrome.storage.local.set({ includeCapturedPagesByDefault: includeCapturedPages.checked });
    status.textContent = includeCapturedPages.checked
      ? 'Captured page context will be included with Bob messages by default.'
      : 'Captured page context will stay local and will not be sent to Bob.';
  } catch (error) {
    status.textContent = `Could not save the page-sharing preference: ${error.message}`;
  }
});

bobShellBrowserTools.addEventListener('change', async () => {
  try {
    await chrome.storage.local.set({ bobShellBrowserTools: bobShellBrowserTools.checked });
    browserToolsStatus.textContent = bobShellBrowserTools.checked
      ? 'On. Only the restricted browser read tools are available to Bob Shell.'
      : 'Off. Browser content is available only through pages you add to the chat.';
  } catch (error) {
    bobShellBrowserTools.checked = !bobShellBrowserTools.checked;
    browserToolsStatus.textContent = `Could not save this setting: ${error.message}`;
  }
});

document.querySelector('#save-memory').addEventListener('click', async () => {
  const savedMemory = document.querySelector('#saved-memory').value.slice(0, 12_000).trim();
  try {
    await chrome.storage.local.set({ savedMemory });
    document.querySelector('#memory-status').textContent = savedMemory
      ? `Saved on this device (${savedMemory.length.toLocaleString()} characters). Sharing remains off by default.`
      : 'Memory is empty. Nothing will be sent with messages.';
  } catch (error) {
    document.querySelector('#memory-status').textContent = `Could not save memory: ${error.message}`;
  }
});

document.querySelector('#clear-memory').addEventListener('click', async () => {
  document.querySelector('#saved-memory').value = '';
  try {
    await chrome.storage.local.set({ savedMemory: '' });
    document.querySelector('#memory-status').textContent = 'Saved memory cleared from this device.';
  } catch (error) {
    document.querySelector('#memory-status').textContent = `Could not clear memory: ${error.message}`;
  }
});

async function saveAppearancePreferences() {
  const appearancePreferences = normalizePreferences({
    theme: document.querySelector('#theme-preference').value,
    animations: document.querySelector('#animations-preference').checked,
    sounds: document.querySelector('#sounds-preference').checked,
  });
  await chrome.storage.local.set({ appearancePreferences });
  status.textContent = 'Appearance and feedback preferences saved on this device.';
}

for (const selector of ['#theme-preference', '#animations-preference', '#sounds-preference']) {
  document.querySelector(selector).addEventListener('change', () => {
    saveAppearancePreferences().catch((error) => { status.textContent = `Could not save preferences: ${error.message}`; });
  });
}

autoFollow.addEventListener('change', async () => {
  if (autoFollow.checked) {
    autoFollow.disabled = true;
    try {
      const granted = await chrome.permissions.request(AUTO_PAGE_ACCESS);
      if (!granted) {
        autoFollow.checked = false;
        status.textContent = 'Chrome did not grant page access. Automatic capture remains off.';
        return;
      }
      await chrome.storage.local.set({ autoFollowPages: true });
      status.textContent = 'Automatic page following is on. Pages are captured locally as you browse.';
    } catch (error) {
      autoFollow.checked = false;
      status.textContent = `Could not enable automatic page following: ${error.message}`;
    } finally {
      autoFollow.disabled = false;
      await refreshAutoFollow();
    }
    return;
  }
  await chrome.storage.local.set({ autoFollowPages: false });
  autoFollowAccess.textContent = 'Off. Existing captured pages remain in their chats until you remove them.';
  status.textContent = 'Automatic page following is off.';
});

chrome.permissions.onRemoved.addListener(() => {
  refreshAutoFollow().catch(() => {});
});
chrome.permissions.onAdded.addListener(() => {
  refreshAutoFollow().catch(() => {});
});

document.querySelector('#export-backup').addEventListener('click', async () => {
  try {
    const [local, session] = await Promise.all([
      chrome.storage.local.get(['conversations', 'conversationMode', 'siteConversationIds', 'savedMemory']),
      chrome.storage.session.get('pageContexts'),
    ]);
    const backup = createBackup({
      conversations: local.conversations || [],
      conversationMode: local.conversationMode,
      siteConversationIds: local.siteConversationIds || {},
      pageContexts: session.pageContexts || {},
      savedMemory: local.savedMemory || '',
    });
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ibm-bob-browser-agent-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
    backupStatus.textContent = 'Backup downloaded. Store it somewhere private; it includes captured page text and saved memory.';
  } catch (error) {
    backupStatus.textContent = `Could not export chats: ${error.message}`;
  }
});

const backupFile = document.querySelector('#backup-file');
document.querySelector('#import-backup').addEventListener('click', () => backupFile.click());
backupFile.addEventListener('change', async () => {
  const [file] = backupFile.files || [];
  if (!file) return;
  try {
    const backup = parseBackup(await file.text());
    const [local, session] = await Promise.all([
      chrome.storage.local.get(['conversations', 'siteConversationIds', 'savedMemory']),
      chrome.storage.session.get('pageContexts'),
    ]);
    const merged = mergeBackup(local.conversations || [], session.pageContexts || {}, backup, local.savedMemory || '');
    const origins = { ...(local.siteConversationIds || {}) };
    const knownIds = new Set(merged.conversations.map((chat) => chat.id));
    for (const [origin, id] of Object.entries(backup.siteConversationIds)) {
      if (knownIds.has(id) && !origins[origin]) origins[origin] = id;
    }
    await Promise.all([
      chrome.storage.local.set({ conversations: merged.conversations, siteConversationIds: origins, savedMemory: merged.savedMemory }),
      chrome.storage.session.set({ pageContexts: merged.pageContexts }),
    ]);
    backupStatus.textContent = merged.importedCount
      ? `Imported ${merged.importedCount} chat${merged.importedCount === 1 ? '' : 's'} and their captured pages. Existing chats were preserved.`
      : 'This backup contains no new chats; existing data was left unchanged.';
  } catch (error) {
    backupStatus.textContent = `Could not import this backup: ${error.message}`;
  } finally {
    backupFile.value = '';
  }
});

for (const radio of radios) {
  radio.addEventListener('change', async () => {
    if (!radio.checked) return;
    try {
      await chrome.storage.local.set({ conversationMode: radio.value });
      status.textContent = 'Saved on this device.';
    } catch (error) {
      status.textContent = `Could not save this setting: ${error.message}`;
    }
  });
}

document.querySelector('#back-to-chat').addEventListener('click', () => window.close());
loadSettings().catch((error) => { status.textContent = `Could not load settings: ${error.message}`; });
