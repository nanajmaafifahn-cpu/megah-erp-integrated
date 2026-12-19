import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { api, formatRp } from '../../services/api';

export default function CustomersPage({ onNotify, refreshKey }) {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    tipe: 'Retail',
    phone: '',
    limit: '0',
    termin: '0',
    branch: 'TP',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getSalesCustomers({ search });
      setCustomers(res.customers || []);
    } catch (err) {
      onNotify?.('error', err.message || 'Gagal memuat pelanggan');
    } finally {
      setLoading(false);
    }
  }, [search, onNotify]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.createSalesCustomer({
        ...form,
        limit: Number(form.limit || 0),
        termin: Number(form.termin || 0),
      });
      onNotify?.('success', res.message);
      setModalOpen(false);
      setForm({ name: '', tipe: 'Retail', phone: '', limit: '0', termin: '0', branch: 'TP' });
      load();
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="card-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama / kode pelanggan..."
            className="input-field h-9 w-64 pl-9 text-xs"
          />
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="btn-primary h-9 px-4 text-xs"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Pelanggan</span>
        </button>
      </div>

      <div className="card-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#DCE1E8] bg-[#EEF0F4] text-xs font-bold uppercase tracking-wide text-[#475569]">
              <tr>
                <th className="px-5 py-3.5">Kode</th>
                <th className="px-4 py-3.5">Nama Pelanggan</th>
                <th className="px-3 py-3.5">Tipe</th>
                <th className="px-3 py-3.5">Telepon</th>
                <th className="px-4 py-3.5 text-right">Limit Kredit</th>
                <th className="px-3 py-3.5 text-right">Termin</th>
                <th className="px-5 py-3.5 text-right">Piutang (AR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE1E8]/70">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm font-medium text-[#475569]">
                    {loading ? 'Memuat data...' : 'Tidak ada pelanggan'}
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id} className="hover:bg-[#EEF0F4]/55">
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#1E3A5F]">{c.id}</td>
                    <td className="px-4 py-3.5 font-semibold text-[#0F172A]">{c.name}</td>
                    <td className="px-3 py-3.5">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          c.tipe === 'Reseller'
                            ? 'border-[#F59E0B]/50 bg-[#FEF3C7] text-[#92400E]'
                            : 'border-[#CBD5E1] bg-[#E2E8F0] text-[#1E293B]'
                        }`}
                      >
                        {c.tipe}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 font-mono text-xs text-[#475569]">{c.phone}</td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-[#0F172A]">
                      {c.limit > 0 ? formatRp(c.limit) : 'Tunai'}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs text-[#475569]">
                      {c.termin > 0 ? `${c.termin} hari` : '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs font-bold tabular-nums">
                      <span className={c.ar_open > 0 ? 'text-[#991B1B]' : 'text-[#065F46]'}>
                        {formatRp(c.ar_open)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1221]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#DCE1E8] bg-[#FDFCFA] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#DCE1E8] px-6 py-4">
              <h3 className="text-sm font-bold text-[#0F172A]">Tambah Pelanggan Baru</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[#475569] hover:bg-[#EEF0F4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#475569]">Nama</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Contoh: Toko Emas Mutiara"
                  className="input-field"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#475569]">Tipe</label>
                  <select
                    value={form.tipe}
                    onChange={(e) => setForm({ ...form, tipe: e.target.value })}
                    className="input-field"
                  >
                    <option value="Retail">Retail</option>
                    <option value="Reseller">Reseller</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#475569]">Telepon</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="0812-..."
                    className="input-field"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#475569]">Limit Kredit (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    step="1000000"
                    value={form.limit}
                    onChange={(e) => setForm({ ...form, limit: e.target.value })}
                    className="input-field font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#475569]">Termin (Hari)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.termin}
                    onChange={(e) => setForm({ ...form, termin: e.target.value })}
                    className="input-field font-mono"
                  />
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
