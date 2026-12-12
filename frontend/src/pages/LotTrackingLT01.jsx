import React, { useEffect, useState, useCallback } from 'react';
import {
  Search,
  History,
  X,
  ArrowRight,
  Factory,
  Package,
  CheckCircle2,
  ClipboardCheck,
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

export default function LotTrackingLT01({ onNotify, refreshKey }) {
  const [lots, setLots] = useState([]);
  const [tabCounts, setTabCounts] = useState({
    warehouse_surveyed: 0,
    warehouse_unsurveyed: 0,
    in_spk: 0,
    ready_to_sell: 0,
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('WAREHOUSE_UNSURVEYED');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');
  const [surveyingId, setSurveyingId] = useState(null);

  const [selectedSerial, setSelectedSerial] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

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
      onNotify?.('error', err.message);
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
      const res = await api.markLotSurveyed(
        lot.id,
        `Opname fisik sesuai (${formatFixed(lot.qty_base)} ${lot.base_uom})`
      );
      onNotify?.('success', res.message);
      await fetchLots();
    } catch (err) {
      onNotify?.('error', err.message);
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
      onNotify?.('error', err.message);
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
      { label: 'Survei', active: lot.survey_status === 'SURVEYED' },
      {
        label: 'SPK',
        active: Boolean(
          lot.spk_number ||
            lot.location === 'PRODUKSI_SPK' ||
            movements.some((m) => m.movement_type === 'GI_SPK' || m.movement_type === 'GR_FG')
        ),
      },
      { label: 'FG', active: lot.category === 'FG' || lot.lot_status === 'READY_TO_SELL' },
    ];
  };

  return (
    <div className="space-y-4">
      {/* Compact Filter Bar + 3 Main Tabs */}
      <div className="card-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: 'WAREHOUSE_SURVEYED', label: 'Disurvei', count: tabCounts.warehouse_surveyed },
            { key: 'WAREHOUSE_UNSURVEYED', label: 'Belum Survei', count: tabCounts.warehouse_unsurveyed },
            { key: 'IN_SPK', label: 'Di SPK', count: tabCounts.in_spk },
            { key: 'READY_TO_SELL', label: 'Siap Jual', count: tabCounts.ready_to_sell },
            { key: 'ALL', label: 'Semua', count: null },
          ].map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#0F294A] bg-[#0F294A] text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count != null && (
                  <span
                    className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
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
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari serial / SPK..."
              className="input-field h-8 w-44 pl-8 text-xs"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {['', 'RM', 'SC', 'FG'].map((cat) => (
              <button
                key={cat || 'ALL'}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-md px-2 py-1 font-medium transition ${
                  categoryFilter === cat ? 'bg-[#0F294A] text-white' : 'text-slate-600'
                }`}
              >
                {cat || 'All'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Lots Table (Clean & Spacious) */}
      <div className="card-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Serial</th>
                <th className="px-4 py-3">Material</th>
                <th className="px-4 py-3 text-right">Stok (Dual UOM)</th>
                <th className="px-3 py-3">Lokasi</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Ref</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lots.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                    {loading ? 'Memuat...' : 'Tidak ada lot'}
                  </td>
                </tr>
              ) : (
                lots.map((lot) => (
                  <tr
                    key={lot.serial_number}
                    onClick={() => openHistory(lot.serial_number)}
                    className={`cursor-pointer transition-colors hover:bg-blue-50/40 ${
                      selectedSerial === lot.serial_number ? 'bg-blue-50/70' : ''
                    }`}
                  >
                    <td className="px-5 py-3.5 font-mono font-semibold text-blue-700">
                      {lot.serial_number}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <CategoryBadge category={lot.category} />
                        <span className="font-medium text-slate-900">{lot.material_name}</span>
                        <KaratBadge karat={lot.karat_spec} />
                      </div>
                    </td>

                    <td className="px-4 py-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-slate-900">
                        {formatFixed(lot.qty_base)} {lot.base_uom}
                      </span>
                      <span className="mx-1.5 text-slate-300">|</span>
                      <span className="text-slate-500">
                        {formatNum(lot.qty_alt)} {lot.alt_uom}
                      </span>
                    </td>

                    <td className="px-3 py-3.5">
                      <LocationBadge location={lot.location} />
                    </td>

                    <td className="px-3 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <SurveyStatusBadge status={lot.survey_status} />
                        {lot.location !== 'GUDANG_UTAMA' && <LotStatusBadge status={lot.lot_status} />}
                      </div>
                    </td>

                    <td className="px-3 py-3.5 font-mono text-[11px] text-slate-600">
                      {lot.spk_number || lot.po_number || '—'}
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {lot.location === 'GUDANG_UTAMA' && lot.survey_status !== 'SURVEYED' && (
                          <button
                            type="button"
                            disabled={surveyingId === lot.id}
                            onClick={(e) => handleMarkSurveyed(e, lot)}
                            title="Tandai Disurvei"
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-700 active:scale-95 disabled:opacity-50"
                          >
                            <ClipboardCheck className="h-3.5 w-3.5" />
                            <span>{surveyingId === lot.id ? '...' : 'Survei'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openHistory(lot.serial_number);
                          }}
                          title="Detail & Histori"
                          aria-label={`Detail ${lot.serial_number}`}
                          className="btn-secondary h-7 w-7 p-0"
                        >
                          <History className="h-3.5 w-3.5" />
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

      {/* Modal Detail & Jejak Historis Lot */}
      {selectedSerial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">Detail Lot</h3>
                <span className="font-mono text-xs font-semibold text-blue-700">
                  {selectedSerial}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedSerial(null);
                  setHistoryData(null);
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {loadingHistory || !historyData ? (
                <div className="py-12 text-center text-xs text-slate-400">Memuat...</div>
              ) : (
                <>
                  {/* Stepper PO -> Gudang -> Survei -> SPK -> FG */}
                  <div className="grid grid-cols-5 gap-2 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/80">
                    {getTraceSteps(historyData).map((step) => (
                      <div key={step.label} className="flex flex-col items-center text-center">
                        <div
                          className={`flex h-6 w-6 items-center justify-center rounded-full ${
                            step.active ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </div>
                        <span
                          className={`mt-1 text-[11px] font-semibold ${
                            step.active ? 'text-slate-900' : 'text-slate-400'
                          }`}
                        >
                          {step.label}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <BarcodeCard lot={historyData.lot} compact />

                    <div className="space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs ring-1 ring-slate-200/80">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Lokasi</span>
                        <LocationBadge location={historyData.lot.location} />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Status</span>
                        <LotStatusBadge status={historyData.lot.lot_status} />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Survei</span>
                        <SurveyStatusBadge status={historyData.lot.survey_status} />
                      </div>
                      {historyData.lot.last_surveyed_at && (
                        <div className="border-t border-slate-200/80 pt-2 text-[11px] text-slate-600">
                          <div className="font-mono text-slate-500">
                            {historyData.lot.last_surveyed_at}
                          </div>
                          {historyData.lot.survey_notes && (
                            <div className="mt-0.5 text-slate-800">{historyData.lot.survey_notes}</div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {historyData.spkInfo && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-amber-900">
                          <Factory className="h-4 w-4 text-amber-700" />
                          {historyData.spkInfo.spk_number} · {historyData.spkInfo.product_target}
                        </span>
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                          {historyData.spkInfo.status}
                        </span>
                      </div>

                      {historyData.spkConsumedMaterials?.length > 0 && (
                        <div className="mt-2.5 space-y-1.5 border-t border-amber-200/70 pt-2">
                          {historyData.spkConsumedMaterials.map((mat) => (
                            <div
                              key={mat.doc_number}
                              className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-amber-200/60"
                            >
                              <span className="font-medium text-slate-800">{mat.material_name}</span>
                              <span className="font-mono text-[11px] font-semibold text-slate-900">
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
                    <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs ring-1 ring-slate-200/80">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                        <Package className="h-4 w-4 text-[#0F294A]" />
                        {historyData.poInfo.po_number} · {historyData.poInfo.vendor_name}
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-blue-700">
                        {historyData.poInfo.status}
                      </span>
                    </div>
                  )}

                  <div className="space-y-2">
                    {historyData.movements.map((mv) => (
                      <div
                        key={mv.doc_number}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <MovementTypeBadge type={mv.movement_type} />
                          <LocationBadge location={mv.from_location} />
                          <ArrowRight className="h-3 w-3 text-slate-400" />
                          <LocationBadge location={mv.to_location} />
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[11px]">
                          <span className="font-semibold text-slate-800">
                            {formatFixed(mv.qty_base)} {mv.base_uom} | {formatNum(mv.qty_alt)}{' '}
                            {mv.alt_uom}
                          </span>
                          {Number(mv.shrinkage_gram) > 0 && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-amber-800 ring-1 ring-amber-200">
                              <Scale className="h-3 w-3" />-{formatFixed(mv.shrinkage_gram, 2)}g
                            </span>
                          )}
                          <span className="text-slate-400">{mv.created_at}</span>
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
