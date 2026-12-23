import React, { useEffect, useState } from 'react';
import { Download, FileText, RefreshCw, AlertTriangle, CheckCircle2, Package, ShoppingCart } from 'lucide-react';
import { apiFetch, downloadWithAuth, formatIDR, formatNum, statusBadge } from '../api/client';

export default function DashboardPage({ refreshTick }: { refreshTick: number }) {
  const [data, setData] = useState<any>(null);
  const [filters, setFilters] = useState({ start_date: '', end_date: '', departemen: '' });
  const [err, setErr] = useState('');

  async function load() {
    setErr('');
    const qs = new URLSearchParams();
    if (filters.start_date) qs.set('start_date', filters.start_date);
    if (filters.end_date) qs.set('end_date', filters.end_date);
    if (filters.departemen) qs.set('departemen', filters.departemen);
    try {
      const res = await apiFetch(`/api/dashboard?${qs.toString()}`);
      setData(res);
    } catch (e: any) {
      setErr(e.message);
    }
  }

  useEffect(() => {
    load();
  }, [refreshTick]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-800">DB01 — Dashboard Procurement Real-Time</h2>
          <p className="text-xs text-slate-500">Seluruh metrik dihitung langsung dari tabel transaksi database.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={load} className="sap-btn"><RefreshCw className="w-3.5 h-3.5" /> Muat Ulang</button>
          <button onClick={() => downloadWithAuth('/api/reports/export/csv', 'laporan-procurement-po.csv')} className="sap-btn">
            <Download className="w-3.5 h-3.5" /> Ekspor CSV
          </button>
          <button onClick={() => downloadWithAuth('/api/reports/export/pdf', 'laporan-procurement-po.pdf')} className="sap-btn-primary">
            <FileText className="w-3.5 h-3.5" /> Ekspor PDF
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="sap-card p-3 flex flex-wrap gap-3 items-end">
        <div>
          <label className="text-[11px] font-medium text-slate-500 block mb-1">Tanggal Mulai</label>
          <input type="date" className="sap-input" value={filters.start_date} onChange={(e) => setFilters({ ...filters, start_date: e.target.value })} />
        </div>
        <div>
          <label className="text-[11px] font-medium text-slate-500 block mb-1">Tanggal Selesai</label>
          <input type="date" className="sap-input" value={filters.end_date} onChange={(e) => setFilters({ ...filters, end_date: e.target.value })} />
        </div>
        <div>
          <label className="text-[11px] font-medium text-slate-500 block mb-1">Departemen</label>
          <select className="sap-input" value={filters.departemen} onChange={(e) => setFilters({ ...filters, departemen: e.target.value })}>
            <option value="">Semua Departemen</option>
            <option value="PPIC">PPIC</option>
            <option value="Production">Production</option>
            <option value="Warehouse">Warehouse</option>
            <option value="Purchasing">Purchasing</option>
          </select>
        </div>
        <button onClick={load} className="sap-btn-primary">Terapkan Filter</button>
      </div>

      {err && <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded">{err}</div>}

      {data && (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sap-card p-4">
              <div className="flex justify-between text-xs text-slate-500"><span>Total Nilai PO</span><ShoppingCart className="w-4 h-4 text-[#B45309]" /></div>
              <div className="text-xl font-bold text-slate-800 mt-2">{formatIDR(data.po_total_value)}</div>
              <div className="text-[11px] text-slate-500 mt-1">{data.po_total} PO · {data.pr_total} PR · {data.mr_total} MR</div>
            </div>
            <div className="sap-card p-4">
              <div className="flex justify-between text-xs text-slate-500"><span>Tingkat Pemenuhan (Fulfillment)</span><CheckCircle2 className="w-4 h-4 text-emerald-600" /></div>
              <div className="text-xl font-bold text-emerald-700 mt-2">{data.fulfillment_rate}%</div>
              <div className="text-[11px] text-slate-500 mt-1">{formatNum(data.total_received_qty)} / {formatNum(data.total_ordered_qty)} unit diterima</div>
            </div>
            <div className="sap-card p-4">
              <div className="flex justify-between text-xs text-slate-500"><span>PO Mendekati Deadline</span><AlertTriangle className="w-4 h-4 text-amber-500" /></div>
              <div className="text-xl font-bold text-amber-600 mt-2">{data.near_deadline_po_count}</div>
              <div className="text-[11px] text-slate-500 mt-1">Peringatan otomatis H-N</div>
            </div>
            <div className="sap-card p-4">
              <div className="flex justify-between text-xs text-slate-500"><span>PO Terlambat</span><Package className="w-4 h-4 text-red-500" /></div>
              <div className="text-xl font-bold text-red-600 mt-2">{data.late_po_count}</div>
              <div className="text-[11px] text-slate-500 mt-1">Perlu eskalasi ke supplier</div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            {/* Status breakdown */}
            <div className="sap-card p-4">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Ringkasan Dokumen per Status</h3>
              <div className="space-y-3 text-xs">
                {[
                  { label: 'Material Request (MR)', map: data.mr_by_status },
                  { label: 'Purchase Requisition (PR)', map: data.pr_by_status },
                  { label: 'Purchase Order (PO)', map: data.po_by_status },
                ].map((grp) => (
                  <div key={grp.label}>
                    <div className="font-semibold text-slate-600 mb-1.5">{grp.label}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(grp.map || {}).length === 0 ? (
                        <span className="text-slate-400">Belum ada data</span>
                      ) : (
                        Object.entries(grp.map).map(([st, cnt]) => (
                          <span key={st} className={`badge ${statusBadge(st)}`}>{st}: {String(cnt)}</span>
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Spend by supplier */}
            <div className="sap-card p-4">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Nilai Pembelian per Supplier</h3>
              {data.spend_by_supplier.length === 0 ? (
                <div className="text-xs text-slate-400 py-4">Belum ada PO yang tercatat.</div>
              ) : (
                <div className="space-y-2.5">
                  {data.spend_by_supplier.map((s: any) => {
                    const max = Math.max(...data.spend_by_supplier.map((x: any) => x.total_nilai), 1);
                    const pct = Math.max(4, Math.round((s.total_nilai / max) * 100));
                    return (
                      <div key={s.supplier_id} className="text-xs">
                        <div className="flex justify-between mb-1">
                          <span className="font-medium text-slate-700">{s.supplier_name} ({s.po_count} PO)</span>
                          <span className="font-semibold text-slate-800">{formatIDR(s.total_nilai)}</span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded overflow-hidden">
                          <div className="h-full bg-[#0F172A]" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
