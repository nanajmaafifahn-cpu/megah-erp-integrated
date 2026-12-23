import React, { useEffect, useState } from 'react';
import { Bell, Plus, Printer, RefreshCw, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { apiFetch, formatIDR, formatNum, statusBadge } from '../api/client';
import { BarcodePrintModal, BarcodeScannerInput } from '../components/BarcodeTools';

// ---------------- MO01 ----------------
export function MonitoringPage({ notify, refreshTick }: { notify: (m: string, t?: 'ok' | 'err') => void; refreshTick: number }) {
  const [rows, setRows] = useState<any[]>([]);
  async function load() { setRows(await apiFetch('/api/monitoring/pos')); }
  useEffect(() => { load().catch((e) => notify(e.message, 'err')); }, [refreshTick]);

  async function checkDeadlines() {
    const r = await apiFetch('/api/monitoring/check-deadlines', { method: 'POST' });
    notify(`Pengecekan deadline selesai: ${r.notifications_created} notifikasi baru dibuat.`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-800">MO01 — PO Monitoring & Peringatan Deadline</h2>
          <p className="text-xs text-slate-500">Pemantauan real-time jumlah dipesan, diterima, sisa pesanan, dan peringatan H-3.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={checkDeadlines} className="sap-btn-primary"><Bell className="w-3.5 h-3.5" /> Cek Deadline (H-3)</button>
          <button onClick={load} className="sap-btn"><RefreshCw className="w-3.5 h-3.5" /> Muat Ulang</button>
        </div>
      </div>
      <div className="sap-card overflow-x-auto">
        <table className="sap-table">
          <thead><tr><th>PO ID</th><th>Supplier</th><th>Material</th><th>Dipesan</th><th>Diterima</th><th>Sisa</th><th>Fulfillment</th><th>Deadline</th><th>Sisa Hari</th><th>Alert</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.po_id}-${r.po_detail_id}`}>
                <td className="font-mono font-semibold text-[#B45309]">{r.po_id}</td>
                <td>{r.supplier_name}</td>
                <td>{r.material_id} — {r.material_name}</td>
                <td>{formatNum(r.qty_dipesan)}</td>
                <td>{formatNum(r.qty_diterima)}</td>
                <td className="font-bold">{formatNum(r.sisa_pesanan)}</td>
                <td className="min-w-[90px]">
                  <div className="flex items-center gap-1.5">
                    <div className="flex-1 h-2 bg-slate-100 rounded overflow-hidden"><div className="h-full bg-emerald-500" style={{ width: `${r.fulfillment_pct}%` }} /></div>
                    <span className="text-[11px]">{r.fulfillment_pct}%</span>
                  </div>
                </td>
                <td>{r.tanggal_kirim}</td>
                <td>{r.days_left} hari</td>
                <td><span className={`badge ${statusBadge(r.alert_state)}`}>{r.alert_state}</span></td>
                <td><span className={`badge ${statusBadge(r.status)}`}>{r.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- GR01 ----------------
export function GRPage({ notify, refreshTick }: { notify: (m: string, t?: 'ok' | 'err') => void; refreshTick: number }) {
  const [pos, setPos] = useState<any[]>([]);
  const [whs, setWhs] = useState<any[]>([]);
  const [grs, setGrs] = useState<any[]>([]);
  const [ncrs, setNcrs] = useState<any[]>([]);
  const [selPo, setSelPo] = useState('');
  const [selWh, setSelWh] = useState('WH-RM');
  const [qty, setQty] = useState('1');
  const [spk, setSpk] = useState('SPK-2026-001');
  const [qiGr, setQiGr] = useState<string | null>(null);
  const [qiHasil, setQiHasil] = useState('Lulus');
  const [qiNote, setQiNote] = useState('');
  const [qiFile, setQiFile] = useState<File | null>(null);
  const [printCode, setPrintCode] = useState<{ code: string; label?: string } | null>(null);

  async function load() {
    const [p, w, g, n] = await Promise.all([apiFetch('/api/pos'), apiFetch('/api/warehouses'), apiFetch('/api/grs'), apiFetch('/api/ncrs')]);
    setPos(p.filter((x: any) => ['Released', 'Partially Received'].includes(x.status)));
    setWhs(w);
    setGrs(g);
    setNcrs(n);
  }
  useEffect(() => { load().catch((e) => notify(e.message, 'err')); }, [refreshTick]);

  const activePo = pos.find((p) => p.po_id === selPo);

  async function createGr(e: React.FormEvent) {
    e.preventDefault();
    if (!activePo || !activePo.details.length) return;
    try {
      const pd = activePo.details.find((d: any) => d.sisa_pesanan > 0) || activePo.details[0];
      const gr = await apiFetch('/api/grs', {
        method: 'POST',
        body: JSON.stringify({
          po_id: activePo.po_id,
          warehouse_id: selWh,
          spk_number: spk,
          details: [{ po_detail_id: pd.po_detail_id, quantity: Number(qty) }],
        }),
      });
      notify(`GR ${gr.gr_id} dibuat (status Received). Lanjutkan Quality Inspection.`);
      await load();
    } catch (err: any) { notify(err.message, 'err'); }
  }

  async function submitQi(e: React.FormEvent) {
    e.preventDefault();
    if (!qiGr) return;
    const fd = new FormData();
    fd.append('hasil_pemeriksaan', qiHasil);
    fd.append('catatan', qiNote);
    fd.append('tindak_lanjut', 'Retur');
    if (qiFile) fd.append('foto', qiFile);
    try {
      await apiFetch(`/api/grs/${qiGr}/inspect`, { method: 'POST', body: fd });
      notify(`Quality Inspection ${qiGr}: ${qiHasil}.`);
      setQiGr(null); setQiNote(''); setQiFile(null);
      await load();
    } catch (err: any) { notify(err.message, 'err'); }
  }

  async function postGr(grId: string) {
    try {
      const r = await apiFetch(`/api/grs/${grId}/post`, { method: 'POST', body: JSON.stringify({}) });
      notify(`GR ${r.gr_id} Posted! Stok, lot & serial otomatis diperbarui.`);
      await load();
    } catch (err: any) { notify(err.message, 'err'); }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-slate-800">GR01 — Goods Receipt (Partial), Quality Inspection & NCR</h2>
      <form onSubmit={createGr} className="sap-card p-4 grid md:grid-cols-5 gap-3 items-end">
        <div className="md:col-span-2">
          <label className="text-[11px] text-slate-500 block mb-1">PO (Released / Partially Received)</label>
          <select className="sap-input" value={selPo} onChange={(e) => setSelPo(e.target.value)} required>
            <option value="">-- Pilih PO --</option>
            {pos.map((p) => <option key={p.po_id} value={p.po_id}>{p.po_id} — {p.supplier_name}</option>)}
          </select>
        </div>
        <div>
          <label className="text-[11px] text-slate-500 block mb-1">Gudang Tujuan</label>
          <select className="sap-input" value={selWh} onChange={(e) => setSelWh(e.target.value)}>
            {whs.map((w) => <option key={w.warehouse_id} value={w.warehouse_id}>{w.warehouse_id} — {w.nama_gudang}</option>)}
          </select>
        </div>
        <div>
          <label className="text-[11px] text-slate-500 block mb-1">Qty Terima</label>
          <input type="number" step="0.01" min="0.01" className="sap-input" value={qty} onChange={(e) => setQty(e.target.value)} required />
        </div>
        <button type="submit" className="sap-btn-primary justify-center"><Plus className="w-3.5 h-3.5" /> Buat GR</button>
      </form>

      {qiGr && (
        <form onSubmit={submitQi} className="sap-card p-4 border-[#0F172A] bg-[#FEF3C7]/60/40 space-y-3">
          <div className="font-semibold text-xs text-slate-800">Quality Inspection untuk {qiGr}</div>
          <div className="grid md:grid-cols-3 gap-3">
            <select className="sap-input" value={qiHasil} onChange={(e) => setQiHasil(e.target.value)}>
              <option value="Lulus">Lulus</option>
              <option value="Tidak Lulus">Tidak Lulus</option>
              <option value="Perlu Tindak Lanjut">Perlu Tindak Lanjut</option>
            </select>
            <input className="sap-input" placeholder="Catatan pemeriksaan..." value={qiNote} onChange={(e) => setQiNote(e.target.value)} />
            <input type="file" accept="image/*" className="text-xs" onChange={(e) => setQiFile(e.target.files?.[0] || null)} />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="sap-btn-primary">Simpan Hasil QI</button>
            <button type="button" onClick={() => setQiGr(null)} className="sap-btn">Batal</button>
          </div>
        </form>
      )}

      <div className="sap-card overflow-x-auto">
        <table className="sap-table">
          <thead><tr><th>GR ID</th><th>PO ID</th><th>Gudang</th><th>Item / Lot / Serial</th><th>QI</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            {grs.map((g) => (
              <tr key={g.gr_id}>
                <td className="font-mono font-semibold text-[#B45309]">{g.gr_id}</td>
                <td className="font-mono">{g.po_id}</td>
                <td>{g.warehouse_id}</td>
                <td>
                  {g.details.map((d: any) => (
                    <div key={d.gr_detail_id} className="flex items-center gap-1.5">
                      <span>{d.material_id} ({formatNum(d.quantity)})</span>
                      {d.serial_number && (
                        <button onClick={() => setPrintCode({ code: d.serial_number, label: `${d.material_id} | Lot ${d.lot_number}` })} className="text-[#B45309] hover:underline font-mono text-[11px] flex items-center gap-0.5">
                          <Printer className="w-3 h-3" /> {d.serial_number}
                        </button>
                      )}
                    </div>
                  ))}
                </td>
                <td>{g.inspections.length ? <span className={`badge ${statusBadge(g.inspections[g.inspections.length - 1].hasil_pemeriksaan)}`}>{g.inspections[g.inspections.length - 1].hasil_pemeriksaan}</span> : '-'}</td>
                <td><span className={`badge ${statusBadge(g.status)}`}>{g.status}</span></td>
                <td className="flex gap-1">
                  {g.status === 'Received' && <button onClick={() => setQiGr(g.gr_id)} className="sap-btn py-1">Inspeksi QI</button>}
                  {g.status === 'Inspected' && <button onClick={() => postGr(g.gr_id)} className="sap-btn-primary py-1"><CheckCircle2 className="w-3 h-3" /> Post GR</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {ncrs.length > 0 && (
        <div className="sap-card overflow-x-auto">
          <div className="px-3 py-2 border-b font-semibold text-xs bg-red-50 text-red-800">Daftar NCR (Ketidaksesuaian Kualitas)</div>
          <table className="sap-table">
            <thead><tr><th>NCR ID</th><th>GR ID</th><th>Deskripsi</th><th>Tindak Lanjut</th><th>Status</th></tr></thead>
            <tbody>{ncrs.map((n) => <tr key={n.ncr_id}><td>#{n.ncr_id}</td><td className="font-mono">{n.gr_id}</td><td>{n.deskripsi}</td><td>{n.tindak_lanjut}</td><td><span className={`badge ${statusBadge(n.status)}`}>{n.status}</span></td></tr>)}</tbody>
          </table>
        </div>
      )}

      {printCode && <BarcodePrintModal code={printCode.code} label={printCode.label} onClose={() => setPrintCode(null)} />}
    </div>
  );
}

// ---------------- INV01 ----------------
export function InventoryPage({ notify, refreshTick }: { notify: (m: string, t?: 'ok' | 'err') => void; refreshTick: number }) {
  const [inv, setInv] = useState<any[]>([]);
  const [lots, setLots] = useState<any[]>([]);
  const [scan, setScan] = useState('');
  const [tab, setTab] = useState<'stock' | 'lot'>('stock');
  const [printCode, setPrintCode] = useState<{ code: string; label?: string } | null>(null);

  async function load() {
    const [i, l] = await Promise.all([apiFetch('/api/inventory'), apiFetch('/api/inventory/lot-serials')]);
    setInv(i); setLots(l);
  }
  useEffect(() => { load().catch((e) => notify(e.message, 'err')); }, [refreshTick]);

  const filteredInv = inv.filter((x) => !scan || `${x.material_id} ${x.material_name} ${x.barcode} ${x.warehouse_id}`.toLowerCase().includes(scan.toLowerCase()));
  const filteredLots = lots.filter((x) => !scan || `${x.lot_number} ${x.serial_number} ${x.material_id} ${x.spk_number || ''}`.toLowerCase().includes(scan.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-2">
        <h2 className="text-lg font-bold text-slate-800">INV01 — Inventory Dual UOM, Lot/Serial & Barcode</h2>
        <div className="flex gap-1.5">
          <button onClick={() => setTab('stock')} className={tab === 'stock' ? 'sap-btn-primary' : 'sap-btn'}>Stok per Gudang</button>
          <button onClick={() => setTab('lot')} className={tab === 'lot' ? 'sap-btn-primary' : 'sap-btn'}>Lot & Serial Number</button>
        </div>
      </div>
      <div className="sap-card p-3 max-w-md">
        <BarcodeScannerInput value={scan} onChange={setScan} onScan={(c) => { setScan(c); notify(`Filter barcode/serial: ${c}`); }} placeholder="Scan barcode material, lot, serial, atau SPK..." />
      </div>

      {tab === 'stock' ? (
        <div className="sap-card overflow-x-auto">
          <table className="sap-table">
            <thead><tr><th>Material</th><th>Nama</th><th>Family / Kadar</th><th>Gudang</th><th>Tipe</th><th>Stok Qty</th><th>Stok Berat</th><th>Barcode</th></tr></thead>
            <tbody>
              {filteredInv.map((x) => (
                <tr key={x.inventory_id}>
                  <td className="font-mono font-semibold text-[#B45309]">{x.material_id}</td>
                  <td>{x.material_name}</td>
                  <td>{x.family} {x.kadar ? `(${x.kadar})` : ''}</td>
                  <td>{x.warehouse_id}</td>
                  <td><span className="badge bg-[#FEF3C7] text-[#92400E]">{x.tipe_gudang}</span></td>
                  <td className="font-bold">{formatNum(x.stock)} {x.uom_jumlah}</td>
                  <td className="font-semibold">{formatNum(x.stock_berat)} {x.uom_berat}</td>
                  <td><button onClick={() => setPrintCode({ code: x.barcode, label: x.material_name })} className="sap-btn py-1 font-mono"><Printer className="w-3 h-3" /> {x.barcode}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="sap-card overflow-x-auto">
          <table className="sap-table">
            <thead><tr><th>Serial Number</th><th>Lot Number</th><th>Material</th><th>Gudang</th><th>Qty</th><th>Berat</th><th>SPK</th><th>Status</th><th>Cetak</th></tr></thead>
            <tbody>
              {filteredLots.length === 0 ? <tr><td colSpan={9} className="text-center text-slate-400 py-6">Lot & serial otomatis terbuat saat GR berstatus Posted.</td></tr> : filteredLots.map((ls) => (
                <tr key={ls.lot_serial_id}>
                  <td className="font-mono font-semibold text-[#B45309]">{ls.serial_number}</td>
                  <td className="font-mono">{ls.lot_number}</td>
                  <td>{ls.material_id}</td>
                  <td>{ls.warehouse_id}</td>
                  <td>{formatNum(ls.quantity)}</td>
                  <td>{formatNum(ls.berat)}</td>
                  <td className="font-mono">{ls.spk_number || '-'}</td>
                  <td><span className={`badge ${statusBadge(ls.status)}`}>{ls.status}</span></td>
                  <td><button onClick={() => setPrintCode({ code: ls.serial_number, label: `Lot ${ls.lot_number}` })} className="sap-btn py-1"><Printer className="w-3 h-3" /> Barcode</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {printCode && <BarcodePrintModal code={printCode.code} label={printCode.label} onClose={() => setPrintCode(null)} />}
    </div>
  );
}

// ---------------- MD01 ----------------
export function MasterDataPage({ notify }: { notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [tab, setTab] = useState<'materials' | 'boms' | 'warehouses' | 'employees' | 'uoms'>('materials');
  const [data, setData] = useState<any[]>([]);
  useEffect(() => {
    apiFetch(`/api/${tab}`).then(setData).catch((e) => notify(e.message, 'err'));
  }, [tab]);

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-slate-800">MD01 — Master Data</h2>
      <div className="flex flex-wrap gap-1.5">
        {(['materials', 'boms', 'warehouses', 'employees', 'uoms'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={tab === t ? 'sap-btn-primary capitalize' : 'sap-btn capitalize'}>{t}</button>
        ))}
      </div>
      <div className="sap-card overflow-x-auto">
        {tab === 'materials' && (
          <table className="sap-table">
            <thead><tr><th>Kode</th><th>Nama</th><th>Kategori</th><th>Family</th><th>Jenis</th><th>Kadar</th><th>UOM Qty/Berat</th><th>Barcode</th><th>Estimasi</th></tr></thead>
            <tbody>{data.map((m) => <tr key={m.material_id}><td className="font-mono text-[#B45309] font-semibold">{m.material_id}</td><td>{m.nama_material}</td><td>{m.kategori}</td><td>{m.family}</td><td>{m.jenis}</td><td>{m.kadar || '-'}</td><td>{m.uom_jumlah_id} / {m.uom_berat_id}</td><td className="font-mono">{m.barcode}</td><td>{formatIDR(m.harga_estimasi)}</td></tr>)}</tbody>
          </table>
        )}
        {tab === 'boms' && (
          <table className="sap-table">
            <thead><tr><th>BOM ID</th><th>Produk</th><th>Versi</th><th>Routing</th><th>Komponen</th><th>Status</th></tr></thead>
            <tbody>{data.map((b) => <tr key={b.bom_id}><td className="font-mono text-[#B45309] font-semibold">{b.bom_id}</td><td>{b.product_name}</td><td>{b.versi}</td><td>{b.routing_info}</td><td>{b.details?.map((d: any) => `${d.material_id} (${d.quantity})`).join(', ')}</td><td><span className={`badge ${statusBadge(b.status)}`}>{b.status}</span></td></tr>)}</tbody>
          </table>
        )}
        {tab === 'warehouses' && (
          <table className="sap-table">
            <thead><tr><th>ID</th><th>Nama Gudang</th><th>Tipe</th><th>Lokasi</th><th>Cabang</th></tr></thead>
            <tbody>{data.map((w) => <tr key={w.warehouse_id}><td className="font-mono text-[#B45309]">{w.warehouse_id}</td><td>{w.nama_gudang}</td><td>{w.tipe_gudang}</td><td>{w.lokasi}</td><td>{w.branch_code}</td></tr>)}</tbody>
          </table>
        )}
        {tab === 'employees' && (
          <table className="sap-table">
            <thead><tr><th>ID</th><th>Nama</th><th>Jabatan</th><th>Departemen</th><th>Batas Approval</th><th>Cabang</th></tr></thead>
            <tbody>{data.map((e) => <tr key={e.employee_id}><td className="font-mono">{e.employee_id}</td><td>{e.nama}</td><td>{e.jabatan}</td><td>{e.departemen}</td><td>{formatIDR(e.batas_approval)}</td><td>{e.branch_code}</td></tr>)}</tbody>
          </table>
        )}
        {tab === 'uoms' && (
          <table className="sap-table">
            <thead><tr><th>UOM ID</th><th>Nama</th><th>Tipe</th><th>Faktor Konversi</th></tr></thead>
            <tbody>{data.map((u) => <tr key={u.uom_id}><td className="font-mono font-semibold">{u.uom_id}</td><td>{u.nama_uom}</td><td>{u.tipe}</td><td>{u.faktor_konversi}</td></tr>)}</tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ---------------- INVF01 (Optional) ----------------
export function InvoicePage({ notify }: { notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [err, setErr] = useState('');
  useEffect(() => { apiFetch('/api/invoices').then(setRows).catch((e) => setErr(e.message)); }, []);
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-slate-800">INVF01 — Verifikasi Invoice (Modul Opsional)</h2>
        <p className="text-xs text-slate-500">Hanya verifikasi kesesuaian PO/GR — pembayaran supplier berada di luar ruang lingkup.</p>
      </div>
      {err ? <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded">{err}</div> : (
        <div className="sap-card overflow-x-auto">
          <table className="sap-table">
            <thead><tr><th>ID Verifikasi</th><th>No. Invoice Supplier</th><th>PO ID</th><th>GR ID</th><th>Nilai</th><th>Status</th></tr></thead>
            <tbody>{rows.length === 0 ? <tr><td colSpan={6} className="text-center text-slate-400 py-6">Belum ada invoice yang diverifikasi.</td></tr> : rows.map((i) => <tr key={i.invoice_id}><td className="font-mono">{i.invoice_id}</td><td>{i.nomor_invoice_supplier}</td><td className="font-mono">{i.po_id}</td><td className="font-mono">{i.gr_id || '-'}</td><td>{formatIDR(i.nilai_invoice)}</td><td><span className={`badge ${statusBadge(i.status)}`}>{i.status}</span></td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------------- CFG01 & AUD01 ----------------
export function ConfigPage({ notify, onConfigChanged }: { notify: (m: string, t?: 'ok' | 'err') => void; onConfigChanged: () => void }) {
  const [configs, setConfigs] = useState<any[]>([]);
  const [rules, setRules] = useState<any[]>([]);
  async function load() {
    const [c, r] = await Promise.all([apiFetch('/api/configs'), apiFetch('/api/approval-rules')]);
    setConfigs(c); setRules(r);
  }
  useEffect(() => { load().catch((e) => notify(e.message, 'err')); }, []);

  async function save(key: string, val: string) {
    try {
      await apiFetch(`/api/configs/${key}`, { method: 'PUT', body: JSON.stringify({ config_value: val }) });
      notify(`Konfigurasi ${key} diperbarui.`);
      onConfigChanged();
      await load();
    } catch (e: any) { notify(e.message, 'err'); }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-slate-800">CFG01 — Konfigurasi Sistem & Batas Approval</h2>
      <div className="sap-card overflow-x-auto">
        <table className="sap-table">
          <thead><tr><th>Parameter</th><th>Deskripsi</th><th>Nilai</th><th>Aksi</th></tr></thead>
          <tbody>
            {configs.map((c) => (
              <tr key={c.config_key}>
                <td className="font-mono font-semibold">{c.config_key}</td>
                <td className="whitespace-normal">{c.description}</td>
                <td><input className="sap-input w-48" defaultValue={c.config_value} id={`cfg-${c.config_key}`} /></td>
                <td><button onClick={() => save(c.config_key, (document.getElementById(`cfg-${c.config_key}`) as HTMLInputElement).value)} className="sap-btn-primary py-1">Simpan</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="sap-card overflow-x-auto">
        <div className="px-3 py-2 border-b text-xs font-semibold flex items-center gap-1.5 bg-slate-50"><ShieldCheck className="w-4 h-4 text-[#B45309]" /> Aturan Approval Bertingkat</div>
        <table className="sap-table">
          <thead><tr><th>Dokumen</th><th>Level</th><th>Nilai Min</th><th>Nilai Max</th><th>Role Wajib</th><th>Deskripsi</th></tr></thead>
          <tbody>{rules.map((r) => <tr key={r.rule_id}><td className="font-semibold">{r.doc_type}</td><td>Level {r.level}</td><td>{formatIDR(r.min_value)}</td><td>{r.max_value ? formatIDR(r.max_value) : 'Tanpa batas'}</td><td><span className="badge bg-[#FEF3C7] text-[#92400E]">{r.required_role}</span></td><td>{r.description}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

export function AuditLogPage({ notify }: { notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { apiFetch('/api/audit-logs').then(setRows).catch((e) => notify(e.message, 'err')); }, []);
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-slate-800">AUD01 — Audit Trail & Riwayat Perubahan</h2>
      <div className="sap-card overflow-x-auto">
        <table className="sap-table">
          <thead><tr><th>Waktu</th><th>Entitas</th><th>ID</th><th>Aksi</th><th>User</th><th>Perubahan</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.log_id}><td className="text-[11px]">{new Date(r.waktu).toLocaleString('id-ID')}</td><td className="font-semibold">{r.entity}</td><td className="font-mono">{r.entity_id}</td><td><span className="badge bg-slate-100 text-slate-700">{r.aksi}</span></td><td>{r.user}</td><td className="font-mono text-[10px] max-w-xs truncate">{JSON.stringify(r.nilai_sesudah)}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- USR01 (Admin User & Role Access Management) ----------------
export function UsersPage({ notify }: { notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<string[]>(['Admin', 'Manajemen', 'PPIC', 'Production', 'Warehouse', 'Purchasing', 'Finance']);
  const [form, setForm] = useState({ username: '', nama: '', password: '', role: 'Purchasing', branch_code: 'HO', departemen: 'Purchasing', batas_approval: '25000000' });
  const [resetId, setResetId] = useState<number | null>(null);
  const [resetPass, setResetPass] = useState('');

  async function load() {
    const res = await apiFetch('/api/auth/users');
    setUsers(res.users || []);
    if (res.roles) setRoles(res.roles);
  }
  useEffect(() => { load().catch((e) => notify(e.message, 'err')); }, []);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/auth/users', {
        method: 'POST',
        body: JSON.stringify({
          username: form.username,
          nama: form.nama || form.username,
          password: form.password,
          role: form.role,
          branch_code: form.branch_code,
          default_client: form.branch_code === 'SBY' ? '200' : '100',
          departemen: form.departemen || form.role,
          batas_approval: Number(form.batas_approval) || 0,
        }),
      });
      notify(`User '${form.username}' berhasil dibuat dengan akses role ${form.role}!`);
      setForm({ username: '', nama: '', password: '', role: 'Purchasing', branch_code: 'HO', departemen: 'Purchasing', batas_approval: '25000000' });
      await load();
    } catch (err: any) { notify(err.message, 'err'); }
  }

  async function updateUser(userId: number, patch: any, label: string) {
    try {
      await apiFetch(`/api/auth/users/${userId}`, { method: 'PUT', body: JSON.stringify(patch) });
      notify(label);
      setResetId(null);
      setResetPass('');
      await load();
    } catch (err: any) { notify(err.message, 'err'); }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-slate-800">USR01 — Manajemen User & Hak Akses per Pengguna</h2>
        <p className="text-xs text-slate-500">Tambahkan akun sesuai nama pengguna yang ingin masuk. Menu, Launchpad, dan hak API otomatis menyesuaikan role user.</p>
      </div>

      <form onSubmit={createUser} className="sap-card p-4 space-y-3">
        <div className="text-xs font-semibold text-slate-700">Tambah User Baru</div>
        <div className="grid md:grid-cols-6 gap-3 items-end">
          <div>
            <label className="text-[11px] text-slate-500 block mb-1">Username</label>
            <input className="sap-input" placeholder="cth: rina" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
          </div>
          <div>
            <label className="text-[11px] text-slate-500 block mb-1">Nama Lengkap</label>
            <input className="sap-input" placeholder="Rina Wijaya" value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} />
          </div>
          <div>
            <label className="text-[11px] text-slate-500 block mb-1">Password</label>
            <input type="password" className="sap-input" placeholder="min 4 kar." value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          </div>
          <div>
            <label className="text-[11px] text-slate-500 block mb-1">Role / Hak Akses</label>
            <select className="sap-input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value, departemen: e.target.value })}>
              {roles.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[11px] text-slate-500 block mb-1">Cabang / Client</label>
            <select className="sap-input" value={form.branch_code} onChange={(e) => setForm({ ...form, branch_code: e.target.value })}>
              <option value="HO">HO — Client 100</option>
              <option value="SBY">SBY — Client 200</option>
            </select>
          </div>
          <button type="submit" className="sap-btn-primary justify-center"><Plus className="w-3.5 h-3.5" /> Buat User</button>
        </div>
      </form>

      {resetId !== null && (
        <div className="sap-card p-3 border-[#0F172A] bg-[#FEF3C7]/60/40 flex flex-wrap gap-2 items-center">
          <span className="text-xs font-semibold">Reset Password User #{resetId}:</span>
          <input type="password" className="sap-input w-48" placeholder="Password baru" value={resetPass} onChange={(e) => setResetPass(e.target.value)} />
          <button onClick={() => updateUser(resetId, { new_password: resetPass }, 'Password berhasil direset.')} className="sap-btn-primary">Simpan</button>
          <button onClick={() => { setResetId(null); setResetPass(''); }} className="sap-btn">Batal</button>
        </div>
      )}

      <div className="sap-card overflow-x-auto">
        <table className="sap-table">
          <thead><tr><th>Username</th><th>Nama</th><th>Role</th><th>Client / Cabang</th><th>Batas Approval</th><th>Akses Modul</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.user_id}>
                <td className="font-mono font-semibold text-[#B45309]">{u.username}</td>
                <td>{u.nama}</td>
                <td>
                  <select className="border border-slate-200 rounded px-1.5 py-0.5 text-xs bg-white" value={u.role} onChange={(e) => updateUser(u.user_id, { role: e.target.value }, `Role '${u.username}' diubah ke ${e.target.value}.`)}>
                    {roles.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </td>
                <td>C{u.default_client} / {u.branch_code}</td>
                <td>{formatIDR(u.batas_approval)}</td>
                <td className="text-[10px] text-slate-600 max-w-xs whitespace-normal">{(u.modules || []).includes('*') ? 'Semua Modul (*)' : (u.modules || []).join(', ')}</td>
                <td><span className={`badge ${u.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{u.is_active ? 'Aktif' : 'Nonaktif'}</span></td>
                <td className="flex gap-1">
                  <button onClick={() => setResetId(u.user_id)} className="sap-btn py-1">Reset Pass</button>
                  <button onClick={() => updateUser(u.user_id, { is_active: !u.is_active }, `Status '${u.username}' diperbarui.`)} className="sap-btn py-1">{u.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
