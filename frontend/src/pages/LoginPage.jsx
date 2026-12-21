import React, { useState } from 'react';
import { Gem, Eye, EyeOff, LogIn, AlertCircle, Lock, User } from 'lucide-react';
import { api } from '../services/api';

const DEMO_ACCOUNTS = [
  { label: 'Admin', username: 'admin', password: '123' },
  { label: 'Gudang', username: 'gudang', password: '123' },
  { label: 'Produksi', username: 'produksi', password: '123' },
  { label: 'Sales', username: 'sales', password: '123' },
  { label: 'Supervisor', username: 'supervisor', password: '123' },
  { label: 'Finance', username: 'finance', password: '123' },
];

export default function LoginPage({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleQuickFill = (acc) => {
    setUsername(acc.username);
    setPassword(acc.password);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.login(username, password);
      onLoginSuccess(data);
    } catch (err) {
      setError(err.message || 'Username atau password salah');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0B1221] px-4 py-8">
      {/* Subtle Full-Screen Gold Jewelry Background Image */}
      <div
        className="pointer-events-none absolute inset-0 scale-105 bg-cover bg-center"
        style={{
          backgroundImage: "url('/images/jewelry-bg.jpg'), url('/images/diamond-facet.svg')",
        }}
      />
      {/* Midnight Navy Dark Overlay (#0B1221/85) + Soft Blur */}
      <div className="pointer-events-none absolute inset-0 bg-[#0B1221]/85 backdrop-blur-[2px]" />
      <div className="diamond-facet-bg pointer-events-none absolute inset-0 opacity-[0.05]" />

      {/* Centered Frosted Light Card */}
      <div className="relative z-10 w-full max-w-sm">
        <div className="relative overflow-hidden rounded-2xl border border-[#DCE1E8] bg-[#FDFCFA]/95 p-8 shadow-2xl backdrop-blur-md">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0B1221] via-[#1E3A5F] to-[#E5C068]" />

          <div className="mb-7 flex flex-col items-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E5C068]/60 bg-[#0B1221] text-[#F3D27A] shadow-sm">
              <Gem className="h-6 w-6" />
            </div>
            <h1 className="mt-3.5 text-lg font-bold tracking-tight text-[#0F172A]">
              PT Megah Abadi
            </h1>
            <p className="mt-0.5 text-xs font-semibold text-[#475569]">
              Integrated ERP · MM &amp; Sales Order Management
            </p>
          </div>

          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#EF4444]/40 bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-semibold text-[#991B1B]">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#991B1B]" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
              <input
                id="login-username"
                type="text"
                autoFocus
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
                aria-label="Username"
                className="input-field h-11 bg-white pl-10"
              />
            </div>

            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                aria-label="Password"
                className="input-field h-11 bg-white pl-10 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#475569] transition hover:bg-[#E2E8F0] hover:text-[#0F172A]"
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <button type="submit" disabled={loading} className="btn-primary h-11 w-full">
              <LogIn className="h-4 w-4" />
              <span>{loading ? 'Memproses...' : 'Masuk'}</span>
            </button>
          </form>

          {/* Quick-Fill Demo Accounts */}
          <div className="mt-6 border-t border-[#DCE1E8] pt-4">
            <div className="mb-2.5 text-center text-xs font-semibold text-[#475569]">
              Isi Cepat Akun Demo (Pass: 123)
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const selected = username === acc.username;
                return (
                  <button
                    key={acc.username}
                    type="button"
                    onClick={() => handleQuickFill(acc)}
                    className={`rounded-full border px-3.5 py-1 text-xs font-semibold transition-all duration-150 active:scale-[0.96] ${
                      selected
                        ? 'border-[#0F172A] bg-[#0F172A] text-[#F3D27A]'
                        : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#0F172A] hover:bg-[#EEF0F4]'
                    }`}
                  >
                    {acc.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
