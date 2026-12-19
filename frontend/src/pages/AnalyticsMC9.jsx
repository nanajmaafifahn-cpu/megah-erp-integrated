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
      onNotify?.('error', err.message || 'Gagal memuat perkiraan stok');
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
      {/* 4 High-Contrast KPI Cards */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Kelompok Barang</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0F766E]">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
              {summary.total_groups || 0}
            </span>
            <span className="text-xs font-semibold text-[#475569]">Kelompok</span>
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Stok Aman</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#065F46]">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#065F46] tabular-nums">
              {summary.safe_groups || 0}
            </span>
            <span className="text-xs font-semibold text-[#065F46]">Kelompok</span>
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Perlu Restock</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEE2E2] text-[#991B1B]">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#991B1B] tabular-nums">
              {summary.restock_groups || 0}
            </span>
            <span className="text-xs font-semibold text-[#991B1B]">Kelompok</span>
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Pemakaian SPK</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#92400E]">
              <Factory className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
              {formatFixed(summary.total_gi_spk_usage || 0)}
            </span>
            <span className="text-xs font-semibold text-[#475569]">Satuan Utama</span>
          </div>
        </div>
      </div>

      {/* High-Contrast Recharts BarChart */}
      <div className="card-panel p-5">
        <div className="mb-4 flex items-center gap-1.5">
          <h2 className="text-sm font-bold text-[#0F172A]">Stok Saat Ini vs Perkiraan Kebutuhan</h2>
          <InfoTip text="Perkiraan kebutuhan dihitung dari rata-rata pemakaian SPK ditambah cadangan 15%." />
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
              <Bar dataKey="warehouse_qty_base" name="Stok Gudang" fill="#0D9488" radius={[6, 6, 0, 0]} />
              <Bar dataKey="total_qty_base" name="Total Stok" fill="#64748B" radius={[6, 6, 0, 0]} />
              <Bar dataKey="forecast_qty_base" name="Perkiraan Kebutuhan" fill="#D97706" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* High-Contrast Forecast Table */}
      <div className="card-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFDBD2] px-5 py-4">
          <h2 className="text-sm font-bold text-[#0F172A]">Rekomendasi Pembelian Ulang</h2>

          <div className="inline-flex rounded-xl border border-[#CBD5E1] bg-[#F4F1EA] p-0.5 text-xs">
            {[
              { key: '', label: 'Semua' },
              { key: 'PERLU RESTOCK', label: 'Perlu Restock' },
              { key: 'AMAN', label: 'Aman' },
            ].map((f) => (
              <button
                key={f.key || 'ALL'}
                type="button"
                onClick={() => setStatusFilter(f.key)}
                className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                  statusFilter === f.key
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#1E293B] hover:bg-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#DFDBD2] bg-[#F4F1EA] text-xs font-bold uppercase tracking-wide text-[#475569]">
              <tr>
                <th className="px-5 py-3.5">Kelompok Barang</th>
                <th className="px-4 py-3.5 text-right">Total Stok</th>
                <th className="px-3 py-3.5 text-right">Di Gudang</th>
                <th className="px-3 py-3.5 text-right">Pakai SPK</th>
                <th className="px-3 py-3.5 text-right">Perkiraan</th>
                <th className="px-3 py-3.5 text-right">Batas Min</th>
                <th className="px-5 py-3.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFDBD2]/70">
              {filteredGroups.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm font-medium text-[#475569]">
                    {loading ? 'Memuat data...' : 'Tidak ada data'}
                  </td>
                </tr>
              ) : (
                filteredGroups.map((g) => (
                  <tr key={g.similarity_group} className="transition-colors hover:bg-[#F4F1EA]/60">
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
                    <td className="px-3 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-[#0F766E]">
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
                              ? `Saran beli +${formatFixed(g.suggested_order_base)} ${g.base_uom}`
                              : ''
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-[#EF4444]/40 bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-semibold text-[#991B1B] whitespace-nowrap"
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Perlu Restock
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#10B981]/40 bg-[#D1FAE5] px-2.5 py-0.5 text-xs font-semibold text-[#065F46] whitespace-nowrap">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Aman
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
