import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import { MAX_CAPTURED_PAGES, pagesForMessage, upsertCapturedPage } from '../extension/src/page-context.js';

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

test('page text is omitted unless the user selects it for this message', () => {
  const pages = [{ url: 'https://example.test/a' }, { url: 'https://example.test/b' }];
  assert.deepEqual(pagesForMessage(pages, false), []);
  assert.deepEqual(pagesForMessage(pages, true), pages);
});

test('toolbar action binds the clicked tab and opens without waiting for storage', async () => {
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
    storage: { session: { set(value) { calls.push(['store', value]); return new Promise((resolve) => { releaseStorage = resolve; }); } } },
  };
  vm.runInNewContext(await readFile(new URL('../extension/src/service-worker.js', import.meta.url), 'utf8'), {
    chrome,
    crypto: { randomUUID: () => 'gesture-token' },
    console,
  });

  onClicked({ id: 42 });
  assert.deepEqual(calls.map(([name]) => name), ['behavior', 'store', 'open']);
  assert.equal(calls[1][1].captureTargetTabId, 42);
  assert.equal(calls[1][1].captureTargetGestureId, 'gesture-token');
  assert.equal(calls[2][1].tabId, 42);
  releaseStorage();
});

test('extension does not request broad tab or host access', async () => {
  const manifest = JSON.parse(await readFile(new URL('../extension/manifest.json', import.meta.url), 'utf8'));
  assert.ok(!manifest.permissions.includes('tabs'));
  assert.deepEqual(manifest.host_permissions || [], []);
  assert.ok(manifest.permissions.includes('activeTab'));
});
