import { normalizeConversationMode } from './conversation-context.js';

const status = document.querySelector('#settings-status');
const radios = [...document.querySelectorAll('input[name="conversation-mode"]')];
const autoFollow = document.querySelector('#auto-follow-pages');
const autoFollowAccess = document.querySelector('#auto-follow-access');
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
