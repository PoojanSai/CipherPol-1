// CipherPol background service worker (Manifest V3)
// Minimal permissions: only stores the pending user-selected verification target.
// Does NOT collect or transmit browsing history.

const CONTEXT_IMAGE_ID = 'cipherpol-verify-image';
const CONTEXT_TEXT_ID = 'cipherpol-verify-text';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: CONTEXT_IMAGE_ID,
    title: 'Verify Image with CipherPol',
    contexts: ['image'],
  });
  chrome.contextMenus.create({
    id: CONTEXT_TEXT_ID,
    title: 'Verify Selected Claim with CipherPol',
    contexts: ['selection'],
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  let pageContext = { caption: '', url: info.pageUrl || tab?.url || '' };

  if (tab?.id) {
    try {
      const response = await chrome.tabs.sendMessage(tab.id, {
        type: 'CIPHERPOL_EXTRACT_CONTEXT',
        srcUrl: info.srcUrl || '',
        selectionText: info.selectionText || '',
      });
      if (response && typeof response === 'object') {
        pageContext = {
          caption: response.caption || '',
          url: response.url || pageContext.url,
        };
      }
    } catch {
      // Third-party DOM may restrict messaging; fallback to contextMenu fields only.
    }
  }

  const pendingPayload =
    info.menuItemId === CONTEXT_IMAGE_ID
      ? {
          modality: 'image',
          imageUrl: info.srcUrl || '',
          text: pageContext.caption || '',
          sourceUrl: pageContext.url,
          capturedAt: Date.now(),
        }
      : {
          modality: 'text',
          imageUrl: '',
          text: (info.selectionText || pageContext.caption || '').trim(),
          sourceUrl: pageContext.url,
          capturedAt: Date.now(),
        };

  await chrome.storage.local.set({ cipherpolPending: pendingPayload });

  // Attempt to open popup directly (Chrome 127+); otherwise update badge to prompt user.
  if (chrome.action && typeof chrome.action.openPopup === 'function') {
    try {
      await chrome.action.openPopup();
      return;
    } catch {
      // Fallback to badge prompt
    }
  }
  chrome.action.setBadgeText({ text: '1' });
  chrome.action.setBadgeBackgroundColor({ color: '#4F46E5' });
});
