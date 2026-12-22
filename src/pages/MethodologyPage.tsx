import { ArrowDown, ArrowRight, CheckCircle2, Cpu, Layers, ShieldCheck } from 'lucide-react';
import {
  AGENT_DEFINITIONS,
  STAGE_DEFINITIONS,
  VERDICT_GLOSSARY,
  getCanonicalVerdictMeta,
} from '../utils/verification';

interface MethodologyPageProps {
  onStartAnalysis: () => void;
  onOpenScenarios: () => void;
}

export function MethodologyPage({
  onStartAnalysis,
  onOpenScenarios,
}: MethodologyPageProps) {
  return (
    <div className="bg-radar-grid min-h-[calc(100vh-4rem)] py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Header */}
        <div className="max-w-3xl">
          <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
            Verification Architecture
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Four-Stage, <span className="gradient-brand-text">Ten-Agent Methodology</span>
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            Rather than relying on a single opaque score, CipherPol decomposes every verification
            into four transparent stages executed by ten specialized agents. Every stage streams
            real execution statuses directly to the browser as backend tasks run.
          </p>
        </div>

        {/* Visual Workflow Diagram */}
        <section className="mt-10 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs sm:p-8">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50 text-indigo-600">
              <Layers className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                End-to-End Agent Data Flow
              </h2>
              <p className="text-xs text-slate-500">
                How raw uploads, captions, and URLs move through forensics, intelligence, research,
                and synthesis
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 items-stretch gap-3 lg:grid-cols-11">
            {STAGE_DEFINITIONS.map((stage, idx) => (
              <div key={stage.id} className="contents">
                <div className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                    Stage {stage.id}
                  </span>
                  <h3 className="mt-1 font-display text-sm font-bold text-slate-900">
                    {stage.shortTitle}
                  </h3>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
                    {stage.description}
                  </p>
                  <div className="mt-auto space-y-1.5 pt-3">
                    {stage.agentIds.map((agentId) => {
                      const def = AGENT_DEFINITIONS.find((a) => a.id === agentId)!;
                      return (
                        <div
                          key={agentId}
                          className="rounded-lg border border-white bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-800 shadow-2xs"
                        >
                          <span className="font-mono text-indigo-600">{agentId}.</span>{' '}
                          {def.shortName}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {idx < STAGE_DEFINITIONS.length - 1 && (
                  <div className="flex items-center justify-center lg:col-span-1">
                    <ArrowRight className="hidden h-5 w-5 text-indigo-400 lg:block" />
                    <ArrowDown className="h-5 w-5 text-indigo-400 lg:hidden" />
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3 rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-xs text-indigo-900">
            <CheckCircle2 className="h-4 w-4 text-indigo-600 shrink-0" />
            <span>
              <strong>Output:</strong> Structured Report (Sections A–J) · Live SSE Execution Log ·
              Downloadable PDF · Private Firestore Archive (for signed-in users)
            </span>
          </div>
        </section>

        {/* Detailed 10-Agent Directory */}
        <section className="mt-10">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-100 bg-cyan-50 text-cyan-700">
              <Cpu className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                The Ten Specialized Verification Agents
              </h2>
              <p className="text-xs text-slate-500">
                Plain-language explanation of each agent’s inputs, checks, and outputs
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {AGENT_DEFINITIONS.map((agent) => {
              const stage = STAGE_DEFINITIONS.find((s) => s.id === agent.stageId)!;
              return (
                <div
                  key={agent.id}
                  className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-indigo-600">
                      Agent {agent.id}
                    </span>
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      Stage {stage.id}: {stage.shortTitle}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-sm font-bold text-slate-900">
                    {agent.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{agent.role}</p>
                  <dl className="mt-3.5 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 text-[11px] sm:grid-cols-2">
                    <div>
                      <dt className="font-semibold text-slate-500">Inputs</dt>
                      <dd className="mt-0.5 text-slate-800">{agent.inputs}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-500">Outputs</dt>
                      <dd className="mt-0.5 text-slate-800">{agent.outputs}</dd>
                    </div>
                  </dl>
                </div>
              );
            })}
          </div>
        </section>

        {/* Verdict Glossary */}
        <section className="mt-10 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs sm:p-8">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-700">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                How Verdicts Are Assigned
              </h2>
              <p className="text-xs text-slate-500">
                Every completed analysis maps to one of four calibrated verdict categories
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {VERDICT_GLOSSARY.map((item) => {
              const meta = getCanonicalVerdictMeta(item.verdict);
              return (
                <div
                  key={item.verdict}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4"
                >
                  <span
                    className={`inline-flex rounded-lg border px-2.5 py-1 text-xs font-bold ${meta.badgeClass}`}
                  >
                    {item.label}
                  </span>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-700">{item.meaning}</p>
                  <p className="mt-2 text-[11px] text-slate-500">
                    <strong>Reader guidance:</strong> {item.guidance}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Actions */}
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onStartAnalysis}
            className="gradient-brand-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
          >
            Run a Live Verification
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenScenarios}
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Try Guided Scenarios
          </button>
        </div>
      </div>
    </div>
  );
}
