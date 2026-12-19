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
      onNotify?.('error', err.message || 'Gagal memuat daftar barang');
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
        onNotify?.('success', `Berhasil! Data ${payload.name} sudah diperbarui`);
      } else {
        await api.createMaterial(payload);
        onNotify?.('success', `Berhasil! ${payload.name} sudah ditambahkan`);
      }
      setModalOpen(false);
      fetchMaterials();
    } catch (err) {
      onNotify?.('error', err.message || 'Gagal menyimpan data barang');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact Toolbar */}
      <div className="card-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode atau nama barang..."
              className="input-field h-9 w-56 pl-9 text-xs"
            />
          </div>

          <div className="inline-flex rounded-xl border border-[#DFDBD2] bg-[#F4F1EA]/75 p-0.5 text-xs">
            {['', 'RM', 'SC', 'FG'].map((cat) => (
              <button
                key={cat || 'ALL'}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                  category === cat
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                {cat || 'Semua'}
              </button>
            ))}
          </div>

          <select
            value={simGroup}
            onChange={(e) => setSimGroup(e.target.value)}
            className="input-field h-9 w-48 py-0 text-xs"
          >
            <option value="">Semua Kelompok</option>
            {groups.map((g) => (
              <option key={g.similarity_group} value={g.similarity_group}>
                {g.similarity_group} ({g.item_count})
              </option>
            ))}
          </select>
        </div>

        <button type="button" onClick={openCreate} className="btn-primary h-9 px-4 text-xs">
          <Plus className="h-4 w-4" />
          <span>Tambah Barang</span>
        </button>
      </div>

      {/* Table */}
      <div className="card-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#DFDBD2] bg-[#F4F1EA]/75 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
              <tr>
                <th className="px-5 py-3.5">Kode</th>
                <th className="px-4 py-3.5">Nama Barang</th>
                <th className="px-3 py-3.5">Kategori</th>
                <th className="px-3 py-3.5">Kelompok</th>
                <th className="px-3 py-3.5">Kadar</th>
                <th className="px-4 py-3.5">Satuan Otomatis</th>
                <th className="px-4 py-3.5 text-right">Stok Saat Ini</th>
                <th className="px-5 py-3.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFDBD2]/60">
              {materials.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-sm text-[#64748B]">
                    {loading ? 'Memuat data...' : 'Tidak ada barang ditemukan'}
                  </td>
                </tr>
              ) : (
                materials.map((m) => (
                  <tr key={m.id} className="transition-colors hover:bg-[#F4F1EA]/75">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#0F766E]">
                      {m.material_code}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-[#1E293B]">{m.name}</td>
                    <td className="px-3 py-3.5">
                      <CategoryBadge category={m.category} />
                    </td>
                    <td className="px-3 py-3.5 text-xs text-[#64748B]">{m.similarity_group}</td>
                    <td className="px-3 py-3.5">
                      <KaratBadge karat={m.karat_spec} />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#64748B] whitespace-nowrap">
                      1 {m.alt_uom} = {formatNum(m.conversion_rate, 4)} {m.base_uom}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-[#1E293B]">
                        {formatFixed(m.stock_base)} {m.base_uom}
                      </span>
                      <span className="mx-1.5 text-[#CBD5E1]">|</span>
                      <span className="text-[#64748B]">
                        {formatNum(m.stock_alt)} {m.alt_uom}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        className="btn-secondary h-8 px-3 text-xs"
                      >
                        <Pencil className="h-3.5 w-3.5 text-[#64748B]" />
                        <span>Ubah</span>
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
            className="w-full max-w-lg rounded-2xl border border-[#DFDBD2] bg-[#FDFCFA] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#DFDBD2] px-6 py-4">
              <h3 className="text-sm font-bold text-[#1E293B]">
                {editingId ? 'Ubah Data Barang' : 'Tambah Barang Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#F4F1EA]/75 hover:text-[#1E293B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">Kode Barang</label>
                  <input
                    required
                    value={form.material_code}
                    onChange={(e) => setForm({ ...form, material_code: e.target.value.toUpperCase() })}
                    placeholder="RM-AU24-009"
                    className="input-field font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">Kategori</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="input-field"
                  >
                    <option value="RM">RM · Bahan Baku</option>
                    <option value="SC">SC · Komponen</option>
                    <option value="FG">FG · Barang Jadi</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Nama Barang</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Contoh: Emas Batangan 24K"
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">Kelompok Barang</label>
                  <input
                    required
                    value={form.similarity_group}
                    onChange={(e) => setForm({ ...form, similarity_group: e.target.value })}
                    placeholder="Logam Mulia / Batu Permata"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">Kadar</label>
                  <input
                    required
                    value={form.karat_spec}
                    onChange={(e) => setForm({ ...form, karat_spec: e.target.value })}
                    placeholder="24K / 18K / Perak 925"
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">Satuan Utama</label>
                  <input
                    required
                    value={form.base_uom}
                    onChange={(e) => setForm({ ...form, base_uom: e.target.value })}
                    placeholder="Gram / Carat / ml"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">Satuan Alternatif</label>
                  <input
                    required
                    value={form.alt_uom}
                    onChange={(e) => setForm({ ...form, alt_uom: e.target.value })}
                    placeholder="Pcs / Batang / Gram"
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="mb-1 flex items-center gap-1 text-xs font-medium text-[#64748B]">
                    <span>Rasio Satuan</span>
                    <InfoTip text="1 Satuan Alternatif setara berapa Satuan Utama (contoh: 1 Pcs = 0.5 Carat)." />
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
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">Stok Minimum</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={form.min_stock}
                    onChange={(e) => setForm({ ...form, min_stock: e.target.value })}
                    placeholder="10"
                    className="input-field font-mono"
                  />
                </div>
              </div>

              {/* Simulasi Satuan Otomatis */}
              <div className="space-y-1.5 rounded-xl bg-[#F4F1EA]/75 p-3.5 ring-1 ring-[#DFDBD2]">
                <span className="text-[11px] font-semibold text-[#64748B]">
                  Uji Hitung Satuan Otomatis
                </span>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="number"
                      step="any"
                      value={calcBase}
                      onChange={(e) => handleCalcBaseChange(e.target.value)}
                      className="input-field h-9 pr-14 font-mono text-xs"
                    />
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#64748B]">
                      {form.base_uom || 'Utama'}
                    </span>
                  </div>
                  <ArrowLeftRight className="h-4 w-4 shrink-0 text-[#0F766E]" />
                  <div className="relative flex-1">
                    <input
                      type="number"
                      step="any"
                      value={calcAlt}
                      onChange={(e) => handleCalcAltChange(e.target.value)}
                      className="input-field h-9 pr-14 font-mono text-xs"
                    />
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#64748B]">
                      {form.alt_uom || 'Alt'}
                    </span>
                  </div>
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
