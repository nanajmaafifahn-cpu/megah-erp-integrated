import React from 'react';
import { HelpCircle } from 'lucide-react';

export default function InfoTip({ text }) {
  if (!text) return null;
  return (
    <span className="group relative inline-flex items-center">
      <HelpCircle className="h-4 w-4 cursor-help text-[#94A3B8] transition-colors group-hover:text-[#0F766E]" />
      <span className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 w-56 -translate-x-1/2 rounded-xl bg-[#1E293B] px-3 py-2 text-xs font-normal leading-snug text-white opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100">
        {text}
      </span>
    </span>
  );
}
