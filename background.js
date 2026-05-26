let sidePanelPort = null;

chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ windowId: tab.windowId });
});

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'sidepanel') return;
  sidePanelPort = port;
  port.onDisconnect.addListener(() => { sidePanelPort = null; });

  port.onMessage.addListener(async (msg) => {
    const tabs = await chrome.tabs.query({ url: 'https://web.telegram.org/k/*' });
    if (!tabs.length) return;
    try {
      await chrome.tabs.sendMessage(tabs[0].id, msg);
    } catch {
      await chrome.scripting.executeScript({ target: { tabId: tabs[0].id }, files: ['content.js'] });
      await chrome.tabs.sendMessage(tabs[0].id, msg);
    }
  });
});

// Relay PROGRESS and DONE from content script to side panel
chrome.runtime.onMessage.addListener((msg) => {
  if ((msg.type === 'PROGRESS' || msg.type === 'DONE') && sidePanelPort) {
    try {
      sidePanelPort.postMessage(msg);
    } catch {
      sidePanelPort = null;
    }
  }
});
