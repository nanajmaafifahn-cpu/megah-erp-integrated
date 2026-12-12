import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  LayoutDashboard,
  Boxes,
  ScanBarcode,
  MapPin,
  ClipboardList,
  Terminal,
  Gem,
  RefreshCw,
  LogOut,
  TrendingUp,
} from 'lucide-react';
import DashboardMMBE from './pages/DashboardMMBE';
import MasterMaterialMM01 from './pages/MasterMaterialMM01';
import WarehouseMIGO from './pages/WarehouseMIGO';
import LotTrackingLT01 from './pages/LotTrackingLT01';
import StockMovementsMB51 from './pages/StockMovementsMB51';
import AnalyticsMC9 from './pages/AnalyticsMC9';
import LoginPage from './pages/LoginPage';
import Toast from './components/Toast';
import { api } from './services/api';

const SESSION_STORAGE_KEY = 'erp_megah_abadi_session';

const ROLE_ALLOWED_TCODES = {
  ADMIN: ['MMBE', 'MM01', 'MIGO', 'LT01', 'MB51', 'MC.9'],
  WAREHOUSE: ['MMBE', 'MIGO', 'LT01', 'MB51', 'MC.9'],
  PRODUCTION: ['MMBE', 'LT01', 'MB51', 'MC.9'],
};

const ROLE_PILL_STYLES = {
  ADMIN: 'bg-amber-50 text-amber-800 border-amber-200',
  WAREHOUSE: 'bg-blue-50 text-blue-700 border-blue-200',
  PRODUCTION: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const NAV_ITEMS = [
  { tcode: 'MMBE', title: 'Dashboard', icon: LayoutDashboard },
  { tcode: 'MM01', title: 'Material', icon: Boxes },
  { tcode: 'MIGO', title: 'Transaksi', icon: ScanBarcode },
  { tcode: 'LT01', title: 'Lot Tracking', icon: MapPin },
  { tcode: 'MB51', title: 'Mutasi', icon: ClipboardList },
  { tcode: 'MC.9', title: 'Forecast', icon: TrendingUp },
];

function loadSavedSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.token && parsed?.user?.username && parsed?.user?.role) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const [session, setSession] = useState(() => loadSavedSession());
  const [activeTcode, setActiveTcode] = useState('MMBE');
  const [tcodeInput, setTcodeInput] = useState('');
  const [tcodeFocused, setTcodeFocused] = useState(false);
  const [toast, setToast] = useState(null);
  const [serverOnline, setServerOnline] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const toastTimer = useRef(null);
  const tcodeRef = useRef(null);

  const notify = useCallback((type, message) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    const targetPath = session ? '/' : '/login';
    if (window.location.pathname !== targetPath) {
      window.history.replaceState(null, '', targetPath);
    }
  }, [session]);

  const allowedTcodes = useMemo(() => {
    if (!session?.user?.role) return [];
    return ROLE_ALLOWED_TCODES[session.user.role] || ['MMBE'];
  }, [session]);

  const visibleNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => allowedTcodes.includes(item.tcode)),
    [allowedTcodes]
  );

  useEffect(() => {
    if (session && !allowedTcodes.includes(activeTcode)) {
      setActiveTcode(allowedTcodes[0] || 'MMBE');
    }
  }, [session, allowedTcodes, activeTcode]);

  useEffect(() => {
    if (!session) return;
    api
      .health()
      .then(() => setServerOnline(true))
      .catch(() => setServerOnline(false));
  }, [session, refreshKey]);

  useEffect(() => {
    if (!session) return;
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        tcodeRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [session]);

  const handleLoginSuccess = (authData) => {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(authData));
    setSession(authData);
    setActiveTcode('MMBE');
    setTcodeInput('');
    window.history.pushState(null, '', '/');
    notify('success', `Masuk sebagai ${authData.user.full_name}`);
  };

  const handleLogout = () => {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setSession(null);
    setActiveTcode('MMBE');
    setTcodeInput('');
    setToast(null);
    window.history.pushState(null, '', '/login');
  };

  if (!session) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  const handleTcodeSubmit = (e) => {
    e.preventDefault();
    const code = tcodeInput.trim().toUpperCase();
    if (!code) return;

    const allMatch = NAV_ITEMS.find((item) => item.tcode === code);
    if (!allMatch) {
      notify('error', `T-Code "${code}" tidak dikenal`);
      return;
    }

    if (!allowedTcodes.includes(code)) {
      notify('error', `Akses ditolak untuk ${code}`);
      return;
    }

    setActiveTcode(allMatch.tcode);
    setTcodeInput('');
    setTcodeFocused(false);
    tcodeRef.current?.blur();
  };

  const activeMeta = visibleNavItems.find((i) => i.tcode === activeTcode) || visibleNavItems[0];

  const renderPage = () => {
    if (!allowedTcodes.includes(activeTcode)) {
      return <DashboardMMBE onNotify={notify} refreshKey={refreshKey} />;
    }
    switch (activeTcode) {
      case 'MMBE':
        return <DashboardMMBE onNotify={notify} refreshKey={refreshKey} />;
      case 'MM01':
        return <MasterMaterialMM01 onNotify={notify} refreshKey={refreshKey} />;
      case 'MIGO':
        return <WarehouseMIGO onNotify={notify} refreshKey={refreshKey} />;
      case 'LT01':
        return <LotTrackingLT01 onNotify={notify} refreshKey={refreshKey} />;
      case 'MB51':
        return <StockMovementsMB51 onNotify={notify} refreshKey={refreshKey} />;
      case 'MC.9':
        return <AnalyticsMC9 onNotify={notify} refreshKey={refreshKey} />;
      default:
        return <DashboardMMBE onNotify={notify} refreshKey={refreshKey} />;
    }
  };

  const rolePillCls =
    ROLE_PILL_STYLES[session.user.role] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Compact Left Sidebar */}
      <aside className="no-print sticky top-0 flex h-screen w-52 shrink-0 flex-col border-r border-slate-200 bg-[#0F294A] text-white">
        <div className="flex h-14 items-center gap-2.5 border-b border-white/10 px-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 text-white">
            <Gem className="h-4 w-4" />
          </div>
          <span className="truncate text-sm font-bold tracking-tight">Megah Abadi</span>
        </div>

        <nav className="flex-1 space-y-1 px-2.5 py-4">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTcode === item.tcode;
            return (
              <button
                key={item.tcode}
                type="button"
                onClick={() => setActiveTcode(item.tcode)}
                title={`${item.tcode} · ${item.title}`}
                className={`group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left transition-all duration-150 ${
                  active
                    ? 'bg-white/14 text-white ring-1 ring-white/15'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-amber-400' : 'text-slate-400 group-hover:text-slate-200'
                    }`}
                  />
                  <span className="truncate text-xs font-medium">{item.title}</span>
                </div>
                <span
                  className={`font-mono text-[10px] font-semibold ${
                    active ? 'text-amber-300' : 'text-slate-400'
                  }`}
                >
                  {item.tcode}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center justify-between border-t border-white/10 px-4 py-3 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${serverOnline ? 'bg-emerald-400' : 'bg-rose-400'}`} />
            {serverOnline ? 'Online' : 'Offline'}
          </span>
          <span className="font-mono text-[10px]">WM</span>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Compact Top Header */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-6 backdrop-blur">
          <div className="flex items-center gap-2.5">
            <span className="rounded-md bg-[#0F294A] px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
              {activeMeta.tcode}
            </span>
            <h1 className="text-sm font-bold text-slate-900">{activeMeta.title}</h1>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Slim T-Code Quick Jump */}
            <div className="relative">
              <form onSubmit={handleTcodeSubmit} className="relative flex items-center">
                <Terminal className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  ref={tcodeRef}
                  type="text"
                  value={tcodeInput}
                  onFocus={() => setTcodeFocused(true)}
                  onBlur={() => setTimeout(() => setTcodeFocused(false), 160)}
                  onChange={(e) => setTcodeInput(e.target.value.toUpperCase())}
                  placeholder="T-Code..."
                  aria-label="T-Code Quick Jump"
                  className="h-8 w-40 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 font-mono text-xs font-medium text-slate-900 placeholder:font-sans placeholder:text-slate-400 transition focus:w-48 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </form>

              {tcodeFocused && (
                <div className="absolute right-0 top-10 z-40 w-48 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                  {visibleNavItems
                    .filter(
                      (item) =>
                        !tcodeInput ||
                        item.tcode.includes(tcodeInput.toUpperCase()) ||
                        item.title.toLowerCase().includes(tcodeInput.toLowerCase())
                    )
                    .map((item) => (
                      <button
                        key={item.tcode}
                        type="button"
                        onMouseDown={() => {
                          setActiveTcode(item.tcode);
                          setTcodeInput('');
                          setTcodeFocused(false);
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-slate-50"
                      >
                        <span className="font-medium text-slate-800">{item.title}</span>
                        <span className="font-mono text-[10px] font-semibold text-[#0F294A]">
                          {item.tcode}
                        </span>
                      </button>
                    ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setRefreshKey((k) => k + 1)}
              className="btn-secondary h-8 w-8 p-0"
              title="Refresh"
              aria-label="Refresh"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>

            <div className="h-5 w-px bg-slate-200" />

            {/* User Name + Small Role Badge */}
            <div className="flex items-center gap-2">
              <span className="hidden text-xs font-medium text-slate-700 sm:inline">
                {session.user.full_name}
              </span>
              <span
                className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${rolePillCls}`}
              >
                {session.user.role}
              </span>
            </div>

            {/* Logout Button */}
            <button
              type="button"
              onClick={handleLogout}
              className="btn-secondary h-8 px-2.5 text-xs text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              title="Logout"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 p-6">{renderPage()}</main>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
