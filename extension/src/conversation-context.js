export const CONVERSATION_MODES = Object.freeze({
  MULTI_PAGE: 'multi-page',
  SITE_SESSION: 'site-session',
});

export function normalizeConversationMode(value) {
  return Object.values(CONVERSATION_MODES).includes(value)
    ? value
    : CONVERSATION_MODES.MULTI_PAGE;
}

export function originForSiteSession(url) {
  try {
    const parsed = new URL(url);
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.origin : '';
  } catch {
    return '';
  }
}

export function conversationForSite(origin, siteConversationIds) {
  return origin && typeof siteConversationIds?.[origin] === 'string'
    ? siteConversationIds[origin]
    : '';
}

export function assignConversationToSite(siteConversationIds, origin, conversationId) {
  if (!origin || !conversationId) return { ...siteConversationIds };
  return { ...siteConversationIds, [origin]: conversationId };
}
