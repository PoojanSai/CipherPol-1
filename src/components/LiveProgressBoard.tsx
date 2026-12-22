import {
  CheckCircle2,
  Clock,
  Loader2,
  MinusCircle,
  XCircle,
} from 'lucide-react';
import type { AgentExecutionState, AgentStatus } from '../types/verification';
import { STAGE_DEFINITIONS } from '../utils/verification';

interface LiveProgressBoardProps {
  verificationId: string | null;
  stageStatuses: Record<number, { status: AgentStatus; message: string }>;
  agentStates: AgentExecutionState[];
  onCancel?: () => void;
}

function statusMeta(status: AgentStatus) {
  switch (status) {
    case 'completed':
      return {
        label: 'Completed',
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
        card: 'border-emerald-200/80 bg-emerald-50/40',
        Icon: CheckCircle2,
        iconClass: 'text-emerald-600',
      };
    case 'processing':
      return {
        label: 'Processing',
        badge: 'border-indigo-200 bg-indigo-50 text-indigo-700',
        card: 'border-indigo-300 bg-indigo-50/60 shadow-2xs',
        Icon: Loader2,
        iconClass: 'text-indigo-600 animate-spin',
      };
    case 'failed':
      return {
        label: 'Failed',
        badge: 'border-red-200 bg-red-50 text-red-700',
        card: 'border-red-200 bg-red-50/50',
        Icon: XCircle,
        iconClass: 'text-red-600',
      };
    case 'skipped':
      return {
        label: 'Skipped',
        badge: 'border-slate-200 bg-slate-100 text-slate-600',
        card: 'border-slate-200 bg-slate-50/60',
        Icon: MinusCircle,
        iconClass: 'text-slate-400',
      };
    case 'pending':
    default:
      return {
        label: 'Pending',
        badge: 'border-slate-200 bg-white text-slate-500',
        card: 'border-slate-200/80 bg-white',
        Icon: Clock,
        iconClass: 'text-slate-400',
      };
  }
}

export function LiveProgressBoard({
  verificationId,
  stageStatuses,
  agentStates,
  onCancel,
}: LiveProgressBoardProps) {
  const completedCount = agentStates.filter(
    (a) => a.status === 'completed' || a.status === 'skipped'
  ).length;
  const failedCount = agentStates.filter((a) => a.status === 'failed').length;
  const activeAgent = agentStates.find((a) => a.status === 'processing');

  return (
    <div className="mt-7 rounded-2xl border border-indigo-200/90 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-700">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Live SSE Pipeline
            </span>
            {verificationId && (
              <span className="font-mono text-slate-500">ID: {verificationId}</span>
            )}
          </div>
          <h2 className="mt-1 font-display text-xl font-bold text-slate-900">
            Running 10-Agent Verification
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            {activeAgent
              ? `Active: ${activeAgent.name} — ${activeAgent.message}`
              : 'Streaming real execution updates from the verification backend.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-right">
            <p className="text-[11px] font-medium text-slate-500">Agents Finished</p>
            <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
              {completedCount} / {agentStates.length}
              {failedCount > 0 ? ` (${failedCount} failed)` : ''}
            </p>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* Four Verification Stages */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STAGE_DEFINITIONS.map((stage) => {
          const st = stageStatuses[stage.id] ?? { status: 'pending' as AgentStatus, message: 'Queued' };
          const meta = statusMeta(st.status);
          const StageIcon = meta.Icon;

          return (
            <div
              key={stage.id}
              className={`rounded-xl border p-3.5 transition-colors ${meta.card}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold text-slate-500">
                  Stage {stage.id}
                </span>
                <StageIcon className={`h-4 w-4 ${meta.iconClass}`} />
              </div>
              <p className="mt-1.5 font-display text-xs font-bold leading-snug text-slate-900">
                {stage.title}
              </p>
              <p className="mt-1 text-[11px] text-slate-600 line-clamp-2">{st.message}</p>
            </div>
          );
        })}
      </div>

      {/* Ten Specialized Agents */}
      <div className="mt-6">
        <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
          Specialized Agent Execution Log
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {agentStates.map((agent) => {
            const meta = statusMeta(agent.status);
            const Icon = meta.Icon;
            return (
              <div
                key={agent.agentId}
                className={`flex items-start gap-3 rounded-xl border p-3 transition-colors ${meta.card}`}
              >
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${meta.iconClass}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <p className="text-xs font-bold text-slate-900">
                      {agent.agentId}. {agent.name}
                    </p>
                    <div className="flex items-center gap-1.5">
                      {typeof agent.durationMs === 'number' && (
                        <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                          {(agent.durationMs / 1000).toFixed(1)}s
                        </span>
                      )}
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${meta.badge}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{agent.message}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-4 text-center text-[11px] text-slate-500">
        Statuses update directly as each backend task starts, finishes, fails, or is skipped. No
        simulated timers or synthetic progress percentages are used.
      </p>
    </div>
  );
}
