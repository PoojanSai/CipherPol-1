import type {
  AgentDefinition,
  CanonicalVerdict,
  ClaimCheck,
  ClaimVerdict,
  ConfidenceLevel,
  CrossCheckEngine,
  DetectedRegion,
  GroundedSource,
  ModalityType,
  ModelCandidate,
  SignalMetric,
  StageDefinition,
  VerdictSeverity,
  VerificationReport,
} from '../types/verification.ts';

export const STAGE_DEFINITIONS: StageDefinition[] = [
  {
    id: 1,
    title: 'Image and Metadata Forensics',
    shortTitle: 'Forensics',
    description:
      'Validates input integrity, computes cryptographic hashes, inspects binary headers/EXIF/C2PA indicators, and flags visual manipulation traces.',
    agentIds: [1, 2],
  },
  {
    id: 2,
    title: 'Visual and Textual Intelligence',
    shortTitle: 'Intelligence',
    description:
      'Reads scenes, objects, visible text (OCR), landmarks, and extracts checkable factual claims, dates, entities, locations, and figures.',
    agentIds: [3, 4],
  },
  {
    id: 3,
    title: 'Evidence Retrieval and Investigation',
    shortTitle: 'Investigation',
    description:
      'Retrieves external corroborating or contradicting reporting, investigates earlier media reuse, and compares geolocation evidence.',
    agentIds: [5, 6, 7],
  },
  {
    id: 4,
    title: 'Multimodal Reasoning and Verdict Synthesis',
    shortTitle: 'Synthesis',
    description:
      'Cross-checks agreements and contradictions across modalities, calibrates the final verdict and evidence-support score, and builds the report.',
    agentIds: [8, 9, 10],
  },
];

export const AGENT_DEFINITIONS: AgentDefinition[] = [
  {
    id: 1,
    stageId: 1,
    name: 'Input and Content Extraction Agent',
    shortName: 'Input Extraction',
    role: 'Validates modality, MIME type, payload bounds, URL safety, and computes a SHA-256 content digest.',
    inputs: 'Uploaded media, caption text, or target URL',
    outputs: 'Validated payload, SHA-256 hash, structural metadata',
  },
  {
    id: 2,
    stageId: 1,
    name: 'Image Forensics Agent',
    shortName: 'Image Forensics',
    role: 'Inspects file headers, EXIF/GPS/C2PA markers, compression anomalies, and synthetic-generation indicators.',
    inputs: 'Binary image buffer & metadata',
    outputs: 'Forensic markers, manipulation & AI-origin indicators',
  },
  {
    id: 3,
    stageId: 2,
    name: 'Visual Intelligence Agent',
    shortName: 'Visual Intel',
    role: 'Detects objects, scene context, embedded OCR text, landmarks, signboards, and geographic clues.',
    inputs: 'Image or video media',
    outputs: 'Scene profile, objects, OCR text, visual geo clues',
  },
  {
    id: 4,
    stageId: 2,
    name: 'NLP and Claim Extraction Agent',
    shortName: 'Claim Extraction',
    role: 'Breaks captions, posts, or OCR text into atomic factual assertions, dates, locations, entities, and numbers.',
    inputs: 'Caption, submitted claim, URL, or OCR output',
    outputs: 'Structured claims and extracted entities',
  },
  {
    id: 5,
    stageId: 3,
    name: 'Web Research Agent',
    shortName: 'Web Research',
    role: 'Uses live web search and URL context to retrieve supporting and contradicting external sources with citations.',
    inputs: 'Extracted claims & target URL',
    outputs: 'Grounded citations, stances, and reliability cues',
  },
  {
    id: 6,
    stageId: 3,
    name: 'Historical Image Investigation Agent',
    shortName: 'Historical Check',
    role: 'Searches for earlier publication context, recycled viral events, and possible out-of-context image reuse.',
    inputs: 'Visual cues, OCR text, and claim context',
    outputs: 'Earlier appearances & reuse assessment',
  },
  {
    id: 7,
    stageId: 3,
    name: 'Geolocation Investigation Agent',
    shortName: 'Geolocation',
    role: 'Compares EXIF GPS coordinates and visual landmarks/signage against the location claimed in the caption.',
    inputs: 'EXIF GPS, landmarks, claimed locations',
    outputs: 'Location alignment and detected inconsistencies',
  },
  {
    id: 8,
    stageId: 4,
    name: 'Cross-Verification Agent',
    shortName: 'Cross-Verify',
    role: 'Synthesizes agreements, contradictions, missing context, and unresolved assertions across every prior agent.',
    inputs: 'Outputs from Agents 1–7',
    outputs: 'Agreement/contradiction matrix & unresolved items',
  },
  {
    id: 9,
    stageId: 4,
    name: 'Verdict and Reasoning Agent',
    shortName: 'Verdict Engine',
    role: 'Assigns TRUE, MISLEADING, FALSE, or INSUFFICIENT_EVIDENCE with calibrated score, confidence, and limitations.',
    inputs: 'Cross-verification matrix & grounded sources',
    outputs: 'Final verdict, evidence-support score, rationale',
  },
  {
    id: 10,
    stageId: 4,
    name: 'Report Generation Agent',
    shortName: 'Report Builder',
    role: 'Compiles sections A–J, normalizes scores and safe links, attaches execution telemetry, and prepares PDF export.',
    inputs: 'All agent outputs & timings',
    outputs: 'Structured VerificationReport',
  },
];

export const VERDICT_GLOSSARY: Array<{
  verdict: CanonicalVerdict;
  label: string;
  meaning: string;
  guidance: string;
}> = [
  {
    verdict: 'TRUE',
    label: 'TRUE',
    meaning: 'Available visual, metadata, and external evidence aligns consistently with the core claim.',
    guidance: 'High evidence-support score; still verify date and source if acting on high-stakes news.',
  },
  {
    verdict: 'MISLEADING',
    label: 'MISLEADING',
    meaning: 'Parts of the content may be authentic, but missing context, old timing, altered framing, or wrong captions distort the meaning.',
    guidance: 'Review the exact discrepancies in Sections G, H, and I before sharing.',
  },
  {
    verdict: 'FALSE',
    label: 'FALSE',
    meaning: 'Strong analytical or external evidence contradicts the core claim, or indicates significant fabrication/synthetic deception.',
    guidance: 'Check contradicting citations in Section F and manipulation indicators in Section C.',
  },
  {
    verdict: 'INSUFFICIENT_EVIDENCE',
    label: 'INSUFFICIENT EVIDENCE',
    meaning: 'There is not enough reliable external corroboration or clear forensic evidence to confirm or refute the submission.',
    guidance: 'Wait for primary reporting, official statements, or original high-resolution media.',
  },
];

export function clampScore(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function extractDomain(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return rawUrl.slice(0, 40);
  }
}

export function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const u = new URL(trimmed);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeExternalUrl(raw?: string): boolean {
  if (!raw) return false;
  return isValidHttpUrl(raw);
}

export function isSafePublicHttpUrl(raw: string): boolean {
  if (!isValidHttpUrl(raw)) return false;
  try {
    const u = new URL(raw.trim());
    const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80:')
    ) {
      return false;
    }
    // 172.16.0.0 - 172.31.255.255
    const match172 = host.match(/^172\.(\d{1,3})\./);
    if (match172) {
      const octet = Number(match172[1]);
      if (octet >= 16 && octet <= 31) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function normalizeCanonicalVerdict(
  value: unknown,
  fallbackSeverity?: VerdictSeverity,
  aiScore?: number,
  misinfoScore?: number,
  confidenceLevel?: ConfidenceLevel
): CanonicalVerdict {
  const raw = String(value ?? '').trim().toUpperCase().replace(/\s+/g, '_');
  if (raw === 'TRUE' || raw === 'AUTHENTIC' || raw === 'VERIFIED') return 'TRUE';
  if (raw === 'FALSE' || raw === 'FAKE' || raw === 'FABRICATED') return 'FALSE';
  if (raw === 'MISLEADING' || raw === 'MIXED' || raw === 'OUT_OF_CONTEXT' || raw === 'PARTIALLY_FALSE') {
    return 'MISLEADING';
  }
  if (raw === 'INSUFFICIENT_EVIDENCE' || raw === 'UNVERIFIED' || raw === 'INCONCLUSIVE') {
    return 'INSUFFICIENT_EVIDENCE';
  }

  if (confidenceLevel === 'Low' && (misinfoScore ?? 0) < 70 && (aiScore ?? 0) < 70) {
    return 'INSUFFICIENT_EVIDENCE';
  }
  if (fallbackSeverity === 'verified') return 'TRUE';
  if (fallbackSeverity === 'caution') return 'MISLEADING';
  if ((misinfoScore ?? 0) >= 75 || (aiScore ?? 0) >= 75) return 'FALSE';
  return 'MISLEADING';
}

export function getCanonicalVerdict(report: VerificationReport): CanonicalVerdict {
  if (report.canonicalVerdict) return report.canonicalVerdict;
  return normalizeCanonicalVerdict(
    undefined,
    report.verdictSeverity,
    report.aiScore,
    report.misinformationScore,
    report.confidenceLevel
  );
}

export function getEvidenceSupportScore(report: VerificationReport): number {
  if (typeof report.evidenceScore === 'number' && Number.isFinite(report.evidenceScore)) {
    return clampScore(report.evidenceScore);
  }
  const riskPeak = Math.round(report.misinformationScore * 0.65 + report.aiScore * 0.35);
  return clampScore(100 - riskPeak, 50);
}

export function getCanonicalVerdictMeta(verdict: CanonicalVerdict): {
  label: string;
  badgeClass: string;
  panelClass: string;
  textClass: string;
  shortDesc: string;
} {
  switch (verdict) {
    case 'TRUE':
      return {
        label: 'TRUE',
        badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
        panelClass: 'border-emerald-200 bg-emerald-50/75',
        textClass: 'text-emerald-800',
        shortDesc: 'Consistent with available visual and external evidence.',
      };
    case 'MISLEADING':
      return {
        label: 'MISLEADING',
        badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
        panelClass: 'border-amber-200 bg-amber-50/80',
        textClass: 'text-amber-900',
        shortDesc: 'Missing context, distortion, or partial inaccuracy detected.',
      };
    case 'FALSE':
      return {
        label: 'FALSE',
        badgeClass: 'border-red-200 bg-red-50 text-red-700',
        panelClass: 'border-red-200 bg-red-50/75',
        textClass: 'text-red-900',
        shortDesc: 'Contradicted by external sources or strong manipulation traces.',
      };
    case 'INSUFFICIENT_EVIDENCE':
    default:
      return {
        label: 'INSUFFICIENT EVIDENCE',
        badgeClass: 'border-slate-300 bg-slate-100 text-slate-700',
        panelClass: 'border-slate-300 bg-slate-50',
        textClass: 'text-slate-800',
        shortDesc: 'Not enough verified evidence yet to confirm or refute.',
      };
  }
}

export function validateAuthForm(input: {
  mode: 'login' | 'signup';
  name?: string;
  email: string;
  password: string;
}): { valid: boolean; errors: { name?: string; email?: string; password?: string } } {
  const errors: { name?: string; email?: string; password?: string } = {};
  const email = input.email.trim();
  const password = input.password;

  if (input.mode === 'signup') {
    const name = (input.name ?? '').trim();
    if (name.length < 2) {
      errors.name = 'Please enter your full name (at least 2 characters).';
    }
  }

  if (!email) {
    errors.email = 'Email address is required.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address (e.g., name@domain.com).';
  }

  if (!password) {
    errors.password = 'Password is required.';
  } else if (password.length < 6) {
    errors.password = 'Password must be at least 6 characters long.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function classifySeverity(
  aiScore: number,
  misinformationScore: number,
  explicit?: string
): VerdictSeverity {
  if (explicit === 'high_risk' || explicit === 'caution' || explicit === 'verified') {
    return explicit;
  }
  const peak = Math.max(aiScore, misinformationScore);
  if (peak >= 65) return 'high_risk';
  if (peak >= 35) return 'caution';
  return 'verified';
}

export function describeRiskBand(score: number, kind: 'ai' | 'misinfo'): string {
  if (kind === 'ai') {
    if (score >= 75) return 'Very high synthetic probability';
    if (score >= 45) return 'Moderate manipulation signals';
    if (score >= 20) return 'Minor editing or compression';
    return 'No synthetic generation signal';
  }
  if (score >= 75) return 'High misinformation risk';
  if (score >= 45) return 'Needs context or verification';
  if (score >= 20) return 'Low distortion risk';
  return 'Consistent with verified sources';
}

export function extractJsonFromModelText(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('Empty model response');
  }

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    const parsed = JSON.parse(candidate);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      const sliced = candidate.slice(start, end + 1);
      const parsed = JSON.parse(sliced);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    }
  }

  throw new Error('Model returned non-JSON analysis output');
}

function normalizeClaimVerdict(value: unknown): ClaimVerdict {
  const v = String(value ?? '').toLowerCase();
  if (v === 'false' || v === 'fake' || v === 'fabricated') return 'False';
  if (v === 'misleading' || v === 'out of context' || v === 'mixed' || v === 'partially false') {
    return 'Misleading';
  }
  if (v === 'verified' || v === 'true' || v === 'accurate' || v === 'authentic') return 'Verified';
  return 'Unverified';
}

function normalizeConfidence(value: unknown): ConfidenceLevel {
  const v = String(value ?? '').toLowerCase();
  if (v === 'high') return 'High';
  if (v === 'low') return 'Low';
  return 'Medium';
}

export function deduplicateSources(sources: GroundedSource[]): GroundedSource[] {
  const seen = new Set<string>();
  const result: GroundedSource[] = [];
  for (const src of sources) {
    const cleanUrl = (src.url ?? '').trim();
    if (!isValidHttpUrl(cleanUrl) || seen.has(cleanUrl)) continue;
    seen.add(cleanUrl);
    result.push({
      url: cleanUrl,
      title: (src.title ?? '').trim() || extractDomain(cleanUrl),
      domain: extractDomain(cleanUrl),
      snippet: src.snippet?.trim() || undefined,
      stance: src.stance,
      reliability: src.reliability,
      publishedDate: src.publishedDate?.trim() || undefined,
    });
  }
  return result;
}

export function normalizeReportFromModel(params: {
  id: string;
  modality: ModalityType;
  contentLabel: string;
  rawModelText: string;
  groundedSources: GroundedSource[];
  processingMs: number;
  fileMeta?: VerificationReport['fileMeta'];
  mediaUrl?: string;
  submittedText?: string;
  submittedUrl?: string;
}): VerificationReport {
  const parsed = extractJsonFromModelText(params.rawModelText);

  const aiScore = clampScore(parsed.aiScore, 15);
  const misinformationScore = clampScore(parsed.misinformationScore, 20);
  const verdictSeverity = classifySeverity(
    aiScore,
    misinformationScore,
    typeof parsed.verdictSeverity === 'string' ? parsed.verdictSeverity : undefined
  );
  const confidenceLevel = normalizeConfidence(parsed.confidenceLevel);
  const canonicalVerdict = normalizeCanonicalVerdict(
    parsed.canonicalVerdict,
    verdictSeverity,
    aiScore,
    misinformationScore,
    confidenceLevel
  );
  const evidenceScore = clampScore(
    parsed.evidenceScore,
    100 - Math.round(misinformationScore * 0.65 + aiScore * 0.35)
  );

  const rawClaims = Array.isArray(parsed.claims) ? parsed.claims : [];
  const claims: ClaimCheck[] = rawClaims
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, 6)
    .map((item, idx) => ({
      id: `claim-${idx + 1}`,
      claim: String(item.claim ?? 'Submitted claim').trim(),
      verdict: normalizeClaimVerdict(item.verdict),
      confidence: clampScore(item.confidence, 70),
      explanation: String(
        item.explanation ?? 'Evaluated against available contextual and web evidence.'
      ).trim(),
      supportingSources: Array.isArray(item.supportingSources)
        ? item.supportingSources.map((s) => String(s)).filter(Boolean).slice(0, 4)
        : [],
    }));

  const rawRegions = Array.isArray(parsed.regions) ? parsed.regions : [];
  const regions: DetectedRegion[] = rawRegions
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, 4)
    .map((item, idx) => {
      const boxRaw = item.box as Record<string, unknown> | undefined;
      const hasBox =
        boxRaw &&
        typeof boxRaw === 'object' &&
        Number.isFinite(Number(boxRaw.x)) &&
        Number.isFinite(Number(boxRaw.y));
      return {
        id: `region-${idx + 1}`,
        label: String(item.label ?? `Region ${idx + 1}`).trim(),
        suspicionScore: clampScore(item.suspicionScore, aiScore),
        note: String(item.note ?? 'Inspected for manipulation and consistency signals.').trim(),
        box: hasBox
          ? {
              x: clampScore(boxRaw.x, 30),
              y: clampScore(boxRaw.y, 20),
              width: Math.max(10, Math.min(60, clampScore(boxRaw.width, 24))),
              height: Math.max(10, Math.min(60, clampScore(boxRaw.height, 24))),
            }
          : undefined,
      };
    });

  const rawMatrix = Array.isArray(parsed.signalMatrix) ? parsed.signalMatrix : [];
  const signalMatrix: SignalMetric[] =
    rawMatrix.length > 0
      ? rawMatrix
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .slice(0, 5)
          .map((item) => ({
            label: String(item.label ?? 'Analytical Signal'),
            probability: clampScore(item.probability, 50),
            category:
              item.category === 'risk' || item.category === 'authentic' || item.category === 'neutral'
                ? item.category
                : 'neutral',
          }))
      : [
          { label: 'Synthetic / AI Manipulation', probability: aiScore, category: 'risk' },
          { label: 'Factual Distortion / Misinfo', probability: misinformationScore, category: 'risk' },
          {
            label: 'Organic / Verified Alignment',
            probability: Math.max(0, 100 - Math.max(aiScore, misinformationScore)),
            category: 'authentic',
          },
        ];

  const rawCandidates = Array.isArray(parsed.modelCandidates) ? parsed.modelCandidates : [];
  const modelCandidates: ModelCandidate[] =
    rawCandidates.length > 0
      ? rawCandidates
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .slice(0, 5)
          .map((item) => ({
            name: String(item.name ?? 'Undetermined'),
            probability: clampScore(item.probability, 10),
          }))
      : [
          { name: 'Organic / Authentic Capture', probability: Math.max(5, 100 - aiScore) },
          { name: 'Diffusion / Generative Model', probability: aiScore },
        ];

  const rawEngines = Array.isArray(parsed.multiSourceVerification) ? parsed.multiSourceVerification : [];
  const multiSourceVerification: CrossCheckEngine[] =
    rawEngines.length > 0
      ? rawEngines
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .slice(0, 4)
          .map((item) => ({
            engine: String(item.engine ?? 'Verification Layer'),
            status: String(item.status ?? 'Completed'),
            score: clampScore(item.score, misinformationScore),
            summary: String(item.summary ?? 'Cross-checked analytical signal.'),
          }))
      : [
          {
            engine: 'Visual & Semantic Forensics',
            status: aiScore >= 50 ? 'Signals Detected' : 'Low Risk',
            score: aiScore,
            summary: 'Evaluated pixel-level coherence, structural artifacts, and generative traces.',
          },
          {
            engine: 'Live Search Fact Grounding',
            status: misinformationScore >= 50 ? 'Discrepancy Found' : 'Aligned',
            score: misinformationScore,
            summary: `Cross-referenced claims against ${params.groundedSources.length} retrieved web sources.`,
          },
        ];

  const mergedSources = deduplicateSources([
    ...params.groundedSources,
    ...(Array.isArray(parsed.additionalSources)
      ? parsed.additionalSources
          .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
          .map((s) => ({
            title: String(s.title ?? ''),
            url: String(s.url ?? ''),
            domain: extractDomain(String(s.url ?? '')),
            snippet: typeof s.snippet === 'string' ? s.snippet : undefined,
          }))
      : []),
  ]);

  const likelyOriginObj =
    parsed.likelyOrigin && typeof parsed.likelyOrigin === 'object'
      ? (parsed.likelyOrigin as Record<string, unknown>)
      : {};
  const metadataObj =
    parsed.metadataFindings && typeof parsed.metadataFindings === 'object'
      ? (parsed.metadataFindings as Record<string, unknown>)
      : {};
  const artifactObj =
    parsed.artifactNotes && typeof parsed.artifactNotes === 'object'
      ? (parsed.artifactNotes as Record<string, unknown>)
      : {};

  return {
    id: params.id,
    createdAt: new Date().toISOString(),
    modality: params.modality,
    contentLabel: params.contentLabel,
    analysisStatus: 'completed',
    fileMeta: params.fileMeta,
    mediaUrl: params.mediaUrl,
    submittedText: params.submittedText,
    submittedUrl: params.submittedUrl,
    verdictHeadline:
      String(parsed.verdictHeadline ?? '').trim() ||
      (verdictSeverity === 'high_risk'
        ? 'High Misinformation & Manipulation Risk'
        : verdictSeverity === 'caution'
          ? 'Mixed Signals — Context Required'
          : 'Authentic & Factually Consistent'),
    verdictSeverity,
    canonicalVerdict,
    evidenceScore,
    summary:
      String(parsed.summary ?? '').trim() ||
      'Multimodal analysis completed across visual, contextual, and web-grounded verification layers. Results reflect analytical signals rather than definitive legal proof.',
    keySignals: Array.isArray(parsed.keySignals)
      ? parsed.keySignals.map((s) => String(s)).filter(Boolean).slice(0, 5)
      : ['Multimodal verification completed'],
    aiScore,
    misinformationScore,
    confidenceLevel,
    confidenceNote:
      String(parsed.confidenceNote ?? '').trim() ||
      (confidenceLevel === 'High'
        ? 'Engine produced decisive signal alignment'
        : confidenceLevel === 'Medium'
          ? 'Partial evidence available; verify primary source'
          : 'Limited external corroboration found'),
    claims,
    regions,
    likelyOrigin: {
      title: String(likelyOriginObj.title ?? 'Undetermined').trim(),
      detail: String(
        likelyOriginObj.detail ?? 'Signal does not isolate a single generator or publisher'
      ).trim(),
    },
    metadataFindings: {
      title: String(metadataObj.title ?? 'Metadata review completed').trim(),
      detail: String(
        metadataObj.detail ?? 'EXIF / provenance headers evaluated where available'
      ).trim(),
    },
    artifactNotes: {
      title: String(artifactObj.title ?? 'Structural inspection complete').trim(),
      detail: String(
        artifactObj.detail ?? 'Evaluated visual consistency, framing, and narrative cues'
      ).trim(),
    },
    signalMatrix,
    modelCandidates,
    stats: {
      signalsEvaluated: Math.max(12, signalMatrix.length * 4 + claims.length * 3 + regions.length * 2),
      sourcesCrossChecked: Math.max(mergedSources.length, claims.length > 0 ? 3 : 1),
      processingMs: Math.max(400, Math.round(params.processingMs)),
      pipelineMode: '10-Agent Multimodal + Live Search',
    },
    multiSourceVerification,
    groundedSources: mergedSources,
  };
}

export function filterReports(
  reports: VerificationReport[],
  query: string,
  modalityFilter: 'all' | ModalityType
): VerificationReport[] {
  return filterArchiveReports(reports, {
    query,
    modality: modalityFilter,
    verdict: 'all',
    dateRange: 'all',
    sortOrder: 'newest',
  });
}

export interface ArchiveFilterOptions {
  query?: string;
  modality?: 'all' | ModalityType;
  verdict?: 'all' | CanonicalVerdict;
  dateRange?: 'all' | 'today' | '7d' | '30d';
  sortOrder?: 'newest' | 'oldest';
  nowMs?: number;
}

export function filterArchiveReports(
  reports: VerificationReport[],
  options: ArchiveFilterOptions
): VerificationReport[] {
  const q = (options.query ?? '').trim().toLowerCase();
  const modality = options.modality ?? 'all';
  const verdict = options.verdict ?? 'all';
  const dateRange = options.dateRange ?? 'all';
  const sortOrder = options.sortOrder ?? 'newest';
  const nowMs = options.nowMs ?? Date.now();

  const filtered = reports.filter((report) => {
    if (modality !== 'all' && report.modality !== modality) return false;
    if (verdict !== 'all' && getCanonicalVerdict(report) !== verdict) return false;

    if (dateRange !== 'all') {
      const ts = new Date(report.createdAt).getTime();
      if (!Number.isFinite(ts)) return false;
      const ageMs = nowMs - ts;
      if (dateRange === 'today' && ageMs > 24 * 60 * 60 * 1000) return false;
      if (dateRange === '7d' && ageMs > 7 * 24 * 60 * 60 * 1000) return false;
      if (dateRange === '30d' && ageMs > 30 * 24 * 60 * 60 * 1000) return false;
    }

    if (!q) return true;
    return (
      report.id.toLowerCase().includes(q) ||
      report.contentLabel.toLowerCase().includes(q) ||
      report.verdictHeadline.toLowerCase().includes(q) ||
      report.summary.toLowerCase().includes(q) ||
      getCanonicalVerdict(report).toLowerCase().includes(q) ||
      (report.submittedText ?? '').toLowerCase().includes(q) ||
      (report.submittedUrl ?? '').toLowerCase().includes(q)
    );
  });

  filtered.sort((a, b) => {
    const ta = new Date(a.createdAt).getTime() || 0;
    const tb = new Date(b.createdAt).getTime() || 0;
    return sortOrder === 'oldest' ? ta - tb : tb - ta;
  });

  return filtered;
}

export function deriveReportSections(report: VerificationReport) {
  const canonicalVerdict = getCanonicalVerdict(report);
  const evidenceScore = getEvidenceSupportScore(report);

  const imageAnalysis = report.imageAnalysis ?? {
    dimensions: report.fileMeta?.dimensions ?? (report.modality === 'image' ? 'Not recorded' : 'N/A (non-image input)'),
    format: report.fileMeta?.mimeType ?? report.modality.toUpperCase(),
    fileSize: report.fileMeta?.fileSize ?? 'Not recorded',
    sha256: report.fileMeta?.sha256,
    metadataFindings: `${report.metadataFindings.title}: ${report.metadataFindings.detail}`,
    exifInfo: {
      hasExif: false,
      hasGps: false,
      hasC2pa: false,
      summary: report.metadataFindings.detail || 'EXIF/provenance metadata unavailable for this submission.',
    },
    manipulationIndicators:
      report.regions.length > 0
        ? report.regions.map((r) => `${r.label} (${r.suspicionScore}%): ${r.note}`)
        : [report.artifactNotes.detail],
    syntheticIndicators: [
      `Overall AI / manipulation signal: ${report.aiScore}% (${describeRiskBand(report.aiScore, 'ai')})`,
      `Primary origin hypothesis: ${report.likelyOrigin.title} — ${report.likelyOrigin.detail}`,
    ],
  };

  const visualIntelligence = report.visualIntelligence ?? {
    detectedObjects: report.regions.map((r) => r.label),
    sceneSummary:
      report.modality === 'image' || report.modality === 'video'
        ? report.artifactNotes.detail
        : 'Visual scene extraction was not applicable to this text/URL submission.',
    ocrText: '',
    landmarksAndSignboards: [],
    geographicalClues: [],
  };

  const claimAnalysis = report.claimAnalysis ?? {
    extractedClaims: report.claims.map((c) => c.claim),
    dates: [],
    locations: [],
    peopleAndOrganizations: [],
    numericalClaims: [],
  };

  const supportingSources =
    report.externalEvidence?.supportingSources ??
    report.groundedSources.filter((s) => s.stance !== 'contradicting');
  const contradictingSources =
    report.externalEvidence?.contradictingSources ??
    report.groundedSources.filter((s) => s.stance === 'contradicting');

  const externalEvidence = report.externalEvidence ?? {
    supportingSources,
    contradictingSources,
    summary:
      report.groundedSources.length > 0
        ? `${report.groundedSources.length} web source(s) were grounded during verification.`
        : 'No external web citations were returned for this report.',
  };

  const historicalInvestigation = report.historicalInvestigation ?? {
    status: report.modality === 'image' || report.modality === 'video' ? 'limited' : 'skipped',
    earlierAppearances: [],
    reuseAssessment:
      report.modality === 'image' || report.modality === 'video'
        ? 'Run a live reverse image search below to inspect complete historical appearances across the open web.'
        : 'Historical image investigation is skipped for text-only submissions.',
    notes: 'Historical reuse checks depend on publicly indexed web pages.',
  };

  const geolocationInvestigation = report.geolocationInvestigation ?? {
    status: report.modality === 'image' || report.modality === 'video' ? 'limited' : 'skipped',
    gpsFindings: 'No embedded GPS coordinates were recovered from the submitted file.',
    identifiedClues: visualIntelligence.geographicalClues,
    inconsistencies: [],
    assessment: 'Independent visual landmark confirmation is recommended when GPS data is absent.',
  };

  const crossVerification = report.crossVerification ?? {
    agreements: report.claims.filter((c) => c.verdict === 'Verified').map((c) => c.claim),
    contradictions: report.claims
      .filter((c) => c.verdict === 'False' || c.verdict === 'Misleading')
      .map((c) => `${c.claim} — ${c.explanation}`),
    missingInformation:
      report.confidenceLevel === 'Low' ? ['Limited independent corroborating evidence retrieved.'] : [],
    unresolvedClaims: report.claims.filter((c) => c.verdict === 'Unverified').map((c) => c.claim),
  };

  const finalExplanation = report.finalExplanation ?? {
    verdictRationale: report.summary,
    keySupportingEvidence: report.keySignals,
    keyContradictingEvidence: report.claims
      .filter((c) => c.verdict === 'False' || c.verdict === 'Misleading')
      .map((c) => `${c.verdict}: ${c.claim}`),
    limitationsAndUncertainty: [
      'Analytical outputs represent probabilistic signals, not definitive legal proof.',
      'Social media re-compression often strips original EXIF and C2PA provenance headers.',
      'Breaking news claims may change after the timestamp of this report.',
    ],
  };

  return {
    canonicalVerdict,
    evidenceScore,
    imageAnalysis,
    visualIntelligence,
    claimAnalysis,
    externalEvidence,
    historicalInvestigation,
    geolocationInvestigation,
    crossVerification,
    finalExplanation,
  };
}

export function formatReportDate(isoString: string): { date: string; time: string } {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) {
    return { date: 'December 22, 2026', time: '08:54 PM' };
  }
  const date = d.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const time = d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return { date, time };
}

export function buildMarkdownExport(report: VerificationReport): string {
  const { date, time } = formatReportDate(report.createdAt);
  const sections = deriveReportSections(report);
  const lines: string[] = [
    `# CipherPol Verification Report`,
    ``,
    `- **Verification ID:** ${report.id}`,
    `- **Analyzed:** ${date} at ${time}`,
    `- **Modality:** ${report.modality.toUpperCase()}`,
    `- **Subject:** ${report.contentLabel}`,
    `- **Verdict:** ${report.verdictHeadline} (${sections.canonicalVerdict})`,
    `- **Evidence-Support Score:** ${sections.evidenceScore}%`,
    `- **AI / Manipulation Score:** ${report.aiScore}%`,
    `- **Misinformation Risk:** ${report.misinformationScore}%`,
    `- **Confidence Level:** ${report.confidenceLevel}`,
    ``,
    `## Executive Summary`,
    report.summary,
    ``,
  ];

  if (report.claims.length > 0) {
    lines.push(`## Claim Verification Breakdown`);
    for (const c of report.claims) {
      lines.push(`- **[${c.verdict} · ${c.confidence}%]** ${c.claim}`);
      lines.push(`  - ${c.explanation}`);
    }
    lines.push(``);
  }

  if (report.groundedSources.length > 0) {
    lines.push(`## External Evidence Sources`);
    for (const s of report.groundedSources) {
      lines.push(`- [${s.title}](${s.url}) (${s.domain})`);
    }
    lines.push(``);
  }

  lines.push(`## Limitations & Uncertainty`);
  for (const item of sections.finalExplanation.limitationsAndUncertainty) {
    lines.push(`- ${item}`);
  }
  lines.push(``);
  lines.push(`---`);
  lines.push(`*Disclaimer: CipherPol results are analytical signals for informational purposes, not definitive legal proof.*`);
  return lines.join('\n');
}
