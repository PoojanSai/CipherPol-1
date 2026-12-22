import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeBase64Payload,
  inspectMediaBuffer,
  validateUploadSizeAndMime,
} from '../../server/forensics.ts';
import {
  AGENT_DEFINITIONS,
  STAGE_DEFINITIONS,
  filterArchiveReports,
  getCanonicalVerdict,
  isSafePublicHttpUrl,
  normalizeCanonicalVerdict,
} from './verification.ts';
import type { VerificationReport } from '../types/verification.ts';

function makeMockReport(overrides: Partial<VerificationReport>): VerificationReport {
  return {
    id: 'vr-1',
    createdAt: '2026-12-20T12:00:00.000Z',
    modality: 'text',
    contentLabel: 'Sample Claim',
    verdictHeadline: 'Sample Verdict',
    verdictSeverity: 'caution',
    summary: 'Summary text',
    keySignals: [],
    aiScore: 20,
    misinformationScore: 55,
    confidenceLevel: 'Medium',
    confidenceNote: 'Partial evidence',
    claims: [],
    regions: [],
    likelyOrigin: { title: 'Unknown', detail: '' },
    metadataFindings: { title: 'None', detail: '' },
    artifactNotes: { title: 'None', detail: '' },
    signalMatrix: [],
    modelCandidates: [],
    stats: {
      signalsEvaluated: 10,
      sourcesCrossChecked: 2,
      processingMs: 1200,
      pipelineMode: '10-Agent',
    },
    multiSourceVerification: [],
    groundedSources: [],
    ...overrides,
  };
}

describe('pipeline definitions', () => {
  it('defines exactly 4 stages covering agents 1 through 10', () => {
    assert.equal(STAGE_DEFINITIONS.length, 4);
    assert.equal(AGENT_DEFINITIONS.length, 10);
    const ids = STAGE_DEFINITIONS.flatMap((s) => s.agentIds).sort((a, b) => a - b);
    assert.deepEqual(ids, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
});

describe('SSRF-safe URL validation', () => {
  it('allows public https URLs and blocks localhost/private/data/javascript URLs', () => {
    assert.equal(isSafePublicHttpUrl('https://www.reuters.com/world/'), true);
    assert.equal(isSafePublicHttpUrl('http://localhost:3000/api/health'), false);
    assert.equal(isSafePublicHttpUrl('http://127.0.0.1/admin'), false);
    assert.equal(isSafePublicHttpUrl('http://169.254.169.254/latest/meta-data/'), false);
    assert.equal(isSafePublicHttpUrl('http://192.168.1.10/'), false);
    assert.equal(isSafePublicHttpUrl('http://10.0.0.5/'), false);
    assert.equal(isSafePublicHttpUrl('http://172.16.0.1/'), false);
    assert.equal(isSafePublicHttpUrl('javascript:alert(1)'), false);
    assert.equal(isSafePublicHttpUrl('data:text/html,hi'), false);
  });
});

describe('binary forensics parser', () => {
  it('detects PNG dimensions, SHA-256 hash, and C2PA marker', () => {
    const pngHeader = Buffer.alloc(32);
    // PNG signature
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(pngHeader, 0);
    pngHeader.write('IHDR', 12, 'ascii');
    pngHeader.writeUInt32BE(800, 16);
    pngHeader.writeUInt32BE(600, 20);
    const combined = Buffer.concat([pngHeader, Buffer.from('c2pa manifest')]);

    const result = inspectMediaBuffer(combined, 'image/png');
    assert.equal(result.detectedFormat, 'PNG');
    assert.equal(result.dimensions, '800 × 600');
    assert.equal(result.hasC2pa, true);
    assert.equal(result.sha256.length, 64);
  });

  it('decodes base64 data URLs and validates MIME/size limits', () => {
    const decoded = decodeBase64Payload('data:image/png;base64,iVBORw0KGgo=');
    assert.equal(decoded.dataMime, 'image/png');
    assert.ok(decoded.buffer.length > 0);
    assert.equal(
      validateUploadSizeAndMime({ modality: 'image', mimeType: 'image/svg+xml', byteSize: 50 }).ok,
      false
    );
    assert.equal(
      validateUploadSizeAndMime({ modality: 'image', mimeType: 'image/png', byteSize: 50 }).ok,
      true
    );
  });
});

describe('canonical verdicts & archive filtering', () => {
  it('maps severities and explicit labels to canonical verdicts', () => {
    assert.equal(normalizeCanonicalVerdict('FALSE'), 'FALSE');
    assert.equal(normalizeCanonicalVerdict('OUT OF CONTEXT'), 'MISLEADING');
    assert.equal(normalizeCanonicalVerdict(undefined, 'verified', 5, 10, 'High'), 'TRUE');
    assert.equal(
      normalizeCanonicalVerdict(undefined, 'caution', 10, 40, 'Low'),
      'INSUFFICIENT_EVIDENCE'
    );
    assert.equal(getCanonicalVerdict(makeMockReport({ canonicalVerdict: 'TRUE' })), 'TRUE');
  });

  it('filters by verdict, date range, query, and sorts oldest/newest', () => {
    const now = new Date('2026-12-22T12:00:00.000Z').getTime();
    const list = [
      makeMockReport({
        id: 'vr-old',
        createdAt: '2026-11-01T10:00:00.000Z',
        canonicalVerdict: 'FALSE',
        contentLabel: 'Old hoax claim',
      }),
      makeMockReport({
        id: 'vr-recent',
        createdAt: '2026-12-22T09:00:00.000Z',
        canonicalVerdict: 'TRUE',
        contentLabel: 'Verified report',
      }),
    ];

    assert.equal(
      filterArchiveReports(list, { verdict: 'FALSE', nowMs: now }).map((r) => r.id).join(','),
      'vr-old'
    );
    assert.equal(
      filterArchiveReports(list, { dateRange: '7d', nowMs: now }).map((r) => r.id).join(','),
      'vr-recent'
    );
    assert.equal(
      filterArchiveReports(list, { sortOrder: 'oldest', nowMs: now }).map((r) => r.id).join(','),
      'vr-old,vr-recent'
    );
    assert.equal(
      filterArchiveReports(list, { query: 'vr-recent', nowMs: now }).length,
      1
    );
  });
});
