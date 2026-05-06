const ICON_ACTIVE = {
  "16": "icons/icon16.png",
  "32": "icons/icon32.png",
  "48": "icons/icon48.png",
  "128": "icons/icon128.png"
};

const ICON_INACTIVE = {
  "16": "icons/icon16-gray.png",
  "32": "icons/icon32-gray.png",
  "48": "icons/icon48-gray.png",
  "128": "icons/icon128-gray.png"
};

const GITHUB_HOSTNAMES = ['github.com', 'gist.github.com'];

function isGitHubUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && GITHUB_HOSTNAMES.includes(parsed.hostname);
  } catch {
    return false;
  }
}

async function updateIcon(tabId, url) {
  const isActive = isGitHubUrl(url);
  try {
    await chrome.action.setIcon({
      tabId: tabId,
      path: isActive ? ICON_ACTIVE : ICON_INACTIVE
    });
    if (isActive) {
      chrome.action.enable(tabId);
    } else {
      chrome.action.disable(tabId);
    }
  } catch (e) {
    if (!e.message?.includes('No tab with id')) {
      console.warn('updateIcon failed:', e.message);
    }
  }
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url) {
    updateIcon(tabId, changeInfo.url);
  } else if (changeInfo.status === 'complete' && tab.url) {
    updateIcon(tabId, tab.url);
  }
});

chrome.tabs.onActivated.addListener((activeInfo) => {
  chrome.tabs.get(activeInfo.tabId, (tab) => {
    if (chrome.runtime.lastError) return;
    if (tab.url) {
      updateIcon(activeInfo.tabId, tab.url);
    }
  });
});

chrome.windows.onFocusChanged.addListener((windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) return;
  chrome.tabs.query({ active: true, windowId: windowId }, (tabs) => {
    if (tabs[0]?.url) {
      updateIcon(tabs[0].id, tabs[0].url);
    }
  });
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.tabs.query({}, (tabs) => {
    tabs.forEach(tab => {
      if (tab.url) {
        updateIcon(tab.id, tab.url);
      }
    });
  });
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getCurrentUrl') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.url) {
        sendResponse({ url: tabs[0].url, isGitHub: isGitHubUrl(tabs[0].url) });
      } else {
        sendResponse({ url: '', isGitHub: false });
      }
    });
    return true;
  }
  if (request.action === 'checkUrl') {
    sendResponse({ isGitHub: isGitHubUrl(request.url) });
    return true;
  }
});
