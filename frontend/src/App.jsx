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
  FileText,
  ShoppingCart,
  Users,
  Clock,
  Receipt,
  BarChart3,
  ChevronDown,
  ChevronRight,
  MessageSquare,
  BadgeCheck,
  CalendarClock,
  Truck,
  PackageCheck,
  ReceiptText,
  FileMinus,
  ListOrdered,
  Tags,
  SlidersHorizontal,
  Building2,
  Wallet,
  BookOpen,
  Scale,
  Hourglass,
  Landmark,
} from 'lucide-react';
import DashboardMMBE from './pages/DashboardMMBE';
import MasterMaterialMM01 from './pages/MasterMaterialMM01';
import WarehouseMIGO from './pages/WarehouseMIGO';
import LotTrackingLT01 from './pages/LotTrackingLT01';
import StockMovementsMB51 from './pages/StockMovementsMB51';
import AnalyticsMC9 from './pages/AnalyticsMC9';
import LoginPage from './pages/LoginPage';
import SomFrame from './modules/som/SomFrame';
import Toast from './components/Toast';
import { api } from './services/api';

const SESSION_STORAGE_KEY = 'erp_megah_abadi_session';

const MM_ITEMS = [
  { tcode: 'MMBE', title: 'Dashboard', icon: LayoutDashboard, module: 'MM' },
  { tcode: 'MM01', title: 'Master Material', icon: Boxes, module: 'MM' },
  { tcode: 'MIGO', title: 'Transactions', icon: ScanBarcode, module: 'MM' },
  { tcode: 'LT01', title: 'Lot Tracking', icon: ClipboardCheck, module: 'MM' },
  { tcode: 'MB51', title: 'Stock Movements', icon: History, module: 'MM' },
  { tcode: 'MC.9', title: 'Stock Forecast', icon: TrendingUp, module: 'MM' },
];

// Sales Order Management = the original SOM application (frontend/public/som), opened inside SomFrame.
// view = SOM page id; the role access below mirrors ACCESS in frontend/public/som/js/shared/router.js.
const SALES_ITEMS = [
  { tcode: 'SO01', view: 'dashboard', title: 'Dashboard', icon: LayoutDashboard, module: 'SALES' },
  { tcode: 'VA11', view: 'inquiries', title: 'Inquiries', icon: MessageSquare, module: 'SALES' },
  { tcode: 'VA21', view: 'quotations', title: 'Quotations', icon: FileText, module: 'SALES' },
  { tcode: 'VA01', view: 'orders', title: 'Sales Orders', icon: ShoppingBag, module: 'SALES' },
  { tcode: 'VKM3', view: 'approvals', title: 'Approvals', icon: BadgeCheck, module: 'SALES' },
  { tcode: 'VL10', view: 'duelist', title: 'Delivery Due List', icon: CalendarClock, module: 'SALES' },
  { tcode: 'VL06O', view: 'deliveries', title: 'Outbound Deliveries', icon: Truck, module: 'SALES' },
  { tcode: 'VL06G', view: 'gis', title: 'Goods Issues', icon: PackageCheck, module: 'SALES' },
  { tcode: 'VF04', view: 'billing', title: 'Billing Due List', icon: ReceiptText, module: 'SALES' },
  { tcode: 'VF03', view: 'invoices', title: 'Invoices', icon: Receipt, module: 'SALES' },
  { tcode: 'MEMO', view: 'memos', title: 'Credit & Debit Memos', icon: FileMinus, module: 'SALES' },
  { tcode: 'XD01', view: 'customers', title: 'Customers', icon: Users, module: 'SALES' },
  { tcode: 'POS1', view: 'pos', title: 'POS Cashier', icon: ShoppingCart, module: 'SALES' },
  { tcode: 'POS2', view: 'sessions', title: 'Cashier Sessions', icon: Clock, module: 'SALES' },
  { tcode: 'POS3', view: 'posorders', title: 'POS Transactions', icon: ListOrdered, module: 'SALES' },
  { tcode: 'MC.S', view: 'salesrep', title: 'Sales Analysis', icon: BarChart3, module: 'SALES' },
  { tcode: 'VK11', view: 'pricelist', title: 'Pricelist', icon: Tags, module: 'SALES' },
  { tcode: 'OVA8', view: 'rules', title: 'Sales Rules', icon: SlidersHorizontal, module: 'SALES' },
  { tcode: 'ORG', view: 'org', title: 'Organization Structure', icon: Building2, module: 'SALES' },
];

// Financial Accounting pages of the SOM application, kept until the teammate FI module is connected
const FI_ITEMS = [
  { tcode: 'F-28', view: 'payments', title: 'Incoming Payments', icon: Wallet, module: 'FI' },
  { tcode: 'FB03', view: 'journal', title: 'Journal Entries', icon: BookOpen, module: 'FI' },
  { tcode: 'F.01', view: 'ledger', title: 'Trial Balance', icon: Scale, module: 'FI' },
  { tcode: 'FBL5N', view: 'aging', title: 'AR Aging', icon: Hourglass, module: 'FI' },
];

// shell role -> SOM role (Sales, Sales Supervisor, Inventory/warehouse, Finance)
const SOM_ROLE = { ADMIN: 'sup', SALES: 'sales', SALES_SUPERVISOR: 'sup', WAREHOUSE: 'gudang', FINANCE: 'fin' };
const FI_ROLE = { ADMIN: 'fin' };
const SOM_ACCESS = {
  sales: ['dashboard', 'inquiries', 'quotations', 'orders', 'duelist', 'billing', 'invoices', 'memos', 'customers', 'pos', 'sessions', 'posorders', 'salesrep', 'org', 'deliveries'],
  sup: ['dashboard', 'inquiries', 'quotations', 'orders', 'approvals', 'duelist', 'billing', 'invoices', 'memos', 'customers', 'pos', 'sessions', 'posorders', 'salesrep', 'pricelist', 'rules', 'org', 'deliveries', 'aging'],
  gudang: ['deliveries', 'gis'],
  fin: ['payments', 'invoices', 'memos', 'journal', 'ledger', 'aging', 'orders', 'posorders', 'customers', 'salesrep', 'org'],
};
const somRoleFor = (item, userRole) => (item.module === 'FI' && FI_ROLE[userRole]) || SOM_ROLE[userRole];
const somAllowed = (item, userRole) => (SOM_ACCESS[somRoleFor(item, userRole)] || []).includes(item.view);
const FRAME_ITEMS = [...SALES_ITEMS, ...FI_ITEMS];

const ALL_ITEMS = [...MM_ITEMS, ...FRAME_ITEMS];

const MM_ALLOWED_TCODES = {
  ADMIN: MM_ITEMS.map((i) => i.tcode),
  WAREHOUSE: ['MMBE', 'MIGO', 'LT01', 'MB51', 'MC.9'],
  PRODUCTION: ['MMBE', 'LT01', 'MB51', 'MC.9'],
  SALES: ['MMBE', 'LT01'],
  SALES_SUPERVISOR: ['MMBE', 'LT01'],
  FINANCE: [],
};

const ROLE_ALLOWED_TCODES = Object.fromEntries(
  Object.entries(MM_ALLOWED_TCODES).map(([r, mm]) => [r, [...mm, ...FRAME_ITEMS.filter((i) => somAllowed(i, r)).map((i) => i.tcode)]])
);

const ROLE_DEFAULT_HOME = {
  ADMIN: 'MMBE',
  WAREHOUSE: 'MMBE',
  PRODUCTION: 'MMBE',
  SALES: 'SO01',
  SALES_SUPERVISOR: 'VKM3',
  FINANCE: 'F-28',
};

const ROLE_PILL_STYLES = {
  ADMIN: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/50',
  WAREHOUSE: 'bg-[#E8EEF6] text-[#1E3A5F] border-[#1E3A5F]/25',
  PRODUCTION: 'bg-[#D1FAE5] text-[#065F46] border-[#10B981]/40',
  SALES: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/50',
  SALES_SUPERVISOR: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/50',
  FINANCE: 'bg-[#E0E7FF] text-[#3730A3] border-[#6366F1]/40',
};

const ROLE_LABELS = {
  ADMIN: 'Admin',
  WAREHOUSE: 'Gudang',
  PRODUCTION: 'Produksi',
  SALES: 'Sales',
  SALES_SUPERVISOR: 'Sales Supervisor',
  FINANCE: 'Finance',
};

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
  const [activeTcode, setActiveTcode] = useState(() => {
    const s = loadSavedSession();
    return s?.user?.role ? ROLE_DEFAULT_HOME[s.user.role] || 'MMBE' : 'MMBE';
  });
  const [openModules, setOpenModules] = useState({ MM: true, SALES: true, FI: true });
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

  const visibleMmItems = useMemo(
    () => MM_ITEMS.filter((i) => allowedTcodes.includes(i.tcode)),
    [allowedTcodes]
  );

  const visibleSalesItems = useMemo(
    () => SALES_ITEMS.filter((i) => allowedTcodes.includes(i.tcode)),
    [allowedTcodes]
  );

  const visibleFiItems = useMemo(
    () => FI_ITEMS.filter((i) => allowedTcodes.includes(i.tcode)),
    [allowedTcodes]
  );

  const visibleAllItems = useMemo(
    () => [...visibleMmItems, ...visibleSalesItems, ...visibleFiItems],
    [visibleMmItems, visibleSalesItems, visibleFiItems]
  );

  // a link opened inside SOM selects the matching sidebar item
  const handleSomView = useCallback(
    (view) => {
      const role = session?.user?.role;
      const item =
        FRAME_ITEMS.find((i) => i.view === view && i.module === (activeItemModule.current || 'SALES') && allowedTcodes.includes(i.tcode)) ||
        FRAME_ITEMS.find((i) => i.view === view && allowedTcodes.includes(i.tcode) && somAllowed(i, role));
      if (item) setActiveTcode(item.tcode);
    },
    [allowedTcodes, session]
  );
  const activeItemModule = useRef(null);

  useEffect(() => {
    if (session && !allowedTcodes.includes(activeTcode)) {
      setActiveTcode(ROLE_DEFAULT_HOME[session.user.role] || allowedTcodes[0] || 'MMBE');
    }
  }, [session, allowedTcodes, activeTcode]);

  // Keep the module group of the active page open automatically
  useEffect(() => {
    const item = ALL_ITEMS.find((i) => i.tcode === activeTcode);
    if (item?.module) {
      setOpenModules((prev) => (prev[item.module] ? prev : { ...prev, [item.module]: true }));
    }
  }, [activeTcode]);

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
    const home = ROLE_DEFAULT_HOME[authData.user.role] || 'MMBE';
    setActiveTcode(home);
    setOpenModules({
      MM: ['ADMIN', 'WAREHOUSE', 'PRODUCTION'].includes(authData.user.role),
      SALES: true,
      FI: true,
    });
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

    const exactCode = ALL_ITEMS.find((item) => item.tcode === upper);
    const titleMatch = ALL_ITEMS.find(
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
  const activeModule = activeMeta?.module || 'MM';
  activeItemModule.current = activeModule;

  const toggleModule = (mod) => {
    setOpenModules((prev) => ({ ...prev, [mod]: !prev[mod] }));
  };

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

    // Sales Order Management + temporary Financial Accounting: the original SOM application
    const frameItem = FRAME_ITEMS.find((i) => i.tcode === activeTcode);
    if (frameItem) {
      return (
        <SomFrame
          view={frameItem.view}
          role={somRoleFor(frameItem, session.user.role)}
          refreshKey={refreshKey}
          onViewChange={handleSomView}
        />
      );
    }

    switch (activeTcode) {
      // Materials Management (MM)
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

  const renderModuleAccordion = ({ modKey, label, Icon, items }) => {
    if (!items.length) return null;
    const isExpanded = Boolean(openModules[modKey]);
    const isActiveGroup = activeModule === modKey;

    return (
      <div className="mb-3">
        <button
          type="button"
          onClick={() => toggleModule(modKey)}
          className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition-all duration-150 ${
            isActiveGroup
              ? 'border border-slate-700/60 border-l-2 border-l-[#E5C068] bg-gradient-to-r from-[#23293A] to-[#131C31] shadow-xs'
              : 'border border-transparent hover:border-slate-700/60 hover:bg-white/5'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Icon
              className={`h-4 w-4 shrink-0 ${
                isActiveGroup ? 'text-[#F3D27A]' : 'text-[#CBD5E1]'
              }`}
            />
            <span
              className={`truncate text-sm font-semibold ${
                isActiveGroup ? 'text-[#F3D27A]' : 'text-[#CBD5E1]'
              }`}
            >
              {label}
            </span>
          </div>
          {isExpanded ? (
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 ${
                isActiveGroup ? 'text-[#F3D27A]' : 'text-[#CBD5E1]'
              }`}
            />
          ) : (
            <ChevronRight
              className={`h-3.5 w-3.5 shrink-0 ${
                isActiveGroup ? 'text-[#F3D27A]' : 'text-[#CBD5E1]'
              }`}
            />
          )}
        </button>

        {isExpanded && (
          <div className="ml-4 mt-1.5 space-y-1 border-l border-slate-700/70 pl-3">
            {items.map((item) => {
              const SubIcon = item.icon;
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
                    <SubIcon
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
        )}
      </div>
    );
  };

  return (
    <div className="relative flex min-h-screen bg-gradient-to-br from-[#F3F1EC] via-[#EEF0F4] to-[#E9EDF2] text-[#0F172A]">
      {/* Unified Midnight Navy + Champagne Gold Accordion Sidebar */}
      <aside className="no-print sticky top-0 relative flex h-screen w-64 shrink-0 flex-col overflow-hidden border-r border-slate-800/80 bg-[#0B1221] text-[#CBD5E1]">
        {/* Subtle Gold Jewelry Crop at Bottom Corner */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 overflow-hidden">
          <div
            className="h-full w-full bg-cover bg-right-bottom opacity-10"
            style={{ backgroundImage: "url('/images/jewelry-bg.jpg')" }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1221]/40 via-[#0B1221]/80 to-[#0B1221]" />
        </div>

        {/* Brand Header */}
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
              <span>{serverOnline ? 'Integrated ERP' : 'Terputus'}</span>
            </div>
          </div>
        </div>

        {/* MODULES Accordion Tree */}
        <nav className="relative z-10 flex flex-1 flex-col overflow-y-auto px-3.5 py-5">
          <div className="mb-2.5 px-1.5 text-xs font-semibold uppercase tracking-wider text-[#CBD5E1]">
            MODULES
          </div>

          {renderModuleAccordion({
            modKey: 'MM',
            label: 'Materials Management',
            Icon: Package,
            items: visibleMmItems,
          })}

          {renderModuleAccordion({
            modKey: 'SALES',
            label: 'Sales Order Management',
            Icon: ShoppingBag,
            items: visibleSalesItems,
          })}

          {renderModuleAccordion({
            modKey: 'FI',
            label: 'Financial Accounting',
            Icon: Landmark,
            items: visibleFiItems,
          })}
        </nav>

        {/* Sidebar Footer: Account & Logout */}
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
        <div className="diamond-facet-bg pointer-events-none absolute inset-0 opacity-[0.04]" />

        {/* Warm Ivory Top Header */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#DCE1E8] bg-[#FDFCFA]/95 px-6 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <span className="hidden rounded-md bg-[#0B1221] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#F3D27A] sm:inline">
              {activeModule === 'SALES' ? 'Sales' : activeModule === 'FI' ? 'FI' : 'MM'}
            </span>
            <h1 className="text-base font-bold text-[#0F172A]">{activeMeta?.title}</h1>
            <span className="rounded-md border border-[#CBD5E1] bg-[#E2E8F0] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1E293B]">
              {activeMeta?.tcode}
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
                  placeholder="Cari menu atau ketik T-Code (mis. MIGO, POS1)..."
                  aria-label="Cari menu atau ketik T-Code"
                  className="h-9 w-72 rounded-xl border border-[#CBD5E1] bg-white pl-9 pr-3 text-xs font-medium text-[#0F172A] placeholder:text-[#64748B] transition focus:w-80 focus:border-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                />
              </form>

              {tcodeFocused && (
                <div className="absolute right-0 top-11 z-40 max-h-80 w-72 overflow-y-auto rounded-xl border border-[#CBD5E1] bg-white p-1.5 shadow-lg">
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
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition hover:bg-[#EEF0F4]"
                      >
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-[#0B1221] px-1 py-0.5 text-[9px] font-bold text-[#F3D27A]">
                            {item.module === 'SALES' ? 'SO' : item.module === 'FI' ? 'FI' : 'MM'}
                          </span>
                          <span className="font-semibold text-[#0F172A]">{item.title}</span>
                        </div>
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
