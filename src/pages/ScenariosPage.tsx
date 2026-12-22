import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  FileText,
  Image as ImageIcon,
  Info,
  Link2,
  Play,
} from 'lucide-react';
import { SCENARIO_CATEGORIES, VERIFICATION_SCENARIOS } from '../data/scenarios';
import type { VerificationScenario } from '../types/verification';

interface ScenariosPageProps {
  onStartScenario: (scenario: VerificationScenario) => void;
  onStartBlankAnalysis: () => void;
}

export function ScenariosPage({
  onStartScenario,
  onStartBlankAnalysis,
}: ScenariosPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | VerificationScenario['category']>('All');

  const filtered =
    selectedCategory === 'All'
      ? VERIFICATION_SCENARIOS
      : VERIFICATION_SCENARIOS.filter((s) => s.category === selectedCategory);

  return (
    <div className="bg-radar-grid min-h-[calc(100vh-4rem)] py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
              Interactive Learning Lab
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Misinformation <span className="gradient-brand-text">Scenarios</span>
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
              Explore seven realistic misinformation patterns and launch the live 10-agent
              verification pipeline with one click. Each scenario pre-populates the Analyze page so
              you can watch every stage run in real time.
            </p>
          </div>

          <button
            type="button"
            onClick={onStartBlankAnalysis}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-2xs hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Upload Your Own Media
            <ArrowRight className="h-4 w-4 text-indigo-600" />
          </button>
        </div>

        {/* Educational Disclaimer Banner */}
        <div className="mt-7 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3.5 text-xs leading-relaxed text-amber-950 sm:px-5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Educational &amp; Simulated Examples Notice</p>
            <p className="mt-0.5 text-amber-900/90">
              All scenarios on this page are clearly labeled educational simulations designed to
              demonstrate common misinformation tactics. They are not presented as real-world
              evidence. When you click <strong>Start Verification</strong>, your browser sends the
              scenario to the live backend pipeline for a fresh analysis.
            </p>
          </div>
        </div>

        {/* Category Filter */}
        <div
          role="group"
          aria-label="Filter scenarios by misinformation category"
          className="mt-7 flex flex-wrap gap-2"
        >
          {SCENARIO_CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-2xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-slate-900'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Scenario Cards Grid */}
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((scenario) => {
            const ModalityIcon =
              scenario.modality === 'image'
                ? ImageIcon
                : scenario.modality === 'url'
                  ? Link2
                  : FileText;

            return (
              <article
                key={scenario.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs transition-all hover:border-indigo-200 hover:shadow-md"
              >
                {/* Visual preview or modality banner */}
                <div className="relative h-44 w-full overflow-hidden border-b border-slate-100 bg-slate-900">
                  {scenario.imageUrl ? (
                    <img
                      src={scenario.imageUrl}
                      alt={scenario.title}
                      className="h-full w-full object-cover opacity-95"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 text-center text-white">
                      <ModalityIcon className="h-8 w-8 text-cyan-300" />
                      <p className="mt-2 font-mono text-[11px] uppercase tracking-wider text-cyan-200">
                        {scenario.modality === 'url' ? 'URL Link Scenario' : 'Text Claim Scenario'}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-300">
                        {scenario.exampleUrl || scenario.exampleCaption}
                      </p>
                    </div>
                  )}

                  <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-lg border border-white/25 bg-slate-900/80 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-xs">
                      {scenario.category}
                    </span>
                    <span className="rounded-lg border border-amber-300/60 bg-amber-100/95 px-2 py-1 text-[10px] font-bold text-amber-900">
                      Educational Example
                    </span>
                  </div>
                </div>

                {/* Body */}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-indigo-600">
                    <ModalityIcon className="h-3.5 w-3.5" />
                    <span className="uppercase">{scenario.modality} Verification</span>
                  </div>

                  <h2 className="mt-1.5 font-display text-base font-bold leading-snug text-slate-900">
                    {scenario.title}
                  </h2>

                  <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Example Caption / Claim
                    </p>
                    <p className="mt-1 line-clamp-3 text-xs italic leading-relaxed text-slate-700">
                      &ldquo;{scenario.exampleCaption}&rdquo;
                    </p>
                    {scenario.exampleUrl && (
                      <p className="mt-1.5 truncate font-mono text-[10px] text-indigo-600">
                        {scenario.exampleUrl}
                      </p>
                    )}
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-slate-600">
                    {scenario.explanation}
                  </p>

                  <div className="mt-3 flex items-start gap-2 rounded-lg bg-indigo-50/70 px-3 py-2 text-[11px] leading-relaxed text-indigo-900">
                    <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                    <span>
                      <strong>Key check:</strong> {scenario.learningTakeaway}
                    </span>
                  </div>

                  <div className="mt-auto pt-4">
                    <button
                      type="button"
                      onClick={() => onStartScenario(scenario)}
                      className="gradient-brand-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-all active:scale-[0.98]"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Start Verification
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Bottom note */}
        <div className="mt-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <AlertCircle className="h-4 w-4 text-slate-400" />
          <span>
            Simulated scenarios are clearly tagged inside generated reports and PDF exports.
          </span>
        </div>
      </div>
    </div>
  );
}
