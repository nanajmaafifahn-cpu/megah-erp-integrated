import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Pencil, X, ArrowLeftRight } from 'lucide-react';
import { api, formatNum, formatFixed } from '../services/api';
import { CategoryBadge, KaratBadge } from '../components/Badges';
import InfoTip from '../components/InfoTip';

const INITIAL_FORM = {
  material_code: '',
  name: '',
  category: 'RM',
  similarity_group: 'Logam Mulia',
  karat_spec: '24K',
  base_uom: 'Gram',
  alt_uom: 'Pcs',
  conversion_rate: '1',
  min_stock: '10',
};

export default function MasterMaterialMM01({ onNotify, refreshKey }) {
  const [materials, setMaterials] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('');
  const [simGroup, setSimGroup] = useState('');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const [calcAlt, setCalcAlt] = useState('1');
  const [calcBase, setCalcBase] = useState('1');

  const fetchMaterials = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getMaterials({ category, similarity_group: simGroup, search });
      setMaterials(res.materials || []);
      setGroups(res.similarityGroups || []);
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [category, simGroup, search, onNotify]);

  useEffect(() => {
    fetchMaterials();
  }, [fetchMaterials, refreshKey]);

  const openCreate = () => {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setCalcAlt('1');
    setCalcBase('1');
    setModalOpen(true);
  };

  const openEdit = (mat) => {
    setEditingId(mat.id);
    setForm({
      material_code: mat.material_code,
      name: mat.name,
      category: mat.category,
      similarity_group: mat.similarity_group,
      karat_spec: mat.karat_spec,
      base_uom: mat.base_uom,
      alt_uom: mat.alt_uom,
      conversion_rate: String(mat.conversion_rate),
      min_stock: String(mat.min_stock),
    });
    setCalcAlt('1');
    setCalcBase(String(mat.conversion_rate));
    setModalOpen(true);
  };

  const handleRateChange = (val) => {
    setForm((prev) => ({ ...prev, conversion_rate: val }));
    const r = Number(val);
    const a = Number(calcAlt);
    if (Number.isFinite(r) && r > 0 && Number.isFinite(a)) {
      setCalcBase(String(Number((a * r).toFixed(4))));
    }
  };

  const handleCalcAltChange = (val) => {
    setCalcAlt(val);
    const r = Number(form.conversion_rate);
    const a = Number(val);
    if (Number.isFinite(r) && r > 0 && Number.isFinite(a)) {
      setCalcBase(String(Number((a * r).toFixed(4))));
    } else {
      setCalcBase('');
    }
  };

  const handleCalcBaseChange = (val) => {
    setCalcBase(val);
    const r = Number(form.conversion_rate);
    const b = Number(val);
    if (Number.isFinite(r) && r > 0 && Number.isFinite(b)) {
      setCalcAlt(String(Number((b / r).toFixed(4))));
    } else {
      setCalcAlt('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        conversion_rate: Number(form.conversion_rate),
        min_stock: Number(form.min_stock || 0),
      };
      if (editingId) {
        await api.updateMaterial(editingId, payload);
        onNotify?.('success', `${payload.material_code} diperbarui`);
      } else {
        await api.createMaterial(payload);
        onNotify?.('success', `${payload.material_code} ditambahkan`);
      }
      setModalOpen(false);
      fetchMaterials();
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact Single-Row Toolbar */}
      <div className="card-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode / nama..."
              className="input-field h-8 w-52 pl-8 text-xs"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {['', 'RM', 'SC', 'FG'].map((cat) => (
              <button
                key={cat || 'ALL'}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  category === cat ? 'bg-[#0F294A] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat || 'Semua'}
              </button>
            ))}
          </div>

          <select
            value={simGroup}
            onChange={(e) => setSimGroup(e.target.value)}
            className="input-field h-8 w-44 py-0 text-xs"
          >
            <option value="">Semua Group</option>
            {groups.map((g) => (
              <option key={g.similarity_group} value={g.similarity_group}>
                {g.similarity_group} ({g.item_count})
              </option>
            ))}
          </select>
        </div>

        <button type="button" onClick={openCreate} className="btn-primary h-8 px-3.5 text-xs">
          <Plus className="h-3.5 w-3.5" />
          <span>Material</span>
        </button>
      </div>

      {/* Table */}
      <div className="card-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Kode</th>
                <th className="px-4 py-3">Material</th>
                <th className="px-3 py-3">Kat.</th>
                <th className="px-3 py-3">Group</th>
                <th className="px-3 py-3">Karat</th>
                <th className="px-4 py-3">Dual UOM</th>
                <th className="px-4 py-3 text-right">Stok (Dual UOM)</th>
                <th className="px-5 py-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {materials.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-slate-400">
                    {loading ? 'Memuat...' : 'Tidak ada data'}
                  </td>
                </tr>
              ) : (
                materials.map((m) => (
                  <tr key={m.id} className="transition-colors hover:bg-slate-50/90">
                    <td className="px-5 py-3.5 font-mono font-semibold text-[#0F294A]">
                      {m.material_code}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-900">{m.name}</td>
                    <td className="px-3 py-3.5">
                      <CategoryBadge category={m.category} />
                    </td>
                    <td className="px-3 py-3.5 text-slate-600">{m.similarity_group}</td>
                    <td className="px-3 py-3.5">
                      <KaratBadge karat={m.karat_spec} />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      1 {m.alt_uom} = {formatNum(m.conversion_rate, 4)} {m.base_uom}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-slate-900">
                        {formatFixed(m.stock_base)} {m.base_uom}
                      </span>
                      <span className="mx-1.5 text-slate-300">|</span>
                      <span className="text-slate-500">
                        {formatNum(m.stock_alt)} {m.alt_uom}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        title="Edit"
                        aria-label={`Edit ${m.material_code}`}
                        className="btn-secondary h-7 w-7 p-0"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Create / Edit (Clean 2-Column Grid) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-sm font-bold text-slate-900">
                {editingId ? 'Edit Material' : 'Tambah Material'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div className="grid grid-cols-2 gap-4">
                <input
                  required
                  value={form.material_code}
                  onChange={(e) => setForm({ ...form, material_code: e.target.value.toUpperCase() })}
                  placeholder="Kode (RM-AU24-009)"
                  className="input-field font-mono"
                />
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="input-field"
                >
                  <option value="RM">RM · Raw Material</option>
                  <option value="SC">SC · Component</option>
                  <option value="FG">FG · Finished Goods</option>
                </select>
              </div>

              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Nama Material"
                className="input-field"
              />

              <div className="grid grid-cols-2 gap-4">
                <input
                  required
                  value={form.similarity_group}
                  onChange={(e) => setForm({ ...form, similarity_group: e.target.value })}
                  placeholder="Similarity Group"
                  className="input-field"
                />
                <input
                  required
                  value={form.karat_spec}
                  onChange={(e) => setForm({ ...form, karat_spec: e.target.value })}
                  placeholder="Karat (24K / 18K / Perak 925)"
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <input
                  required
                  value={form.base_uom}
                  onChange={(e) => setForm({ ...form, base_uom: e.target.value })}
                  placeholder="Base UOM (Gram / Carat / ml)"
                  className="input-field"
                />
                <input
                  required
                  value={form.alt_uom}
                  onChange={(e) => setForm({ ...form, alt_uom: e.target.value })}
                  placeholder="Alt UOM (Pcs / Batang / Gram)"
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-500">
                    <span>Rasio Konversi</span>
                    <InfoTip text="1 Alt UOM setara berapa Base UOM (misal 1 Pcs = 0.5 Carat)." />
                  </div>
                  <input
                    required
                    type="number"
                    step="any"
                    min="0.0001"
                    value={form.conversion_rate}
                    onChange={(e) => handleRateChange(e.target.value)}
                    placeholder="Rasio"
                    className="input-field font-mono"
                  />
                </div>
                <div>
                  <div className="mb-1 text-[11px] font-medium text-slate-500">Min Stock</div>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={form.min_stock}
                    onChange={(e) => setForm({ ...form, min_stock: e.target.value })}
                    placeholder="Min Stock"
                    className="input-field font-mono"
                  />
                </div>
              </div>

              {/* Compact Dual UOM Tester */}
              <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/80">
                <div className="relative flex-1">
                  <input
                    type="number"
                    step="any"
                    value={calcBase}
                    onChange={(e) => handleCalcBaseChange(e.target.value)}
                    className="input-field h-8 pr-14 font-mono text-xs"
                  />
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">
                    {form.base_uom || 'Base'}
                  </span>
                </div>
                <ArrowLeftRight className="h-4 w-4 shrink-0 text-blue-600" />
                <div className="relative flex-1">
                  <input
                    type="number"
                    step="any"
                    value={calcAlt}
                    onChange={(e) => handleCalcAltChange(e.target.value)}
                    className="input-field h-8 pr-14 font-mono text-xs"
                  />
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">
                    {form.alt_uom || 'Alt'}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
                  Batal
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
