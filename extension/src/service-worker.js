// Handle the toolbar action explicitly so the clicked page is the context
// whose temporary `activeTab` grant the panel uses. A side-panel document can
// otherwise query the wrong focused tab after Chrome moves focus into the panel.
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab?.id) return;
  await chrome.storage.session.set({ captureTargetTabId: tab.id });
  await chrome.sidePanel.open({ tabId: tab.id });
});
