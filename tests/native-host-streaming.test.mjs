import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const hostPath = fileURLToPath(new URL('../companion/native-host.mjs', import.meta.url));

function encodeFrame(value) {
  const body = Buffer.from(JSON.stringify(value));
  const header = Buffer.alloc(4);
  header.writeUInt32LE(body.length);
  return Buffer.concat([header, body]);
}

test('native host streams Bob output and cancels the matching Bob process', { skip: process.platform !== 'darwin', timeout: 10_000 }, async () => {
  const temporary = await mkdtemp(join(tmpdir(), 'bob-native-host-test-'));
  const fakeBob = join(temporary, 'bob-fake');
  const dataDir = join(temporary, 'data');
  await writeFile(fakeBob, `#!/usr/bin/env node
if (process.argv.includes('--version')) { process.stdout.write('1.0.4\\n'); process.exit(0); }
process.stdout.write(JSON.stringify({type:'message',role:'assistant',content:'Synthetic ',delta:'Synthetic '})+'\\n');
process.on('SIGTERM',()=>process.exit(0));
setTimeout(()=>process.exit(0),60000);
`);
  await chmod(fakeBob, 0o700);
  const host = spawn(process.execPath, [hostPath], {
    env: { ...process.env, BOB_COMMAND: fakeBob, BOB_API_KEY: 'test-only-not-a-secret', BOB_COMPANION_DATA_DIR: dataDir },
    stdio: ['pipe', 'pipe', 'ignore'],
  });
  let buffer = Buffer.alloc(0);
  const queue = [];
  const waiters = new Map();
  host.stdout.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 4) {
      const length = buffer.readUInt32LE(0);
      if (buffer.length < length + 4) return;
      const body = buffer.subarray(4, length + 4);
      buffer = buffer.subarray(length + 4);
      let frame;
      try { frame = JSON.parse(body.toString('utf8')); } catch { continue; }
      const waiter = waiters.get(frame.type);
      if (waiter) { waiters.delete(frame.type); waiter(frame); } else queue.push(frame);
    }
  });
  const next = (type) => {
    const existing = queue.findIndex((frame) => frame.type === type);
    if (existing >= 0) return Promise.resolve(queue.splice(existing, 1)[0]);
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { waiters.delete(type); reject(new Error(`Timed out waiting for ${type}.`)); }, 5_000);
      waiters.set(type, (frame) => { clearTimeout(timeout); resolve(frame); });
    });
  };
  try {
    const requestId = 'stream-cancel-test';
    const statusPromise = next('status');
    const deltaPromise = next('delta');
    host.stdin.write(encodeFrame({ type: 'chat', requestId, conversationId: 'test-chat', text: 'Synthetic streaming test.' }));
    assert.equal((await statusPromise).state, 'started');
    const delta = await deltaPromise;
    assert.equal(delta.requestId, requestId);
    assert.equal(delta.text, 'Synthetic ');
    const cancelledPromise = next('cancelled');
    host.stdin.write(encodeFrame({ type: 'cancel', requestId: 'cancel-control', targetRequestId: requestId }));
    assert.equal((await cancelledPromise).requestId, requestId);
  } finally {
    host.stdin.end();
    host.kill('SIGTERM');
    await new Promise((resolve) => host.once('close', resolve));
    await rm(temporary, { recursive: true, force: true });
  }
});
