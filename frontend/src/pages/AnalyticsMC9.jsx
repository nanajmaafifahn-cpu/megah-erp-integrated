import MaterialsHeader from '../components/MaterialsHeader';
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
      onNotify?.('error', err.message || 'Could not load forecast');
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
    <div className="mm-page space-y-5">
      <MaterialsHeader title="Stock forecast"
        description="Compare available stock with estimated demand by material group." />
      {/* 4 High-Contrast KPI Cards */}
      <div className="inventory-kpis grid gap-3">
        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Material groups</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8EEF6] text-[#1E3A5F]">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
              {summary.total_groups || 0}
            </span>
            <span className="text-xs font-semibold text-[#475569]">groups</span>
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Sufficient stock</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#065F46]">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#065F46] tabular-nums">
              {summary.safe_groups || 0}
            </span>
            <span className="text-xs font-semibold text-[#065F46]">groups</span>
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Reorder</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEE2E2] text-[#991B1B]">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#991B1B] tabular-nums">
              {summary.restock_groups || 0}
            </span>
            <span className="text-xs font-semibold text-[#991B1B]">groups</span>
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">SPK usage</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#92400E]">
              <Factory className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
              {formatFixed(summary.total_gi_spk_usage || 0)}
            </span>
            <span className="text-xs font-semibold text-[#475569]">base units</span>
          </div>
        </div>
      </div>

      {/* High-Contrast Recharts BarChart */}
      <div className="card-panel p-5">
        <div className="mb-4 flex items-center gap-1.5">
          <h2 className="text-sm font-bold text-[#0F172A]">Stock and projected demand</h2>
          <InfoTip text="Estimated demand uses average SPK consumption plus a 15% buffer." />
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={allGroups} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" vertical={false} />
              <XAxis
                dataKey="similarity_group"
                tick={{ fontSize: 12, fill: '#334155', fontWeight: 500 }}
                axisLine={{ stroke: '#CBD5E1' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 12, fill: '#334155', fontWeight: 500 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#FFFFFF',
                  fontSize: '12px',
                  color: '#0F172A',
                }}
                labelStyle={{ color: '#0F172A', fontWeight: 700, marginBottom: '4px' }}
                itemStyle={{ color: '#0F172A', fontWeight: 500 }}
              />
              <Legend
                wrapperStyle={{ fontSize: '12px', paddingTop: '8px', color: '#334155' }}
                formatter={(value) => (
                  <span style={{ color: '#334155', fontWeight: 600 }}>{value}</span>
                )}
              />
              <Bar dataKey="warehouse_qty_base" name="Warehouse stock" fill="#1E3A5F" radius={[6, 6, 0, 0]} />
              <Bar dataKey="total_qty_base" name="Total stock" fill="#64748B" radius={[6, 6, 0, 0]} />
              <Bar dataKey="forecast_qty_base" name="Projected demand" fill="#C8922A" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* High-Contrast Forecast Table */}
      <div className="card-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE1E8] px-5 py-4">
          <h2 className="text-sm font-bold text-[#0F172A]">Reorder recommendations</h2>

          <div className="inline-flex rounded-xl border border-[#CBD5E1] bg-[#EEF0F4] p-0.5 text-xs">
            {[
              { key: '', label: 'All' },
              { key: 'PERLU RESTOCK', label: 'Reorder' },
              { key: 'AMAN', label: 'Sufficient' },
            ].map((f) => (
              <button
                key={f.key || 'ALL'}
                type="button"
                aria-pressed={statusFilter === f.key} onClick={() => setStatusFilter(f.key)}
                className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                  statusFilter === f.key
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#1E293B] hover:bg-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mm-table" tabIndex={0} role="region" aria-label="Stock forecast table">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#DCE1E8] bg-[#EEF0F4] text-xs font-bold uppercase tracking-wide text-[#475569]">
              <tr>
                <th className="px-5 py-3.5">Material group</th>
                <th className="px-4 py-3.5 text-right">Total stock</th>
                <th className="px-3 py-3.5 text-right">In warehouse</th>
                <th className="px-3 py-3.5 text-right">SPK usage</th>
                <th className="px-3 py-3.5 text-right">Forecast</th>
                <th className="px-3 py-3.5 text-right">Minimum</th>
                <th className="px-5 py-3.5 text-center">Status</th>
                <th className="px-4 text-right">Suggested order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE1E8]/70">
              {filteredGroups.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-sm font-medium text-[#475569]">
                    {loading ? 'Loading…' : 'No matching groups'}
                  </td>
                </tr>
              ) : (
                filteredGroups.map((g) => (
                  <tr key={g.similarity_group} className="transition-colors hover:bg-[#EEF0F4]/60">
                    <td className="px-5 py-3.5 font-semibold text-[#0F172A]">
                      {g.similarity_group}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <span className="font-bold text-[#0F172A]">
                        {formatFixed(g.total_qty_base)} {g.base_uom}
                      </span>
                      <span className="mx-1.5 text-[#475569]">|</span>
                      <span className="font-medium text-[#475569]">
                        {formatNum(g.total_qty_alt)} {g.alt_uom}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-[#1E3A5F]">
                      {formatFixed(g.warehouse_qty_base)} {g.base_uom}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs font-medium tabular-nums text-[#475569]">
                      {formatFixed(g.total_gi_spk_base)} {g.base_uom}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs font-bold text-[#92400E] tabular-nums">
                      {formatFixed(g.forecast_qty_base)} {g.base_uom}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs font-medium tabular-nums text-[#475569]">
                      {formatFixed(g.total_min_stock)} {g.base_uom}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      {g.status === 'PERLU RESTOCK' ? (
                        <span
                          title={
                            g.suggested_order_base > 0
                              ? `Suggested order +${formatFixed(g.suggested_order_base)} ${g.base_uom}`
                              : ''
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-[#EF4444]/40 bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-semibold text-[#991B1B] whitespace-nowrap"
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Reorder
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#10B981]/40 bg-[#D1FAE5] px-2.5 py-0.5 text-xs font-semibold text-[#065F46] whitespace-nowrap">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Sufficient
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 text-right font-semibold text-navy-700">
                      {g.status === 'PERLU RESTOCK' && g.suggested_order_base > 0
                        ? formatFixed(g.suggested_order_base) + ' ' + g.base_uom : '—'}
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

