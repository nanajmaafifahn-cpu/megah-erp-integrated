import React, { useEffect, useState, useCallback } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  TrendingUp,
  Wallet,
  Clock,
  Gem,
  Plus,
  ShoppingCart,
  ArrowUpRight,
} from 'lucide-react';
import { api, formatRp } from '../../services/api';

function StatusPill({ status }) {
  const map = {
    Done: 'bg-[#D1FAE5] text-[#065F46] border-[#10B981]/40',
    'Sales Order': 'bg-[#E8EEF6] text-[#1E3A5F] border-[#1E3A5F]/30',
    Paid: 'bg-[#D1FAE5] text-[#065F46] border-[#10B981]/40',
    Partial: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/50',
    Unpaid: 'bg-[#FEE2E2] text-[#991B1B] border-[#EF4444]/40',
    'Pending Approval': 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/50',
    'Quotation Sent': 'bg-[#E8EEF6] text-[#1E3A5F] border-[#1E3A5F]/25',
    Draft: 'bg-[#E2E8F0] text-[#1E293B] border-[#CBD5E1]',
    Rejected: 'bg-[#FEE2E2] text-[#991B1B] border-[#EF4444]/40',
    Cancelled: 'bg-[#FEE2E2] text-[#991B1B] border-[#EF4444]/40',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${
        map[status] || 'bg-[#E2E8F0] text-[#1E293B] border-[#CBD5E1]'
      }`}
    >
      {status}
    </span>
  );
}

export default function SalesDashboard({ onNotify, refreshKey, onQuickNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getSalesOverview();
      setData(res);
    } catch (err) {
      onNotify?.('error', err.message || 'Gagal memuat dashboard penjualan');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const kpis = data?.kpis || {};
  const byBranch = data?.byBranch || [];
  const byCategory = data?.byCategory || [];
  const recentOrders = data?.recentOrders || [];

  return (
    <div className="space-y-5">
      {/* Compact Header Action Strip */}
      <div className="relative overflow-hidden rounded-xl border border-slate-800/40 shadow-card">
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-right"
          style={{
            backgroundImage: "url('/images/jewelry-bg.jpg'), url('/images/diamond-facet.svg')",
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-[#0B1221]/85" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#E5C068]/70 via-[#E5C068]/20 to-transparent" />

        <div className="relative z-10 flex min-h-[78px] flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">
              Sales Order Management
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[#CBD5E1]">
              Terhubung real-time dengan stok FG Materials Management
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onQuickNavigate?.('VA21')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-bold text-[#0F172A] shadow-sm transition hover:bg-slate-100 active:scale-[0.97]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Buat Quotation</span>
            </button>

            <button
              type="button"
              onClick={() => onQuickNavigate?.('POS1')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#B45309] px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#92400E] active:scale-[0.97]"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>Buka POS Cashier</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Total Omzet</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#92400E]">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-xl font-bold text-[#0F172A] tabular-nums">
            {formatRp(kpis.total_sales_all)}
          </div>
          <div className="mt-1 text-xs font-medium text-[#475569]">
            Hari ini {formatRp(kpis.sales_today)}
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Piutang Terbuka (AR)</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEE2E2] text-[#991B1B]">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-xl font-bold text-[#991B1B] tabular-nums">
            {formatRp(kpis.ar_open)}
          </div>
          <div className="mt-1 text-xs font-medium text-[#475569]">
            {kpis.open_invoices_count || 0} invoice belum lunas
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Menunggu Approval</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFEDD5] text-[#9A3412]">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
              {kpis.pending_approvals || 0}
            </span>
            <span className="text-xs font-semibold text-[#9A3412]">Quotation</span>
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Lot FG Siap Jual (MM)</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#065F46]">
              <Gem className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
              {kpis.ready_fg_lots || 0}
            </span>
            <span className="text-xs font-semibold text-[#065F46]">Lot Aktif</span>
          </div>
        </div>
      </div>

      {/* Charts: Sales by Branch & Category */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card-panel p-5">
          <h3 className="mb-4 text-sm font-bold text-[#0F172A]">Penjualan per Lokasi / Cabang</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byBranch} margin={{ top: 6, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: '#334155', fontWeight: 500 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                  tickFormatter={(v) => `${Math.round(v / 1000000)}jt`}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v) => [formatRp(v), 'Penjualan']}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    borderRadius: '12px',
                    color: '#0F172A',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="total" name="Penjualan" fill="#1E3A5F" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-panel p-5">
          <h3 className="mb-4 text-sm font-bold text-[#0F172A]">Penjualan per Kelompok Produk</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byCategory} margin={{ top: 6, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" vertical={false} />
                <XAxis
                  dataKey="category"
                  tick={{ fontSize: 12, fill: '#334155', fontWeight: 500 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                  tickFormatter={(v) => `${Math.round(v / 1000000)}jt`}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v) => [formatRp(v), 'Omzet']}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    borderRadius: '12px',
                    color: '#0F172A',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="total" name="Omzet" fill="#C8922A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Latest Sales Orders */}
      <div className="card-panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#DCE1E8] px-5 py-4">
          <h3 className="text-sm font-bold text-[#0F172A]">Quotation &amp; Sales Order Terbaru</h3>
          <button
            type="button"
            onClick={() => onQuickNavigate?.('VA01')}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#1E3A5F] hover:underline"
          >
            <span>Lihat Semua</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#DCE1E8] bg-[#EEF0F4] text-xs font-bold uppercase tracking-wide text-[#475569]">
              <tr>
                <th className="px-5 py-3">Nomor</th>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Pelanggan</th>
                <th className="px-4 py-3">Cabang</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3">Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE1E8]/70">
              {recentOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-sm font-medium text-[#475569]">
                    {loading ? 'Memuat data...' : 'Belum ada transaksi'}
                  </td>
                </tr>
              ) : (
                recentOrders.map((o) => (
                  <tr key={o.so_number} className="hover:bg-[#EEF0F4]/55">
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#1E3A5F]">
                      {o.so_number}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#475569]">{o.order_date}</td>
                    <td className="px-4 py-3.5 font-semibold text-[#0F172A]">{o.customer_name}</td>
                    <td className="px-4 py-3.5 text-xs font-medium text-[#475569]">{o.branch_name}</td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-bold text-[#0F172A] tabular-nums">
                      {formatRp(o.total_amount)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusPill status={o.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      {o.invoice_status ? (
                        <StatusPill status={o.invoice_status} />
                      ) : (
                        <span className="text-xs font-medium text-[#475569]">—</span>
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
