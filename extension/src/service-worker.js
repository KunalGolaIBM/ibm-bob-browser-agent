import { scanPage } from './page-scan.js';
import { MAX_CAPTURED_PAGES, upsertCapturedPage } from './page-context.js';

const NATIVE_HOST = 'com.ibm.bob_browser_agent';
let nativePort = null;
let reconnectTimer = null;

function publishNativeEvent(message) {
  chrome.runtime.sendMessage({ type: 'native-event', message }).catch(() => {});
}

function connectNativeHost() {
  if (nativePort) return nativePort;
  clearTimeout(reconnectTimer);
  try {
    const port = chrome.runtime.connectNative(NATIVE_HOST);
    nativePort = port;
    port.onMessage.addListener((message) => {
      if (message?.type === 'browser-command' && typeof message.requestId === 'string') {
        void runBrowserTool(message).then((result) => {
          try { port.postMessage({ type: 'browser-result', requestId: message.requestId, result }); }
          catch { /* The MCP request will time out if Chrome disconnects mid-call. */ }
        }).catch((error) => {
          try { port.postMessage({ type: 'browser-result', requestId: message.requestId, error: error.message || 'Browser action failed.' }); }
          catch { /* The MCP request will time out if Chrome disconnects mid-call. */ }
        });
        return;
      }
      publishNativeEvent(message);
    });
    port.onDisconnect.addListener(() => {
      const error = chrome.runtime.lastError?.message || 'The local Bob companion disconnected.';
      if (nativePort === port) nativePort = null;
      publishNativeEvent({ type: 'error', requestId: 'connection', error });
      reconnectTimer = setTimeout(connectNativeHost, 1_500);
    });
    port.postMessage({ type: 'ping', requestId: `bridge-${crypto.randomUUID()}` });
    return port;
  } catch {
    nativePort = null;
    reconnectTimer = setTimeout(connectNativeHost, 2_000);
    return null;
  }
}

async function runBrowserTool(message) {
  const args = message.arguments && typeof message.arguments === 'object' ? message.arguments : {};
  const tool = message.tool;
  if (tool === 'list_tabs') {
    if (!(await chrome.permissions.contains({ permissions: ['tabs'] }))) throw new Error('Listing all tabs needs the optional Chrome tabs permission. Enable it in extension Settings first.');
    return (await chrome.tabs.query({})).slice(0, 100).map((tab) => ({ id: tab.id, title: tab.title || '', url: tab.url || '', active: Boolean(tab.active), windowId: tab.windowId }));
  }
  if (tool === 'open_search') {
    const query = typeof args.query === 'string' ? args.query.trim().slice(0, 500) : '';
    if (!query) throw new Error('A search query is required.');
    const tab = await chrome.tabs.create({ url: `https://www.google.com/search?q=${encodeURIComponent(query)}`, active: args.active !== false });
    return { tabId: tab.id, url: tab.url || '', title: tab.title || '', message: 'Search opened. Wait for the tab to finish loading, then call read_page with this tabId.' };
  }
  if (tool === 'capture_screenshot') {
    let tabId = Number.isInteger(args.tabId) ? args.tabId : null;
    if (tabId == null) tabId = (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id ?? null;
    const tab = Number.isInteger(tabId) ? await chrome.tabs.get(tabId).catch(() => null) : null;
    if (!tab?.url || !/^https?:/.test(tab.url)) throw new Error('Choose a regular HTTP or HTTPS tab for screenshot capture.');
    const origin = new URL(tab.url).origin;
    if (!(await chrome.permissions.contains({ origins: [`${origin}/*`] }))) throw new Error(`Chrome has not granted page access to ${origin}; open that tab and use Add page once, then retry.`);
    await chrome.tabs.update(tabId, { active: true });
    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 55 });
    const encoded = dataUrl?.split(',')[1] || '';
    if (!encoded || encoded.length > 1_200_000) throw new Error('The screenshot is larger than the safe transfer limit. Reduce the browser zoom or capture a smaller visible area.');
    return { mimeType: 'image/jpeg', data: encoded, title: tab.title || '', url: tab.url, capturedAt: new Date().toISOString(), captureType: 'visible-viewport' };
  }
  if (tool === 'capture_image') {
    const imageUrl = typeof args.src === 'string' ? args.src.slice(0, 4_096) : '';
    let parsedImageUrl;
    try { parsedImageUrl = new URL(imageUrl); } catch { throw new Error('Provide an image URL returned in a captured page.'); }
    if (!['http:', 'https:'].includes(parsedImageUrl.protocol)) throw new Error('Only HTTP or HTTPS image assets can be returned.');
    const { conversationId = 'default' } = await chrome.storage.local.get('conversationId');
    const { pageContexts = {} } = await chrome.storage.session.get('pageContexts');
    const pages = Array.isArray(pageContexts[conversationId]) ? pageContexts[conversationId] : [];
    if (!pages.some((page) => Array.isArray(page.images) && page.images.some((image) => image.src === parsedImageUrl.href))) {
      throw new Error('Capture the page first; image tools only fetch image URLs found in its captured image list.');
    }
    if (!(await chrome.permissions.contains({ origins: [`${parsedImageUrl.origin}/*`] }))) {
      throw new Error(`Chrome has not granted access to image host ${parsedImageUrl.origin}. Grant site access in extension Settings, then retry.`);
    }
    const response = await fetch(parsedImageUrl.href, { credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer' });
    if (!response.ok) throw new Error(`The image server returned HTTP ${response.status}.`);
    const mimeType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mimeType)) throw new Error('This image format is not supported for transfer (SVG and unknown types are excluded).');
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (!bytes.length || bytes.length > 700_000) throw new Error('The image exceeds the 700 KB transfer limit.');
    let binary = '';
    for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    return { mimeType, data: btoa(binary), title: parsedImageUrl.pathname.split('/').pop() || 'Page image', url: parsedImageUrl.href, capturedAt: new Date().toISOString(), captureType: 'page-image-asset' };
  }
  if (tool === 'read_video_transcript') {
    let tabId = Number.isInteger(args.tabId) ? args.tabId : null;
    if (tabId == null) tabId = (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id ?? null;
    const tab = Number.isInteger(tabId) ? await chrome.tabs.get(tabId).catch(() => null) : null;
    if (!tab?.url || !/^https?:/.test(tab.url) || !/(^|\.)youtube\.com$|(^|\.)youtu\.be$/i.test(new URL(tab.url).hostname)) {
      throw new Error('Open a YouTube video tab first, then call this tool with its tabId.');
    }
    const origin = new URL(tab.url).origin;
    if (!(await chrome.permissions.contains({ origins: [`${origin}/*`] }))) throw new Error(`Chrome has not granted page access to ${origin}; open the video and use Add page once, then retry.`);
    const [extracted] = await chrome.scripting.executeScript({ target: { tabId }, func: () => {
      const player = window.ytInitialPlayerResponse || document.querySelector('ytd-player #movie_player')?.getPlayerResponse?.();
      const details = player?.videoDetails || {};
      const tracks = player?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
      return { title: String(details.title || document.title || '').slice(0, 500), videoId: String(details.videoId || '').slice(0, 64), tracks: tracks.slice(0, 30).map((track) => ({ baseUrl: track.baseUrl, language: track.languageCode, label: track.name?.simpleText || track.languageCode, kind: track.kind || 'standard' })) };
    } });
    const details = extracted?.result;
    const tracks = Array.isArray(details?.tracks) ? details.tracks : [];
    if (!tracks.length) throw new Error('This YouTube page does not expose captions. Try a video with captions enabled.');
    const requestedLanguage = typeof args.language === 'string' ? args.language.slice(0, 24).toLowerCase() : '';
    const selected = requestedLanguage
      ? tracks.find((track) => String(track.language).toLowerCase() === requestedLanguage)
      : tracks.find((track) => track.kind !== 'asr') || tracks[0];
    if (!selected) throw new Error(`No ${requestedLanguage} caption track was found. Available languages: ${tracks.map((track) => track.language).join(', ')}`);
    let captionUrl;
    try { captionUrl = new URL(selected.baseUrl); } catch { throw new Error('YouTube returned an invalid caption URL.'); }
    if (captionUrl.protocol !== 'https:' || !/(^|\.)youtube\.com$/i.test(captionUrl.hostname) || !captionUrl.pathname.includes('/api/timedtext')) throw new Error('YouTube returned an unsupported caption source.');
    if (!(await chrome.permissions.contains({ origins: [`${captionUrl.origin}/*`] }))) throw new Error(`Chrome has not granted access to the caption host ${captionUrl.origin}. Grant that YouTube site permission in extension Settings, then retry.`);
    captionUrl.searchParams.set('fmt', 'json3');
    const response = await fetch(captionUrl.href, { credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer' });
    if (!response.ok) throw new Error(`YouTube captions returned HTTP ${response.status}.`);
    const raw = await response.text();
    if (raw.length > 1_500_000) throw new Error('The transcript exceeds the 1.5 MB safety limit.');
    let payload;
    try { payload = JSON.parse(raw); } catch { throw new Error('YouTube did not return a readable caption transcript.'); }
    const segments = [];
    let totalChars = 0;
    for (const event of Array.isArray(payload.events) ? payload.events : []) {
      const text = Array.isArray(event.segs) ? event.segs.map((part) => String(part.utf8 || '')).join('').replace(/\s+/g, ' ').trim() : '';
      if (!text || /^\[.*\]$/.test(text)) continue;
      totalChars += text.length;
      if (segments.length >= 500 || totalChars > 60_000) break;
      segments.push({ startSeconds: Math.max(0, Number(event.tStartMs || 0) / 1000), durationSeconds: Math.max(0, Number(event.dDurationMs || 0) / 1000), text });
    }
    if (!segments.length) throw new Error('The selected YouTube caption track has no transcript segments.');
    return { title: details.title, url: tab.url, videoId: details.videoId, language: selected.language, trackLabel: selected.label, autoGenerated: selected.kind === 'asr', capturedAt: new Date().toISOString(), segments, truncated: segments.length >= 500 || totalChars > 60_000, sourceType: 'YouTube caption track' };
  }
  if (tool === 'read_page' || tool === 'capture_page') {
    let tabId = Number.isInteger(args.tabId) ? args.tabId : null;
    if (tabId == null) tabId = (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id ?? null;
    if (!Number.isInteger(tabId)) throw new Error('No active tab is available. Provide a tabId from list_tabs.');
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab?.url || !/^https?:/.test(tab.url)) throw new Error('This tab cannot be read. Choose a regular HTTP or HTTPS page.');
    const origin = new URL(tab.url).origin;
    if (!(await chrome.permissions.contains({ origins: [`${origin}/*`] }))) throw new Error(`Chrome has not granted page access to ${origin}. Open that tab and use Add page once to grant access, then retry.`);
    const [injected] = await chrome.scripting.executeScript({ target: { tabId }, func: scanPage, args: [{ deepScan: args.deepScan === true }] });
    if (!injected?.result) throw new Error('Chrome did not return page content. Check that the page has finished loading.');
    const page = { ...injected.result, id: crypto.randomUUID(), tabId };
    const { conversationId = 'default' } = await chrome.storage.local.get('conversationId');
    const { pageContexts = {} } = await chrome.storage.session.get('pageContexts');
    const current = Array.isArray(pageContexts[conversationId]) ? pageContexts[conversationId] : [];
    const update = upsertCapturedPage(current.slice(-MAX_CAPTURED_PAGES), page);
    if (!update.added) throw new Error(`This chat already has ${MAX_CAPTURED_PAGES} pages. Remove one in the extension before adding another.`);
    pageContexts[conversationId] = update.pages;
    await chrome.storage.session.set({ pageContexts });
    publishNativeEvent({ type: 'pages-updated', conversationId });
    return { ...page, addedToCurrentChat: true, pageLimit: MAX_CAPTURED_PAGES };
  }
  if (tool === 'inspect_elements') {
    let tabId = Number.isInteger(args.tabId) ? args.tabId : null;
    if (tabId == null) tabId = (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id ?? null;
    const tab = Number.isInteger(tabId) ? await chrome.tabs.get(tabId).catch(() => null) : null;
    if (!tab?.url || !/^https?:/.test(tab.url)) throw new Error('Choose a regular HTTP or HTTPS tab to inspect.');
    const origin = new URL(tab.url).origin;
    if (!(await chrome.permissions.contains({ origins: [`${origin}/*`] }))) throw new Error(`Chrome has not granted page access to ${origin}; use Add page once, then retry.`);
    const selector = typeof args.selector === 'string' ? args.selector.slice(0, 300) : '';
    const limit = Math.max(1, Math.min(50, Number(args.limit) || 25));
    const [inspected] = await chrome.scripting.executeScript({ target: { tabId }, args: [{ selector, limit }], func: ({ selector, limit }) => {
      let nodes;
      try {
        nodes = selector ? [...document.querySelectorAll(selector)] : [...document.querySelectorAll('h1,h2,h3,a,button,[role],input,select,textarea')];
      } catch { return { error: 'The CSS selector is invalid.' }; }
      const items = [];
      for (const element of nodes) {
        if (items.length >= limit) break;
        if (!element.getClientRects().length) continue;
        const tag = element.tagName.toLowerCase();
        const type = (element.getAttribute('type') || '').toLowerCase();
        const labels = element.labels ? [...element.labels].map((label) => label.innerText).join(' ') : '';
        const text = tag === 'input' || tag === 'textarea' || tag === 'select' ? '' : String(element.innerText || element.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 300);
        let href = '';
        if (element instanceof HTMLAnchorElement || element instanceof HTMLAreaElement) {
          try { const parsed = new URL(element.href); href = `${parsed.origin}${parsed.pathname}`; } catch { /* Skip malformed links. */ }
        }
        items.push({ tag, type: type === 'password' ? 'password (value omitted)' : type, role: String(element.getAttribute('role') || ''), name: String(element.getAttribute('aria-label') || labels || element.getAttribute('title') || '').slice(0, 200), text, id: String(element.id || '').slice(0, 100), className: String(typeof element.className === 'string' ? element.className : '').slice(0, 160), href });
      }
      return { title: String(document.title || '').slice(0, 300), url: `${location.origin}${location.pathname}`, selector: selector || '(common content and controls)', count: items.length, items };
    } });
    if (inspected?.result?.error) throw new Error(inspected.result.error);
    return inspected?.result || { title: tab.title || '', url: origin, count: 0, items: [] };
  }
  if (tool === 'get_captured_pages') {
    const { conversationId = 'default' } = await chrome.storage.local.get('conversationId');
    const { pageContexts = {} } = await chrome.storage.session.get('pageContexts');
    return Array.isArray(pageContexts[conversationId]) ? pageContexts[conversationId] : [];
  }
  if (tool === 'export_research') {
    const local = await chrome.storage.local.get(['conversationId', 'conversations']);
    const conversationId = typeof args.conversationId === 'string' ? args.conversationId.slice(0, 128) : local.conversationId;
    if (typeof conversationId !== 'string' || !/^[a-zA-Z0-9._:-]{1,128}$/.test(conversationId)) throw new Error('No valid research chat is selected for export.');
    const conversations = Array.isArray(local.conversations) ? local.conversations : [];
    const chat = conversations.find((item) => item?.id === conversationId);
    if (!chat) throw new Error('That conversation was not found in local extension storage.');
    const { pageContexts = {} } = await chrome.storage.session.get('pageContexts');
    const bundle = {
      format: 'ibm-bob-browser-agent-research',
      formatVersion: 1,
      exportedAt: new Date().toISOString(),
      conversationId,
      title: String(chat.title || 'Browser research').slice(0, 500),
      messages: Array.isArray(chat.messages) ? chat.messages.slice(-500) : [],
      sources: Array.isArray(pageContexts[conversationId]) ? pageContexts[conversationId].slice(0, MAX_CAPTURED_PAGES) : [],
    };
    const size = new TextEncoder().encode(JSON.stringify(bundle)).byteLength;
    if (size > 1_500_000) throw new Error('This research chat is larger than the 1.5 MB local export limit. Export fewer pages or a shorter chat.');
    return bundle;
  }
  throw new Error(`Unknown browser tool: ${String(tool).slice(0, 80)}`);
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'native-request' || !message.message || typeof message.message !== 'object') return false;
  const payload = message.message;
  if (!['chat', 'cancel', 'mcp-connect', 'mcp-call', 'mcp-disconnect', 'ping'].includes(payload.type)) {
    sendResponse({ error: 'Unsupported local companion request.' });
    return false;
  }
  const port = connectNativeHost();
  if (!port) { sendResponse({ error: 'The local Bob companion is reconnecting. Retry shortly.' }); return false; }
  try { port.postMessage(payload); sendResponse({ accepted: true }); }
  catch { sendResponse({ error: 'Could not send the request to the local Bob companion.' }); }
  return false;
});

chrome.runtime.onInstalled.addListener(() => { connectNativeHost(); });
chrome.runtime.onStartup.addListener(() => { connectNativeHost(); });
connectNativeHost();

// Handle the toolbar action explicitly so the clicked page is the context
// whose temporary `activeTab` grant the panel uses. A side-panel document can
// otherwise query the wrong focused tab after Chrome moves focus into the panel.
// `setPanelBehavior()` persists across extension reloads, so explicitly turn
// off the old automatic behavior before relying on `action.onClicked`.
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch((error) => {
  console.error('Could not disable automatic side-panel opening:', error);
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch((error) => {
    console.error('Could not reset side-panel behavior after installation:', error);
  });
});

chrome.action.onClicked.addListener((tab) => {
  if (!tab?.id) return;
  let captureTargetOrigin = '';
  try {
    const pageUrl = new URL(tab.url || '');
    if (pageUrl.protocol === 'http:' || pageUrl.protocol === 'https:') captureTargetOrigin = pageUrl.origin;
  } catch { /* Unsupported pages have no site-session key. */ }
  // Keep open() in the original action gesture. Awaiting storage first can
  // expire Chrome's user-gesture token and make the panel open a no-op.
  chrome.storage.session.get('tabSiteOrigins').then(({ tabSiteOrigins = {} }) => {
    if (captureTargetOrigin) tabSiteOrigins[tab.id] = captureTargetOrigin;
    else delete tabSiteOrigins[tab.id];
    return chrome.storage.session.set({
      captureTargetTabId: tab.id,
      captureTargetOrigin,
      tabSiteOrigins,
    });
  }).catch((error) => {
    console.error('Could not save the selected capture tab:', error);
  });
  chrome.sidePanel.open({ tabId: tab.id }).catch((error) => {
    console.error('Could not open the Bob side panel for the selected tab:', error);
  });
});
