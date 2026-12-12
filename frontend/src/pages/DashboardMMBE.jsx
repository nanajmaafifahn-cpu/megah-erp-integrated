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
import { Gem, Layers, Factory, Store, Search, AlertTriangle, ShieldCheck } from 'lucide-react';
import { api, formatNum, formatFixed } from '../services/api';
import { CategoryBadge, KaratBadge } from '../components/Badges';
import InfoTip from '../components/InfoTip';

export default function DashboardMMBE({ onNotify, refreshKey }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [search, setSearch] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getDashboard({ category, location, search });
      setData(res);
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [category, location, search, onNotify]);

  useEffect(() => {
    fetchData();
  }, [fetchData, refreshKey]);

  const kpis = data?.kpis || {};
  const goldBalances = data?.goldBalanceByKarat || [];
  const chartData = data?.bySimilarityGroup || [];
  const locData = data?.byLocation || [];
  const rows = data?.stockOverview || [];

  return (
    <div className="space-y-5">
      {/* Compact 1-Row Gold Balance Strip */}
      <div className="card-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-amber-600" />
          <span className="text-xs font-bold text-[#0F294A]">Saldo Emas</span>
          <InfoTip text="Perbandingan berat logam mulia di Brankas Gudang vs Produksi SPK (Gram)." />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {goldBalances.map((item) => (
            <div
              key={item.karat_spec}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs"
            >
              <KaratBadge karat={item.karat_spec} />
              <span className="font-mono font-semibold text-[#0F294A] tabular-nums">
                {formatFixed(item.vault_gram)}g
              </span>
              <span className="text-[10px] text-slate-400">Gudang</span>
              <span className="text-slate-300">/</span>
              <span className="font-mono font-semibold text-amber-700 tabular-nums">
                {formatFixed(item.spk_gram)}g
              </span>
              <span className="text-[10px] text-slate-400">SPK</span>
            </div>
          ))}

          {Number(kpis.total_shrinkage_gram) > 0 && (
            <span className="rounded-lg bg-amber-50 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200/80 tabular-nums">
              Susut {formatFixed(kpis.total_shrinkage_gram, 2)}g
            </span>
          )}
        </div>
      </div>

      {/* 4 KPI Cards (Max 3 elements each: Label, Value, Unit) */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="card-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Logam Mulia</span>
            <Gem className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatNum(kpis.total_metal_gram)}
            </span>
            <span className="text-xs font-medium text-amber-700">Gram</span>
          </div>
        </div>

        <div className="card-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Lot Aktif</span>
            <Layers className="h-4 w-4 text-[#0F294A]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatNum(kpis.active_lots, 0)}
            </span>
            <span className="text-xs font-medium text-slate-500">Lot</span>
          </div>
        </div>

        <div className="card-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Di Produksi</span>
            <Factory className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatNum(kpis.in_spk_qty)}
            </span>
            <span className="text-xs font-medium text-amber-700">{kpis.in_spk_lots || 0} Lot</span>
          </div>
        </div>

        <div className="card-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Siap Jual</span>
            <Store className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatNum(kpis.ready_sell_qty)}
            </span>
            <span className="text-xs font-medium text-emerald-700">
              Gram · {formatNum(kpis.ready_sell_pcs, 0)} Pcs
            </span>
          </div>
        </div>
      </div>

      {/* Chart & Compact Location Split */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card-panel p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-semibold text-slate-900">Stok per Group</h2>
              <InfoTip text="Perbandingan on-hand stock (Base UOM) berdasarkan Similarity Group dan Lokasi." />
            </div>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="similarity_group"
                  tick={{ fontSize: 11, fill: '#475569' }}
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
                <Bar dataKey="GUDANG_UTAMA" name="Gudang" fill="#0F294A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="PRODUKSI_SPK" name="SPK" fill="#D97706" radius={[4, 4, 0, 0]} />
                <Bar dataKey="CABANG_MARKETING" name="Cabang" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-panel flex flex-col justify-between p-5">
          <h2 className="text-sm font-semibold text-slate-900">Distribusi Lokasi</h2>
          <div className="my-4 space-y-3.5">
            {locData.map((loc) => {
              const totalAll = locData.reduce((acc, item) => acc + item.total_qty, 0) || 1;
              const pct = Math.round((loc.total_qty / totalAll) * 100);
              const barColor =
                loc.location === 'GUDANG_UTAMA'
                  ? 'bg-[#0F294A]'
                  : loc.location === 'PRODUKSI_SPK'
                  ? 'bg-amber-500'
                  : 'bg-emerald-500';
              return (
                <div key={loc.location}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{loc.label}</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatNum(loc.total_qty)} · {pct}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="text-right font-mono text-[11px] text-slate-400">
            {kpis.active_lots || 0} lot total
          </div>
        </div>
      </div>

      {/* Stock Overview Table */}
      <div className="card-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">Ringkasan Stok</h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari material..."
                className="input-field h-8 w-44 pl-8 text-xs"
              />
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              {['', 'RM', 'SC', 'FG'].map((cat) => (
                <button
                  key={cat || 'ALL'}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    category === cat ? 'bg-[#0F294A] text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat || 'Semua'}
                </button>
              ))}
            </div>

            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="input-field h-8 w-36 py-0 text-xs"
            >
              <option value="">Semua Lokasi</option>
              <option value="GUDANG_UTAMA">Gudang</option>
              <option value="PRODUKSI_SPK">SPK</option>
              <option value="CABANG_MARKETING">Cabang</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Kode</th>
                <th className="px-4 py-3">Material</th>
                <th className="px-3 py-3">Kat.</th>
                <th className="px-3 py-3">Karat</th>
                <th className="px-3 py-3 text-right">Gudang</th>
                <th className="px-3 py-3 text-right">SPK</th>
                <th className="px-3 py-3 text-right">Cabang</th>
                <th className="px-4 py-3 text-right">Stok (Dual UOM)</th>
                <th className="px-5 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-slate-400">
                    {loading ? 'Memuat...' : 'Tidak ada data'}
                  </td>
                </tr>
              ) : (
                rows.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-slate-50/90">
                    <td className="px-5 py-3.5 font-mono font-semibold text-[#0F294A]">
                      {item.material_code}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-900">{item.name}</td>
                    <td className="px-3 py-3.5">
                      <CategoryBadge category={item.category} />
                    </td>
                    <td className="px-3 py-3.5">
                      <KaratBadge karat={item.karat_spec} />
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-700">
                      {formatFixed(item.gudang_qty)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono tabular-nums text-amber-700">
                      {formatFixed(item.produksi_qty)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono tabular-nums text-emerald-700">
                      {formatFixed(item.marketing_qty)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-slate-900">
                        {formatFixed(item.total_base)} {item.base_uom}
                      </span>
                      <span className="mx-1.5 text-slate-300">|</span>
                      <span className="text-slate-500">
                        {formatNum(item.total_alt)} {item.alt_uom}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      {item.below_min_stock ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          <AlertTriangle className="h-3 w-3" />
                          Low
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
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
