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
      wrap: 'border-[#14B8A6]/50 bg-[#CCFBF1] text-[#115E59]',
      icon: <Info className="h-4 w-4 shrink-0 text-[#115E59]" />,
    },
  };

  const cfg = styles[toast.type] || styles.info;

  return (
    <div className="no-print fixed bottom-5 right-5 z-50 max-w-sm animate-toast">
      <div className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 shadow-md ${cfg.wrap}`}>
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
