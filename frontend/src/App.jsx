import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  LayoutDashboard,
  Boxes,
  ScanBarcode,
  ClipboardCheck,
  History,
  Search,
  Gem,
  RefreshCw,
  LogOut,
  TrendingUp,
  ShoppingBag,
} from 'lucide-react';
import DashboardMMBE from './pages/DashboardMMBE';
import MasterMaterialMM01 from './pages/MasterMaterialMM01';
import WarehouseMIGO from './pages/WarehouseMIGO';
import LotTrackingLT01 from './pages/LotTrackingLT01';
import StockMovementsMB51 from './pages/StockMovementsMB51';
import AnalyticsMC9 from './pages/AnalyticsMC9';
import SalesPortalOM from './pages/SalesPortalOM';
import LoginPage from './pages/LoginPage';
import Toast from './components/Toast';
import { api } from './services/api';

const SESSION_STORAGE_KEY = 'erp_megah_abadi_session';

const ROLE_ALLOWED_TCODES = {
  ADMIN: ['MMBE', 'MM01', 'MIGO', 'LT01', 'MB51', 'MC.9', 'OM'],
  WAREHOUSE: ['MMBE', 'MIGO', 'LT01', 'MB51', 'MC.9', 'OM'],
  PRODUCTION: ['MMBE', 'LT01', 'MB51', 'MC.9', 'OM'],
};

const ROLE_PILL_STYLES = {
  ADMIN: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/50',
  WAREHOUSE: 'bg-[#CCFBF1] text-[#115E59] border-[#14B8A6]/40',
  PRODUCTION: 'bg-[#D1FAE5] text-[#065F46] border-[#10B981]/40',
};

const ROLE_LABELS = {
  ADMIN: 'Admin',
  WAREHOUSE: 'Gudang',
  PRODUCTION: 'Produksi',
};

const NAV_ITEMS = [
  { tcode: 'MMBE', title: 'Beranda', icon: LayoutDashboard },
  { tcode: 'MM01', title: 'Data Barang', icon: Boxes },
  { tcode: 'MIGO', title: 'Masuk & Keluar', icon: ScanBarcode },
  { tcode: 'LT01', title: 'Cek Fisik Lot', icon: ClipboardCheck },
  { tcode: 'MB51', title: 'Riwayat Stok', icon: History },
  { tcode: 'MC.9', title: 'Perkiraan Stok', icon: TrendingUp },
];

const INTEGRATION_ITEMS = [
  { tcode: 'OM', title: 'Portal Sales', icon: ShoppingBag, path: '/sales-portal' },
];

const ALL_NAV_ITEMS = [...NAV_ITEMS, ...INTEGRATION_ITEMS];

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
  const [activeTcode, setActiveTcode] = useState(() =>
    window.location.pathname === '/sales-portal' ? 'OM' : 'MMBE'
  );
  const [navIntent, setNavIntent] = useState({ tab: null, nonce: 0 });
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
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    const targetPath = !session ? '/login' : activeTcode === 'OM' ? '/sales-portal' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.replaceState(null, '', targetPath);
    }
  }, [session, activeTcode]);

  const allowedTcodes = useMemo(() => {
    if (!session?.user?.role) return [];
    return ROLE_ALLOWED_TCODES[session.user.role] || ['MMBE'];
  }, [session]);

  const visibleNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => allowedTcodes.includes(item.tcode)),
    [allowedTcodes]
  );

  const visibleIntegrationItems = useMemo(
    () => INTEGRATION_ITEMS.filter((item) => allowedTcodes.includes(item.tcode)),
    [allowedTcodes]
  );

  const visibleAllItems = useMemo(
    () => [...visibleNavItems, ...visibleIntegrationItems],
    [visibleNavItems, visibleIntegrationItems]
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

  const handleQuickNavigate = useCallback(
    (tcode, tab = null) => {
      if (!allowedTcodes.includes(tcode)) {
        notify('error', 'Menu ini tidak tersedia untuk peran Anda');
        return;
      }
      setActiveTcode(tcode);
      if (tab) {
        setNavIntent((prev) => ({ tab, nonce: prev.nonce + 1 }));
      }
    },
    [allowedTcodes, notify]
  );

  const handleLoginSuccess = (authData) => {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(authData));
    setSession(authData);
    setActiveTcode('MMBE');
    setTcodeInput('');
    window.history.pushState(null, '', '/');
    notify('success', `Selamat datang, ${authData.user.full_name}`);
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
    const raw = tcodeInput.trim();
    if (!raw) return;

    const upper = raw.toUpperCase();
    const lower = raw.toLowerCase();

    const exactCode = ALL_NAV_ITEMS.find((item) => item.tcode === upper);
    const titleMatch = ALL_NAV_ITEMS.find(
      (item) => item.title.toLowerCase().includes(lower) || item.tcode.includes(upper)
    );
    const match = exactCode || titleMatch;

    if (!match) {
      notify('error', `Menu atau T-Code "${raw}" tidak ditemukan`);
      return;
    }

    if (!allowedTcodes.includes(match.tcode)) {
      notify('error', `Akun Anda tidak memiliki akses ke ${match.title}`);
      return;
    }

    setActiveTcode(match.tcode);
    setTcodeInput('');
    setTcodeFocused(false);
    tcodeRef.current?.blur();
  };

  const activeMeta = visibleAllItems.find((i) => i.tcode === activeTcode) || visibleAllItems[0];

  const renderPage = () => {
    const dashboardProps = {
      onNotify: notify,
      refreshKey,
      allowedTcodes,
      onQuickNavigate: handleQuickNavigate,
      userName: session.user.full_name,
    };

    if (!allowedTcodes.includes(activeTcode)) {
      return <DashboardMMBE {...dashboardProps} />;
    }
    switch (activeTcode) {
      case 'MMBE':
        return <DashboardMMBE {...dashboardProps} />;
      case 'MM01':
        return <MasterMaterialMM01 onNotify={notify} refreshKey={refreshKey} />;
      case 'MIGO':
        return (
          <WarehouseMIGO
            onNotify={notify}
            refreshKey={refreshKey}
            initialTab={navIntent.tab}
            navNonce={navIntent.nonce}
          />
        );
      case 'LT01':
        return (
          <LotTrackingLT01
            onNotify={notify}
            refreshKey={refreshKey}
            initialTab={navIntent.tab}
            navNonce={navIntent.nonce}
          />
        );
      case 'MB51':
        return <StockMovementsMB51 onNotify={notify} refreshKey={refreshKey} />;
      case 'MC.9':
        return <AnalyticsMC9 onNotify={notify} refreshKey={refreshKey} />;
      case 'OM':
        return <SalesPortalOM onNotify={notify} />;
      default:
        return <DashboardMMBE {...dashboardProps} />;
    }
  };

  const rolePillCls =
    ROLE_PILL_STYLES[session.user.role] || 'bg-[#E2E8F0] text-[#1E293B] border-[#CBD5E1]';
  const roleLabel = ROLE_LABELS[session.user.role] || session.user.role;

  return (
    <div className="relative flex min-h-screen bg-gradient-to-br from-[#F2EFE9] via-[#ECEEE9] to-[#E6ECEA] text-[#0F172A]">
      {/* Muted Deep Teal-Slate Left Sidebar (High-Contrast White / Slate-200 Text) */}
      <aside className="no-print sticky top-0 relative flex h-screen w-60 shrink-0 flex-col overflow-hidden border-r border-[#0E1E20] bg-gradient-to-b from-[#14292C] to-[#1C3438] text-[#E2E8F0]">
        {/* Very Subtle Gold Jewelry Image Crop at Bottom of Sidebar */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 overflow-hidden">
          <div
            className="h-full w-full bg-cover bg-right-bottom opacity-[0.13]"
            style={{ backgroundImage: "url('/images/jewelry-bg.jpg')" }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#14292C]/45 via-[#182F33]/80 to-[#1A3135]" />
        </div>

        {/* Brand Header */}
        <div className="relative z-10 flex h-16 items-center gap-2.5 border-b border-white/15 px-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-300/40 bg-amber-400/20 text-amber-200">
            <Gem className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold tracking-tight text-white">
              Megah Abadi
            </div>
            <div className="text-[11px] font-medium text-[#E2E8F0]">ERP Gudang</div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="relative z-10 flex flex-1 flex-col px-3 py-4">
          <div className="space-y-1">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeTcode === item.tcode;
              return (
                <button
                  key={item.tcode}
                  type="button"
                  onClick={() => setActiveTcode(item.tcode)}
                  title={`${item.title} (${item.tcode})`}
                  className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? 'border-l-2 border-amber-400 bg-teal-400/20 text-white'
                      : 'border-l-2 border-transparent text-[#E2E8F0] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-amber-300' : 'text-[#E2E8F0] group-hover:text-white'
                      }`}
                    />
                    <span className="truncate text-sm font-semibold">{item.title}</span>
                  </div>
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      active
                        ? 'bg-amber-400/25 text-amber-100'
                        : 'bg-white/15 text-[#F8FAFC]'
                    }`}
                  >
                    {item.tcode}
                  </span>
                </button>
              );
            })}
          </div>

          {visibleIntegrationItems.length > 0 && (
            <div className="mt-auto pt-4">
              <div className="mb-2 flex items-center gap-2 px-2">
                <div className="h-px flex-1 bg-white/20" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#E2E8F0]">
                  Integrasi
                </span>
                <div className="h-px flex-1 bg-white/20" />
              </div>

              <div className="space-y-1">
                {visibleIntegrationItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTcode === item.tcode;
                  return (
                    <button
                      key={item.tcode}
                      type="button"
                      onClick={() => setActiveTcode(item.tcode)}
                      title={`${item.title} (${item.tcode})`}
                      className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-all duration-150 active:scale-[0.98] ${
                        active
                          ? 'border-l-2 border-amber-400 bg-teal-400/20 text-white'
                          : 'border-l-2 border-transparent text-[#E2E8F0] hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? 'text-amber-300' : 'text-[#E2E8F0] group-hover:text-white'
                          }`}
                        />
                        <span className="truncate text-sm font-semibold">{item.title}</span>
                      </div>
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                          active
                            ? 'bg-amber-400/25 text-amber-100'
                            : 'bg-white/15 text-[#F8FAFC]'
                        }`}
                      >
                        {item.tcode}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </nav>

        <div className="relative z-10 flex items-center justify-between border-t border-white/15 px-4 py-3 text-xs font-medium text-[#E2E8F0]">
          <span className="inline-flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${serverOnline ? 'bg-emerald-400' : 'bg-rose-400'}`}
            />
            {serverOnline ? 'Sistem Aktif' : 'Terputus'}
          </span>
          <span className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#F8FAFC]">
            MM
          </span>
        </div>
      </aside>

      {/* Main Column on Warm Champagne-to-Sage Canvas */}
      <div className="relative flex min-w-0 flex-1 flex-col">
        {/* Ultra-Subtle Geometric Diamond Facet Texture Overlay */}
        <div className="diamond-facet-bg pointer-events-none absolute inset-0 opacity-[0.055]" />

        {/* Warm Ivory Top Header */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#DFDBD2] bg-[#FDFCFA]/95 px-6 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <h1 className="text-base font-bold text-[#0F172A]">{activeMeta.title}</h1>
            <span className="rounded-md border border-[#CBD5E1] bg-[#E2E8F0] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1E293B]">
              {activeMeta.tcode}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Plain-Language Menu / T-Code Search */}
            <div className="relative">
              <form onSubmit={handleTcodeSubmit} className="relative flex items-center">
                <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#475569]" />
                <input
                  ref={tcodeRef}
                  type="text"
                  value={tcodeInput}
                  onFocus={() => setTcodeFocused(true)}
                  onBlur={() => setTimeout(() => setTcodeFocused(false), 160)}
                  onChange={(e) => setTcodeInput(e.target.value)}
                  placeholder="Cari menu atau ketik T-Code (mis. MIGO)..."
                  aria-label="Cari menu atau ketik T-Code"
                  className="h-9 w-72 rounded-xl border border-[#CBD5E1] bg-white pl-9 pr-3 text-xs font-medium text-[#0F172A] placeholder:text-slate-500 transition focus:w-80 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                />
              </form>

              {tcodeFocused && (
                <div className="absolute right-0 top-11 z-40 w-72 rounded-xl border border-[#CBD5E1] bg-white p-1.5 shadow-lg">
                  {visibleAllItems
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
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition hover:bg-[#F0FDFA]"
                      >
                        <span className="font-semibold text-[#0F172A]">{item.title}</span>
                        <span className="rounded bg-[#E2E8F0] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#1E293B]">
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
              className="btn-secondary h-9 w-9 p-0"
              title="Muat Ulang Data"
              aria-label="Muat Ulang Data"
            >
              <RefreshCw className="h-4 w-4 text-[#1E293B]" />
            </button>

            <div className="h-5 w-px bg-[#CBD5E1]" />

            {/* User Name + High-Contrast Role Badge */}
            <div className="flex items-center gap-2">
              <span className="hidden text-xs font-bold text-[#0F172A] sm:inline">
                {session.user.full_name}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${rolePillCls}`}
              >
                {roleLabel}
              </span>
            </div>

            {/* Logout Button */}
            <button
              type="button"
              onClick={handleLogout}
              className="btn-secondary h-9 px-3 text-xs text-[#1E293B] hover:border-[#EF4444]/40 hover:bg-[#FEE2E2] hover:text-[#991B1B]"
              title="Keluar"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </header>

        <main className="relative z-10 mx-auto w-full max-w-[1400px] flex-1 p-6">{renderPage()}</main>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
