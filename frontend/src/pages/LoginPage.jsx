import React, { useState } from 'react';
import { Gem, Eye, EyeOff, LogIn, AlertCircle, Lock, User } from 'lucide-react';
import { api } from '../services/api';

const DEMO_ACCOUNTS = [
  { label: 'Admin', username: 'admin', password: '123' },
  { label: 'Warehouse', username: 'gudang', password: '123' },
  { label: 'Production', username: 'produksi', password: '123' },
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
      setError(err.message || 'Incorrect username or password');
    } finally {
      setLoading(false);
    }
  };

  const [capsLock, setCapsLock] = useState(false);

  return (
    <main className="grid min-h-screen bg-white text-navy-900 lg:grid-cols-2">
      <section className="brand-panel flex flex-col justify-between bg-navy-950 p-6 text-white lg:p-14">
        <div className="flex items-center gap-3 text-lg font-bold">
          <Gem className="text-gold-champagne" /> PT Megah Abadi
        </div>
        <div className="hidden lg:block">
          <p className="mb-4 text-xs font-bold uppercase tracking-[.25em] text-gold-champagne">Integrated ERP</p>
          <p className="text-5xl font-semibold leading-tight tracking-tight">Jewelry operations</p>
          <p className="mt-4 text-base text-slate-200">Materials, sales and finance in one workspace.</p>
        </div>
      </section>
      <section className="flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-sm">
          <h1 className="text-3xl font-bold tracking-tight">Sign in</h1>
          <p className="mb-8 mt-2 text-sm text-slate-600">Use your Megah ERP account to continue.</p>

          {error && (
            <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-[#EF4444]/40 bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-semibold text-[#991B1B]">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#991B1B]" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block text-sm font-semibold" htmlFor="login-username">Username</label>
            <div className="relative !mt-1.5">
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

            <label className="block text-sm font-semibold" htmlFor="login-password">Password</label>
            <div className="relative !mt-1.5">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                onKeyUp={(e) => setCapsLock(e.getModifierState('CapsLock'))}
                onBlur={() => setCapsLock(false)}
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
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {capsLock && <p role="status" className="text-sm text-amber-800">Caps Lock is on</p>}
            <button type="submit" disabled={loading} className="btn-primary h-11 w-full">
              <LogIn className="h-4 w-4" />
              <span>{loading ? 'Signing in…' : 'Sign in'}</span>
            </button>
          </form>

          {/* Quick-Fill Demo Accounts */}
          <div className="mt-6 border-t border-[#DCE1E8] pt-4">
            <div className="mb-2.5 text-center text-xs font-semibold text-[#475569]">
              Fill in a demo account
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {DEMO_ACCOUNTS.map((acc) => {
                const selected = username === acc.username;
                return (
                  <button
                    key={acc.username}
                    aria-pressed={selected}
                    type="button"
                    onClick={() => handleQuickFill(acc)}
                    className={`rounded-lg border px-2 py-3 text-xs font-semibold transition-all duration-150 active:scale-[0.96] ${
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
      </section>
    </main>
  );
}
