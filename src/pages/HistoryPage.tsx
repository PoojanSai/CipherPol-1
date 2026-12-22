import { useState } from 'react';
import {
  ArrowRight,
  Download,
  FileText,
  Image as ImageIcon,
  Link2,
  Lock,
  PlusCircle,
  Search,
  Trash2,
  Video,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { CanonicalVerdict, ModalityType, UserAccount, VerificationReport } from '../types/verification';
import { exportReportToPdf } from '../utils/pdfExport';
import {
  filterArchiveReports,
  formatReportDate,
  getCanonicalVerdict,
  getCanonicalVerdictMeta,
  getEvidenceSupportScore,
} from '../utils/verification';

interface HistoryPageProps {
  reports: VerificationReport[];
  user: UserAccount | null;
  onOpenReport: (reportId: string) => void;
  onDeleteReport: (reportId: string) => void;
  onStartNewAnalysis: () => void;
  onGoToLogin: () => void;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

const MODALITY_OPTIONS: Array<{ id: 'all' | ModalityType; label: string }> = [
  { id: 'all', label: 'All Types' },
  { id: 'image', label: 'Image' },
  { id: 'video', label: 'Video' },
  { id: 'text', label: 'Text' },
  { id: 'url', label: 'URL' },
];

export function HistoryPage({
  reports,
  user,
  onOpenReport,
  onDeleteReport,
  onStartNewAnalysis,
  onGoToLogin,
  onNotify,
}: HistoryPageProps) {
  const [query, setQuery] = useState('');
  const [modality, setModality] = useState<'all' | ModalityType>('all');
  const [verdictFilter, setVerdictFilter] = useState<'all' | CanonicalVerdict>('all');
  const [dateRange, setDateRange] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [pendingDelete, setPendingDelete] = useState<VerificationReport | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const filtered = filterArchiveReports(reports, {
    query,
    modality,
    verdict: verdictFilter,
    dateRange,
    sortOrder,
  });

  const handleDownloadPdf = async (report: VerificationReport) => {
    setDownloadingId(report.id);
    try {
      await exportReportToPdf(report);
      onNotify('success', `Downloaded PDF report for ${report.id}.`);
    } catch {
      onNotify('error', 'Could not generate PDF report. Please try again.');
    } finally {
      setDownloadingId(null);
    }
  };

  const hasActiveFilters =
    query.trim() !== '' ||
    modality !== 'all' ||
    verdictFilter !== 'all' ||
    dateRange !== 'all';

  return (
    <div className="bg-radar-grid min-h-[calc(100vh-4rem)] py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
              Verification Archive
            </p>
            <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900">
              Saved Analyses
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Search, filter, download PDF reports, and review past multimodal verifications.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartNewAnalysis}
            className="gradient-brand-btn inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-all whitespace-nowrap shrink-0"
          >
            <PlusCircle className="h-4 w-4" />
            New Analysis
          </button>
        </div>

        {/* Privacy Notice Banner */}
        <div className="mt-6 flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-xs text-slate-600 shadow-2xs sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5 sm:items-center">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 sm:mt-0" />
            {user ? (
              <span>
                Private archive for <strong className="text-slate-900">{user.email}</strong>. Reports
                are isolated by Firebase security rules so only your account can access or delete
                them.
              </span>
            ) : (
              <span>
                Viewing local browser guest history &amp; sample reports. Sign in to sync a private
                cloud archive isolated to your account.
              </span>
            )}
          </div>
          {!user && (
            <button
              type="button"
              onClick={onGoToLogin}
              className="font-semibold text-indigo-600 hover:underline whitespace-nowrap shrink-0"
            >
              Sign in to sync →
            </button>
          )}
        </div>

        {/* Search & Filter Toolbar */}
        <div className="mt-5 space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                aria-label="Search verification archive"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search ID, caption, URL, filename, or verdict..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <label htmlFor="verdict-filter" className="sr-only">
                Filter by verdict
              </label>
              <select
                id="verdict-filter"
                value={verdictFilter}
                onChange={(e) => setVerdictFilter(e.target.value as 'all' | CanonicalVerdict)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
              >
                <option value="all">All Verdicts</option>
                <option value="TRUE">TRUE</option>
                <option value="MISLEADING">MISLEADING</option>
                <option value="FALSE">FALSE</option>
                <option value="INSUFFICIENT_EVIDENCE">INSUFFICIENT EVIDENCE</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="date-filter" className="sr-only">
                Filter by date
              </label>
              <select
                id="date-filter"
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as 'all' | 'today' | '7d' | '30d')}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
              >
                <option value="all">All Dates</option>
                <option value="today">Last 24 hours</option>
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="sort-order" className="sr-only">
                Sort order
              </label>
              <select
                id="sort-order"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <div
              role="group"
              aria-label="Filter by modality"
              className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1"
            >
              {MODALITY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setModality(opt.id)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    modality === opt.id
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="font-mono tabular-nums">
                {filtered.length} of {reports.length} shown
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setModality('all');
                    setVerdictFilter('all');
                    setDateRange('all');
                  }}
                  className="font-semibold text-indigo-600 hover:underline"
                >
                  Reset filters
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Report Cards List */}
        {filtered.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <p className="font-display text-lg font-bold text-slate-900">No matching analyses</p>
            <p className="mt-1.5 text-sm text-slate-500">
              Try clearing your filters or run a new multimodal verification check.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setModality('all');
                    setVerdictFilter('all');
                    setDateRange('all');
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Clear Filters
                </button>
              )}
              <button
                type="button"
                onClick={onStartNewAnalysis}
                className="gradient-brand-btn rounded-xl px-5 py-2 text-sm font-semibold text-white"
              >
                Start Analysis
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-3.5" data-testid="history-list">
            {filtered.map((rep) => {
              const { date, time } = formatReportDate(rep.createdAt);
              const canonical = getCanonicalVerdict(rep);
              const verdictMeta = getCanonicalVerdictMeta(canonical);
              const evidenceScore = getEvidenceSupportScore(rep);
              const ModalityIcon =
                rep.modality === 'image'
                  ? ImageIcon
                  : rep.modality === 'video'
                    ? Video
                    : rep.modality === 'url'
                      ? Link2
                      : FileText;

              const statusLabel = rep.analysisStatus ?? 'completed';

              return (
                <article
                  key={rep.id}
                  className="flex flex-col gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-colors hover:border-indigo-200 lg:flex-row lg:items-center lg:p-5"
                >
                  {/* Thumbnail or Modality Tile */}
                  <div className="h-24 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 lg:h-20 lg:w-28 shrink-0">
                    {rep.mediaUrl && rep.modality === 'image' ? (
                      <img
                        src={rep.mediaUrl}
                        alt={rep.contentLabel}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-slate-50 text-indigo-600">
                        <ModalityIcon className="h-5 w-5" />
                        <span className="font-mono text-[10px] font-semibold uppercase text-slate-500">
                          {rep.modality}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Main Details */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-700">ID: {rep.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{date}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{time}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize text-emerald-700 font-medium">{statusLabel}</span>
                      {rep.isSample && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-indigo-600 font-medium">Sample</span>
                        </>
                      )}
                      {rep.isSimulatedScenario && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700 font-medium">Educational Scenario</span>
                        </>
                      )}
                    </div>

                    <h2 className="mt-1 truncate font-display text-base font-bold text-slate-900">
                      {rep.submittedUrl || rep.submittedText || rep.contentLabel}
                    </h2>
                    <p className="mt-0.5 truncate text-xs text-slate-600">{rep.verdictHeadline}</p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 font-bold ${verdictMeta.badgeClass}`}
                      >
                        {verdictMeta.label}
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        Evidence Support: <strong className="text-slate-900">{evidenceScore}%</strong>
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        AI Signal: <strong className="text-slate-900">{rep.aiScore}%</strong>
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        Sources: <strong className="text-slate-900">{rep.groundedSources.length}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenReport(rep.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 whitespace-nowrap"
                    >
                      Open Report
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownloadPdf(rep)}
                      disabled={downloadingId === rep.id}
                      title="Download PDF Report"
                      aria-label={`Download PDF report for ${rep.id}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">
                        {downloadingId === rep.id ? 'Exporting…' : 'PDF'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(rep)}
                      aria-label={`Delete analysis "${rep.contentLabel}"`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete verification report?"
        description={
          pendingDelete
            ? `Report "${pendingDelete.id}" (${pendingDelete.contentLabel}) will be permanently removed from your archive.`
            : ''
        }
        confirmLabel="Delete Report"
        onConfirm={() => {
          if (pendingDelete) {
            onDeleteReport(pendingDelete.id);
            setPendingDelete(null);
          }
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
