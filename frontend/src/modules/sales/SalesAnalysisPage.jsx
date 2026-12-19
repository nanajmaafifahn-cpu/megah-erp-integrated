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
import { TrendingUp, CheckCircle2, AlertTriangle, CreditCard } from 'lucide-react';
import { api, formatRp } from '../../services/api';

export default function SalesAnalysisPage({ onNotify, refreshKey }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getSalesAnalysis();
      setData(res);
    } catch (err) {
      onNotify?.('error', err.message || 'Gagal memuat analisis penjualan');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleQuickPayFull = async (inv) => {
    setPayingId(inv.invoice_number);
    try {
      const res = await api.paySalesInvoice(inv.invoice_number, {
        amount: inv.balance,
        method: 'Transfer',
      });
      onNotify?.('success', res.message);
      await load();
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setPayingId(null);
    }
  };

  const summary = data?.summary || {};
  const daily = data?.daily || [];
  const byCustomer = data?.byCustomer || [];
  const invoices = data?.invoices || [];

  return (
    <div className="space-y-5">
      {/* 3 Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Total Omzet (SO + POS)</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#92400E]">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatRp(summary.total_revenue)}
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Sudah Diterima (Lunas)</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#065F46]">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-[#065F46] tabular-nums">
            {formatRp(summary.total_paid)}
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">Piutang AR Terbuka</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEE2E2] text-[#991B1B]">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-[#991B1B] tabular-nums">
            {formatRp(summary.total_ar)}
          </div>
        </div>
      </div>

      {/* 14-Day Sales Trend Chart */}
      <div className="card-panel p-5">
        <h3 className="mb-4 text-sm font-bold text-[#0F172A]">
          Tren Penjualan 14 Hari Terakhir (Sales Order vs POS)
        </h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={daily} margin={{ top: 6, right: 12, left: 10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" vertical={false} />
              <XAxis
                dataKey="label"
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
                formatter={(v) => formatRp(v)}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #CBD5E1',
                  borderRadius: '12px',
                  color: '#0F172A',
                  fontSize: '12px',
                }}
              />
              <Legend
                wrapperStyle={{ fontSize: '12px', paddingTop: '8px', color: '#334155' }}
                formatter={(value) => (
                  <span style={{ color: '#334155', fontWeight: 600 }}>{value}</span>
                )}
              />
              <Bar dataKey="so_sales" name="Sales Order" stackId="a" fill="#1E3A5F" radius={[0, 0, 0, 0]} />
              <Bar dataKey="pos_sales" name="POS Cashier" stackId="a" fill="#C8922A" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Customer Sales & AR Table */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card-panel overflow-hidden">
          <div className="border-b border-[#DCE1E8] px-5 py-3.5">
            <h3 className="text-sm font-bold text-[#0F172A]">Omzet &amp; Piutang per Pelanggan</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#DCE1E8] bg-[#EEF0F4] text-xs font-bold uppercase text-[#475569]">
                <tr>
                  <th className="px-4 py-3">Pelanggan</th>
                  <th className="px-3 py-3 text-right">Omzet</th>
                  <th className="px-4 py-3 text-right">Piutang AR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE1E8]/70">
                {byCustomer.map((c) => (
                  <tr key={c.customer_id} className="hover:bg-[#EEF0F4]/55">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#0F172A]">{c.name}</div>
                      <div className="text-xs font-medium text-[#475569]">{c.tipe}</div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs font-bold text-[#0F172A]">
                      {formatRp(c.total_sales)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-bold">
                      <span className={c.ar_open > 0 ? 'text-[#991B1B]' : 'text-[#065F46]'}>
                        {formatRp(c.ar_open)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Invoices & Real-Time AR Payment */}
        <div className="card-panel overflow-hidden">
          <div className="border-b border-[#DCE1E8] px-5 py-3.5">
            <h3 className="text-sm font-bold text-[#0F172A]">Daftar Invoice &amp; Pelunasan AR</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#DCE1E8] bg-[#EEF0F4] text-xs font-bold uppercase text-[#475569]">
                <tr>
                  <th className="px-4 py-3">Invoice / Ref</th>
                  <th className="px-3 py-3 text-right">Sisa AR</th>
                  <th className="px-4 py-3 text-right">Status / Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE1E8]/70">
                {invoices.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-xs font-medium text-[#475569]">
                      {loading ? 'Memuat...' : 'Belum ada invoice'}
                    </td>
                  </tr>
                ) : (
                  invoices.map((inv) => (
                    <tr key={inv.invoice_number} className="hover:bg-[#EEF0F4]/55">
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-bold text-[#1E3A5F]">
                          {inv.invoice_number}
                        </div>
                        <div className="text-xs font-medium text-[#475569]">
                          {inv.source_doc} · {inv.customer_name}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs font-bold tabular-nums">
                        <span className={inv.balance > 0 ? 'text-[#991B1B]' : 'text-[#065F46]'}>
                          {formatRp(inv.balance)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {inv.status === 'Paid' ? (
                          <span className="inline-flex rounded-full border border-[#10B981]/40 bg-[#D1FAE5] px-2.5 py-0.5 text-xs font-semibold text-[#065F46]">
                            Lunas
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={payingId === inv.invoice_number}
                            onClick={() => handleQuickPayFull(inv)}
                            className="btn-primary h-7 px-2.5 text-[11px]"
                          >
                            <CreditCard className="h-3 w-3" />
                            <span>{payingId === inv.invoice_number ? '...' : 'Lunasi'}</span>
                          </button>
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
    </div>
  );
}
