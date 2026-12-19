import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Search,
  Check,
  X,
  Trash2,
  CreditCard,
  AlertTriangle,
  Eye,
  Send,
} from 'lucide-react';
import { api, formatRp, formatFixed, formatNum } from '../../services/api';
import { KaratBadge, LocationBadge } from '../../components/Badges';

function OrderStatusBadge({ status }) {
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

export default function SalesOrdersPage({
  scope = 'orders', // 'quotations' | 'orders'
  onNotify,
  refreshKey,
  currentUser,
}) {
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [catalog, setCatalog] = useState({ branches: [], lots: [], rules: { maxNoApproval: 50000000, maxDisc: 5 } });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Create Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [customerId, setCustomerId] = useState('C002');
  const [branchId, setBranchId] = useState('TP');
  const [notes, setNotes] = useState('');
  const [selectedLotSerial, setSelectedLotSerial] = useState('');
  const [draftLines, setDraftLines] = useState([]);
  const [saving, setSaving] = useState(false);

  // Detail Modal State
  const [detailOrder, setDetailOrder] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('Transfer');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ordRes, custRes, catRes] = await Promise.all([
        api.getSalesOrders({ scope, search }),
        api.getSalesCustomers(),
        api.getSalesCatalog(),
      ]);
      setOrders(ordRes.orders || []);
      setCustomers(custRes.customers || []);
      setCatalog(catRes || { branches: [], lots: [] });
    } catch (err) {
      onNotify?.('error', err.message || 'Gagal memuat data pesanan');
    } finally {
      setLoading(false);
    }
  }, [scope, search, onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  const activeCustomer = customers.find((c) => c.id === customerId) || { tipe: 'Retail' };

  const computeLineSubtotal = (lot, qtyBase, discPct) => {
    const isReseller = activeCustomer.tipe === 'Reseller';
    const ppg = isReseller ? Number(lot.reseller_ppg) : Number(lot.retail_ppg);
    const qb = Number(qtyBase || 0);
    const qa = qb / Number(lot.conversion_rate || 1);
    const base = qb * ppg + Number(lot.making_fee || 0) * qa;
    return Math.round(base * (1 - Number(discPct || 0) / 100));
  };

  const handleAddDraftLot = (serial) => {
    const lot = (catalog.lots || []).find((l) => l.serial_number === serial);
    if (!lot) return;
    if (draftLines.some((l) => l.lot.serial_number === serial)) {
      onNotify?.('info', `${serial} sudah ada di pesanan`);
      return;
    }
    setDraftLines((prev) => [...prev, { lot, qty_base: String(lot.qty_base), disc_pct: '0' }]);
    setSelectedLotSerial('');
  };

  const draftTotal = draftLines.reduce(
    (sum, item) => sum + computeLineSubtotal(item.lot, item.qty_base, item.disc_pct),
    0
  );

  const handleSubmitCreate = async (confirmImmediately) => {
    if (draftLines.length === 0) {
      onNotify?.('error', 'Pilih minimal 1 lot barang FG dari stok MM');
      return;
    }
    setSaving(true);
    try {
      const res = await api.createSalesOrder({
        customer_id: customerId,
        branch_id: branchId,
        notes,
        sales_person: currentUser?.full_name || 'Staff Sales',
        actor_role: currentUser?.role || 'SALES',
        confirm_immediately: confirmImmediately,
        lines: draftLines.map((item) => ({
          serial_number: item.lot.serial_number,
          qty_base: Number(item.qty_base),
          disc_pct: Number(item.disc_pct || 0),
        })),
      });
      onNotify?.('success', res.message);
      setCreateOpen(false);
      setDraftLines([]);
      setNotes('');
      await loadData();
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const runOrderAction = async (order, action) => {
    setActionBusy(true);
    try {
      const res = await api.actionSalesOrder(order.so_number, {
        action,
        actor_name: currentUser?.full_name || 'Manager ERP',
        actor_role: currentUser?.role || 'ADMIN',
      });
      onNotify?.('success', res.message);
      setDetailOrder(res.order);
      await loadData();
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handlePayInvoice = async () => {
    if (!detailOrder?.invoice) return;
    setActionBusy(true);
    try {
      const res = await api.paySalesInvoice(detailOrder.invoice.invoice_number, {
        amount: Number(payAmount),
        method: payMethod,
      });
      onNotify?.('success', res.message);
      setDetailOrder((prev) => (prev ? { ...prev, invoice: res.invoice } : null));
      setPayAmount('');
      await loadData();
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const openDetail = (order) => {
    setDetailOrder(order);
    if (order.invoice) {
      const rem = Math.max(0, Number(order.invoice.total || 0) - Number(order.invoice.paid || 0));
      setPayAmount(String(rem));
    } else {
      setPayAmount('');
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="card-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              scope === 'quotations'
                ? 'Cari nomor quotation / pelanggan...'
                : 'Cari nomor SO / pelanggan / serial...'
            }
            className="input-field h-9 w-64 pl-9 text-xs"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setDraftLines([]);
            setNotes('');
            setCreateOpen(true);
          }}
          className="btn-primary h-9 px-4 text-xs"
        >
          <Plus className="h-4 w-4" />
          <span>{scope === 'quotations' ? 'Buat Quotation' : 'Buat Sales Order'}</span>
        </button>
      </div>

      {/* Table */}
      <div className="card-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#DCE1E8] bg-[#EEF0F4] text-xs font-bold uppercase tracking-wide text-[#475569]">
              <tr>
                <th className="px-5 py-3.5">Nomor</th>
                <th className="px-3 py-3.5">Tanggal</th>
                <th className="px-4 py-3.5">Pelanggan</th>
                <th className="px-3 py-3.5">Cabang</th>
                <th className="px-3 py-3.5">Lot FG / SPK</th>
                <th className="px-4 py-3.5 text-right">Total</th>
                <th className="px-3 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE1E8]/70">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-sm font-medium text-[#475569]">
                    {loading ? 'Memuat data...' : 'Belum ada dokumen'}
                  </td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr
                    key={o.so_number}
                    onClick={() => openDetail(o)}
                    className="cursor-pointer transition-colors hover:bg-[#EEF0F4]/60"
                  >
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#1E3A5F]">
                      {o.so_number}
                    </td>
                    <td className="px-3 py-3.5 font-mono text-xs text-[#475569]">{o.order_date}</td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-[#0F172A]">{o.customer_name}</div>
                      <div className="text-xs font-medium text-[#475569]">{o.customer_type}</div>
                    </td>
                    <td className="px-3 py-3.5 text-xs font-medium text-[#475569]">{o.branch_name}</td>
                    <td className="px-3 py-3.5 font-mono text-xs text-[#0F172A]">
                      {(o.lines || []).map((l) => (
                        <div key={l.serial_number}>
                          {l.serial_number}{' '}
                          {l.spk_number && (
                            <span className="text-[11px] text-[#92400E]">({l.spk_number})</span>
                          )}
                        </div>
                      ))}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-bold text-[#0F172A] tabular-nums">
                      {formatRp(o.total_amount)}
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <OrderStatusBadge status={o.status} />
                        {o.invoice && <OrderStatusBadge status={o.invoice.status} />}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetail(o);
                        }}
                        className="btn-secondary h-8 px-3 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#475569]" />
                        <span>Detail</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Quotation / Sales Order Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1221]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#DCE1E8] bg-[#FDFCFA] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#DCE1E8] px-6 py-4">
              <h3 className="text-base font-bold text-[#0F172A]">
                {scope === 'quotations' ? 'Buat Quotation Baru' : 'Buat Sales Order Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1.5 text-[#475569] hover:bg-[#EEF0F4] hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {/* Step 1: Pelanggan & Cabang */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#475569]">Pelanggan</label>
                  <select
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                    className="input-field h-10 text-xs"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.tipe})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#475569]">Lokasi / Cabang</label>
                  <select
                    value={branchId}
                    onChange={(e) => setBranchId(e.target.value)}
                    className="input-field h-10 text-xs"
                  >
                    {(catalog.branches || []).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Step 2: Pilih Lot FG Real-Time dari MM */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold text-[#475569]">
                  Pilih Lot Barang Jadi (FG) dari Stok MM ({(catalog.lots || []).length} lot tersedia)
                </label>
                <div className="flex gap-2">
                  <select
                    value={selectedLotSerial}
                    onChange={(e) => {
                      setSelectedLotSerial(e.target.value);
                      if (e.target.value) handleAddDraftLot(e.target.value);
                    }}
                    className="input-field h-10 flex-1 font-mono text-xs"
                  >
                    <option value="">-- Pilih Serial Lot FG (Real-time dari MM) --</option>
                    {(catalog.lots || []).map((l) => (
                      <option key={l.serial_number} value={l.serial_number}>
                        {l.serial_number} · {l.material_name} ({l.karat_spec}) · {formatFixed(l.qty_base)} {l.base_uom} · {l.spk_number || 'Non-SPK'} [{l.location === 'CABANG_MARKETING' ? 'Cabang' : 'Gudang'}]
                      </option>
                    ))}
                  </select>
                </div>

                {draftLines.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-[#DCE1E8] bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#DCE1E8] bg-[#EEF0F4] font-bold uppercase text-[#475569]">
                        <tr>
                          <th className="px-3 py-2.5">Serial / SPK</th>
                          <th className="px-3 py-2.5">Produk</th>
                          <th className="px-3 py-2.5">Berat ({draftLines[0]?.lot.base_uom})</th>
                          <th className="px-3 py-2.5">Diskon %</th>
                          <th className="px-3 py-2.5 text-right">Subtotal</th>
                          <th className="px-2 py-2.5" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DCE1E8]/70">
                        {draftLines.map((item, idx) => {
                          const sub = computeLineSubtotal(item.lot, item.qty_base, item.disc_pct);
                          return (
                            <tr key={item.lot.serial_number}>
                              <td className="px-3 py-2.5 font-mono font-bold text-[#1E3A5F]">
                                <div>{item.lot.serial_number}</div>
                                <div className="text-[11px] font-semibold text-[#92400E]">
                                  {item.lot.spk_number || '—'}
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="font-semibold text-[#0F172A]">{item.lot.material_name}</div>
                                <div className="mt-0.5 flex items-center gap-1">
                                  <KaratBadge karat={item.lot.karat_spec} />
                                  <LocationBadge location={item.lot.location} />
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                <input
                                  type="number"
                                  step="any"
                                  min="0.01"
                                  max={item.lot.qty_base}
                                  value={item.qty_base}
                                  onChange={(e) =>
                                    setDraftLines((prev) =>
                                      prev.map((x, i) => (i === idx ? { ...x, qty_base: e.target.value } : x))
                                    )
                                  }
                                  className="input-field h-8 w-24 font-mono text-xs"
                                />
                                <div className="mt-0.5 text-[10px] font-medium text-[#475569]">
                                  Maks {formatFixed(item.lot.qty_base)} {item.lot.base_uom}
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                <input
                                  type="number"
                                  step="0.5"
                                  min="0"
                                  max="100"
                                  value={item.disc_pct}
                                  onChange={(e) =>
                                    setDraftLines((prev) =>
                                      prev.map((x, i) => (i === idx ? { ...x, disc_pct: e.target.value } : x))
                                    )
                                  }
                                  className="input-field h-8 w-16 font-mono text-xs"
                                />
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold text-[#0F172A]">
                                {formatRp(sub)}
                              </td>
                              <td className="px-2 py-2.5 text-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftLines((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  className="rounded p-1 text-[#991B1B] hover:bg-[#FEE2E2]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#475569]">Catatan</label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Catatan pengiriman atau permintaan pelanggan..."
                  className="input-field h-10 text-xs"
                />
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#EEF0F4] px-4 py-3">
                <span className="text-xs font-bold uppercase text-[#475569]">Estimasi Total</span>
                <span className="font-mono text-lg font-bold text-[#0F172A] tabular-nums">
                  {formatRp(draftTotal)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#DCE1E8] bg-[#EEF0F4]/60 px-6 py-4">
              <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">
                Batal
              </button>
              <button
                type="button"
                disabled={saving || draftLines.length === 0}
                onClick={() => handleSubmitCreate(false)}
                className="btn-secondary"
              >
                Simpan Draft
              </button>
              <button
                type="button"
                disabled={saving || draftLines.length === 0}
                onClick={() => handleSubmitCreate(true)}
                className="btn-primary"
              >
                <Check className="h-4 w-4" />
                <span>{saving ? 'Memproses...' : 'Konfirmasi & Potong Stok MM'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail / Confirm / Approve / Pay AR Modal */}
      {detailOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1221]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setDetailOrder(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DCE1E8] bg-[#FDFCFA] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#DCE1E8] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <h3 className="font-mono text-base font-bold text-[#0F172A]">
                  {detailOrder.so_number}
                </h3>
                <OrderStatusBadge status={detailOrder.status} />
              </div>
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                className="rounded-lg p-1.5 text-[#475569] hover:bg-[#EEF0F4] hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#EEF0F4] p-4">
                <div>
                  <span className="font-semibold text-[#475569]">Pelanggan</span>
                  <div className="mt-0.5 text-sm font-bold text-[#0F172A]">
                    {detailOrder.customer_name} ({detailOrder.customer_type})
                  </div>
                </div>
                <div>
                  <span className="font-semibold text-[#475569]">Cabang &amp; Tanggal</span>
                  <div className="mt-0.5 text-sm font-bold text-[#0F172A]">
                    {detailOrder.branch_name} · {detailOrder.order_date}
                  </div>
                </div>
              </div>

              {detailOrder.warnings?.length > 0 &&
                ['Draft', 'Quotation Sent', 'Pending Approval'].includes(detailOrder.status) && (
                  <div className="space-y-1 rounded-xl border border-[#F59E0B]/50 bg-[#FEF3C7] p-3.5 text-[#92400E]">
                    {detailOrder.warnings.map((w, i) => (
                      <div key={i} className="flex items-center gap-2 font-semibold">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                )}

              <div className="overflow-x-auto rounded-xl border border-[#DCE1E8] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#DCE1E8] bg-[#EEF0F4] font-bold uppercase text-[#475569]">
                    <tr>
                      <th className="px-3 py-2.5">Produk &amp; Serial</th>
                      <th className="px-3 py-2.5">Historical SPK</th>
                      <th className="px-3 py-2.5 text-right">Qty (Dual UOM)</th>
                      <th className="px-3 py-2.5 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE1E8]/70">
                    {(detailOrder.lines || []).map((l) => (
                      <tr key={l.serial_number}>
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-[#0F172A]">{l.material_name}</div>
                          <div className="font-mono text-[11px] font-semibold text-[#1E3A5F]">
                            {l.serial_number} · {l.karat_spec}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono font-semibold text-[#92400E]">
                          {l.spk_number || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#0F172A]">
                          {formatFixed(l.qty_base)} {l.base_uom} | {formatNum(l.qty_alt)} {l.alt_uom}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-[#0F172A]">
                          {formatRp(l.subtotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#DCE1E8] bg-white px-4 py-3">
                <span className="font-bold text-[#475569]">Total Pesanan</span>
                <span className="font-mono text-base font-bold text-[#0F172A]">
                  {formatRp(detailOrder.total_amount)}
                </span>
              </div>

              {/* Invoice & AR Payment Panel */}
              {detailOrder.invoice && (
                <div className="space-y-3 rounded-xl border border-[#DCE1E8] bg-[#EEF0F4]/60 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono text-xs font-bold text-[#1E3A5F]">
                        {detailOrder.invoice.invoice_number}
                      </span>
                      <span className="ml-2 font-medium text-[#475569]">
                        Jatuh tempo: {detailOrder.invoice.due_date}
                      </span>
                    </div>
                    <OrderStatusBadge status={detailOrder.invoice.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-white px-3 py-2">
                      <span className="text-[#475569]">Sudah Dibayar</span>
                      <div className="font-mono text-sm font-bold text-[#065F46]">
                        {formatRp(detailOrder.invoice.paid)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white px-3 py-2">
                      <span className="text-[#475569]">Sisa Piutang (AR)</span>
                      <div className="font-mono text-sm font-bold text-[#991B1B]">
                        {formatRp(
                          Math.max(0, Number(detailOrder.invoice.total) - Number(detailOrder.invoice.paid))
                        )}
                      </div>
                    </div>
                  </div>

                  {detailOrder.invoice.status !== 'Paid' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="number"
                        min="1"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        placeholder="Nominal bayar..."
                        className="input-field h-9 flex-1 font-mono text-xs"
                      />
                      <select
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value)}
                        className="input-field h-9 w-32 text-xs"
                      >
                        <option value="Transfer">Transfer</option>
                        <option value="Cash">Cash</option>
                        <option value="EDC">EDC</option>
                      </select>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={handlePayInvoice}
                        className="btn-primary h-9 px-3.5 text-xs"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        <span>Catat Bayar</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#DCE1E8] bg-[#EEF0F4]/60 px-6 py-3.5">
              {detailOrder.status === 'Draft' && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => runOrderAction(detailOrder, 'send')}
                  className="btn-secondary h-9 text-xs"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Kirim Quotation</span>
                </button>
              )}

              {['Draft', 'Quotation Sent', 'Rejected'].includes(detailOrder.status) && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => runOrderAction(detailOrder, 'confirm')}
                  className="btn-primary h-9 text-xs"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Konfirmasi &amp; Potong Stok MM</span>
                </button>
              )}

              {detailOrder.status === 'Pending Approval' && currentUser?.role === 'ADMIN' && (
                <>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => runOrderAction(detailOrder, 'reject')}
                    className="btn-secondary h-9 text-xs text-[#991B1B]"
                  >
                    Tolak
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => runOrderAction(detailOrder, 'approve')}
                    className="btn-gold h-9 text-xs"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Setujui &amp; Potong Stok MM</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                className="btn-secondary h-9 text-xs"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
