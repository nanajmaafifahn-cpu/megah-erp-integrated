import React, { useEffect, useState, useCallback } from 'react';
import {
  Search,
  Eye,
  X,
  ArrowRight,
  Factory,
  Package,
  CheckCircle2,
  Check,
  Scale,
} from 'lucide-react';
import { api, formatNum, formatFixed } from '../services/api';
import {
  CategoryBadge,
  KaratBadge,
  LotStatusBadge,
  LocationBadge,
  MovementTypeBadge,
  SurveyStatusBadge,
} from '../components/Badges';
import BarcodeCard from '../components/BarcodeCard';

const VALID_TABS = ['WAREHOUSE_UNSURVEYED', 'WAREHOUSE_SURVEYED', 'IN_SPK', 'READY_TO_SELL', 'ALL'];

export default function LotTrackingLT01({ onNotify, refreshKey, initialTab, navNonce }) {
  const [lots, setLots] = useState([]);
  const [tabCounts, setTabCounts] = useState({
    warehouse_surveyed: 0,
    warehouse_unsurveyed: 0,
    in_spk: 0,
    ready_to_sell: 0,
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(
    initialTab && VALID_TABS.includes(initialTab) ? initialTab : 'WAREHOUSE_UNSURVEYED'
  );
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');
  const [surveyingId, setSurveyingId] = useState(null);

  const [selectedSerial, setSelectedSerial] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    if (initialTab && VALID_TABS.includes(initialTab)) {
      setActiveTab(initialTab);
    }
  }, [initialTab, navNonce]);

  const fetchLots = useCallback(async () => {
    setLoading(true);
    try {
      const query = { category: categoryFilter, search };
      if (activeTab === 'WAREHOUSE_SURVEYED') {
        query.location = 'GUDANG_UTAMA';
        query.survey_status = 'SURVEYED';
      } else if (activeTab === 'WAREHOUSE_UNSURVEYED') {
        query.location = 'GUDANG_UTAMA';
        query.survey_status = 'UNSURVEYED';
      } else if (activeTab === 'IN_SPK') {
        query.location = 'PRODUKSI_SPK';
      } else if (activeTab === 'READY_TO_SELL') {
        query.status = 'READY_TO_SELL';
      }

      const res = await api.getLots(query);
      setLots(res.lots || []);
      if (res.tabCounts) setTabCounts(res.tabCounts);
    } catch (err) {
      onNotify?.('error', err.message || 'Gagal memuat daftar lot');
    } finally {
      setLoading(false);
    }
  }, [activeTab, categoryFilter, search, onNotify]);

  useEffect(() => {
    fetchLots();
  }, [fetchLots, refreshKey]);

  const handleMarkSurveyed = async (e, lot) => {
    e.stopPropagation();
    setSurveyingId(lot.id);
    try {
      await api.markLotSurveyed(
        lot.id,
        `Cek fisik gudang sesuai (${formatFixed(lot.qty_base)} ${lot.base_uom})`
      );
      onNotify?.('success', `Berhasil! Lot ${lot.serial_number} sudah ditandai dicek`);
      await fetchLots();
    } catch (err) {
      onNotify?.('error', err.message || 'Gagal memperbarui status pengecekan');
    } finally {
      setSurveyingId(null);
    }
  };

  const openHistory = async (serial) => {
    setSelectedSerial(serial);
    setLoadingHistory(true);
    try {
      const res = await api.getLotHistory(serial);
      setHistoryData(res);
    } catch (err) {
      onNotify?.('error', err.message || 'Gagal memuat jejak barang');
    } finally {
      setLoadingHistory(false);
    }
  };

  const getTraceSteps = (hd) => {
    if (!hd?.lot) return [];
    const { lot, movements = [] } = hd;
    return [
      {
        label: 'PO',
        active: Boolean(lot.po_number || movements.some((m) => m.movement_type === 'GR_PO')),
      },
      {
        label: 'Gudang',
        active: Boolean(
          lot.location === 'GUDANG_UTAMA' ||
            movements.some((m) => m.to_location === 'GUDANG_UTAMA' || m.from_location === 'GUDANG_UTAMA')
        ),
      },
      { label: 'Dicek', active: lot.survey_status === 'SURVEYED' },
      {
        label: 'SPK',
        active: Boolean(
          lot.spk_number ||
            lot.location === 'PRODUKSI_SPK' ||
            movements.some((m) => m.movement_type === 'GI_SPK' || m.movement_type === 'GR_FG')
        ),
      },
      { label: 'Siap Jual', active: lot.category === 'FG' || lot.lot_status === 'READY_TO_SELL' },
    ];
  };

  return (
    <div className="space-y-4">
      {/* Friendly Filter Tabs */}
      <div className="card-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: 'WAREHOUSE_UNSURVEYED', label: 'Belum Dicek', count: tabCounts.warehouse_unsurveyed },
            { key: 'WAREHOUSE_SURVEYED', label: 'Sudah Dicek', count: tabCounts.warehouse_surveyed },
            { key: 'IN_SPK', label: 'Di Produksi (SPK)', count: tabCounts.in_spk },
            { key: 'READY_TO_SELL', label: 'Siap Jual', count: tabCounts.ready_to_sell },
            { key: 'ALL', label: 'Semua', count: null },
          ].map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all duration-150 active:scale-[0.97] ${
                  active
                    ? 'border-[#0F766E] bg-[#0F766E] text-white shadow-xs'
                    : 'border-[#DFDBD2] bg-white text-[#475569] hover:bg-[#F4F1EA]/75 hover:text-[#0F172A]'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count != null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                      active ? 'bg-white/20 text-white' : 'bg-[#E2E8F0] text-[#1E293B]'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode lot / SPK..."
              className="input-field h-9 w-48 pl-9 text-xs"
            />
          </div>

          <div className="inline-flex rounded-xl border border-[#DFDBD2] bg-[#F4F1EA]/75 p-0.5 text-xs">
            {['', 'RM', 'SC', 'FG'].map((cat) => (
              <button
                key={cat || 'ALL'}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${
                  categoryFilter === cat ? 'bg-[#0F766E] text-white' : 'text-[#475569]'
                }`}
              >
                {cat || 'Semua'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Lots Table */}
      <div className="card-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#DFDBD2] bg-[#F4F1EA] text-xs font-bold uppercase tracking-wide text-[#475569]">
              <tr>
                <th className="px-5 py-3.5">Kode Lot</th>
                <th className="px-4 py-3.5">Nama Barang</th>
                <th className="px-4 py-3.5 text-right">Jumlah</th>
                <th className="px-3 py-3.5">Lokasi</th>
                <th className="px-3 py-3.5">Status</th>
                <th className="px-3 py-3.5">Referensi</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFDBD2]/60">
              {lots.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-[#475569]">
                    {loading ? 'Memuat data...' : 'Tidak ada barang pada kategori ini'}
                  </td>
                </tr>
              ) : (
                lots.map((lot) => (
                  <tr
                    key={lot.serial_number}
                    onClick={() => openHistory(lot.serial_number)}
                    className={`cursor-pointer transition-colors hover:bg-[#F0FDFA]/60 ${
                      selectedSerial === lot.serial_number ? 'bg-[#F0FDFA]' : ''
                    }`}
                  >
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#0F766E]">
                      {lot.serial_number}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <CategoryBadge category={lot.category} />
                        <span className="font-medium text-[#0F172A]">{lot.material_name}</span>
                        <KaratBadge karat={lot.karat_spec} />
                      </div>
                    </td>

                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-[#0F172A]">
                        {formatFixed(lot.qty_base)} {lot.base_uom}
                      </span>
                      <span className="mx-1.5 text-[#475569]">|</span>
                      <span className="text-[#475569]">
                        {formatNum(lot.qty_alt)} {lot.alt_uom}
                      </span>
                    </td>

                    <td className="px-3 py-3.5">
                      <LocationBadge location={lot.location} />
                    </td>

                    <td className="px-3 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <SurveyStatusBadge status={lot.survey_status} />
                        {lot.location !== 'GUDANG_UTAMA' && <LotStatusBadge status={lot.lot_status} />}
                      </div>
                    </td>

                    <td className="px-3 py-3.5 font-mono text-xs text-[#475569]">
                      {lot.spk_number || lot.po_number || '—'}
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {lot.location === 'GUDANG_UTAMA' && lot.survey_status !== 'SURVEYED' && (
                          <button
                            type="button"
                            disabled={surveyingId === lot.id}
                            onClick={(e) => handleMarkSurveyed(e, lot)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-all duration-150 hover:bg-[#115E59] hover:-translate-y-0.5 active:scale-[0.96] active:ring-2 active:ring-[#0F766E]/30 disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>{surveyingId === lot.id ? '...' : 'Tandai Dicek'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openHistory(lot.serial_number);
                          }}
                          className="btn-secondary h-8 px-3 text-xs"
                        >
                          <Eye className="h-3.5 w-3.5 text-[#475569]" />
                          <span>Lihat Jejak</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Jejak Historis Lot */}
      {selectedSerial && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E293B]/35 p-4 backdrop-blur-[1px]"
          onClick={() => {
            setSelectedSerial(null);
            setHistoryData(null);
          }}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DFDBD2] bg-[#FDFCFA] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#DFDBD2] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <h3 className="text-sm font-bold text-[#0F172A]">Jejak Barang</h3>
                <span className="rounded-lg bg-[#F0FDFA] px-2 py-0.5 font-mono text-xs font-semibold text-[#0F766E]">
                  {selectedSerial}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedSerial(null);
                  setHistoryData(null);
                }}
                className="rounded-lg p-1.5 text-[#475569] hover:bg-[#F4F1EA]/75 hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {loadingHistory || !historyData ? (
                <div className="py-12 text-center text-sm text-[#475569]">Memuat jejak...</div>
              ) : (
                <>
                  <div className="grid grid-cols-5 gap-2 rounded-xl bg-[#F4F1EA]/75 p-3.5 ring-1 ring-[#DFDBD2]">
                    {getTraceSteps(historyData).map((step) => (
                      <div key={step.label} className="flex flex-col items-center text-center">
                        <div
                          className={`flex h-7 w-7 items-center justify-center rounded-full ${
                            step.active
                              ? 'bg-[#0F766E] text-white'
                              : 'bg-[#E2E8F0] text-[#475569]'
                          }`}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </div>
                        <span
                          className={`mt-1.5 text-xs font-semibold ${
                            step.active ? 'text-[#0F172A]' : 'text-[#475569]'
                          }`}
                        >
                          {step.label}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <BarcodeCard lot={historyData.lot} compact />

                    <div className="space-y-2.5 rounded-xl bg-[#F4F1EA]/75 p-4 text-xs ring-1 ring-[#DFDBD2]">
                      <div className="flex items-center justify-between">
                        <span className="text-[#475569]">Lokasi</span>
                        <LocationBadge location={historyData.lot.location} />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#475569]">Status</span>
                        <LotStatusBadge status={historyData.lot.lot_status} />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#475569]">Cek Fisik</span>
                        <SurveyStatusBadge status={historyData.lot.survey_status} />
                      </div>
                      {historyData.lot.last_surveyed_at && (
                        <div className="border-t border-[#DFDBD2] pt-2.5 text-xs text-[#475569]">
                          <div className="font-mono text-[11px]">{historyData.lot.last_surveyed_at}</div>
                          {historyData.lot.survey_notes && (
                            <div className="mt-0.5 font-medium text-[#0F172A]">
                              {historyData.lot.survey_notes}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {historyData.spkInfo && (
                    <div className="rounded-xl border border-[#F59E0B]/50 bg-[#FEF3C7] p-4 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#92400E]">
                          <Factory className="h-4 w-4" />
                          {historyData.spkInfo.spk_number} · {historyData.spkInfo.product_target}
                        </span>
                        <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#92400E]">
                          {historyData.spkInfo.status}
                        </span>
                      </div>

                      {historyData.spkConsumedMaterials?.length > 0 && (
                        <div className="mt-3 space-y-1.5 border-t border-[#F59E0B]/50 pt-2.5">
                          {historyData.spkConsumedMaterials.map((mat) => (
                            <div
                              key={mat.doc_number}
                              className="flex items-center justify-between rounded-lg bg-white px-3 py-2 ring-1 ring-[#F59E0B]/40"
                            >
                              <span className="font-medium text-[#0F172A]">{mat.material_name}</span>
                              <span className="font-mono text-xs font-semibold text-[#0F172A]">
                                {formatFixed(mat.qty_base)} {mat.base_uom} | {formatNum(mat.qty_alt)}{' '}
                                {mat.alt_uom}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {historyData.poInfo && (
                    <div className="flex items-center justify-between rounded-xl bg-[#F4F1EA]/75 px-4 py-3 text-xs ring-1 ring-[#DFDBD2]">
                      <span className="inline-flex items-center gap-2 font-medium text-[#0F172A]">
                        <Package className="h-4 w-4 text-[#0F766E]" />
                        {historyData.poInfo.po_number} · {historyData.poInfo.vendor_name}
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#0F766E]">
                        {historyData.poInfo.status}
                      </span>
                    </div>
                  )}

                  <div className="space-y-2">
                    {historyData.movements.map((mv) => (
                      <div
                        key={mv.doc_number}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DFDBD2] bg-white px-4 py-3 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <MovementTypeBadge type={mv.movement_type} />
                          <LocationBadge location={mv.from_location} />
                          <ArrowRight className="h-3.5 w-3.5 text-[#475569]" />
                          <LocationBadge location={mv.to_location} />
                        </div>
                        <div className="flex items-center gap-2 font-mono text-xs">
                          <span className="font-semibold text-[#0F172A]">
                            {formatFixed(mv.qty_base)} {mv.base_uom} | {formatNum(mv.qty_alt)}{' '}
                            {mv.alt_uom}
                          </span>
                          {Number(mv.shrinkage_gram) > 0 && (
                            <span className="inline-flex items-center gap-0.5 rounded-md border border-[#F59E0B]/50 bg-[#FEF3C7] px-1.5 py-0.5 text-[#92400E]">
                              <Scale className="h-3 w-3" />-{formatFixed(mv.shrinkage_gram, 2)}g
                            </span>
                          )}
                          <span className="text-[#475569]">{mv.created_at}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
