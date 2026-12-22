export type ModalityType = 'image' | 'video' | 'text' | 'url';
export type VerdictSeverity = 'high_risk' | 'caution' | 'verified';
export type CanonicalVerdict = 'TRUE' | 'MISLEADING' | 'FALSE' | 'INSUFFICIENT_EVIDENCE';
export type ConfidenceLevel = 'High' | 'Medium' | 'Low';
export type ClaimVerdict = 'False' | 'Misleading' | 'Unverified' | 'Verified';
export type AgentStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'skipped';

export interface StageDefinition {
  id: number;
  title: string;
  shortTitle: string;
  description: string;
  agentIds: number[];
}

export interface AgentDefinition {
  id: number;
  stageId: number;
  name: string;
  shortName: string;
  role: string;
  inputs: string;
  outputs: string;
}

export interface AgentExecutionState {
  agentId: number;
  name: string;
  stageId: number;
  status: AgentStatus;
  message: string;
  startedAt?: string;
  completedAt?: string;
  durationMs?: number;
}

export type StreamEventPayload =
  | {
      type: 'init';
      verificationId: string;
      startedAt: string;
      modality: ModalityType;
    }
  | {
      type: 'stage';
      stageId: number;
      status: AgentStatus;
      message: string;
    }
  | {
      type: 'agent';
      agentId: number;
      stageId: number;
      name: string;
      status: AgentStatus;
      message: string;
      durationMs?: number;
      timestamp: string;
    }
  | {
      type: 'complete';
      report: VerificationReport;
    }
  | {
      type: 'error';
      error: string;
    };

export interface GroundedSource {
  title: string;
  url: string;
  domain: string;
  snippet?: string;
  stance?: 'supporting' | 'contradicting' | 'neutral';
  reliability?: 'High' | 'Moderate' | 'Low' | 'Unknown';
  publishedDate?: string;
}

export interface ClaimCheck {
  id: string;
  claim: string;
  verdict: ClaimVerdict;
  confidence: number;
  explanation: string;
  supportingSources: string[];
}

export interface DetectedRegion {
  id: string;
  label: string;
  suspicionScore: number;
  note: string;
  box?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface SignalMetric {
  label: string;
  probability: number;
  category: 'risk' | 'neutral' | 'authentic';
}

export interface ModelCandidate {
  name: string;
  probability: number;
}

export interface CrossCheckEngine {
  engine: string;
  status: string;
  score: number;
  summary: string;
}

export interface ImageAnalysisSection {
  dimensions: string;
  format: string;
  fileSize: string;
  sha256?: string;
  metadataFindings: string;
  exifInfo: {
    hasExif: boolean;
    hasGps: boolean;
    hasC2pa: boolean;
    camera?: string;
    software?: string;
    captureDate?: string;
    summary: string;
  };
  manipulationIndicators: string[];
  syntheticIndicators: string[];
}

export interface VisualIntelligenceSection {
  detectedObjects: string[];
  sceneSummary: string;
  ocrText: string;
  landmarksAndSignboards: string[];
  geographicalClues: string[];
}

export interface ClaimAnalysisSection {
  extractedClaims: string[];
  dates: string[];
  locations: string[];
  peopleAndOrganizations: string[];
  numericalClaims: string[];
}

export interface ExternalEvidenceSection {
  supportingSources: GroundedSource[];
  contradictingSources: GroundedSource[];
  summary: string;
}

export interface HistoricalAppearance {
  title: string;
  url?: string;
  domain?: string;
  publishedDate?: string;
  similarityNote: string;
}

export interface HistoricalInvestigationSection {
  status: 'completed' | 'skipped' | 'limited';
  earlierAppearances: HistoricalAppearance[];
  reuseAssessment: string;
  notes: string;
}

export interface GeolocationInvestigationSection {
  status: 'completed' | 'skipped' | 'limited';
  gpsFindings: string;
  identifiedClues: string[];
  claimedLocation?: string;
  inconsistencies: string[];
  assessment: string;
}

export interface CrossVerificationSection {
  agreements: string[];
  contradictions: string[];
  missingInformation: string[];
  unresolvedClaims: string[];
}

export interface FinalExplanationSection {
  verdictRationale: string;
  keySupportingEvidence: string[];
  keyContradictingEvidence: string[];
  limitationsAndUncertainty: string[];
}

export interface VerificationReport {
  id: string;
  createdAt: string;
  modality: ModalityType;
  contentLabel: string;
  analysisStatus?: 'completed' | 'partial' | 'failed';
  fileMeta?: {
    fileName?: string;
    fileSize?: string;
    dimensions?: string;
    mimeType?: string;
    sha256?: string;
  };
  mediaUrl?: string;
  submittedText?: string;
  submittedUrl?: string;
  verdictHeadline: string;
  verdictSeverity: VerdictSeverity;
  canonicalVerdict?: CanonicalVerdict;
  evidenceScore?: number;
  summary: string;
  keySignals: string[];
  aiScore: number;
  misinformationScore: number;
  confidenceLevel: ConfidenceLevel;
  confidenceNote: string;
  claims: ClaimCheck[];
  regions: DetectedRegion[];
  likelyOrigin: {
    title: string;
    detail: string;
  };
  metadataFindings: {
    title: string;
    detail: string;
  };
  artifactNotes: {
    title: string;
    detail: string;
  };
  signalMatrix: SignalMetric[];
  modelCandidates: ModelCandidate[];
  stats: {
    signalsEvaluated: number;
    sourcesCrossChecked: number;
    processingMs: number;
    pipelineMode: string;
  };
  multiSourceVerification: CrossCheckEngine[];
  groundedSources: GroundedSource[];
  // Enhanced sections C–J
  imageAnalysis?: ImageAnalysisSection;
  visualIntelligence?: VisualIntelligenceSection;
  claimAnalysis?: ClaimAnalysisSection;
  externalEvidence?: ExternalEvidenceSection;
  historicalInvestigation?: HistoricalInvestigationSection;
  geolocationInvestigation?: GeolocationInvestigationSection;
  crossVerification?: CrossVerificationSection;
  finalExplanation?: FinalExplanationSection;
  agentRunSummary?: AgentExecutionState[];
  isSample?: boolean;
  isSimulatedScenario?: boolean;
  scenarioCategory?: string;
}

export interface VerificationScenario {
  id: string;
  title: string;
  category:
    | 'Old Image as Recent'
    | 'False Caption'
    | 'AI-Generated Image'
    | 'Manipulated Photograph'
    | 'Incorrect Location'
    | 'Misleading News Claim'
    | 'Out of Context';
  modality: 'image' | 'text' | 'url';
  imageUrl?: string;
  exampleCaption: string;
  exampleUrl?: string;
  explanation: string;
  learningTakeaway: string;
  expectedFocus: string;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  photoUrl?: string;
  providerId?: string;
  signedInAt: string;
}

export interface AnalyzeRequestPayload {
  modality: ModalityType;
  text?: string;
  url?: string;
  fileName?: string;
  fileSize?: string;
  dimensions?: string;
  mimeType?: string;
  mediaBase64?: string;
  scenarioTitle?: string;
  scenarioCategory?: string;
  isSimulatedScenario?: boolean;
}

export interface GuideArticle {
  id: string;
  category: string;
  readTime: string;
  date: string;
  title: string;
  excerpt: string;
  imageUrl: string;
  sections: Array<{
    heading: string;
    body: string;
  }>;
}
