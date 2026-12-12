import React, { useEffect, useState, useCallback } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { CheckCircle2, AlertTriangle, Layers, Factory } from 'lucide-react';
import { api, formatNum, formatFixed } from '../services/api';
import InfoTip from '../components/InfoTip';

export default function AnalyticsMC9({ onNotify, refreshKey }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  const fetchForecast = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getSimilarityForecast();
      setData(res);
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    fetchForecast();
  }, [fetchForecast, refreshKey]);

  const summary = data?.summary || {};
  const allGroups = data?.groups || [];
  const filteredGroups = statusFilter
    ? allGroups.filter((g) => g.status === statusFilter)
    : allGroups;

  return (
    <div className="space-y-5">
      {/* 4 Compact KPI Cards (Max 3 elements each) */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="card-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Group</span>
            <Layers className="h-4 w-4 text-[#0F294A]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {summary.total_groups || 0}
            </span>
            <span className="text-xs text-slate-500">Kelompok</span>
          </div>
        </div>

        <div className="card-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Aman</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-emerald-700 tabular-nums">
              {summary.safe_groups || 0}
            </span>
            <span className="text-xs text-emerald-700">Group</span>
          </div>
        </div>

        <div className="card-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Restock</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-rose-600 tabular-nums">
              {summary.restock_groups || 0}
            </span>
            <span className="text-xs text-rose-600">Group</span>
          </div>
        </div>

        <div className="card-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Pakai SPK</span>
            <Factory className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatFixed(summary.total_gi_spk_usage || 0)}
            </span>
            <span className="text-xs text-slate-500">Base</span>
          </div>
        </div>
      </div>

      {/* BarChart */}
      <div className="card-panel p-5">
        <div className="mb-3 flex items-center gap-1.5">
          <h2 className="text-sm font-semibold text-slate-900">On-Hand vs Forecast</h2>
          <InfoTip text="Forecast dihitung dari rata-rata pemakaian GI_SPK (moving average) + buffer 15%." />
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={allGroups} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="similarity_group"
                tick={{ fontSize: 11, fill: '#334155' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
              <Bar dataKey="warehouse_qty_base" name="Gudang" fill="#0F294A" radius={[4, 4, 0, 0]} />
              <Bar dataKey="total_qty_base" name="On-Hand" fill="#3B82F6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="forecast_qty_base" name="Forecast" fill="#D97706" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Forecast Table */}
      <div className="card-panel overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">Rekomendasi Restock</h2>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {[
              { key: '', label: 'Semua' },
              { key: 'PERLU RESTOCK', label: 'Restock' },
              { key: 'AMAN', label: 'Aman' },
            ].map((f) => (
              <button
                key={f.key || 'ALL'}
                type="button"
                onClick={() => setStatusFilter(f.key)}
                className={`rounded-md px-3 py-1 font-medium transition ${
                  statusFilter === f.key
                    ? 'bg-[#0F294A] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Group</th>
                <th className="px-4 py-3 text-right">Stok (Dual UOM)</th>
                <th className="px-3 py-3 text-right">Gudang</th>
                <th className="px-3 py-3 text-right">Pakai SPK</th>
                <th className="px-3 py-3 text-right">Forecast</th>
                <th className="px-3 py-3 text-right">Min</th>
                <th className="px-5 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredGroups.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                    {loading ? 'Memuat...' : 'Tidak ada data'}
                  </td>
                </tr>
              ) : (
                filteredGroups.map((g) => (
                  <tr key={g.similarity_group} className="transition-colors hover:bg-slate-50/90">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {g.similarity_group}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-slate-900">
                        {formatFixed(g.total_qty_base)} {g.base_uom}
                      </span>
                      <span className="mx-1.5 text-slate-300">|</span>
                      <span className="text-slate-500">
                        {formatNum(g.total_qty_alt)} {g.alt_uom}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-700">
                      {formatFixed(g.warehouse_qty_base)} {g.base_uom}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-700">
                      {formatFixed(g.total_gi_spk_base)} {g.base_uom}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono font-semibold text-amber-800 tabular-nums">
                      {formatFixed(g.forecast_qty_base)} {g.base_uom}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-500">
                      {formatFixed(g.total_min_stock)} {g.base_uom}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      {g.status === 'PERLU RESTOCK' ? (
                        <span
                          title={
                            g.suggested_order_base > 0
                              ? `Saran order +${formatFixed(g.suggested_order_base)} ${g.base_uom}`
                              : ''
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 whitespace-nowrap"
                        >
                          <AlertTriangle className="h-3 w-3" />
                          PERLU RESTOCK
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                          <CheckCircle2 className="h-3 w-3" />
                          AMAN
                        </span>
                      )}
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
