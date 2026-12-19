import React from 'react';

export function CategoryBadge({ category }) {
  const styles = {
    RM: 'bg-[#E2E8F0] text-[#1E293B] border-[#CBD5E1]',
    SC: 'bg-[#CCFBF1] text-[#0F766E] border-[#14B8A6]/40',
    FG: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/50',
  };
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wide ${
        styles[category] || 'bg-[#E2E8F0] text-[#1E293B] border-[#CBD5E1]'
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
    ? 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/50'
    : isSilver
    ? 'bg-[#E2E8F0] text-[#1E293B] border-[#CBD5E1]'
    : 'bg-[#E2E8F0] text-[#1E293B] border-[#CBD5E1]';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${cls}`}
    >
      {isGold && <span className="h-1.5 w-1.5 rounded-full bg-[#B45309]" />}
      {karat}
    </span>
  );
}

export function LotStatusBadge({ status }) {
  const map = {
    SURVEYED_WAREHOUSE: {
      label: 'Di Gudang',
      cls: 'bg-[#CCFBF1] text-[#115E59] border-[#14B8A6]/40',
      dot: 'bg-[#0F766E]',
    },
    IN_SPK: {
      label: 'Di Produksi',
      cls: 'bg-[#FFEDD5] text-[#9A3412] border-[#F97316]/40',
      dot: 'bg-[#C2410C]',
    },
    READY_TO_SELL: {
      label: 'Siap Jual',
      cls: 'bg-[#D1FAE5] text-[#065F46] border-[#10B981]/40',
      dot: 'bg-[#047857]',
    },
    SOLD: {
      label: 'Terjual',
      cls: 'bg-[#E2E8F0] text-[#1E293B] border-[#CBD5E1]',
      dot: 'bg-[#475569]',
    },
  };
  const cfg = map[status] || {
    label: status,
    cls: 'bg-[#E2E8F0] text-[#1E293B] border-[#CBD5E1]',
    dot: 'bg-[#475569]',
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
    GUDANG_UTAMA: { label: 'Gudang', cls: 'text-[#115E59] bg-[#CCFBF1] border-[#14B8A6]/35' },
    PRODUKSI_SPK: { label: 'Produksi', cls: 'text-[#9A3412] bg-[#FFEDD5] border-[#F97316]/35' },
    CABANG_MARKETING: { label: 'Cabang', cls: 'text-[#065F46] bg-[#D1FAE5] border-[#10B981]/35' },
    VENDOR: { label: 'Pemasok', cls: 'text-[#1E293B] bg-[#E2E8F0] border-[#CBD5E1]' },
  };
  const cfg = map[location] || {
    label: location,
    cls: 'text-[#1E293B] bg-[#E2E8F0] border-[#CBD5E1]',
  };
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

export function MovementTypeBadge({ type }) {
  const map = {
    GR_PO: { label: 'Masuk PO', cls: 'bg-[#CCFBF1] text-[#115E59] border-[#14B8A6]/40' },
    GI_SPK: { label: 'Keluar SPK', cls: 'bg-[#FFEDD5] text-[#9A3412] border-[#F97316]/40' },
    GR_FG: { label: 'Hasil FG', cls: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/50' },
    TRANSFER_MKT: { label: 'Kirim Cabang', cls: 'bg-[#D1FAE5] text-[#065F46] border-[#10B981]/40' },
    SALES_OUT: { label: 'Terjual', cls: 'bg-[#FEE2E2] text-[#991B1B] border-[#EF4444]/40' },
  };
  const cfg = map[type] || { label: type, cls: 'bg-[#E2E8F0] text-[#1E293B] border-[#CBD5E1]' };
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
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/40 bg-[#D1FAE5] px-2.5 py-0.5 text-xs font-semibold text-[#065F46] whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-[#047857]" />
        Sudah Dicek
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EF4444]/40 bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-semibold text-[#991B1B] whitespace-nowrap">
      <span className="h-1.5 w-1.5 rounded-full bg-[#B91C1C]" />
      Belum Dicek
    </span>
  );
}
