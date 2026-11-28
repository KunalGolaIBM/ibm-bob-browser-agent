const MEMBER_FIELDS = ['member', 'author', 'owner', 'admin'];

export function isValidBobHiveMemberId(value) {
  return typeof value === 'string' && /^[a-z0-9_-]{1,40}$/.test(value);
}

export function prepareMcpToolArguments(tool, input, credentials = {}) {
  const args = input && typeof input === 'object' && !Array.isArray(input) ? { ...input } : {};
  const properties = tool?.inputSchema?.properties;
  if (!properties || typeof properties !== 'object') return args;

  const member = typeof credentials.member === 'string' ? credentials.member.trim() : '';
  const key = typeof credentials.key === 'string' ? credentials.key : '';
  if (member) {
    const field = MEMBER_FIELDS.find((candidate) => Object.hasOwn(properties, candidate));
    if (field && !args[field]) args[field] = member;
  }
  if (key && Object.hasOwn(properties, 'member_key') && !args.member_key) args.member_key = key;
  return args;
}

export function redactMcpToolArguments(input) {
  const args = input && typeof input === 'object' && !Array.isArray(input) ? { ...input } : {};
  if (typeof args.member_key === 'string' && args.member_key) args.member_key = '[redacted]';
  return args;
}
