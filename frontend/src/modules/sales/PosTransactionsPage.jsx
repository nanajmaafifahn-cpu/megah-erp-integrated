import React, { useEffect, useState, useCallback } from 'react';
import { Search, Receipt, X, Printer } from 'lucide-react';
import { api, formatRp, formatFixed, formatNum } from '../../services/api';

export default function PosTransactionsPage({ onNotify, refreshKey }) {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getPosTransactions({ search });
      setTransactions(res.transactions || []);
    } catch (err) {
      onNotify?.('error', err.message || 'Gagal memuat riwayat transaksi POS');
    } finally {
      setLoading(false);
    }
  }, [search, onNotify]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  return (
    <div className="space-y-4">
      <div className="card-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor POS / serial / pelanggan..."
            className="input-field h-9 w-64 pl-9 text-xs"
          />
        </div>
        <span className="font-mono text-xs font-semibold text-[#475569]">
          {transactions.length} transaksi
        </span>
      </div>

      <div className="card-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#DCE1E8] bg-[#EEF0F4] text-xs font-bold uppercase tracking-wide text-[#475569]">
              <tr>
                <th className="px-5 py-3.5">Nomor POS</th>
                <th className="px-3 py-3.5">Waktu</th>
                <th className="px-3 py-3.5">Lokasi</th>
                <th className="px-4 py-3.5">Pelanggan</th>
                <th className="px-3 py-3.5">Serial FG &amp; SPK</th>
                <th className="px-3 py-3.5">Metode</th>
                <th className="px-4 py-3.5 text-right">Total</th>
                <th className="px-5 py-3.5 text-right">Struk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE1E8]/70">
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-sm font-medium text-[#475569]">
                    {loading ? 'Memuat data...' : 'Belum ada transaksi POS'}
                  </td>
                </tr>
              ) : (
                transactions.map((p) => (
                  <tr key={p.pos_number} className="hover:bg-[#EEF0F4]/55">
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#1E3A5F]">
                      {p.pos_number}
                    </td>
                    <td className="px-3 py-3.5 font-mono text-xs text-[#475569] whitespace-nowrap">
                      {p.created_at}
                    </td>
                    <td className="px-3 py-3.5 text-xs font-semibold text-[#0F172A]">
                      {p.branch_name}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-[#0F172A]">{p.customer_name}</td>
                    <td className="px-3 py-3.5 font-mono text-xs">
                      {(p.lines || []).map((l) => (
                        <div key={l.serial_number} className="text-[#0F172A]">
                          {l.serial_number}{' '}
                          {l.spk_number && (
                            <span className="text-[11px] font-semibold text-[#92400E]">
                              ({l.spk_number})
                            </span>
                          )}
                        </div>
                      ))}
                    </td>
                    <td className="px-3 py-3.5">
                      <span className="inline-flex rounded-md border border-[#CBD5E1] bg-[#E2E8F0] px-2 py-0.5 text-xs font-semibold text-[#1E293B]">
                        {p.method}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-bold text-[#0F172A] tabular-nums">
                      {formatRp(p.total)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(p)}
                        className="btn-secondary h-8 px-3 text-xs"
                      >
                        <Receipt className="h-3.5 w-3.5 text-[#475569]" />
                        <span>Struk</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1221]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#DCE1E8] bg-[#FDFCFA] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#DCE1E8] pb-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#92400E]">
                  PT Megah Abadi · Struk POS
                </div>
                <div className="font-mono text-sm font-bold text-[#0F172A]">{selected.pos_number}</div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1 text-[#475569] hover:bg-[#EEF0F4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-4 space-y-2 text-xs">
              <div className="flex justify-between text-[#475569]">
                <span>Lokasi</span>
                <span className="font-semibold text-[#0F172A]">{selected.branch_name}</span>
              </div>
              <div className="flex justify-between text-[#475569]">
                <span>Pelanggan</span>
                <span className="font-semibold text-[#0F172A]">{selected.customer_name}</span>
              </div>
              <div className="flex justify-between text-[#475569]">
                <span>Waktu &amp; Metode</span>
                <span className="font-mono font-semibold text-[#0F172A]">
                  {selected.created_at} · {selected.method}
                </span>
              </div>

              <div className="mt-3 divide-y divide-[#DCE1E8] rounded-xl border border-[#DCE1E8] bg-white px-3">
                {(selected.lines || []).map((l) => (
                  <div key={l.serial_number} className="flex items-center justify-between py-2.5">
                    <div>
                      <div className="font-bold text-[#0F172A]">{l.material_name}</div>
                      <div className="font-mono text-[11px] text-[#475569]">
                        {l.serial_number} · {formatFixed(l.qty_base)} {l.base_uom} | {formatNum(l.qty_alt)}{' '}
                        {l.alt_uom}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-[#0F172A]">{formatRp(l.subtotal)}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#EEF0F4] px-4 py-3">
                <span className="font-bold text-[#0F172A]">Total</span>
                <span className="font-mono text-base font-bold text-[#0F172A]">
                  {formatRp(selected.total)}
                </span>
              </div>
            </div>

            <div className="flex gap-2">
              <button type="button" onClick={() => window.print()} className="btn-secondary flex-1 text-xs">
                <Printer className="h-3.5 w-3.5" />
                <span>Cetak</span>
              </button>
              <button type="button" onClick={() => setSelected(null)} className="btn-primary flex-1 text-xs">
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
