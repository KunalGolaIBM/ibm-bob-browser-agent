const DEFAULT_PROTOCOL_VERSION = '2025-03-26';
const COMPATIBLE_PROTOCOL_VERSION = '2024-11-05';
const MAX_RESPONSE_BYTES = 512 * 1024;
const MAX_TOOL_ARGUMENT_BYTES = 64 * 1024;
const RESERVED_HEADERS = new Set(['accept', 'content-type', 'mcp-protocol-version', 'mcp-session-id']);

export function validateMcpServerConfig(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('MCP server configuration must be an object.');
  if (input.type !== 'streamable-http') throw new Error('Only Streamable HTTP MCP servers are supported by this connector.');
  let endpoint;
  try { endpoint = new URL(input.url); } catch { throw new Error('MCP server URL is invalid.'); }
  if (!['http:', 'https:'].includes(endpoint.protocol) || endpoint.username || endpoint.password || endpoint.hash) {
    throw new Error('MCP server URL must be an HTTP(S) endpoint without embedded credentials or a fragment.');
  }
  const headers = {};
  const sourceHeaders = input.headers && typeof input.headers === 'object' && !Array.isArray(input.headers) ? input.headers : {};
  const entries = Object.entries(sourceHeaders);
  if (entries.length > 32) throw new Error('MCP server configuration has too many custom headers.');
  for (const [name, value] of entries) {
    if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]{1,100}$/.test(name) || RESERVED_HEADERS.has(name.toLowerCase())) {
      throw new Error('MCP server has an invalid or reserved custom header.');
    }
    if (typeof value !== 'string' || value.length > 2_048 || /[\r\n]/.test(value)) throw new Error('MCP server header value is invalid.');
    headers[name] = value;
  }
  return { name: typeof input.name === 'string' ? input.name.trim().slice(0, 100) : endpoint.hostname, type: input.type, url: endpoint.href, headers };
}

function parseSseJson(text) {
  const messages = [];
  let dataLines = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
    else if (!line && dataLines.length) {
      try { messages.push(JSON.parse(dataLines.join('\n'))); } catch { /* Ignore non-JSON notifications. */ }
      dataLines = [];
    }
  }
  if (dataLines.length) {
    try { messages.push(JSON.parse(dataLines.join('\n'))); } catch { /* Ignore non-JSON notifications. */ }
  }
  return messages;
}

async function readTextLimited(response, maxBytes) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error('MCP server response exceeds the local size limit.');
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, size).toString('utf8');
}

export class StreamableHttpMcpClient {
  #config;
  #fetch;
  #protocolVersion = DEFAULT_PROTOCOL_VERSION;
  #sessionId = '';
  #nextId = 1;
  #initialized = false;

  constructor(config, { fetchImpl = globalThis.fetch, timeoutMs = 15_000, maxResponseBytes = MAX_RESPONSE_BYTES } = {}) {
    this.#config = validateMcpServerConfig(config);
    if (typeof fetchImpl !== 'function') throw new Error('Fetch is not available in this companion runtime.');
    this.#fetch = fetchImpl;
    this.timeoutMs = timeoutMs;
    this.maxResponseBytes = maxResponseBytes;
  }

  async #post(payload, { allowInitializeFallback = false } = {}) {
    const headers = {
      ...this.#config.headers,
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': this.#protocolVersion,
    };
    if (this.#sessionId) headers['MCP-Session-Id'] = this.#sessionId;
    let response;
    try {
      response = await this.#fetch(this.#config.url, {
        method: 'POST', headers, redirect: 'error',
        body: JSON.stringify(payload), signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new Error('Could not reach the configured MCP server. Check its URL, network access, and credentials.');
    }
    if (allowInitializeFallback && response.status === 400 && this.#protocolVersion === DEFAULT_PROTOCOL_VERSION) {
      this.#protocolVersion = COMPATIBLE_PROTOCOL_VERSION;
      if (payload.params && typeof payload.params === 'object') payload.params.protocolVersion = COMPATIBLE_PROTOCOL_VERSION;
      return this.#post(payload);
    }
    this.#sessionId = response.headers.get('mcp-session-id') || this.#sessionId;
    if (payload.method?.startsWith('notifications/')) {
      if (!response.ok && response.status !== 202) throw new Error(`MCP server rejected a notification (HTTP ${response.status}).`);
      return null;
    }
    if (!response.ok) throw new Error(`MCP server returned HTTP ${response.status}.`);
    const text = await readTextLimited(response, this.maxResponseBytes);
    const messages = response.headers.get('content-type')?.includes('text/event-stream') ? parseSseJson(text) : [JSON.parse(text)];
    const result = messages.find((message) => message?.id === payload.id);
    if (!result) throw new Error('MCP server response did not match the request.');
    if (result.error) throw new Error(`MCP server returned JSON-RPC error ${Number(result.error.code) || 'unknown'}.`);
    return result.result;
  }

  async initialize() {
    const result = await this.#post({
      jsonrpc: '2.0', id: this.#nextId++, method: 'initialize',
      params: {
        protocolVersion: this.#protocolVersion,
        capabilities: {},
        clientInfo: { name: 'ibm-bob-browser-agent', version: '0.1.0' },
      },
    }, { allowInitializeFallback: true });
    if (!result || typeof result.protocolVersion !== 'string' || !result.serverInfo) throw new Error('MCP server returned an invalid initialization result.');
    this.#protocolVersion = result.protocolVersion;
    await this.#post({ jsonrpc: '2.0', method: 'notifications/initialized' });
    this.#initialized = true;
    return {
      protocolVersion: result.protocolVersion,
      serverInfo: {
        name: typeof result.serverInfo.name === 'string' ? result.serverInfo.name.slice(0, 100) : 'MCP server',
        version: typeof result.serverInfo.version === 'string' ? result.serverInfo.version.slice(0, 80) : '',
      },
    };
  }

  async listTools() {
    if (!this.#initialized) throw new Error('Initialize the MCP connection before listing tools.');
    const result = await this.#post({ jsonrpc: '2.0', id: this.#nextId++, method: 'tools/list', params: {} });
    if (!Array.isArray(result?.tools)) throw new Error('MCP server returned an invalid tools list.');
    return result.tools.slice(0, 30).map((tool) => ({
      name: typeof tool?.name === 'string' ? tool.name.slice(0, 150) : '',
      description: typeof tool?.description === 'string' ? tool.description.slice(0, 800) : '',
      inputSchema: tool?.inputSchema && typeof tool.inputSchema === 'object'
        ? (Buffer.byteLength(JSON.stringify(tool.inputSchema), 'utf8') <= 2_048 ? tool.inputSchema : { type: 'object', description: 'Schema omitted because it exceeds the display limit.' })
        : { type: 'object' },
      annotations: tool?.annotations && typeof tool.annotations === 'object' ? tool.annotations : {},
    })).filter((tool) => tool.name);
  }

  async callTool(name, args, { userApproved = false } = {}) {
    if (!this.#initialized) throw new Error('Initialize the MCP connection before calling tools.');
    if (!userApproved) throw new Error('This MCP tool needs explicit user approval before it can run.');
    if (typeof name !== 'string' || !/^[^\u0000-\u001f\u007f]{1,150}$/.test(name)) throw new Error('MCP tool name is invalid.');
    const safeArgs = args && typeof args === 'object' && !Array.isArray(args) ? args : {};
    if (Buffer.byteLength(JSON.stringify(safeArgs), 'utf8') > MAX_TOOL_ARGUMENT_BYTES) throw new Error('MCP tool arguments exceed the local size limit.');
    const result = await this.#post({ jsonrpc: '2.0', id: this.#nextId++, method: 'tools/call', params: { name, arguments: safeArgs } });
    const normalized = {
      isError: result?.isError === true,
      ...(result?.structuredContent && typeof result.structuredContent === 'object'
        && Buffer.byteLength(JSON.stringify(result.structuredContent), 'utf8') <= 16_000
        ? { structuredContent: result.structuredContent } : {}),
      content: Array.isArray(result?.content) ? result.content.slice(0, 10).map((item) => ({
        type: typeof item?.type === 'string' ? item.type.slice(0, 40) : 'text',
        ...(typeof item?.text === 'string' ? { text: item.text.slice(0, 4_000) } : {}),
      })) : [],
    };
    return normalized;
  }
}
