export function parseBobVersion(text) {
  const match = String(text || '').match(/(?:version\s*)?v?(\d+)\.(\d+)\.(\d+)/i);
  return match ? { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]), text: `${match[1]}.${match[2]}.${match[3]}` } : null;
}

export function buildBobArguments(version, { maxCost = '0.5', maxTurns = '5', legacyMaxCoins = '0.5' } = {}) {
  if (version?.major >= 2) {
    return [
      'run', '--mode', 'ask', '--format', 'json',
      '--max-cost', String(maxCost), '--max-turns', String(maxTurns),
      '--disable-tool-groups', 'read,edit,execute,browser,mcp,skill,todo,subagent,mode',
    ];
  }
  if (version?.major === 1) {
    return [
      '--chat-mode', 'ask', '--output-format', 'json',
      '--max-coins', String(legacyMaxCoins), '--sandbox',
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
    const match = String(stdout || '').match(/---output---\s*([\s\S]*?)\s*---output---/);
    if (match) answer = match[1].trim();
  }
  if (!answer.trim()) throw new Error('Bob Shell returned an incomplete response.');
  return answer.trim().slice(0, 12_000);
}
