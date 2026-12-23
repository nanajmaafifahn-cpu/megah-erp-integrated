import MegahLogo from '../components/MegahLogo';
import React, { useState } from 'react';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { api } from '../services/api';

const DEMO_ACCOUNTS = [
  { label: 'Warehouse', username: 'gudang', password: '123' },
  { label: 'Sales', username: 'sales', password: '123' },
  { label: 'Production', username: 'produksi', password: '123' },
  { label: 'Finance', username: 'finance', password: '123' },
  { label: 'Procurement', username: 'procurement', password: '123' },
  { label: 'Supervisor', username: 'supervisor', password: '123' },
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
        <MegahLogo />
        <div className="hidden lg:block">
          <p className="mb-4 text-xs font-bold uppercase tracking-[.25em] text-gold-champagne">Integrated ERP</p>
          <p className="text-5xl font-semibold leading-tight tracking-tight">Jewelry operations</p>
          <p className="mt-4 text-base text-slate-200">Materials, sales and finance in one workspace.</p>
        </div>
      </section>
      <section className="login-min flex items-center justify-center px-6 py-12">
        <div className="w-full">
          <h1>Sign in</h1>
          <p className="lm-sub">Use your Megah ERP account to continue.</p>

          {error && (
            <p role="alert" className="lm-error">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}

          <form onSubmit={handleSubmit}>
            <div className="lm-field">
              <label htmlFor="login-username">Username</label>
              <input
                id="login-username"
                type="text"
                autoFocus
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            <div className="lm-field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                onKeyUp={(e) => setCapsLock(e.getModifierState('CapsLock'))}
                onBlur={() => setCapsLock(false)}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="lm-reveal"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>

            {capsLock && <p role="status" className="lm-note">Caps Lock is on</p>}
            <button type="submit" disabled={loading} className="lm-submit">
              <span>{loading ? 'Signing in…' : 'Sign in'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <div className="lm-demo">
            <p>Demo accounts</p>
            <div>
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.username}
                  type="button"
                  aria-pressed={username === acc.username}
                  onClick={() => handleQuickFill(acc)}
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
