import {
  AlertTriangle,
  ArrowRight,
  Cpu,
  Globe,
  Layers,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { AGENT_DEFINITIONS, STAGE_DEFINITIONS } from '../utils/verification';

interface AboutPageProps {
  onStartAnalysis: () => void;
  onOpenMethodology: () => void;
}

export function AboutPage({ onStartAnalysis, onOpenMethodology }: AboutPageProps) {
  return (
    <div className="bg-radar-grid min-h-[calc(100vh-4rem)] py-12 sm:py-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 space-y-8">
        {/* Hero / Official Title */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs sm:p-10">
          <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
            Project Information
          </p>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
            AI-Powered Multimodal Misinformation Detection and Fact Verification System
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
            CipherPol is a full-stack web application and companion browser extension built to help
            readers inspect suspicious images, videos, social media captions, text claims, and news
            links through a transparent, multi-agent verification workflow. Instead of returning a
            single unexplained number, the system separates forensic cues, visual intelligence,
            external citations, historical context, and analytical limitations into a structured
            report.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onStartAnalysis}
              className="gradient-brand-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
            >
              Launch Verification Studio
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenMethodology}
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Explore Methodology
            </button>
          </div>
        </section>

        {/* Problem Statement & Objectives */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-red-100 bg-red-50 text-red-600">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
              Problem Statement
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Online misinformation rarely appears as plain text alone. Genuine photographs are
              frequently recirculated with outdated dates, incorrect locations, or fabricated
              captions, while generative tools produce realistic synthetic media that lacks
              provenance metadata. Single-signal detectors struggle because they evaluate pixels
              without checking facts, or check headlines without inspecting visual context.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50 text-indigo-600">
              <Target className="h-4 w-4" />
            </span>
            <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
              Core Objectives
            </h2>
            <ul className="mt-2.5 space-y-2 text-sm leading-relaxed text-slate-600">
              <li>• Evaluate visual forensics, metadata, OCR text, and factual claims together.</li>
              <li>• Ground verdicts in retrievable external sources with clickable citations.</li>
              <li>• Stream honest, real-time stage and agent execution states without fake timers.</li>
              <li>• Store private verification histories securely per authenticated user account.</li>
              <li>• Explain uncertainty and limitations clearly in every report and PDF export.</li>
            </ul>
          </section>
        </div>

        {/* Proposed Solution & Main Features */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs sm:p-8">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-700">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Proposed Solution &amp; Main Features
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            The system pairs a React and TypeScript web interface with a Node.js/Express backend
            orchestrating ten specialized verification agents across four sequential stages,
            connected over Server-Sent Events (SSE) for real-time visibility.
          </p>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { title: 'Multimodal Studio', desc: 'Upload images/videos, paste claims, or verify article URLs.' },
              { title: 'Live SSE Progress', desc: 'Tracks Pending, Processing, Completed, Failed, and Skipped states.' },
              { title: 'Sections A–J Reports', desc: 'Separates forensics, OCR, claims, sources, geo, and limitations.' },
              { title: 'PDF Export', desc: 'Generates downloadable branded reports with embedded previews and links.' },
              { title: 'Guided Scenarios', desc: 'Seven clearly labeled educational examples across core threat types.' },
              { title: 'Browser Extension', desc: 'Manifest V3 companion for verifying visible web images and text.' },
            ].map((feat) => (
              <div
                key={feat.title}
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4"
              >
                <h3 className="text-sm font-bold text-slate-900">{feat.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{feat.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Architecture Overview */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs sm:p-8">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-100 bg-cyan-50 text-cyan-700">
              <Cpu className="h-4 w-4" />
            </span>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Multi-Agent Architecture &amp; Workflow
            </h2>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {STAGE_DEFINITIONS.map((stage) => (
              <div
                key={stage.id}
                className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4"
              >
                <p className="font-mono text-[11px] font-bold text-indigo-600">
                  Stage {stage.id}
                </p>
                <h3 className="mt-0.5 text-sm font-bold text-slate-900">{stage.title}</h3>
                <ul className="mt-2 space-y-1 text-xs text-slate-600">
                  {stage.agentIds.map((id) => {
                    const agent = AGENT_DEFINITIONS.find((a) => a.id === id)!;
                    return (
                      <li key={id}>
                        <span className="font-mono text-slate-500">{id}.</span> {agent.name}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Tech Stack & Applications */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-indigo-600" />
              <h2 className="font-display text-lg font-bold text-slate-900">Technology Stack</h2>
            </div>
            <dl className="mt-4 divide-y divide-slate-100 text-xs">
              {[
                ['Frontend', 'React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons'],
                ['Backend & Streaming', 'Node.js, Express, Server-Sent Events (SSE)'],
                ['Binary Forensics', 'Node crypto (SHA-256), JPEG/PNG/WEBP/GIF header parsing'],
                ['AI & Grounding', 'Server-side multimodal reasoning & live web search'],
                ['Auth & Storage', 'Firebase Authentication & Cloud Firestore (per-user rules)'],
                ['Export & Extension', 'jsPDF report generator, Chrome Extension (Manifest V3)'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2.5">
                  <dt className="font-semibold text-slate-700 shrink-0">{k}</dt>
                  <dd className="text-right text-slate-600">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-cyan-600" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Expected Applications
              </h2>
            </div>
            <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-600">
              <li>• Supporting everyday readers before forwarding viral messages or media.</li>
              <li>• Assisting student and classroom digital-literacy exercises via Scenarios.</li>
              <li>• Providing first-pass triage checklists for researchers and fact-checkers.</li>
              <li>• Preserving structured verification logs with timestamps and source URLs.</li>
            </ul>
          </section>
        </div>

        {/* Limitations */}
        <section className="rounded-2xl border border-amber-200 bg-amber-50/75 p-6">
          <h2 className="font-display text-base font-bold text-amber-950">
            Current Limitations
          </h2>
          <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-amber-900">
            <li>
              • Outputs represent analytical and probabilistic signals — never definitive legal or
              forensic proof.
            </li>
            <li>
              • Heavy social media compression routinely strips original EXIF, GPS, and C2PA
              provenance headers before upload.
            </li>
            <li>
              • Reverse-image historical lookups rely on indexed web text/context rather than a
              proprietary global pixel-crawl database.
            </li>
            <li>
              • Breaking or localized events may lack indexed reporting at the moment of analysis,
              yielding an <strong>INSUFFICIENT EVIDENCE</strong> verdict.
            </li>
            <li>
              • Browser extension extraction depends on the DOM structure and access permissions of
              each third-party website; manual fallback input is provided when automatic capture is
              blocked.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
