import React, { useEffect, useState } from 'react';
import { ShieldCheck, Server, UserRound } from 'lucide-react';
import { apiFetch, setToken } from '../api/client';

interface SystemInfo {
  system_id: string;
  client: string;
  branch_code: string;
  nama_cabang: string;
  kota: string;
  description: string;
}

// Internal procurement users (quick fill); Admin adds more users and sets their access in USR01
const QUICK_ACCOUNTS = [
  { u: 'akbarfrimasr', r: 'Admin', p: '010504' },
  { u: 'lano', r: 'Manajemen', p: 'Demo@123' },
  { u: 'bagas', r: 'Purchasing', p: 'Demo@123' },
  { u: 'arindo', r: 'Warehouse', p: 'Demo@123' },
];

// System logon of the Procurement module, shown inside the integrated workspace
export default function LoginPage({ onLogin }: { onLogin: (user: any) => void }) {
  const [systems, setSystems] = useState<SystemInfo[]>([]);
  const [selectedClient, setSelectedClient] = useState('100');
  const [username, setUsername] = useState('akbarfrimasr');
  const [password, setPassword] = useState('');
  const [lang, setLang] = useState<'id' | 'en'>('id');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiFetch<SystemInfo[]>('/api/systems')
      .then((rows) => {
        setSystems(rows);
        if (rows.length) setSelectedClient(rows[0].client);
      })
      .catch(() => {
        setSystems([{ system_id: 'MAB-PRD', client: '100', branch_code: 'HO', nama_cabang: 'Head Office Jakarta', kota: 'Jakarta', description: 'PT Megah Abadi HO' }]);
      });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const sys = systems.find((s) => s.client === selectedClient);
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password, client: selectedClient, branch: sys?.branch_code || 'HO', lang }),
      });
      setToken(data.access_token);
      onLogin(data.user);
    } catch (err: any) {
      setError(err.message || 'Login gagal');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl overflow-hidden rounded-2xl border border-[#DCE1E8] bg-white shadow-card md:grid-cols-5">
      <div className="order-2 flex flex-col justify-between bg-[#0B1221] p-6 text-white md:order-1 md:col-span-2">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-widest text-[#F3D27A]">Procurement</div>
          <div className="mt-1 text-sm text-slate-300">Sistem & cabang tersedia</div>
          <div className="mt-4 space-y-2">
            {systems.map((s) => (
              <button
                key={s.client}
                type="button"
                onClick={() => setSelectedClient(s.client)}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  selectedClient === s.client
                    ? 'border-[#E5C068]/60 bg-[#1E2942] text-white'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Server className={`h-3.5 w-3.5 ${selectedClient === s.client ? 'text-[#F3D27A]' : ''}`} /> {s.system_id} · Client {s.client}
                </div>
                <div className="mt-0.5 text-[11px] opacity-80">{s.nama_cabang}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 border-t border-white/10 pt-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <ShieldCheck className="h-3.5 w-3.5 text-[#F3D27A]" /> Pengguna procurement (klik untuk isi cepat)
          </div>
          <div className="grid grid-cols-2 gap-2">
            {QUICK_ACCOUNTS.map((acc) => (
              <button
                key={acc.u}
                type="button"
                onClick={() => { setUsername(acc.u); setPassword(acc.p); setSelectedClient('100'); }}
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                  username === acc.u ? 'border-[#E5C068]/60 bg-[#1E2942]' : 'border-white/10 bg-white/5 hover:bg-white/10'
                }`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#F3D27A]"><UserRound className="h-3.5 w-3.5" /></span>
                <span className="min-w-0">
                  <span className="block truncate font-mono text-[11px] font-bold">{acc.u}</span>
                  <span className="block text-[10px] text-slate-400">{acc.r}</span>
                </span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-slate-400">Admin dapat menambah pengguna dan mengatur akses masing-masing di menu <b className="text-slate-200">USR01</b>.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="order-1 flex flex-col justify-center p-6 sm:p-8 md:order-2 md:col-span-3">
        <div className="mb-6">
          <div className="text-[11px] font-bold uppercase tracking-widest text-[#B45309]">System logon</div>
          <h2 className="mt-1 text-xl font-bold text-[#0F172A]">Masuk ke modul Procurement</h2>
          <p className="mt-1 text-sm text-slate-500">Pengadaan emas, perak, batu permata & komponen</p>
        </div>

        {error && <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}

        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">Client / Cabang</span>
            <input className="input-field" value={selectedClient} onChange={(e) => setSelectedClient(e.target.value)} maxLength={3} required />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">User</span>
            <input className="input-field" value={username} onChange={(e) => setUsername(e.target.value)} autoCapitalize="none" autoCorrect="off" required />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">Password</span>
            <input className="input-field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">Bahasa / Language</span>
            <select className="input-field" value={lang} onChange={(e) => setLang(e.target.value as 'id' | 'en')}>
              <option value="id">ID — Bahasa Indonesia</option>
              <option value="en">EN — English</option>
            </select>
          </label>
        </div>

        <button type="submit" disabled={loading} className="btn-primary mt-6 w-full py-2.5">
          {loading ? 'Memverifikasi...' : 'Log On'}
        </button>
      </form>
    </div>
  );
}
