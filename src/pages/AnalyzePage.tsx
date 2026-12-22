import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Image as ImageIcon,
  Info,
  Link2,
  Lock,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { LiveProgressBoard } from '../components/LiveProgressBoard';
import { ASSETS, QUICK_SAMPLE_CLAIMS, QUICK_SAMPLE_URLS } from '../data/samples';
import type {
  AgentExecutionState,
  AgentStatus,
  AnalyzeRequestPayload,
  StreamEventPayload,
  UserAccount,
  VerificationReport,
  VerificationScenario,
} from '../types/verification';
import {
  AGENT_DEFINITIONS,
  STAGE_DEFINITIONS,
  isValidHttpUrl,
} from '../utils/verification';

interface AnalyzePageProps {
  initialTab?: 'media' | 'text' | 'url';
  prefillScenario?: VerificationScenario | null;
  user: UserAccount | null;
  onReportCreated: (report: VerificationReport) => void;
  onOpenSampleReport: (reportId: string) => void;
  onOpenMethodology: () => void;
  onClearScenario?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildInitialAgents(): AgentExecutionState[] {
  return AGENT_DEFINITIONS.map((def) => ({
    agentId: def.id,
    name: def.name,
    stageId: def.stageId,
    status: 'pending',
    message: 'Waiting for execution.',
  }));
}

function buildInitialStages(): Record<number, { status: AgentStatus; message: string }> {
  const out: Record<number, { status: AgentStatus; message: string }> = {};
  for (const s of STAGE_DEFINITIONS) {
    out[s.id] = { status: 'pending', message: 'Queued' };
  }
  return out;
}

export function AnalyzePage({
  initialTab = 'media',
  prefillScenario,
  user,
  onReportCreated,
  onOpenSampleReport,
  onOpenMethodology,
  onClearScenario,
}: AnalyzePageProps) {
  const [activeTab, setActiveTab] = useState<'media' | 'text' | 'url'>(initialTab);
  const [dragActive, setDragActive] = useState(false);

  // Active scenario banner
  const [activeScenario, setActiveScenario] = useState<VerificationScenario | null>(null);

  // Media state
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    size: string;
    mimeType: string;
    modality: 'image' | 'video';
    dataUrl: string;
    dimensions?: string;
  } | null>(null);
  const [mediaCaption, setMediaCaption] = useState('');

  // Text & URL state
  const [claimText, setClaimText] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [urlQuestion, setUrlQuestion] = useState('');
  const [quickUrlBar, setQuickUrlBar] = useState('');

  // Real SSE live progress state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [liveVerificationId, setLiveVerificationId] = useState<string | null>(null);
  const [stageStatuses, setStageStatuses] = useState<
    Record<number, { status: AgentStatus; message: string }>
  >(buildInitialStages);
  const [agentStates, setAgentStates] = useState<AgentExecutionState[]>(buildInitialAgents);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Apply prefilled scenario when navigating from ScenariosPage
  useEffect(() => {
    if (!prefillScenario) return;
    let cancelled = false;
    setActiveScenario(prefillScenario);
    setErrorMsg(null);

    if (prefillScenario.modality === 'text') {
      setActiveTab('text');
      setClaimText(prefillScenario.exampleCaption);
    } else if (prefillScenario.modality === 'url') {
      setActiveTab('url');
      setUrlInput(prefillScenario.exampleUrl ?? '');
      setUrlQuestion(prefillScenario.exampleCaption);
    } else {
      setActiveTab('media');
      setMediaCaption(prefillScenario.exampleCaption);
      if (prefillScenario.imageUrl) {
        void fetch(prefillScenario.imageUrl)
          .then((r) => r.blob())
          .then((blob) => {
            if (cancelled) return;
            const file = new File([blob], `${prefillScenario.id}.jpg`, {
              type: blob.type || 'image/jpeg',
            });
            return processUploadedFile(file);
          })
          .catch(() => {
            if (!cancelled) {
              setErrorMsg('Could not preload the scenario image. Please choose a local image file.');
            }
          });
      }
    }

    onClearScenario?.();
    return () => {
      cancelled = true;
    };
  }, [prefillScenario]);

  // Cleanup active SSE stream on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  // Support Ctrl/Cmd+V paste for screenshots/images
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (activeTab !== 'media' || isAnalyzing) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            void processUploadedFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [activeTab, isAnalyzing]);

  const processUploadedFile = async (file: File) => {
    setErrorMsg(null);
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isImage && !isVideo) {
      setErrorMsg('Unsupported file type. Upload JPG, PNG, WEBP, GIF, MP4, or MOV.');
      return;
    }
    const maxBytes = isVideo ? 20 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      setErrorMsg(
        isVideo
          ? 'Video file exceeds the 20 MB analysis limit.'
          : 'Image file exceeds the 10 MB analysis limit.'
      );
      return;
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Could not read file'));
      reader.readAsDataURL(file);
    });

    let dimensions: string | undefined;
    if (isImage) {
      dimensions = await new Promise<string | undefined>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(`${img.naturalWidth} × ${img.naturalHeight}`);
        img.onerror = () => resolve(undefined);
        img.src = dataUrl;
      });
    }

    setSelectedFile({
      name: file.name,
      size: formatBytes(file.size),
      mimeType: file.type,
      modality: isVideo ? 'video' : 'image',
      dataUrl,
      dimensions,
    });
  };

  const handleCancelAnalysis = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsAnalyzing(false);
    setErrorMsg('Verification cancelled.');
  };

  const applyStreamEvent = (
    event: StreamEventPayload,
    previewMediaUrl?: string
  ): VerificationReport | null => {
    if (event.type === 'init') {
      setLiveVerificationId(event.verificationId);
    } else if (event.type === 'stage') {
      setStageStatuses((prev) => ({
        ...prev,
        [event.stageId]: { status: event.status, message: event.message },
      }));
    } else if (event.type === 'agent') {
      setAgentStates((prev) =>
        prev.map((item) =>
          item.agentId === event.agentId
            ? {
                ...item,
                status: event.status,
                message: event.message,
                durationMs: event.durationMs ?? item.durationMs,
                completedAt:
                  event.status === 'completed' || event.status === 'failed' || event.status === 'skipped'
                    ? event.timestamp
                    : item.completedAt,
              }
            : item
        )
      );
    } else if (event.type === 'error') {
      throw new Error(event.error || 'Verification pipeline reported an error.');
    } else if (event.type === 'complete') {
      return {
        ...event.report,
        mediaUrl: previewMediaUrl ?? event.report.mediaUrl,
      };
    }
    return null;
  };

  const runAnalysis = async (payload: AnalyzeRequestPayload, previewMediaUrl?: string) => {
    setErrorMsg(null);
    setLiveVerificationId(null);
    setStageStatuses(buildInitialStages());
    setAgentStates(buildInitialAgents());
    setIsAnalyzing(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const enrichedPayload: AnalyzeRequestPayload = activeScenario
      ? {
          ...payload,
          isSimulatedScenario: true,
          scenarioCategory: activeScenario.category,
          scenarioTitle: activeScenario.title,
        }
      : payload;

    try {
      const res = await fetch('/api/analyze/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(enrichedPayload),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const text = await res.text().catch(() => '');
        let message = `Verification failed (HTTP ${res.status})`;
        try {
          const parsed = JSON.parse(text);
          if (parsed?.error) message = parsed.error;
        } catch {
          if (text) message = text.slice(0, 200);
        }
        throw new Error(message);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finalReport: VerificationReport | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() ?? '';

        for (const chunk of chunks) {
          const line = chunk
            .split('\n')
            .find((l) => l.startsWith('data:'));
          if (!line) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          const parsed = JSON.parse(jsonStr) as StreamEventPayload;
          const maybeReport = applyStreamEvent(parsed, previewMediaUrl);
          if (maybeReport) {
            finalReport = maybeReport;
          }
        }
      }

      // Flush any trailing SSE event delivered right before stream EOF
      if (buffer.trim()) {
        const line = buffer.split('\n').find((l) => l.startsWith('data:'));
        if (line) {
          const jsonStr = line.slice(5).trim();
          if (jsonStr) {
            const parsed = JSON.parse(jsonStr) as StreamEventPayload;
            const maybeReport = applyStreamEvent(parsed, previewMediaUrl);
            if (maybeReport) {
              finalReport = maybeReport;
            }
          }
        }
      }

      if (!finalReport) {
        throw new Error('The live verification stream ended before a final report was received.');
      }

      setActiveScenario(null);
      onReportCreated(finalReport);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        return;
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not complete verification. Please check your connection and try again.'
      );
    } finally {
      abortControllerRef.current = null;
      setIsAnalyzing(false);
    }
  };

  const handleSubmitMedia = async () => {
    if (!selectedFile) {
      setErrorMsg('Please choose, drop, or paste an image or video before starting verification.');
      return;
    }
    await runAnalysis(
      {
        modality: selectedFile.modality,
        fileName: selectedFile.name,
        fileSize: selectedFile.size,
        dimensions: selectedFile.dimensions,
        mimeType: selectedFile.mimeType,
        mediaBase64: selectedFile.dataUrl,
        text: mediaCaption.trim() || undefined,
      },
      selectedFile.dataUrl
    );
  };

  const handleSubmitText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (claimText.trim().length < 8) {
      setErrorMsg('Please enter a claim, headline, or post (at least 8 characters) to verify.');
      return;
    }
    await runAnalysis({
      modality: 'text',
      text: claimText.trim(),
    });
  };

  const handleSubmitUrl = async (targetUrl: string, focusQuestion?: string) => {
    const clean = targetUrl.trim();
    if (!isValidHttpUrl(clean)) {
      setErrorMsg('Enter a valid URL starting with https:// or http:// (e.g., https://reuters.com/...).');
      return;
    }
    await runAnalysis({
      modality: 'url',
      url: clean,
      text: focusQuestion?.trim() || undefined,
    });
  };

  const handleLoadSampleImage = async () => {
    setErrorMsg(null);
    try {
      const resp = await fetch(ASSETS.heroScanner);
      const blob = await resp.blob();
      const file = new File([blob], 'sample_paris_bridge.jpg', {
        type: blob.type || 'image/jpeg',
      });
      await processUploadedFile(file);
      setMediaCaption(
        'Viral social claim: A sudden electrical substation surge illuminated Pont Alexandre III in neon emerald light tonight.'
      );
    } catch {
      onOpenSampleReport('sample-bridge-01');
    }
  };

  return (
    <div className="bg-radar-grid hero-light-wash min-h-[calc(100vh-4rem)] py-14 sm:py-20">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        {/* Heading */}
        <div className="text-center">
          <p className="text-xs font-medium text-indigo-700">
            {user
              ? `${user.name} · Synced Account · 10-Agent Live SSE Pipeline`
              : 'Guest Mode · Free 10-Agent Multimodal Verification'}
          </p>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl [text-wrap:balance]">
            Analyze Your <span className="gradient-brand-text">Content</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Upload an image or video, paste a forwarded claim, or check a news link to run real
            four-stage, ten-agent forensics and live fact verification.
          </p>
        </div>

        {/* Educational Scenario Loaded Banner */}
        {activeScenario && !isAnalyzing && (
          <div className="mt-6 flex items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-950">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-bold">
                  Loaded Educational Scenario: {activeScenario.title} ({activeScenario.category})
                </p>
                <p className="mt-0.5 text-amber-900/90">
                  Inputs below are pre-populated for learning. Submitting runs the live backend
                  verification pipeline and tags the report as an educational example.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveScenario(null)}
              aria-label="Clear scenario banner"
              className="rounded-lg p-1 text-amber-700 hover:bg-amber-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Modality Segmented Switcher */}
        <div className="mt-8 flex justify-center">
          <div
            role="tablist"
            aria-label="Content verification modality"
            className="grid w-full max-w-md grid-cols-3 rounded-xl border border-slate-200 bg-white p-1 shadow-xs sm:inline-flex sm:w-auto sm:max-w-none"
          >
            {(
              [
                { id: 'media', label: 'Image & Video', shortLabel: 'Media', icon: ImageIcon },
                { id: 'text', label: 'Text & Claim', shortLabel: 'Claim', icon: FileText },
                { id: 'url', label: 'URL / Article', shortLabel: 'URL', icon: Link2 },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setErrorMsg(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-all whitespace-nowrap sm:gap-2 sm:px-4 sm:text-sm ${
                    active
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div className="flex-1">
              <p className="font-semibold">Verification Notice</p>
              <p className="mt-0.5 text-xs leading-relaxed text-red-700">{errorMsg}</p>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label="Dismiss error"
              className="rounded-md p-1 text-red-500 hover:bg-red-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Live 4-Stage / 10-Agent Progress Board OR Upload/Input Card */}
        {isAnalyzing ? (
          <LiveProgressBoard
            verificationId={liveVerificationId}
            stageStatuses={stageStatuses}
            agentStates={agentStates}
            onCancel={handleCancelAnalysis}
          />
        ) : (
          <div className="mt-7 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_14px_38px_-22px_rgba(15,23,42,0.12)] sm:p-8">
            {activeTab === 'media' && (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void processUploadedFile(f);
                    e.target.value = '';
                  }}
                />

                {!selectedFile ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragActive(false);
                      const f = e.dataTransfer.files?.[0];
                      if (f) void processUploadedFile(f);
                    }}
                    className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors ${
                      dragActive
                        ? 'border-indigo-500 bg-indigo-50/60'
                        : 'border-slate-200 bg-slate-50/60 hover:border-indigo-300'
                    }`}
                  >
                    <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-indigo-100 bg-white text-indigo-600 shadow-xs">
                      <Upload className="h-6 w-6" />
                    </span>
                    <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
                      Drag, drop, click or paste
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-500">
                      Drop a photo or video, click to browse, or paste a screenshot with Ctrl/Cmd+V
                    </p>
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="gradient-brand-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-all active:scale-[0.98]"
                      >
                        <Upload className="h-4 w-4" />
                        Choose File
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleLoadSampleImage()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Sparkles className="h-4 w-4 text-indigo-600" />
                        Load Sample Photo
                      </button>
                    </div>
                    <p className="mt-5 text-xs text-slate-400">
                      JPG, PNG, WEBP, GIF, MP4, MOV, WEBM · Image: max 10 MB · Video: max 20 MB
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center">
                      <div className="h-36 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-900 sm:w-52 shrink-0">
                        {selectedFile.modality === 'video' ? (
                          <video
                            src={selectedFile.dataUrl}
                            controls
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <img
                            src={selectedFile.dataUrl}
                            alt={selectedFile.name}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate font-display text-sm font-bold text-slate-900">
                            {selectedFile.name}
                          </p>
                          <button
                            type="button"
                            onClick={() => setSelectedFile(null)}
                            aria-label="Remove uploaded file"
                            className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                        <p className="font-mono text-xs text-slate-500">
                          {selectedFile.modality.toUpperCase()} · {selectedFile.size}
                          {selectedFile.dimensions ? ` · ${selectedFile.dimensions}` : ''}
                        </p>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                        >
                          Replace file
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="media-caption-input"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Accompanying claim or caption (optional)
                      </label>
                      <textarea
                        id="media-caption-input"
                        rows={3}
                        value={mediaCaption}
                        onChange={(e) => setMediaCaption(e.target.value)}
                        placeholder="Paste the headline, tweet, or forwarded message shared alongside this media so CipherPol verifies both visual authenticity and factual accuracy..."
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFile(null);
                          setMediaCaption('');
                        }}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSubmitMedia()}
                        className="gradient-brand-btn inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white transition-all active:scale-[0.98]"
                      >
                        Run 10-Agent Verification
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'text' && (
              <form onSubmit={(e) => void handleSubmitText(e)} className="space-y-4">
                <div>
                  <label
                    htmlFor="claim-textarea"
                    className="block text-sm font-semibold text-slate-900"
                  >
                    Paste a claim, headline, quote, or social media post
                  </label>
                  <p className="mt-0.5 text-xs text-slate-500">
                    CipherPol decomposes each factual assertion and verifies it against live web
                    sources across all applicable agents.
                  </p>
                  <textarea
                    id="claim-textarea"
                    rows={5}
                    value={claimText}
                    onChange={(e) => setClaimText(e.target.value)}
                    placeholder="Example: A viral post claims a solar storm will shut down the global internet next week..."
                    className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-500">Try a sample:</span>
                  {QUICK_SAMPLE_CLAIMS.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => {
                        setClaimText(sample.text);
                        setErrorMsg(null);
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    {claimText.trim().length} characters
                  </span>
                  <button
                    type="submit"
                    className="gradient-brand-btn inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white transition-all active:scale-[0.98]"
                  >
                    Verify Claim with Live Pipeline
                  </button>
                </div>
              </form>
            )}

            {activeTab === 'url' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSubmitUrl(urlInput, urlQuestion);
                }}
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="url-verify-input"
                    className="block text-sm font-semibold text-slate-900"
                  >
                    Enter an article or webpage URL to verify
                  </label>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Fetches public webpage context and cross-checks publisher claims against
                    independent reporting. Private/localhost URLs are blocked.
                  </p>
                  <div className="relative mt-3">
                    <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="url-verify-input"
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://example.org/news/article-to-verify"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-3 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="url-focus-input"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Specific claim to check on this page (optional)
                  </label>
                  <input
                    id="url-focus-input"
                    type="text"
                    value={urlQuestion}
                    onChange={(e) => setUrlQuestion(e.target.value)}
                    placeholder="e.g., Verify the statistics cited in the headline"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-500">Try a sample URL:</span>
                  {QUICK_SAMPLE_URLS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setUrlInput(item.url);
                        setErrorMsg(null);
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="gradient-brand-btn inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white transition-all active:scale-[0.98]"
                  >
                    Inspect &amp; Fact-Check URL
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* 3 Trust Cards */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            {
              icon: CheckCircle2,
              title: 'Privacy',
              body: 'Guest uploads are processed transiently. Signed-in archives are strictly isolated per account in Cloud Firestore.',
            },
            {
              icon: Lock,
              title: 'Security',
              body: 'API keys stay server-side only. Uploads are validated for MIME/size, and private/localhost URLs are blocked.',
            },
            {
              icon: Clock,
              title: 'Transparency',
              body: 'Live SSE updates report real agent statuses — Pending, Processing, Completed, Failed, or Skipped.',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50/70 text-indigo-600">
                  <Icon className="h-4 w-4" />
                </span>
                <h3 className="mt-3.5 font-display text-sm font-bold text-slate-900">
                  {card.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{card.body}</p>
              </div>
            );
          })}
        </div>

        {/* Bottom Quick URL Analysis Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmitUrl(quickUrlBar);
          }}
          className="mt-5 flex flex-col gap-2.5 rounded-2xl border border-slate-200/90 bg-white p-3 shadow-2xs sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="url"
              aria-label="Quick URL fact-check"
              value={quickUrlBar}
              onChange={(e) => setQuickUrlBar(e.target.value)}
              placeholder="https://... Paste any public news or social URL for instant verification"
              className="w-full rounded-xl bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-2 focus:outline-indigo-500"
            />
          </div>
          <button
            type="submit"
            disabled={isAnalyzing}
            className="rounded-xl border border-slate-200 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            Verify URL
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          Analysis results are analytical signals, not definitive proof.{' '}
          <button
            type="button"
            onClick={onOpenMethodology}
            className="font-semibold text-indigo-600 hover:underline"
          >
            Learn how the 10 agents work →
          </button>
        </p>
      </div>
    </div>
  );
}
