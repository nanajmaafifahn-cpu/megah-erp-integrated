import React from 'react';

export function CategoryBadge({ category }) {
  const styles = {
    RM: 'bg-slate-100 text-slate-700 border-slate-200',
    SC: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    FG: 'bg-amber-50 text-amber-800 border-amber-200',
  };
  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide ${
        styles[category] || 'bg-slate-100 text-slate-600 border-slate-200'
      }`}
    >
      {category}
    </span>
  );
}

export function KaratBadge({ karat }) {
  const isGold = /24K|22K|18K|17K|16K|Emas/i.test(karat || '');
  const isSilver = /Perak|925/i.test(karat || '');
  const cls = isGold
    ? 'bg-amber-50 text-amber-800 border-amber-200'
    : isSilver
    ? 'bg-slate-100 text-slate-700 border-slate-200'
    : 'bg-slate-50 text-slate-500 border-slate-200';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${cls}`}
    >
      {isGold && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
      {karat}
    </span>
  );
}

export function LotStatusBadge({ status }) {
  const map = {
    SURVEYED_WAREHOUSE: {
      label: 'Gudang',
      cls: 'bg-blue-50 text-blue-700 border-blue-200',
      dot: 'bg-blue-600',
    },
    IN_SPK: {
      label: 'Di SPK',
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
      dot: 'bg-amber-500',
    },
    READY_TO_SELL: {
      label: 'Siap Jual',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dot: 'bg-emerald-500',
    },
    SOLD: {
      label: 'Sold',
      cls: 'bg-slate-100 text-slate-500 border-slate-200',
      dot: 'bg-slate-400',
    },
  };
  const cfg = map[status] || {
    label: status,
    cls: 'bg-slate-100 text-slate-600 border-slate-200',
    dot: 'bg-slate-400',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${cfg.cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

export function LocationBadge({ location }) {
  const map = {
    GUDANG_UTAMA: { label: 'Gudang', cls: 'text-slate-700 bg-slate-100' },
    PRODUKSI_SPK: { label: 'SPK', cls: 'text-amber-800 bg-amber-50' },
    CABANG_MARKETING: { label: 'Cabang', cls: 'text-emerald-700 bg-emerald-50' },
    VENDOR: { label: 'Vendor', cls: 'text-slate-500 bg-slate-100' },
  };
  const cfg = map[location] || { label: location, cls: 'text-slate-600 bg-slate-100' };
  return (
    <span className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export function MovementTypeBadge({ type }) {
  const map = {
    GR_PO: { label: 'GR PO', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
    GI_SPK: { label: 'GI SPK', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
    GR_FG: { label: 'GR FG', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    TRANSFER_MKT: { label: 'TRF MKT', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  };
  const cfg = map[type] || { label: type, cls: 'bg-slate-100 text-slate-600 border-slate-200' };
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

export function SurveyStatusBadge({ status }) {
  if (status === 'SURVEYED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Disurvei
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 whitespace-nowrap">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
      Belum
    </span>
  );
}
