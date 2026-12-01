import { MAX_CAPTURED_PAGES, pagesForMessage, upsertCapturedPage } from './page-context.js';
import { CONVERSATION_MODES, assignConversationToSite, conversationForSite, normalizeConversationMode, originForSiteSession } from './conversation-context.js';
import { scanPage } from './page-scan.js';
import { applyPreferences } from './preferences.js';

const $ = (selector) => document.querySelector(selector);
const statusEl = $('#status');
const messagesEl = $('#messages');
const captureButton = $('#capture');
const sendButton = $('#send');
const stopButton = $('#stop-generation');
const questionEl = $('#question');
const hostName = 'com.ibm.bob_browser_agent';
let nativePort = null;
let capturedPages = [];
let conversationId = crypto.randomUUID();
let history = [];
let conversations = [];
let activeTabId = null;
let activeWindowId = null;
let activeTabUrl = '';
let captureTargetTabId = null;
let captureTargetOrigin = '';
let lastCaptureTargetOrigin = '';
let conversationMode = CONVERSATION_MODES.MULTI_PAGE;
let siteConversationIds = {};
let autoFollowPages = false;
let includeCapturedPagesByDefault = true;
let appearancePreferences = { theme: 'system', animations: true, sounds: false };
let savedMemory = '';
const AUTO_PAGE_ACCESS = { permissions: ['tabs'], origins: ['http://*/*', 'https://*/*'] };
const pending = new Map();
const autoCaptureInFlight = new Set();

function setStatus(text) { statusEl.textContent = text; }
function prepareCompletionSound() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    const context = new AudioContextClass();
    if (context.state === 'suspended') context.resume().catch(() => {});
    return context;
  } catch { return null; }
}
function playCompletionSound(context) {
  if (!context) return;
  try {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = 660;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.06, context.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.14);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.15);
    oscillator.addEventListener('ended', () => context.close());
  } catch { /* Sound is optional; chat must still work if audio is unavailable. */ }
}
function setConnection(state, label) {
  const control = $('#connection-toggle');
  control.dataset.state = state;
  $('#connection-label').textContent = label;
}
function updateEmptyState() { $('#empty-state').hidden = messagesEl.childElementCount > 0; }
function renderMessage(role, text, error = false) {
  const article = document.createElement('article');
  article.className = `message ${role}${error ? ' error' : ''}`;
  const label = document.createElement('span');
  label.className = 'label';
  label.textContent = role === 'user' ? 'You' : error ? 'Connection issue' : 'IBM Bob';
  const body = document.createElement('div');
  body.className = 'message-body';
  body.textContent = text;
  article.append(label, body);
  messagesEl.append(article);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  updateEmptyState();
  return article;
}
function renderHistory() {
  messagesEl.replaceChildren();
  for (const item of history) renderMessage(item.role, item.text, item.error);
  updateEmptyState();
}
function safeOrigin(url) {
  try { return new URL(url).origin; } catch { return 'Current page'; }
}
function siteSessionOrigin() { return captureTargetOrigin || lastCaptureTargetOrigin; }
async function persistPageContexts() {
  const stored = await chrome.storage.session.get('pageContexts');
  const contexts = stored.pageContexts && typeof stored.pageContexts === 'object' ? stored.pageContexts : {};
  contexts[conversationId] = capturedPages;
  await chrome.storage.session.set({ pageContexts: contexts });
}
async function restorePageContext() {
  $('#include-memory').checked = false;
  const stored = await chrome.storage.session.get('pageContexts');
  const contexts = stored.pageContexts && typeof stored.pageContexts === 'object' ? stored.pageContexts : {};
  capturedPages = Array.isArray(contexts[conversationId]) ? contexts[conversationId].slice(-MAX_CAPTURED_PAGES) : [];
  renderSources();
}
function renderSources() {
  const section = $('#source-section');
  const list = $('#source-list');
  list.replaceChildren();
  section.hidden = capturedPages.length === 0;
  $('#source-count').textContent = `${capturedPages.length} page${capturedPages.length === 1 ? '' : 's'} in this chat`;
  for (const page of capturedPages) {
    const row = document.createElement('article');
    row.className = 'source-card';
    const marker = document.createElement('span');
    marker.className = 'source-marker';
    marker.textContent = '↗';
    const details = document.createElement('div');
    details.className = 'source-details';
    const title = document.createElement('strong');
    title.textContent = page.title || 'Untitled page';
    const origin = document.createElement('span');
    origin.textContent = safeOrigin(page.url);
    details.append(title, origin);
    const remove = document.createElement('button');
    remove.className = 'icon-button source-remove';
    remove.type = 'button';
    remove.textContent = '×';
    remove.title = 'Remove page from this chat';
    remove.setAttribute('aria-label', `Remove ${page.title || 'page'} from this chat`);
    remove.addEventListener('click', async () => {
      capturedPages = capturedPages.filter((item) => item.id !== page.id);
      await persistPageContexts();
      renderSources();
      setStatus('Page removed from this chat.');
    });
    row.append(marker, details, remove);
    list.append(row);
  }
}
function showCurrentPageState() {
  if (activeTabId == null) {
    $('#page-title').textContent = 'No active page';
    $('#page-origin').textContent = 'Open a web page, then click Add page';
    $('#capture').disabled = true;
    return;
  }
  const pageAlreadyAdded = capturedPages.some((page) => page.tabId === activeTabId || (activeTabUrl && page.url === activeTabUrl));
  $('#page-title').textContent = pageAlreadyAdded ? 'Page is in this chat' : 'Add the active page';
  $('#page-origin').textContent = pageAlreadyAdded ? 'Click to refresh its captured context' : 'Chrome will request access if needed';
  $('#capture').disabled = false;
  $('#capture').textContent = pageAlreadyAdded ? 'Refresh page' : 'Add page';
}
async function clearCaptured() {
  capturedPages = [];
  renderSources();
  await persistPageContexts();
}
async function load() {
  const state = await chrome.storage.local.get(['conversations', 'conversationId', 'multiPageConversationId', 'conversationMode', 'siteConversationIds', 'autoFollowPages', 'includeCapturedPagesByDefault', 'appearancePreferences', 'savedMemory']);
  appearancePreferences = applyPreferences(document.body, state.appearancePreferences);
  savedMemory = typeof state.savedMemory === 'string' ? state.savedMemory.slice(0, 12_000) : '';
  $('#memory-sharing').hidden = !savedMemory;
  conversations = state.conversations || [];
  conversationMode = normalizeConversationMode(state.conversationMode);
  siteConversationIds = state.siteConversationIds && typeof state.siteConversationIds === 'object' ? state.siteConversationIds : {};
  autoFollowPages = state.autoFollowPages === true && await chrome.permissions.contains(AUTO_PAGE_ACCESS);
  includeCapturedPagesByDefault = state.includeCapturedPagesByDefault !== false;
  conversationId = state.multiPageConversationId || state.conversationId || conversationId;
  if (!conversations.length) conversations.push({ id: conversationId, title: 'New chat', messages: [], updatedAt: new Date().toISOString() });
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTabId = tab?.id ?? null;
  activeWindowId = tab?.windowId ?? null;
  activeTabUrl = tab?.url || '';
  const session = await chrome.storage.session.get(['captureTargetTabId', 'captureTargetOrigin', 'tabSiteOrigins']);
  captureTargetTabId = session.captureTargetTabId ?? null;
  captureTargetOrigin = captureTargetTabId === activeTabId
    ? (session.captureTargetOrigin || '')
    : (session.tabSiteOrigins?.[activeTabId] || '');
  lastCaptureTargetOrigin = session.captureTargetOrigin || captureTargetOrigin || '';
  if (conversationMode === CONVERSATION_MODES.SITE_SESSION && (captureTargetOrigin || lastCaptureTargetOrigin)) {
    await activateSiteConversation(captureTargetOrigin || lastCaptureTargetOrigin);
  } else {
    const current = conversations.find((chat) => chat.id === conversationId) || conversations[0];
    conversationId = current.id;
  }
  history = (conversations.find((chat) => chat.id === conversationId)?.messages) || [];
  await restorePageContext();
  updateConversationModeUi();
  showCurrentPageState();
  renderHistory();
  renderConversationList();
  await saveHistory();
}
function renderConversationList() {
  const select = $('#conversation-list');
  select.replaceChildren();
  for (const chat of conversations) {
    const option = document.createElement('option');
    option.value = chat.id;
    option.textContent = chat.title || 'New chat';
    option.selected = chat.id === conversationId;
    select.append(option);
  }
}
async function saveHistory() {
  const current = conversations.find((chat) => chat.id === conversationId);
  if (current) {
    current.messages = history;
    current.updatedAt = new Date().toISOString();
    if ((!current.title || current.title === 'New chat') && history.length) {
      current.title = history.find((item) => item.role === 'user')?.text.slice(0, 42) || 'New chat';
    }
  }
  const state = { conversations, conversationId };
  if (conversationMode === CONVERSATION_MODES.MULTI_PAGE) state.multiPageConversationId = conversationId;
  else if (siteSessionOrigin()) {
    siteConversationIds = assignConversationToSite(siteConversationIds, siteSessionOrigin(), conversationId);
    state.siteConversationIds = siteConversationIds;
  }
  await chrome.storage.local.set(state);
  renderConversationList();
}
async function activateSiteConversation(origin) {
  if (!origin) return;
  let targetId = conversationForSite(origin, siteConversationIds);
  let target = targetId ? conversations.find((chat) => chat.id === targetId) : null;
  if (!target) {
    target = { id: crypto.randomUUID(), title: new URL(origin).hostname, messages: [], updatedAt: new Date().toISOString() };
    conversations.unshift(target);
    siteConversationIds = assignConversationToSite(siteConversationIds, origin, target.id);
  }
  conversationId = target.id;
  history = target.messages || [];
  await chrome.storage.local.set({ conversations, siteConversationIds });
}
function updateConversationModeUi() {
  const siteMode = conversationMode === CONVERSATION_MODES.SITE_SESSION;
  $('#conversation-list').hidden = siteMode;
  $('#new-chat').title = siteMode ? 'New chat for this website' : 'New chat';
  $('#context-heading').textContent = siteMode ? 'Current website session' : 'Current page';
}
async function selectConversation(id) {
  const target = conversations.find((chat) => chat.id === id);
  if (!target) return;
  conversationId = target.id;
  history = target.messages || [];
  await restorePageContext();
  renderHistory();
  await chrome.storage.local.set({ conversationId });
}
function finishPending(requestId, result, error) {
  const request = pending.get(requestId);
  if (!request) return;
  clearTimeout(request.timeout);
  pending.delete(requestId);
  if (error) request.reject(new Error(error));
  else request.resolve(result);
}
async function handleBrowserCommand(message) {
  const requestId = message.requestId;
  const args = message.arguments && typeof message.arguments === 'object' ? message.arguments : {};
  const tool = message.tool;
  if (tool === 'list_tabs') {
    if (!(await chrome.permissions.contains({ permissions: ['tabs'] }))) {
      throw new Error('Listing all tabs needs the optional Chrome “tabs” permission. Enable it in extension Settings first.');
    }
    const tabs = await chrome.tabs.query({});
    return tabs.slice(0, 100).map((tab) => ({ id: tab.id, title: tab.title || '', url: tab.url || '', active: Boolean(tab.active), windowId: tab.windowId }));
  }
  if (tool === 'open_search') {
    const query = typeof args.query === 'string' ? args.query.trim().slice(0, 500) : '';
    if (!query) throw new Error('A search query is required.');
    const tab = await chrome.tabs.create({ url: `https://www.google.com/search?q=${encodeURIComponent(query)}`, active: args.active !== false });
    return { tabId: tab.id, url: tab.url || '', title: tab.title || '', message: 'Search opened. Wait for the tab to finish loading, then call read_page with this tabId.' };
  }
  if (tool === 'read_page' || tool === 'capture_page') {
    const tabId = Number.isInteger(args.tabId) ? args.tabId : activeTabId;
    if (!Number.isInteger(tabId)) throw new Error('No tab selected. Provide a tabId from list_tabs.');
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab?.url || !/^https?:/.test(tab.url)) throw new Error('This tab cannot be read. Choose a regular HTTP or HTTPS page.');
    const origin = new URL(tab.url).origin;
    if (!(await chrome.permissions.contains({ origins: [`${origin}/*`] }))) {
      throw new Error(`Chrome has not granted page access to ${origin}. Open that tab and click Add page once to grant site access, then retry.`);
    }
    const [result] = await chrome.scripting.executeScript({ target: { tabId }, func: scanPage, args: [{ deepScan: args.deepScan === true }] });
    if (!result?.result) throw new Error('Chrome did not return page content. Check that the page has finished loading.');
    const page = { ...result.result, id: crypto.randomUUID(), tabId };
    const update = upsertCapturedPage(capturedPages, page);
    if (update.added) {
      capturedPages = update.pages;
      await persistPageContexts();
      renderSources();
    }
    return { ...page, addedToCurrentChat: update.added, pageLimit: MAX_CAPTURED_PAGES };
  }
  if (tool === 'get_captured_pages') {
    return capturedPages.map(({ id, tabId, ...page }) => ({ id, tabId, ...page }));
  }
  throw new Error(`Unknown browser tool: ${String(tool).slice(0, 80)}`);
}
function getNativePort() {
  if (nativePort) return nativePort;
  const port = chrome.runtime.connectNative(hostName);
  nativePort = port;
  setConnection('working', 'Connecting');
  port.onMessage.addListener((message) => {
    if (!message || typeof message !== 'object') return;
    if (message.type === 'status' && message.state === 'ready') {
      setConnection('connected', 'Browser tools ready');
      return;
    }
    if (message.type === 'status' && message.state === 'started') {
      setConnection('working', 'Bob is working');
      setStatus('Bob Shell is working on your question…');
      return;
    }
    if (message.type === 'browser-command' && typeof message.requestId === 'string') {
      void handleBrowserCommand(message).then((result) => {
        try { port.postMessage({ type: 'browser-result', requestId: message.requestId, result }); }
        catch { /* The MCP caller will receive a timeout if Chrome closed the panel. */ }
      }).catch((error) => {
        try { port.postMessage({ type: 'browser-result', requestId: message.requestId, error: error.message || 'Browser action failed.' }); }
        catch { /* The MCP caller will receive a timeout if Chrome closed the panel. */ }
      });
      return;
    }
    if (message.type === 'delta' && typeof message.requestId === 'string' && typeof message.text === 'string') {
      pending.get(message.requestId)?.onDelta?.(message.text);
      return;
    }
    if (message.type === 'cancelled' && typeof message.requestId === 'string') {
      finishPending(message.requestId, { cancelled: true }, null);
      return;
    }
    if (message.type === 'answer' && typeof message.requestId === 'string' && typeof message.answer === 'string') {
      setConnection('connected', 'Bob Shell');
      finishPending(message.requestId, message.answer, null);
      return;
    }
    if (message.type === 'error' && typeof message.requestId === 'string') {
      finishPending(message.requestId, null, typeof message.error === 'string' ? message.error : 'The Bob Shell companion returned an error.');
    }
  });
  port.onDisconnect.addListener(() => {
    const reason = chrome.runtime.lastError?.message || 'Native Messaging host disconnected.';
    nativePort = null;
    setConnection('disconnected', 'Local companion');
    for (const [requestId] of pending) finishPending(requestId, null, reason);
  });
  try { port.postMessage({ type: 'ping', requestId: `bridge-${crypto.randomUUID()}` }); } catch { /* First chat will retry the connection. */ }
  return port;
}
function askBob({ requestId, conversationId, text, pages, memory, onDelta }) {
  return new Promise((resolve, reject) => {
    const port = getNativePort();
    const timeout = setTimeout(() => finishPending(requestId, null, 'Bob Shell did not answer within two minutes.'), 120000);
    pending.set(requestId, { resolve, reject, timeout, onDelta });
    try {
      port.postMessage({ type: 'chat', requestId, conversationId, text, ...(pages?.length ? { pages } : {}), ...(memory ? { memory } : {}) });
    } catch (error) {
      finishPending(requestId, null, error.message || 'Could not contact the Bob Shell companion.');
    }
  });
}
function setBusy(busy) {
  sendButton.disabled = busy;
  captureButton.disabled = busy;
  $('#new-chat').disabled = busy;
  $('#clear-history').disabled = busy;
  $('#conversation-list').disabled = busy;
  questionEl.disabled = busy;
  $('#include-memory').disabled = busy;
  stopButton.hidden = !busy;
  stopButton.disabled = false;
}

chrome.tabs.onActivated.addListener((info) => {
  if (activeWindowId != null && info.windowId !== activeWindowId) return;
  activeTabId = info.tabId;
  activeTabUrl = '';
  chrome.storage.session.get(['captureTargetTabId', 'captureTargetOrigin', 'tabSiteOrigins']).then(async (stored) => {
    if (activeTabId !== info.tabId) return;
    captureTargetTabId = stored.captureTargetTabId === info.tabId ? info.tabId : null;
    captureTargetOrigin = captureTargetTabId ? (stored.captureTargetOrigin || '') : (stored.tabSiteOrigins?.[info.tabId] || '');
    if (captureTargetOrigin) lastCaptureTargetOrigin = captureTargetOrigin;
    const tab = await chrome.tabs.get(info.tabId).catch(() => null);
    activeTabUrl = tab?.url || '';
    const restoreOrigin = captureTargetOrigin || (location.protocol === 'chrome-extension:' ? lastCaptureTargetOrigin : '');
    if (conversationMode === CONVERSATION_MODES.SITE_SESSION && restoreOrigin) {
      await activateSiteConversation(restoreOrigin);
      await restorePageContext();
      renderHistory();
      renderConversationList();
    }
    showCurrentPageState();
    if (autoFollowPages) {
      if (tab) await autoCapture(tab);
    } else setStatus('Switch to a tab and click Add page to attach it to this chat.');
  }).catch(() => {
    captureTargetTabId = null;
    showCurrentPageState();
  });
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (Object.hasOwn(changes, 'savedMemory')) {
    savedMemory = typeof changes.savedMemory.newValue === 'string' ? changes.savedMemory.newValue.slice(0, 12_000) : '';
    $('#memory-sharing').hidden = !savedMemory;
    $('#include-memory').checked = false;
  }
  if (Object.hasOwn(changes, 'includeCapturedPagesByDefault')) {
    includeCapturedPagesByDefault = changes.includeCapturedPagesByDefault.newValue !== false;
  }
});
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'complete' && tabId === activeTabId && autoFollowPages) {
    chrome.tabs.get(tabId).then(autoCapture).catch((error) => setStatus(`Could not follow this page: ${error.message}`));
  }
  if (tabId !== activeTabId || !changeInfo.url) return;
  captureTargetTabId = null;
  captureTargetOrigin = '';
  activeTabUrl = changeInfo.url;
  chrome.storage.session.get('tabSiteOrigins').then(({ tabSiteOrigins = {} }) => {
    delete tabSiteOrigins[tabId];
    return chrome.storage.session.set({ tabSiteOrigins, captureTargetOrigin: '' });
  }).catch(() => {});
  showCurrentPageState();
  if (!autoFollowPages) setStatus('This tab navigated. Click Add page to capture the new page.');
});
async function autoCapture(tab) {
  if (!autoFollowPages || !tab?.id || !/^https?:/.test(tab.url || '')) return;
  const captureKey = `${tab.id}:${tab.url}`;
  if (autoCaptureInFlight.has(captureKey)) return;
  autoCaptureInFlight.add(captureKey);
  try {
  if (!(await chrome.permissions.contains(AUTO_PAGE_ACCESS))) {
    autoFollowPages = false;
    await chrome.storage.local.set({ autoFollowPages: false });
    setStatus('Chrome page access was revoked. Automatic page following is off.');
    return;
  }
  const origin = safeOrigin(tab.url);
  captureTargetTabId = tab.id;
  captureTargetOrigin = origin;
  const { tabSiteOrigins = {} } = await chrome.storage.session.get('tabSiteOrigins');
  tabSiteOrigins[tab.id] = origin;
  await chrome.storage.session.set({ tabSiteOrigins });
  if (conversationMode === CONVERSATION_MODES.SITE_SESSION) {
    await activateSiteConversation(origin);
    await restorePageContext();
    renderHistory();
    renderConversationList();
  }
  showCurrentPageState();
  if (capturedPages.some((page) => page.url === tab.url)) return;
  if (capturedPages.length >= MAX_CAPTURED_PAGES && !capturedPages.some((page) => page.url === tab.url)) {
    setStatus(`This chat already has ${MAX_CAPTURED_PAGES} pages. Remove one to add “${tab.title || 'a page'}”.`);
    return;
  }
  try {
    const [result] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: scanPage, args: [{ deepScan: false }] });
    if (activeTabId !== tab.id || !result?.result) return;
    const page = { ...result.result, id: crypto.randomUUID(), tabId: tab.id };
    const update = upsertCapturedPage(capturedPages, page);
    if (!update.added) return;
    capturedPages = update.pages;
    await persistPageContexts();
    renderSources();
    showCurrentPageState();
    setStatus(`Automatically added “${page.title || 'Untitled page'}” to this chat.${includeCapturedPagesByDefault ? ' It will be included with Bob messages by default.' : ' Page context is disabled in Settings.'}`);
  } catch (error) {
    setStatus(`Could not capture this page: ${error.message || 'Chrome denied access.'}`);
  }
  } finally {
    autoCaptureInFlight.delete(captureKey);
  }
}
chrome.storage.onChanged.addListener(async (changes, areaName) => {
  if (areaName === 'local' && changes.autoFollowPages) {
    autoFollowPages = changes.autoFollowPages.newValue === true && await chrome.permissions.contains(AUTO_PAGE_ACCESS);
    if (autoFollowPages && activeTabId != null) {
      const tab = await chrome.tabs.get(activeTabId).catch(() => null);
      if (tab) await autoCapture(tab);
    }
  }
  if (areaName === 'local' && changes.conversationMode) {
    conversationMode = normalizeConversationMode(changes.conversationMode.newValue);
    const local = await chrome.storage.local.get(['siteConversationIds', 'multiPageConversationId']);
    siteConversationIds = local.siteConversationIds || {};
    const restoreOrigin = captureTargetOrigin || lastCaptureTargetOrigin;
    if (conversationMode === CONVERSATION_MODES.SITE_SESSION && restoreOrigin) {
      await activateSiteConversation(restoreOrigin);
    } else if (conversationMode === CONVERSATION_MODES.MULTI_PAGE) {
      conversationId = local.multiPageConversationId || conversationId;
      history = conversations.find((chat) => chat.id === conversationId)?.messages || [];
      await restorePageContext();
    }
    updateConversationModeUi(); renderHistory(); renderConversationList();
    return;
  }
  if (areaName !== 'session' || (!changes.captureTargetTabId && !changes.captureTargetOrigin)) return;
  const stored = await chrome.storage.session.get(['captureTargetTabId', 'captureTargetOrigin', 'tabSiteOrigins']);
  const nextTarget = stored.captureTargetTabId ?? null;
  if (nextTarget != null && activeTabId != null && nextTarget !== activeTabId) return;
  captureTargetTabId = nextTarget;
  captureTargetOrigin = captureTargetTabId ? (stored.captureTargetOrigin || '') : (stored.tabSiteOrigins?.[activeTabId] || '');
  if (captureTargetOrigin) lastCaptureTargetOrigin = captureTargetOrigin;
  if (conversationMode === CONVERSATION_MODES.SITE_SESSION && captureTargetOrigin) {
    await activateSiteConversation(captureTargetOrigin);
    await restorePageContext(); renderHistory(); renderConversationList();
  }
  showCurrentPageState();
});

captureButton.addEventListener('click', async () => {
  captureButton.disabled = true;
  setStatus('Requesting access to the active page…');
  try {
    const granted = await chrome.permissions.request(AUTO_PAGE_ACCESS);
    if (!granted) throw new Error('Chrome did not grant page access. Allow it, then click Add page again.');
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('No active browser tab is available to capture.');
    activeTabId = tab.id;
    activeWindowId = tab.windowId ?? activeWindowId;
    activeTabUrl = tab.url || '';
    if (!tab.url) throw new Error('Chrome has not exposed this page yet. Try Add page again after it finishes loading.');
    if (!/^https?:/.test(tab.url)) throw new Error('This page does not allow capture. Open a regular HTTP or HTTPS website tab.');

    const origin = safeOrigin(tab.url);
    captureTargetTabId = tab.id;
    captureTargetOrigin = origin;
    lastCaptureTargetOrigin = origin;
    const { tabSiteOrigins = {} } = await chrome.storage.session.get('tabSiteOrigins');
    tabSiteOrigins[tab.id] = origin;
    await chrome.storage.session.set({ tabSiteOrigins });
    if (conversationMode === CONVERSATION_MODES.SITE_SESSION) {
      await activateSiteConversation(origin);
      await restorePageContext();
      renderHistory();
      renderConversationList();
    }
    showCurrentPageState();
    if (capturedPages.length >= MAX_CAPTURED_PAGES && !capturedPages.some((page) => page.url === tab.url)) {
      throw new Error(`This chat already has ${MAX_CAPTURED_PAGES} pages. Remove one before adding another.`);
    }
    let results;
    try {
      results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: scanPage,
        args: [{ deepScan: $('#deep-scan').checked }],
      });
    } catch {
      throw new Error('Chrome could not read this page. Check the page permission in extension settings, then retry Add page.');
    }
    const [result] = results;
    if (!result?.result) throw new Error('The page did not return readable content.');
    const page = { ...result.result, id: crypto.randomUUID(), tabId: tab.id };
    const update = upsertCapturedPage(capturedPages, page);
    if (!update.added) throw new Error(`This chat already has ${MAX_CAPTURED_PAGES} pages. Remove one before adding another.`);
    capturedPages = update.pages;
    await persistPageContexts();
    renderSources();
    showCurrentPageState();
    const mediaCount = page.images.length + page.videos.length + page.audio.length;
    const scanNote = page.deepScan ? (page.deepScanComplete ? ' Deep scan finished.' : ' Deep scan reached its safety limit.') : '';
    const sharingNote = includeCapturedPagesByDefault
      ? ' It will be included with your Bob messages by default.'
      : ' Page sharing is turned off in Settings.';
    setStatus(`Added “${page.title || 'Untitled page'}” with ${page.headings.length} headings, ${mediaCount} media items, and ${page.links.length} links.${scanNote}${sharingNote}`);
  } catch (error) {
    setStatus(error.message || 'Page capture failed.');
  } finally { showCurrentPageState(); }
});
$('#clear-context').addEventListener('click', async () => {
  await clearCaptured();
  setStatus('All captured pages removed from this chat.');
});
$('#connection-toggle').addEventListener('click', () => {
  const expanded = $('#connection-toggle').getAttribute('aria-expanded') === 'true';
  $('#connection-toggle').setAttribute('aria-expanded', String(!expanded));
  $('#connection-info').hidden = expanded;
});
$('#composer').addEventListener('submit', async (event) => {
  event.preventDefault();
  const text = questionEl.value.trim();
  if (!text) return;
  const pages = pagesForMessage(capturedPages, includeCapturedPagesByDefault);
  const memory = $('#include-memory').checked ? savedMemory : '';
  $('#include-memory').checked = false;
  const completionAudio = appearancePreferences.sounds ? prepareCompletionSound() : null;
  const requestId = crypto.randomUUID();
  const userNode = renderMessage('user', text);
  let streamingNode = null;
  setBusy(true);
  setConnection('working', 'Connecting');
  setStatus(pages.length ? `Sending your question with ${pages.length} captured page${pages.length === 1 ? '' : 's'}…` : 'Sending your question to Bob Shell…');
  try {
    const response = await askBob({
      requestId, conversationId, text, pages, memory,
      onDelta: (delta) => {
        if (!streamingNode) streamingNode = renderMessage('assistant', '');
        const body = streamingNode.querySelector('.message-body');
        body.textContent += delta;
      },
    });
    if (response?.cancelled) {
      userNode.remove();
      streamingNode?.remove();
      setStatus('Stopped. Your unsent draft is still available.');
      return;
    }
    const answer = response;
    history.push({ role: 'user', text });
    history.push({ role: 'assistant', text: answer });
    userNode.remove();
    renderHistory();
    questionEl.value = '';
    await saveHistory();
    setConnection('connected', 'Bob Shell');
    setStatus('Response received from your local Bob Shell companion.');
    if (completionAudio) playCompletionSound(completionAudio);
  } catch (error) {
    userNode.remove();
    streamingNode?.remove();
    renderMessage('assistant', error.message || 'The Bob Shell companion is unavailable.', true);
    setConnection('disconnected', 'Local companion');
    setStatus('Your draft is still here. Check the local Bob Shell companion and try again.');
  } finally { setBusy(false); questionEl.focus(); }
});
stopButton.addEventListener('click', () => {
  const [requestId] = pending.keys();
  if (!requestId || !nativePort) return;
  stopButton.disabled = true;
  setStatus('Stopping Bob Shell…');
  try { nativePort.postMessage({ type: 'cancel', requestId: crypto.randomUUID(), targetRequestId: requestId }); }
  catch (error) { stopButton.disabled = false; setStatus(`Could not stop Bob Shell: ${error.message}`); }
});
$('#conversation-list').addEventListener('change', (event) => selectConversation(event.target.value));
$('#open-settings').addEventListener('click', () => chrome.runtime.openOptionsPage());
$('#new-chat').addEventListener('click', async () => {
  conversationId = crypto.randomUUID(); history = [];
  capturedPages = [];
  renderSources();
  conversations.unshift({ id: conversationId, title: 'New chat', messages: [], updatedAt: new Date().toISOString() });
  if (conversationMode === CONVERSATION_MODES.SITE_SESSION && siteSessionOrigin()) {
    siteConversationIds = assignConversationToSite(siteConversationIds, siteSessionOrigin(), conversationId);
    await chrome.storage.local.set({ siteConversationIds });
  }
  renderHistory();
  await saveHistory();
  setStatus('New chat. Add a page if you want Bob to use its context.');
});
$('#clear-history').addEventListener('click', async () => {
  if (!confirm('Delete all locally saved conversations? This cannot be undone.')) return;
  conversationId = crypto.randomUUID(); history = [];
  capturedPages = [];
  renderSources();
  conversations = [{ id: conversationId, title: 'New chat', messages: [], updatedAt: new Date().toISOString() }];
  siteConversationIds = {};
  await chrome.storage.session.remove('pageContexts');
  await chrome.storage.local.set({ siteConversationIds });
  renderHistory();
  await saveHistory();
  setStatus('All saved conversations deleted.');
});
load().then(() => { getNativePort(); }).catch((error) => setStatus(`Could not load local settings: ${error.message}`));
