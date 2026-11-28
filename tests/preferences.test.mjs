import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPreferences, DEFAULT_PREFERENCES, normalizePreferences } from '../extension/src/preferences.js';

test('appearance preferences have safe defaults and reject unknown themes', () => {
  assert.deepEqual(normalizePreferences(), DEFAULT_PREFERENCES);
  assert.deepEqual(normalizePreferences({ theme: 'system', animations: false, sounds: true }), { theme: 'system', animations: false, sounds: true });
  assert.equal(normalizePreferences({ theme: 'ultraviolet' }).theme, 'system');
  assert.equal(normalizePreferences({ sounds: 'yes' }).sounds, false);
});

test('appearance preferences apply stable data attributes to a document body', () => {
  const body = { dataset: {} };
  applyPreferences(body, { theme: 'dark', animations: false });
  assert.deepEqual(body.dataset, { theme: 'dark', animations: 'off' });
});
