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
let captureTargetTabId = null;
let captureTargetOrigin = '';
let lastCaptureTargetOrigin = '';
let conversationMode = CONVERSATION_MODES.MULTI_PAGE;
let siteConversationIds = {};
let autoFollowPages = false;
let appearancePreferences = { theme: 'system', animations: true, sounds: false };
let savedMemory = '';
let sidepanelReady = false;
const AUTO_PAGE_ACCESS = { permissions: ['tabs'], origins: ['http://*/*', 'https://*/*'] };
const pending = new Map();
const autoCaptureInFlight = new Set();
let lastCaptureGestureId = '';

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
  $('#include-page').checked = false;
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
  $('#context-sharing').hidden = capturedPages.length === 0;
  $('#sharing-label').textContent = `Send content from ${capturedPages.length} captured page${capturedPages.length === 1 ? '' : 's'} with this message`;
  $('#sharing-origin').textContent = 'Unchecked: Bob gets only your question. Checked: send captured text and page details with this message only; this resets after sending.';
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
  if (activeTabId == null) return;
  if (captureTargetTabId === activeTabId) {
    const pageAlreadyAdded = capturedPages.some((page) => page.tabId === activeTabId);
    $('#page-title').textContent = pageAlreadyAdded ? 'Page added to this chat' : 'Ready to add this page';
    $('#page-origin').textContent = pageAlreadyAdded ? 'Refresh the captured text if the page has changed' : 'Click the Bob toolbar icon once to add this page';
    $('#capture').disabled = false;
    $('#capture').textContent = pageAlreadyAdded ? 'Refresh page' : 'Add page';
  } else {
    $('#page-title').textContent = 'New page selected';
    $('#page-origin').textContent = 'Click the Bob toolbar icon once to add this page';
    $('#capture').disabled = true;
    $('#capture').textContent = 'Add page';
  }
}
async function clearCaptured() {
  capturedPages = [];
  $('#include-page').checked = false;
  renderSources();
  await persistPageContexts();
}
async function load() {
  const state = await chrome.storage.local.get(['conversations', 'conversationId', 'multiPageConversationId', 'conversationMode', 'siteConversationIds', 'autoFollowPages', 'appearancePreferences', 'savedMemory']);
  appearancePreferences = applyPreferences(document.body, state.appearancePreferences);
  savedMemory = typeof state.savedMemory === 'string' ? state.savedMemory.slice(0, 12_000) : '';
  $('#memory-sharing').hidden = !savedMemory;
  conversations = state.conversations || [];
  conversationMode = normalizeConversationMode(state.conversationMode);
  siteConversationIds = state.siteConversationIds && typeof state.siteConversationIds === 'object' ? state.siteConversationIds : {};
  autoFollowPages = state.autoFollowPages === true && await chrome.permissions.contains(AUTO_PAGE_ACCESS);
  conversationId = state.multiPageConversationId || state.conversationId || conversationId;
  if (!conversations.length) conversations.push({ id: conversationId, title: 'New chat', messages: [], updatedAt: new Date().toISOString() });
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTabId = tab?.id ?? null;
  activeWindowId = tab?.windowId ?? null;
  const session = await chrome.storage.session.get(['captureTargetTabId', 'captureTargetOrigin', 'tabSiteOrigins', 'captureTargetGestureId', 'captureTargetGestureAt']);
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
  sidepanelReady = true;
  const latestGesture = await chrome.storage.session.get(['captureTargetTabId', 'captureTargetGestureId', 'captureTargetGestureAt']);
  await handleToolbarCaptureGesture(latestGesture.captureTargetTabId, latestGesture.captureTargetGestureId, latestGesture.captureTargetGestureAt);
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
function getNativePort() {
  if (nativePort) return nativePort;
  const port = chrome.runtime.connectNative(hostName);
  nativePort = port;
  setConnection('working', 'Connecting');
  port.onMessage.addListener((message) => {
    if (!message || typeof message !== 'object') return;
    if (message.type === 'status' && message.state === 'started') {
      setConnection('working', 'Bob is working');
      setStatus('Bob Shell is working on your question…');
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
  $('#include-page').disabled = busy;
  $('#include-memory').disabled = busy;
  stopButton.hidden = !busy;
  stopButton.disabled = false;
}

chrome.tabs.onActivated.addListener((info) => {
  // Without the optional automatic-follow permission, page access stays gated
  // by the explicit toolbar action and its temporary activeTab grant.
  if (activeWindowId != null && info.windowId !== activeWindowId) return;
  activeTabId = info.tabId;
  chrome.storage.session.get(['captureTargetTabId', 'captureTargetOrigin', 'tabSiteOrigins']).then(async (stored) => {
    if (activeTabId !== info.tabId) return;
    captureTargetTabId = stored.captureTargetTabId === info.tabId ? info.tabId : null;
    captureTargetOrigin = captureTargetTabId ? (stored.captureTargetOrigin || '') : (stored.tabSiteOrigins?.[info.tabId] || '');
    if (captureTargetOrigin) lastCaptureTargetOrigin = captureTargetOrigin;
    const restoreOrigin = captureTargetOrigin || (location.protocol === 'chrome-extension:' ? lastCaptureTargetOrigin : '');
    if (conversationMode === CONVERSATION_MODES.SITE_SESSION && restoreOrigin) {
      await activateSiteConversation(restoreOrigin);
      await restorePageContext();
      renderHistory();
      renderConversationList();
    }
    showCurrentPageState();
    if (autoFollowPages) {
      const tab = await chrome.tabs.get(info.tabId);
      await autoCapture(tab);
    } else if (captureTargetTabId !== activeTabId) setStatus('New tab selected. Click the Bob toolbar icon on that tab to add it to this chat.');
  }).catch(() => {
    captureTargetTabId = null;
    showCurrentPageState();
  });
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !Object.hasOwn(changes, 'savedMemory')) return;
  savedMemory = typeof changes.savedMemory.newValue === 'string' ? changes.savedMemory.newValue.slice(0, 12_000) : '';
  $('#memory-sharing').hidden = !savedMemory;
  $('#include-memory').checked = false;
});
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'complete' && tabId === activeTabId && autoFollowPages) {
    chrome.tabs.get(tabId).then(autoCapture).catch((error) => setStatus(`Could not follow this page: ${error.message}`));
  }
  if (tabId !== activeTabId || !changeInfo.url) return;
  // Same-tab navigation can revoke activeTab's temporary grant; require a fresh
  // toolbar gesture even though the tab identifier did not change.
  captureTargetTabId = null;
  captureTargetOrigin = '';
  chrome.storage.session.get('tabSiteOrigins').then(({ tabSiteOrigins = {} }) => {
    delete tabSiteOrigins[tabId];
    return chrome.storage.session.set({ tabSiteOrigins, captureTargetOrigin: '' });
  }).catch(() => {});
  showCurrentPageState();
  if (!autoFollowPages) setStatus('This tab navigated. Click the Bob toolbar icon once to add the new page.');
});
async function autoCapture(tab, { userRequested = false } = {}) {
  if ((!autoFollowPages && !userRequested) || !tab?.id || !/^https?:/.test(tab.url || '')) return;
  const captureKey = `${tab.id}:${tab.url}`;
  if (autoCaptureInFlight.has(captureKey)) return;
  autoCaptureInFlight.add(captureKey);
  try {
  if (!userRequested && !(await chrome.permissions.contains(AUTO_PAGE_ACCESS))) {
    autoFollowPages = false;
    await chrome.storage.local.set({ autoFollowPages: false });
    setStatus('Chrome page access was revoked. Automatic page following is off.');
    return;
  }
  const origin = safeOrigin(tab.url);
  captureTargetTabId = tab.id;
  captureTargetOrigin = origin;
  if (conversationMode === CONVERSATION_MODES.SITE_SESSION) {
    await activateSiteConversation(origin);
    await restorePageContext();
    renderHistory();
    renderConversationList();
  }
  showCurrentPageState();
  if (!userRequested && capturedPages.some((page) => page.url === tab.url)) return;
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
    setStatus(`${userRequested ? 'Added' : 'Automatically added'} “${page.title || 'Untitled page'}” to this chat. It stays on this device until you choose to send it with a message.`);
  } catch (error) {
    setStatus(`Could not capture this page: ${error.message || 'Chrome denied access.'}`);
  }
  } finally {
    autoCaptureInFlight.delete(captureKey);
  }
}
async function handleToolbarCaptureGesture(tabId, gestureId, gestureAt) {
  if (!gestureId || gestureId === lastCaptureGestureId) return;
  if (Date.now() - Number(gestureAt || 0) > 15_000) {
    lastCaptureGestureId = gestureId;
    return;
  }
  if (activeTabId == null) {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTabId = activeTab?.id ?? null;
    activeWindowId = activeTab?.windowId ?? null;
  }
  if (tabId !== activeTabId) return;
  lastCaptureGestureId = gestureId;
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (tab) await autoCapture(tab, { userRequested: true });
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
  if (areaName !== 'session' || (!changes.captureTargetTabId && !changes.captureTargetGestureId)) return;
  const stored = await chrome.storage.session.get(['captureTargetTabId', 'captureTargetOrigin', 'tabSiteOrigins', 'captureTargetGestureId', 'captureTargetGestureAt']);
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
  if (sidepanelReady) {
    await handleToolbarCaptureGesture(stored.captureTargetTabId, stored.captureTargetGestureId, stored.captureTargetGestureAt);
  }
});

captureButton.addEventListener('click', async () => {
  captureButton.disabled = true;
  setStatus('Reading the active page…');
  try {
    const { captureTargetTabId } = await chrome.storage.session.get('captureTargetTabId');
    if (activeTabId != null && captureTargetTabId !== activeTabId) {
      throw new Error('This tab is not enabled for capture yet. Click the Bob toolbar icon while this tab is active, then retry Add page.');
    }
    const tab = captureTargetTabId ? await chrome.tabs.get(captureTargetTabId) : null;
    if (!tab?.id) throw new Error('No page is selected for capture. Click the Bob toolbar icon while the page is active, then retry Capture.');
    if (!tab.url) throw new Error('Chrome has not exposed this page yet. Close the panel, click IBM Bob Browser Agent in the toolbar while this page is active, then retry Capture.');
    if (!/^https?:/.test(tab.url)) throw new Error('This page does not allow capture. Open a regular HTTP or HTTPS website tab.');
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
      captureTargetTabId = null;
      showCurrentPageState();
      throw new Error('Chrome no longer allows capture on this page. Click the Bob toolbar icon again, then retry Add page.');
    }
    const [result] = results;
    if (!result?.result) throw new Error('The page did not return readable content.');
    const page = { ...result.result, id: crypto.randomUUID(), tabId: tab.id };
    const update = upsertCapturedPage(capturedPages, page);
    if (!update.added) throw new Error(`This chat already has ${MAX_CAPTURED_PAGES} pages. Remove one before adding another.`);
    capturedPages = update.pages;
    await persistPageContexts();
    renderSources();
    const mediaCount = page.images.length + page.videos.length + page.audio.length;
    const scanNote = page.deepScan ? (page.deepScanComplete ? ' Deep scan finished.' : ' Deep scan reached its safety limit.') : '';
    setStatus(`Added “${page.title || 'Untitled page'}” with ${page.headings.length} headings, ${mediaCount} media items, and ${page.links.length} links.${scanNote} Context stays local until you choose to include it.`);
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
  const pages = pagesForMessage(capturedPages, $('#include-page').checked);
  $('#include-page').checked = false;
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
  $('#include-page').checked = false;
  renderSources();
  conversations.unshift({ id: conversationId, title: 'New chat', messages: [], updatedAt: new Date().toISOString() });
  if (conversationMode === CONVERSATION_MODES.SITE_SESSION && siteSessionOrigin()) {
    siteConversationIds = assignConversationToSite(siteConversationIds, siteSessionOrigin(), conversationId);
    await chrome.storage.local.set({ siteConversationIds });
  }
  renderHistory();
  await saveHistory();
  setStatus('New chat. Capture a page if you want Bob to use its text.');
});
$('#clear-history').addEventListener('click', async () => {
  if (!confirm('Delete all locally saved conversations? This cannot be undone.')) return;
  conversationId = crypto.randomUUID(); history = [];
  capturedPages = [];
  $('#include-page').checked = false;
  renderSources();
  conversations = [{ id: conversationId, title: 'New chat', messages: [], updatedAt: new Date().toISOString() }];
  siteConversationIds = {};
  await chrome.storage.session.remove('pageContexts');
  await chrome.storage.local.set({ siteConversationIds });
  renderHistory();
  await saveHistory();
  setStatus('All saved conversations deleted.');
});
load().catch((error) => setStatus(`Could not load local settings: ${error.message}`));
