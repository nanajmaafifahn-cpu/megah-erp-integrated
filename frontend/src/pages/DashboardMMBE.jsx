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
      {/* 1. Compact Header Banner (~84px) with Jewelry Image & Gradient Overlay */}
      <div className="relative overflow-hidden rounded-2xl border border-[#14292C]/15 shadow-card">
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-right"
          style={{
            backgroundImage: "url('/images/jewelry-bg.jpg'), url('/images/diamond-facet.svg')",
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#14292C]/92 via-[#153638]/86 to-[#0F766E]/75" />

        <div className="relative z-10 flex min-h-[84px] flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#FAF8F5]">
              Halo, {userName}
            </h2>
            <div className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-teal-100/85">
              <Calendar className="h-3.5 w-3.5 text-amber-300/90" />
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
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FAF8F5] px-3.5 text-xs font-semibold text-[#14292C] shadow-xs transition-all duration-150 hover:bg-white hover:-translate-y-0.5 active:scale-[0.97]"
                  >
                    <PackagePlus className="h-3.5 w-3.5 text-[#0F766E]" />
                    <span>+ Barang Masuk</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onQuickNavigate?.('MIGO', 'FAST_SPK')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#B45309] px-3.5 text-xs font-semibold text-white shadow-xs transition-all duration-150 hover:bg-[#92400E] hover:-translate-y-0.5 active:scale-[0.97]"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Keluarkan ke SPK</span>
                  </button>
                </>
              )}

              {canLt01 && (
                <button
                  type="button"
                  onClick={() => onQuickNavigate?.('LT01', 'WAREHOUSE_UNSURVEYED')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 text-xs font-semibold text-[#FAF8F5] backdrop-blur-xs transition-all duration-150 hover:bg-white/20 hover:-translate-y-0.5 active:scale-[0.97]"
                >
                  <ClipboardCheck className="h-3.5 w-3.5 text-amber-300" />
                  <span>Cek Opname</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 2. Compact Saldo Emas Strip */}
      <div className="card-panel flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold text-[#1E293B]">Saldo Emas</span>
          <InfoTip text="Perbandingan berat logam mulia di Brankas Gudang dan di Produksi SPK (Gram)." />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {goldBalances.map((item) => (
            <div
              key={item.karat_spec}
              className="flex items-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/70 px-3 py-1.5 text-xs"
            >
              <KaratBadge karat={item.karat_spec} />
              <span className="font-mono font-semibold text-[#0F766E] tabular-nums">
                {formatFixed(item.vault_gram)}g
              </span>
              <span className="text-[11px] text-[#64748B]">Gudang</span>
              <span className="text-[#CBD5E1]">·</span>
              <span className="font-mono font-semibold text-[#B45309] tabular-nums">
                {formatFixed(item.spk_gram)}g
              </span>
              <span className="text-[11px] text-[#64748B]">SPK</span>
            </div>
          ))}

          {Number(kpis.total_shrinkage_gram) > 0 && (
            <span className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-3 py-1.5 font-mono text-xs font-semibold text-[#C2410C] tabular-nums">
              Susut {formatFixed(kpis.total_shrinkage_gram, 2)}g
            </span>
          )}
        </div>
      </div>

      {/* 3. 4 Clean KPI Cards */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B]">Logam Mulia</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFFBEB] text-[#B45309]">
              <Gem className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#1E293B] tabular-nums">
              {formatNum(kpis.total_metal_gram)}
            </span>
            <span className="text-xs font-semibold text-[#B45309]">Gram</span>
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B]">Lot Aktif</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F0FDFA] text-[#0F766E]">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#1E293B] tabular-nums">
              {formatNum(kpis.active_lots, 0)}
            </span>
            <span className="text-xs font-medium text-[#64748B]">Lot</span>
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B]">Di Produksi</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#C2410C]">
              <Factory className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#1E293B] tabular-nums">
              {formatNum(kpis.in_spk_qty)}
            </span>
            <span className="text-xs font-semibold text-[#C2410C]">{kpis.in_spk_lots || 0} Lot</span>
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B]">Siap Jual</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#047857]">
              <Store className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#1E293B] tabular-nums">
              {formatNum(kpis.ready_sell_qty)}
            </span>
            <span className="text-xs font-semibold text-[#047857]">
              Gram · {formatNum(kpis.ready_sell_pcs, 0)} Pcs
            </span>
          </div>
        </div>
      </div>

      {/* 4. Harmonious Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card-panel p-5 lg:col-span-2">
          <div className="mb-4 flex items-center gap-1.5">
            <h2 className="text-sm font-bold text-[#1E293B]">Stok per Kelompok Barang</h2>
            <InfoTip text="Perbandingan stok saat ini berdasarkan kelompok barang dan lokasi penyimpanan." />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E1D8" vertical={false} />
                <XAxis
                  dataKey="similarity_group"
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={{ stroke: '#DFDBD2' }}
                  tickLine={false}
                />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #DFDBD2',
                    backgroundColor: '#FDFCFA',
                    fontSize: '12px',
                    color: '#1E293B',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar dataKey="GUDANG_UTAMA" name="Gudang" fill="#0D9488" radius={[6, 6, 0, 0]} />
                <Bar dataKey="PRODUKSI_SPK" name="Produksi (SPK)" fill="#D97706" radius={[6, 6, 0, 0]} />
                <Bar dataKey="CABANG_MARKETING" name="Cabang" fill="#64748B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-panel flex flex-col justify-between p-5">
          <h2 className="text-sm font-bold text-[#1E293B]">Sebaran Lokasi</h2>
          <div className="my-5 space-y-4">
            {locData.map((loc) => {
              const totalAll = locData.reduce((acc, item) => acc + item.total_qty, 0) || 1;
              const pct = Math.round((loc.total_qty / totalAll) * 100);
              const barColor =
                loc.location === 'GUDANG_UTAMA'
                  ? 'bg-[#0D9488]'
                  : loc.location === 'PRODUKSI_SPK'
                  ? 'bg-[#D97706]'
                  : 'bg-[#64748B]';
              return (
                <div key={loc.location}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1E293B]">{loc.label}</span>
                    <span className="font-mono font-semibold text-[#64748B] tabular-nums">
                      {formatNum(loc.total_qty)} · {pct}%
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#ECE8DF]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="text-right font-mono text-xs text-[#64748B]">
            Total {kpis.active_lots || 0} lot aktif
          </div>
        </div>
      </div>

      {/* 5. Stock Summary Table */}
      <div className="card-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFDBD2] px-5 py-4">
          <h2 className="text-sm font-bold text-[#1E293B]">Ringkasan Stok Barang</h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari barang..."
                className="input-field h-9 w-48 pl-9 text-xs"
              />
            </div>

            <div className="inline-flex rounded-xl border border-[#DFDBD2] bg-[#F4F1EA] p-0.5 text-xs">
              {['', 'RM', 'SC', 'FG'].map((cat) => (
                <button
                  key={cat || 'ALL'}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                    category === cat
                      ? 'bg-[#0F766E] text-white'
                      : 'text-[#64748B] hover:text-[#1E293B]'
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
            <thead className="border-b border-[#DFDBD2] bg-[#F4F1EA]/80 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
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
            <tbody className="divide-y divide-[#DFDBD2]/60">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-sm text-[#64748B]">
                    {loading ? 'Memuat data...' : 'Tidak ada barang ditemukan'}
                  </td>
                </tr>
              ) : (
                rows.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-[#F4F1EA]/55">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#0F766E]">
                      {item.material_code}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-[#1E293B]">{item.name}</td>
                    <td className="px-3 py-3.5">
                      <CategoryBadge category={item.category} />
                    </td>
                    <td className="px-3 py-3.5">
                      <KaratBadge karat={item.karat_spec} />
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums text-[#1E293B]">
                      {formatFixed(item.gudang_qty)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums text-[#B45309]">
                      {formatFixed(item.produksi_qty)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums text-[#047857]">
                      {formatFixed(item.marketing_qty)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-[#1E293B]">
                        {formatFixed(item.total_base)} {item.base_uom}
                      </span>
                      <span className="mx-1.5 text-[#CBD5E1]">|</span>
                      <span className="text-[#64748B]">
                        {formatNum(item.total_alt)} {item.alt_uom}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      {item.below_min_stock ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-0.5 text-xs font-semibold text-[#B91C1C]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Menipis
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-semibold text-[#047857]">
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
