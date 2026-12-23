import MegahLogo from './components/MegahLogo';
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Menu, PanelLeft, X,
  LayoutDashboard,
  Boxes,
  ScanBarcode,
  ClipboardCheck,
  History,
  Search,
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
  Factory,
  ClipboardList,
  Calculator,
  CalendarRange,
  Gauge,
  Layers,
  Workflow,
  Hammer,
  Handshake,
  House,
  Activity,
  FileSpreadsheet,
  FileCheck2,
  Database,
  UserCog,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import DashboardMMBE from './pages/DashboardMMBE';
import MasterMaterialMM01 from './pages/MasterMaterialMM01';
import WarehouseMIGO from './pages/WarehouseMIGO';
import LotTrackingLT01 from './pages/LotTrackingLT01';
import StockMovementsMB51 from './pages/StockMovementsMB51';
import AnalyticsMC9 from './pages/AnalyticsMC9';
import LoginPage from './pages/LoginPage';
import SomFrame from './modules/som/SomFrame';
import ProcurementWorkspace, { PROC_ALIASES } from './modules/procurement/ProcurementWorkspace';
import { setToken as setProcToken } from './modules/procurement/api/client';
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

// Production Planning module (frontend/public/som/js/modules/pp): BOM, routing, demand, MRP, capacity, scheduling and production orders
const PP_ITEMS = [
  { tcode: 'MD01', view: 'mrp', title: 'MRP Run & Results', icon: Calculator, module: 'PP' },
  { tcode: 'MD61', view: 'demand', title: 'Demand Management', icon: TrendingUp, module: 'PP' },
  { tcode: 'CS03', view: 'bom', title: 'Bill of Materials', icon: Layers, module: 'PP' },
  { tcode: 'CA03', view: 'routing', title: 'Routings & Work Centers', icon: Workflow, module: 'PP' },
  { tcode: 'CM01', view: 'capacity', title: 'Capacity Planning', icon: Gauge, module: 'PP' },
  { tcode: 'CM25', view: 'schedule', title: 'Production Scheduling', icon: CalendarRange, module: 'PP' },
  { tcode: 'CO02', view: 'porders', title: 'Production Orders', icon: Hammer, module: 'PP' },
  { tcode: 'MD04', view: 'replen', title: 'Stock Replenishment', icon: Factory, module: 'PP' },
  { tcode: 'CO03', view: 'spk', title: 'Work Orders (SPK)', icon: ClipboardList, module: 'PP' },
];

// Financial Accounting pages of the SOM application, kept until the teammate FI module is connected
const FI_ITEMS = [
  { tcode: 'F-28', view: 'payments', title: 'Incoming Payments', icon: Wallet, module: 'FI' },
  { tcode: 'FB03', view: 'journal', title: 'Journal Entries', icon: BookOpen, module: 'FI' },
  { tcode: 'F.01', view: 'ledger', title: 'Trial Balance', icon: Scale, module: 'FI' },
  { tcode: 'FBL5N', view: 'aging', title: 'AR Aging', icon: Hourglass, module: 'FI' },
];

// Procurement module (frontend/src/modules/procurement + procurement/ Python API).
// The module signs in its own procurement users; the sidebar then lists only the pages that user may open.
const PROC_ITEMS = [
  { tcode: 'PROC', title: 'Launchpad', icon: House, module: 'PROC' },
  { tcode: 'DB01', title: 'Dashboard', icon: BarChart3, module: 'PROC' },
  { tcode: 'MRP01', title: 'MRP', icon: FileSpreadsheet, module: 'PROC' },
  { tcode: 'MR01', title: 'Material Request', icon: ClipboardList, module: 'PROC' },
  { tcode: 'PR01', title: 'Purchase Requisition', icon: FileCheck2, module: 'PROC' },
  { tcode: 'SUP01', title: 'Supplier', icon: Users, module: 'PROC' },
  { tcode: 'RFQ01', title: 'RFQ & Evaluasi', icon: Scale, module: 'PROC' },
  { tcode: 'PO01', title: 'Purchase Order', icon: ShoppingCart, module: 'PROC' },
  { tcode: 'MO01', title: 'PO Monitoring', icon: Activity, module: 'PROC' },
  { tcode: 'GR01', title: 'Goods Receipt', icon: PackageCheck, module: 'PROC' },
  { tcode: 'INV01', title: 'Inventory & Barcode', icon: Boxes, module: 'PROC' },
  { tcode: 'PMD01', title: 'Master Data', icon: Database, module: 'PROC' },
  { tcode: 'INVF01', title: 'Verifikasi Invoice', icon: ReceiptText, module: 'PROC' },
  { tcode: 'USR01', title: 'Manajemen User', icon: UserCog, module: 'PROC' },
  { tcode: 'CFG01', title: 'Konfigurasi Sistem', icon: Settings, module: 'PROC' },
  { tcode: 'AUD01', title: 'Audit Log', icon: ShieldAlert, module: 'PROC' },
];
const PROC_ROLES = ['PROCUREMENT', 'SALES_SUPERVISOR'];

// shell role -> SOM role (Sales, Sales Supervisor, Inventory/warehouse, Finance)
const SOM_ROLE = { ADMIN: 'sup', SALES: 'sales', SALES_SUPERVISOR: 'sup', PRODUCTION: 'ppic', WAREHOUSE: 'gudang', FINANCE: 'fin' };
const FI_ROLE = { ADMIN: 'fin' };
const SOM_ACCESS = {
  sales: ['dashboard', 'inquiries', 'quotations', 'orders', 'duelist', 'billing', 'invoices', 'memos', 'customers', 'pos', 'sessions', 'posorders', 'salesrep', 'org', 'deliveries'],
  sup: ['dashboard', 'inquiries', 'quotations', 'orders', 'approvals', 'duelist', 'billing', 'invoices', 'memos', 'customers', 'pos', 'sessions', 'posorders', 'salesrep', 'pricelist', 'rules', 'org', 'deliveries', 'aging', 'mrp', 'demand', 'bom', 'routing', 'capacity', 'schedule', 'porders', 'replen', 'spk'],
  ppic: ['mrp', 'demand', 'bom', 'routing', 'capacity', 'schedule', 'porders', 'replen', 'spk'],
  gudang: ['deliveries', 'gis'],
  fin: ['payments', 'invoices', 'memos', 'journal', 'ledger', 'aging', 'orders', 'posorders', 'customers', 'salesrep', 'org'],
};
// The supervisor sees every SOM/FI page: each page opens with the SOM role that owns it
const SUPERVISOR_SOM_ROLES = { SALES: ['sup', 'fin', 'gudang'], PP: ['sup'], FI: ['fin', 'sup'] };
const somRoleFor = (item, userRole) => {
  if (userRole === 'SALES_SUPERVISOR') {
    return SUPERVISOR_SOM_ROLES[item.module].find((r) => SOM_ACCESS[r].includes(item.view)) || 'sup';
  }
  return (item.module === 'FI' && FI_ROLE[userRole]) || SOM_ROLE[userRole];
};
const somAllowed = (item, userRole) => (SOM_ACCESS[somRoleFor(item, userRole)] || []).includes(item.view);
const FRAME_ITEMS = [...SALES_ITEMS, ...PP_ITEMS, ...FI_ITEMS];

const ALL_ITEMS = [...MM_ITEMS, ...FRAME_ITEMS, ...PROC_ITEMS];

const MM_ALLOWED_TCODES = {
  ADMIN: MM_ITEMS.map((i) => i.tcode),
  WAREHOUSE: MM_ITEMS.map((i) => i.tcode),
  PRODUCTION: ['MMBE', 'LT01', 'MB51', 'MC.9'],
  SALES: ['MMBE', 'LT01'],
  SALES_SUPERVISOR: MM_ITEMS.map((i) => i.tcode),
  FINANCE: [],
  PROCUREMENT: [],
};

const ROLE_ALLOWED_TCODES = Object.fromEntries(
  Object.entries(MM_ALLOWED_TCODES).map(([r, mm]) => [r, [
    ...mm,
    ...FRAME_ITEMS.filter((i) => somAllowed(i, r)).map((i) => i.tcode),
    ...(PROC_ROLES.includes(r) ? PROC_ITEMS.map((i) => i.tcode) : []),
  ]])
);

const ROLE_DEFAULT_HOME = {
  ADMIN: 'MMBE',
  WAREHOUSE: 'MMBE',
  PRODUCTION: 'MD01',
  SALES: 'SO01',
  SALES_SUPERVISOR: 'VKM3',
  FINANCE: 'F-28',
  PROCUREMENT: 'PROC',
};

const ROLE_PILL_STYLES = {
  ADMIN: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/50',
  WAREHOUSE: 'bg-[#E8EEF6] text-[#1E3A5F] border-[#1E3A5F]/25',
  PRODUCTION: 'bg-[#D1FAE5] text-[#065F46] border-[#10B981]/40',
  SALES: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/50',
  SALES_SUPERVISOR: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/50',
  FINANCE: 'bg-[#E0E7FF] text-[#3730A3] border-[#6366F1]/40',
  PROCUREMENT: 'bg-[#CCFBF1] text-[#115E59] border-[#14B8A6]/40',
};

const ROLE_LABELS = {
  ADMIN: 'Admin',
  WAREHOUSE: 'Warehouse',
  PRODUCTION: 'Production',
  SALES: 'Sales',
  SALES_SUPERVISOR: 'Supervisor',
  FINANCE: 'Finance',
  PROCUREMENT: 'Procurement',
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
  const [openModules, setOpenModules] = useState({ MM: true, SALES: true, PP: true, FI: true, PROC: true });
  const [navIntent, setNavIntent] = useState({ tab: null, nonce: 0 });
  const [tcodeInput, setTcodeInput] = useState('');
  const [tcodeFocused, setTcodeFocused] = useState(false);
  const [toast, setToast] = useState(null);
  const [serverOnline, setServerOnline] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const drawer = useRef(null);
  const [compact, setCompact] = useState(false);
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

  const visiblePpItems = useMemo(
    () => PP_ITEMS.filter((i) => allowedTcodes.includes(i.tcode)),
    [allowedTcodes]
  );

  const visibleFiItems = useMemo(
    () => FI_ITEMS.filter((i) => allowedTcodes.includes(i.tcode)),
    [allowedTcodes]
  );

  // pages the signed-in procurement user may open (reported by the module)
  const [procAccess, setProcAccess] = useState(['PROC']);
  const visibleProcItems = useMemo(
    () => PROC_ITEMS.filter((i) => allowedTcodes.includes(i.tcode) && procAccess.includes(i.tcode)),
    [allowedTcodes, procAccess]
  );

  const visibleAllItems = useMemo(
    () => [...visibleMmItems, ...visibleSalesItems, ...visiblePpItems, ...visibleFiItems, ...visibleProcItems],
    [visibleMmItems, visibleSalesItems, visiblePpItems, visibleFiItems, visibleProcItems]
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
        drawer.current?.close();
        tcodeRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [session]);

  const handleQuickNavigate = useCallback(
    (tcode, tab = null) => {
      if (!allowedTcodes.includes(tcode)) {
        notify('error', 'This menu is unavailable for your role');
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
      MM: ['ADMIN', 'WAREHOUSE', 'PRODUCTION', 'SALES_SUPERVISOR'].includes(authData.user.role),
      SALES: true,
      PP: true,
      FI: true,
      PROC: true,
    });
    setTcodeInput('');
    window.history.pushState(null, '', '/');
    notify('success', `Welcome, ${authData.user.full_name}`);
  };

  const handleLogout = () => {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setProcToken(null);
    setProcAccess(['PROC']);
    setTcodeFocused(false);
    setSession(null);
    setActiveTcode('MMBE');
    setTcodeInput('');
    setToast(null);
    window.history.pushState(null, '', '/login');
  };

  if (!session) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  const typed = tcodeInput.trim().toUpperCase();
  // the Procurement module's own aliases (MR02, PR03, PO02, ...)
  const query = PROC_ALIASES[typed] && allowedTcodes.includes('PROC') ? PROC_ALIASES[typed] : typed;
  const matches = visibleAllItems.filter(({ tcode, title }) =>
    tcode.includes(query) || title.toUpperCase().includes(query)
  );
  const selectMenu = (item) => {
    setActiveTcode(item.tcode);
    setTcodeInput('');
    setTcodeFocused(false);
    tcodeRef.current?.blur();
  };
  const handleTcodeSubmit = (e) => {
    e.preventDefault();
    if (!query) return;
    const match = matches.find((item) => item.tcode === query) || matches[0];
    if (match) selectMenu(match);
    else notify('error', 'No matching menu available for your role.');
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

    // Procurement module
    if (PROC_ITEMS.some((i) => i.tcode === activeTcode)) {
      return (
        <ProcurementWorkspace
          tcode={activeTcode}
          refreshKey={refreshKey}
          onNavigate={setActiveTcode}
          onAccess={setProcAccess}
          onNotify={notify}
        />
      );
    }

    // Sales Order Management, Production Planning and Financial Accounting: the original SOM application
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
          aria-expanded={isExpanded}
          onClick={() => toggleModule(modKey)}
          className={`flex w-full items-center justify-between rounded-xl px-2 py-2.5 text-left transition-all duration-150 ${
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
              className={`text-[13px] font-semibold ${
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
          <div className="mt-1 space-y-1">
            {items.map((item) => {
              const SubIcon = item.icon;
              const active = activeTcode === item.tcode;
              return (
                <button
                  key={item.tcode}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => { setActiveTcode(item.tcode); drawer.current?.close(); }}
                  title={`${item.title} (${item.tcode})`}
                  className={`group flex w-full items-center justify-between rounded-lg px-2 py-2.5 text-left transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? 'border-l-2 border-gold-champagne bg-[#253451] font-semibold text-white'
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

  const navigation = (mobile) => (
    <div className="erp-navigation flex h-full flex-col bg-white">
      <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
        <MegahLogo />
        {mobile && <button className="ml-auto p-2" aria-label="Close navigation" onClick={() => drawer.current.close()}><X size={18} /></button>}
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
            modKey: 'PP',
            label: 'Production Planning',
            Icon: Factory,
            items: visiblePpItems,
          })}

          {renderModuleAccordion({
            modKey: 'FI',
            label: 'Financial Accounting',
            Icon: Landmark,
            items: visibleFiItems,
          })}

          {renderModuleAccordion({
            modKey: 'PROC',
            label: 'Procurement',
            Icon: Handshake,
            items: visibleProcItems,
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
            <span>Sign out</span>
          </button>
        </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-navy-900">
      <dialog ref={drawer} aria-label="Navigation" className="no-print fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-72 bg-navy-950 backdrop:bg-navy-950/50">
        {navigation(true)}
      </dialog>
      <aside className="no-print sticky top-0 hidden h-screen shrink-0 bg-navy-950 lg:block">
        {compact ? (
          <nav aria-label="Quick navigation" className="erp-rail flex h-full w-16 flex-col items-center gap-1 overflow-y-auto py-5 text-slate-300">
            <MegahLogo compact />
            {visibleAllItems.map(({ icon: Icon, tcode, title }) => (
              <button key={tcode} title={title + ' (' + tcode + ')'} aria-label={title + ' ' + tcode}
                aria-current={activeTcode === tcode ? 'page' : undefined}
                onClick={() => setActiveTcode(tcode)}
                className="rounded-lg p-3 hover:bg-white/10 aria-[current=page]:bg-navy-750 aria-[current=page]:text-gold-champagne">
                <Icon size={18} />
              </button>
            ))}
            <button aria-label="Sign out" title="Sign out" className="mt-auto p-3" onClick={handleLogout}><LogOut size={18} /></button>
          </nav>
        ) : <div className="h-full w-72">{navigation(false)}</div>}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-3 sm:px-5">
          <button aria-label="Open navigation" className="rounded-lg p-2 hover:bg-slate-100 lg:hidden" onClick={() => drawer.current.showModal()}><Menu size={20} /></button>
          <button aria-label="Toggle sidebar" aria-expanded={!compact} className="hidden rounded-lg p-2 hover:bg-slate-100 lg:block" onClick={() => setCompact(!compact)}><PanelLeft size={19} /></button>
          <div className="flex min-w-0 flex-1 items-center gap-2 text-sm">
            <span className="hidden text-slate-500 xl:inline">{{ MM: 'Materials', SALES: 'Sales', PP: 'Production', FI: 'Finance', PROC: 'Procurement' }[activeModule]}</span>
            <ChevronRight size={14} className="hidden text-slate-400 xl:block" />
            <h1 className="truncate font-bold">{activeMeta?.title}</h1>
            <span className="rounded bg-slate-100 px-2 py-1 font-mono text-xs">{activeTcode}</span>
          </div>
          <div className="contents">
            <div className="relative order-last w-full sm:order-none sm:w-56 xl:w-72"
              onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setTcodeFocused(false); }}
              onKeyDown={(e) => { if (e.key === 'Escape') { tcodeRef.current.focus(); setTcodeFocused(false); } }}>
              <form onSubmit={handleTcodeSubmit} className="relative flex items-center">
                <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#475569]" />
                <input
                  ref={tcodeRef}
                  type="text"
                  value={tcodeInput}
                  onFocus={() => setTcodeFocused(true)}
                  onClick={() => setTcodeFocused(true)}
                  onChange={(e) => { setTcodeInput(e.target.value); setTcodeFocused(true); }}
                  placeholder="Search menu or T-Code"
                  aria-label="Search menu or T-Code"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-2 text-xs focus:bg-white xl:pr-14"
                />
                <kbd className="pointer-events-none absolute right-3 hidden text-xs text-slate-500 xl:block">Ctrl K</kbd>
              </form>

              {tcodeFocused && (
                <div className="absolute right-0 top-11 z-40 max-h-[50dvh] w-full overflow-y-auto rounded-xl border border-[#CBD5E1] bg-white p-1.5 shadow-lg">
                  {!matches.length && <p className="p-3 text-sm text-slate-500">No matching menus</p>}
                  {matches.map((item) => (
                    <button key={item.tcode} type="button" onClick={() => selectMenu(item)}
                      className="flex w-full items-center gap-2 rounded-lg p-2 text-left text-xs hover:bg-slate-100 focus:bg-slate-100">
                      <span className="text-slate-500">{item.module}</span>
                      <span className="flex-1 font-semibold">{item.title}</span>
                      <code>{item.tcode}</code>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button aria-label="Refresh data" title="Refresh data" className="rounded-lg p-2 hover:bg-slate-100" onClick={() => setRefreshKey((k) => k + 1)}>
              <RefreshCw size={17} />
            </button>
            <span role="status" className={serverOnline ? 'text-emerald-700' : 'text-red-700'}>
              <span className="sr-only">{serverOnline ? 'Online' : 'Offline'}</span>
              <span aria-hidden="true">●</span>
              {!serverOnline && <span className="ml-1 text-xs">Offline</span>}
            </span>
            <span className={`hidden rounded-full border px-3 py-1 text-xs font-semibold md:block ${rolePillCls}`}>{roleLabel}</span>
          </div>
        </header>

        <main className="relative z-10 mx-auto w-full max-w-[1400px] flex-1 p-3 sm:p-5 xl:p-7">{renderPage()}</main>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
