import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function Toast({ toast, onClose }) {
  if (!toast) return null;

  const styles = {
    success: {
      wrap: 'border-[#10B981]/50 bg-[#D1FAE5] text-[#065F46]',
      icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-[#065F46]" />,
    },
    error: {
      wrap: 'border-[#EF4444]/50 bg-[#FEE2E2] text-[#991B1B]',
      icon: <AlertCircle className="h-4 w-4 shrink-0 text-[#991B1B]" />,
    },
    info: {
      wrap: 'border-[#1E3A5F]/30 bg-[#E8EEF6] text-[#1E3A5F]',
      icon: <Info className="h-4 w-4 shrink-0 text-[#1E3A5F]" />,
    },
  };

  const cfg = styles[toast.type] || styles.info;

  return (
    <div className="no-print fixed bottom-5 right-5 z-50 max-w-sm animate-toast">
      <div className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 shadow-md ${cfg.wrap}`}>
        <div className="mt-0.5">{cfg.icon}</div>
        <div className="flex-1 text-sm font-semibold leading-snug">{toast.message}</div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-0.5 text-current transition hover:bg-black/10"
          aria-label="Tutup notifikasi"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
