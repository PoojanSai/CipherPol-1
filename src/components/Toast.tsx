import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
}

interface ToastViewportProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastViewport({ toasts, onDismiss }: ToastViewportProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
      aria-live="polite"
      aria-relevant="additions"
    >
      {toasts.map((toast) => {
        const meta =
          toast.tone === 'success'
            ? {
                wrap: 'border-emerald-200 bg-white text-emerald-900',
                iconClass: 'text-emerald-600',
                Icon: CheckCircle2,
              }
            : toast.tone === 'error'
              ? {
                  wrap: 'border-red-200 bg-white text-red-900',
                  iconClass: 'text-red-600',
                  Icon: AlertCircle,
                }
              : {
                  wrap: 'border-indigo-200 bg-white text-slate-900',
                  iconClass: 'text-indigo-600',
                  Icon: Info,
                };
        const Icon = meta.Icon;

        return (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium shadow-lg ${meta.wrap}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${meta.iconClass}`} />
            <span className="flex-1 leading-relaxed">{toast.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
