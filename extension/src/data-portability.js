export const BACKUP_FORMAT = 'ibm-bob-browser-agent-backup';
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
const MAX_CHATS = 500;
const MAX_MESSAGES = 500;
const MAX_PAGE_TEXT = 12_000;
const MAX_SAVED_MEMORY = 12_000;

function boundedText(value, max) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function sanitizePage(page) {
  if (!page || typeof page !== 'object' || typeof page.url !== 'string' || !/^https?:\/\//i.test(page.url)) return null;
  return {
    id: boundedText(page.id, 100),
    title: boundedText(page.title, 500),
    url: boundedText(page.url, 2_000),
    capturedAt: boundedText(page.capturedAt, 100),
    selectedText: boundedText(page.selectedText, 2_000),
    text: boundedText(page.text, MAX_PAGE_TEXT),
    headings: Array.isArray(page.headings) ? page.headings.slice(0, 15).map((item) => ({ level: Number(item?.level) || 0, text: boundedText(item?.text, 140) })) : [],
    links: Array.isArray(page.links) ? page.links.slice(0, 12).map((item) => ({ text: boundedText(item?.text, 100), url: boundedText(item?.url, 400) })) : [],
    tables: Array.isArray(page.tables) ? page.tables.slice(0, 2) : [],
    images: Array.isArray(page.images) ? page.images.slice(0, 8) : [],
    videos: Array.isArray(page.videos) ? page.videos.slice(0, 3) : [],
    audio: Array.isArray(page.audio) ? page.audio.slice(0, 3) : [],
    deepScan: page.deepScan === true,
    deepScanComplete: page.deepScanComplete === true,
  };
}

export function createBackup({ conversations = [], conversationMode = 'multi-page', siteConversationIds = {}, pageContexts = {}, savedMemory = '' } = {}) {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    conversationMode,
    siteConversationIds,
    conversations,
    pageContexts,
    savedMemory: boundedText(savedMemory, MAX_SAVED_MEMORY),
  };
}

export function parseBackup(source) {
  if (typeof source !== 'string' || new TextEncoder().encode(source).byteLength > MAX_BACKUP_BYTES) {
    throw new Error('Backup file is larger than the 5 MB import limit.');
  }
  let data;
  try { data = JSON.parse(source); } catch { throw new Error('This file is not valid JSON.'); }
  if (data?.format !== BACKUP_FORMAT || data?.version !== BACKUP_VERSION) throw new Error('This is not a supported IBM Bob Browser Agent backup.');
  if (!Array.isArray(data.conversations) || data.conversations.length > MAX_CHATS) throw new Error('Backup has an invalid or excessive conversation list.');
  const conversations = data.conversations.filter((chat) => chat && typeof chat.id === 'string' && /^[\w-]{1,100}$/.test(chat.id) && !['__proto__', 'constructor', 'prototype'].includes(chat.id))
    .map((chat) => ({
      id: chat.id,
      title: boundedText(chat.title, 200) || 'Imported chat',
      updatedAt: boundedText(chat.updatedAt, 100) || new Date().toISOString(),
      messages: Array.isArray(chat.messages) ? chat.messages.slice(-MAX_MESSAGES).filter((message) => ['user', 'assistant'].includes(message?.role) && typeof message.text === 'string')
        .map((message) => ({ role: message.role, text: boundedText(message.text, 20_000) })) : [],
    }));
  const pageContexts = Object.create(null);
  if (data.pageContexts && typeof data.pageContexts === 'object' && !Array.isArray(data.pageContexts)) {
    for (const [chatId, pages] of Object.entries(data.pageContexts).slice(0, MAX_CHATS)) {
      if (typeof chatId !== 'string' || !Array.isArray(pages)) continue;
      pageContexts[chatId] = pages.slice(0, 4).map(sanitizePage).filter(Boolean);
    }
  }
  const importedIds = new Set(conversations.map((chat) => chat.id));
  const siteConversationIds = Object.create(null);
  if (data.siteConversationIds && typeof data.siteConversationIds === 'object' && !Array.isArray(data.siteConversationIds)) {
    for (const [origin, id] of Object.entries(data.siteConversationIds).slice(0, MAX_CHATS)) {
      if (typeof id === 'string' && importedIds.has(id) && /^https?:\/\//i.test(origin)) siteConversationIds[origin] = id;
    }
  }
  return { conversations, pageContexts, siteConversationIds, savedMemory: boundedText(data.savedMemory, MAX_SAVED_MEMORY) };
}

export function mergeBackup(existingConversations, existingPageContexts, backup, existingSavedMemory = '') {
  const knownIds = new Set((Array.isArray(existingConversations) ? existingConversations : []).map((chat) => chat?.id));
  const imported = backup.conversations.filter((chat) => !knownIds.has(chat.id));
  const pageContexts = { ...(existingPageContexts && typeof existingPageContexts === 'object' ? existingPageContexts : {}) };
  for (const chat of imported) {
    if (backup.pageContexts[chat.id]) pageContexts[chat.id] = backup.pageContexts[chat.id];
  }
  return {
    conversations: [...(existingConversations || []), ...imported],
    pageContexts,
    savedMemory: boundedText(existingSavedMemory, MAX_SAVED_MEMORY) || boundedText(backup.savedMemory, MAX_SAVED_MEMORY),
    importedCount: imported.length,
  };
}
