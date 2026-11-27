import { useState } from 'react';
import { HelpCircle } from 'lucide-react';

export default function InfoTooltip({ text, title }) {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-label={title || 'Metric definition'}
        className="text-slate-400 hover:text-indigo-600 focus:outline-none ml-1"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-60 rounded-lg bg-slate-900 px-3 py-2 text-xs text-white shadow-lg z-40 pointer-events-none leading-relaxed"
        >
          {title && <span className="block font-semibold text-indigo-300 mb-0.5">{title}</span>}
          {text}
        </span>
      )}
    </span>
  );
}
