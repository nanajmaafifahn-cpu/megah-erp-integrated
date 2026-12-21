import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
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
  userName = 'User',
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lowOnly, setLowOnly] = useState(false);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [search, setSearch] = useState('');

  const todayFormatted = useMemo(
    () =>
      new Intl.DateTimeFormat('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date()),
    []
  );

  const fetchData = useCallback(async () => {
    const requestId = ++latest.current;
    setFailed(false);
    setLoading(true);
    try {
      const res = await api.getDashboard({ category, location, search });
      if (requestId === latest.current) setData(res);
    } catch (err) {
      if (requestId !== latest.current) return;
      setFailed(true);
      onNotify?.('error', err.message || 'Unable to load inventory');
    } finally {
      if (requestId === latest.current) setLoading(false);
    }
  }, [category, location, search, onNotify]);

  useEffect(() => {
    fetchData();
    return () => { latest.current += 1; };
  }, [fetchData, refreshKey]);

  const kpis = data?.kpis || {};
  const goldBalances = data?.goldBalanceByKarat || [];
  const chartData = data?.bySimilarityGroup || [];
  const locData = data?.byLocation || [];
  const stock = data?.stockOverview || [];
  const lowStock = stock.filter((item) => item.below_min_stock);
  const rows = lowOnly ? lowStock : stock;

  const canMigo = allowedTcodes.includes('MIGO');
  const canLt01 = allowedTcodes.includes('LT01');

  return (
    <div className="inventory-overview space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-navy-950">Inventory overview</h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
            {userName} <Calendar size={14} /> {todayFormatted}
          </p>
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
                    <PackagePlus className="h-3.5 w-3.5" />
                    <span>Goods receipt</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onQuickNavigate?.('MIGO', 'FAST_SPK')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#B45309] px-3.5 text-xs font-bold text-white shadow-sm transition-all duration-150 hover:bg-[#92400E] hover:-translate-y-0.5 active:scale-[0.97]"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Issue to SPK</span>
                  </button>
                </>
              )}

              {canLt01 && (
                <button
                  type="button"
                  onClick={() => onQuickNavigate?.('LT01', 'WAREHOUSE_UNSURVEYED')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/40 bg-white/15 px-3.5 text-xs font-bold text-white transition-all duration-150 hover:bg-white/25 hover:-translate-y-0.5 active:scale-[0.97]"
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  <span>Stock check</span>
                </button>
              )}
            </div>
          )}
      </section>
      {failed && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-900">
          {data ? 'Refresh failed. Showing the previous results.' : 'Inventory could not be loaded.'}
          <button className="font-bold underline" onClick={fetchData}>Retry</button>
        </div>
      )}
      {loading && !data && <div role="status" className="rounded-xl bg-white p-8 text-slate-600">Loading inventory…</div>}
      {data && <>
      {/* 3. 4 Clean High-Contrast KPI Cards */}
      <div className="inventory-kpis grid gap-3">
        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Precious metals</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#92400E]">
              <Gem className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
              {formatNum(kpis.total_metal_gram)}
            </span>
            <span className="text-xs font-bold text-[#92400E]">g</span>
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Active lots</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8EEF6] text-[#1E3A5F]">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
              {formatNum(kpis.active_lots, 0)}
            </span>
            <span className="text-xs font-semibold text-[#475569]">lots</span>
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">In production</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFEDD5] text-[#9A3412]">
              <Factory className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
              {formatNum(kpis.in_spk_qty)}
            </span>
            <span className="text-xs font-bold text-[#9A3412]">{kpis.in_spk_lots || 0} lots</span>
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Ready for sale</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#065F46]">
              <Store className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
              {formatNum(kpis.ready_sell_qty)}
            </span>
            <span className="text-xs font-bold text-[#065F46]">
              g · {formatNum(kpis.ready_sell_pcs, 0)} pcs
            </span>
          </div>
        </div>
      </div>

      {/* 2. High-Contrast Gold balance Strip */}
      <div className="card-panel flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#F59E0B]/50 bg-[#FEF3C7] text-[#92400E]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold text-[#0F172A]">Gold balance</span>
          <InfoTip text="Gold held in the vault and assigned to production, in grams." />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {goldBalances.map((item) => (
            <div
              key={item.karat_spec}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
            >
              <KaratBadge karat={item.karat_spec} />
              <span className="font-mono font-bold text-[#1E3A5F] tabular-nums">
                {formatFixed(item.vault_gram)}g
              </span>
              <span className="text-[11px] font-semibold text-[#475569]">Warehouse</span>
              <span className="font-bold text-[#475569]">·</span>
              <span className="font-mono font-bold text-[#92400E] tabular-nums">
                {formatFixed(item.spk_gram)}g
              </span>
              <span className="text-[11px] font-semibold text-[#475569]">SPK</span>
            </div>
          ))}

          {Number(kpis.total_shrinkage_gram) > 0 && (
            <span className="rounded-xl border border-[#F97316]/40 bg-[#FFEDD5] px-3 py-1.5 font-mono text-xs font-bold text-[#9A3412] tabular-nums">
              Loss {formatFixed(kpis.total_shrinkage_gram, 2)}g
            </span>
          )}
        </div>
      </div>

      {/* 4. Midnight Navy + Warm Gold + Slate Blue Recharts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card-panel min-w-0 p-5 lg:col-span-2">
          <div className="mb-4 flex items-center gap-1.5">
            <h2 className="text-sm font-bold text-[#0F172A]">Stock by material group</h2>
            <InfoTip text="Stock by material group and storage location." />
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
                <Bar dataKey="GUDANG_UTAMA" name="Warehouse" fill="#1E3A5F" radius={[6, 6, 0, 0]} />
                <Bar dataKey="PRODUKSI_SPK" name="Production (SPK)" fill="#C8922A" radius={[6, 6, 0, 0]} />
                <Bar dataKey="CABANG_MARKETING" name="Branch" fill="#64748B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-panel flex flex-col justify-between p-5">
          <h2 className="text-sm font-bold text-[#0F172A]">Stock by location</h2>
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
                    <span className="font-semibold text-[#0F172A]">{{ GUDANG_UTAMA: 'Warehouse', PRODUKSI_SPK: 'Production', CABANG_MARKETING: 'Branch' }[loc.location] || loc.label}</span>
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
            Total {kpis.active_lots || 0} active lots
          </div>
        </div>
      </div>

      {/* 5. High-Contrast Stock Summary Table */}
      <div className="card-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE1E8] px-5 py-4">
          <h2 className="text-sm font-bold text-[#0F172A]">Stock overview</h2>

          <div className="flex flex-wrap items-center gap-2">
            <button aria-pressed={lowOnly} onClick={() => setLowOnly(!lowOnly)}
              className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 aria-pressed:bg-amber-900 aria-pressed:text-white">
              <AlertTriangle size={15} /> Low stock ({lowStock.length})
            </button>
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 text-[#475569]" />
              <input
                type="text"
                aria-label="Search materials" value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search materials"
                className="input-field h-9 w-48 pl-9 text-xs"
              />
            </div>

            <div className="inline-flex rounded-xl border border-[#CBD5E1] bg-[#EEF0F4] p-0.5 text-xs">
              {['', 'RM', 'SC', 'FG'].map((cat) => (
                <button
                  key={cat || 'ALL'}
                  type="button"
                  aria-pressed={category === cat} onClick={() => setCategory(cat)}
                  className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                    category === cat
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#1E293B] hover:bg-white'
                  }`}
                >
                  {cat || 'All'}
                </button>
              ))}
            </div>

            <select
              aria-label="Stock location" value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="input-field h-9 w-40 py-0 text-xs"
            >
              <option value="">All locations</option>
              <option value="GUDANG_UTAMA">Warehouse</option>
              <option value="PRODUKSI_SPK">Production (SPK)</option>
              <option value="CABANG_MARKETING">Branch</option>
            </select>
          </div>
        </div>

        <div role="status" className="px-5 py-2 text-xs text-slate-600">
          {loading ? 'Refreshing…' : rows.length + ' results'}
          {(category || location || search || lowOnly) && (
            <button className="ml-3 font-semibold underline" onClick={() => {
              setCategory(''); setLocation(''); setSearch(''); setLowOnly(false);
            }}>Clear filters</button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#DCE1E8] bg-[#EEF0F4]/90 text-xs font-bold uppercase tracking-wide text-[#475569]">
              <tr>
                <th className="px-5 py-3.5">Code</th>
                <th className="px-4 py-3.5">Material</th>
                <th className="px-3 py-3.5">Category</th>
                <th className="px-3 py-3.5">Purity</th>
                <th className="px-3 py-3.5 text-right">Warehouse</th>
                <th className="px-3 py-3.5 text-right">Production</th>
                <th className="px-3 py-3.5 text-right">Branch</th>
                <th className="px-4 py-3.5 text-right">Total stock</th>
                <th className="px-5 py-3.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE1E8]/70">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-sm font-medium text-[#475569]">
                    {loading ? 'Loading…' : 'No matching materials'}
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
                          Low stock
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-[#10B981]/40 bg-[#D1FAE5] px-2.5 py-0.5 text-xs font-semibold text-[#065F46]">
                          In stock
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
      </>}
    </div>
  );
}
