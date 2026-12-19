import React, { useEffect, useState, useCallback } from 'react';
import { api, formatRp } from '../../services/api';

export default function CashierSessionsPage({ onNotify, refreshKey }) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getCashierSessions();
      setSessions(res.sessions || []);
    } catch (err) {
      onNotify?.('error', err.message || 'Gagal memuat daftar sesi kasir');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  return (
    <div className="card-panel overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#DCE1E8] bg-[#EEF0F4] text-xs font-bold uppercase tracking-wide text-[#475569]">
            <tr>
              <th className="px-5 py-3.5">Sesi</th>
              <th className="px-4 py-3.5">Lokasi</th>
              <th className="px-3 py-3.5">Kasir</th>
              <th className="px-3 py-3.5">Dibuka</th>
              <th className="px-3 py-3.5">Ditutup</th>
              <th className="px-3 py-3.5 text-right">Penjualan</th>
              <th className="px-3 py-3.5 text-right">Kas Diharapkan</th>
              <th className="px-3 py-3.5 text-right">Selisih</th>
              <th className="px-5 py-3.5 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE1E8]/70">
            {sessions.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-5 py-10 text-center text-sm font-medium text-[#475569]">
                  {loading ? 'Memuat data...' : 'Belum ada sesi kasir'}
                </td>
              </tr>
            ) : (
              sessions.map((s) => (
                <tr key={s.session_code} className="hover:bg-[#EEF0F4]/55">
                  <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#1E3A5F]">
                    {s.session_code}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-[#0F172A]">{s.branch_name}</td>
                  <td className="px-3 py-3.5 text-xs font-medium text-[#475569]">{s.cashier_name}</td>
                  <td className="px-3 py-3.5 font-mono text-xs text-[#475569] whitespace-nowrap">
                    {s.opened_at}
                  </td>
                  <td className="px-3 py-3.5 font-mono text-xs text-[#475569] whitespace-nowrap">
                    {s.closed_at || '—'}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono text-xs font-bold text-[#0F172A] tabular-nums">
                    {formatRp(s.sales_total)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono text-xs font-semibold text-[#475569] tabular-nums">
                    {formatRp(s.expected_cash)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono text-xs font-bold tabular-nums">
                    {s.variance != null ? (
                      <span className={s.variance === 0 ? 'text-[#065F46]' : 'text-[#991B1B]'}>
                        {formatRp(s.variance)}
                      </span>
                    ) : (
                      <span className="text-[#475569]">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    {s.status === 'Open' ? (
                      <span className="inline-flex items-center rounded-full border border-[#10B981]/40 bg-[#D1FAE5] px-2.5 py-0.5 text-xs font-semibold text-[#065F46]">
                        Open
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full border border-[#CBD5E1] bg-[#E2E8F0] px-2.5 py-0.5 text-xs font-semibold text-[#1E293B]">
                        Closed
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
  );
}
