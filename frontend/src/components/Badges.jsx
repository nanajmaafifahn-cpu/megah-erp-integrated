import React from 'react';

export function CategoryBadge({ category }) {
  return <span className="material-type" data-type={category}>{category}</span>;
}

export function metalClass(karat) {
  if (/perak|silver|925/i.test(karat)) return 'metal silver';
  if (/18K/i.test(karat)) return 'metal warm-gold';
  return /[0-9]+K|emas|gold/i.test(karat) ? 'metal' : '';
}

export function KaratBadge({ karat }) {
  return <span className={`material-label purity ${metalClass(karat)}`}>{karat}</span>;
}

export function LotStatusBadge({ status }) {
  const map = {
    SURVEYED_WAREHOUSE: ['In warehouse', 'info'],
    IN_SPK: ['In production', 'pending'],
    READY_TO_SELL: ['Ready for sale', 'positive'],
    SOLD: ['Sold', 'neutral'],
  };
  const [label, tone] = map[status] || [status, 'neutral'];
  return <span className={`record-status ${tone}`}>{label}</span>;
}

export function LocationBadge({ location }) {
  const labels = {
    GUDANG_UTAMA: 'Warehouse',
    PRODUKSI_SPK: 'Production',
    CABANG_MARKETING: 'Branch',
    VENDOR: 'Supplier',
  };
  return <span className="material-label">{labels[location] || location}</span>;
}

export function MovementTypeBadge({ type }) {
  const labels = {
    GR_PO: 'PO receipt',
    GI_SPK: 'SPK issue',
    GR_FG: 'Finished goods',
    TRANSFER_MKT: 'Branch transfer',
    SALES_OUT: 'Sold',
  };
  return <span className="material-label">{labels[type] || type}</span>;
}

export function SurveyStatusBadge({ status }) {
  return status === 'SURVEYED' ? (
    <span className="record-status positive">Checked</span>
  ) : (
    <span className="record-status negative">Unchecked</span>
  );
}
