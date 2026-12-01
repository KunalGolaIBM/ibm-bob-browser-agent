import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import os from 'node:os';
import { resolve } from 'node:path';
import { unlink } from 'node:fs/promises';

const socketPath = resolve(os.tmpdir(), `ibm-bob-browser-test-${process.pid}.sock`);
process.env.BOB_BROWSER_BRIDGE_SOCKET = socketPath;
const { dispatchMcp, callExtension } = await import('../companion/browser-mcp.mjs');

test('MCP initialize and tools/list expose the first bidirectional browser tools', async () => {
  const init = await dispatchMcp({ jsonrpc: '2.0', id: 1, method: 'initialize' });
  assert.equal(init.result.serverInfo.name, 'ibm-bob-browser-agent');
  assert.ok(init.result.capabilities.tools);
  const listing = await dispatchMcp({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.deepEqual(listing.result.tools.map((tool) => tool.name), ['list_tabs', 'open_search', 'read_page', 'capture_page', 'get_captured_pages']);
});

test('MCP tool calls round-trip over the private companion socket', async () => {
  await unlink(socketPath).catch(() => {});
  const server = net.createServer((socket) => {
    let buffer = '';
    socket.setEncoding('utf8');
    socket.on('data', (chunk) => {
      buffer += chunk;
      const end = buffer.indexOf('\n');
      if (end < 0) return;
      const request = JSON.parse(buffer.slice(0, end));
      assert.equal(request.type, 'browser-call');
      assert.equal(request.tool, 'open_search');
      socket.end(`${JSON.stringify({ requestId: request.requestId, result: { tabId: 17, query: request.arguments.query } })}\n`);
    });
  });
  await new Promise((resolveListen, reject) => server.listen(socketPath, (error) => error ? reject(error) : resolveListen()));
  try {
    const response = await dispatchMcp({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'open_search', arguments: { query: 'MCP browser bridge' } } });
    assert.equal(response.result.structuredContent.tabId, 17);
    assert.match(response.result.content[0].text, /MCP browser bridge/);
  } finally {
    await new Promise((resolveClose) => server.close(resolveClose));
    await unlink(socketPath).catch(() => {});
  }
});

test('MCP unknown tools fail without contacting the extension', async () => {
  const response = await dispatchMcp({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'run_arbitrary_code', arguments: {} } });
  assert.equal(response.result.isError, true);
  assert.match(response.result.content[0].text, /Unknown tool/);
});
