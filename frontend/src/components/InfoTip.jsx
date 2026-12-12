import React from 'react';
import { HelpCircle } from 'lucide-react';

export default function InfoTip({ text }) {
  if (!text) return null;
  return (
    <span className="group relative inline-flex items-center">
      <HelpCircle className="h-3.5 w-3.5 cursor-help text-slate-400 transition-colors group-hover:text-[#0F294A]" />
      <span className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 w-52 -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-normal leading-snug text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100">
        {text}
      </span>
    </span>
  );
}
