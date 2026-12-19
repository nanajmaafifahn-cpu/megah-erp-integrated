import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  ScanBarcode,
  ShoppingCart,
  Trash2,
  CheckCircle2,
  X,
  Printer,
  Power,
  Store,
} from 'lucide-react';
import { api, formatRp, formatFixed, formatNum } from '../../services/api';
import { KaratBadge, LocationBadge } from '../../components/Badges';

const PAYMENT_METHODS = ['Cash', 'Transfer', 'EDC', 'Credit'];

export default function PosCashierPage({ onNotify, refreshKey, currentUser }) {
  const [catalog, setCatalog] = useState({ branches: [], lots: [] });
  const [customers, setCustomers] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);

  // Open session form
  const [branchId, setBranchId] = useState('TP');
  const [openingCash, setOpeningCash] = useState('2000000');
  const [openingBusy, setOpeningBusy] = useState(false);

  // POS cart
  const scanRef = useRef(null);
  const [scanCode, setScanCode] = useState('');
  const [customerId, setCustomerId] = useState('C001');
  const [method, setMethod] = useState('Cash');
  const [cart, setCart] = useState([]);
  const [paying, setPaying] = useState(false);

  // Receipt & Close session modals
  const [receipt, setReceipt] = useState(null);
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [countedCash, setCountedCash] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [catRes, custRes, sesRes] = await Promise.all([
        api.getSalesCatalog(),
        api.getSalesCustomers(),
        api.getCashierSessions(),
      ]);
      setCatalog(catRes || { branches: [], lots: [] });
      setCustomers(custRes.customers || []);
      const sesList = sesRes.sessions || [];
      setSessions(sesList);
      const openSes = sesList.find((s) => s.status === 'Open');
      if (openSes) {
        setActiveSession((prev) => {
          if (prev) {
            const refreshed = sesList.find((s) => s.session_code === prev.session_code && s.status === 'Open');
            return refreshed || openSes;
          }
          return openSes;
        });
      } else {
        setActiveSession(null);
      }
    } catch (err) {
      onNotify?.('error', err.message || 'Gagal memuat data POS Kasir');
    }
  }, [onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  const activeCustomer = customers.find((c) => c.id === customerId) || { tipe: 'Retail', limit: 0 };

  const calcPrice = (lot) => {
    return activeCustomer.tipe === 'Reseller' ? Number(lot.reseller_price) : Number(lot.retail_price);
  };

  const handleOpenSession = async (e) => {
    e.preventDefault();
    setOpeningBusy(true);
    try {
      const res = await api.openCashierSession({
        branch_id: branchId,
        opening_cash: Number(openingCash || 0),
        cashier_name: currentUser?.full_name || 'Staff Sales',
      });
      setActiveSession(res.session);
      onNotify?.('success', res.message);
      await loadData();
      setTimeout(() => scanRef.current?.focus(), 60);
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setOpeningBusy(false);
    }
  };

  const addLotToCart = (serial) => {
    const clean = String(serial || '').trim().toUpperCase();
    if (!clean) return;
    if (cart.some((c) => c.serial_number === clean)) {
      onNotify?.('info', `${clean} sudah di keranjang`);
      setScanCode('');
      return;
    }
    const found = (catalog.lots || []).find((l) => l.serial_number === clean);
    if (!found) {
      onNotify?.('error', `Barcode ${clean} tidak ditemukan di stok FG aktif MM`);
      return;
    }
    setCart((prev) => [...prev, found]);
    setScanCode('');
    scanRef.current?.focus();
  };

  const handleScanSubmit = (e) => {
    e.preventDefault();
    addLotToCart(scanCode);
  };

  const cartTotal = cart.reduce((sum, lot) => sum + calcPrice(lot), 0);

  const handleCheckout = async () => {
    if (cart.length === 0 || paying) return;
    setPaying(true);
    try {
      const res = await api.postPosCheckout({
        branch_id: activeSession?.branch_id || branchId,
        session_code: activeSession?.session_code || null,
        customer_id: customerId,
        method,
        cashier_name: currentUser?.full_name || 'Staff Sales',
        items: cart.map((lot) => ({
          serial_number: lot.serial_number,
          qty_base: lot.qty_base,
          disc_pct: 0,
        })),
      });
      setCart([]);
      setReceipt(res);
      onNotify?.('success', res.message);
      await loadData();
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setPaying(false);
    }
  };

  const handleCloseSession = async () => {
    if (!activeSession) return;
    try {
      const res = await api.closeCashierSession(activeSession.session_code, {
        counted_cash: Number(countedCash || 0),
      });
      setCloseModalOpen(false);
      setActiveSession(null);
      setCart([]);
      onNotify?.('success', res.message);
      await loadData();
    } catch (err) {
      onNotify?.('error', err.message);
    }
  };

  const sellableBranches = (catalog.branches || []).filter((b) => b.id !== 'HO');

  if (!activeSession) {
    return (
      <div className="mx-auto max-w-lg">
        <form onSubmit={handleOpenSession} className="card-panel space-y-5 p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B1221] text-[#F3D27A]">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">Buka Sesi POS Kasir</h2>
              <p className="text-xs font-medium text-[#475569]">
                Pilih lokasi penjualan dan kas awal untuk mulai transaksi
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#475569]">Lokasi Cabang / Event</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="input-field h-11"
              >
                {sellableBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                    {sessions.some((s) => s.status === 'Open' && s.branch_id === b.id) ? ' (Sesi Aktif)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#475569]">Kas Awal (Rp)</label>
              <input
                type="number"
                min="0"
                step="50000"
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                className="input-field h-11 font-mono"
              />
            </div>
          </div>

          <button type="submit" disabled={openingBusy} className="btn-primary h-11 w-full">
            <ShoppingCart className="h-4 w-4" />
            <span>{openingBusy ? 'Membuka...' : 'Buka / Lanjutkan Sesi Kasir'}</span>
          </button>
        </form>
      </div>
    );
  }

  const availableDisplayLots = (catalog.lots || []).filter(
    (l) => !cart.some((c) => c.serial_number === l.serial_number)
  );

  return (
    <div className="space-y-4">
      {/* Active Session Strip */}
      <div className="card-panel flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/40 bg-[#D1FAE5] px-2.5 py-0.5 font-semibold text-[#065F46]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#047857]" />
            Sesi Aktif
          </span>
          <span className="font-mono font-bold text-[#1E3A5F]">{activeSession.session_code}</span>
          <span className="font-semibold text-[#0F172A]">{activeSession.branch_name}</span>
          <span className="font-medium text-[#475569]">
            Penjualan sesi: <strong className="font-mono text-[#0F172A]">{formatRp(activeSession.sales_total)}</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setCountedCash(String(Number(activeSession.opening_cash || 0) + Number(activeSession.cash_sales || 0)));
            setCloseModalOpen(true);
          }}
          className="btn-secondary h-8 px-3 text-xs text-[#991B1B] hover:bg-[#FEE2E2]"
        >
          <Power className="h-3.5 w-3.5" />
          <span>Tutup Sesi</span>
        </button>
      </div>

      {/* POS Split View */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        {/* Left: Barcode Scan + Live FG Stock Grid from MM */}
        <div className="card-panel space-y-4 p-5 lg:col-span-3">
          <form onSubmit={handleScanSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <ScanBarcode className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0F172A]" />
              <input
                ref={scanRef}
                type="text"
                value={scanCode}
                onChange={(e) => setScanCode(e.target.value.toUpperCase())}
                placeholder="Scan atau ketik serial barcode FG lalu Enter..."
                className="input-field h-11 pl-10 font-mono text-xs font-bold"
              />
            </div>
            <button type="submit" className="btn-primary h-11 px-5 text-xs">
              Scan
            </button>
          </form>

          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#0F172A]">
              Stok FG Tersedia dari MM ({availableDisplayLots.length} lot)
            </span>
            <span className="font-medium text-[#475569]">Klik kartu untuk masuk keranjang</span>
          </div>

          {availableDisplayLots.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] py-12 text-center text-sm font-medium text-[#475569]">
              Tidak ada lot FG tersedia. Terima FG / transfer ke cabang melalui menu Transactions (MIGO).
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {availableDisplayLots.map((lot) => (
                <button
                  key={lot.serial_number}
                  type="button"
                  onClick={() => addLotToCart(lot.serial_number)}
                  className="group rounded-xl border border-[#DCE1E8] bg-white p-3.5 text-left transition-all duration-150 hover:border-[#0F172A] hover:shadow-sm active:scale-[0.98]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <KaratBadge karat={lot.karat_spec} />
                    <LocationBadge location={lot.location} />
                  </div>
                  <div className="mt-2 text-sm font-bold text-[#0F172A] group-hover:text-[#1E3A5F]">
                    {lot.material_name}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] font-semibold text-[#1E3A5F]">
                    {lot.serial_number}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-[#475569]">
                    <span className="font-mono font-medium">
                      {formatFixed(lot.qty_base)} {lot.base_uom} | {formatNum(lot.qty_alt)} {lot.alt_uom}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#92400E]">
                      {lot.spk_number || '—'}
                    </span>
                  </div>
                  <div className="mt-2.5 border-t border-[#DCE1E8] pt-2 font-mono text-sm font-bold text-[#0F172A]">
                    {formatRp(calcPrice(lot))}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Cart & Checkout */}
        <div className="card-panel flex flex-col justify-between space-y-4 p-5 lg:col-span-2">
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#475569]">Pelanggan</label>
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

            <div className="overflow-x-auto rounded-xl border border-[#DCE1E8] bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#DCE1E8] bg-[#EEF0F4] font-bold uppercase text-[#475569]">
                  <tr>
                    <th className="px-3 py-2.5">Item</th>
                    <th className="px-3 py-2.5 text-right">Harga</th>
                    <th className="px-2 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE1E8]/70">
                  {cart.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-8 text-center font-medium text-[#475569]">
                        Keranjang kosong
                      </td>
                    </tr>
                  ) : (
                    cart.map((lot) => (
                      <tr key={lot.serial_number}>
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-[#0F172A]">{lot.material_name}</div>
                          <div className="font-mono text-[11px] font-medium text-[#475569]">
                            {lot.serial_number} · {formatFixed(lot.qty_base)} {lot.base_uom}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-[#0F172A]">
                          {formatRp(calcPrice(lot))}
                        </td>
                        <td className="px-2 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setCart((prev) => prev.filter((c) => c.serial_number !== lot.serial_number))
                            }
                            className="rounded p-1 text-[#991B1B] hover:bg-[#FEE2E2]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-3 border-t border-[#DCE1E8] pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-[#475569]">Total Bayar</span>
              <span className="font-mono text-xl font-bold text-[#0F172A] tabular-nums">
                {formatRp(cartTotal)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`rounded-xl border py-2 text-xs font-bold transition ${
                    method === m
                      ? 'border-[#0F172A] bg-[#0F172A] text-white'
                      : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#EEF0F4]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            {method === 'Credit' && (!activeCustomer.limit || activeCustomer.limit <= 0) && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#991B1B]">
                Pelanggan ini tidak memiliki limit kredit.
              </div>
            )}

            <button
              type="button"
              disabled={cart.length === 0 || paying}
              onClick={handleCheckout}
              className="btn-gold h-12 w-full text-sm"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{paying ? 'Memproses...' : `Bayar ${formatRp(cartTotal)}`}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Receipt Modal */}
      {receipt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1221]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setReceipt(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#DCE1E8] bg-[#FDFCFA] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#DCE1E8] pb-3">
              <div className="flex items-center gap-2 text-[#065F46]">
                <CheckCircle2 className="h-5 w-5" />
                <h3 className="text-base font-bold text-[#0F172A]">Pembayaran Berhasil</h3>
              </div>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="rounded-lg p-1 text-[#475569] hover:bg-[#EEF0F4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-4 space-y-3 text-xs">
              <div className="flex justify-between font-mono font-bold text-[#1E3A5F]">
                <span>{receipt.transaction?.pos_number}</span>
                <span>{receipt.transaction?.method}</span>
              </div>
              <div className="text-[#475569]">
                {receipt.transaction?.branch_name} · {receipt.transaction?.customer_name}
              </div>

              <div className="divide-y divide-[#DCE1E8] rounded-xl border border-[#DCE1E8] bg-white px-3">
                {(receipt.transaction?.lines || []).map((l) => (
                  <div key={l.serial_number} className="flex items-center justify-between py-2.5">
                    <div>
                      <div className="font-bold text-[#0F172A]">{l.material_name}</div>
                      <div className="font-mono text-[11px] text-[#475569]">
                        {l.serial_number} · {l.spk_number || '—'}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-[#0F172A]">{formatRp(l.subtotal)}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#D1FAE5] px-4 py-2.5 text-[#065F46]">
                <span className="font-bold">Total</span>
                <span className="font-mono text-base font-bold">
                  {formatRp(receipt.transaction?.total)}
                </span>
              </div>

              <div className="rounded-xl bg-[#EEF0F4] px-3.5 py-2.5 text-[11px] font-medium text-[#475569]">
                Stok MM otomatis berubah <strong>SOLD</strong> &amp; mutasi <strong>SALES_OUT</strong> ({receipt.movements?.[0]?.doc_number}) tercatat di MB51.
              </div>
            </div>

            <div className="flex gap-2">
              <button type="button" onClick={() => window.print()} className="btn-secondary flex-1 text-xs">
                <Printer className="h-3.5 w-3.5" />
                <span>Cetak Struk</span>
              </button>
              <button type="button" onClick={() => setReceipt(null)} className="btn-primary flex-1 text-xs">
                Transaksi Baru
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Close Session Modal */}
      {closeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1221]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setCloseModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#DCE1E8] bg-[#FDFCFA] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-[#0F172A]">
              Tutup Sesi {activeSession.session_code}
            </h3>
            <div className="my-4 space-y-2 rounded-xl bg-[#EEF0F4] p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-[#475569]">Kas Awal</span>
                <span className="font-mono font-bold text-[#0F172A]">
                  {formatRp(activeSession.opening_cash)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#475569]">Penjualan Tunai</span>
                <span className="font-mono font-bold text-[#0F172A]">
                  {formatRp(activeSession.cash_sales)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#CBD5E1] pt-2">
                <span className="font-bold text-[#0F172A]">Kas Diharapkan</span>
                <span className="font-mono font-bold text-[#1E3A5F]">
                  {formatRp(Number(activeSession.opening_cash || 0) + Number(activeSession.cash_sales || 0))}
                </span>
              </div>
            </div>

            <div className="mb-4">
              <label className="mb-1 block text-xs font-bold text-[#475569]">Kas Dihitung Fisik (Rp)</label>
              <input
                type="number"
                min="0"
                value={countedCash}
                onChange={(e) => setCountedCash(e.target.value)}
                className="input-field font-mono"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCloseModalOpen(false)} className="btn-secondary">
                Batal
              </button>
              <button type="button" onClick={handleCloseSession} className="btn-primary">
                Konfirmasi Tutup Sesi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
