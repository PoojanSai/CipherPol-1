# CipherPol Browser Extension (Manifest V3)

Companion Chrome/Edge extension for verifying visible images, captions, and text claims directly from any webpage using the CipherPol backend.

## Features

- **Right-click verification**:
  - **Verify Image with CipherPol** on any accessible image.
  - **Verify Selected Claim with CipherPol** on any highlighted text.
- **Active tab capture** for regular articles and social platforms (Instagram, Facebook, LinkedIn, X) using accessible DOM elements only.
- **Manual fallback**: When a platform blocks automatic extraction or image hotlinking, you can edit or paste the claim, caption, or URL directly before submitting.
- **Live results**: Calls the same backend `POST /api/analyze` endpoint and displays the verdict (`TRUE`, `MISLEADING`, `FALSE`, or `INSUFFICIENT_EVIDENCE`), evidence-support score, summary, key findings, and a link to open CipherPol.

## Minimal Permissions & Privacy

- `activeTab`: Reads the active tab only when you click **Capture Active Tab** or use the context menu.
- `contextMenus`: Adds the two CipherPol right-click actions.
- `scripting`: Supports contextual DOM inspection requested by the user.
- `storage`: Stores your configured backend URL and the current pending item locally.
- **No browsing history collection**: The extension never logs, tracks, or transmits unrelated browsing activity.

## Local Installation (Developer Mode)

1. Open Chrome and navigate to `chrome://extensions`.
2. Toggle **Developer mode** ON (top right).
3. Click **Load unpacked** and select this `/extension` directory.
4. Click the CipherPol extension icon, confirm the **CipherPol Backend URL** (defaults to `http://localhost:3000`, or set your deployed app URL), and click **Verify Now**.

## Notes & Limitations

- Some social platforms enforce strict cross-origin protections that prevent fetching raw image bytes directly; in those cases, the extension falls back to URL verification or manual caption input.
- All results represent analytical signals rather than definitive legal proof.
