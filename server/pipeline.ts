import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import type {
  AgentExecutionState,
  AgentStatus,
  AnalyzeRequestPayload,
  CanonicalVerdict,
  GroundedSource,
  ModalityType,
  StreamEventPayload,
  VerificationReport,
} from '../src/types/verification.ts';
import {
  AGENT_DEFINITIONS,
  clampScore,
  deduplicateSources,
  extractDomain,
  extractJsonFromModelText,
  isSafePublicHttpUrl,
  normalizeCanonicalVerdict,
  normalizeReportFromModel,
} from '../src/utils/verification.ts';
import {
  decodeBase64Payload,
  inspectMediaBuffer,
  validateUploadSizeAndMime,
  type ParsedImageForensics,
} from './forensics.ts';

const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const MAX_FETCH_BYTES = 200 * 1024;
const MAX_REDIRECTS = 3;
const URL_FETCH_TIMEOUT_MS = 6500;
const SEARCH_TIMEOUT_MS = 7000;
const MODEL_TIMEOUT_MS = 25000;
const SEARCH_QUOTA_COOLDOWN_MS = 5 * 60 * 1000;
let googleSearchCooldownUntil = 0;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
      retryOptions: {
        attempts: 1,
      },
      timeout: MODEL_TIMEOUT_MS,
    },
  });
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err ?? 'Unknown error');
}

function isQuotaOrRateLimitError(err: unknown): boolean {
  const msg = getErrorMessage(err).toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('resource_exhausted') ||
    msg.includes('resource exhausted')
  );
}

function isNonRetryableError(err: unknown): boolean {
  const msg = getErrorMessage(err).toLowerCase();
  return (
    isQuotaOrRateLimitError(err) ||
    msg.includes('400') ||
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('404') ||
    msg.includes('api key') ||
    msg.includes('invalid') ||
    msg.includes('cancelled') ||
    msg.includes('aborted')
  );
}

function formatFriendlyApiError(err: unknown, context: string): string {
  const raw = getErrorMessage(err);
  if (isQuotaOrRateLimitError(err)) {
    return `${context}: API quota or rate limit reached on the current key. Please retry shortly or select a billing-enabled key in Settings > Secrets.`;
  }
  if (raw.toLowerCase().includes('timed out') || raw.toLowerCase().includes('timeout')) {
    return `${context}: request timed out before the model responded.`;
  }
  if (raw.toLowerCase().includes('api_key') || raw.toLowerCase().includes('api key')) {
    return `${context}: Gemini API key could not be authenticated.`;
  }
  return raw.length > 180 ? `${raw.slice(0, 177)}...` : raw;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string, signal?: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Verification was cancelled by the user.'));
      return;
    }

    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`${label} timed out after ${Math.round(timeoutMs / 1000)}s.`));
    }, timeoutMs);

    const onAbort = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error('Verification was cancelled by the user.'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    promise
      .then((value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
        resolve(value);
      })
      .catch((err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
        reject(err);
      });
  });
}

function extractModelText(interaction: unknown): string {
  if (!interaction || typeof interaction !== 'object') return '';
  const obj = interaction as Record<string, unknown>;
  if (typeof obj.output_text === 'string' && obj.output_text.trim()) {
    return obj.output_text;
  }

  // Fallback: concatenate text blocks across all model_output steps
  const steps = obj.steps;
  if (!Array.isArray(steps)) return '';
  const chunks: string[] = [];
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as Record<string, unknown>;
    if (s.type === 'model_output' && Array.isArray(s.content)) {
      for (const block of s.content) {
        if (!block || typeof block !== 'object') continue;
        const b = block as Record<string, unknown>;
        if (b.type === 'text' && typeof b.text === 'string' && b.text.trim()) {
          chunks.push(b.text);
        }
      }
    }
  }
  return chunks.join('\n');
}

function extractGroundedCitations(steps: unknown): GroundedSource[] {
  const found: GroundedSource[] = [];
  if (!Array.isArray(steps)) return found;

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as Record<string, unknown>;
    if (s.type === 'model_output' && Array.isArray(s.content)) {
      for (const block of s.content) {
        if (!block || typeof block !== 'object') continue;
        const b = block as Record<string, unknown>;
        if (b.type === 'text' && Array.isArray(b.annotations)) {
          for (const ann of b.annotations) {
            if (!ann || typeof ann !== 'object') continue;
            const a = ann as Record<string, unknown>;
            if (a.type === 'url_citation' && typeof a.url === 'string' && isSafePublicHttpUrl(a.url)) {
              found.push({
                url: a.url,
                title: typeof a.title === 'string' && a.title ? a.title : extractDomain(a.url),
                domain: extractDomain(a.url),
              });
            }
          }
        }
      }
    }
  }

  return deduplicateSources(found);
}

interface GeminiJsonCallArgs {
  ai: GoogleGenAI;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  input: any;
  thinkingLevel?: 'minimal' | 'low';
  timeoutMs?: number;
  label: string;
  signal?: AbortSignal;
}

async function callGeminiJson({
  ai,
  input,
  timeoutMs = MODEL_TIMEOUT_MS,
  label,
  signal,
}: GeminiJsonCallArgs): Promise<{ rawText: string; parsed: Record<string, unknown> }> {
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model: GEMINI_MODEL,
          input,
          response_format: { type: 'text', mime_type: 'application/json' },
          store: false,
        }),
        timeoutMs,
        label,
        signal
      );

      const rawText = extractModelText(interaction);
      if (!rawText.trim()) {
        throw new Error(`${label} returned an empty response.`);
      }
      const parsed = extractJsonFromModelText(rawText);
      return { rawText, parsed };
    } catch (err) {
      lastError = err;
      if (attempt === 1 || isNonRetryableError(err) || signal?.aborted) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 800));
    }
  }

  throw lastError instanceof Error ? lastError : new Error(`${label} failed.`);
}

interface WebSearchCallResult {
  ok: boolean;
  rawText?: string;
  parsed?: Record<string, unknown>;
  citations?: GroundedSource[];
  errorReason?: string;
  isQuota?: boolean;
}

async function callGeminiWithGoogleSearch(args: {
  ai: GoogleGenAI;
  prompt: string;
  label: string;
  signal?: AbortSignal;
}): Promise<WebSearchCallResult> {
  if (Date.now() < googleSearchCooldownUntil) {
    return {
      ok: false,
      isQuota: true,
      errorReason: 'Live Google Search grounding is temporarily paused after a recent quota limit on the configured API key.',
    };
  }

  try {
    const interaction = await withTimeout(
      args.ai.interactions.create({
        model: GEMINI_MODEL,
        input: args.prompt,
        tools: [{ type: 'google_search' }],
        store: false,
      }),
      SEARCH_TIMEOUT_MS,
      args.label,
      args.signal
    );

    const rawText = extractModelText(interaction);
    const citations = extractGroundedCitations(interaction.steps);
    let parsed: Record<string, unknown> = {};
    try {
      parsed = extractJsonFromModelText(rawText);
    } catch {
      parsed = { evidenceSummary: rawText.slice(0, 420) };
    }
    return { ok: true, rawText, parsed, citations };
  } catch (err) {
    const isQuota = isQuotaOrRateLimitError(err);
    if (isQuota) {
      googleSearchCooldownUntil = Date.now() + SEARCH_QUOTA_COOLDOWN_MS;
    }
    const reason = isQuota
      ? 'Live Google Search grounding reached quota limit on the configured API key.'
      : formatFriendlyApiError(err, args.label);
    return { ok: false, errorReason: reason, isQuota };
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ');
}

export function extractPageSummaryFromHtml(html: string): {
  title: string;
  description: string;
  textSnippet: string;
} {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/\s+/g, ' ').trim()).slice(0, 180) : '';

  const descMatch =
    html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([\s\S]*?)["']/i) ||
    html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+(?:name|property)=["'](?:description|og:description)["']/i);
  const description = descMatch ? decodeHtmlEntities(descMatch[1].replace(/\s+/g, ' ').trim()).slice(0, 320) : '';

  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const textSnippet = decodeHtmlEntities(cleaned).slice(0, 2600);
  return { title, description, textSnippet };
}

interface FetchedPageContext {
  ok: boolean;
  finalUrl: string;
  statusCode?: number;
  title?: string;
  description?: string;
  textSnippet?: string;
  error?: string;
}

async function fetchPublicWebPage(initialUrl: string, parentSignal?: AbortSignal): Promise<FetchedPageContext> {
  if (!isSafePublicHttpUrl(initialUrl)) {
    return { ok: false, finalUrl: initialUrl, error: 'URL blocked by public HTTP safety policy.' };
  }

  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), URL_FETCH_TIMEOUT_MS);
    const onParentAbort = () => controller.abort();
    parentSignal?.addEventListener('abort', onParentAbort, { once: true });

    try {
      const response = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; CipherPolVerifier/1.0)',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5',
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) {
          return { ok: false, finalUrl: currentUrl, statusCode: response.status, error: 'Redirect missing Location header.' };
        }
        const nextUrl = new URL(location, currentUrl).toString();
        if (!isSafePublicHttpUrl(nextUrl)) {
          return { ok: false, finalUrl: currentUrl, error: 'Redirect target blocked by public HTTP safety policy.' };
        }
        currentUrl = nextUrl;
        continue;
      }

      if (!response.ok) {
        return {
          ok: false,
          finalUrl: currentUrl,
          statusCode: response.status,
          error: `Remote page returned HTTP ${response.status}.`,
        };
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (
        contentType &&
        !contentType.includes('text/') &&
        !contentType.includes('xhtml') &&
        !contentType.includes('xml') &&
        !contentType.includes('json')
      ) {
        return {
          ok: false,
          finalUrl: currentUrl,
          statusCode: response.status,
          error: `Non-textual content type (${contentType.split(';')[0]}).`,
        };
      }

      // Read capped body chunk so large pages cannot stall memory or latency
      const reader = response.body?.getReader();
      let rawText = '';
      if (reader) {
        const decoder = new TextDecoder('utf-8', { fatal: false });
        let bytesRead = 0;
        while (bytesRead < MAX_FETCH_BYTES) {
          const { done, value } = await reader.read();
          if (done) break;
          bytesRead += value.byteLength;
          rawText += decoder.decode(value, { stream: true });
        }
        rawText += decoder.decode();
        await reader.cancel().catch(() => undefined);
      } else {
        rawText = (await response.text()).slice(0, MAX_FETCH_BYTES);
      }

      const summary = contentType.includes('html') || rawText.toLowerCase().includes('<html')
        ? extractPageSummaryFromHtml(rawText)
        : { title: '', description: '', textSnippet: rawText.replace(/\s+/g, ' ').trim().slice(0, 2600) };

      return {
        ok: true,
        finalUrl: currentUrl,
        statusCode: response.status,
        title: summary.title,
        description: summary.description,
        textSnippet: summary.textSnippet,
      };
    } catch (err) {
      return {
        ok: false,
        finalUrl: currentUrl,
        error: getErrorMessage(err).includes('abort')
          ? 'Page fetch timed out after 6.5s.'
          : `Could not reach remote page (${getErrorMessage(err).slice(0, 80)}).`,
      };
    } finally {
      clearTimeout(timer);
      parentSignal?.removeEventListener('abort', onParentAbort);
    }
  }

  return { ok: false, finalUrl: currentUrl, error: 'Too many redirects while inspecting URL.' };
}

function asStringArray(value: unknown, max = 8): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((v) => String(v ?? '').trim())
    .filter(Boolean)
    .slice(0, max);
}

function formatByteCount(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function runVerificationPipeline(
  payload: AnalyzeRequestPayload,
  onEvent: (event: StreamEventPayload) => void,
  signal?: AbortSignal
): Promise<VerificationReport> {
  const startedAt = Date.now();
  const verificationId = `vr-${crypto.randomUUID().slice(0, 8)}`;

  const modality: ModalityType =
    payload.modality === 'image' ||
    payload.modality === 'video' ||
    payload.modality === 'text' ||
    payload.modality === 'url'
      ? payload.modality
      : 'text';

  const textInput = (payload.text ?? '').trim();
  const urlInput = (payload.url ?? '').trim();
  const mediaBase64Raw = (payload.mediaBase64 ?? '').trim();
  const declaredMime = (payload.mimeType ?? '').trim();

  const agentStates = new Map<number, AgentExecutionState>();
  for (const def of AGENT_DEFINITIONS) {
    agentStates.set(def.id, {
      agentId: def.id,
      name: def.name,
      stageId: def.stageId,
      status: 'pending',
      message: 'Waiting for prior stage.',
    });
  }

  let failedAgentsCount = 0;

  const updateAgent = (agentId: number, status: AgentStatus, message: string, durationMs?: number) => {
    if (status === 'failed') failedAgentsCount += 1;
    const def = AGENT_DEFINITIONS.find((d) => d.id === agentId)!;
    const prev = agentStates.get(agentId)!;
    const nowIso = new Date().toISOString();
    const updated: AgentExecutionState = {
      ...prev,
      status,
      message,
      startedAt: status === 'processing' ? nowIso : prev.startedAt,
      completedAt: status === 'completed' || status === 'failed' || status === 'skipped' ? nowIso : undefined,
      durationMs,
    };
    agentStates.set(agentId, updated);
    onEvent({
      type: 'agent',
      agentId,
      stageId: def.stageId,
      name: def.name,
      status,
      message,
      durationMs,
      timestamp: nowIso,
    });
  };

  const updateStage = (stageId: number, status: AgentStatus, message: string) => {
    onEvent({ type: 'stage', stageId, status, message });
  };

  const checkAborted = () => {
    if (signal?.aborted) {
      throw new Error('Verification was cancelled by the user.');
    }
  };

  onEvent({
    type: 'init',
    verificationId,
    startedAt: new Date(startedAt).toISOString(),
    modality,
  });

  // -------------------------------------------------------------------------
  // STAGE 1: Image and Metadata Forensics (Agents 1 & 2)
  // -------------------------------------------------------------------------
  updateStage(1, 'processing', 'Extracting and inspecting input integrity and binary metadata...');

  const a1Start = Date.now();
  updateAgent(1, 'processing', 'Validating submission format, bounds, URL safety, and SHA-256 digest...');

  let mediaForensics: ParsedImageForensics | null = null;
  let fetchedPage: FetchedPageContext | null = null;
  let cleanBase64 = '';
  let effectiveMime =
    declaredMime ||
    (modality === 'video'
      ? 'video/mp4'
      : modality === 'image'
        ? 'image/jpeg'
        : modality === 'url'
          ? 'text/html'
          : 'text/plain');
  let contentLabel = 'Submitted Content';

  try {
    if (modality === 'text') {
      if (textInput.length < 8) {
        throw new Error('Please enter at least 8 characters of text or a claim to verify.');
      }
      contentLabel = textInput.length > 64 ? `${textInput.slice(0, 61)}...` : textInput;
    } else if (modality === 'url') {
      if (!isSafePublicHttpUrl(urlInput)) {
        throw new Error('Please enter a valid public http:// or https:// URL (private/local addresses are blocked).');
      }
      fetchedPage = await fetchPublicWebPage(urlInput, signal);
      contentLabel = fetchedPage.title
        ? `${fetchedPage.title.slice(0, 56)}${fetchedPage.title.length > 56 ? '…' : ''}`
        : `${extractDomain(urlInput)} — URL Verification`;
    } else {
      if (!mediaBase64Raw) {
        throw new Error('Please upload an image or video file before starting verification.');
      }
      const decoded = decodeBase64Payload(mediaBase64Raw);
      effectiveMime = declaredMime || decoded.dataMime || effectiveMime;
      const check = validateUploadSizeAndMime({
        modality,
        mimeType: effectiveMime,
        byteSize: decoded.buffer.length,
      });
      if (!check.ok) {
        throw new Error(check.error || 'Invalid uploaded media.');
      }
      cleanBase64 = decoded.cleanBase64;
      mediaForensics = inspectMediaBuffer(decoded.buffer, effectiveMime);
      contentLabel =
        payload.fileName?.trim() ||
        (modality === 'video' ? 'uploaded_video.mp4' : 'uploaded_image.jpg');
    }

    const digestText = mediaForensics
      ? `Validated ${mediaForensics.detectedFormat} (${formatByteCount(mediaForensics.byteSize)}), SHA-256: ${mediaForensics.sha256.slice(0, 12)}…`
      : modality === 'url'
        ? fetchedPage?.ok
          ? `Fetched public page (${extractDomain(fetchedPage.finalUrl)}) — ${fetchedPage.title || 'content extracted'}.`
          : `Validated public URL (${extractDomain(urlInput)}); live page fetch limited (${fetchedPage?.error || 'blocked by remote host'}).`
        : `Extracted text payload (${textInput.length} chars).`;
    updateAgent(1, 'completed', digestText, Date.now() - a1Start);
  } catch (err) {
    const msg = getErrorMessage(err) || 'Input validation failed.';
    updateAgent(1, 'failed', msg, Date.now() - a1Start);
    updateStage(1, 'failed', msg);
    throw err;
  }

  checkAborted();

  const ai = getGeminiClient();

  const buildMediaInputBlock = () =>
    modality === 'image' || modality === 'video'
      ? {
          type: modality === 'video' ? 'video' : 'image',
          mime_type: effectiveMime,
          data: cleanBase64,
        }
      : null;

  // Agents 2 & 3: Image Forensics + Visual Intelligence (run in parallel for media to cut latency)
  let forensicsResult: Record<string, unknown> = {};
  let visualResult: Record<string, unknown> = {};
  if (modality === 'image' || modality === 'video') {
    const a2Start = Date.now();
    const a3Start = Date.now();
    const mediaBlock = buildMediaInputBlock()!;
    updateAgent(2, 'processing', 'Scanning headers, EXIF/C2PA markers, compression anomalies, and synthetic traces...');
    updateStage(2, 'processing', 'Extracting visual intelligence and OCR cues alongside forensics...');
    updateAgent(3, 'processing', 'Detecting objects, scene context, OCR text, landmarks, and geographic clues...');

    const forensicsPromise = callGeminiJson({
      ai,
      label: 'Image Forensics Agent',
      signal,
      input: [
        mediaBlock,
        {
          type: 'text',
          text: `You are the Image Forensics Agent in CipherPol. Inspect this ${modality} strictly for manipulation, deepfake/face-swap seams, lighting/shadow mismatches, texture anomalies, and synthetic AI-generation indicators.
Binary header facts already measured on the server:
- Format: ${mediaForensics?.detectedFormat}
- Dimensions: ${mediaForensics?.dimensions || payload.dimensions || 'Unknown'}
- File size: ${mediaForensics ? formatByteCount(mediaForensics.byteSize) : 'Unknown'}
- EXIF present: ${mediaForensics?.hasExif ? 'Yes' : 'No'}
- GPS tag reference: ${mediaForensics?.hasGps ? 'Yes' : 'No'}
- C2PA marker: ${mediaForensics?.hasC2pa ? 'Yes' : 'No'}
- Software tag: ${mediaForensics?.exifSoftware || 'None detected'}

Return ONLY valid JSON:
{
  "aiScore": 0-100,
  "metadataTitle": "Short finding title",
  "metadataDetail": "1-2 sentence forensic metadata note",
  "artifactTitle": "Short visual artifact title",
  "artifactDetail": "1-2 sentence lighting/texture/compression observation",
  "likelyOriginTitle": "e.g. Organic Camera Capture / Diffusion Model / Composite Edit",
  "likelyOriginDetail": "1 sentence origin hypothesis",
  "manipulationIndicators": ["Indicator 1", "Indicator 2"],
  "syntheticIndicators": ["Indicator 1", "Indicator 2"],
  "regions": [
    { "label": "Region name", "suspicionScore": 0-100, "note": "Observation", "box": { "x": 20, "y": 20, "width": 30, "height": 30 } }
  ]
}`,
        },
      ],
    })
      .then(({ parsed }) => {
        forensicsResult = parsed;
        updateAgent(
          2,
          'completed',
          `Forensics done — synthetic signal ${clampScore(forensicsResult.aiScore, 20)}%, ${mediaForensics?.hasExif ? 'EXIF present' : 'no EXIF header'}.`,
          Date.now() - a2Start
        );
        updateStage(1, 'completed', 'Image and metadata forensics completed.');
      })
      .catch((err) => {
        updateAgent(2, 'failed', formatFriendlyApiError(err, 'Image forensics'), Date.now() - a2Start);
        updateStage(1, 'completed', 'Stage 1 finished with partial forensics findings.');
      });

    const visualPromise = callGeminiJson({
      ai,
      label: 'Visual Intelligence Agent',
      signal,
      input: [
        mediaBlock,
        {
          type: 'text',
          text: `You are the Visual Intelligence Agent in CipherPol. Inspect this ${modality} for scene details, visible text (OCR), objects, landmarks, signboards, uniforms/vehicles, weather, and geographical clues.
Return ONLY valid JSON:
{
  "detectedObjects": ["object 1", "object 2"],
  "sceneSummary": "2 concise sentences describing what is visually depicted",
  "ocrText": "Exact visible text or empty string if none",
  "landmarksAndSignboards": ["landmark or sign 1"],
  "geographicalClues": ["clue such as architecture, language, license plates, vegetation"]
}`,
        },
      ],
    })
      .then(({ parsed }) => {
        visualResult = parsed;
        const objCount = asStringArray(visualResult.detectedObjects, 12).length;
        updateAgent(
          3,
          'completed',
          `Identified ${objCount} object(s) and extracted visual/OCR context.`,
          Date.now() - a3Start
        );
      })
      .catch((err) => {
        updateAgent(3, 'failed', formatFriendlyApiError(err, 'Visual inspection'), Date.now() - a3Start);
      });

    await Promise.all([forensicsPromise, visualPromise]);
  } else {
    updateAgent(2, 'skipped', 'Skipped for text/URL-only submission.');
    updateStage(1, 'completed', 'Input validated; binary image forensics skipped.');
    updateStage(2, 'processing', 'Extracting factual claims from submitted text/URL...');
    updateAgent(3, 'skipped', 'Skipped for text/URL-only submission.');
  }

  checkAborted();

  // Agent 4: NLP and Claim Extraction Agent
  const a4Start = Date.now();
  let claimExtractionResult: Record<string, unknown> = {};
  updateAgent(4, 'processing', 'Extracting checkable claims, dates, locations, entities, and numbers...');
  try {
    const ocrText = typeof visualResult.ocrText === 'string' ? visualResult.ocrText : '';
    const sceneText = typeof visualResult.sceneSummary === 'string' ? visualResult.sceneSummary : '';
    const combinedContext = [
      textInput ? `Submitted caption/text: "${textInput}"` : '',
      urlInput ? `Submitted URL: ${urlInput}` : '',
      fetchedPage?.ok && fetchedPage.title ? `Fetched page title: "${fetchedPage.title}"` : '',
      fetchedPage?.ok && fetchedPage.description ? `Fetched meta description: "${fetchedPage.description}"` : '',
      fetchedPage?.ok && fetchedPage.textSnippet ? `Fetched page excerpt: "${fetchedPage.textSnippet.slice(0, 1800)}"` : '',
      ocrText ? `OCR text visible in media: "${ocrText}"` : '',
      sceneText ? `Visual scene description: "${sceneText}"` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const { parsed } = await callGeminiJson({
      ai,
      label: 'NLP Claim Extraction Agent',
      thinkingLevel: 'minimal',
      signal,
      input: `You are the NLP and Claim Extraction Agent in CipherPol. Extract structured, verifiable factual elements from the content below.
${combinedContext || 'No accompanying caption or OCR text provided.'}

Return ONLY valid JSON:
{
  "extractedClaims": ["Concrete factual claim 1", "Concrete factual claim 2"],
  "dates": ["Mentioned dates or timeframes"],
  "locations": ["Mentioned cities, landmarks, countries"],
  "peopleAndOrganizations": ["People, agencies, outlets, brands"],
  "numericalClaims": ["Statistics, counts, dollar amounts, percentages"]
}`,
    });

    claimExtractionResult = parsed;
    const count = asStringArray(claimExtractionResult.extractedClaims, 10).length;
    updateAgent(
      4,
      'completed',
      `Extracted ${count} checkable factual claim(s) and named entities.`,
      Date.now() - a4Start
    );
    updateStage(2, 'completed', 'Visual and textual intelligence completed.');
  } catch (err) {
    updateAgent(4, 'failed', formatFriendlyApiError(err, 'Claim extraction'), Date.now() - a4Start);
    updateStage(2, 'completed', 'Stage 2 finished with partial extraction.');
  }

  checkAborted();

  // -------------------------------------------------------------------------
  // STAGE 3: Evidence Retrieval and Investigation (Agents 5, 6, 7)
  // -------------------------------------------------------------------------
  updateStage(3, 'processing', 'Running web research, historical reuse check, and geolocation investigation...');

  const extractedClaimsList = asStringArray(claimExtractionResult.extractedClaims, 6);
  const claimedLocations = asStringArray(claimExtractionResult.locations, 4);
  const visualGeoClues = asStringArray(visualResult.geographicalClues, 6);
  const visualLandmarks = asStringArray(visualResult.landmarksAndSignboards, 6);

  // Agent 5: Web Research Agent (attempts live Google Search with fast fallback on quota limit)
  const a5Start = Date.now();
  let webResearchSources: GroundedSource[] = [];
  let webResearchResult: Record<string, unknown> = {};
  let searchUnavailableReason: string | null = null;
  let searchQuotaExceeded = false;
  updateAgent(5, 'processing', 'Checking authoritative sources for supporting and contradicting evidence...');

  const searchPrompt = `You are the Web Research Agent in CipherPol. Use Google Search to verify these claims and retrieve real supporting and contradicting reporting.
${urlInput ? `Primary URL submitted: ${urlInput}\n` : ''}
${fetchedPage?.ok && fetchedPage.title ? `Fetched page title: "${fetchedPage.title}"\n` : ''}
${textInput ? `Submitted claim/caption: "${textInput}"\n` : ''}
Extracted claims: ${extractedClaimsList.length > 0 ? extractedClaimsList.join(' | ') : 'Identify core assertions from the visual scene/URL.'}
Visual scene context: ${String(visualResult.sceneSummary || 'N/A')}

Return ONLY JSON (no markdown fences):
{
  "evidenceSummary": "2 sentences summarizing overall external corroboration",
  "supportingSources": [
    { "title": "Source title", "url": "https://...", "stance": "supporting", "reliability": "High" | "Moderate" | "Low" | "Unknown", "publishedDate": "YYYY-MM-DD or Unknown", "snippet": "Relevance note" }
  ],
  "contradictingSources": [
    { "title": "Source title", "url": "https://...", "stance": "contradicting", "reliability": "High" | "Moderate" | "Low" | "Unknown", "publishedDate": "YYYY-MM-DD or Unknown", "snippet": "How it contradicts the claim" }
  ]
}`;

  const searchAttempt = await callGeminiWithGoogleSearch({
    ai,
    prompt: searchPrompt,
    label: 'Web Research Agent',
    signal,
  });

  if (searchAttempt.ok) {
    const grounded = searchAttempt.citations ?? [];
    webResearchResult = searchAttempt.parsed ?? {};
    const supRaw = Array.isArray(webResearchResult.supportingSources) ? webResearchResult.supportingSources : [];
    const conRaw = Array.isArray(webResearchResult.contradictingSources) ? webResearchResult.contradictingSources : [];

    const mapSrc = (item: unknown, stance: 'supporting' | 'contradicting'): GroundedSource | null => {
      if (!item || typeof item !== 'object') return null;
      const s = item as Record<string, unknown>;
      const url = String(s.url ?? '').trim();
      if (!url || !isSafePublicHttpUrl(url)) return null;
      return {
        url,
        title: String(s.title ?? extractDomain(url)),
        domain: extractDomain(url),
        stance,
        reliability:
          s.reliability === 'High' || s.reliability === 'Moderate' || s.reliability === 'Low'
            ? s.reliability
            : 'Unknown',
        publishedDate: typeof s.publishedDate === 'string' ? s.publishedDate : undefined,
        snippet: typeof s.snippet === 'string' ? s.snippet : undefined,
      };
    };

    const parsedSup = supRaw.map((x) => mapSrc(x, 'supporting')).filter(Boolean) as GroundedSource[];
    const parsedCon = conRaw.map((x) => mapSrc(x, 'contradicting')).filter(Boolean) as GroundedSource[];
    webResearchSources = deduplicateSources([...parsedSup, ...parsedCon, ...grounded]);
    updateAgent(
      5,
      'completed',
      `Retrieved ${webResearchSources.length} grounded source(s) across live web search.`,
      Date.now() - a5Start
    );
  } else {
    searchQuotaExceeded = Boolean(searchAttempt.isQuota);
    searchUnavailableReason = searchAttempt.isQuota
      ? 'Live Google Search grounding reached quota limit on the current API key. Model-based analysis completed without live web citations; select a billing-enabled key in Settings > Secrets to enable live search grounding.'
      : `Live Google Search grounding was unavailable (${searchAttempt.errorReason}). Model-based evaluation completed without external citations.`;

    // If URL mode fetched a real public page, include it transparently as submitted source context
    if (fetchedPage?.ok && isSafePublicHttpUrl(fetchedPage.finalUrl)) {
      webResearchSources = [
        {
          url: fetchedPage.finalUrl,
          title: fetchedPage.title || extractDomain(fetchedPage.finalUrl),
          domain: extractDomain(fetchedPage.finalUrl),
          stance: 'neutral',
          reliability: 'Unknown',
          snippet: fetchedPage.description || 'Submitted public page content fetched directly by CipherPol.',
        },
      ];
    }

    try {
      const { parsed } = await callGeminiJson({
        ai,
        label: 'Web Research Fallback Assessment',
        thinkingLevel: 'minimal',
        signal,
        input: `You are the Web Research Agent in CipherPol. Live web search is currently unavailable on this server request, so DO NOT fabricate any URLs or fake articles.
Instead, assess strictly what can be evaluated from established factual knowledge and the extracted content below, and clearly note what requires live web verification.
${urlInput ? `Submitted URL: ${urlInput}\n` : ''}
${fetchedPage?.ok && fetchedPage.textSnippet ? `Fetched page excerpt: "${fetchedPage.textSnippet.slice(0, 1400)}"\n` : ''}
${textInput ? `Submitted claim/caption: "${textInput}"\n` : ''}
Extracted claims: ${extractedClaimsList.join(' | ') || 'None extracted'}
Visual scene context: ${String(visualResult.sceneSummary || 'N/A')}

Return ONLY valid JSON:
{
  "evidenceSummary": "2 honest sentences summarizing factual assessment and explicitly noting live web search citations were unavailable in this run",
  "supportingSources": [],
  "contradictingSources": []
}`,
      });
      webResearchResult = parsed;
      updateAgent(
        5,
        'completed',
        searchQuotaExceeded
          ? 'Live search quota reached — completed model-based fact assessment without fabricated links.'
          : 'Live search unavailable — completed model-based assessment without external citations.',
        Date.now() - a5Start
      );
    } catch (fallbackErr) {
      updateAgent(5, 'failed', formatFriendlyApiError(fallbackErr, 'Web research'), Date.now() - a5Start);
    }
  }

  checkAborted();

  // Agent 6: Historical Image Investigation Agent
  let historicalResult: Record<string, unknown> = {};
  if (modality === 'image' || modality === 'video') {
    const a6Start = Date.now();
    updateAgent(6, 'processing', 'Checking for earlier image appearances and recycled-event reuse...');
    if (searchUnavailableReason) {
      historicalResult = {
        status: 'limited',
        earlierAppearances: [],
        reuseAssessment:
          'Historical web lookup was skipped because live search grounding was unavailable in this run. Verify manually using reverse image search.',
        notes: searchUnavailableReason,
      };
      updateAgent(
        6,
        'skipped',
        'Skipped live historical search (search quota unavailable); reverse image link provided in report.',
        Date.now() - a6Start
      );
    } else {
      const histSearch = await callGeminiWithGoogleSearch({
        ai,
        label: 'Historical Image Investigation Agent',
        signal,
        prompt: `You are the Historical Image Investigation Agent in CipherPol. Use Google Search to check whether the described visual event, photo, or claim matches older published events being recycled out of context.
Visual scene: ${String(visualResult.sceneSummary || 'N/A')}
Landmarks/signboards: ${visualLandmarks.join(', ') || 'None detected'}
OCR text: ${String(visualResult.ocrText || 'None')}
Accompanying caption: "${textInput || 'No caption supplied'}"

Return ONLY JSON (no markdown fences):
{
  "status": "completed" | "limited",
  "earlierAppearances": [
    { "title": "Report or event title", "url": "https://...", "domain": "example.org", "publishedDate": "YYYY or Unknown", "similarityNote": "How this relates to the submitted media" }
  ],
  "reuseAssessment": "1-2 sentences evaluating possible recycling or old-event reuse",
  "notes": "Brief note on search coverage and limitations"
}`,
      });

      if (histSearch.ok) {
        historicalResult = histSearch.parsed ?? {};
        const cited = histSearch.citations ?? [];
        webResearchSources = deduplicateSources([...webResearchSources, ...cited]);
        const count = Array.isArray(historicalResult.earlierAppearances)
          ? historicalResult.earlierAppearances.length
          : 0;
        updateAgent(
          6,
          'completed',
          count > 0
            ? `Found ${count} potential earlier event/context match(es).`
            : 'No verified earlier exact appearance found in indexed text search.',
          Date.now() - a6Start
        );
      } else {
        historicalResult = {
          status: 'limited',
          earlierAppearances: [],
          reuseAssessment: 'Indexed historical lookup returned limited coverage in this run.',
          notes: histSearch.errorReason,
        };
        if (!searchUnavailableReason && histSearch.errorReason) {
          searchUnavailableReason = histSearch.errorReason;
        }
        updateAgent(6, 'failed', histSearch.errorReason || 'Historical lookup unavailable.', Date.now() - a6Start);
      }
    }
  } else {
    updateAgent(6, 'skipped', 'Skipped for text/URL-only submission.');
  }

  checkAborted();

  // Agent 7: Geolocation Investigation Agent
  let geoResult: Record<string, unknown> = {};
  if (claimedLocations.length > 0 || visualGeoClues.length > 0 || mediaForensics?.hasGps) {
    const a7Start = Date.now();
    updateAgent(7, 'processing', 'Comparing GPS metadata, visual landmarks, and claimed location...');
    try {
      const { parsed } = await callGeminiJson({
        ai,
        label: 'Geolocation Investigation Agent',
        thinkingLevel: 'minimal',
        signal,
        input: `You are the Geolocation Investigation Agent in CipherPol. Compare available GPS metadata and visual clues with the location claimed in the caption/text.
- EXIF GPS tag detected: ${mediaForensics?.hasGps ? 'Yes (exact coordinates stripped during web inspection)' : 'No GPS metadata found'}
- Claimed location(s): ${claimedLocations.join(', ') || 'None specified'}
- Visual landmarks & signage: ${visualLandmarks.join(', ') || 'None'}
- Visual geographic clues: ${visualGeoClues.join(', ') || 'None'}
- Caption: "${textInput || 'N/A'}"

Return ONLY valid JSON:
{
  "status": "completed" | "limited",
  "gpsFindings": "1 sentence summary of GPS metadata availability",
  "identifiedClues": ["clue 1", "clue 2"],
  "claimedLocation": "Claimed place or empty string",
  "inconsistencies": ["Inconsistency 1 if any"],
  "assessment": "1-2 sentences evaluating whether location clues match the claim"
}`,
      });

      geoResult = parsed;
      updateAgent(
        7,
        'completed',
        asStringArray(geoResult.inconsistencies, 4).length > 0
          ? 'Identified potential location inconsistency.'
          : 'Geolocation clue comparison completed.',
        Date.now() - a7Start
      );
    } catch (err) {
      updateAgent(7, 'failed', formatFriendlyApiError(err, 'Geolocation check'), Date.now() - a7Start);
    }
  } else {
    updateAgent(7, 'skipped', 'Skipped — no GPS metadata or geographic location cues found.');
  }

  updateStage(3, 'completed', 'Evidence retrieval and investigation completed.');
  checkAborted();

  // -------------------------------------------------------------------------
  // STAGE 4: Multimodal Reasoning and Verdict Synthesis (Agents 8, 9, 10)
  // -------------------------------------------------------------------------
  updateStage(4, 'processing', 'Cross-verifying evidence, synthesizing verdict, and compiling report...');

  // Agent 8: Cross-Verification Agent
  const a8Start = Date.now();
  let crossVerifyResult: Record<string, unknown> = {};
  updateAgent(8, 'processing', 'Synthesizing agreements, contradictions, missing context, and unresolved claims...');
  try {
    const synthesisContext = JSON.stringify({
      modality,
      captionOrText: textInput || undefined,
      url: urlInput || undefined,
      fetchedPageSummary: fetchedPage?.ok
        ? { title: fetchedPage.title, description: fetchedPage.description }
        : undefined,
      mediaForensics: mediaForensics
        ? {
            format: mediaForensics.detectedFormat,
            dimensions: mediaForensics.dimensions,
            hasExif: mediaForensics.hasExif,
            hasGps: mediaForensics.hasGps,
            hasC2pa: mediaForensics.hasC2pa,
            exifSoftware: mediaForensics.exifSoftware,
          }
        : undefined,
      forensicsSummary: forensicsResult,
      visualIntelligence: visualResult,
      claimExtraction: claimExtractionResult,
      webResearch: webResearchResult,
      liveSearchUnavailable: Boolean(searchUnavailableReason),
      historicalInvestigation: historicalResult,
      geolocationInvestigation: geoResult,
      retrievedSourcesCount: webResearchSources.length,
    });

    const { parsed } = await callGeminiJson({
      ai,
      label: 'Cross-Verification Agent',
      thinkingLevel: 'minimal',
      signal,
      input: `You are the Cross-Verification Agent in CipherPol. Compare findings across forensics, visual intelligence, extracted claims, web research, historical investigation, and geolocation.
Evidence bundle:
${synthesisContext}

Return ONLY valid JSON:
{
  "agreements": ["Finding supported by multiple signals"],
  "contradictions": ["Concrete contradiction found between claim, media, and sources"],
  "missingInformation": ["Key missing context or metadata"],
  "unresolvedClaims": ["Claims that cannot be confirmed from current evidence"]
}`,
    });

    crossVerifyResult = parsed;
    updateAgent(
      8,
      'completed',
      `Cross-verified ${asStringArray(crossVerifyResult.contradictions, 6).length} contradiction(s) and ${asStringArray(crossVerifyResult.agreements, 6).length} agreement(s).`,
      Date.now() - a8Start
    );
  } catch (err) {
    updateAgent(8, 'failed', formatFriendlyApiError(err, 'Cross-verification'), Date.now() - a8Start);
  }

  checkAborted();

  // Agent 9: Verdict and Reasoning Agent
  const a9Start = Date.now();
  let finalModelRaw = '';
  let parsedFinal: Record<string, unknown> = {};
  updateAgent(9, 'processing', 'Assigning canonical verdict, evidence-support score, confidence, and rationale...');
  try {
    const verdictInput = JSON.stringify({
      modality,
      contentLabel,
      submittedText: textInput || undefined,
      submittedUrl: urlInput || undefined,
      fetchedPageSummary: fetchedPage?.ok
        ? { title: fetchedPage.title, description: fetchedPage.description }
        : undefined,
      forensicsScore: forensicsResult.aiScore,
      forensicsFindings: forensicsResult,
      claims: extractedClaimsList,
      crossVerification: crossVerifyResult,
      webResearchSummary: webResearchResult.evidenceSummary,
      liveSearchUnavailable: searchUnavailableReason || undefined,
      groundedSources: webResearchSources.slice(0, 12).map((s) => ({
        title: s.title,
        domain: s.domain,
        stance: s.stance,
      })),
      historicalReuse: historicalResult.reuseAssessment,
      geolocationAssessment: geoResult.assessment,
    });

    const { rawText, parsed } = await callGeminiJson({
      ai,
      label: 'Verdict and Reasoning Agent',
      thinkingLevel: 'low',
      signal,
      input: `You are the Verdict and Reasoning Agent in CipherPol. Synthesize the final objective, calibrated verdict strictly from the evidence bundle below. Use cautious forensic phrasing ("analytical signals", "not definitive legal proof").
If liveSearchUnavailable is present, reflect that honestly in confidenceNote and limitationsAndUncertainty, and avoid claiming live web searches were performed.
Evidence bundle:
${verdictInput}

Return ONLY valid JSON:
{
  "canonicalVerdict": "TRUE" | "MISLEADING" | "FALSE" | "INSUFFICIENT_EVIDENCE",
  "verdictHeadline": "Short 3-7 word headline",
  "verdictSeverity": "high_risk" | "caution" | "verified",
  "evidenceScore": 0-100 (HOW STRONGLY evidence supports the submitted claim being TRUE: 0-25 for FALSE, 25-55 for MISLEADING, 40-65 for INSUFFICIENT_EVIDENCE, 75-100 for TRUE),
  "aiScore": 0-100,
  "misinformationScore": 0-100,
  "confidenceLevel": "High" | "Medium" | "Low",
  "confidenceNote": "4-8 word confidence explanation",
  "summary": "2-3 sentence calibrated executive explanation",
  "keySignals": ["Concise signal 1", "Concise signal 2", "Concise signal 3"],
  "claims": [
    {
      "claim": "Specific claim",
      "verdict": "False" | "Misleading" | "Unverified" | "Verified",
      "confidence": 0-100,
      "explanation": "1-2 sentence explanation",
      "supportingSources": ["domain.com"]
    }
  ],
  "signalMatrix": [
    { "label": "AI Generation & Diffusion Patterns", "probability": 0-100, "category": "risk" },
    { "label": "Factual Distortion / Misleading Context", "probability": 0-100, "category": "risk" },
    { "label": "Manipulated / Out-of-Context Signals", "probability": 0-100, "category": "neutral" },
    { "label": "Verified Evidence Alignment", "probability": 0-100, "category": "authentic" }
  ],
  "modelCandidates": [
    { "name": "Organic / Authentic Media", "probability": 0-100 },
    { "name": "Diffusion / Generative AI", "probability": 0-100 },
    { "name": "Composite / Edited Media", "probability": 0-100 }
  ],
  "multiSourceVerification": [
    { "engine": "Image & Metadata Forensics", "status": "Completed", "score": 0-100, "summary": "Short finding" },
    { "engine": "Web Fact Grounding", "status": "Completed", "score": 0-100, "summary": "Short finding" },
    { "engine": "Cross-Modal Reasoning", "status": "Completed", "score": 0-100, "summary": "Short finding" }
  ],
  "verdictRationale": "Detailed plain-language paragraph explaining why this verdict was selected.",
  "keySupportingEvidence": ["Bullet 1", "Bullet 2"],
  "keyContradictingEvidence": ["Bullet 1"],
  "limitationsAndUncertainty": ["Limitation 1", "Limitation 2"]
}`,
    });

    finalModelRaw = rawText;
    parsedFinal = parsed;
    updateAgent(9, 'completed', 'Final verdict and calibrated evidence-support score computed.', Date.now() - a9Start);
  } catch (err) {
    const msg = formatFriendlyApiError(err, 'Verdict synthesis');
    updateAgent(9, 'failed', msg, Date.now() - a9Start);
    updateStage(4, 'failed', msg);
    throw new Error(msg);
  }

  checkAborted();

  // Agent 10: Report Generation Agent
  const a10Start = Date.now();
  updateAgent(10, 'processing', 'Compiling structured report sections A–J and finalizing verification record...');

  const baseReport = normalizeReportFromModel({
    id: verificationId,
    modality,
    contentLabel,
    rawModelText: finalModelRaw,
    groundedSources: webResearchSources,
    processingMs: Date.now() - startedAt,
    fileMeta:
      modality === 'image' || modality === 'video'
        ? {
            fileName: payload.fileName || contentLabel,
            fileSize: mediaForensics ? formatByteCount(mediaForensics.byteSize) : payload.fileSize,
            dimensions: mediaForensics?.dimensions || payload.dimensions,
            mimeType: effectiveMime,
            sha256: mediaForensics?.sha256,
          }
        : undefined,
    submittedText: textInput || undefined,
    submittedUrl: urlInput || undefined,
  });

  // Merge detailed forensics regions & origin notes from Agent 2 if present
  if (Array.isArray(forensicsResult.regions) && forensicsResult.regions.length > 0) {
    baseReport.regions = (forensicsResult.regions as Array<Record<string, unknown>>)
      .slice(0, 4)
      .map((item, idx) => {
        const boxRaw = item.box as Record<string, unknown> | undefined;
        return {
          id: `region-${idx + 1}`,
          label: String(item.label ?? `Region ${idx + 1}`).trim(),
          suspicionScore: clampScore(item.suspicionScore, baseReport.aiScore),
          note: String(item.note ?? 'Inspected for visual manipulation cues.').trim(),
          box:
            boxRaw && Number.isFinite(Number(boxRaw.x)) && Number.isFinite(Number(boxRaw.y))
              ? {
                  x: clampScore(boxRaw.x, 25),
                  y: clampScore(boxRaw.y, 20),
                  width: Math.max(10, Math.min(60, clampScore(boxRaw.width, 28))),
                  height: Math.max(10, Math.min(60, clampScore(boxRaw.height, 28))),
                }
              : undefined,
        };
      });
  }

  if (typeof forensicsResult.metadataTitle === 'string' && forensicsResult.metadataTitle) {
    baseReport.metadataFindings = {
      title: forensicsResult.metadataTitle,
      detail: String(forensicsResult.metadataDetail || mediaForensics?.exifSummary || ''),
    };
  }
  if (typeof forensicsResult.artifactTitle === 'string' && forensicsResult.artifactTitle) {
    baseReport.artifactNotes = {
      title: forensicsResult.artifactTitle,
      detail: String(forensicsResult.artifactDetail || ''),
    };
  }
  if (typeof forensicsResult.likelyOriginTitle === 'string' && forensicsResult.likelyOriginTitle) {
    baseReport.likelyOrigin = {
      title: forensicsResult.likelyOriginTitle,
      detail: String(forensicsResult.likelyOriginDetail || ''),
    };
  }

  const supportingSources = webResearchSources.filter((s) => s.stance !== 'contradicting');
  const contradictingSources = webResearchSources.filter((s) => s.stance === 'contradicting');

  const canonicalVerdict: CanonicalVerdict = normalizeCanonicalVerdict(
    parsedFinal.canonicalVerdict,
    baseReport.verdictSeverity,
    baseReport.aiScore,
    baseReport.misinformationScore,
    baseReport.confidenceLevel
  );

  baseReport.canonicalVerdict = canonicalVerdict;
  baseReport.evidenceScore = clampScore(
    parsedFinal.evidenceScore,
    100 - Math.round(baseReport.misinformationScore * 0.65 + baseReport.aiScore * 0.35)
  );
  baseReport.analysisStatus = failedAgentsCount > 0 ? 'partial' : 'completed';
  baseReport.isSimulatedScenario = Boolean(payload.isSimulatedScenario);
  baseReport.scenarioCategory = payload.scenarioCategory;

  baseReport.imageAnalysis = {
    dimensions:
      modality === 'image' || modality === 'video'
        ? mediaForensics?.dimensions || payload.dimensions || 'Not available'
        : 'Not applicable',
    format:
      modality === 'image' || modality === 'video'
        ? mediaForensics?.detectedFormat || effectiveMime.toUpperCase()
        : modality === 'url'
          ? 'TEXT/HTML (URL)'
          : 'TEXT/PLAIN',
    fileSize:
      modality === 'image' || modality === 'video'
        ? mediaForensics
          ? formatByteCount(mediaForensics.byteSize)
          : payload.fileSize || 'Not available'
        : 'Not applicable',
    sha256: mediaForensics?.sha256,
    metadataFindings:
      modality === 'image' || modality === 'video'
        ? baseReport.metadataFindings.detail || mediaForensics?.exifSummary || 'Metadata evaluated.'
        : 'Binary image forensics skipped for text/URL-only submission.',
    exifInfo: {
      hasExif: Boolean(mediaForensics?.hasExif),
      hasGps: Boolean(mediaForensics?.hasGps),
      hasC2pa: Boolean(mediaForensics?.hasC2pa),
      software: mediaForensics?.exifSoftware,
      summary: mediaForensics?.exifSummary || 'No binary image uploaded; EXIF inspection skipped.',
    },
    manipulationIndicators: asStringArray(forensicsResult.manipulationIndicators, 6),
    syntheticIndicators: asStringArray(forensicsResult.syntheticIndicators, 6),
  };

  baseReport.visualIntelligence = {
    detectedObjects: asStringArray(visualResult.detectedObjects, 12),
    sceneSummary:
      String(visualResult.sceneSummary || '').trim() ||
      (modality === 'image' || modality === 'video'
        ? 'Visual scene analysis produced limited output.'
        : 'Skipped for text/URL-only submission.'),
    ocrText: String(visualResult.ocrText || '').trim(),
    landmarksAndSignboards: visualLandmarks,
    geographicalClues: visualGeoClues,
  };

  baseReport.claimAnalysis = {
    extractedClaims: extractedClaimsList,
    dates: asStringArray(claimExtractionResult.dates, 8),
    locations: claimedLocations,
    peopleAndOrganizations: asStringArray(claimExtractionResult.peopleAndOrganizations, 10),
    numericalClaims: asStringArray(claimExtractionResult.numericalClaims, 8),
  };

  baseReport.externalEvidence = {
    supportingSources,
    contradictingSources,
    summary:
      String(webResearchResult.evidenceSummary || '').trim() ||
      searchUnavailableReason ||
      `${webResearchSources.length} web source(s) retrieved during live verification.`,
  };

  baseReport.historicalInvestigation = {
    status:
      modality === 'image' || modality === 'video'
        ? historicalResult.status === 'completed'
          ? 'completed'
          : 'limited'
        : 'skipped',
    earlierAppearances: Array.isArray(historicalResult.earlierAppearances)
      ? (historicalResult.earlierAppearances as Array<Record<string, unknown>>)
          .slice(0, 6)
          .map((e) => ({
            title: String(e.title ?? 'Related historical event'),
            url: typeof e.url === 'string' && isSafePublicHttpUrl(e.url) ? e.url : undefined,
            domain:
              typeof e.domain === 'string'
                ? e.domain
                : typeof e.url === 'string'
                  ? extractDomain(e.url)
                  : undefined,
            publishedDate: typeof e.publishedDate === 'string' ? e.publishedDate : undefined,
            similarityNote: String(e.similarityNote ?? 'Potential thematic or event match.'),
          }))
      : [],
    reuseAssessment:
      String(historicalResult.reuseAssessment || '').trim() ||
      (modality === 'image' || modality === 'video'
        ? 'No conclusive duplicate image match was recovered from indexed text queries.'
        : 'Historical image investigation is skipped for text-only inputs.'),
    notes:
      String(historicalResult.notes || '').trim() ||
      'Use the reverse image search link to verify exact visual duplicates across open web indexes.',
  };

  baseReport.geolocationInvestigation = {
    status:
      claimedLocations.length > 0 || visualGeoClues.length > 0 || mediaForensics?.hasGps
        ? geoResult.status === 'completed'
          ? 'completed'
          : 'limited'
        : 'skipped',
    gpsFindings:
      String(geoResult.gpsFindings || '').trim() ||
      (mediaForensics?.hasGps
        ? 'GPS tag reference found in image header.'
        : 'No GPS coordinates present in file metadata.'),
    identifiedClues: asStringArray(geoResult.identifiedClues, 8).length
      ? asStringArray(geoResult.identifiedClues, 8)
      : visualGeoClues,
    claimedLocation: typeof geoResult.claimedLocation === 'string' ? geoResult.claimedLocation : claimedLocations[0],
    inconsistencies: asStringArray(geoResult.inconsistencies, 6),
    assessment:
      String(geoResult.assessment || '').trim() ||
      'No conclusive geolocation contradiction identified from available cues.',
  };

  baseReport.crossVerification = {
    agreements: asStringArray(crossVerifyResult.agreements, 8),
    contradictions: asStringArray(crossVerifyResult.contradictions, 8),
    missingInformation: asStringArray(crossVerifyResult.missingInformation, 6),
    unresolvedClaims: asStringArray(crossVerifyResult.unresolvedClaims, 6),
  };

  const baseLimitations =
    asStringArray(parsedFinal.limitationsAndUncertainty, 6).length > 0
      ? asStringArray(parsedFinal.limitationsAndUncertainty, 6)
      : [
          'Results reflect analytical AI signals rather than definitive legal proof.',
          'Social platform re-encoding commonly removes original EXIF and C2PA provenance metadata.',
          'Rapidly developing events may change after this verification timestamp.',
        ];

  if (
    searchUnavailableReason &&
    !baseLimitations.some((l) => l.toLowerCase().includes('search') || l.toLowerCase().includes('quota'))
  ) {
    baseLimitations.unshift(searchUnavailableReason);
  }

  baseReport.finalExplanation = {
    verdictRationale: String(parsedFinal.verdictRationale || baseReport.summary).trim(),
    keySupportingEvidence:
      asStringArray(parsedFinal.keySupportingEvidence, 6).length > 0
        ? asStringArray(parsedFinal.keySupportingEvidence, 6)
        : baseReport.keySignals,
    keyContradictingEvidence: asStringArray(parsedFinal.keyContradictingEvidence, 6),
    limitationsAndUncertainty: baseLimitations.slice(0, 7),
  };

  updateAgent(10, 'completed', 'Verification report compiled with sections A–J.', Date.now() - a10Start);
  baseReport.agentRunSummary = AGENT_DEFINITIONS.map((d) => agentStates.get(d.id)!);
  baseReport.stats.processingMs = Date.now() - startedAt;

  updateStage(4, 'completed', 'Multimodal reasoning and report compilation complete.');
  onEvent({ type: 'complete', report: baseReport });

  return baseReport;
}
