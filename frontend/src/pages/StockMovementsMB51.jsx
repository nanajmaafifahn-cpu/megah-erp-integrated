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
      onNotify?.('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [movementType, search, onNotify]);

  useEffect(() => {
    fetchMovements();
  }, [fetchMovements, refreshKey]);

  const getCount = (type) => summary.find((s) => s.movement_type === type)?.count || 0;

  return (
    <div className="space-y-4">
      <div className="card-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari doc / serial / ref..."
              className="input-field h-8 w-52 pl-8 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: '', label: 'Semua' },
              { key: 'GR_PO', label: `GR PO (${getCount('GR_PO')})` },
              { key: 'GI_SPK', label: `GI SPK (${getCount('GI_SPK')})` },
              { key: 'GR_FG', label: `GR FG (${getCount('GR_FG')})` },
              { key: 'TRANSFER_MKT', label: `TRF (${getCount('TRANSFER_MKT')})` },
            ].map((item) => (
              <button
                key={item.key || 'ALL'}
                type="button"
                onClick={() => setMovementType(item.key)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  movementType === item.key
                    ? 'border-[#0F294A] bg-[#0F294A] text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <span className="font-mono text-xs text-slate-400">{movements.length} doc</span>
      </div>

      <div className="card-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Doc</th>
                <th className="px-3 py-3">Waktu</th>
                <th className="px-3 py-3">Tipe</th>
                <th className="px-3 py-3">Serial</th>
                <th className="px-4 py-3">Material</th>
                <th className="px-3 py-3 text-right">Qty (Dual UOM)</th>
                <th className="px-4 py-3">Alur</th>
                <th className="px-5 py-3">Ref</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-slate-400">
                    {loading ? 'Memuat...' : 'Tidak ada mutasi'}
                  </td>
                </tr>
              ) : (
                movements.map((mv) => (
                  <tr key={mv.doc_number} className="transition-colors hover:bg-slate-50/90">
                    <td className="px-5 py-3.5 font-mono font-semibold text-[#0F294A]">
                      {mv.doc_number}
                    </td>
                    <td className="px-3 py-3.5 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {mv.created_at}
                    </td>
                    <td className="px-3 py-3.5">
                      <MovementTypeBadge type={mv.movement_type} />
                    </td>
                    <td className="px-3 py-3.5 font-mono text-[11px] text-slate-700">
                      {mv.serial_number}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <CategoryBadge category={mv.category} />
                        <span className="font-medium text-slate-900">{mv.material_name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-slate-900">
                        {formatFixed(mv.qty_base)} {mv.base_uom}
                      </span>
                      <span className="mx-1.5 text-slate-300">|</span>
                      <span className="text-slate-500">
                        {formatNum(mv.qty_alt)} {mv.alt_uom}
                      </span>
                      {Number(mv.shrinkage_gram) > 0 && (
                        <span
                          title="Susut produksi"
                          className="ml-2 inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200"
                        >
                          <Scale className="h-2.5 w-2.5" />-{formatFixed(mv.shrinkage_gram, 2)}g
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5 whitespace-nowrap">
                        <LocationBadge location={mv.from_location} />
                        <ArrowRight className="h-3 w-3 shrink-0 text-slate-400" />
                        <LocationBadge location={mv.to_location} />
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-slate-600">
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
