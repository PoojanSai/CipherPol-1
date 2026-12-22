// CipherPol content script
// Runs only on explicit request from the extension to inspect accessible DOM elements
// near a user-selected image or post. Works across regular sites and social platforms
// (Instagram, Facebook, LinkedIn, X) with graceful manual fallback when inaccessible.

function extractNearbyCaption(targetImg) {
  if (!targetImg) return '';
  if (targetImg.alt && targetImg.alt.trim().length > 8) {
    return targetImg.alt.trim().slice(0, 600);
  }
  const container =
    targetImg.closest('article') ||
    targetImg.closest('[role="article"]') ||
    targetImg.closest('figure') ||
    targetImg.parentElement?.parentElement;

  if (!container) return '';

  // Try platform-friendly caption selectors before falling back to trimmed text
  const candidates = [
    container.querySelector('figcaption'),
    container.querySelector('[data-testid="tweetText"]'),
    container.querySelector('.feed-shared-update-v2__description'),
    container.querySelector('h1, h2, p'),
  ];
  for (const node of candidates) {
    const text = node?.textContent?.trim();
    if (text && text.length >= 12) {
      return text.slice(0, 600);
    }
  }
  return '';
}

function findImageBySrc(srcUrl) {
  if (!srcUrl) return null;
  const imgs = Array.from(document.querySelectorAll('img'));
  return (
    imgs.find((img) => img.currentSrc === srcUrl || img.src === srcUrl) ||
    imgs.find((img) => img.naturalWidth >= 240 && img.naturalHeight >= 180) ||
    null
  );
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'CIPHERPOL_EXTRACT_CONTEXT') return false;

  const selection = (message.selectionText || window.getSelection()?.toString() || '').trim();
  const img = findImageBySrc(message.srcUrl);
  const caption = selection || extractNearbyCaption(img);

  sendResponse({
    url: window.location.href,
    caption: caption.slice(0, 800),
    imageUrl: img?.currentSrc || img?.src || message.srcUrl || '',
    pageTitle: document.title || '',
  });
  return true;
});
