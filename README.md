# CipherPol — AI-Powered Multimodal Misinformation Detection and Fact Verification System

CipherPol is a full-stack web application and Manifest V3 Chrome extension for inspecting suspicious images, videos, captions, text claims, and article URLs through a live **4-stage, 10-agent verification pipeline**.

## Key Features

- **Multimodal Verification Studio (`/analyze`)**: Upload images/videos (drag, drop, browse, or paste), submit text claims, or verify public article URLs.
- **Live 4-Stage / 10-Agent Progress (SSE)**: Streams genuine backend task updates (`pending`, `processing`, `completed`, `failed`, `skipped`) via `POST /api/analyze/stream` — no fake progress timers or artificial percentages.
- **Detailed Verification Reports (`/result/:id`)**: Organized into clearly separated sections **A–J**:
  - A. Submitted Content
  - B. Overall Result (`TRUE`, `MISLEADING`, `FALSE`, `INSUFFICIENT_EVIDENCE` + Evidence-Support Score)
  - C. Image & Metadata Analysis (dimensions, format, SHA-256 digest, EXIF/GPS/C2PA markers, manipulation/synthetic indicators)
  - D. Visual Intelligence (objects, scene summary, OCR text, landmarks, geographical clues)
  - E. Caption & Claim Analysis (extracted claims, dates, locations, entities, numerical claims)
  - F. External Evidence (supporting & contradicting sources with clickable safe URLs)
  - G. Historical Image Investigation
  - H. Geolocation Investigation
  - I. Cross-Verification Synthesis
  - J. Final Explanation & Limitations
- **Real PDF Report Download**: Branded `.pdf` export via `jsPDF` including embedded previews, sections A–J, clickable source URLs, and disclaimers.
- **Scenarios Page (`/scenarios`)**: Seven clearly labeled educational misinformation scenarios covering old images as recent events, false captions, AI-generated images, manipulated photos, incorrect locations, misleading news claims, and out-of-context links.
- **Verification Archive (`/history`)**: Private per-user Cloud Firestore archive (with local guest fallback), search, verdict filter, date filter, newest/oldest sorting, PDF export, and confirmed deletion.
- **Methodology (`/methodology`) & About (`/about`)**: Transparent explanation of the 4 stages, 10 agents, workflow data flow, verdict glossary, tech stack, and limitations.
- **Account & Settings (`/settings`)**: Profile management, password reset request (with Google-account note), sign-out, and permanent account deletion with typed confirmation.
- **Chrome Extension (`/extension`)**: Manifest V3 companion supporting right-click image/text verification, accessible DOM capture with manual fallback, and live backend analysis.

## Architecture

1. **Stage 1 — Image and Metadata Forensics**: Input & Content Extraction Agent (1), Image Forensics Agent (2)
2. **Stage 2 — Visual and Textual Intelligence**: Visual Intelligence Agent (3), NLP & Claim Extraction Agent (4)
3. **Stage 3 — Evidence Retrieval and Investigation**: Web Research Agent (5), Historical Image Investigation Agent (6), Geolocation Investigation Agent (7)
4. **Stage 4 — Multimodal Reasoning and Verdict Synthesis**: Cross-Verification Agent (8), Verdict & Reasoning Agent (9), Report Generation Agent (10)

## Environment & External Setup

- **`GEMINI_API_KEY`**: Configured in server environment / AI Studio Secrets (never exposed to the client).
- **Firebase**: Pre-configured in `firebase-applet-config.json` with Google Sign-In and Firestore security rules in `firestore.rules`. To enable email/password sign-in or password reset emails for non-Google users, enable the **Email/Password** provider in the Firebase Console.
- **Chrome Extension**: Load `/extension` as an unpacked extension in `chrome://extensions` (Developer mode) and point the backend URL to your running CipherPol server.

## Security Controls

- All AI API calls execute strictly on the server with `process.env.GEMINI_API_KEY`.
- Uploaded media is validated for MIME type and byte limits; server-side URL validation blocks `localhost`, private, and link-local addresses against SSRF.
- External links check for `http://` or `https://` before rendering clickable anchors.
- Firestore rules enforce default-deny, verified-user ownership, Master Gate existence checks, strict field whitelists, and block base64 data blobs.

## Disclaimer

CipherPol produces analytical signals for informational and media-literacy workflows — never definitive legal or forensic proof.
