const DEFAULT_BACKEND = 'http://localhost:3000';

const backendInput = document.getElementById('backend-url');
const imageUrlInput = document.getElementById('image-url');
const sourceUrlInput = document.getElementById('source-url');
const captionInput = document.getElementById('caption-input');
const sectionImage = document.getElementById('section-image');
const sectionUrl = document.getElementById('section-url');
const statusBox = document.getElementById('status-box');
const resultCard = document.getElementById('result-card');
const verifyBtn = document.getElementById('verify-btn');
const captureBtn = document.getElementById('capture-btn');
const tabText = document.getElementById('tab-text');
const tabUrl = document.getElementById('tab-url');
const tabImage = document.getElementById('tab-image');

let activeMode = 'text';

function setMode(mode) {
  activeMode = mode;
  tabText.classList.toggle('active', mode === 'text');
  tabUrl.classList.toggle('active', mode === 'url');
  tabImage.classList.toggle('active', mode === 'image');
  sectionImage.classList.toggle('hidden', mode !== 'image');
  sectionUrl.classList.toggle('hidden', mode !== 'url');
}

function showStatus(message, isError = false) {
  statusBox.textContent = message;
  statusBox.classList.remove('hidden');
  statusBox.classList.toggle('error', isError);
}

function hideStatus() {
  statusBox.classList.add('hidden');
}

function cleanBackendUrl(raw) {
  return (raw || DEFAULT_BACKEND).trim().replace(/\/+$/, '');
}

async function init() {
  chrome.action.setBadgeText({ text: '' });
  const stored = await chrome.storage.local.get(['cipherpolBackendUrl', 'cipherpolPending']);
  backendInput.value = stored.cipherpolBackendUrl || DEFAULT_BACKEND;

  if (stored.cipherpolPending) {
    const p = stored.cipherpolPending;
    if (p.modality === 'image') {
      setMode('image');
      imageUrlInput.value = p.imageUrl || '';
    } else if (p.modality === 'url') {
      setMode('url');
      sourceUrlInput.value = p.sourceUrl || '';
    } else {
      setMode('text');
    }
    if (p.text) captionInput.value = p.text;
    await chrome.storage.local.remove('cipherpolPending');
  }
}

tabText.addEventListener('click', () => setMode('text'));
tabUrl.addEventListener('click', () => setMode('url'));
tabImage.addEventListener('click', () => setMode('image'));

backendInput.addEventListener('change', () => {
  chrome.storage.local.set({ cipherpolBackendUrl: cleanBackendUrl(backendInput.value) });
});

captureBtn.addEventListener('click', async () => {
  hideStatus();
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      showStatus('No active tab detected. Paste content manually below.', true);
      return;
    }
    const response = await chrome.tabs.sendMessage(tab.id, {
      type: 'CIPHERPOL_EXTRACT_CONTEXT',
    });
    if (response?.url) sourceUrlInput.value = response.url;
    if (response?.caption) captionInput.value = response.caption;
    if (response?.imageUrl) imageUrlInput.value = response.imageUrl;
    if (response?.url && !response?.caption) {
      setMode('url');
    }
    showStatus('Captured accessible content from the active tab.');
  } catch {
    showStatus(
      'This site restricts automatic extraction. Paste the claim, caption, or URL manually.',
      true
    );
  }
});

async function tryFetchImageAsDataUrl(url) {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error('Could not fetch image directly.');
  const blob = await resp.blob();
  if (!blob.type.startsWith('image/')) throw new Error('URL did not return an image.');
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image bytes.'));
    reader.readAsDataURL(blob);
  });
  return { dataUrl, mimeType: blob.type };
}

verifyBtn.addEventListener('click', async () => {
  const backendUrl = cleanBackendUrl(backendInput.value);
  await chrome.storage.local.set({ cipherpolBackendUrl: backendUrl });
  resultCard.classList.add('hidden');
  verifyBtn.disabled = true;

  try {
    let payload;
    if (activeMode === 'image') {
      const imgUrl = imageUrlInput.value.trim();
      const text = captionInput.value.trim();
      if (!imgUrl) throw new Error('Enter an accessible image URL or switch to Claim/Text.');
      showStatus('Loading image and running CipherPol 10-agent verification…');
      try {
        const fetched = await tryFetchImageAsDataUrl(imgUrl);
        payload = {
          modality: 'image',
          mediaBase64: fetched.dataUrl,
          mimeType: fetched.mimeType,
          fileName: 'extension_capture.jpg',
          text: text || undefined,
        };
      } catch {
        // Graceful fallback when hotlinking/CORS blocks image bytes
        payload = {
          modality: 'url',
          url: imgUrl,
          text: text || 'Verify the context and authenticity of this linked image.',
        };
      }
    } else if (activeMode === 'url') {
      const targetUrl = sourceUrlInput.value.trim();
      if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
        throw new Error('Enter a valid http:// or https:// URL.');
      }
      showStatus('Inspecting webpage URL via CipherPol backend…');
      payload = {
        modality: 'url',
        url: targetUrl,
        text: captionInput.value.trim() || undefined,
      };
    } else {
      const text = captionInput.value.trim();
      if (text.length < 8) {
        throw new Error('Enter at least 8 characters of text or a claim.');
      }
      showStatus('Running 10-agent fact verification…');
      payload = { modality: 'text', text };
    }

    const res = await fetch(`${backendUrl}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `Backend returned HTTP ${res.status}`);
    }

    const report = data.report;
    const verdict = report.canonicalVerdict || 'INSUFFICIENT_EVIDENCE';
    const evidenceScore =
      typeof report.evidenceScore === 'number'
        ? report.evidenceScore
        : Math.max(0, 100 - Math.round((report.misinformationScore || 0) * 0.65));

    const verdictEl = document.getElementById('verdict-pill');
    verdictEl.textContent = verdict.replace(/_/g, ' ');
    verdictEl.className = `verdict ${verdict}`;
    document.getElementById('score-text').textContent = `Evidence: ${evidenceScore}%`;
    document.getElementById('verdict-headline').textContent = report.verdictHeadline;
    document.getElementById('verdict-summary').textContent = report.summary;

    const listEl = document.getElementById('findings-list');
    listEl.innerHTML = '';
    for (const sig of (report.keySignals || []).slice(0, 3)) {
      const li = document.createElement('li');
      li.textContent = sig;
      listEl.appendChild(li);
    }

    const linkEl = document.getElementById('full-report-link');
    linkEl.href = `${backendUrl}/analyze`;
    linkEl.textContent = `Open CipherPol (${report.id}) →`;

    hideStatus();
    resultCard.classList.remove('hidden');
  } catch (err) {
    showStatus(err instanceof Error ? err.message : 'Verification failed.', true);
  } finally {
    verifyBtn.disabled = false;
  }
});

init();
