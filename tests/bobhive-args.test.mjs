import assert from 'node:assert/strict';
import test from 'node:test';
import { isValidBobHiveMemberId, prepareMcpToolArguments, redactMcpToolArguments } from '../extension/src/bobhive-args.js';

const credentials = { member: 'kunal', key: 'secret-key' };

test('validates Bob Hive member IDs against the advertised identifier format', () => {
  for (const value of ['kunal', 'team_member-2', 'a'.repeat(40)]) assert.equal(isValidBobHiveMemberId(value), true);
  for (const value of ['', 'UPPER', 'has space', 'a'.repeat(41), null]) assert.equal(isValidBobHiveMemberId(value), false);
});

test('adds Bob Hive identity and key only when the tool schema supports them', () => {
  const tool = { inputSchema: { properties: { member: {}, member_key: {} } } };
  assert.deepEqual(prepareMcpToolArguments(tool, {}, credentials), { member: 'kunal', member_key: 'secret-key' });
  assert.deepEqual(prepareMcpToolArguments({ inputSchema: { properties: { text: {} } } }, {}, credentials), {});
});

test('uses the supported identity field and preserves explicit user arguments', () => {
  const authorTool = { inputSchema: { properties: { author: {}, member_key: {} } } };
  assert.deepEqual(prepareMcpToolArguments(authorTool, { author: 'other', member_key: 'manual-key' }, credentials), {
    author: 'other', member_key: 'manual-key',
  });
  const ownerTool = { inputSchema: { properties: { owner: {}, member_to_remove: {} } } };
  assert.deepEqual(prepareMcpToolArguments(ownerTool, {}, credentials), { owner: 'kunal' });
});

test('redacts the Bob Hive key in approval previews without mutating submitted arguments', () => {
  const input = { member: 'kunal', member_key: 'secret-key' };
  assert.deepEqual(redactMcpToolArguments(input), { member: 'kunal', member_key: '[redacted]' });
  assert.equal(input.member_key, 'secret-key');
});
