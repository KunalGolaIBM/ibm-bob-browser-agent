import { normalizeConversationMode } from './conversation-context.js';
import { createBackup, mergeBackup, parseBackup } from './data-portability.js';

const status = document.querySelector('#settings-status');
const radios = [...document.querySelectorAll('input[name="conversation-mode"]')];
const autoFollow = document.querySelector('#auto-follow-pages');
const autoFollowAccess = document.querySelector('#auto-follow-access');
const backupStatus = document.querySelector('#backup-status');
const AUTO_PAGE_ACCESS = { permissions: ['tabs'], origins: ['http://*/*', 'https://*/*'] };

async function refreshAutoFollow() {
  const stored = await chrome.storage.local.get('autoFollowPages');
  const enabled = stored.autoFollowPages === true;
  const granted = await chrome.permissions.contains(AUTO_PAGE_ACCESS);
  autoFollow.checked = enabled && granted;
  if (enabled && !granted) {
    await chrome.storage.local.set({ autoFollowPages: false });
    autoFollowAccess.textContent = 'Chrome access was revoked. Automatic capture is off.';
  } else {
    autoFollowAccess.textContent = granted
      ? 'On. Chrome has granted access to HTTP and HTTPS pages. Captured content stays local until you include it in a message.'
      : 'Off. Turn it on to ask Chrome for access to HTTP and HTTPS pages.';
  }
}

async function loadSettings() {
  const stored = await chrome.storage.local.get('conversationMode');
  const mode = normalizeConversationMode(stored.conversationMode);
  for (const radio of radios) radio.checked = radio.value === mode;
  await refreshAutoFollow();
}

autoFollow.addEventListener('change', async () => {
  if (autoFollow.checked) {
    autoFollow.disabled = true;
    try {
      const granted = await chrome.permissions.request(AUTO_PAGE_ACCESS);
      if (!granted) {
        autoFollow.checked = false;
        status.textContent = 'Chrome did not grant page access. Automatic capture remains off.';
        return;
      }
      await chrome.storage.local.set({ autoFollowPages: true });
      status.textContent = 'Automatic page following is on. Pages are captured locally as you browse.';
    } catch (error) {
      autoFollow.checked = false;
      status.textContent = `Could not enable automatic page following: ${error.message}`;
    } finally {
      autoFollow.disabled = false;
      await refreshAutoFollow();
    }
    return;
  }
  await chrome.storage.local.set({ autoFollowPages: false });
  autoFollowAccess.textContent = 'Off. Existing captured pages remain in their chats until you remove them.';
  status.textContent = 'Automatic page following is off.';
});

chrome.permissions.onRemoved.addListener(() => {
  refreshAutoFollow().catch(() => {});
});

document.querySelector('#export-backup').addEventListener('click', async () => {
  try {
    const [local, session] = await Promise.all([
      chrome.storage.local.get(['conversations', 'conversationMode', 'siteConversationIds']),
      chrome.storage.session.get('pageContexts'),
    ]);
    const backup = createBackup({
      conversations: local.conversations || [],
      conversationMode: local.conversationMode,
      siteConversationIds: local.siteConversationIds || {},
      pageContexts: session.pageContexts || {},
    });
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ibm-bob-browser-agent-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
    backupStatus.textContent = 'Backup downloaded. Store it somewhere private; it includes captured page text.';
  } catch (error) {
    backupStatus.textContent = `Could not export chats: ${error.message}`;
  }
});

const backupFile = document.querySelector('#backup-file');
document.querySelector('#import-backup').addEventListener('click', () => backupFile.click());
backupFile.addEventListener('change', async () => {
  const [file] = backupFile.files || [];
  if (!file) return;
  try {
    const backup = parseBackup(await file.text());
    const [local, session] = await Promise.all([
      chrome.storage.local.get(['conversations', 'siteConversationIds']),
      chrome.storage.session.get('pageContexts'),
    ]);
    const merged = mergeBackup(local.conversations || [], session.pageContexts || {}, backup);
    const origins = { ...(local.siteConversationIds || {}) };
    const knownIds = new Set(merged.conversations.map((chat) => chat.id));
    for (const [origin, id] of Object.entries(backup.siteConversationIds)) {
      if (knownIds.has(id) && !origins[origin]) origins[origin] = id;
    }
    await Promise.all([
      chrome.storage.local.set({ conversations: merged.conversations, siteConversationIds: origins }),
      chrome.storage.session.set({ pageContexts: merged.pageContexts }),
    ]);
    backupStatus.textContent = merged.importedCount
      ? `Imported ${merged.importedCount} chat${merged.importedCount === 1 ? '' : 's'} and their captured pages. Existing chats were preserved.`
      : 'This backup contains no new chats; existing data was left unchanged.';
  } catch (error) {
    backupStatus.textContent = `Could not import this backup: ${error.message}`;
  } finally {
    backupFile.value = '';
  }
});

for (const radio of radios) {
  radio.addEventListener('change', async () => {
    if (!radio.checked) return;
    try {
      await chrome.storage.local.set({ conversationMode: radio.value });
      status.textContent = 'Saved on this device.';
    } catch (error) {
      status.textContent = `Could not save this setting: ${error.message}`;
    }
  });
}

document.querySelector('#back-to-chat').addEventListener('click', () => window.close());
loadSettings().catch((error) => { status.textContent = `Could not load settings: ${error.message}`; });
