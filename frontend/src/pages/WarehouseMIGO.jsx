import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  PackagePlus,
  ScanBarcode,
  ArrowRight,
  Sparkles,
  Factory,
  Store,
  ArrowLeftRight,
  Zap,
  Trash2,
  Plus,
  ShieldCheck,
  Scale,
  AlertTriangle,
} from 'lucide-react';
import { api, formatNum, formatFixed, isPreciousMetal } from '../services/api';
import BarcodeCard from '../components/BarcodeCard';
import { CategoryBadge, KaratBadge, LocationBadge, LotStatusBadge } from '../components/Badges';
import InfoTip from '../components/InfoTip';

export default function WarehouseMIGO({ onNotify, refreshKey }) {
  const [activeTab, setActiveTab] = useState('FAST_SPK'); // 'FAST_SPK' | 'GR' | 'GI'

  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [spkOrders, setSpkOrders] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [goldVaultByKarat, setGoldVaultByKarat] = useState([]);
  const [availableLots, setAvailableLots] = useState([]);

  // Tab 1: Fast SPK Issue
  const fastScanInputRef = useRef(null);
  const [batchSpk, setBatchSpk] = useState('');
  const [fastScanCode, setFastScanCode] = useState('');
  const [quickPickSerial, setQuickPickSerial] = useState('');
  const [batchCart, setBatchCart] = useState([]);
  const [addingToCart, setAddingToCart] = useState(false);
  const [submittingBatch, setSubmittingBatch] = useState(false);

  // Tab 2: Goods Receipt
  const [receiptType, setReceiptType] = useState('GR_PO');
  const [selectedPo, setSelectedPo] = useState('');
  const [selectedSpkForGr, setSelectedSpkForGr] = useState('');
  const [grMaterialId, setGrMaterialId] = useState('');
  const [qtyBase, setQtyBase] = useState('');
  const [qtyAlt, setQtyAlt] = useState('');
  const [grShrinkage, setGrShrinkage] = useState('0');
  const [markDone, setMarkDone] = useState(true);
  const [submittingGr, setSubmittingGr] = useState(false);
  const [generatedResult, setGeneratedResult] = useState(null);

  // Tab 3: Transfer / Single Scan
  const scanInputRef = useRef(null);
  const [scanCode, setScanCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scannedLot, setScannedLot] = useState(null);
  const [targetType, setTargetType] = useState('MARKETING');
  const [targetSpk, setTargetSpk] = useState('');
  const [giShrinkage, setGiShrinkage] = useState('0');
  const [submittingGi, setSubmittingGi] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [refs, lotsRes] = await Promise.all([api.getReferences(), api.getLots()]);
      const pos = refs.purchaseOrders || [];
      const spks = refs.spkOrders || [];
      const mats = refs.materials || [];

      setPurchaseOrders(pos);
      setSpkOrders(spks);
      setMaterials(mats);
      setGoldVaultByKarat(refs.goldVaultByKarat || []);
      setAvailableLots(
        (lotsRes.lots || []).filter((l) => l.lot_status !== 'SOLD' && l.location !== 'CABANG_MARKETING')
      );

      const openPo = pos.find((p) => p.status === 'OPEN') || pos[0];
      if (openPo && !selectedPo) {
        setSelectedPo(openPo.po_number);
        setGrMaterialId(String(openPo.material_id));
        setQtyBase(String(openPo.order_qty_base));
        setQtyAlt(String(Number((openPo.order_qty_base / openPo.conversion_rate).toFixed(2))));
      }
      const activeSpk = spks.find((s) => s.status !== 'COMPLETED') || spks[0];
      if (activeSpk) {
        if (!selectedSpkForGr) setSelectedSpkForGr(activeSpk.spk_number);
        if (!targetSpk) setTargetSpk(activeSpk.spk_number);
        if (!batchSpk) setBatchSpk(activeSpk.spk_number);
      }
    } catch (err) {
      onNotify?.('error', err.message);
    }
  }, [onNotify, selectedPo, selectedSpkForGr, targetSpk, batchSpk]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  useEffect(() => {
    if (activeTab === 'FAST_SPK') {
      setTimeout(() => fastScanInputRef.current?.focus(), 60);
    } else if (activeTab === 'GI') {
      setTimeout(() => scanInputRef.current?.focus(), 60);
    }
  }, [activeTab]);

  const warehouseLots = availableLots.filter((l) => l.location === 'GUDANG_UTAMA');
  const activeSpkOptions = spkOrders.filter((s) => s.status !== 'COMPLETED');
  const activeMaterial = materials.find((m) => String(m.id) === String(grMaterialId));
  const getVaultBalanceForKarat = (k) => goldVaultByKarat.find((g) => g.karat_spec === k);

  // Fast SPK Handlers
  const addLotToCartBySerial = async (serial) => {
    const clean = String(serial || '').trim().toUpperCase();
    if (!clean) return;

    if (batchCart.some((item) => item.lot.serial_number === clean)) {
      onNotify?.('info', `${clean} sudah di antrean`);
      setFastScanCode('');
      setQuickPickSerial('');
      fastScanInputRef.current?.focus();
      return;
    }

    setAddingToCart(true);
    try {
      const res = await api.getLotBySerial(clean);
      const lot = res.lot;
      if (lot.location !== 'GUDANG_UTAMA') {
        onNotify?.('error', `${clean} tidak di Gudang Utama`);
        return;
      }
      setBatchCart((prev) => [
        ...prev,
        { lot, qty_base: String(lot.qty_base), qty_alt: String(lot.qty_alt) },
      ]);
      setFastScanCode('');
      setQuickPickSerial('');
      setTimeout(() => fastScanInputRef.current?.focus(), 40);
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setAddingToCart(false);
    }
  };

  const handleFastScanSubmit = (e) => {
    e.preventDefault();
    if (fastScanCode.trim()) addLotToCartBySerial(fastScanCode);
    else if (quickPickSerial) addLotToCartBySerial(quickPickSerial);
  };

  const updateCartItemBase = (serial, val) => {
    setBatchCart((prev) =>
      prev.map((item) => {
        if (item.lot.serial_number !== serial) return item;
        const num = Number(val);
        const alt =
          val === ''
            ? ''
            : Number.isFinite(num)
            ? String(Number((num / item.lot.conversion_rate).toFixed(2)))
            : item.qty_alt;
        return { ...item, qty_base: val, qty_alt: alt };
      })
    );
  };

  const updateCartItemAlt = (serial, val) => {
    setBatchCart((prev) =>
      prev.map((item) => {
        if (item.lot.serial_number !== serial) return item;
        const num = Number(val);
        const base =
          val === ''
            ? ''
            : Number.isFinite(num)
            ? String(Number((num * item.lot.conversion_rate).toFixed(2)))
            : item.qty_base;
        return { ...item, qty_alt: val, qty_base: base };
      })
    );
  };

  const removeCartItem = (serial) => {
    setBatchCart((prev) => prev.filter((item) => item.lot.serial_number !== serial));
  };

  const hasOverdrawItem = batchCart.some((item) => {
    const q = Number(item.qty_base);
    return !Number.isFinite(q) || q <= 0 || q > Number(item.lot.qty_base);
  });

  const handleProcessBatchSpk = useCallback(async () => {
    if (!batchSpk || batchCart.length === 0 || submittingBatch) return;
    if (hasOverdrawItem) {
      onNotify?.('error', 'Qty melebihi saldo lot');
      return;
    }

    setSubmittingBatch(true);
    try {
      const res = await api.postBatchSpk({
        spk_number: batchSpk,
        items: batchCart.map((item) => ({
          serial_number: item.lot.serial_number,
          qty_base: Number(item.qty_base),
        })),
      });
      setBatchCart([]);
      onNotify?.('success', res.message);
      await loadData();
      setTimeout(() => fastScanInputRef.current?.focus(), 60);
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setSubmittingBatch(false);
    }
  }, [batchSpk, batchCart, submittingBatch, hasOverdrawItem, onNotify, loadData]);

  useEffect(() => {
    if (activeTab !== 'FAST_SPK') return;
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (batchCart.length > 0 && !submittingBatch) {
          e.preventDefault();
          handleProcessBatchSpk();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, batchCart.length, submittingBatch, handleProcessBatchSpk]);

  // GR Handlers
  const handleReceiptTypeChange = (type) => {
    setReceiptType(type);
    setGrShrinkage('0');
    if (type === 'GR_PO') {
      const po =
        purchaseOrders.find((p) => p.po_number === selectedPo) ||
        purchaseOrders.find((p) => p.status === 'OPEN') ||
        purchaseOrders[0];
      if (po) {
        setSelectedPo(po.po_number);
        setGrMaterialId(String(po.material_id));
        setQtyBase(String(po.order_qty_base));
        setQtyAlt(String(Number((po.order_qty_base / po.conversion_rate).toFixed(2))));
      }
    } else {
      const spk =
        spkOrders.find((s) => s.spk_number === selectedSpkForGr) ||
        spkOrders.find((s) => s.status !== 'COMPLETED') ||
        spkOrders[0];
      if (spk) {
        setSelectedSpkForGr(spk.spk_number);
        if (spk.material_id) {
          setGrMaterialId(String(spk.material_id));
          setQtyBase(String(spk.target_qty));
          setQtyAlt(String(Number((spk.target_qty / (spk.conversion_rate || 1)).toFixed(2))));
        }
      }
    }
  };

  const handleSelectPo = (poNum) => {
    setSelectedPo(poNum);
    const po = purchaseOrders.find((p) => p.po_number === poNum);
    if (po) {
      setGrMaterialId(String(po.material_id));
      setQtyBase(String(po.order_qty_base));
      setQtyAlt(String(Number((po.order_qty_base / po.conversion_rate).toFixed(2))));
    }
  };

  const handleSelectSpkForGr = (spkNum) => {
    setSelectedSpkForGr(spkNum);
    const spk = spkOrders.find((s) => s.spk_number === spkNum);
    if (spk && spk.material_id) {
      setGrMaterialId(String(spk.material_id));
      setQtyBase(String(spk.target_qty));
      setQtyAlt(String(Number((spk.target_qty / (spk.conversion_rate || 1)).toFixed(2))));
    }
  };

  const handleQtyBaseChange = (val) => {
    setQtyBase(val);
    const num = Number(val);
    if (activeMaterial && Number.isFinite(num) && num >= 0) {
      setQtyAlt(val === '' ? '' : String(Number((num / activeMaterial.conversion_rate).toFixed(2))));
    }
  };

  const handleQtyAltChange = (val) => {
    setQtyAlt(val);
    const num = Number(val);
    if (activeMaterial && Number.isFinite(num) && num >= 0) {
      setQtyBase(val === '' ? '' : String(Number((num * activeMaterial.conversion_rate).toFixed(2))));
    }
  };

  const handleSubmitGr = async (e) => {
    e.preventDefault();
    setSubmittingGr(true);
    try {
      const res = await api.postGoodsReceipt({
        receipt_type: receiptType,
        po_number: receiptType === 'GR_PO' ? selectedPo : null,
        spk_number: receiptType === 'GR_FG' ? selectedSpkForGr : null,
        material_id: Number(grMaterialId),
        qty_base: Number(qtyBase),
        qty_alt: Number(qtyAlt),
        shrinkage_gram: receiptType === 'GR_FG' ? Number(grShrinkage || 0) : 0,
        mark_reference_done: markDone,
      });
      setGeneratedResult({ lot: res.lot, docNumber: res.doc_number });
      setGrShrinkage('0');
      onNotify?.('success', `${res.lot.serial_number} tersimpan (${res.doc_number})`);
      await loadData();
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setSubmittingGr(false);
    }
  };

  // Single Scan / Transfer Handlers
  const lookupBarcode = async (serial) => {
    const clean = String(serial || '').trim().toUpperCase();
    if (!clean) return;
    setScanning(true);
    try {
      const res = await api.getLotBySerial(clean);
      setScannedLot(res.lot);
      setGiShrinkage('0');
      setTargetType(
        res.lot.category === 'FG' || res.lot.location === 'PRODUKSI_SPK' ? 'MARKETING' : 'SPK'
      );
    } catch (err) {
      setScannedLot(null);
      onNotify?.('error', err.message);
    } finally {
      setScanning(false);
    }
  };

  const handleScanSubmit = (e) => {
    e.preventDefault();
    lookupBarcode(scanCode);
  };

  const handleSimulateScan = (serial) => {
    setScanCode(serial);
    if (serial) lookupBarcode(serial);
  };

  const handleProcessGi = async () => {
    if (!scannedLot) return;
    setSubmittingGi(true);
    try {
      const res = await api.postGoodsIssue({
        serial_number: scannedLot.serial_number,
        target_type: targetType,
        spk_number: targetType === 'SPK' ? targetSpk : null,
        shrinkage_gram: Number(giShrinkage || 0),
      });
      setScannedLot(null);
      setScanCode('');
      setGiShrinkage('0');
      onNotify?.('success', `${res.doc_number} berhasil diproses`);
      await loadData();
      setTimeout(() => scanInputRef.current?.focus(), 80);
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setSubmittingGi(false);
    }
  };

  const activeKaratVault = activeMaterial ? getVaultBalanceForKarat(activeMaterial.karat_spec) : null;
  const scannedKaratVault = scannedLot ? getVaultBalanceForKarat(scannedLot.karat_spec) : null;

  return (
    <div className="space-y-5">
      {/* Tab Bar + Compact Brankas Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-card">
          <button
            type="button"
            onClick={() => setActiveTab('FAST_SPK')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'FAST_SPK'
                ? 'bg-[#0F294A] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Zap className="h-3.5 w-3.5 text-amber-400" />
            <span>Fast SPK</span>
            {batchCart.length > 0 && (
              <span className="rounded-full bg-amber-500 px-1.5 py-0.5 font-mono text-[10px] text-white">
                {batchCart.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('GR')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'GR'
                ? 'bg-[#0F294A] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <PackagePlus className="h-3.5 w-3.5" />
            <span>Goods Receipt</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('GI')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'GI'
                ? 'bg-[#0F294A] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <ScanBarcode className="h-3.5 w-3.5" />
            <span>Transfer</span>
          </button>
        </div>

        {goldVaultByKarat.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
            {goldVaultByKarat.map((g) => (
              <span
                key={g.karat_spec}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-800 tabular-nums"
              >
                {g.karat_spec}: {formatFixed(g.vault_gram)}g
              </span>
            ))}
          </div>
        )}
      </div>

      {/* ========================================= */}
      {/* TAB 1: FAST SPK ISSUE                     */}
      {/* ========================================= */}
      {activeTab === 'FAST_SPK' && (
        <div className="space-y-4">
          <div className="card-panel p-5">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <select
                value={batchSpk}
                onChange={(e) => setBatchSpk(e.target.value)}
                aria-label="Nomor SPK"
                className="input-field h-10 border-amber-300 bg-amber-50/30 font-mono text-xs font-semibold"
              >
                {(activeSpkOptions.length > 0 ? activeSpkOptions : spkOrders).map((spk) => (
                  <option key={spk.spk_number} value={spk.spk_number}>
                    {spk.spk_number} · {spk.product_target}
                  </option>
                ))}
              </select>

              <form onSubmit={handleFastScanSubmit} className="flex gap-2">
                <div className="relative flex-1">
                  <ScanBarcode className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0F294A]" />
                  <input
                    ref={fastScanInputRef}
                    type="text"
                    value={fastScanCode}
                    onChange={(e) => setFastScanCode(e.target.value.toUpperCase())}
                    placeholder="Scan barcode + Enter..."
                    className="input-field h-10 border-blue-200 bg-blue-50/20 pl-9 font-mono text-xs font-semibold focus:bg-white"
                  />
                </div>

                <select
                  value={quickPickSerial}
                  onChange={(e) => {
                    const val = e.target.value;
                    setQuickPickSerial(val);
                    if (val) addLotToCartBySerial(val);
                  }}
                  aria-label="Quick Pick Lot"
                  className="input-field h-10 w-52 font-mono text-xs"
                >
                  <option value="">Quick Pick Lot ({warehouseLots.length})</option>
                  {warehouseLots.map((lot) => (
                    <option key={lot.serial_number} value={lot.serial_number}>
                      {lot.serial_number} · {lot.material_name} ({formatFixed(lot.qty_base)} {lot.base_uom})
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  disabled={addingToCart}
                  title="Tambah ke antrean"
                  className="btn-accent h-10 w-10 shrink-0 p-0"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>

          <div className="card-panel overflow-hidden">
            {batchCart.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
                <ScanBarcode className="h-4 w-4" />
                <span>Scan atau pilih lot untuk mengisi antrean SPK</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Serial</th>
                      <th className="px-4 py-3">Material</th>
                      <th className="px-3 py-3 text-right">Saldo Lot</th>
                      <th className="px-3 py-3">Qty Base</th>
                      <th className="px-3 py-3">Qty Alt</th>
                      <th className="px-5 py-3 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {batchCart.map((item) => {
                      const qBase = Number(item.qty_base);
                      const isOver = !Number.isFinite(qBase) || qBase <= 0 || qBase > Number(item.lot.qty_base);
                      return (
                        <tr key={item.lot.serial_number} className={isOver ? 'bg-rose-50/50' : ''}>
                          <td className="px-5 py-3.5 font-mono font-semibold text-[#0F294A]">
                            {item.lot.serial_number}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-medium text-slate-900">{item.lot.material_name}</span>
                              <KaratBadge karat={item.lot.karat_spec} />
                            </div>
                          </td>
                          <td className="px-3 py-3.5 text-right font-mono tabular-nums whitespace-nowrap text-slate-600">
                            {formatFixed(item.lot.qty_base)} {item.lot.base_uom}
                            <span className="mx-1 text-slate-300">|</span>
                            {formatNum(item.lot.qty_alt)} {item.lot.alt_uom}
                          </td>
                          <td className="px-3 py-3.5">
                            <div className="relative w-32">
                              <input
                                type="number"
                                step="any"
                                min="0.01"
                                max={item.lot.qty_base}
                                value={item.qty_base}
                                onChange={(e) => updateCartItemBase(item.lot.serial_number, e.target.value)}
                                className={`input-field h-8 pr-12 font-mono text-xs font-semibold ${
                                  isOver ? 'border-rose-400' : ''
                                }`}
                              />
                              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">
                                {item.lot.base_uom}
                              </span>
                            </div>
                            {isOver && (
                              <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600">
                                <AlertTriangle className="h-3 w-3" />
                                Melebihi saldo
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3.5">
                            <div className="relative w-32">
                              <input
                                type="number"
                                step="any"
                                min="0.01"
                                value={item.qty_alt}
                                onChange={(e) => updateCartItemAlt(item.lot.serial_number, e.target.value)}
                                className="input-field h-8 pr-12 font-mono text-xs font-semibold"
                              />
                              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">
                                {item.lot.alt_uom}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-center">
                            <button
                              type="button"
                              onClick={() => removeCartItem(item.lot.serial_number)}
                              title="Hapus"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-200/80 bg-slate-50/70 px-5 py-3">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span className="font-mono font-semibold text-slate-900">{batchCart.length} item</span>
                <InfoTip text="Tekan Ctrl + Enter untuk langsung memproses seluruh antrean ke SPK secara atomik." />
              </div>

              <button
                type="button"
                disabled={batchCart.length === 0 || hasOverdrawItem || submittingBatch}
                onClick={handleProcessBatchSpk}
                className="btn-gold px-5"
              >
                <Zap className="h-4 w-4" />
                <span>{submittingBatch ? 'Memproses...' : 'Proses Semua ke SPK'}</span>
                <kbd className="ml-1 hidden rounded bg-black/15 px-1.5 py-0.5 font-mono text-[10px] sm:inline">
                  Ctrl+↵
                </kbd>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================= */}
      {/* TAB 2: GOODS RECEIPT (2-COL GRID)         */}
      {/* ========================================= */}
      {activeTab === 'GR' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card-panel p-6">
            <div className="mb-5 flex items-center justify-between">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => handleReceiptTypeChange('GR_PO')}
                  className={`rounded-md px-3 py-1 font-medium transition ${
                    receiptType === 'GR_PO' ? 'bg-blue-700 text-white' : 'text-slate-600'
                  }`}
                >
                  GR PO
                </button>
                <button
                  type="button"
                  onClick={() => handleReceiptTypeChange('GR_FG')}
                  className={`rounded-md px-3 py-1 font-medium transition ${
                    receiptType === 'GR_FG' ? 'bg-amber-600 text-white' : 'text-slate-600'
                  }`}
                >
                  GR FG (SPK)
                </button>
              </div>

              {activeMaterial && isPreciousMetal(activeMaterial.karat_spec) && (
                <span className="font-mono text-[11px] font-semibold text-amber-800">
                  Saldo {activeMaterial.karat_spec}:{' '}
                  {formatFixed(activeKaratVault?.vault_gram ?? activeMaterial.vault_qty_base)}g
                </span>
              )}
            </div>

            <form onSubmit={handleSubmitGr} className="space-y-4">
              {receiptType === 'GR_PO' ? (
                <select
                  required
                  value={selectedPo}
                  onChange={(e) => handleSelectPo(e.target.value)}
                  className="input-field font-mono text-xs"
                >
                  {purchaseOrders.map((po) => (
                    <option key={po.po_number} value={po.po_number}>
                      {po.po_number} [{po.status}] · {po.material_name} ({formatNum(po.order_qty_base)} {po.base_uom})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <select
                    required
                    value={selectedSpkForGr}
                    onChange={(e) => handleSelectSpkForGr(e.target.value)}
                    className="input-field font-mono text-xs"
                  >
                    {spkOrders.map((spk) => (
                      <option key={spk.spk_number} value={spk.spk_number}>
                        {spk.spk_number} [{spk.status}]
                      </option>
                    ))}
                  </select>
                  <select
                    required
                    value={grMaterialId}
                    onChange={(e) => setGrMaterialId(e.target.value)}
                    className="input-field text-xs"
                  >
                    {materials.map((m) => (
                      <option key={m.id} value={m.id}>
                        [{m.category}] {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {activeMaterial && (
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs ring-1 ring-slate-200/80">
                  <div className="flex items-center gap-1.5">
                    <CategoryBadge category={activeMaterial.category} />
                    <KaratBadge karat={activeMaterial.karat_spec} />
                    <span className="font-medium text-slate-800">{activeMaterial.name}</span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">
                    1 {activeMaterial.alt_uom} = {activeMaterial.conversion_rate} {activeMaterial.base_uom}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    required
                    type="number"
                    step="any"
                    min="0.01"
                    value={qtyBase}
                    onChange={(e) => handleQtyBaseChange(e.target.value)}
                    placeholder={`Qty (${activeMaterial?.base_uom || 'Base'})`}
                    className="input-field pr-14 font-mono font-semibold"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
                    {activeMaterial?.base_uom || 'Base'}
                  </span>
                </div>
                <ArrowLeftRight className="h-4 w-4 shrink-0 text-blue-600" />
                <div className="relative flex-1">
                  <input
                    required
                    type="number"
                    step="any"
                    min="0.01"
                    value={qtyAlt}
                    onChange={(e) => handleQtyAltChange(e.target.value)}
                    placeholder={`Qty (${activeMaterial?.alt_uom || 'Alt'})`}
                    className="input-field pr-14 font-mono font-semibold"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
                    {activeMaterial?.alt_uom || 'Alt'}
                  </span>
                </div>
              </div>

              {receiptType === 'GR_FG' && activeMaterial && isPreciousMetal(activeMaterial.karat_spec) && (
                <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/50 px-3.5 py-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                    <Scale className="h-3.5 w-3.5 text-amber-600" />
                    Susut (Gram)
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={grShrinkage}
                    onChange={(e) => setGrShrinkage(e.target.value)}
                    placeholder="0.00"
                    className="input-field h-8 w-28 font-mono text-xs font-semibold"
                  />
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={markDone}
                    onChange={(e) => setMarkDone(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700"
                  />
                  <span>{receiptType === 'GR_PO' ? 'Close PO' : 'Complete SPK'}</span>
                </label>

                <button type="submit" disabled={submittingGr} className="btn-primary">
                  <Sparkles className="h-4 w-4" />
                  <span>{submittingGr ? 'Memproses...' : 'Posting GR'}</span>
                </button>
              </div>
            </form>
          </div>

          <div>
            {generatedResult ? (
              <BarcodeCard lot={generatedResult.lot} docNumber={generatedResult.docNumber} />
            ) : (
              <div className="card-panel flex h-full min-h-[260px] items-center justify-center gap-2 text-xs text-slate-400">
                <ScanBarcode className="h-5 w-5" />
                <span>Label barcode muncul otomatis setelah Posting GR</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================= */}
      {/* TAB 3: TRANSFER / SCAN TUNGGAL (2-COL)    */}
      {/* ========================================= */}
      {activeTab === 'GI' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card-panel space-y-4 p-6">
            <form onSubmit={handleScanSubmit} className="flex gap-2">
              <div className="relative flex-1">
                <ScanBarcode className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0F294A]" />
                <input
                  ref={scanInputRef}
                  type="text"
                  value={scanCode}
                  onChange={(e) => setScanCode(e.target.value.toUpperCase())}
                  placeholder="Scan serial + Enter..."
                  className="input-field h-10 border-blue-200 bg-blue-50/20 pl-9 font-mono text-xs font-semibold focus:bg-white"
                />
              </div>
              <button type="submit" disabled={scanning} className="btn-accent h-10 px-4 text-xs">
                {scanning ? '...' : 'Cari'}
              </button>
            </form>

            <select
              value={scanCode}
              onChange={(e) => handleSimulateScan(e.target.value)}
              aria-label="Simulasi Scan"
              className="input-field font-mono text-xs"
            >
              <option value="">Simulasi Scan ({availableLots.length} lot)</option>
              {availableLots.map((lot) => (
                <option key={lot.serial_number} value={lot.serial_number}>
                  {lot.serial_number} · {lot.material_name} ({formatFixed(lot.qty_base)} {lot.base_uom})
                </option>
              ))}
            </select>

            <div className="flex flex-wrap gap-1.5">
              {availableLots.slice(0, 4).map((lot) => (
                <button
                  key={lot.serial_number}
                  type="button"
                  onClick={() => handleSimulateScan(lot.serial_number)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-700 transition hover:border-blue-400 hover:bg-blue-50"
                >
                  {lot.serial_number}
                </button>
              ))}
            </div>
          </div>

          <div>
            {scannedLot ? (
              <div className="card-panel space-y-4 p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-mono text-xs font-semibold text-blue-700">
                      {scannedLot.serial_number}
                    </div>
                    <h4 className="mt-0.5 text-sm font-bold text-slate-900">
                      {scannedLot.material_name}
                    </h4>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CategoryBadge category={scannedLot.category} />
                    <KaratBadge karat={scannedLot.karat_spec} />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs">
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatFixed(scannedLot.qty_base)} {scannedLot.base_uom}
                    <span className="mx-1.5 text-slate-300">|</span>
                    {formatNum(scannedLot.qty_alt)} {scannedLot.alt_uom}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <LocationBadge location={scannedLot.location} />
                    <LotStatusBadge status={scannedLot.lot_status} />
                  </div>
                </div>

                {isPreciousMetal(scannedLot.karat_spec) && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-amber-800">Saldo {scannedLot.karat_spec}</span>
                    <span className="font-mono font-semibold text-slate-700 tabular-nums">
                      Gudang {formatFixed(scannedKaratVault?.vault_gram ?? scannedLot.material_vault_qty)}g · SPK{' '}
                      {formatFixed(scannedKaratVault?.spk_gram ?? scannedLot.material_spk_qty)}g
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={scannedLot.location !== 'GUDANG_UTAMA'}
                    onClick={() => setTargetType('SPK')}
                    className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-semibold transition disabled:opacity-40 ${
                      targetType === 'SPK'
                        ? 'border-amber-500 bg-amber-50 text-amber-900'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <Factory className="h-4 w-4 text-amber-600" />
                    <span>SPK</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTargetType('MARKETING')}
                    className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-semibold transition ${
                      targetType === 'MARKETING'
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <Store className="h-4 w-4 text-emerald-600" />
                    <span>Cabang</span>
                  </button>
                </div>

                {targetType === 'SPK' && (
                  <select
                    value={targetSpk}
                    onChange={(e) => setTargetSpk(e.target.value)}
                    className="input-field font-mono text-xs"
                  >
                    {(activeSpkOptions.length > 0 ? activeSpkOptions : spkOrders).map((spk) => (
                      <option key={spk.spk_number} value={spk.spk_number}>
                        {spk.spk_number} · {spk.product_target}
                      </option>
                    ))}
                  </select>
                )}

                {isPreciousMetal(scannedLot.karat_spec) && scannedLot.location === 'PRODUKSI_SPK' && (
                  <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2 text-xs">
                    <span className="font-semibold text-amber-900">Susut (g)</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={giShrinkage}
                      onChange={(e) => setGiShrinkage(e.target.value)}
                      className="input-field h-7 w-24 font-mono text-xs"
                    />
                  </div>
                )}

                <button
                  type="button"
                  disabled={submittingGi}
                  onClick={handleProcessGi}
                  className={targetType === 'SPK' ? 'btn-gold w-full' : 'btn-primary w-full'}
                >
                  <span>
                    {submittingGi
                      ? 'Memproses...'
                      : targetType === 'SPK'
                      ? `Keluarkan ke ${targetSpk}`
                      : 'Transfer ke Cabang'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="card-panel flex h-full min-h-[240px] items-center justify-center gap-2 text-xs text-slate-400">
                <ScanBarcode className="h-5 w-5" />
                <span>Scan atau pilih lot untuk transfer</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
