import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function Toast({ toast, onClose }) {
  if (!toast) return null;

  const styles = {
    success: {
      wrap: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]',
      icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-[#047857]" />,
    },
    error: {
      wrap: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
      icon: <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" />,
    },
    info: {
      wrap: 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]',
      icon: <Info className="h-4 w-4 shrink-0 text-[#0F766E]" />,
    },
  };

  const cfg = styles[toast.type] || styles.info;

  return (
    <div className="no-print fixed bottom-5 right-5 z-50 max-w-sm animate-toast">
      <div className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 shadow-md ${cfg.wrap}`}>
        <div className="mt-0.5">{cfg.icon}</div>
        <div className="flex-1 text-sm font-medium leading-snug">{toast.message}</div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-0.5 opacity-60 transition hover:opacity-100"
          aria-label="Tutup notifikasi"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
