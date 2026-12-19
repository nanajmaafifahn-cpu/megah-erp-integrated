import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  LayoutDashboard,
  Boxes,
  ScanBarcode,
  ClipboardCheck,
  History,
  Search,
  Gem,
  Package,
  RefreshCw,
  LogOut,
  TrendingUp,
  ShoppingBag,
  ExternalLink,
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
const SALES_APP_URL = 'https://megah-erp.vercel.app/';

const ROLE_ALLOWED_TCODES = {
  ADMIN: ['MMBE', 'MM01', 'MIGO', 'LT01', 'MB51', 'MC.9'],
  WAREHOUSE: ['MMBE', 'MIGO', 'LT01', 'MB51', 'MC.9'],
  PRODUCTION: ['MMBE', 'LT01', 'MB51', 'MC.9'],
};

const ROLE_PILL_STYLES = {
  ADMIN: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/50',
  WAREHOUSE: 'bg-[#E8EEF6] text-[#1E3A5F] border-[#1E3A5F]/25',
  PRODUCTION: 'bg-[#D1FAE5] text-[#065F46] border-[#10B981]/40',
};

const ROLE_LABELS = {
  ADMIN: 'Admin',
  WAREHOUSE: 'Gudang',
  PRODUCTION: 'Produksi',
};

const NAV_ITEMS = [
  { tcode: 'MMBE', title: 'Dashboard', icon: LayoutDashboard },
  { tcode: 'MM01', title: 'Master Material', icon: Boxes },
  { tcode: 'MIGO', title: 'Transactions', icon: ScanBarcode },
  { tcode: 'LT01', title: 'Lot Tracking', icon: ClipboardCheck },
  { tcode: 'MB51', title: 'Stock Movements', icon: History },
  { tcode: 'MC.9', title: 'Stock Forecast', icon: TrendingUp },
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

    if (upper === 'OM' || lower.includes('sales')) {
      window.open(SALES_APP_URL, '_blank', 'noopener,noreferrer');
      setTcodeInput('');
      setTcodeFocused(false);
      return;
    }

    const exactCode = NAV_ITEMS.find((item) => item.tcode === upper);
    const titleMatch = NAV_ITEMS.find(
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

  const activeMeta = visibleNavItems.find((i) => i.tcode === activeTcode) || visibleNavItems[0];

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
      default:
        return <DashboardMMBE {...dashboardProps} />;
    }
  };

  const rolePillCls =
    ROLE_PILL_STYLES[session.user.role] || 'bg-[#E2E8F0] text-[#1E293B] border-[#CBD5E1]';
  const roleLabel = ROLE_LABELS[session.user.role] || session.user.role;

  return (
    <div className="relative flex min-h-screen bg-gradient-to-br from-[#F3F1EC] via-[#EEF0F4] to-[#E9EDF2] text-[#0F172A]">
      {/* Midnight Navy + Champagne Gold Tree Sidebar */}
      <aside className="no-print sticky top-0 relative flex h-screen w-64 shrink-0 flex-col overflow-hidden border-r border-slate-800/80 bg-[#0B1221] text-[#CBD5E1]">
        {/* Very Subtle Gold Jewelry Crop at Bottom Corner (opacity-10 fading to #0B1221) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 overflow-hidden">
          <div
            className="h-full w-full bg-cover bg-right-bottom opacity-10"
            style={{ backgroundImage: "url('/images/jewelry-bg.jpg')" }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1221]/40 via-[#0B1221]/80 to-[#0B1221]" />
        </div>

        {/* Top Brand Header */}
        <div className="relative z-10 flex h-16 items-center gap-3 border-b border-slate-800/80 px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E5C068]/40 bg-gradient-to-br from-[#23293A] to-[#131C31] text-[#F3D27A] shadow-xs">
            <Gem className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold tracking-tight text-white">
              PT Megah Abadi
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#CBD5E1]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  serverOnline ? 'bg-emerald-400' : 'bg-rose-400'
                }`}
              />
              <span>{serverOnline ? 'ERP Online' : 'Terputus'}</span>
            </div>
          </div>
        </div>

        {/* MODULES Tree Section */}
        <nav className="relative z-10 flex flex-1 flex-col overflow-y-auto px-3.5 py-5">
          <div className="mb-2.5 px-1.5 text-xs font-semibold uppercase tracking-wider text-[#CBD5E1]">
            MODULES
          </div>

          {/* Active Module Card: Materials Management (Champagne Gold Accent) */}
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-700/60 border-l-2 border-l-[#E5C068] bg-gradient-to-r from-[#23293A] to-[#131C31] px-3.5 py-2.5 shadow-xs">
            <Package className="h-4 w-4 shrink-0 text-[#F3D27A]" />
            <span className="truncate text-sm font-semibold text-[#F3D27A]">
              Materials Management
            </span>
          </div>

          {/* Hierarchical Tree Sub-Menu */}
          <div className="ml-4 mt-2 space-y-1 border-l border-slate-700/70 pl-3">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeTcode === item.tcode;
              return (
                <button
                  key={item.tcode}
                  type="button"
                  onClick={() => setActiveTcode(item.tcode)}
                  title={`${item.title} (${item.tcode})`}
                  className={`group flex w-full items-center justify-between rounded-lg px-3 py-2 text-left transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? 'border-l-2 border-white bg-[#1E2942] font-semibold text-white'
                      : 'border-l-2 border-transparent font-medium text-[#CBD5E1] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-white' : 'text-[#CBD5E1] group-hover:text-white'
                      }`}
                    />
                    <span className="truncate text-[13px]">{item.title}</span>
                  </div>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      active
                        ? 'bg-white/15 text-[#F8FAFC]'
                        : 'bg-white/10 text-[#CBD5E1] group-hover:text-white'
                    }`}
                  >
                    {item.tcode}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Integrated Module Item Below Tree: Sales Order Management (External Tab) */}
          <div className="mt-4">
            <a
              href={SALES_APP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex w-full items-center justify-between rounded-xl border border-transparent px-3.5 py-2.5 text-[#CBD5E1] transition-all duration-150 hover:border-slate-700/60 hover:bg-white/5 hover:text-[#F3D27A] active:scale-[0.98]"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <ShoppingBag className="h-4 w-4 shrink-0 text-[#CBD5E1] transition-colors group-hover:text-[#F3D27A]" />
                <span className="truncate text-sm font-medium">Sales Order Management</span>
              </div>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#CBD5E1] transition-colors group-hover:text-[#F3D27A]" />
            </a>
          </div>
        </nav>

        {/* Sidebar Footer: Active Account Info & Logout */}
        <div className="relative z-10 border-t border-slate-800/90 px-4 py-3.5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-white">{session.user.full_name}</div>
              <div className="truncate font-mono text-[11px] text-[#CBD5E1]">
                @{session.user.username}
              </div>
            </div>
            <span className="shrink-0 rounded-md border border-[#E5C068]/40 bg-[#23293A] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#F3D27A]">
              {roleLabel}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700/80 bg-white/5 px-3 py-2 text-xs font-semibold text-[#E2E8F0] transition-all duration-150 hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-white active:scale-[0.98]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Column on Warm Low-Glare Canvas */}
      <div className="relative flex min-w-0 flex-1 flex-col">
        {/* Ultra-Subtle Diamond Facet Texture (4% opacity) */}
        <div className="diamond-facet-bg pointer-events-none absolute inset-0 opacity-[0.04]" />

        {/* Warm Ivory Top Header */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#DCE1E8] bg-[#FDFCFA]/95 px-6 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <h1 className="text-base font-bold text-[#0F172A]">{activeMeta.title}</h1>
            <span className="rounded-md border border-[#CBD5E1] bg-[#E2E8F0] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1E293B]">
              {activeMeta.tcode}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Menu / T-Code Quick Search */}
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
                  className="h-9 w-72 rounded-xl border border-[#CBD5E1] bg-white pl-9 pr-3 text-xs font-medium text-[#0F172A] placeholder:text-[#64748B] transition focus:w-80 focus:border-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                />
              </form>

              {tcodeFocused && (
                <div className="absolute right-0 top-11 z-40 w-72 rounded-xl border border-[#CBD5E1] bg-white p-1.5 shadow-lg">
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
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition hover:bg-[#EEF0F4]"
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
              <RefreshCw className="h-4 w-4 text-[#0F172A]" />
            </button>

            <div className="h-5 w-px bg-[#CBD5E1]" />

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
          </div>
        </header>

        <main className="relative z-10 mx-auto w-full max-w-[1400px] flex-1 p-6">{renderPage()}</main>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
