import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import { MAX_CAPTURED_PAGES, pagesForMessage, upsertCapturedPage } from '../extension/src/page-context.js';
import { assignConversationToSite, conversationForSite, normalizeConversationMode, originForSiteSession } from '../extension/src/conversation-context.js';
import { scanPage } from '../extension/src/page-scan.js';
import { BACKUP_FORMAT, MAX_BACKUP_BYTES, createBackup, mergeBackup, parseBackup } from '../extension/src/data-portability.js';

test('captured page sources accumulate, refresh in place, and stay bounded', () => {
  let pages = [];
  for (let index = 0; index < MAX_CAPTURED_PAGES; index += 1) {
    const result = upsertCapturedPage(pages, { id: `page-${index}`, url: `https://example.test/${index}` });
    assert.equal(result.added, true);
    pages = result.pages;
  }

  const refreshed = upsertCapturedPage(pages, { id: 'new-id', url: 'https://example.test/1', text: 'updated' });
  assert.equal(refreshed.added, true);
  assert.equal(refreshed.replaced, true);
  assert.equal(refreshed.pages.length, MAX_CAPTURED_PAGES);
  assert.equal(refreshed.pages[1].id, 'page-1');
  assert.equal(refreshed.pages[1].text, 'updated');

  const overflow = upsertCapturedPage(refreshed.pages, { id: 'overflow', url: 'https://example.test/extra' });
  assert.equal(overflow.added, false);
  assert.equal(overflow.pages.length, MAX_CAPTURED_PAGES);
});

test('captured pages are included by default and the Settings preference can disable them', () => {
  const pages = [{ url: 'https://example.test/a' }, { url: 'https://example.test/b' }];
  assert.deepEqual(pagesForMessage(pages), pages);
  assert.deepEqual(pagesForMessage(pages, false), []);
  assert.deepEqual(pagesForMessage(pages, true), pages);
});

test('backup import validates its format, bounds captured pages, and merges without replacing existing chats', () => {
  const backup = createBackup({
    conversations: [{ id: 'imported-chat', title: 'Research', messages: [{ role: 'user', text: 'Question' }] }],
    siteConversationIds: { 'https://example.test': 'imported-chat' },
    pageContexts: { 'imported-chat': [{ id: 'page', title: 'Source', url: 'https://example.test/article', text: 'Captured text' }] },
    savedMemory: 'Use concise bullet points.',
  });
  const parsed = parseBackup(JSON.stringify(backup));
  assert.equal(parsed.conversations[0].title, 'Research');
  assert.equal(parsed.pageContexts['imported-chat'][0].text, 'Captured text');
  assert.equal(parsed.siteConversationIds['https://example.test'], 'imported-chat');
  assert.equal(parsed.savedMemory, 'Use concise bullet points.');
  const merged = mergeBackup([{ id: 'existing-chat', title: 'Keep me' }], { 'existing-chat': [] }, parsed);
  assert.equal(merged.importedCount, 1);
  assert.equal(merged.conversations[0].id, 'existing-chat');
  assert.equal(merged.pageContexts['imported-chat'].length, 1);
  assert.equal(merged.savedMemory, 'Use concise bullet points.');
  assert.equal(mergeBackup([], {}, parsed, 'Existing local memory').savedMemory, 'Existing local memory');
  assert.throws(() => parseBackup(JSON.stringify({ ...backup, format: 'wrong' })), /supported/);
  assert.throws(() => parseBackup('x'.repeat(MAX_BACKUP_BYTES + 1)), /5 MB/);
  assert.equal(backup.format, BACKUP_FORMAT);
});

test('site sessions restore by website origin and reject unsupported schemes', () => {
  assert.equal(originForSiteSession('https://example.test/path?q=1'), 'https://example.test');
  assert.equal(originForSiteSession('file:///tmp/page.html'), '');
  assert.equal(originForSiteSession('chrome://extensions'), '');
  const sessions = assignConversationToSite({}, 'https://example.test', 'chat-a');
  assert.equal(conversationForSite('https://example.test', sessions), 'chat-a');
  assert.equal(conversationForSite('https://other.test', sessions), '');
  assert.equal(normalizeConversationMode('unknown'), 'multi-page');
});

test('page scanner restores scroll and returns bounded structure plus available captions', async () => {
  const original = { window: globalThis.window, document: globalThis.document, location: globalThis.location, getSelection: globalThis.getSelection };
  const pageWindow = { innerHeight: 400, scrollY: 55, scrollTo(_x, y) { this.scrollY = Math.max(0, Math.min(y, 600)); } };
  const video = {
    textTracks: [{ language: 'en', label: 'English', cues: [{ startTime: 1.2, text: 'A synthetic caption' }] }],
    duration: 30, poster: 'https://example.test/poster.jpg', title: 'Synthetic clip',
    getAttribute() { return ''; }, closest() { return null; },
  };
  globalThis.window = pageWindow;
  globalThis.location = { href: 'https://example.test/article' };
  globalThis.getSelection = () => ({ toString: () => 'selected phrase' });
  globalThis.document = {
    title: 'Synthetic article',
    documentElement: { scrollHeight: 1_000 },
    body: { scrollHeight: 1_000, innerText: 'Article body with lazy loaded sections.' },
    querySelectorAll(selector) {
      if (selector === 'h1,h2,h3,h4,h5,h6') return [{ tagName: 'H1', innerText: 'Heading' }];
      if (selector === 'a[href]' || selector === 'table' || selector === 'audio') return [];
      if (selector === 'video') return [video];
      return [];
    },
    images: [{ alt: 'Graph', src: 'https://example.test/graph.png', currentSrc: 'https://example.test/graph.png', naturalWidth: 80, naturalHeight: 40 }],
  };
  try {
    const page = await scanPage({ deepScan: true });
    assert.equal(page.title, 'Synthetic article');
    assert.equal(page.text, 'Article body with lazy loaded sections.');
    assert.equal(page.headings[0].text, 'Heading');
    assert.equal(page.images[0].alt, 'Graph');
    assert.equal(page.videos[0].captions[0].segments[0].text, 'A synthetic caption');
    assert.equal(page.deepScanComplete, true);
    assert.equal(pageWindow.scrollY, 55);
  } finally {
    for (const key of Object.keys(original)) {
      if (original[key] === undefined) delete globalThis[key];
      else globalThis[key] = original[key];
    }
  }
});

test('toolbar action opens the panel and records the current site without capturing it', async () => {
  const calls = [];
  let onClicked;
  let releaseStorage;
  const chrome = {
    sidePanel: {
      setPanelBehavior(options) { calls.push(['behavior', options]); return Promise.resolve(); },
      open(options) { calls.push(['open', options]); return Promise.resolve(); },
    },
    runtime: { onInstalled: { addListener() {} } },
    action: { onClicked: { addListener(listener) { onClicked = listener; } } },
    storage: { session: {
      get(key) { calls.push(['get', key]); return Promise.resolve({ tabSiteOrigins: {} }); },
      set(value) { calls.push(['store', value]); return new Promise((resolve) => { releaseStorage = resolve; }); },
    } },
  };
  const workerSource = await readFile(new URL('../extension/src/service-worker.js', import.meta.url), 'utf8');
  const toolbarSource = workerSource.slice(workerSource.indexOf('// Handle the toolbar action explicitly'));
  vm.runInNewContext(toolbarSource, {
    chrome,
    crypto: { randomUUID: () => 'gesture-token' },
    URL,
    console,
  });

  onClicked({ id: 42, url: 'https://example.test/page' });
  assert.deepEqual(calls.map(([name]) => name), ['behavior', 'get', 'open']);
  assert.equal(calls[2][1].tabId, 42);
  await Promise.resolve();
  await Promise.resolve();
  const storedCall = calls.find(([name]) => name === 'store');
  assert.equal(storedCall[1].captureTargetTabId, 42);
  assert.equal(storedCall[1].captureTargetOrigin, 'https://example.test');
  assert.equal(Object.hasOwn(storedCall[1], 'captureTargetGestureId'), false);
  releaseStorage();
});

test('Add page requests access and captures the active tab; sharing is controlled in Settings', async () => {
  const sidepanel = await readFile(new URL('../extension/src/sidepanel.js', import.meta.url), 'utf8');
  const options = await readFile(new URL('../extension/options.html', import.meta.url), 'utf8');
  assert.match(sidepanel, /chrome\.permissions\.request\(AUTO_PAGE_ACCESS\)/);
  assert.match(sidepanel, /chrome\.tabs\.query\(\{ active: true, currentWindow: true \}\)/);
  assert.match(sidepanel, /pagesForMessage\(capturedPages, includeCapturedPagesByDefault\)/);
  assert.doesNotMatch(sidepanel, /include-page/);
  assert.match(options, /id="include-captured-pages" type="checkbox" checked/);
});

test('broad page access is optional and activeTab remains the default', async () => {
  const manifest = JSON.parse(await readFile(new URL('../extension/manifest.json', import.meta.url), 'utf8'));
  assert.ok(!manifest.permissions.includes('tabs'));
  assert.deepEqual(manifest.host_permissions || [], []);
  assert.ok(manifest.permissions.includes('activeTab'));
  assert.deepEqual(manifest.optional_permissions, ['tabs']);
  assert.deepEqual(manifest.optional_host_permissions, ['http://*/*', 'https://*/*']);
});

test('the extension service worker owns Native Messaging and routes browser tools', async () => {
  const worker = await readFile(new URL('../extension/src/service-worker.js', import.meta.url), 'utf8');
  const sidepanel = await readFile(new URL('../extension/src/sidepanel.js', import.meta.url), 'utf8');
  assert.match(worker, /chrome\.runtime\.connectNative\(NATIVE_HOST\)/);
  assert.match(worker, /message\?\.type === 'browser-command'/);
  assert.match(worker, /chrome\.scripting\.executeScript/);
  assert.match(worker, /tool === 'capture_screenshot'/);
  assert.match(worker, /tool === 'capture_image'/);
  assert.match(worker, /tool === 'read_video_transcript'/);
  assert.match(worker, /tool === 'export_research'/);
  assert.match(worker, /tool === 'inspect_elements'/);
  assert.match(worker, /password \(value omitted\)/);
  assert.match(worker, /chrome\.runtime\.onStartup\.addListener/);
  assert.match(sidepanel, /type: 'native-request'/);
  assert.doesNotMatch(sidepanel, /chrome\.runtime\.connectNative/);
});

test('Bob Shell browser tools require an explicit off-by-default Settings opt-in', async () => {
  const optionsHtml = await readFile(new URL('../extension/options.html', import.meta.url), 'utf8');
  const optionsJs = await readFile(new URL('../extension/src/options.js', import.meta.url), 'utf8');
  const sidepanel = await readFile(new URL('../extension/src/sidepanel.js', import.meta.url), 'utf8');
  assert.match(optionsHtml, /id="bob-shell-browser-tools" type="checkbox"/);
  assert.match(optionsHtml, /cannot click, type, open tabs, or change or delete page elements/);
  assert.match(optionsJs, /bobShellBrowserTools: bobShellBrowserTools\.checked/);
  assert.match(sidepanel, /browserTools: bobShellBrowserTools/);
});
