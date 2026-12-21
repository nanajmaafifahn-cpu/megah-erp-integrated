import React from 'react';

export function CategoryBadge({ category }) {
  const styles = {
    RM: 'bg-[#E2E8F0] text-[#1E293B] border-[#CBD5E1]',
    SC: 'bg-[#E8EEF6] text-[#1E3A5F] border-[#1E3A5F]/25',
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

export function metalClass(karat) {
  if (/perak|silver|925/i.test(karat)) return 'metal silver';
  if (/18K/i.test(karat)) return 'metal warm-gold';
  return /[0-9]+K|emas|gold/i.test(karat) ? 'metal' : '';
}

export function KaratBadge({ karat }) {
  const isGold = /24K|22K|18K|17K|16K|Emas/i.test(karat || '');
  const cls = isGold
    ? 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/50'
    : 'bg-[#E2E8F0] text-[#1E293B] border-[#CBD5E1]';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap purity ${cls} ${metalClass(karat)}`}
    >
      {isGold && <span className="h-1.5 w-1.5 rounded-full bg-[#B45309]" />}
      {karat}
    </span>
  );
}

export function LotStatusBadge({ status }) {
  const map = {
    SURVEYED_WAREHOUSE: {
      label: 'In warehouse',
      cls: 'bg-[#E8EEF6] text-[#1E3A5F] border-[#1E3A5F]/25',
      dot: 'bg-[#1E3A5F]',
    },
    IN_SPK: {
      label: 'In production',
      cls: 'bg-[#FFEDD5] text-[#9A3412] border-[#F97316]/40',
      dot: 'bg-[#C2410C]',
    },
    READY_TO_SELL: {
      label: 'Ready for sale',
      cls: 'bg-[#D1FAE5] text-[#065F46] border-[#10B981]/40',
      dot: 'bg-[#047857]',
    },
    SOLD: {
      label: 'Sold',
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
    GUDANG_UTAMA: { label: 'Warehouse', cls: 'text-[#1E3A5F] bg-[#E8EEF6] border-[#1E3A5F]/25' },
    PRODUKSI_SPK: { label: 'Production', cls: 'text-[#9A3412] bg-[#FFEDD5] border-[#F97316]/35' },
    CABANG_MARKETING: { label: 'Branch', cls: 'text-[#065F46] bg-[#D1FAE5] border-[#10B981]/35' },
    VENDOR: { label: 'Supplier', cls: 'text-[#1E293B] bg-[#E2E8F0] border-[#CBD5E1]' },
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
    GR_PO: { label: 'PO receipt', cls: 'bg-[#E8EEF6] text-[#1E3A5F] border-[#1E3A5F]/25' },
    GI_SPK: { label: 'SPK issue', cls: 'bg-[#FFEDD5] text-[#9A3412] border-[#F97316]/40' },
    GR_FG: { label: 'Finished goods', cls: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/50' },
    TRANSFER_MKT: { label: 'Branch transfer', cls: 'bg-[#D1FAE5] text-[#065F46] border-[#10B981]/40' },
    SALES_OUT: { label: 'Sold', cls: 'bg-[#FEE2E2] text-[#991B1B] border-[#EF4444]/40' },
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
        Checked
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EF4444]/40 bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-semibold text-[#991B1B] whitespace-nowrap">
      <span className="h-1.5 w-1.5 rounded-full bg-[#B91C1C]" />
      Unchecked
    </span>
  );
}

