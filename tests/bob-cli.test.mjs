import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBobArguments, parseBobAnswer, parseBobStreamAnswer, parseBobStreamEvent, parseBobVersion } from '../companion/bob-cli.mjs';

test('detects both legacy and current Bob Shell version strings', () => {
  assert.deepEqual(parseBobVersion('1.0.4'), { major: 1, minor: 0, patch: 4, text: '1.0.4' });
  assert.deepEqual(parseBobVersion('Bob Shell v2.0.9'), { major: 2, minor: 0, patch: 9, text: '2.0.9' });
  assert.equal(parseBobVersion('not a version'), null);
});

test('builds a bounded Bob Shell v2 read-only command without adding prompt text to argv', () => {
  const args = buildBobArguments(parseBobVersion('2.0.9'), { maxCost: '0.25', maxTurns: '4' });
  assert.deepEqual(args, [
    'run', '--mode', 'ask', '--format', 'stream-json', '--max-cost', '0.25', '--max-turns', '4',
    '--disable-tool-groups', 'read,edit,execute,browser,mcp,skill,todo,subagent,mode', '--disable-mcp',
  ]);
  assert.ok(!args.includes('page content'));
});

test('passes an optional team ID for general-scope Bob API keys', () => {
  const args = buildBobArguments(parseBobVersion('2.1.0'), { teamId: 'team-123' });
  assert.deepEqual(args.slice(-2), ['--team-id', 'team-123']);
  assert.equal(buildBobArguments(parseBobVersion('2.1.0')).includes('--team-id'), false);
});

test('enables only the MCP tool group in browser-tools mode and isolates it from file and action tools', () => {
  const args = buildBobArguments(parseBobVersion('2.1.0'), { browserTools: true });
  assert.deepEqual(args, [
    'run', '--mode', 'ask', '--format', 'stream-json', '--max-cost', '0.5', '--max-turns', '5',
    '--disable-tool-groups', 'read,edit,execute,browser,skill,todo,subagent,mode',
  ]);
  assert.equal(args.includes('--disable-mcp'), false);
  assert.throws(() => buildBobArguments(parseBobVersion('1.0.4'), { browserTools: true }), /Bob Shell 2/);
});

test('retains the installed Bob Shell v1 invocation and parses both output formats', () => {
  assert.deepEqual(buildBobArguments(parseBobVersion('1.0.4')), [
    '--chat-mode', 'ask', '--output-format', 'stream-json', '--max-coins', '0.5', '--sandbox',
    '--allowed-mcp-server-names', '__ibm_bob_browser_agent_no_mcp__', '--prompt', '',
  ]);
  assert.equal(parseBobAnswer('{"last_message":"Bob answer"}'), 'Bob answer');
  assert.equal(parseBobAnswer('---output---\nLegacy answer\n---output---'), 'Legacy answer');
  assert.throws(() => parseBobAnswer('{}'), /incomplete/);
});

test('Bob stream-json forwards assistant deltas and excludes reasoning/tool events', () => {
  const assistant = JSON.stringify({ type: 'message', role: 'assistant', content: 'Hello ', delta: 'Hello ' });
  const reasoning = JSON.stringify({ type: 'message', role: 'assistant', isReasoning: true, content: 'private reasoning', delta: 'private reasoning' });
  const tool = JSON.stringify({ type: 'tool_use', tool_name: 'read_file' });
  const final = JSON.stringify({ type: 'message', role: 'assistant', content: 'world', delta: 'world' });
  assert.deepEqual(parseBobStreamEvent(assistant), { delta: 'Hello ' });
  assert.equal(parseBobStreamEvent(reasoning), null);
  assert.equal(parseBobStreamEvent(tool), null);
  const stream = [assistant, reasoning, tool, final, JSON.stringify({ type: 'result', status: 'success' })].join('\n');
  assert.equal(parseBobStreamAnswer(stream), 'Hello world');
  assert.equal(parseBobAnswer(stream), 'Hello world');
});

test('Bob stream-json preserves whitespace-only chunks between words and Markdown blocks', () => {
  const stream = [
    { type: 'message', role: 'assistant', delta: 'A' },
    { type: 'message', role: 'assistant', delta: ' ' },
    { type: 'message', role: 'assistant', delta: 'bold' },
    { type: 'message', role: 'assistant', delta: '\n\n' },
    { type: 'message', role: 'assistant', delta: '- item' },
  ].map(JSON.stringify).join('\n');
  assert.deepEqual(parseBobStreamEvent(JSON.stringify({ type: 'message', role: 'assistant', delta: '\n\n' })), { delta: '\n\n' });
  assert.equal(parseBobStreamAnswer(stream), 'A bold\n\n- item');
});

test('Bob stream output removes known CLI warning and completion bookkeeping', () => {
  const warning = 'The --prompt (-p) flag has been deprecated and will be removed in a future version. Please use a positional argument for your prompt. See bob-shell --help for more information. ';
  const marker = ' [using tool attempt_completion: Successfully completed | Cost: 0.05]';
  const line = JSON.stringify({ type: 'message', role: 'assistant', delta: `${warning}STREAM PASS${marker}`, content: `${warning}STREAM PASS${marker}` });
  assert.deepEqual(parseBobStreamEvent(line), { delta: 'STREAM PASS' });
  assert.equal(parseBobStreamAnswer(line), 'STREAM PASS');
});
