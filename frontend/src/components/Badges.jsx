import React from 'react';

export function CategoryBadge({ category }) {
  const styles = {
    RM: 'bg-slate-100 text-[#475569] border-[#E2E8F0]',
    SC: 'bg-[#F0FDFA] text-[#0F766E] border-[#CCFBF1]',
    FG: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  };
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wide ${
        styles[category] || 'bg-slate-100 text-[#64748B] border-[#E2E8F0]'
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
    ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
    : isSilver
    ? 'bg-[#F6F8FA] text-[#475569] border-[#E2E8F0]'
    : 'bg-slate-50 text-[#64748B] border-[#E2E8F0]';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${cls}`}
    >
      {isGold && <span className="h-1.5 w-1.5 rounded-full bg-[#D97706]" />}
      {karat}
    </span>
  );
}

export function LotStatusBadge({ status }) {
  const map = {
    SURVEYED_WAREHOUSE: {
      label: 'Di Gudang',
      cls: 'bg-[#F0FDFA] text-[#0F766E] border-[#CCFBF1]',
      dot: 'bg-[#0F766E]',
    },
    IN_SPK: {
      label: 'Di Produksi',
      cls: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]',
      dot: 'bg-[#EA580C]',
    },
    READY_TO_SELL: {
      label: 'Siap Jual',
      cls: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
      dot: 'bg-[#059669]',
    },
    SOLD: {
      label: 'Terjual',
      cls: 'bg-[#F6F8FA] text-[#64748B] border-[#E2E8F0]',
      dot: 'bg-[#94A3B8]',
    },
  };
  const cfg = map[status] || {
    label: status,
    cls: 'bg-[#F6F8FA] text-[#64748B] border-[#E2E8F0]',
    dot: 'bg-[#94A3B8]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${cfg.cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

export function LocationBadge({ location }) {
  const map = {
    GUDANG_UTAMA: { label: 'Gudang', cls: 'text-[#0F766E] bg-[#F0FDFA]' },
    PRODUKSI_SPK: { label: 'Produksi', cls: 'text-[#C2410C] bg-[#FFF7ED]' },
    CABANG_MARKETING: { label: 'Cabang', cls: 'text-[#047857] bg-[#ECFDF5]' },
    VENDOR: { label: 'Pemasok', cls: 'text-[#64748B] bg-[#F6F8FA]' },
  };
  const cfg = map[location] || { label: location, cls: 'text-[#475569] bg-[#F6F8FA]' };
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export function MovementTypeBadge({ type }) {
  const map = {
    GR_PO: { label: 'Masuk PO', cls: 'bg-[#F0FDFA] text-[#0F766E] border-[#CCFBF1]' },
    GI_SPK: { label: 'Keluar SPK', cls: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]' },
    GR_FG: { label: 'Hasil FG', cls: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]' },
    TRANSFER_MKT: { label: 'Kirim Cabang', cls: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]' },
    SALES_OUT: { label: 'Terjual', cls: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]' },
  };
  const cfg = map[type] || { label: type, cls: 'bg-[#F6F8FA] text-[#64748B] border-[#E2E8F0]' };
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

export function SurveyStatusBadge({ status }) {
  if (status === 'SURVEYED') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-semibold text-[#047857] whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
        Sudah Dicek
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-0.5 text-xs font-semibold text-[#B91C1C] whitespace-nowrap">
      <span className="h-1.5 w-1.5 rounded-full bg-[#DC2626]" />
      Belum Dicek
    </span>
  );
}
