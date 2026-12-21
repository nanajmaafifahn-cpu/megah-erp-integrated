import MaterialsHeader from '../components/MaterialsHeader';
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
      onNotify?.('error', err.message || 'Could not load materials');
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
        onNotify?.('success', `Updated ${payload.name}`);
      } else {
        await api.createMaterial(payload);
        onNotify?.('success', `Added ${payload.name}`);
      }
      setModalOpen(false);
      fetchMaterials();
    } catch (err) {
      onNotify?.('error', err.message || 'Could not save material');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mm-page space-y-5">
      <MaterialsHeader title="Material master"
        description="Manage material codes, units and minimum stock levels."
        count={materials.length} loading={loading}
        onReset={(category || simGroup || search) ? () => { setCategory(''); setSimGroup(''); setSearch(''); } : undefined}>
        <button type="button" onClick={openCreate} className="btn-primary h-9 px-4 text-xs">
          <Plus className="h-4 w-4" />
          <span>Add material</span>
        </button>
      </MaterialsHeader>
      {/* Compact Toolbar */}
      <div className="card-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mm-search relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
            <input
              type="text"
              aria-label="Search material master" value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code or name"
              className="input-field h-9 w-56 pl-9 text-xs"
            />
          </div>

          <div className="inline-flex rounded-xl border border-[#DCE1E8] bg-[#EEF0F4]/75 p-0.5 text-xs">
            {['', 'RM', 'SC', 'FG'].map((cat) => (
              <button
                key={cat || 'ALL'}
                type="button"
                aria-pressed={category === cat} onClick={() => setCategory(cat)}
                className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                  category === cat
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {cat || 'All'}
              </button>
            ))}
          </div>

          <select
            aria-label="Material group" value={simGroup}
            onChange={(e) => setSimGroup(e.target.value)}
            className="input-field h-9 w-48 py-0 text-xs"
          >
            <option value="">All groups</option>
            {groups.map((g) => (
              <option key={g.similarity_group} value={g.similarity_group}>
                {g.similarity_group} ({g.item_count})
              </option>
            ))}
          </select>
        </div>

        
      </div>

      {/* Table */}
      <div className="card-panel overflow-hidden">
        <div className="mm-table" tabIndex={0} role="region" aria-label="Material master table">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#DCE1E8] bg-[#EEF0F4] text-xs font-bold uppercase tracking-wide text-[#475569]">
              <tr>
                <th className="px-5 py-3.5">Code</th>
                <th className="px-4 py-3.5">Material name</th>
                <th className="px-3 py-3.5">Category</th>
                <th className="px-3 py-3.5">Group</th>
                <th className="px-3 py-3.5">Purity</th>
                <th className="px-4 py-3.5">Converted quantity</th>
                <th className="px-4 py-3.5 text-right">Current stock</th>
                <th className="px-5 py-3.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE1E8]/60">
              {materials.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-sm text-[#475569]">
                    {loading ? 'Loading…' : 'No matching materials'}
                  </td>
                </tr>
              ) : (
                materials.map((m) => (
                  <tr key={m.id} className="transition-colors hover:bg-[#EEF0F4]/75">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#1E3A5F]">
                      {m.material_code}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-[#0F172A]">{m.name}</td>
                    <td className="px-3 py-3.5">
                      <CategoryBadge category={m.category} />
                    </td>
                    <td className="px-3 py-3.5 text-xs text-[#475569]">{m.similarity_group}</td>
                    <td className="px-3 py-3.5">
                      <KaratBadge karat={m.karat_spec} />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#475569] whitespace-nowrap">
                      1 {m.alt_uom} = {formatNum(m.conversion_rate, 4)} {m.base_uom}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-[#0F172A]">
                        {formatFixed(m.stock_base)} {m.base_uom}
                      </span>
                      <span className="mx-1.5 text-[#475569]">|</span>
                      <span className="text-[#475569]">
                        {formatNum(m.stock_alt)} {m.alt_uom}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        className="btn-secondary h-8 px-3 text-xs"
                      >
                        <Pencil className="h-3.5 w-3.5 text-[#475569]" />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Create / Edit */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E293B]/35 p-4 backdrop-blur-[1px]"
          onClick={() => setModalOpen(false)}
        >
          <div
            role="dialog" aria-label="Material details" className="mm-dialog flex flex-col overflow-hidden w-full max-w-lg rounded-2xl border border-[#DCE1E8] bg-[#FDFCFA] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#DCE1E8] px-6 py-4">
              <h3 className="text-sm font-bold text-[#0F172A]">
                {editingId ? 'Edit material' : 'New material'}
              </h3>
              <button
                aria-label="Close dialog" type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[#475569] hover:bg-[#EEF0F4]/75 hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="material-material_code" className="mb-1 block text-xs font-medium text-[#475569]">Material code</label>
                  <input
                    required
                    id="material-material_code" value={form.material_code}
                    onChange={(e) => setForm({ ...form, material_code: e.target.value.toUpperCase() })}
                    placeholder="RM-AU24-009"
                    className="input-field font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="material-category" className="mb-1 block text-xs font-medium text-[#475569]">Category</label>
                  <select
                    id="material-category" value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="input-field"
                  >
                    <option value="RM">RM · Raw material</option>
                    <option value="SC">SC · Component</option>
                    <option value="FG">FG · Finished goods</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="material-name" className="mb-1 block text-xs font-medium text-[#475569]">Material name</label>
                <input
                  required
                  id="material-name" value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Example: 24K gold bar"
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="material-similarity_group" className="mb-1 block text-xs font-medium text-[#475569]">Material group</label>
                  <input
                    required
                    id="material-similarity_group" value={form.similarity_group}
                    onChange={(e) => setForm({ ...form, similarity_group: e.target.value })}
                    placeholder="Precious metals / Gemstones"
                    className="input-field"
                  />
                </div>
                <div>
                  <label htmlFor="material-karat_spec" className="mb-1 block text-xs font-medium text-[#475569]">Purity</label>
                  <input
                    required
                    id="material-karat_spec" value={form.karat_spec}
                    onChange={(e) => setForm({ ...form, karat_spec: e.target.value })}
                    placeholder="24K / 18K / 925 silver"
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="material-base_uom" className="mb-1 block text-xs font-medium text-[#475569]">Base unit</label>
                  <input
                    required
                    id="material-base_uom" value={form.base_uom}
                    onChange={(e) => setForm({ ...form, base_uom: e.target.value })}
                    placeholder="Gram / Carat / ml"
                    className="input-field"
                  />
                </div>
                <div>
                  <label htmlFor="material-alt_uom" className="mb-1 block text-xs font-medium text-[#475569]">Alternative unit</label>
                  <input
                    required
                    id="material-alt_uom" value={form.alt_uom}
                    onChange={(e) => setForm({ ...form, alt_uom: e.target.value })}
                    placeholder="Pieces / Bars / Grams"
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center gap-1 text-xs font-medium text-[#475569]">
                    <span>Conversion ratio</span>
                    <InfoTip text="Base units per alternative unit, for example 1 piece = 0.5 carat." />
                  </div>
                  <input
                    required
                    type="number"
                    step="any"
                    min="0.0001"
                    aria-label="Conversion ratio" value={form.conversion_rate}
                    onChange={(e) => handleRateChange(e.target.value)}
                    placeholder="Ratio"
                    className="input-field font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="material-min_stock" className="mb-1 block text-xs font-medium text-[#475569]">Minimum stock</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    id="material-min_stock" value={form.min_stock}
                    onChange={(e) => setForm({ ...form, min_stock: e.target.value })}
                    placeholder="10"
                    className="input-field font-mono"
                  />
                </div>
              </div>

              {/* Simulasi Converted quantity */}
              <div className="space-y-1.5 rounded-xl bg-[#EEF0F4]/75 p-3.5 ring-1 ring-[#DCE1E8]">
                <span className="text-[11px] font-semibold text-[#475569]">
                  Preview unit conversion
                </span>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="number"
                      step="any"
                      aria-label="Base quantity preview" value={calcBase}
                      onChange={(e) => handleCalcBaseChange(e.target.value)}
                      className="input-field h-9 pr-14 font-mono text-xs"
                    />
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#475569]">
                      {form.base_uom || 'Utama'}
                    </span>
                  </div>
                  <ArrowLeftRight className="h-4 w-4 shrink-0 text-[#1E3A5F]" />
                  <div className="relative flex-1">
                    <input
                      type="number"
                      step="any"
                      aria-label="Alternative quantity preview" value={calcAlt}
                      onChange={(e) => handleCalcAltChange(e.target.value)}
                      className="input-field h-9 pr-14 font-mono text-xs"
                    />
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#475569]">
                      {form.alt_uom || 'Alt'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

