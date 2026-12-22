import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  History,
  Info,
  Link2,
  Loader2,
  PlusCircle,
  Printer,
  Scale,
  ScanFace,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { InfoTooltip } from '../components/InfoTooltip';
import type { ClaimVerdict, VerificationReport } from '../types/verification';
import { exportReportToPdf } from '../utils/pdfExport';
import {
  buildMarkdownExport,
  deriveReportSections,
  describeRiskBand,
  formatReportDate,
  getCanonicalVerdictMeta,
  isSafeExternalUrl,
} from '../utils/verification';

interface ReportPageProps {
  report: VerificationReport;
  onBackToHistory: () => void;
  onStartNewAnalysis: () => void;
  onNotify?: (tone: 'success' | 'error' | 'info', text: string) => void;
}

const CLAIM_VERDICT_STYLES: Record<
  ClaimVerdict,
  { border: string; bg: string; text: string; icon: typeof ShieldAlert }
> = {
  False: { border: 'border-red-200', bg: 'bg-red-50', text: 'text-red-700', icon: ShieldAlert },
  Misleading: { border: 'border-amber-200', bg: 'bg-amber-50', text: 'text-amber-800', icon: AlertTriangle },
  Unverified: { border: 'border-slate-200', bg: 'bg-slate-100', text: 'text-slate-700', icon: Info },
  Verified: { border: 'border-emerald-200', bg: 'bg-emerald-50', text: 'text-emerald-700', icon: ShieldCheck },
};

function scoreColorClass(score: number): { text: string; bar: string } {
  if (score >= 70) return { text: 'text-red-600', bar: 'bg-red-500' };
  if (score >= 40) return { text: 'text-amber-600', bar: 'bg-amber-500' };
  return { text: 'text-emerald-600', bar: 'bg-emerald-500' };
}

function SectionHeading({
  letter,
  title,
  subtitle,
  icon: Icon,
}: {
  letter: string;
  title: string;
  subtitle?: string;
  icon: typeof Info;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-indigo-100 bg-indigo-50 text-indigo-600">
        <Icon className="h-4 w-4" />
      </span>
      <div>
        <h3 className="font-display text-sm font-bold text-slate-900 sm:text-base">
          <span className="mr-1.5 font-mono text-indigo-600">{letter}.</span>
          {title}
        </h3>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      </div>
    </div>
  );
}

export function ReportPage({
  report,
  onBackToHistory,
  onStartNewAnalysis,
  onNotify,
}: ReportPageProps) {
  const [copied, setCopied] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [showAgentLog, setShowAgentLog] = useState(false);

  const { date, time } = formatReportDate(report.createdAt);
  const sections = deriveReportSections(report);
  const verdictMeta = getCanonicalVerdictMeta(sections.canonicalVerdict);

  const aiStyle = scoreColorClass(report.aiScore);
  const misinfoStyle = scoreColorClass(report.misinformationScore);
  const evidenceStyle =
    sections.evidenceScore >= 70
      ? { text: 'text-emerald-600', bar: 'bg-emerald-500' }
      : sections.evidenceScore >= 40
        ? { text: 'text-amber-600', bar: 'bg-amber-500' }
        : { text: 'text-red-600', bar: 'bg-red-500' };

  const handleShare = async () => {
    const shareSummary = `CipherPol Report ${report.id} (${report.contentLabel}): ${sections.canonicalVerdict} — Evidence Support ${sections.evidenceScore}%, AI Signal ${report.aiScore}%, Misinfo Risk ${report.misinformationScore}%.`;
    try {
      await navigator.clipboard.writeText(shareSummary);
      setCopied(true);
      onNotify?.('success', 'Report summary copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      onNotify?.('info', 'Clipboard access was blocked; use PDF export instead.');
    }
  };

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      await exportReportToPdf(report);
      onNotify?.('success', `PDF downloaded: cipherpol-report-${report.id}.pdf`);
    } catch {
      onNotify?.('error', 'PDF export failed. Try again or use Print.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDownloadMarkdown = () => {
    const md = buildMarkdownExport(report);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cipherpol-report-${report.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('success', 'Markdown report exported.');
  };

  const factCheckQuery = encodeURIComponent(
    (report.submittedText || report.contentLabel).slice(0, 120)
  );

  return (
    <div className="bg-radar-grid min-h-screen py-10 sm:py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Top Breadcrumb + Actions */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <button
              type="button"
              onClick={onBackToHistory}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-indigo-600"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Verification Archive
            </button>
            <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Verification Report
              </h1>
              {report.isSimulatedScenario && (
                <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                  Educational Scenario
                </span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-700">ID: {report.id}</span>
              <span aria-hidden="true">·</span>
              <span>{date}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{time}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize font-medium text-slate-700">{report.modality}</span>
            </div>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={exportingPdf}
              className="gradient-brand-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-2xs disabled:opacity-60 whitespace-nowrap"
            >
              {exportingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {exportingPdf ? 'Generating PDF…' : 'Download PDF'}
            </button>
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5 text-slate-500" />
              Markdown
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5 text-slate-500" />
                  Share
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5 text-slate-500" />
              Print
            </button>
          </div>
        </div>

        {/* Two-column layout: Sticky Section A + Detailed Sections B–J */}
        <div className="mt-7 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* A. Submitted Content */}
          <aside className="lg:sticky lg:top-24 lg:col-span-4">
            <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
              <p className="text-[11px] font-bold tracking-wider text-slate-600 uppercase">
                <span className="font-mono text-indigo-600">A.</span> Submitted Content
              </p>

              {report.mediaUrl ? (
                <div className="relative mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
                  {report.modality === 'video' ? (
                    <video
                      src={report.mediaUrl}
                      controls
                      className="max-h-[420px] w-full object-contain"
                    />
                  ) : (
                    <div className="relative">
                      <img
                        src={report.mediaUrl}
                        alt={report.contentLabel}
                        referrerPolicy="no-referrer"
                        className="w-full object-cover"
                      />
                      {report.regions.map((region, idx) =>
                        region.box ? (
                          <div
                            key={region.id}
                            style={{
                              left: `${region.box.x}%`,
                              top: `${region.box.y}%`,
                              width: `${region.box.width}%`,
                              height: `${region.box.height}%`,
                            }}
                            className={`pointer-events-none absolute rounded border-2 ${
                              region.suspicionScore >= 60
                                ? 'border-amber-400 bg-amber-400/10'
                                : 'border-emerald-400 bg-emerald-400/10'
                            }`}
                          >
                            <span
                              className={`absolute -left-2.5 -top-2.5 flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-bold text-white shadow-xs ${
                                region.suspicionScore >= 60 ? 'bg-amber-500' : 'bg-emerald-500'
                              }`}
                            >
                              {idx + 1}
                            </span>
                          </div>
                        ) : null
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700">
                    {report.modality === 'url' ? (
                      <>
                        <Link2 className="h-4 w-4" />
                        <span>Submitted Web Link</span>
                      </>
                    ) : (
                      <>
                        <FileText className="h-4 w-4" />
                        <span>Submitted Claim Text</span>
                      </>
                    )}
                  </div>
                  {report.submittedUrl && isSafeExternalUrl(report.submittedUrl) && (
                    <a
                      href={report.submittedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 block break-all font-mono text-xs text-indigo-600 hover:underline"
                    >
                      {report.submittedUrl}
                    </a>
                  )}
                  {report.submittedText && (
                    <p className="mt-2 text-sm leading-relaxed text-slate-700">
                      &ldquo;{report.submittedText}&rdquo;
                    </p>
                  )}
                </div>
              )}

              {report.mediaUrl && report.submittedText && (
                <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-3">
                  <p className="text-[11px] font-semibold text-slate-500">Submitted Caption</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">
                    &ldquo;{report.submittedText}&rdquo;
                  </p>
                </div>
              )}

              <dl className="mt-4 divide-y divide-slate-100 text-xs">
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-slate-500">Verification ID</dt>
                  <dd className="font-mono font-semibold text-slate-900">{report.id}</dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-slate-500">Content type</dt>
                  <dd className="font-semibold capitalize text-slate-900">{report.modality}</dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-slate-500">Submission date</dt>
                  <dd className="font-medium text-slate-800">{date}</dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-slate-500">Time</dt>
                  <dd className="font-mono font-medium text-slate-800 tabular-nums">{time}</dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-slate-500">Sources grounded</dt>
                  <dd className="font-mono font-semibold text-indigo-700 tabular-nums">
                    {report.groundedSources.length}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-slate-500">Processing time</dt>
                  <dd className="font-mono font-medium text-slate-800 tabular-nums">
                    {(report.stats.processingMs / 1000).toFixed(1)}s
                  </dd>
                </div>
              </dl>
            </section>
          </aside>

          {/* Sections B through J */}
          <div className="space-y-5 lg:col-span-8">
            {/* B. Overall Result */}
            <section className={`rounded-2xl border p-5 sm:p-6 ${verdictMeta.panelClass}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-bold tracking-wider text-slate-600 uppercase">
                  <span className="font-mono text-indigo-600">B.</span> Overall Result
                </p>
                <span
                  className={`inline-flex items-center rounded-lg border px-3 py-1 text-xs font-extrabold tracking-wide ${verdictMeta.badgeClass}`}
                >
                  {verdictMeta.label}
                </span>
              </div>

              <h2 className={`mt-2.5 font-display text-xl font-extrabold sm:text-2xl ${verdictMeta.textClass}`}>
                {report.verdictHeadline}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{report.summary}</p>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-white/80 bg-white p-3.5 shadow-2xs">
                  <p className="flex items-center text-[11px] font-semibold text-slate-500">
                    Evidence Support
                    <InfoTooltip
                      label="Evidence-Support Score"
                      explanation="Measures how strongly available visual, metadata, and external evidence aligns with the submitted claim (0–100%)."
                    />
                  </p>
                  <p className={`mt-1.5 font-display text-2xl font-extrabold tabular-nums ${evidenceStyle.text}`}>
                    {sections.evidenceScore}%
                  </p>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${evidenceStyle.bar}`}
                      style={{ width: `${Math.max(4, sections.evidenceScore)}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-white/80 bg-white p-3.5 shadow-2xs">
                  <p className="text-[11px] font-semibold text-slate-500">AI / Manipulation</p>
                  <p className={`mt-1.5 font-display text-2xl font-extrabold tabular-nums ${aiStyle.text}`}>
                    {report.aiScore}%
                  </p>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${aiStyle.bar}`}
                      style={{ width: `${Math.max(4, report.aiScore)}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-white/80 bg-white p-3.5 shadow-2xs">
                  <p className="text-[11px] font-semibold text-slate-500">Misinfo Risk</p>
                  <p className={`mt-1.5 font-display text-2xl font-extrabold tabular-nums ${misinfoStyle.text}`}>
                    {report.misinformationScore}%
                  </p>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${misinfoStyle.bar}`}
                      style={{ width: `${Math.max(4, report.misinformationScore)}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-white/80 bg-white p-3.5 shadow-2xs">
                  <p className="text-[11px] font-semibold text-slate-500">Confidence</p>
                  <p className="mt-1.5 font-display text-2xl font-extrabold text-slate-900">
                    {report.confidenceLevel}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
                    {report.confidenceNote}
                  </p>
                </div>
              </div>
            </section>

            {/* C. Image Analysis */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
              <SectionHeading
                letter="C"
                title="Image & Metadata Analysis"
                subtitle="Dimensions, format, cryptographic hash, EXIF/C2PA markers, and manipulation indicators"
                icon={ScanFace}
              />

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
                  <p className="text-[11px] text-slate-500">Dimensions</p>
                  <p className="mt-0.5 font-mono font-semibold text-slate-900">
                    {sections.imageAnalysis.dimensions}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
                  <p className="text-[11px] text-slate-500">Format</p>
                  <p className="mt-0.5 font-mono font-semibold text-slate-900">
                    {sections.imageAnalysis.format}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
                  <p className="flex items-center text-[11px] text-slate-500">
                    EXIF
                    <InfoTooltip
                      label="EXIF Metadata"
                      explanation="Exchangeable Image File Format tags embedded by cameras/phones (timestamp, model, GPS). Social platforms often strip EXIF during upload."
                    />
                  </p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {sections.imageAnalysis.exifInfo.hasExif ? 'Present' : 'Not found'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
                  <p className="flex items-center text-[11px] text-slate-500">
                    C2PA
                    <InfoTooltip
                      label="C2PA Content Credentials"
                      explanation="Cryptographic provenance standard that signs where and how a piece of media was captured or edited."
                    />
                  </p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {sections.imageAnalysis.exifInfo.hasC2pa ? 'Marker found' : 'Not detected'}
                  </p>
                </div>
              </div>

              {sections.imageAnalysis.sha256 && (
                <p className="mt-3 break-all rounded-lg bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-600">
                  <span className="font-semibold text-slate-800">SHA-256</span>
                  <InfoTooltip
                    label="SHA-256 Digest"
                    explanation="Unique cryptographic fingerprint of the exact uploaded bytes, used to identify identical file copies."
                  />
                  : {sections.imageAnalysis.sha256}
                </p>
              )}

              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                <strong className="text-slate-800">Metadata findings:</strong>{' '}
                {sections.imageAnalysis.metadataFindings}
              </p>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                  <p className="text-xs font-bold text-slate-900">Possible Manipulation Indicators</p>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                    {sections.imageAnalysis.manipulationIndicators.length > 0 ? (
                      sections.imageAnalysis.manipulationIndicators.map((item) => (
                        <li key={item}>• {item}</li>
                      ))
                    ) : (
                      <li className="text-slate-500">No localized manipulation cues noted.</li>
                    )}
                  </ul>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                  <p className="text-xs font-bold text-slate-900">Possible Synthetic-Image Indicators</p>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                    {sections.imageAnalysis.syntheticIndicators.length > 0 ? (
                      sections.imageAnalysis.syntheticIndicators.map((item) => (
                        <li key={item}>• {item}</li>
                      ))
                    ) : (
                      <li className="text-slate-500">
                        {report.modality === 'image' || report.modality === 'video'
                          ? describeRiskBand(report.aiScore, 'ai')
                          : 'Not applicable — no image or video was uploaded.'}
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            </section>

            {/* D. Visual Intelligence */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
              <SectionHeading
                letter="D"
                title="Visual Intelligence"
                subtitle="Detected objects, scene description, OCR text, landmarks, signboards, and geo clues"
                icon={Eye}
              />
              <p className="mt-3 text-xs leading-relaxed text-slate-700">
                {sections.visualIntelligence.sceneSummary}
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                  <p className="font-bold text-slate-800">Detected Objects</p>
                  <p className="mt-1 text-slate-600">
                    {sections.visualIntelligence.detectedObjects.length > 0
                      ? sections.visualIntelligence.detectedObjects.join(', ')
                      : 'None recorded'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                  <p className="font-bold text-slate-800">OCR Visible Text</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-600">
                    {sections.visualIntelligence.ocrText || 'No readable text extracted'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                  <p className="font-bold text-slate-800">Landmarks &amp; Signboards</p>
                  <p className="mt-1 text-slate-600">
                    {sections.visualIntelligence.landmarksAndSignboards.length > 0
                      ? sections.visualIntelligence.landmarksAndSignboards.join(', ')
                      : 'None detected'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                  <p className="font-bold text-slate-800">Geographical Clues</p>
                  <p className="mt-1 text-slate-600">
                    {sections.visualIntelligence.geographicalClues.length > 0
                      ? sections.visualIntelligence.geographicalClues.join(', ')
                      : 'None identified'}
                  </p>
                </div>
              </div>
            </section>

            {/* E. Caption and Claim Analysis */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
              <SectionHeading
                letter="E"
                title="Caption & Claim Analysis"
                subtitle="Decomposed factual assertions, dates, locations, entities, and numerical figures"
                icon={FileText}
              />

              {report.claims.length > 0 ? (
                <div className="mt-4 space-y-3">
                  {report.claims.map((item) => {
                    const style = CLAIM_VERDICT_STYLES[item.verdict];
                    const VerdictIcon = style.icon;
                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="flex-1 text-sm font-semibold text-slate-900">
                            &ldquo;{item.claim}&rdquo;
                          </p>
                          <span
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${style.border} ${style.bg} ${style.text}`}
                          >
                            <VerdictIcon className="h-3.5 w-3.5" />
                            {item.verdict} · {item.confidence}%
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-600">
                          {item.explanation}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-600">
                  No explicit factual claim attached to this submission.
                </p>
              )}

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                {[
                  ['Dates', sections.claimAnalysis.dates],
                  ['Locations', sections.claimAnalysis.locations],
                  ['People & Orgs', sections.claimAnalysis.peopleAndOrganizations],
                  ['Numbers', sections.claimAnalysis.numericalClaims],
                ].map(([label, list]) => (
                  <div
                    key={label as string}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3"
                  >
                    <p className="font-bold text-slate-800">{label as string}</p>
                    <p className="mt-1 text-[11px] text-slate-600">
                      {(list as string[]).length > 0 ? (list as string[]).join(', ') : 'None found'}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* F. External Evidence */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
              <SectionHeading
                letter="F"
                title="External Evidence & Sources"
                subtitle="Supporting and contradicting web reporting with reliability cues and clickable links"
                icon={Globe}
              />
              <p className="mt-3 text-xs text-slate-600">{sections.externalEvidence.summary}</p>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <p className="text-xs font-bold text-emerald-800">
                    Supporting Sources ({sections.externalEvidence.supportingSources.length})
                  </p>
                  <div className="mt-2 space-y-2">
                    {sections.externalEvidence.supportingSources.length > 0 ? (
                      sections.externalEvidence.supportingSources.map((src) => {
                        if (!isSafeExternalUrl(src.url)) return null;
                        const isNeutral = src.stance === 'neutral';
                        return (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`group block rounded-xl border p-3 ${
                              isNeutral
                                ? 'border-slate-200 bg-slate-50/70 hover:border-indigo-300'
                                : 'border-emerald-200/80 bg-emerald-50/40 hover:border-emerald-300'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p
                                className={`text-xs font-semibold text-slate-900 ${
                                  isNeutral ? 'group-hover:text-indigo-700' : 'group-hover:text-emerald-800'
                                }`}
                              >
                                {src.title}
                              </p>
                              <ExternalLink
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  isNeutral ? 'text-slate-500' : 'text-emerald-600'
                                }`}
                              />
                            </div>
                            <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                              {isNeutral ? 'Submitted Page Reference · ' : ''}
                              {src.domain}
                              {src.reliability && src.reliability !== 'Unknown'
                                ? ` · Reliability: ${src.reliability}`
                                : ''}
                              {src.publishedDate ? ` · ${src.publishedDate}` : ''}
                            </p>
                            {src.snippet && (
                              <p className="mt-1 text-[11px] text-slate-600">{src.snippet}</p>
                            )}
                          </a>
                        );
                      })
                    ) : (
                      <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                        No supporting sources retrieved.
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-bold text-red-800">
                    Contradicting Sources ({sections.externalEvidence.contradictingSources.length})
                  </p>
                  <div className="mt-2 space-y-2">
                    {sections.externalEvidence.contradictingSources.length > 0 ? (
                      sections.externalEvidence.contradictingSources.map((src) =>
                        isSafeExternalUrl(src.url) ? (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group block rounded-xl border border-red-200/80 bg-red-50/40 p-3 hover:border-red-300"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-900 group-hover:text-red-800">
                                {src.title}
                              </p>
                              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-red-600" />
                            </div>
                            <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                              {src.domain}
                              {src.reliability ? ` · Reliability: ${src.reliability}` : ''}
                              {src.publishedDate ? ` · ${src.publishedDate}` : ''}
                            </p>
                            {src.snippet && (
                              <p className="mt-1 text-[11px] text-slate-600">{src.snippet}</p>
                            )}
                          </a>
                        ) : null
                      )
                    ) : (
                      <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                        No contradicting sources retrieved.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* G. Historical Image Investigation & H. Geolocation Investigation */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
                <SectionHeading
                  letter="G"
                  title="Historical Image Investigation"
                  subtitle={`Status: ${sections.historicalInvestigation.status}`}
                  icon={History}
                />
                <p className="mt-3 text-xs leading-relaxed text-slate-700">
                  {sections.historicalInvestigation.reuseAssessment}
                </p>
                {sections.historicalInvestigation.earlierAppearances.length > 0 && (
                  <ul className="mt-3 space-y-2 text-xs">
                    {sections.historicalInvestigation.earlierAppearances.map((item) => (
                      <li
                        key={`${item.title}-${item.publishedDate}`}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-2.5"
                      >
                        <p className="font-semibold text-slate-900">{item.title}</p>
                        <p className="text-[11px] text-slate-500">
                          {item.publishedDate ?? 'Unknown date'}
                          {item.domain ? ` · ${item.domain}` : ''}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-600">{item.similarityNote}</p>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 text-[11px] text-slate-500">
                  {sections.historicalInvestigation.notes}
                </p>
              </section>

              <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
                <SectionHeading
                  letter="H"
                  title="Geolocation Investigation"
                  subtitle={`Status: ${sections.geolocationInvestigation.status}`}
                  icon={Compass}
                />
                <dl className="mt-3 space-y-2 text-xs">
                  <div>
                    <dt className="font-bold text-slate-800">GPS Findings</dt>
                    <dd className="text-slate-600">{sections.geolocationInvestigation.gpsFindings}</dd>
                  </div>
                  {sections.geolocationInvestigation.claimedLocation && (
                    <div>
                      <dt className="font-bold text-slate-800">Claimed Location</dt>
                      <dd className="text-slate-600">
                        {sections.geolocationInvestigation.claimedLocation}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="font-bold text-slate-800">Assessment</dt>
                    <dd className="text-slate-600">{sections.geolocationInvestigation.assessment}</dd>
                  </div>
                  {sections.geolocationInvestigation.inconsistencies.length > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-900">
                      <dt className="font-bold">Identified Inconsistencies</dt>
                      <ul className="mt-1 space-y-1 text-[11px]">
                        {sections.geolocationInvestigation.inconsistencies.map((inc) => (
                          <li key={inc}>• {inc}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </dl>
              </section>
            </div>

            {/* I. Cross-Verification */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
              <SectionHeading
                letter="I"
                title="Cross-Verification Synthesis"
                subtitle="Agreements, contradictions, missing context, and unresolved claims across agents"
                icon={Activity}
              />
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5">
                  <p className="font-bold text-emerald-900">Agreements</p>
                  <ul className="mt-1.5 space-y-1 text-emerald-900/90">
                    {sections.crossVerification.agreements.length > 0
                      ? sections.crossVerification.agreements.map((a) => <li key={a}>• {a}</li>)
                      : <li>• None explicitly recorded.</li>}
                  </ul>
                </div>
                <div className="rounded-xl border border-red-200/80 bg-red-50/40 p-3.5">
                  <p className="font-bold text-red-900">Contradictions</p>
                  <ul className="mt-1.5 space-y-1 text-red-900/90">
                    {sections.crossVerification.contradictions.length > 0
                      ? sections.crossVerification.contradictions.map((c) => <li key={c}>• {c}</li>)
                      : <li>• No direct contradictions identified.</li>}
                  </ul>
                </div>
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5">
                  <p className="font-bold text-amber-950">Missing Information</p>
                  <ul className="mt-1.5 space-y-1 text-amber-900">
                    {sections.crossVerification.missingInformation.length > 0
                      ? sections.crossVerification.missingInformation.map((m) => <li key={m}>• {m}</li>)
                      : <li>• No critical missing metadata flagged.</li>}
                  </ul>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <p className="font-bold text-slate-900">Unresolved Claims</p>
                  <ul className="mt-1.5 space-y-1 text-slate-700">
                    {sections.crossVerification.unresolvedClaims.length > 0
                      ? sections.crossVerification.unresolvedClaims.map((u) => <li key={u}>• {u}</li>)
                      : <li>• None remaining.</li>}
                  </ul>
                </div>
              </div>
            </section>

            {/* J. Final Explanation */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
              <SectionHeading
                letter="J"
                title="Final Explanation & Limitations"
                subtitle="Why this verdict was selected, decisive evidence, and analytical uncertainty"
                icon={Scale}
              />
              <p className="mt-3 text-sm leading-relaxed text-slate-700">
                {sections.finalExplanation.verdictRationale}
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <p className="font-bold text-slate-900">Key Supporting Evidence</p>
                  <ul className="mt-1.5 space-y-1 text-slate-600">
                    {sections.finalExplanation.keySupportingEvidence.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <p className="font-bold text-slate-900">Key Contradicting Evidence</p>
                  <ul className="mt-1.5 space-y-1 text-slate-600">
                    {sections.finalExplanation.keyContradictingEvidence.length > 0
                      ? sections.finalExplanation.keyContradictingEvidence.map((item) => (
                          <li key={item}>• {item}</li>
                        ))
                      : <li>• None recorded.</li>}
                  </ul>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/75 p-4 text-xs text-amber-950">
                <p className="font-bold">Limitations &amp; Uncertainty</p>
                <ul className="mt-1.5 space-y-1 text-amber-900">
                  {sections.finalExplanation.limitationsAndUncertainty.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
            </section>

            {/* Collapsible 10-Agent Execution Log (if captured from SSE run) */}
            {report.agentRunSummary && report.agentRunSummary.length > 0 && (
              <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs no-print">
                <button
                  type="button"
                  onClick={() => setShowAgentLog((p) => !p)}
                  className="flex w-full items-center justify-between gap-2 text-left"
                >
                  <div className="flex items-center gap-2">
                    {report.agentRunSummary.some((a) => a.status === 'failed') ? (
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    )}
                    <span className="font-display text-sm font-bold text-slate-900">
                      10-Agent Execution Trace ({report.agentRunSummary.length} agents)
                    </span>
                  </div>
                  {showAgentLog ? (
                    <ChevronUp className="h-4 w-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-500" />
                  )}
                </button>
                {showAgentLog && (
                  <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs">
                    {report.agentRunSummary.map((agent) => {
                      const statusColor =
                        agent.status === 'completed'
                          ? 'text-emerald-700'
                          : agent.status === 'failed'
                            ? 'text-red-700'
                            : 'text-slate-500';
                      return (
                        <div
                          key={agent.agentId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-semibold text-slate-900">
                              {agent.agentId}. {agent.name}
                            </span>
                            <p className="text-[11px] text-slate-600">{agent.message}</p>
                          </div>
                          <span className={`font-mono text-[10px] uppercase font-bold ${statusColor}`}>
                            {agent.status}
                            {typeof agent.durationMs === 'number'
                              ? ` · ${(agent.durationMs / 1000).toFixed(1)}s`
                              : ''}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* External Cross-Verification Links */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs no-print">
              <div className="flex items-start gap-3">
                <Search className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Independent Follow-Up Checks
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Cross-check claims in independent fact-check archives or run a reverse media
                    search to find earlier publications online.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-semibold">
                    <a
                      href={`https://toolbox.google.com/factcheck/explorer/search/${factCheckQuery}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                    >
                      Google Fact Check Explorer →
                    </a>
                    <a
                      href="https://images.google.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-slate-700 hover:text-indigo-600 hover:underline"
                    >
                      Reverse Image Search →
                    </a>
                  </div>
                </div>
              </div>
            </div>

            <div className="no-print pt-2">
              <button
                type="button"
                onClick={onStartNewAnalysis}
                className="gradient-brand-btn inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white transition-all active:scale-[0.98]"
              >
                <PlusCircle className="h-4 w-4" />
                Start New Analysis
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
