import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type { VerificationReport } from '../types/verification';
import { auth, db } from './firebase';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function clampStr(value: string, maxLength: number, fallback = ''): string {
  const cleaned = value.trim() || fallback.trim();
  if (cleaned.length <= maxLength) return cleaned;
  return cleaned.slice(0, maxLength);
}

function sanitizeId(value: string, maxLength: number): string {
  const cleaned = value.replace(/[^a-zA-Z0-9_\-]/g, '-');
  return cleaned.slice(0, maxLength) || `id-${Date.now()}`;
}

const syncedProfileUids = new Set<string>();
const inFlightProfileSyncs = new Map<string, Promise<void>>();

export function clearProfileSyncCache(uid?: string): void {
  if (uid) {
    const safeUid = sanitizeId(uid, 128);
    syncedProfileUids.delete(safeUid);
    inFlightProfileSyncs.delete(safeUid);
    return;
  }
  syncedProfileUids.clear();
  inFlightProfileSyncs.clear();
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function ensureUserProfile(user: User): Promise<void> {
  if (!user.uid || !user.email) return;
  const uid = sanitizeId(user.uid, 128);

  if (syncedProfileUids.has(uid)) {
    return;
  }

  const existingPromise = inFlightProfileSyncs.get(uid);
  if (existingPromise) {
    return existingPromise;
  }

  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  const displayName = clampStr(
    user.displayName || user.email.split('@')[0] || 'CipherPol User',
    120,
    'CipherPol User'
  );
  const email = clampStr(user.email.toLowerCase(), 254);
  const photoUrl = user.photoURL && user.photoURL.length <= 512 ? user.photoURL : undefined;

  const syncTask = (async () => {
    try {
      // Refresh ID token claims silently if needed so Firestore rules see email_verified
      await user.getIdToken();

      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          const createPayload: Record<string, unknown> = {
            uid,
            displayName,
            email,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (photoUrl) {
            createPayload.photoUrl = photoUrl;
          }
          tx.set(ref, createPayload);
          return;
        }

        const existing = snap.data();
        const needsUpdate =
          existing.displayName !== displayName ||
          existing.email !== email ||
          (photoUrl !== undefined && existing.photoUrl !== photoUrl);

        if (needsUpdate) {
          const updatePayload: Record<string, unknown> = {
            displayName,
            email,
            updatedAt: serverTimestamp(),
          };
          if (photoUrl) {
            updatePayload.photoUrl = photoUrl;
          }
          tx.update(ref, updatePayload);
        }
      });

      syncedProfileUids.add(uid);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    } finally {
      inFlightProfileSyncs.delete(uid);
    }
  })();

  inFlightProfileSyncs.set(uid, syncTask);
  return syncTask;
}

export function buildFirestoreReportPayload(
  ownerId: string,
  report: VerificationReport
): Record<string, unknown> {
  const safeOwnerId = sanitizeId(ownerId, 128);
  const safeReportId = sanitizeId(report.id, 64);

  const payload: Record<string, unknown> = {
    id: safeReportId,
    ownerId: safeOwnerId,
    createdAt: clampStr(report.createdAt, 64, new Date().toISOString()),
    savedAt: serverTimestamp(),
    modality: report.modality,
    contentLabel: clampStr(report.contentLabel, 240, 'Verification Report'),
    verdictHeadline: clampStr(report.verdictHeadline, 200, 'Verification Complete'),
    verdictSeverity: report.verdictSeverity,
    summary: clampStr(report.summary, 2000, 'Analysis completed.'),
    aiScore: Math.max(0, Math.min(100, Math.round(report.aiScore))),
    misinformationScore: Math.max(0, Math.min(100, Math.round(report.misinformationScore))),
    confidenceLevel: report.confidenceLevel,
    confidenceNote: clampStr(report.confidenceNote, 300, ''),
    keySignals: report.keySignals.slice(0, 10).map((s) => clampStr(String(s), 240)),
    claims: stripUndefinedDeep(report.claims.slice(0, 10)),
    regions: stripUndefinedDeep(report.regions.slice(0, 6)),
    likelyOrigin: {
      title: clampStr(report.likelyOrigin.title, 200, 'Undetermined'),
      detail: clampStr(report.likelyOrigin.detail, 600, ''),
    },
    metadataFindings: {
      title: clampStr(report.metadataFindings.title, 200, 'Metadata checked'),
      detail: clampStr(report.metadataFindings.detail, 600, ''),
    },
    artifactNotes: {
      title: clampStr(report.artifactNotes.title, 200, 'Inspection complete'),
      detail: clampStr(report.artifactNotes.detail, 600, ''),
    },
    signalMatrix: stripUndefinedDeep(report.signalMatrix.slice(0, 8)),
    modelCandidates: stripUndefinedDeep(report.modelCandidates.slice(0, 8)),
    stats: {
      signalsEvaluated: report.stats.signalsEvaluated,
      sourcesCrossChecked: report.stats.sourcesCrossChecked,
      processingMs: report.stats.processingMs,
      pipelineMode: clampStr(report.stats.pipelineMode, 100, 'Multimodal + Live Search'),
    },
    multiSourceVerification: stripUndefinedDeep(report.multiSourceVerification.slice(0, 6)),
    groundedSources: stripUndefinedDeep(report.groundedSources.slice(0, 20)),
  };

  if (report.submittedText?.trim()) {
    payload.submittedText = clampStr(report.submittedText, 4000);
  }
  if (report.submittedUrl?.trim()) {
    payload.submittedUrl = clampStr(report.submittedUrl, 1000);
  }
  if (report.mediaUrl && !report.mediaUrl.startsWith('data:') && report.mediaUrl.length <= 1000) {
    payload.mediaUrl = report.mediaUrl;
  }
  if (report.fileMeta) {
    payload.fileMeta = stripUndefinedDeep(report.fileMeta);
  }
  if (report.canonicalVerdict) {
    payload.canonicalVerdict = report.canonicalVerdict;
  }
  if (typeof report.evidenceScore === 'number' && Number.isFinite(report.evidenceScore)) {
    payload.evidenceScore = Math.max(0, Math.min(100, Math.round(report.evidenceScore)));
  }
  if (report.analysisStatus) {
    payload.analysisStatus = report.analysisStatus;
  }
  if (report.imageAnalysis) {
    payload.imageAnalysis = stripUndefinedDeep(report.imageAnalysis);
  }
  if (report.visualIntelligence) {
    payload.visualIntelligence = stripUndefinedDeep(report.visualIntelligence);
  }
  if (report.claimAnalysis) {
    payload.claimAnalysis = stripUndefinedDeep(report.claimAnalysis);
  }
  if (report.externalEvidence) {
    payload.externalEvidence = stripUndefinedDeep(report.externalEvidence);
  }
  if (report.historicalInvestigation) {
    payload.historicalInvestigation = stripUndefinedDeep(report.historicalInvestigation);
  }
  if (report.geolocationInvestigation) {
    payload.geolocationInvestigation = stripUndefinedDeep(report.geolocationInvestigation);
  }
  if (report.crossVerification) {
    payload.crossVerification = stripUndefinedDeep(report.crossVerification);
  }
  if (report.finalExplanation) {
    payload.finalExplanation = stripUndefinedDeep(report.finalExplanation);
  }
  if (Array.isArray(report.agentRunSummary)) {
    payload.agentRunSummary = stripUndefinedDeep(report.agentRunSummary.slice(0, 12));
  }
  if (typeof report.isSimulatedScenario === 'boolean') {
    payload.isSimulatedScenario = report.isSimulatedScenario;
  }
  if (report.scenarioCategory) {
    payload.scenarioCategory = clampStr(report.scenarioCategory, 80);
  }

  return payload;
}

export async function loadUserReports(uid: string): Promise<VerificationReport[]> {
  const safeUid = sanitizeId(uid, 128);
  const path = `users/${safeUid}/reports`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'reports'),
      where('ownerId', '==', safeUid),
      limit(50)
    );
    const snap = await getDocs(q);
    const records: VerificationReport[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      records.push({
        id: String(data.id ?? docSnap.id),
        createdAt: String(data.createdAt ?? new Date().toISOString()),
        modality: data.modality,
        contentLabel: String(data.contentLabel ?? ''),
        verdictHeadline: String(data.verdictHeadline ?? ''),
        verdictSeverity: data.verdictSeverity,
        summary: String(data.summary ?? ''),
        keySignals: Array.isArray(data.keySignals) ? data.keySignals : [],
        aiScore: Number(data.aiScore ?? 0),
        misinformationScore: Number(data.misinformationScore ?? 0),
        confidenceLevel: data.confidenceLevel,
        confidenceNote: String(data.confidenceNote ?? ''),
        claims: Array.isArray(data.claims) ? data.claims : [],
        regions: Array.isArray(data.regions) ? data.regions : [],
        likelyOrigin: data.likelyOrigin ?? { title: 'Undetermined', detail: '' },
        metadataFindings: data.metadataFindings ?? { title: 'Metadata checked', detail: '' },
        artifactNotes: data.artifactNotes ?? { title: 'Inspection complete', detail: '' },
        signalMatrix: Array.isArray(data.signalMatrix) ? data.signalMatrix : [],
        modelCandidates: Array.isArray(data.modelCandidates) ? data.modelCandidates : [],
        stats: data.stats ?? {
          signalsEvaluated: 0,
          sourcesCrossChecked: 0,
          processingMs: 0,
          pipelineMode: 'Multimodal + Live Search',
        },
        multiSourceVerification: Array.isArray(data.multiSourceVerification)
          ? data.multiSourceVerification
          : [],
        groundedSources: Array.isArray(data.groundedSources) ? data.groundedSources : [],
        submittedText: typeof data.submittedText === 'string' ? data.submittedText : undefined,
        submittedUrl: typeof data.submittedUrl === 'string' ? data.submittedUrl : undefined,
        mediaUrl: typeof data.mediaUrl === 'string' ? data.mediaUrl : undefined,
        fileMeta: data.fileMeta && typeof data.fileMeta === 'object' ? data.fileMeta : undefined,
        canonicalVerdict:
          data.canonicalVerdict === 'TRUE' ||
          data.canonicalVerdict === 'MISLEADING' ||
          data.canonicalVerdict === 'FALSE' ||
          data.canonicalVerdict === 'INSUFFICIENT_EVIDENCE'
            ? data.canonicalVerdict
            : undefined,
        evidenceScore:
          typeof data.evidenceScore === 'number' ? data.evidenceScore : undefined,
        analysisStatus:
          data.analysisStatus === 'completed' ||
          data.analysisStatus === 'partial' ||
          data.analysisStatus === 'failed'
            ? data.analysisStatus
            : undefined,
        imageAnalysis:
          data.imageAnalysis && typeof data.imageAnalysis === 'object'
            ? data.imageAnalysis
            : undefined,
        visualIntelligence:
          data.visualIntelligence && typeof data.visualIntelligence === 'object'
            ? data.visualIntelligence
            : undefined,
        claimAnalysis:
          data.claimAnalysis && typeof data.claimAnalysis === 'object'
            ? data.claimAnalysis
            : undefined,
        externalEvidence:
          data.externalEvidence && typeof data.externalEvidence === 'object'
            ? data.externalEvidence
            : undefined,
        historicalInvestigation:
          data.historicalInvestigation && typeof data.historicalInvestigation === 'object'
            ? data.historicalInvestigation
            : undefined,
        geolocationInvestigation:
          data.geolocationInvestigation && typeof data.geolocationInvestigation === 'object'
            ? data.geolocationInvestigation
            : undefined,
        crossVerification:
          data.crossVerification && typeof data.crossVerification === 'object'
            ? data.crossVerification
            : undefined,
        finalExplanation:
          data.finalExplanation && typeof data.finalExplanation === 'object'
            ? data.finalExplanation
            : undefined,
        agentRunSummary: Array.isArray(data.agentRunSummary)
          ? data.agentRunSummary
          : undefined,
        isSimulatedScenario:
          typeof data.isSimulatedScenario === 'boolean'
            ? data.isSimulatedScenario
            : undefined,
        scenarioCategory:
          typeof data.scenarioCategory === 'string'
            ? data.scenarioCategory
            : undefined,
      });
    });
    records.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return records;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserReport(uid: string, report: VerificationReport): Promise<void> {
  const safeUid = sanitizeId(uid, 128);
  const safeReportId = sanitizeId(report.id, 64);
  const path = `users/${safeUid}/reports/${safeReportId}`;
  try {
    const payload = buildFirestoreReportPayload(safeUid, report);
    await setDoc(doc(db, 'users', safeUid, 'reports', safeReportId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteUserReport(uid: string, reportId: string): Promise<void> {
  const safeUid = sanitizeId(uid, 128);
  const safeReportId = sanitizeId(reportId, 64);
  const path = `users/${safeUid}/reports/${safeReportId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'reports', safeReportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllUserData(uid: string): Promise<void> {
  const safeUid = sanitizeId(uid, 128);
  const reportsColPath = `users/${safeUid}/reports`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'reports'),
      where('ownerId', '==', safeUid)
    );
    const snap = await getDocs(q);
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, reportsColPath);
  }

  const profilePath = `users/${safeUid}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, profilePath);
  }
}
