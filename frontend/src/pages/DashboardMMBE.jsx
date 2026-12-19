import React, { useEffect, useState, useCallback, useMemo } from 'react';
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
import {
  Gem,
  Layers,
  Factory,
  Store,
  Search,
  AlertTriangle,
  ShieldCheck,
  PackagePlus,
  Send,
  ClipboardCheck,
  Calendar,
} from 'lucide-react';
import { api, formatNum, formatFixed } from '../services/api';
import { CategoryBadge, KaratBadge } from '../components/Badges';
import InfoTip from '../components/InfoTip';

export default function DashboardMMBE({
  onNotify,
  refreshKey,
  allowedTcodes = [],
  onQuickNavigate,
  userName = 'Pengguna',
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [search, setSearch] = useState('');

  const todayFormatted = useMemo(
    () =>
      new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date()),
    []
  );

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getDashboard({ category, location, search });
      setData(res);
    } catch (err) {
      onNotify?.('error', err.message || 'Gagal memuat ringkasan stok');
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

  const canMigo = allowedTcodes.includes('MIGO');
  const canLt01 = allowedTcodes.includes('LT01');

  return (
    <div className="space-y-5">
      {/* 1. Compact Header Banner (~80px) with Midnight Navy Dark Overlay (#0B1221/85) */}
      <div className="relative overflow-hidden rounded-xl border border-slate-800/40 shadow-card">
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-right"
          style={{
            backgroundImage: "url('/images/jewelry-bg.jpg'), url('/images/diamond-facet.svg')",
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-[#0B1221]/85" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#E5C068]/70 via-[#E5C068]/20 to-transparent" />

        <div className="relative z-10 flex min-h-[80px] flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">
              Halo, {userName}
            </h2>
            <div className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1]">
              <Calendar className="h-3.5 w-3.5 text-[#F3D27A]" />
              <span>{todayFormatted}</span>
            </div>
          </div>

          {(canMigo || canLt01) && (
            <div className="flex flex-wrap items-center gap-2.5">
              {canMigo && (
                <>
                  <button
                    type="button"
                    onClick={() => onQuickNavigate?.('MIGO', 'GR')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-bold text-[#0F172A] shadow-sm transition-all duration-150 hover:bg-slate-100 hover:-translate-y-0.5 active:scale-[0.97]"
                  >
                    <PackagePlus className="h-3.5 w-3.5 text-[#0F172A]" />
                    <span>+ Barang Masuk</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onQuickNavigate?.('MIGO', 'FAST_SPK')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#B45309] px-3.5 text-xs font-bold text-white shadow-sm transition-all duration-150 hover:bg-[#92400E] hover:-translate-y-0.5 active:scale-[0.97]"
                  >
                    <Send className="h-3.5 w-3.5 text-white" />
                    <span>Keluarkan ke SPK</span>
                  </button>
                </>
              )}

              {canLt01 && (
                <button
                  type="button"
                  onClick={() => onQuickNavigate?.('LT01', 'WAREHOUSE_UNSURVEYED')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/40 bg-white/15 px-3.5 text-xs font-bold text-white transition-all duration-150 hover:bg-white/25 hover:-translate-y-0.5 active:scale-[0.97]"
                >
                  <ClipboardCheck className="h-3.5 w-3.5 text-[#F3D27A]" />
                  <span>Cek Opname</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 2. High-Contrast Saldo Emas Strip */}
      <div className="card-panel flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#F59E0B]/50 bg-[#FEF3C7] text-[#92400E]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold text-[#0F172A]">Saldo Emas</span>
          <InfoTip text="Perbandingan berat logam mulia di Brankas Gudang dan di Produksi SPK (Gram)." />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {goldBalances.map((item) => (
            <div
              key={item.karat_spec}
              className="flex items-center gap-2 rounded-xl border border-[#F59E0B]/50 bg-[#FEF3C7]/75 px-3 py-1.5 text-xs"
            >
              <KaratBadge karat={item.karat_spec} />
              <span className="font-mono font-bold text-[#1E3A5F] tabular-nums">
                {formatFixed(item.vault_gram)}g
              </span>
              <span className="text-[11px] font-semibold text-[#475569]">Gudang</span>
              <span className="font-bold text-[#475569]">·</span>
              <span className="font-mono font-bold text-[#92400E] tabular-nums">
                {formatFixed(item.spk_gram)}g
              </span>
              <span className="text-[11px] font-semibold text-[#475569]">SPK</span>
            </div>
          ))}

          {Number(kpis.total_shrinkage_gram) > 0 && (
            <span className="rounded-xl border border-[#F97316]/40 bg-[#FFEDD5] px-3 py-1.5 font-mono text-xs font-bold text-[#9A3412] tabular-nums">
              Susut {formatFixed(kpis.total_shrinkage_gram, 2)}g
            </span>
          )}
        </div>
      </div>

      {/* 3. 4 Clean High-Contrast KPI Cards */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Logam Mulia</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#92400E]">
              <Gem className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
              {formatNum(kpis.total_metal_gram)}
            </span>
            <span className="text-xs font-bold text-[#92400E]">Gram</span>
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Lot Aktif</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8EEF6] text-[#1E3A5F]">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
              {formatNum(kpis.active_lots, 0)}
            </span>
            <span className="text-xs font-semibold text-[#475569]">Lot</span>
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Di Produksi</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFEDD5] text-[#9A3412]">
              <Factory className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
              {formatNum(kpis.in_spk_qty)}
            </span>
            <span className="text-xs font-bold text-[#9A3412]">{kpis.in_spk_lots || 0} Lot</span>
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Siap Jual</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#065F46]">
              <Store className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
              {formatNum(kpis.ready_sell_qty)}
            </span>
            <span className="text-xs font-bold text-[#065F46]">
              Gram · {formatNum(kpis.ready_sell_pcs, 0)} Pcs
            </span>
          </div>
        </div>
      </div>

      {/* 4. Midnight Navy + Warm Gold + Slate Blue Recharts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card-panel p-5 lg:col-span-2">
          <div className="mb-4 flex items-center gap-1.5">
            <h2 className="text-sm font-bold text-[#0F172A]">Stok per Kelompok Barang</h2>
            <InfoTip text="Perbandingan stok saat ini berdasarkan kelompok barang dan lokasi penyimpanan." />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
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
                <Bar dataKey="GUDANG_UTAMA" name="Gudang" fill="#1E3A5F" radius={[6, 6, 0, 0]} />
                <Bar dataKey="PRODUKSI_SPK" name="Produksi (SPK)" fill="#C8922A" radius={[6, 6, 0, 0]} />
                <Bar dataKey="CABANG_MARKETING" name="Cabang" fill="#64748B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-panel flex flex-col justify-between p-5">
          <h2 className="text-sm font-bold text-[#0F172A]">Sebaran Lokasi</h2>
          <div className="my-5 space-y-4">
            {locData.map((loc) => {
              const totalAll = locData.reduce((acc, item) => acc + item.total_qty, 0) || 1;
              const pct = Math.round((loc.total_qty / totalAll) * 100);
              const barColor =
                loc.location === 'GUDANG_UTAMA'
                  ? 'bg-[#1E3A5F]'
                  : loc.location === 'PRODUKSI_SPK'
                  ? 'bg-[#C8922A]'
                  : 'bg-[#64748B]';
              return (
                <div key={loc.location}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0F172A]">{loc.label}</span>
                    <span className="font-mono font-semibold text-[#475569] tabular-nums">
                      {formatNum(loc.total_qty)} · {pct}%
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="text-right font-mono text-xs font-semibold text-[#475569]">
            Total {kpis.active_lots || 0} lot aktif
          </div>
        </div>
      </div>

      {/* 5. High-Contrast Stock Summary Table */}
      <div className="card-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE1E8] px-5 py-4">
          <h2 className="text-sm font-bold text-[#0F172A]">Ringkasan Stok Barang</h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 text-[#475569]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari barang..."
                className="input-field h-9 w-48 pl-9 text-xs"
              />
            </div>

            <div className="inline-flex rounded-xl border border-[#CBD5E1] bg-[#EEF0F4] p-0.5 text-xs">
              {['', 'RM', 'SC', 'FG'].map((cat) => (
                <button
                  key={cat || 'ALL'}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                    category === cat
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#1E293B] hover:bg-white'
                  }`}
                >
                  {cat || 'Semua'}
                </button>
              ))}
            </div>

            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="input-field h-9 w-40 py-0 text-xs"
            >
              <option value="">Semua Lokasi</option>
              <option value="GUDANG_UTAMA">Gudang</option>
              <option value="PRODUKSI_SPK">Produksi (SPK)</option>
              <option value="CABANG_MARKETING">Cabang</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#DCE1E8] bg-[#EEF0F4]/90 text-xs font-bold uppercase tracking-wide text-[#475569]">
              <tr>
                <th className="px-5 py-3.5">Kode</th>
                <th className="px-4 py-3.5">Nama Barang</th>
                <th className="px-3 py-3.5">Kategori</th>
                <th className="px-3 py-3.5">Kadar</th>
                <th className="px-3 py-3.5 text-right">Gudang</th>
                <th className="px-3 py-3.5 text-right">Produksi</th>
                <th className="px-3 py-3.5 text-right">Cabang</th>
                <th className="px-4 py-3.5 text-right">Total Stok</th>
                <th className="px-5 py-3.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE1E8]/70">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-sm font-medium text-[#475569]">
                    {loading ? 'Memuat data...' : 'Tidak ada barang ditemukan'}
                  </td>
                </tr>
              ) : (
                rows.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-[#EEF0F4]/55">
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#1E3A5F]">
                      {item.material_code}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[#0F172A]">{item.name}</td>
                    <td className="px-3 py-3.5">
                      <CategoryBadge category={item.category} />
                    </td>
                    <td className="px-3 py-3.5">
                      <KaratBadge karat={item.karat_spec} />
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs font-medium tabular-nums text-[#0F172A]">
                      {formatFixed(item.gudang_qty)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-[#92400E]">
                      {formatFixed(item.produksi_qty)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-[#065F46]">
                      {formatFixed(item.marketing_qty)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <span className="font-bold text-[#0F172A]">
                        {formatFixed(item.total_base)} {item.base_uom}
                      </span>
                      <span className="mx-1.5 text-[#475569]">|</span>
                      <span className="font-medium text-[#475569]">
                        {formatNum(item.total_alt)} {item.alt_uom}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      {item.below_min_stock ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#EF4444]/40 bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-semibold text-[#991B1B]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Menipis
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-[#10B981]/40 bg-[#D1FAE5] px-2.5 py-0.5 text-xs font-semibold text-[#065F46]">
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
