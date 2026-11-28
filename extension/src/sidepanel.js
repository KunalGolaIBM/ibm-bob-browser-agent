const $ = (selector) => document.querySelector(selector);
const statusEl = $('#status');
const messagesEl = $('#messages');
const captureButton = $('#capture');
const sendButton = $('#send');
const questionEl = $('#question');
const hostName = 'com.ibm.bob_browser_agent';
let nativePort = null;
let capturedPage = null;
let conversationId = crypto.randomUUID();
let history = [];
let conversations = [];
const pending = new Map();

function setStatus(text) { statusEl.textContent = text; }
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
function setCaptured(page) {
  capturedPage = page;
  $('#page-title').textContent = page.title || 'Untitled page';
  $('#page-origin').textContent = safeOrigin(page.url);
  $('#sharing-origin').textContent = `Source: ${safeOrigin(page.url)}. This content stays local until you send.`;
  $('#context-sharing').hidden = false;
  $('#include-page').checked = false;
  $('#remove-context').hidden = false;
  setStatus('Captured locally. Choose whether to include it with your next message.');
}
function safeOrigin(url) {
  try { return new URL(url).origin; } catch { return 'Current page'; }
}
function clearCaptured() {
  capturedPage = null;
  $('#page-title').textContent = 'No page captured';
  $('#page-origin').textContent = '';
  $('#context-sharing').hidden = true;
  $('#include-page').checked = false;
  $('#remove-context').hidden = true;
}
async function load() {
  const state = await chrome.storage.local.get(['conversations', 'conversationId']);
  conversations = state.conversations || [];
  conversationId = state.conversationId || conversationId;
  if (!conversations.length) conversations.push({ id: conversationId, title: 'New chat', messages: [], updatedAt: new Date().toISOString() });
  const current = conversations.find((chat) => chat.id === conversationId) || conversations[0];
  conversationId = current.id;
  history = current.messages || [];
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
  await chrome.storage.local.set({ conversations, conversationId });
  renderConversationList();
}
async function selectConversation(id) {
  const target = conversations.find((chat) => chat.id === id);
  if (!target) return;
  conversationId = target.id;
  history = target.messages || [];
  clearCaptured();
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
function askBob({ requestId, conversationId, text, page }) {
  return new Promise((resolve, reject) => {
    const port = getNativePort();
    const timeout = setTimeout(() => finishPending(requestId, null, 'Bob Shell did not answer within two minutes.'), 120000);
    pending.set(requestId, { resolve, reject, timeout });
    try {
      port.postMessage({ type: 'chat', requestId, conversationId, text, ...(page ? { page } : {}) });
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
  $('#remove-context').disabled = busy;
}

captureButton.addEventListener('click', async () => {
  captureButton.disabled = true;
  setStatus('Reading the active page…');
  try {
    const { captureTargetTabId } = await chrome.storage.session.get('captureTargetTabId');
    const tab = captureTargetTabId ? await chrome.tabs.get(captureTargetTabId) : null;
    if (!tab?.id) throw new Error('No page is selected for capture. Click the Bob toolbar icon while the page is active, then retry Capture.');
    if (!tab.url) throw new Error('Chrome has not exposed this page yet. Close the panel, click IBM Bob Browser Agent in the toolbar while this page is active, then retry Capture.');
    if (!/^https?:/.test(tab.url)) throw new Error('This page does not allow capture. Open a regular HTTP or HTTPS website tab.');
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => ({
        title: document.title,
        url: location.href,
        capturedAt: new Date().toISOString(),
        selectedText: String(getSelection?.() || '').slice(0, 4000),
        // Truncation approach adapted from Page Assist's `src/libs/get-tab-contents.ts`.
        // Copyright (c) 2023 Muhammed Nazeem; MIT. See THIRD_PARTY_NOTICES.md.
        text: (() => {
          const content = document.body?.innerText || '';
          const maxLength = 18000;
          if (content.length <= maxLength) return content;
          const truncated = content.substring(0, maxLength);
          const lastSpaceIndex = truncated.lastIndexOf(' ');
          return (lastSpaceIndex > maxLength * 0.8 ? truncated.substring(0, lastSpaceIndex) : truncated) + '...';
        })()
      })
    });
    if (!result?.result) throw new Error('The page did not return readable text.');
    setCaptured(result.result);
  } catch (error) {
    setStatus(error.message || 'Page capture failed.');
  } finally { captureButton.disabled = false; }
});
$('#remove-context').addEventListener('click', () => {
  clearCaptured();
  setStatus('Captured page removed. It will not be sent.');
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
  const page = capturedPage && $('#include-page').checked ? capturedPage : null;
  const requestId = crypto.randomUUID();
  const userNode = renderMessage('user', text);
  setBusy(true);
  setConnection('working', 'Connecting');
  setStatus(page ? `Sending your question and page text from ${safeOrigin(page.url)}…` : 'Sending your question to Bob Shell…');
  try {
    const answer = await askBob({ requestId, conversationId, text, page });
    history.push({ role: 'user', text });
    history.push({ role: 'assistant', text: answer });
    userNode.remove();
    renderHistory();
    questionEl.value = '';
    await saveHistory();
    setConnection('connected', 'Bob Shell');
    setStatus('Response received from your local Bob Shell companion.');
  } catch (error) {
    userNode.remove();
    renderMessage('assistant', error.message || 'The Bob Shell companion is unavailable.', true);
    setConnection('disconnected', 'Local companion');
    setStatus('Your draft is still here. Check the local Bob Shell companion and try again.');
  } finally { setBusy(false); questionEl.focus(); }
});
$('#conversation-list').addEventListener('change', (event) => selectConversation(event.target.value));
$('#new-chat').addEventListener('click', async () => {
  conversationId = crypto.randomUUID(); history = [];
  clearCaptured();
  conversations.unshift({ id: conversationId, title: 'New chat', messages: [], updatedAt: new Date().toISOString() });
  renderHistory();
  await saveHistory();
  setStatus('New chat. Capture a page if you want Bob to use its text.');
});
$('#clear-history').addEventListener('click', async () => {
  if (!confirm('Delete all locally saved conversations? This cannot be undone.')) return;
  conversationId = crypto.randomUUID(); history = [];
  clearCaptured();
  conversations = [{ id: conversationId, title: 'New chat', messages: [], updatedAt: new Date().toISOString() }];
  renderHistory();
  await saveHistory();
  setStatus('All saved conversations deleted.');
});
load().catch((error) => setStatus(`Could not load local settings: ${error.message}`));
