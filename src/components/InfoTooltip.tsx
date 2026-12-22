import { useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface InfoTooltipProps {
  label: string;
  explanation: string;
}

export function InfoTooltip({ label, explanation }: InfoTooltipProps) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        onBlur={() => setOpen(false)}
        aria-label={`Explain ${label}`}
        aria-expanded={open}
        className="ml-1 inline-flex items-center text-slate-400 transition-colors hover:text-indigo-600 focus-visible:outline-2 focus-visible:outline-indigo-500 rounded"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 z-30 mb-2 w-60 -translate-x-1/2 rounded-xl border border-slate-200 bg-slate-900 px-3 py-2 text-[11px] font-normal normal-case leading-relaxed tracking-normal text-slate-100 shadow-lg"
        >
          <strong className="block font-semibold text-white">{label}</strong>
          {explanation}
        </span>
      )}
    </span>
  );
}
