export function parseBobVersion(text) {
  const match = String(text || '').match(/(?:version\s*)?v?(\d+)\.(\d+)\.(\d+)/i);
  return match ? { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]), text: `${match[1]}.${match[2]}.${match[3]}` } : null;
}

export function buildBobArguments(version, { maxCost = '0.5', maxTurns = '5', legacyMaxCoins = '0.5', teamId = '', browserTools = false } = {}) {
  if (browserTools && version?.major < 2) throw new Error('Browser tools require Bob Shell 2 or later.');
  if (version?.major >= 2) {
    const args = [
      'run', '--mode', 'ask', '--format', 'stream-json',
      '--max-cost', String(maxCost), '--max-turns', String(maxTurns),
      '--disable-tool-groups', browserTools ? 'read,edit,execute,browser,skill,todo,subagent,mode' : 'read,edit,execute,browser,mcp,skill,todo,subagent,mode',
    ];
    if (!browserTools) args.push('--disable-mcp');
    if (typeof teamId === 'string' && teamId.trim()) args.push('--team-id', teamId.trim());
    return args;
  }
  if (version?.major === 1) {
    return [
      '--chat-mode', 'ask', '--output-format', 'stream-json',
      '--max-coins', String(legacyMaxCoins), '--sandbox',
      '--allowed-mcp-server-names', '__ibm_bob_browser_agent_no_mcp__',
      '--prompt', '',
    ];
  }
  throw new Error('Unsupported or unrecognized Bob Shell CLI version. Check BOB_COMMAND and update the companion adapter.');
}

export function parseBobAnswer(stdout) {
  let answer = '';
  try {
    const result = JSON.parse(String(stdout || '').trim());
    answer = typeof result.last_message === 'string' ? result.last_message
      : typeof result.answer === 'string' ? result.answer
        : typeof result.response === 'string' ? result.response
          : typeof result.output === 'string' ? result.output : '';
  } catch {
    answer = parseBobStreamAnswer(stdout);
  }
  if (!answer) {
    const match = String(stdout || '').match(/---output---\s*([\s\S]*?)\s*---output---/);
    if (match) answer = match[1].trim();
  }
  if (!answer.trim()) throw new Error('Bob Shell returned an incomplete response.');
  return normalizeBobCliText(answer).slice(0, 12_000);
}

function stripBobCliMetadata(value) {
  return String(value || '')
    .replace(/^The --prompt \(-p\) flag has been deprecated and will be removed in a future version\.\s*Please use a positional argument for your prompt\.\s*See bob-shell --help for more information\.\s*/i, '')
    .replace(/\s*\[using tool attempt_completion:[^\]]*\]\s*$/i, '');
}

function normalizeBobCliText(value) {
  return stripBobCliMetadata(value).trim();
}

export function parseBobStreamEvent(line) {
  let event;
  try { event = JSON.parse(line); } catch { return null; }
  if (event?.type !== 'message' || event.role !== 'assistant' || event.isReasoning === true) return null;
  const delta = stripBobCliMetadata(typeof event.delta === 'string' ? event.delta : typeof event.content === 'string' ? event.content : '');
  // Whitespace-only chunks are meaningful in streamed Markdown: dropping them
  // merges words and removes paragraph/list boundaries in the final answer.
  return delta.length ? { delta: delta.slice(0, 8_000) } : null;
}

export function parseBobStreamAnswer(stdout) {
  const deltas = [];
  let finalAnswer = '';
  for (const line of String(stdout || '').split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      const event = JSON.parse(line);
      if (event?.type === 'result' && typeof event.last_message === 'string') finalAnswer = event.last_message;
      const chunk = parseBobStreamEvent(line);
      if (chunk) deltas.push(chunk.delta);
    } catch { /* Ignore malformed non-event lines; the complete answer is validated below. */ }
  }
  return normalizeBobCliText(finalAnswer || deltas.join('')).slice(0, 12_000);
}
