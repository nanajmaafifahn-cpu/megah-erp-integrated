import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function Toast({ toast, onClose }) {
  if (!toast) return null;

  const styles = {
    success: {
      wrap: 'border-emerald-200 bg-emerald-50 text-emerald-900',
      icon: <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />,
    },
    error: {
      wrap: 'border-rose-200 bg-rose-50 text-rose-900',
      icon: <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />,
    },
    info: {
      wrap: 'border-blue-200 bg-blue-50 text-blue-900',
      icon: <Info className="h-4 w-4 text-blue-600 shrink-0" />,
    },
  };

  const cfg = styles[toast.type] || styles.info;

  return (
    <div className="fixed right-5 top-5 z-50 max-w-sm animate-fade-in">
      <div className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 shadow-lg ${cfg.wrap}`}>
        <div className="mt-0.5">{cfg.icon}</div>
        <div className="flex-1 text-sm font-medium leading-snug">{toast.message}</div>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-0.5 opacity-60 transition hover:opacity-100"
          aria-label="Tutup notifikasi"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
