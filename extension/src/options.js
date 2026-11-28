import { normalizeConversationMode } from './conversation-context.js';

const status = document.querySelector('#settings-status');
const radios = [...document.querySelectorAll('input[name="conversation-mode"]')];

async function loadSettings() {
  const stored = await chrome.storage.local.get('conversationMode');
  const mode = normalizeConversationMode(stored.conversationMode);
  for (const radio of radios) radio.checked = radio.value === mode;
}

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
