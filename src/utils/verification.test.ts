import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMarkdownExport,
  clampScore,
  classifySeverity,
  deduplicateSources,
  extractDomain,
  extractJsonFromModelText,
  filterReports,
  isValidHttpUrl,
  normalizeReportFromModel,
  validateAuthForm,
} from './verification';

test('clampScore bounds values safely to 0-100 integers', () => {
  assert.equal(clampScore(142), 100);
  assert.equal(clampScore(-12), 0);
  assert.equal(clampScore(63.6), 64);
  assert.equal(clampScore('invalid', 25), 25);
});

test('isValidHttpUrl accepts http/https and rejects invalid schemes', () => {
  assert.equal(isValidHttpUrl('https://reuters.com/world/story'), true);
  assert.equal(isValidHttpUrl('http://example.org/test'), true);
  assert.equal(isValidHttpUrl('javascript:alert(1)'), false);
  assert.equal(isValidHttpUrl('not-a-url'), false);
  assert.equal(isValidHttpUrl(''), false);
});

test('extractDomain strips www prefix and handles malformed strings', () => {
  assert.equal(extractDomain('https://www.bbc.com/news/science'), 'bbc.com');
  assert.equal(extractDomain('https://apnews.com/article/123'), 'apnews.com');
});

test('validateAuthForm catches missing/invalid email, short password, and signup name', () => {
  const emptyLogin = validateAuthForm({ mode: 'login', email: '', password: '' });
  assert.equal(emptyLogin.valid, false);
  assert.ok(emptyLogin.errors.email);
  assert.ok(emptyLogin.errors.password);

  const badEmail = validateAuthForm({ mode: 'login', email: 'notanemail', password: 'secretpassword' });
  assert.equal(badEmail.valid, false);
  assert.ok(badEmail.errors.email);

  const shortNameSignup = validateAuthForm({
    mode: 'signup',
    name: 'A',
    email: 'analyst@cipherpol.org',
    password: 'strongpassword',
  });
  assert.equal(shortNameSignup.valid, false);
  assert.ok(shortNameSignup.errors.name);

  const validSignup = validateAuthForm({
    mode: 'signup',
    name: 'Elena Rostova',
    email: 'elena@newsroom.org',
    password: 'strongpassword',
  });
  assert.equal(validSignup.valid, true);
});

test('extractJsonFromModelText parses fenced and prefixed JSON payloads', () => {
  const fenced = 'Here is the analysis:\n```json\n{"aiScore": 88, "verdictSeverity": "high_risk"}\n```';
  const parsed = extractJsonFromModelText(fenced);
  assert.equal(parsed.aiScore, 88);
  assert.equal(parsed.verdictSeverity, 'high_risk');
});

test('classifySeverity selects thresholds cleanly', () => {
  assert.equal(classifySeverity(85, 10), 'high_risk');
  assert.equal(classifySeverity(10, 48), 'caution');
  assert.equal(classifySeverity(12, 18), 'verified');
});

test('normalizeReportFromModel sanitizes malformed fields and deduplicates sources', () => {
  const raw = JSON.stringify({
    verdictHeadline: 'Misleading Recycled Claim',
    aiScore: 105,
    misinformationScore: 84,
    confidenceLevel: 'high',
    summary: 'The claim pairs an altered clip with false date attribution.',
    keySignals: ['Recycled 2019 footage', 'Lighting anomaly detected'],
    claims: [
      {
        claim: 'Bridge collapsed yesterday in Paris',
        verdict: 'false',
        confidence: 96,
        explanation: 'No collapse occurred; official city transit reports normal operation.',
        supportingSources: ['reuters.com'],
      },
    ],
    additionalSources: [
      { title: 'Reuters Verification', url: 'https://www.reuters.com/fact-check/example' },
      { title: 'Duplicate', url: 'https://www.reuters.com/fact-check/example' },
      { title: 'Bad Link', url: 'ftp://invalid.local' },
    ],
  });

  const report = normalizeReportFromModel({
    id: 'rep-test-1',
    modality: 'image',
    contentLabel: 'paris_bridge.jpg',
    rawModelText: raw,
    groundedSources: [
      {
        title: 'AP Fact Check',
        url: 'https://apnews.com/fact-check/paris',
        domain: 'apnews.com',
      },
    ],
    processingMs: 2450,
  });

  assert.equal(report.aiScore, 100);
  assert.equal(report.misinformationScore, 84);
  assert.equal(report.verdictSeverity, 'high_risk');
  assert.equal(report.confidenceLevel, 'High');
  assert.equal(report.claims.length, 1);
  assert.equal(report.claims[0].verdict, 'False');
  assert.equal(report.groundedSources.length, 2);
  assert.equal(report.groundedSources[0].domain, 'apnews.com');
  assert.equal(report.groundedSources[1].domain, 'reuters.com');

  const md = buildMarkdownExport(report);
  assert.ok(md.includes('Misleading Recycled Claim'));
  assert.ok(md.includes('https://apnews.com/fact-check/paris'));
});

test('filterReports filters by modality and search text', () => {
  const repA = normalizeReportFromModel({
    id: 'a',
    modality: 'text',
    contentLabel: 'Solar storm power grid rumor',
    rawModelText: JSON.stringify({ verdictHeadline: 'False Claim', aiScore: 5, misinformationScore: 90 }),
    groundedSources: [],
    processingMs: 1200,
  });
  const repB = normalizeReportFromModel({
    id: 'b',
    modality: 'image',
    contentLabel: 'studio_portrait.png',
    rawModelText: JSON.stringify({ verdictHeadline: 'Synthetic Portrait', aiScore: 94, misinformationScore: 60 }),
    groundedSources: [],
    processingMs: 1800,
  });

  assert.equal(filterReports([repA, repB], '', 'all').length, 2);
  assert.equal(filterReports([repA, repB], '', 'image').length, 1);
  assert.equal(filterReports([repA, repB], 'solar', 'all')[0].id, 'a');
  assert.equal(filterReports([repA, repB], 'solar', 'image').length, 0);
});

test('deduplicateSources filters non-http links', () => {
  const unique = deduplicateSources([
    { title: 'Valid', url: 'https://who.int/news', domain: 'who.int' },
    { title: 'Dup', url: 'https://who.int/news', domain: 'who.int' },
    { title: 'Invalid', url: 'javascript:void(0)', domain: '' },
  ]);
  assert.equal(unique.length, 1);
  assert.equal(unique[0].domain, 'who.int');
});
