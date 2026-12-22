import { jsPDF } from 'jspdf';
import type { VerificationReport } from '../types/verification';
import {
  deriveReportSections,
  formatReportDate,
  isSafeExternalUrl,
} from './verification';

async function tryLoadImageDataUrl(url?: string): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('data:image/jpeg') || url.startsWith('data:image/png')) {
    return url;
  }
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith('image/')) return null;
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed reading image blob'));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function exportReportToPdf(report: VerificationReport): Promise<void> {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  let y = 44;

  const { date, time } = formatReportDate(report.createdAt);
  const sections = deriveReportSections(report);

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 48;
    }
  };

  const addSectionTitle = (label: string) => {
    ensureSpace(28);
    y += 8;
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, pageWidth - margin, y);
    y += 16;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    doc.text(label, margin, y);
    y += 14;
  };

  const addWrapped = (text: string, fontSize = 9.5, color: [number, number, number] = [51, 65, 85], indent = 0) => {
    if (!text.trim()) return;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(text, contentWidth - indent);
    for (const line of lines) {
      ensureSpace(14);
      doc.text(line, margin + indent, y);
      y += fontSize + 4;
    }
  };

  const addKeyValue = (key: string, value: string) => {
    ensureSpace(15);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`${key}:`, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    const wrapped = doc.splitTextToSize(value || 'Not available', contentWidth - 115);
    doc.text(wrapped, margin + 115, y);
    y += Math.max(13, wrapped.length * 12);
  };

  const addBullets = (items: string[], fallback: string) => {
    if (!items || items.length === 0) {
      addWrapped(`• ${fallback}`, 9, [100, 116, 139], 4);
      return;
    }
    for (const item of items) {
      addWrapped(`• ${item}`, 9, [51, 65, 85], 4);
    }
  };

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 82, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('CipherPol Verification Report', margin, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(148, 163, 184);
  doc.text('AI-Powered Multimodal Misinformation Detection & Fact Verification System', margin, 54);
  doc.setTextColor(56, 189, 248);
  doc.text(`ID: ${report.id}   |   ${date} at ${time}`, margin, 69);

  y = 104;

  // A. Submitted Content
  addSectionTitle('A. Submitted Content');
  addKeyValue('Verification ID', report.id);
  addKeyValue('Content Label', report.contentLabel);
  addKeyValue('Modality', report.modality.toUpperCase());
  addKeyValue('Submission Date', `${date} · ${time}`);
  if (report.submittedUrl) addKeyValue('Submitted URL', report.submittedUrl);
  if (report.submittedText) addKeyValue('Caption / Claim', report.submittedText);
  if (report.isSimulatedScenario) {
    addKeyValue('Scenario Label', `Educational / Simulated (${report.scenarioCategory ?? 'Demo'})`);
  }

  // Embed image if available
  const imgDataUrl = await tryLoadImageDataUrl(report.mediaUrl);
  if (imgDataUrl && report.modality === 'image') {
    ensureSpace(150);
    try {
      const fmt = imgDataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      doc.addImage(imgDataUrl, fmt, margin, y + 4, 190, 120, undefined, 'FAST');
      y += 134;
    } catch {
      // Skip image embedding if jsPDF rejects an exotic image format
    }
  }

  // B. Overall Result
  addSectionTitle('B. Overall Result');
  const verdictColor: [number, number, number] =
    sections.canonicalVerdict === 'TRUE'
      ? [5, 150, 105]
      : sections.canonicalVerdict === 'MISLEADING'
        ? [180, 83, 9]
        : sections.canonicalVerdict === 'FALSE'
          ? [185, 28, 28]
          : [71, 85, 105];

  ensureSpace(46);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, 42, 6, 6, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(verdictColor[0], verdictColor[1], verdictColor[2]);
  doc.text(`VERDICT: ${sections.canonicalVerdict.replace(/_/g, ' ')}`, margin + 12, y + 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Evidence-Support Score: ${sections.evidenceScore}%   |   AI / Manipulation: ${report.aiScore}%   |   Misinfo Risk: ${report.misinformationScore}%   |   Confidence: ${report.confidenceLevel}`,
    margin + 12,
    y + 34
  );
  y += 54;
  addWrapped(report.summary);

  // C. Image Analysis
  addSectionTitle('C. Image & Metadata Analysis');
  addKeyValue('Dimensions', sections.imageAnalysis.dimensions);
  addKeyValue('Format / Size', `${sections.imageAnalysis.format} · ${sections.imageAnalysis.fileSize}`);
  if (sections.imageAnalysis.sha256) addKeyValue('SHA-256 Digest', sections.imageAnalysis.sha256);
  addKeyValue('EXIF / C2PA', sections.imageAnalysis.exifInfo.summary);
  addKeyValue('Metadata Findings', sections.imageAnalysis.metadataFindings);
  y += 4;
  addWrapped('Manipulation Indicators:', 9, [30, 41, 59]);
  addBullets(sections.imageAnalysis.manipulationIndicators, 'No localized manipulation indicators noted.');
  addWrapped('Synthetic-Image Indicators:', 9, [30, 41, 59]);
  addBullets(sections.imageAnalysis.syntheticIndicators, 'No strong synthetic traces reported.');

  // D. Visual Intelligence
  addSectionTitle('D. Visual Intelligence');
  addKeyValue('Scene Summary', sections.visualIntelligence.sceneSummary);
  addKeyValue('Detected Objects', sections.visualIntelligence.detectedObjects.join(', ') || 'None recorded');
  addKeyValue('OCR Text', sections.visualIntelligence.ocrText || 'No readable text detected');
  addKeyValue('Landmarks / Signs', sections.visualIntelligence.landmarksAndSignboards.join(', ') || 'None detected');
  addKeyValue('Geographical Clues', sections.visualIntelligence.geographicalClues.join(', ') || 'None detected');

  // E. Caption & Claim Analysis
  addSectionTitle('E. Caption & Claim Analysis');
  addBullets(sections.claimAnalysis.extractedClaims, 'No explicit factual claims extracted.');
  if (sections.claimAnalysis.dates.length) addKeyValue('Dates', sections.claimAnalysis.dates.join(', '));
  if (sections.claimAnalysis.locations.length) addKeyValue('Locations', sections.claimAnalysis.locations.join(', '));
  if (sections.claimAnalysis.peopleAndOrganizations.length) {
    addKeyValue('People / Orgs', sections.claimAnalysis.peopleAndOrganizations.join(', '));
  }
  if (sections.claimAnalysis.numericalClaims.length) {
    addKeyValue('Numerical Claims', sections.claimAnalysis.numericalClaims.join(', '));
  }

  // F. External Evidence (clickable URLs)
  addSectionTitle('F. External Evidence & Sources');
  addWrapped(sections.externalEvidence.summary);
  y += 4;
  const printSources = (heading: string, list: typeof report.groundedSources) => {
    addWrapped(heading, 9, [30, 41, 59]);
    if (list.length === 0) {
      addWrapped('• None retrieved.', 9, [100, 116, 139], 4);
      return;
    }
    for (const s of list) {
      ensureSpace(24);
      const label = `• ${s.title} (${s.domain}${s.reliability ? ` · Reliability: ${s.reliability}` : ''}${s.publishedDate ? ` · ${s.publishedDate}` : ''})`;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(37, 99, 235);
      if (isSafeExternalUrl(s.url)) {
        const lines = doc.splitTextToSize(label, contentWidth - 8);
        doc.textWithLink(lines[0], margin + 4, y, { url: s.url });
        y += 12;
        if (lines.length > 1) {
          addWrapped(lines.slice(1).join(' '), 8.5, [71, 85, 105], 12);
        }
      } else {
        addWrapped(label, 8.8, [51, 65, 85], 4);
      }
      if (s.snippet) {
        addWrapped(s.snippet, 8.2, [100, 116, 139], 12);
      }
    }
  };
  printSources('Supporting Sources:', sections.externalEvidence.supportingSources);
  y += 4;
  printSources('Contradicting Sources:', sections.externalEvidence.contradictingSources);

  // G. Historical Image Investigation
  addSectionTitle('G. Historical Image Investigation');
  addKeyValue('Reuse Assessment', sections.historicalInvestigation.reuseAssessment);
  if (sections.historicalInvestigation.earlierAppearances.length > 0) {
    for (const item of sections.historicalInvestigation.earlierAppearances) {
      addWrapped(`• ${item.title} (${item.publishedDate ?? 'Unknown date'}) — ${item.similarityNote}`, 9, [51, 65, 85], 4);
    }
  } else {
    addWrapped(sections.historicalInvestigation.notes, 9, [100, 116, 139]);
  }

  // H. Geolocation Investigation
  addSectionTitle('H. Geolocation Investigation');
  addKeyValue('GPS Findings', sections.geolocationInvestigation.gpsFindings);
  if (sections.geolocationInvestigation.claimedLocation) {
    addKeyValue('Claimed Location', sections.geolocationInvestigation.claimedLocation);
  }
  addKeyValue('Identified Clues', sections.geolocationInvestigation.identifiedClues.join(', ') || 'None identified');
  addKeyValue('Assessment', sections.geolocationInvestigation.assessment);
  if (sections.geolocationInvestigation.inconsistencies.length > 0) {
    addWrapped('Identified Inconsistencies:', 9, [185, 28, 28]);
    addBullets(sections.geolocationInvestigation.inconsistencies, '');
  }

  // I. Cross-Verification
  addSectionTitle('I. Cross-Verification Summary');
  addWrapped('Agreements:', 9, [5, 150, 105]);
  addBullets(sections.crossVerification.agreements, 'No multi-source agreements recorded.');
  addWrapped('Contradictions:', 9, [185, 28, 28]);
  addBullets(sections.crossVerification.contradictions, 'No direct contradictions recorded.');
  addWrapped('Missing Information:', 9, [180, 83, 9]);
  addBullets(sections.crossVerification.missingInformation, 'No critical missing metadata flagged.');
  addWrapped('Unresolved Claims:', 9, [71, 85, 105]);
  addBullets(sections.crossVerification.unresolvedClaims, 'None.');

  // J. Final Explanation & Limitations
  addSectionTitle('J. Final Explanation & Limitations');
  addWrapped(sections.finalExplanation.verdictRationale);
  y += 4;
  addWrapped('Key Supporting Evidence:', 9, [30, 41, 59]);
  addBullets(sections.finalExplanation.keySupportingEvidence, 'None recorded.');
  addWrapped('Key Contradicting Evidence:', 9, [30, 41, 59]);
  addBullets(sections.finalExplanation.keyContradictingEvidence, 'None recorded.');
  addWrapped('Limitations & Uncertainty:', 9, [30, 41, 59]);
  addBullets(sections.finalExplanation.limitationsAndUncertainty, 'Results reflect analytical signals only.');

  // Footer disclaimer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `CipherPol Report ${report.id} — Analytical signals for informational purposes only, not definitive legal proof.`,
      margin,
      pageHeight - 24
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin - 52, pageHeight - 24);
  }

  doc.save(`cipherpol-report-${report.id}.pdf`);
}
