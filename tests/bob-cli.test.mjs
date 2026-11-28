import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBobArguments, parseBobAnswer, parseBobVersion } from '../companion/bob-cli.mjs';

test('detects both legacy and current Bob Shell version strings', () => {
  assert.deepEqual(parseBobVersion('1.0.4'), { major: 1, minor: 0, patch: 4, text: '1.0.4' });
  assert.deepEqual(parseBobVersion('Bob Shell v2.0.9'), { major: 2, minor: 0, patch: 9, text: '2.0.9' });
  assert.equal(parseBobVersion('not a version'), null);
});

test('builds a bounded Bob Shell v2 read-only command without adding prompt text to argv', () => {
  const args = buildBobArguments(parseBobVersion('2.0.9'), { maxCost: '0.25', maxTurns: '4' });
  assert.deepEqual(args, [
    'run', '--mode', 'ask', '--format', 'json', '--max-cost', '0.25', '--max-turns', '4',
    '--disable-tool-groups', 'read,edit,execute,browser,mcp,skill,todo,subagent,mode',
  ]);
  assert.ok(!args.includes('page content'));
});

test('retains the installed Bob Shell v1 invocation and parses both output formats', () => {
  assert.deepEqual(buildBobArguments(parseBobVersion('1.0.4')), [
    '--chat-mode', 'ask', '--output-format', 'json', '--max-coins', '0.5', '--sandbox', '--prompt', '',
  ]);
  assert.equal(parseBobAnswer('{"last_message":"Bob answer"}'), 'Bob answer');
  assert.equal(parseBobAnswer('---output---\nLegacy answer\n---output---'), 'Legacy answer');
  assert.throws(() => parseBobAnswer('{}'), /incomplete/);
});
