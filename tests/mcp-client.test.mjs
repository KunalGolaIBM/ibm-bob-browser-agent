import assert from 'node:assert/strict';
import test from 'node:test';
import { StreamableHttpMcpClient, validateMcpServerConfig } from '../companion/mcp-client.mjs';

const server = {
  name: 'Synthetic BobHive',
  type: 'streamable-http',
  url: 'http://127.0.0.1:3333/mcp',
  headers: { 'x-bobhive-member': 'member-example', 'x-bobhive-key': 'key-example' },
};

test('validates streamable HTTP endpoints and rejects unsafe header configuration', () => {
  assert.equal(validateMcpServerConfig(server).url, server.url);
  assert.throws(() => validateMcpServerConfig({ ...server, url: 'file:///etc/passwd' }), /HTTP\(S\)/);
  assert.throws(() => validateMcpServerConfig({ ...server, headers: { Authorization: 'bad\r\nheader' } }), /header value/);
  assert.throws(() => validateMcpServerConfig({ ...server, headers: { 'MCP-Session-Id': 'override' } }), /reserved/);
});

test('initializes, discovers tools, and calls an explicitly approved tool with session and auth headers', async () => {
  const calls = [];
  const fetchImpl = async (_url, options) => {
    const payload = JSON.parse(options.body);
    calls.push({ payload, headers: options.headers });
    if (payload.method === 'initialize') {
      return Response.json({ jsonrpc: '2.0', id: payload.id, result: { protocolVersion: '2025-03-26', serverInfo: { name: 'Synthetic BobHive', version: '1.0' }, capabilities: { tools: {} } } }, { headers: { 'Mcp-Session-Id': 'synthetic-session' } });
    }
    if (payload.method === 'notifications/initialized') return new Response(null, { status: 202 });
    if (payload.method === 'tools/list') return Response.json({ jsonrpc: '2.0', id: payload.id, result: { tools: [{ name: 'save_research', description: 'Save a research note.', inputSchema: { type: 'object', properties: { text: { type: 'string' } } } }] } });
    if (payload.method === 'tools/call') return Response.json({ jsonrpc: '2.0', id: payload.id, result: { content: [{ type: 'text', text: 'Saved.' }] } });
    throw new Error('Unexpected MCP method');
  };
  const client = new StreamableHttpMcpClient(server, { fetchImpl });
  const initialized = await client.initialize();
  assert.equal(initialized.serverInfo.name, 'Synthetic BobHive');
  const tools = await client.listTools();
  assert.equal(tools[0].name, 'save_research');
  await assert.rejects(client.callTool('save_research', { text: 'research' }), /explicit user approval/);
  const result = await client.callTool('save_research', { text: 'research' }, { userApproved: true });
  assert.equal(result.content[0].text, 'Saved.');
  assert.equal(calls[1].payload.method, 'notifications/initialized');
  assert.equal(calls[2].headers['MCP-Session-Id'], 'synthetic-session');
  assert.equal(calls[3].headers['x-bobhive-member'], 'member-example');
  assert.equal(calls[3].headers['x-bobhive-key'], 'key-example');
  assert.equal(calls[3].payload.params.name, 'save_research');
});

test('negotiates the previous MCP protocol and does not expose network error details', async () => {
  const methods = [];
  const fetchImpl = async (_url, options) => {
    const payload = JSON.parse(options.body);
    methods.push({ method: payload.method, version: payload.params?.protocolVersion, headerVersion: options.headers['MCP-Protocol-Version'] });
    if (methods.length === 1) return new Response('unsupported protocol', { status: 400 });
    return Response.json({ jsonrpc: '2.0', id: payload.id, result: { protocolVersion: '2024-11-05', serverInfo: { name: 'Legacy MCP' }, capabilities: {} } });
  };
  const client = new StreamableHttpMcpClient(server, { fetchImpl });
  const initialized = await client.initialize();
  assert.equal(initialized.protocolVersion, '2024-11-05');
  assert.equal(methods[1].version, '2024-11-05');
  assert.equal(methods[1].headerVersion, '2024-11-05');

  const failing = new StreamableHttpMcpClient(server, { fetchImpl: async () => { throw new Error('request failed: key-example'); } });
  await assert.rejects(failing.initialize(), (error) => {
    assert.match(error.message, /Could not reach/);
    assert.doesNotMatch(error.message, /key-example/);
    return true;
  });
});

test('parses Streamable HTTP server-sent events and enforces the response size limit', async () => {
  let callCount = 0;
  const fetchImpl = async (_url, options) => {
    const payload = JSON.parse(options.body);
    callCount += 1;
    if (payload.method === 'initialize') return Response.json({ jsonrpc: '2.0', id: payload.id, result: { protocolVersion: '2025-03-26', serverInfo: { name: 'SSE MCP' }, capabilities: {} } });
    if (payload.method === 'notifications/initialized') return new Response(null, { status: 202 });
    if (payload.method === 'tools/list') {
      const event = `event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: payload.id, result: { tools: [{ name: 'read_note', inputSchema: { type: 'object' } }] } })}\n\n`;
      return new Response(event, { headers: { 'content-type': 'text/event-stream' } });
    }
    throw new Error('Unexpected MCP method');
  };
  const client = new StreamableHttpMcpClient(server, { fetchImpl });
  await client.initialize();
  assert.equal((await client.listTools())[0].name, 'read_note');
  assert.equal(callCount, 3);

  const oversized = new StreamableHttpMcpClient(server, {
    maxResponseBytes: 180,
    fetchImpl: async (_url, options) => {
      const payload = JSON.parse(options.body);
      if (payload.method === 'initialize') return Response.json({ jsonrpc: '2.0', id: payload.id, result: { protocolVersion: '2025-03-26', serverInfo: { name: 'MCP' }, capabilities: {} } });
      if (payload.method === 'notifications/initialized') return new Response(null, { status: 202 });
      return Response.json({ jsonrpc: '2.0', id: payload.id, result: { tools: [{ name: 'large', description: 'x'.repeat(300) }] } });
    },
  });
  await oversized.initialize();
  await assert.rejects(oversized.listTools(), /size limit/);
});
