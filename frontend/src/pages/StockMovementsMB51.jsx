import MaterialsHeader from '../components/MaterialsHeader';
import React, { useEffect, useState, useCallback } from 'react';
import { Search, ArrowRight, Scale } from 'lucide-react';
import { api, formatNum, formatFixed } from '../services/api';
import { CategoryBadge, LocationBadge, MovementTypeBadge } from '../components/Badges';

export default function StockMovementsMB51({ onNotify, refreshKey }) {
  const [movements, setMovements] = useState([]);
  const [summary, setSummary] = useState([]);
  const [loading, setLoading] = useState(true);
  const [movementType, setMovementType] = useState('');
  const [search, setSearch] = useState('');

  const fetchMovements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getMovements({ movement_type: movementType, search });
      setMovements(res.movements || []);
      setSummary(res.summary || []);
    } catch (err) {
      onNotify?.('error', err.message || 'Could not load stock movements');
    } finally {
      setLoading(false);
    }
  }, [movementType, search, onNotify]);

  useEffect(() => {
    fetchMovements();
  }, [fetchMovements, refreshKey]);

  const getCount = (type) => summary.find((s) => s.movement_type === type)?.count || 0;

  return (
    <div className="mm-page space-y-5">
      <MaterialsHeader title="Stock movements"
        description="Review receipts, issues and transfers by document or lot."
        count={movements.length} loading={loading}
        onReset={(movementType || search) ? () => { setMovementType(''); setSearch(''); } : undefined} />
      <div className="card-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mm-search relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
            <input
              type="text"
              aria-label="Search stock movements" value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Document, lot or reference"
              className="input-field h-9 w-56 pl-9 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: '', label: 'All' },
              { key: 'GR_PO', label: `PO receipt (${getCount('GR_PO')})` },
              { key: 'GI_SPK', label: `SPK issue (${getCount('GI_SPK')})` },
              { key: 'GR_FG', label: `Finished goods (${getCount('GR_FG')})` },
              { key: 'TRANSFER_MKT', label: `Branch transfer (${getCount('TRANSFER_MKT')})` },
              { key: 'SALES_OUT', label: `Sold (${getCount('SALES_OUT')})` },
            ].map((item) => (
              <button
                key={item.key || 'ALL'}
                type="button"
                aria-pressed={movementType === item.key} onClick={() => setMovementType(item.key)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-[0.97] ${
                  movementType === item.key
                    ? 'border-[#0F172A] bg-[#0F172A] text-white shadow-xs'
                    : 'border-[#DCE1E8] bg-white text-[#475569] hover:bg-[#EEF0F4]/75 hover:text-[#0F172A]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>


      </div>

      <div className="card-panel overflow-hidden">
        <div className="mm-table" tabIndex={0} role="region" aria-label="Stock movements table">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#DCE1E8] bg-[#EEF0F4] text-xs font-bold uppercase tracking-wide text-[#475569]">
              <tr>
                <th className="px-5 py-3.5">Document</th>
                <th className="px-3 py-3.5">Date and time</th>
                <th className="px-3 py-3.5">Type</th>
                <th className="px-3 py-3.5">Lot ID</th>
                <th className="px-4 py-3.5">Material name</th>
                <th className="px-3 py-3.5 text-right">Quantity</th>
                <th className="px-4 py-3.5">Movement</th>
                <th className="px-5 py-3.5">Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE1E8]/60">
              {movements.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-sm text-[#475569]">
                    {loading ? 'Loading…' : 'No matching stock movements'}
                  </td>
                </tr>
              ) : (
                movements.map((mv) => (
                  <tr key={mv.doc_number} className="transition-colors hover:bg-[#EEF0F4]/75">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#1E3A5F]">
                      {mv.doc_number}
                    </td>
                    <td className="px-3 py-3.5 font-mono text-xs text-[#475569] whitespace-nowrap">
                      {mv.created_at}
                    </td>
                    <td className="px-3 py-3.5">
                      <MovementTypeBadge type={mv.movement_type} />
                    </td>
                    <td className="px-3 py-3.5 font-mono text-xs text-[#0F172A]">
                      {mv.serial_number}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <CategoryBadge category={mv.category} />
                        <span className="font-medium text-[#0F172A]">{mv.material_name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-[#0F172A]">
                        {formatFixed(mv.qty_base)} {mv.base_uom}
                      </span>
                      <span className="mx-1.5 text-[#475569]">|</span>
                      <span className="text-[#475569]">
                        {formatNum(mv.qty_alt)} {mv.alt_uom}
                      </span>
                      {Number(mv.shrinkage_gram) > 0 && (
                        <span
                          title="Production gold loss"
                          className="ml-2 inline-flex items-center gap-0.5 rounded-md border border-[#F59E0B]/50 bg-[#FEF3C7] px-1.5 py-0.5 text-[11px] font-semibold text-[#92400E]"
                        >
                          <Scale className="h-3 w-3" />-{formatFixed(mv.shrinkage_gram, 2)}g
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5 whitespace-nowrap">
                        <LocationBadge location={mv.from_location} />
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#475569]" />
                        <LocationBadge location={mv.to_location} />
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#475569]">
                      {mv.reference_doc || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

