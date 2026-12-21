import MaterialsHeader from '../components/MaterialsHeader';
import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  PackagePlus,
  ScanBarcode,
  ArrowRight,
  Sparkles,
  Factory,
  Store,
  ArrowLeftRight,
  Send,
  Trash2,
  Plus,
  ShieldCheck,
  Scale,
  AlertTriangle,
  Check,
} from 'lucide-react';
import { api, formatNum, formatFixed, isPreciousMetal } from '../services/api';
import BarcodeCard from '../components/BarcodeCard';
import { CategoryBadge, KaratBadge, LocationBadge, LotStatusBadge } from '../components/Badges';
import InfoTip from '../components/InfoTip';

export default function WarehouseMIGO({ onNotify, refreshKey, initialTab, navNonce }) {
  const [activeTab, setActiveTab] = useState(
    initialTab && ['FAST_SPK', 'GR', 'GI'].includes(initialTab) ? initialTab : 'FAST_SPK'
  );

  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [spkOrders, setSpkOrders] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [goldVaultByKarat, setGoldVaultByKarat] = useState([]);
  const [availableLots, setAvailableLots] = useState([]);

  // Tab 1: Keluarkan ke SPK
  const fastScanInputRef = useRef(null);
  const [batchSpk, setBatchSpk] = useState('');
  const [fastScanCode, setFastScanCode] = useState('');
  const [quickPickSerial, setQuickPickSerial] = useState('');
  const [batchCart, setBatchCart] = useState([]);
  const [addingToCart, setAddingToCart] = useState(false);
  const [submittingBatch, setSubmittingBatch] = useState(false);

  // Tab 2: Barang Masuk (PO / FG)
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

  // Tab 3: Kirim ke Cabang / Pindah Lot
  const scanInputRef = useRef(null);
  const [scanCode, setScanCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scannedLot, setScannedLot] = useState(null);
  const [targetType, setTargetType] = useState('MARKETING');
  const [targetSpk, setTargetSpk] = useState('');
  const [giShrinkage, setGiShrinkage] = useState('0');
  const [submittingGi, setSubmittingGi] = useState(false);

  useEffect(() => {
    if (initialTab && ['FAST_SPK', 'GR', 'GI'].includes(initialTab)) {
      setActiveTab(initialTab);
    }
  }, [initialTab, navNonce]);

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
      onNotify?.('error', err.message || 'Could not load reference data');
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

  // Tab 1: Keluarkan ke SPK
  const addLotToCartBySerial = async (serial) => {
    const clean = String(serial || '').trim().toUpperCase();
    if (!clean) return;

    if (batchCart.some((item) => item.lot.serial_number === clean)) {
      onNotify?.('info', `Lot ${clean} is already in the list`);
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
        onNotify?.('error', `Lot ${clean} is not in the main warehouse`);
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
      onNotify?.('error', err.message || 'Material code not found');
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
      onNotify?.('error', 'Insufficient stock. Check the quantities.');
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
      onNotify?.('success', `Stock issued to ${batchSpk} (${res.processed_count || batchCart.length} items)`);
      await loadData();
      setTimeout(() => fastScanInputRef.current?.focus(), 60);
    } catch (err) {
      onNotify?.('error', err.message || 'Insufficient stock. Check the quantities.');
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

  // Tab 2: Barang Masuk (PO / FG)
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
      onNotify?.('success', `Goods received under lot ${res.lot.serial_number}`);
      await loadData();
    } catch (err) {
      onNotify?.('error', err.message || 'Could not record receipt');
    } finally {
      setSubmittingGr(false);
    }
  };

  // Tab 3: Kirim ke Cabang / Pindah Lot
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
      onNotify?.('error', err.message || 'Barcode not found');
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
      await api.postGoodsIssue({
        serial_number: scannedLot.serial_number,
        target_type: targetType,
        spk_number: targetType === 'SPK' ? targetSpk : null,
        shrinkage_gram: Number(giShrinkage || 0),
      });
      const destLabel = targetType === 'SPK' ? targetSpk : 'Sales branch';
      onNotify?.('success', `Moved ${scannedLot.serial_number} to ${destLabel}`);
      setScannedLot(null);
      setScanCode('');
      setGiShrinkage('0');
      await loadData();
      setTimeout(() => scanInputRef.current?.focus(), 80);
    } catch (err) {
      onNotify?.('error', err.message || 'Could not transfer lot');
    } finally {
      setSubmittingGi(false);
    }
  };

  const activeKaratVault = activeMaterial ? getVaultBalanceForKarat(activeMaterial.karat_spec) : null;
  const scannedKaratVault = scannedLot ? getVaultBalanceForKarat(scannedLot.karat_spec) : null;

  return (
    <div className="mm-page space-y-5 mm-warehouse">
      <MaterialsHeader title="Warehouse transactions"
        description="Receive materials, issue stock to production or transfer a lot." />
      {/* Tab Bar + Saldo Brankas Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="mm-tabs rounded-2xl border border-[#DCE1E8] bg-[#FDFCFA] p-1 shadow-xs">
          <button
            type="button"
            aria-pressed={activeTab === 'FAST_SPK'} onClick={() => setActiveTab('FAST_SPK')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all duration-150 ${
              activeTab === 'FAST_SPK'
                ? 'bg-[#0F172A] text-white shadow-xs'
                : 'text-[#475569] hover:bg-[#EEF0F4]/75 hover:text-[#0F172A]'
            }`}
          >
            <Send className="h-3.5 w-3.5" />
            <span>Issue to SPK</span>
            {batchCart.length > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                  activeTab === 'FAST_SPK'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#FEF3C7] text-[#92400E]'
                }`}
              >
                {batchCart.length}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-pressed={activeTab === 'GR'} onClick={() => setActiveTab('GR')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all duration-150 ${
              activeTab === 'GR'
                ? 'bg-[#0F172A] text-white shadow-xs'
                : 'text-[#475569] hover:bg-[#EEF0F4]/75 hover:text-[#0F172A]'
            }`}
          >
            <PackagePlus className="h-3.5 w-3.5" />
            <span>Goods receipt</span>
          </button>

          <button
            type="button"
            aria-pressed={activeTab === 'GI'} onClick={() => setActiveTab('GI')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all duration-150 ${
              activeTab === 'GI'
                ? 'bg-[#0F172A] text-white shadow-xs'
                : 'text-[#475569] hover:bg-[#EEF0F4]/75 hover:text-[#0F172A]'
            }`}
          >
            <Store className="h-3.5 w-3.5" />
            <span>Transfer lot</span>
          </button>
        </div>

        {goldVaultByKarat.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <ShieldCheck className="h-4 w-4 text-[#92400E]" />
            {goldVaultByKarat.map((g) => (
              <span
                key={g.karat_spec}
                className="rounded-xl border border-[#F59E0B]/50 bg-[#FEF3C7] px-3 py-1 font-mono text-xs font-semibold text-[#92400E] tabular-nums"
              >
                {g.karat_spec}: {formatFixed(g.vault_gram)}g
              </span>
            ))}
          </div>
        )}
      </div>

      {/* ========================================= */}
      {/* TAB 1: KELUARKAN KE SPK (1-2-3 FLOW)      */}
      {/* ========================================= */}
      {activeTab === 'FAST_SPK' && (
        <div className="space-y-4">
          <div className="card-panel p-5">
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              {/* Step 1 */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="step-badge">1</span>
                  <span className="text-sm font-bold text-[#0F172A]">Select production order (SPK)</span>
                </div>
                <select
                  value={batchSpk}
                  onChange={(e) => setBatchSpk(e.target.value)}
                  aria-label="Select production order (SPK)"
                  className="input-field h-11 border-[#F59E0B]/50 bg-[#FEF3C7]/60 font-mono text-xs font-semibold text-[#0F172A]"
                >
                  {(activeSpkOptions.length > 0 ? activeSpkOptions : spkOrders).map((spk) => (
                    <option key={spk.spk_number} value={spk.spk_number}>
                      {spk.spk_number} · {spk.product_target}
                    </option>
                  ))}
                </select>
              </div>

              {/* Step 2 */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="step-badge">2</span>
                  <span className="text-sm font-bold text-[#0F172A]">Scan or select a lot</span>
                </div>
                <form onSubmit={handleFastScanSubmit} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <div className="relative min-w-0 flex-1">
                    <ScanBarcode className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1E3A5F]" />
                    <input
                      ref={fastScanInputRef}
                      type="text"
                      aria-label="Scan barcode" value={fastScanCode}
                      onChange={(e) => setFastScanCode(e.target.value.toUpperCase())}
                      placeholder="Scan barcode and press Enter"
                      className="input-field h-11 border-[#CBD5E1] bg-[#EEF0F4]/60 pl-9 font-mono text-xs font-semibold focus:bg-white"
                    />
                  </div>

                  <select
                    value={quickPickSerial}
                    onChange={(e) => {
                      const val = e.target.value;
                      setQuickPickSerial(val);
                      if (val) addLotToCartBySerial(val);
                    }}
                    aria-label="Select a warehouse lot"
                    className="input-field col-span-2 row-start-2 h-11 w-full font-mono text-xs"
                  >
                    <option value="">Quick pick ({warehouseLots.length} lots)</option>
                    {warehouseLots.map((lot) => (
                      <option key={lot.serial_number} value={lot.serial_number}>
                        {lot.serial_number} · {lot.material_name} ({formatFixed(lot.qty_base)} {lot.base_uom})
                      </option>
                    ))}
                  </select>

                  <button
                    type="submit"
                    disabled={addingToCart}
                    title="Add to list"
                    className="btn-primary h-11 w-11 shrink-0 p-0"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </form>
              </div>
            </div>
          </div>

          {/* Step 3: Daftar & Save */}
          <div className="card-panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#DCE1E8] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <span className="step-badge">3</span>
                <span className="text-sm font-bold text-[#0F172A]">Review and post issue</span>
                <InfoTip text="Review the quantities, then select Post issue or press Ctrl + Enter." />
              </div>
              <span className="rounded-full bg-[#EEF0F4]/75 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#475569]">
                {batchCart.length} {batchCart.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            {batchCart.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#475569]">
                <ScanBarcode className="h-4 w-4 text-[#475569]" />
                <span>Scan or select a lot in step 2 to begin</span>
              </div>
            ) : (
              <div className="mm-table" tabIndex={0} role="region" aria-label="Warehouse transactions table">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#DCE1E8] bg-[#EEF0F4] text-xs font-bold uppercase tracking-wide text-[#475569]">
                    <tr>
                      <th className="px-5 py-3">Lot ID</th>
                      <th className="px-4 py-3">Material name</th>
                      <th className="px-3 py-3 text-right">Available</th>
                      <th className="px-3 py-3">Base quantity</th>
                      <th className="px-3 py-3">Converted quantity</th>
                      <th className="px-5 py-3 text-center">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE1E8]/60">
                    {batchCart.map((item) => {
                      const qBase = Number(item.qty_base);
                      const isOver = !Number.isFinite(qBase) || qBase <= 0 || qBase > Number(item.lot.qty_base);
                      return (
                        <tr key={item.lot.serial_number} className={isOver ? 'bg-[#FEE2E2]/70' : ''}>
                          <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#1E3A5F]">
                            {item.lot.serial_number}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-[#0F172A]">{item.lot.material_name}</span>
                              <KaratBadge karat={item.lot.karat_spec} />
                            </div>
                          </td>
                          <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums whitespace-nowrap text-[#475569]">
                            {formatFixed(item.lot.qty_base)} {item.lot.base_uom}
                            <span className="mx-1.5 text-[#475569]">|</span>
                            {formatNum(item.lot.qty_alt)} {item.lot.alt_uom}
                          </td>
                          <td className="px-3 py-3.5">
                            <div className="relative w-36">
                              <input
                                type="number"
                                step="any"
                                min="0.01"
                                max={item.lot.qty_base}
                                aria-label="Base quantity" value={item.qty_base}
                                onChange={(e) => updateCartItemBase(item.lot.serial_number, e.target.value)}
                                className={`input-field h-9 pr-14 font-mono text-xs font-semibold ${
                                  isOver ? 'border-[#DC2626]' : ''
                                }`}
                              />
                              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#475569]">
                                {item.lot.base_uom}
                              </span>
                            </div>
                            {isOver && (
                              <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#991B1B]">
                                <AlertTriangle className="h-3 w-3" />
                                Exceeds stock
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3.5">
                            <div className="relative w-36">
                              <input
                                type="number"
                                step="any"
                                min="0.01"
                                aria-label="Alternative quantity" value={item.qty_alt}
                                onChange={(e) => updateCartItemAlt(item.lot.serial_number, e.target.value)}
                                className="input-field h-9 pr-14 font-mono text-xs font-semibold"
                              />
                              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#475569]">
                                {item.lot.alt_uom}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-center">
                            <button
                              type="button"
                              onClick={() => removeCartItem(item.lot.serial_number)}
                              title="Remove from list"
                              className="rounded-lg p-1.5 text-[#475569] transition hover:bg-[#FEE2E2] hover:text-[#991B1B]"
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

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE1E8] bg-[#EEF0F4]/75 px-5 py-3.5">
              <span className="text-xs font-medium text-[#475569]">
                Destination: <strong className="font-mono text-[#0F172A]">{batchSpk || '-'}</strong>
              </span>

              <button
                type="button"
                disabled={batchCart.length === 0 || hasOverdrawItem || submittingBatch}
                onClick={handleProcessBatchSpk}
                className="btn-gold px-5"
              >
                <Check className="h-4 w-4" />
                <span>{submittingBatch ? 'Saving…' : 'Post issue'}</span>
                <kbd className="ml-1 hidden rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px] text-white sm:inline">
                  Ctrl+↵
                </kbd>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================= */}
      {/* TAB 2: BARANG MASUK (PO / FG) (1-2-3)     */}
      {/* ========================================= */}
      {activeTab === 'GR' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <form onSubmit={handleSubmitGr} className="card-panel space-y-5 p-6">
            {/* Step 1: Sumber Barang */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="step-badge">1</span>
                  <span className="text-sm font-bold text-[#0F172A]">Select receipt source</span>
                </div>

                {activeMaterial && isPreciousMetal(activeMaterial.karat_spec) && (
                  <span className="rounded-lg border border-[#F59E0B]/50 bg-[#FEF3C7] px-2.5 py-1 font-mono text-xs font-semibold text-[#92400E]">
                    Balance {activeMaterial.karat_spec}:{' '}
                    {formatFixed(activeKaratVault?.vault_gram ?? activeMaterial.vault_qty_base)}g
                  </span>
                )}
              </div>

              <div className="inline-flex rounded-xl border border-[#DCE1E8] bg-[#EEF0F4]/75 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => handleReceiptTypeChange('GR_PO')}
                  className={`rounded-lg px-3.5 py-1.5 font-semibold transition ${
                    receiptType === 'GR_PO'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  Supplier (PO)
                </button>
                <button
                  type="button"
                  onClick={() => handleReceiptTypeChange('GR_FG')}
                  className={`rounded-lg px-3.5 py-1.5 font-semibold transition ${
                    receiptType === 'GR_FG'
                      ? 'bg-[#B45309] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  Production (SPK)
                </button>
              </div>

              {receiptType === 'GR_PO' ? (
                <select
                  required
                  aria-label="Purchase order" value={selectedPo}
                  onChange={(e) => handleSelectPo(e.target.value)}
                  className="input-field h-11 font-mono text-xs"
                >
                  {purchaseOrders.map((po) => (
                    <option key={po.po_number} value={po.po_number}>
                      {po.po_number} [{po.status}] · {po.material_name} ({formatNum(po.order_qty_base)} {po.base_uom})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <select
                    required
                    aria-label="Production order" value={selectedSpkForGr}
                    onChange={(e) => handleSelectSpkForGr(e.target.value)}
                    className="input-field h-11 font-mono text-xs"
                  >
                    {spkOrders.map((spk) => (
                      <option key={spk.spk_number} value={spk.spk_number}>
                        {spk.spk_number} [{spk.status}]
                      </option>
                    ))}
                  </select>
                  <select
                    required
                    aria-label="Finished material" value={grMaterialId}
                    onChange={(e) => setGrMaterialId(e.target.value)}
                    className="input-field h-11 text-xs"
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
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#EEF0F4]/75 px-3.5 py-2.5 text-xs ring-1 ring-[#DCE1E8]">
                  <div className="flex items-center gap-2">
                    <CategoryBadge category={activeMaterial.category} />
                    <KaratBadge karat={activeMaterial.karat_spec} />
                    <span className="font-semibold text-[#0F172A]">{activeMaterial.name}</span>
                  </div>
                  <span className="font-mono text-xs text-[#475569]">
                    1 {activeMaterial.alt_uom} = {activeMaterial.conversion_rate} {activeMaterial.base_uom}
                  </span>
                </div>
              )}
            </div>

            {/* Step 2: Quantity & Converted quantity */}
            <div className="space-y-3 border-t border-[#DCE1E8] pt-4">
              <div className="flex items-center gap-2">
                <span className="step-badge">2</span>
                <span className="text-sm font-bold text-[#0F172A]">Quantity and conversion</span>
                <InfoTip text="Enter either quantity to calculate the other." />
              </div>

              <div className="flex items-center gap-2.5">
                <div className="relative min-w-0 flex-1">
                  <input
                    required
                    type="number"
                    step="any"
                    min="0.01"
                    aria-label="Base quantity" value={qtyBase}
                    onChange={(e) => handleQtyBaseChange(e.target.value)}
                    placeholder={`Quantity (${activeMaterial?.base_uom || 'Utama'})`}
                    className="input-field h-11 pr-16 font-mono font-semibold"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#475569]">
                    {activeMaterial?.base_uom || 'Utama'}
                  </span>
                </div>
                <ArrowLeftRight className="h-4 w-4 shrink-0 text-[#1E3A5F]" />
                <div className="relative min-w-0 flex-1">
                  <input
                    required
                    type="number"
                    step="any"
                    min="0.01"
                    aria-label="Alternative quantity" value={qtyAlt}
                    onChange={(e) => handleQtyAltChange(e.target.value)}
                    placeholder={`Quantity (${activeMaterial?.alt_uom || 'Alternatif'})`}
                    className="input-field h-11 pr-16 font-mono font-semibold"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#475569]">
                    {activeMaterial?.alt_uom || 'Alt'}
                  </span>
                </div>
              </div>

              {receiptType === 'GR_FG' && activeMaterial && isPreciousMetal(activeMaterial.karat_spec) && (
                <div className="flex items-center justify-between rounded-xl border border-[#F59E0B]/50 bg-[#FEF3C7] px-4 py-2.5">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#92400E]">
                    <Scale className="h-4 w-4" />
                    Gold loss (g)
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    aria-label="Gold loss" value={grShrinkage}
                    onChange={(e) => setGrShrinkage(e.target.value)}
                    placeholder="0.00"
                    className="input-field h-9 w-28 font-mono text-xs font-semibold"
                  />
                </div>
              )}
            </div>

            {/* Step 3: Save */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE1E8] pt-4">
              <div className="flex items-center gap-2">
                <span className="step-badge">3</span>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#475569]">
                  <input
                    type="checkbox"
                    checked={markDone}
                    onChange={(e) => setMarkDone(e.target.checked)}
                    className="h-4 w-4 rounded border-[#CBD5E1] accent-[#0F766E]"
                  />
                  <span>{receiptType === 'GR_PO' ? 'Mark PO complete' : 'Mark SPK complete'}</span>
                </label>
              </div>

              <button type="submit" disabled={submittingGr} className="btn-primary px-5">
                <Sparkles className="h-4 w-4" />
                <span>{submittingGr ? 'Saving…' : 'Save and generate barcode'}</span>
              </button>
            </div>
          </form>

          <div>
            {generatedResult ? (
              <BarcodeCard lot={generatedResult.lot} docNumber={generatedResult.docNumber} />
            ) : (
              <div className="card-panel flex h-full min-h-[280px] items-center justify-center gap-2.5 text-sm text-[#475569]">
                <ScanBarcode className="h-5 w-5 text-[#475569]" />
                <span>The barcode label will appear here after saving.</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================= */}
      {/* TAB 3: KIRIM KE CABANG (1-2-3 FLOW)       */}
      {/* ========================================= */}
      {activeTab === 'GI' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <div className="card-panel space-y-4 p-6">
            <div className="flex items-center gap-2">
              <span className="step-badge">1</span>
              <span className="text-sm font-bold text-[#0F172A]">Scan or select a lot</span>
            </div>

            <form onSubmit={handleScanSubmit} className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <ScanBarcode className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1E3A5F]" />
                <input
                  aria-label="Scan lot ID" ref={scanInputRef}
                  type="text"
                  value={scanCode}
                  onChange={(e) => setScanCode(e.target.value.toUpperCase())}
                  placeholder="Scan lot ID and press Enter"
                  className="input-field h-11 border-[#CBD5E1] bg-[#EEF0F4]/60 pl-9 font-mono text-xs font-semibold focus:bg-white"
                />
              </div>
              <button type="submit" disabled={scanning} className="btn-primary h-11 px-4 text-xs">
                {scanning ? '...' : 'Find'}
              </button>
            </form>

            <select
              value={scanCode}
              onChange={(e) => handleSimulateScan(e.target.value)}
              aria-label="Select available lot"
              className="input-field h-11 font-mono text-xs"
            >
              <option value="">Available lots ({availableLots.length} available)</option>
              {availableLots.map((lot) => (
                <option key={lot.serial_number} value={lot.serial_number}>
                  {lot.serial_number} · {lot.material_name} ({formatFixed(lot.qty_base)} {lot.base_uom})
                </option>
              ))}
            </select>

            <div className="flex flex-wrap gap-2">
              {availableLots.slice(0, 4).map((lot) => (
                <button
                  key={lot.serial_number}
                  type="button"
                  onClick={() => handleSimulateScan(lot.serial_number)}
                  className="rounded-lg border border-[#DCE1E8] bg-[#EEF0F4]/75 px-2.5 py-1 font-mono text-xs text-[#475569] transition hover:border-[#0F172A]/40 hover:bg-[#E8EEF6] hover:text-[#1E3A5F]"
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
                    <div className="font-mono text-xs font-semibold text-[#1E3A5F]">
                      {scannedLot.serial_number}
                    </div>
                    <h4 className="mt-0.5 text-sm font-bold text-[#0F172A]">
                      {scannedLot.material_name}
                    </h4>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CategoryBadge category={scannedLot.category} />
                    <KaratBadge karat={scannedLot.karat_spec} />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#EEF0F4]/75 px-4 py-3 text-xs">
                  <span className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                    {formatFixed(scannedLot.qty_base)} {scannedLot.base_uom}
                    <span className="mx-1.5 text-[#475569]">|</span>
                    {formatNum(scannedLot.qty_alt)} {scannedLot.alt_uom}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <LocationBadge location={scannedLot.location} />
                    <LotStatusBadge status={scannedLot.lot_status} />
                  </div>
                </div>

                {isPreciousMetal(scannedLot.karat_spec) && (
                  <div className="flex items-center justify-between rounded-xl border border-[#F59E0B]/50 bg-[#FEF3C7] px-3.5 py-2 text-xs">
                    <span className="font-semibold text-[#92400E]">Balance {scannedLot.karat_spec}</span>
                    <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                      Warehouse {formatFixed(scannedKaratVault?.vault_gram ?? scannedLot.material_vault_qty)}g · SPK{' '}
                      {formatFixed(scannedKaratVault?.spk_gram ?? scannedLot.material_spk_qty)}g
                    </span>
                  </div>
                )}

                <div className="space-y-2.5 border-t border-[#DCE1E8] pt-3">
                  <div className="flex items-center gap-2">
                    <span className="step-badge">2</span>
                    <span className="text-sm font-bold text-[#0F172A]">Select destination</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setTargetType('MARKETING')}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
                        targetType === 'MARKETING'
                          ? 'border-[#0F172A] bg-[#E8EEF6] text-[#1E3A5F]'
                          : 'border-[#DCE1E8] bg-white text-[#475569] hover:bg-[#EEF0F4]/75'
                      }`}
                    >
                      <Store className="h-4 w-4" />
                      <span>Sales branch</span>
                    </button>

                    <button
                      type="button"
                      disabled={scannedLot.location !== 'GUDANG_UTAMA'}
                      onClick={() => setTargetType('SPK')}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition disabled:opacity-40 ${
                        targetType === 'SPK'
                          ? 'border-[#B45309] bg-[#FEF3C7] text-[#92400E]'
                          : 'border-[#DCE1E8] bg-white text-[#475569] hover:bg-[#EEF0F4]/75'
                      }`}
                    >
                      <Factory className="h-4 w-4" />
                      <span>Production (SPK)</span>
                    </button>
                  </div>

                  {targetType === 'SPK' && (
                    <select
                      aria-label="Destination SPK" value={targetSpk}
                      onChange={(e) => setTargetSpk(e.target.value)}
                      className="input-field h-10 font-mono text-xs"
                    >
                      {(activeSpkOptions.length > 0 ? activeSpkOptions : spkOrders).map((spk) => (
                        <option key={spk.spk_number} value={spk.spk_number}>
                          {spk.spk_number} · {spk.product_target}
                        </option>
                      ))}
                    </select>
                  )}

                  {isPreciousMetal(scannedLot.karat_spec) && scannedLot.location === 'PRODUKSI_SPK' && (
                    <div className="flex items-center justify-between rounded-xl border border-[#F59E0B]/50 bg-[#FEF3C7] px-3.5 py-2 text-xs">
                      <span className="font-semibold text-[#92400E]">Gold loss (g)</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        aria-label="Gold loss" value={giShrinkage}
                        onChange={(e) => setGiShrinkage(e.target.value)}
                        className="input-field h-8 w-24 font-mono text-xs"
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2.5 border-t border-[#DCE1E8] pt-3">
                  <span className="step-badge">3</span>
                  <button
                    type="button"
                    disabled={submittingGi}
                    onClick={handleProcessGi}
                    className={targetType === 'SPK' ? 'btn-gold flex-1' : 'btn-primary flex-1'}
                  >
                    <span>
                      {submittingGi
                        ? 'Processing…'
                        : targetType === 'SPK'
                        ? `Issue to ${targetSpk}`
                        : 'Transfer to branch'}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="card-panel flex h-full min-h-[260px] items-center justify-center gap-2.5 text-sm text-[#475569]">
                <ScanBarcode className="h-5 w-5 text-[#475569]" />
                <span>Select a lot in step 1 to see its details.</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

