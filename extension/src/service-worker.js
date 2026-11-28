// Handle the toolbar action explicitly so the clicked page is the context
// whose temporary `activeTab` grant the panel uses. A side-panel document can
// otherwise query the wrong focused tab after Chrome moves focus into the panel.
// `setPanelBehavior()` persists across extension reloads, so explicitly turn
// off the old automatic behavior before relying on `action.onClicked`.
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch((error) => {
  console.error('Could not disable automatic side-panel opening:', error);
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch((error) => {
    console.error('Could not reset side-panel behavior after installation:', error);
  });
});

chrome.action.onClicked.addListener((tab) => {
  if (!tab?.id) return;
  // Keep open() in the original action gesture. Awaiting storage first can
  // expire Chrome's user-gesture token and make the panel open a no-op.
  chrome.storage.session.set({ captureTargetTabId: tab.id, captureTargetGestureId: crypto.randomUUID() }).catch((error) => {
    console.error('Could not save the selected capture tab:', error);
  });
  chrome.sidePanel.open({ tabId: tab.id }).catch((error) => {
    console.error('Could not open the Bob side panel for the selected tab:', error);
  });
});
