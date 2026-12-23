import React, { useEffect, useState } from 'react';
import { Play, Plus, RefreshCw, Check, X, FileText, Mail, Award, Send } from 'lucide-react';
import { apiFetch, downloadWithAuth, formatIDR, formatNum, statusBadge } from '../api/client';
import { BarcodeScannerInput } from '../components/BarcodeTools';

// ---------------- MRP01 ----------------
export function MRPPage({ notify, refreshTick }: { notify: (m: string, t?: 'ok' | 'err') => void; refreshTick: number }) {
  const [plans, setPlans] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [running, setRunning] = useState(false);

  async function load() {
    const [p, r] = await Promise.all([apiFetch('/api/production-plans'), apiFetch('/api/mrp/results')]);
    setPlans(p);
    setResults(r);
  }
  useEffect(() => { load().catch((e) => notify(e.message, 'err')); }, [refreshTick]);

  async function runMrp(planId?: string) {
    setRunning(true);
    try {
      const res = await apiFetch('/api/mrp/run', { method: 'POST', body: JSON.stringify({ plan_ids: planId ? [planId] : null }) });
      notify(`MRP ${res.run_batch} selesai: ${res.total_items} item, ${res.shortages} usulan pembelian.`);
      await load();
    } catch (e: any) {
      notify(e.message, 'err');
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-800">MRP01 — Material Requirement Planning</h2>
          <p className="text-xs text-slate-500">Hitung kebutuhan bersih otomatis = Kebutuhan Kotor − Stok Tersedia − PO Open (multi-level BOM).</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="sap-btn"><RefreshCw className="w-3.5 h-3.5" /> Muat Ulang</button>
          <button onClick={() => runMrp()} disabled={running} className="sap-btn-primary">
            <Play className="w-3.5 h-3.5" /> {running ? 'Menghitung...' : 'Jalankan MRP Semua Rencana'}
          </button>
        </div>
      </div>

      <div className="sap-card overflow-x-auto">
        <div className="px-3 py-2 border-b border-slate-200 font-semibold text-xs text-slate-700 bg-slate-50">Production Plan & Sales Order</div>
        <table className="sap-table">
          <thead><tr><th>ID Rencana</th><th>Sumber</th><th>SPK</th><th>Produk</th><th>Qty</th><th>Tanggal</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.plan_id}>
                <td className="font-mono font-semibold text-[#B45309]">{p.plan_id}</td>
                <td>{p.source_type}</td>
                <td className="font-mono">{p.spk_number}</td>
                <td>{p.product_id} — {p.product_name}</td>
                <td>{formatNum(p.quantity)}</td>
                <td>{p.tanggal_rencana}</td>
                <td><span className={`badge ${statusBadge(p.status)}`}>{p.status}</span></td>
                <td><button onClick={() => runMrp(p.plan_id)} className="sap-btn py-1">Hitung MRP</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="sap-card overflow-x-auto">
        <div className="px-3 py-2 border-b border-slate-200 font-semibold text-xs text-slate-700 bg-slate-50">Hasil Perhitungan MRP & Usulan Pembelian</div>
        <table className="sap-table">
          <thead><tr><th>Batch</th><th>MRP ID</th><th>Material</th><th>Kebutuhan Kotor</th><th>Stok Tersedia</th><th>PO Open</th><th>Kebutuhan Bersih</th><th>Usulan Beli</th></tr></thead>
          <tbody>
            {results.length === 0 ? <tr><td colSpan={8} className="text-center text-slate-400 py-6">Klik "Jalankan MRP" untuk menghitung kebutuhan material.</td></tr> : results.map((r) => (
              <tr key={r.mrp_id}>
                <td className="font-mono">{r.run_batch}</td>
                <td className="font-mono text-[#B45309]">{r.mrp_id}</td>
                <td>{r.material_id} — {r.material_name}</td>
                <td>{formatNum(r.kebutuhan_kotor)}</td>
                <td>{formatNum(r.stok_tersedia)}</td>
                <td>{formatNum(r.po_open)}</td>
                <td className="font-bold">{formatNum(r.total_kebutuhan)}</td>
                <td><span className={`badge ${r.usulan_pembelian ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>{r.usulan_pembelian ? 'Perlu Beli' : 'Stok Cukup'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- MR01/MR02/MR03 ----------------
export function MRPage({ notify, refreshTick }: { notify: (m: string, t?: 'ok' | 'err') => void; refreshTick: number }) {
  const [mrs, setMrs] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [barcode, setBarcode] = useState('');
  const [form, setForm] = useState({ material_id: 'MAT-AU18-003', quantity: '10', tujuan_penggunaan: 'Produksi Perhiasan', spk_number: 'SPK-2026-001', tanggal_kebutuhan: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) });

  async function load() {
    const [m, mats] = await Promise.all([apiFetch('/api/mrs'), apiFetch('/api/materials')]);
    setMrs(m);
    setMaterials(mats);
  }
  useEffect(() => { load().catch((e) => notify(e.message, 'err')); }, [refreshTick]);

  async function onScan(code: string) {
    try {
      const m = await apiFetch(`/api/materials/barcode/${encodeURIComponent(code)}`);
      setForm((f) => ({ ...f, material_id: m.material_id }));
      notify(`Material ditemukan via barcode: ${m.nama_material}`);
    } catch (e: any) {
      notify(e.message, 'err');
    }
  }

  async function createMr(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/mrs', {
        method: 'POST',
        body: JSON.stringify({
          tujuan_penggunaan: form.tujuan_penggunaan,
          spk_number: form.spk_number,
          tanggal_kebutuhan: form.tanggal_kebutuhan,
          details: [{ material_id: form.material_id, quantity: Number(form.quantity) }],
        }),
      });
      notify(`MR ${res.mr_id} dibuat (${res.stok_cukup ? 'Stok Cukup - Allocated' : 'Kurang - Siap Konversi PR'}).`);
      await load();
    } catch (err: any) {
      notify(err.message, 'err');
    }
  }

  async function convertToPr(mrId: string) {
    try {
      const pr = await apiFetch(`/api/mrs/${mrId}/convert-to-pr`, { method: 'POST' });
      notify(`Berhasil dikonversi menjadi ${pr.pr_id}!`);
      await load();
    } catch (err: any) {
      notify(err.message, 'err');
    }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-slate-800">MR01–MR03 — Material Request</h2>
      <form onSubmit={createMr} className="sap-card p-4 space-y-3">
        <div className="text-xs font-semibold text-slate-700">Buat Material Request Baru (MR01) — Cek stok & deteksi duplikasi otomatis</div>
        <div className="grid md:grid-cols-5 gap-3">
          <div className="md:col-span-2">
            <label className="text-[11px] text-slate-500 block mb-1">Pindai Barcode Material</label>
            <BarcodeScannerInput value={barcode} onChange={setBarcode} onScan={onScan} />
          </div>
          <div>
            <label className="text-[11px] text-slate-500 block mb-1">Material</label>
            <select className="sap-input" value={form.material_id} onChange={(e) => setForm({ ...form, material_id: e.target.value })}>
              {materials.map((m) => <option key={m.material_id} value={m.material_id}>{m.material_id} — {m.nama_material}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[11px] text-slate-500 block mb-1">Jumlah</label>
            <input type="number" step="0.01" min="0.01" className="sap-input" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} required />
          </div>
          <div>
            <label className="text-[11px] text-slate-500 block mb-1">Tanggal Kebutuhan</label>
            <input type="date" className="sap-input" value={form.tanggal_kebutuhan} onChange={(e) => setForm({ ...form, tanggal_kebutuhan: e.target.value })} required />
          </div>
        </div>
        <div className="grid md:grid-cols-3 gap-3 items-end">
          <div>
            <label className="text-[11px] text-slate-500 block mb-1">Tujuan Penggunaan</label>
            <input className="sap-input" value={form.tujuan_penggunaan} onChange={(e) => setForm({ ...form, tujuan_penggunaan: e.target.value })} />
          </div>
          <div>
            <label className="text-[11px] text-slate-500 block mb-1">No. SPK</label>
            <input className="sap-input" value={form.spk_number} onChange={(e) => setForm({ ...form, spk_number: e.target.value })} />
          </div>
          <button type="submit" className="sap-btn-primary justify-center"><Plus className="w-3.5 h-3.5" /> Buat Material Request</button>
        </div>
      </form>

      <div className="sap-card overflow-x-auto">
        <table className="sap-table">
          <thead><tr><th>MR ID</th><th>Pemohon</th><th>Dept</th><th>Material</th><th>Qty</th><th>Stok Saat Cek</th><th>Tgl Butuh</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            {mrs.map((m) => (
              <tr key={m.mr_id}>
                <td className="font-mono font-semibold text-[#B45309]">{m.mr_id}</td>
                <td>{m.employee_name}</td>
                <td>{m.departemen}</td>
                <td>{m.details.map((d: any) => `${d.material_id} (${d.quantity} ${d.uom_id})`).join(', ')}</td>
                <td>{formatNum(m.details.reduce((a: number, d: any) => a + d.quantity, 0))}</td>
                <td>{m.details.map((d: any) => formatNum(d.stok_saat_cek)).join(', ')}</td>
                <td>{m.tanggal_kebutuhan}</td>
                <td><span className={`badge ${statusBadge(m.status)}`}>{m.status}</span></td>
                <td>
                  {m.status === 'Verified' && !m.stok_cukup ? (
                    <button onClick={() => convertToPr(m.mr_id)} className="sap-btn-primary py-1">Konversi ke PR</button>
                  ) : <span className="text-[11px] text-slate-400">{m.stok_cukup ? 'Dialokasikan' : '-'}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- PR01/PR02/PR03 ----------------
export function PRPage({ notify, refreshTick }: { notify: (m: string, t?: 'ok' | 'err') => void; refreshTick: number }) {
  const [prs, setPrs] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [form, setForm] = useState({ material_id: 'MAT-GEM-009', quantity: '10', catatan: 'Pengadaan manual' });

  async function load() {
    const [p, m] = await Promise.all([apiFetch('/api/prs'), apiFetch('/api/materials')]);
    setPrs(p);
    setMaterials(m);
    apiFetch('/api/suppliers').then(setSuppliers).catch(() => setSuppliers([]));
  }
  useEffect(() => { load().catch((e) => notify(e.message, 'err')); }, [refreshTick]);

  async function createPr(e: React.FormEvent) {
    e.preventDefault();
    try {
      const pr = await apiFetch('/api/prs', { method: 'POST', body: JSON.stringify({ catatan: form.catatan, details: [{ material_id: form.material_id, quantity: Number(form.quantity) }] }) });
      notify(`PR ${pr.pr_id} dibuat (butuh ${pr.required_levels} tingkat approval).`);
      await load();
    } catch (err: any) { notify(err.message, 'err'); }
  }

  async function action(id: string, kind: 'submit' | 'approve' | 'reject') {
    try {
      await apiFetch(`/api/prs/${id}/${kind}`, { method: 'POST', body: JSON.stringify({ catatan: `Aksi ${kind}` }) });
      notify(`PR ${id} berhasil di-${kind}.`);
      await load();
    } catch (err: any) { notify(err.message, 'err'); }
  }

  async function makePo(prId: string, supplierId: string) {
    try {
      const po = await apiFetch('/api/pos/from-pr', { method: 'POST', body: JSON.stringify({ pr_id: prId, supplier_id: supplierId }) });
      notify(`PO ${po.po_id} dibuat otomatis dari ${prId} tanpa input ulang!`);
      await load();
    } catch (err: any) { notify(err.message, 'err'); }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-slate-800">PR01–PR03 — Purchase Requisition & Multi-Level Approval</h2>
      <form onSubmit={createPr} className="sap-card p-4 grid md:grid-cols-4 gap-3 items-end">
        <div>
          <label className="text-[11px] text-slate-500 block mb-1">Material</label>
          <select className="sap-input" value={form.material_id} onChange={(e) => setForm({ ...form, material_id: e.target.value })}>
            {materials.map((m) => <option key={m.material_id} value={m.material_id}>{m.material_id} — {m.nama_material}</option>)}
          </select>
        </div>
        <div>
          <label className="text-[11px] text-slate-500 block mb-1">Jumlah</label>
          <input type="number" step="0.01" min="0.01" className="sap-input" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} required />
        </div>
        <div>
          <label className="text-[11px] text-slate-500 block mb-1">Catatan</label>
          <input className="sap-input" value={form.catatan} onChange={(e) => setForm({ ...form, catatan: e.target.value })} />
        </div>
        <button type="submit" className="sap-btn-primary justify-center"><Plus className="w-3.5 h-3.5" /> Buat PR (PR01)</button>
      </form>

      <div className="sap-card overflow-x-auto">
        <table className="sap-table">
          <thead><tr><th>PR ID</th><th>Ref MR</th><th>Item</th><th>Total Estimasi</th><th>Approval</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            {prs.map((p) => (
              <tr key={p.pr_id}>
                <td className="font-mono font-semibold text-[#B45309]">{p.pr_id}</td>
                <td className="font-mono">{p.mr_id || '-'}</td>
                <td>{p.details.map((d: any) => `${d.material_id} (${formatNum(d.quantity)})`).join(', ')}</td>
                <td className="font-semibold">{formatIDR(p.total_estimasi)}</td>
                <td>Level {p.current_level}/{p.required_levels}</td>
                <td><span className={`badge ${statusBadge(p.status)}`}>{p.status}</span></td>
                <td className="flex gap-1 flex-wrap">
                  {p.status === 'Draft' && <button onClick={() => action(p.pr_id, 'submit')} className="sap-btn py-1"><Send className="w-3 h-3" /> Submit</button>}
                  {p.status === 'Pending Approval' && (
                    <>
                      <button onClick={() => action(p.pr_id, 'approve')} className="sap-btn-primary py-1"><Check className="w-3 h-3" /> Approve</button>
                      <button onClick={() => action(p.pr_id, 'reject')} className="sap-btn-danger py-1"><X className="w-3 h-3" /> Reject</button>
                    </>
                  )}
                  {p.status === 'Approved' && suppliers.length > 0 && (
                    <button onClick={() => makePo(p.pr_id, suppliers[0].supplier_id)} className="sap-btn py-1">Buat PO ({suppliers[0].supplier_id})</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- SUP01 ----------------
export function SupplierPage({ notify, refreshTick }: { notify: (m: string, t?: 'ok' | 'err') => void; refreshTick: number }) {
  const [rows, setRows] = useState<any[]>([]);
  const [err, setErr] = useState('');
  async function load() {
    try { setRows(await apiFetch('/api/suppliers')); setErr(''); } catch (e: any) { setErr(e.message); }
  }
  useEffect(() => { load(); }, [refreshTick]);
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-bold text-slate-800">SUP01 — Master Supplier & Evaluasi Kinerja</h2>
        <button onClick={load} className="sap-btn"><RefreshCw className="w-3.5 h-3.5" /> Muat Ulang</button>
      </div>
      {err ? <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-xs rounded">{err}</div> : (
        <div className="sap-card overflow-x-auto">
          <table className="sap-table">
            <thead><tr><th>Kode</th><th>Nama Supplier</th><th>Kontak</th><th>Email</th><th>Lead Time</th><th>Skor Kualitas</th><th>Ketepatan</th><th>Harga</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.supplier_id}>
                  <td className="font-mono font-semibold text-[#B45309]">{s.supplier_id}</td>
                  <td className="font-medium">{s.nama_supplier}</td>
                  <td>{s.kontak} · {s.telepon}</td>
                  <td>{s.email}</td>
                  <td>{s.lead_time_rata} hari</td>
                  <td>{s.rating_kualitas}</td>
                  <td>{s.rating_ketepatan}</td>
                  <td>{s.rating_harga}</td>
                  <td><span className={`badge ${statusBadge(s.status)}`}>{s.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------------- RFQ01 ----------------
export function RFQPage({ notify, refreshTick }: { notify: (m: string, t?: 'ok' | 'err') => void; refreshTick: number }) {
  const [prs, setPrs] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [rfqs, setRfqs] = useState<any[]>([]);
  const [selectedPr, setSelectedPr] = useState('');
  const [selectedSups, setSelectedSups] = useState<string[]>(['SUP-001', 'SUP-005']);
  const [comparison, setComparison] = useState<any>(null);

  async function load() {
    try {
      const [p, s, r] = await Promise.all([apiFetch('/api/prs'), apiFetch('/api/suppliers'), apiFetch('/api/rfqs')]);
      const approved = p.filter((x: any) => x.status === 'Approved');
      setPrs(approved);
      if (!selectedPr && approved.length) setSelectedPr(approved[0].pr_id);
      setSuppliers(s);
      setRfqs(r);
    } catch (e: any) { notify(e.message, 'err'); }
  }
  useEffect(() => { load(); }, [refreshTick]);

  async function sendRfq() {
    if (!selectedPr) return;
    try {
      await apiFetch('/api/rfqs', { method: 'POST', body: JSON.stringify({ pr_id: selectedPr, supplier_ids: selectedSups }) });
      notify(`RFQ berhasil dikirim ke ${selectedSups.length} supplier.`);
      await load();
    } catch (e: any) { notify(e.message, 'err'); }
  }

  async function compare(prId: string) {
    try { setComparison(await apiFetch(`/api/rfqs/compare/${prId}`)); } catch (e: any) { notify(e.message, 'err'); }
  }

  async function award(rfqId: string) {
    try {
      await apiFetch(`/api/rfqs/${rfqId}/award`, { method: 'POST', body: JSON.stringify({ catatan: 'Pemenang evaluasi berbobot' }) });
      notify(`RFQ ${rfqId} ditetapkan sebagai pemenang!`);
      await load();
      if (selectedPr) await compare(selectedPr);
    } catch (e: any) { notify(e.message, 'err'); }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-slate-800">RFQ01 — Request for Quotation & Perbandingan Berbobot</h2>
      <div className="sap-card p-4 flex flex-wrap gap-3 items-end">
        <div>
          <label className="text-[11px] text-slate-500 block mb-1">PR Approved</label>
          <select className="sap-input" value={selectedPr} onChange={(e) => setSelectedPr(e.target.value)}>
            <option value="">-- Pilih PR --</option>
            {prs.map((p) => <option key={p.pr_id} value={p.pr_id}>{p.pr_id} ({formatIDR(p.total_estimasi)})</option>)}
          </select>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          {suppliers.map((s) => (
            <label key={s.supplier_id} className="text-xs flex items-center gap-1 border border-slate-200 rounded px-2 py-1">
              <input type="checkbox" checked={selectedSups.includes(s.supplier_id)} onChange={(e) => setSelectedSups((prev) => e.target.checked ? [...prev, s.supplier_id] : prev.filter((x) => x !== s.supplier_id))} />
              {s.supplier_id}
            </label>
          ))}
        </div>
        <button onClick={sendRfq} className="sap-btn-primary">Buat RFQ</button>
        {selectedPr && <button onClick={() => compare(selectedPr)} className="sap-btn">Bandingkan Skor</button>}
      </div>

      {comparison && (
        <div className="sap-card p-4">
          <div className="text-xs font-semibold mb-2">Hasil Evaluasi RFQ {comparison.pr_id} (Bobot Harga: {comparison.weights.price}, Kualitas: {comparison.weights.quality}, Lead Time: {comparison.weights.lead_time})</div>
          <table className="sap-table">
            <thead><tr><th>Rank</th><th>RFQ ID</th><th>Supplier</th><th>Total Penawaran</th><th>Lead Time</th><th>Skor Harga</th><th>Skor Kualitas</th><th>Skor Total</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {comparison.ranking.map((r: any, idx: number) => (
                <tr key={r.rfq_id}>
                  <td className="font-bold">#{idx + 1}</td>
                  <td className="font-mono">{r.rfq_id}</td>
                  <td>{r.supplier_name}</td>
                  <td>{formatIDR(r.total_penawaran)}</td>
                  <td>{r.lead_time_hari} hari</td>
                  <td>{r.skor_harga}</td>
                  <td>{r.skor_kualitas}</td>
                  <td className="font-bold text-[#B45309]">{r.skor_total}</td>
                  <td><span className={`badge ${statusBadge(r.status)}`}>{r.status}</span></td>
                  <td>{r.status !== 'Awarded' && <button onClick={() => award(r.rfq_id)} className="sap-btn-primary py-1"><Award className="w-3 h-3" /> Pilih</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="sap-card overflow-x-auto">
        <table className="sap-table">
          <thead><tr><th>RFQ ID</th><th>PR ID</th><th>Supplier</th><th>Lead Time</th><th>Kualitas</th><th>Skor Total</th><th>Status</th></tr></thead>
          <tbody>
            {rfqs.map((r) => (
              <tr key={r.rfq_id}>
                <td className="font-mono text-[#B45309] font-semibold">{r.rfq_id}</td>
                <td className="font-mono">{r.pr_id}</td>
                <td>{r.supplier_name}</td>
                <td>{r.lead_time_hari} hari</td>
                <td>{r.skor_kualitas}</td>
                <td className="font-semibold">{r.skor_total ?? '-'}</td>
                <td><span className={`badge ${statusBadge(r.status)}`}>{r.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- PO01/PO02/PO03 ----------------
export function POPage({ notify, refreshTick }: { notify: (m: string, t?: 'ok' | 'err') => void; refreshTick: number }) {
  const [pos, setPos] = useState<any[]>([]);
  const [prs, setPrs] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [form, setForm] = useState({ pr_id: '', supplier_id: 'SUP-001' });

  async function load() {
    const [poList, prList] = await Promise.all([apiFetch('/api/pos'), apiFetch('/api/prs')]);
    setPos(poList);
    setPrs(prList.filter((p: any) => p.status === 'Approved'));
    apiFetch('/api/suppliers').then(setSuppliers).catch(() => setSuppliers([]));
  }
  useEffect(() => { load().catch((e) => notify(e.message, 'err')); }, [refreshTick]);

  async function createPo() {
    try {
      const po = await apiFetch('/api/pos/from-pr', { method: 'POST', body: JSON.stringify(form) });
      notify(`PO ${po.po_id} dibuat dari ${form.pr_id}.`);
      await load();
    } catch (e: any) { notify(e.message, 'err'); }
  }

  async function act(poId: string, act: 'approve' | 'release') {
    try {
      await apiFetch(`/api/pos/${poId}/${act}`, { method: 'POST', body: JSON.stringify({ catatan: `PO ${act}` }) });
      notify(`PO ${poId} berhasil di-${act}.`);
      await load();
    } catch (e: any) { notify(e.message, 'err'); }
  }

  async function emailPo(poId: string) {
    try {
      const r = await apiFetch(`/api/pos/${poId}/send-email`, { method: 'POST', body: JSON.stringify({}) });
      notify(`Email PO ${poId} ke ${r.recipient} (${r.status}).`);
    } catch (e: any) { notify(e.message, 'err'); }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-slate-800">PO01–PO03 — Purchase Order, Approval & Release</h2>
      {suppliers.length > 0 && (
        <div className="sap-card p-4 flex flex-wrap gap-3 items-end">
          <div>
            <label className="text-[11px] text-slate-500 block mb-1">PR Approved</label>
            <select className="sap-input" value={form.pr_id} onChange={(e) => setForm({ ...form, pr_id: e.target.value })}>
              <option value="">-- Pilih PR Approved --</option>
              {prs.map((p) => <option key={p.pr_id} value={p.pr_id}>{p.pr_id}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[11px] text-slate-500 block mb-1">Supplier</label>
            <select className="sap-input" value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}>
              {suppliers.map((s) => <option key={s.supplier_id} value={s.supplier_id}>{s.supplier_id} — {s.nama_supplier}</option>)}
            </select>
          </div>
          <button onClick={createPo} disabled={!form.pr_id} className="sap-btn-primary"><Plus className="w-3.5 h-3.5" /> Buat PO dari PR</button>
        </div>
      )}

      <div className="sap-card overflow-x-auto">
        <table className="sap-table">
          <thead><tr><th>PO ID</th><th>Rev</th><th>PR Ref</th><th>Supplier</th><th>Total Nilai</th><th>Deadline</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            {pos.map((po) => (
              <tr key={po.po_id}>
                <td className="font-mono font-semibold text-[#B45309]">{po.po_id}</td>
                <td>{po.revisi_ke}</td>
                <td className="font-mono">{po.pr_id}</td>
                <td>{po.supplier_name}</td>
                <td className="font-semibold">{formatIDR(po.total_nilai)}</td>
                <td>{po.tanggal_kirim}</td>
                <td><span className={`badge ${statusBadge(po.status)}`}>{po.status}</span></td>
                <td className="flex gap-1 flex-wrap">
                  {po.status === 'Pending Approval' && <button onClick={() => act(po.po_id, 'approve')} className="sap-btn-primary py-1">Approve ({po.current_level}/{po.required_levels})</button>}
                  {po.status === 'Approved' && <button onClick={() => act(po.po_id, 'release')} className="sap-btn-primary py-1">Release</button>}
                  <button onClick={() => downloadWithAuth(`/api/pos/${po.po_id}/pdf`, `${po.po_id}.pdf`)} className="sap-btn py-1"><FileText className="w-3 h-3" /> PDF</button>
                  <button onClick={() => emailPo(po.po_id)} className="sap-btn py-1"><Mail className="w-3 h-3" /> Email</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
