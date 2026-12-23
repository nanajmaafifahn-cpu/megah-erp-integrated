import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity, BarChart3, Bell, Boxes, ClipboardList, Database, FileCheck2, FileSpreadsheet, LogOut,
  PackageCheck, ReceiptText, Scale, Settings, ShieldAlert, ShoppingCart, UserCog, Users,
} from 'lucide-react';
import { apiFetch, getToken, procPath, setToken } from './api/client';
import { dict, Lang } from './i18n/translations';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import { MRPage, MRPPage, POPage, PRPage, RFQPage, SupplierPage } from './pages/ProcurementPages';
import { AuditLogPage, ConfigPage, GRPage, InventoryPage, InvoicePage, MasterDataPage, MonitoringPage, UsersPage } from './pages/WarehouseAdminPages';

type PageKey = 'HOME' | 'DB01' | 'MRP01' | 'MR01' | 'PR01' | 'SUP01' | 'RFQ01' | 'PO01' | 'MO01' | 'GR01' | 'INV01' | 'MD01' | 'INVF01' | 'CFG01' | 'USR01' | 'AUD01';

// Sidebar T-code in the integrated web -> page of the module.
// PROC is the module's launchpad; PMD01 is the module's MD01 (MD01 is already the PP MRP run).
export const PROC_SHELL_PAGES: Record<string, PageKey> = {
  PROC: 'HOME', DB01: 'DB01', MRP01: 'MRP01', MR01: 'MR01', PR01: 'PR01', SUP01: 'SUP01', RFQ01: 'RFQ01',
  PO01: 'PO01', MO01: 'MO01', GR01: 'GR01', INV01: 'INV01', PMD01: 'MD01', INVF01: 'INVF01',
  USR01: 'USR01', CFG01: 'CFG01', AUD01: 'AUD01',
};
// The module's own T-code aliases, typed in the integrated search box
export const PROC_ALIASES: Record<string, string> = { MR02: 'MR01', MR03: 'MR01', PR02: 'PR01', PR03: 'PR01', PO02: 'PO01', PO03: 'PO01', HOME: 'PROC' };
const shellCode = (page: PageKey) => Object.keys(PROC_SHELL_PAGES).find((k) => PROC_SHELL_PAGES[k] === page) || 'PROC';

type Props = {
  tcode: string;
  refreshKey: number;
  onNavigate: (tcode: string) => void;
  onAccess: (tcodes: string[]) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
};

export default function ProcurementWorkspace({ tcode, refreshKey, onNavigate, onAccess, onNotify }: Props) {
  const [user, setUser] = useState<any>(null);
  const [checking, setChecking] = useState(true);
  const [lang, setLang] = useState<Lang>('id');
  const [live, setLive] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [notifs, setNotifs] = useState<any[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const page: PageKey = PROC_SHELL_PAGES[tcode] || 'HOME';
  const t = dict[lang];
  const notify = (msg: string, type: 'ok' | 'err' = 'ok') => onNotify(type === 'err' ? 'error' : 'success', msg);

  async function refreshSession() {
    if (!getToken()) { setUser(null); setChecking(false); return; }
    try {
      const me = await apiFetch('/api/auth/me');
      setUser(me);
      setLang((me.lang as Lang) || 'id');
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    refreshSession();
    const onUnauth = () => setUser(null);
    window.addEventListener('megah-unauthorized', onUnauth);
    return () => window.removeEventListener('megah-unauthorized', onUnauth);
  }, []);

  useEffect(() => { setRefreshTick((x) => x + 1); }, [refreshKey]);

  // Realtime updates from the module (server-sent events)
  useEffect(() => {
    if (!user) return;
    apiFetch('/api/notifications').then(setNotifs).catch(() => {});
    const es = new EventSource(procPath('/api/events'));
    es.onopen = () => setLive(true);
    es.onerror = () => setLive(false);
    const bump = () => {
      setRefreshTick((x) => x + 1);
      apiFetch('/api/notifications').then(setNotifs).catch(() => {});
    };
    ['mrp_updated', 'mr_updated', 'pr_updated', 'po_updated', 'gr_updated', 'gr_posted', 'inventory_updated', 'notification', 'config_updated'].forEach((ev) => es.addEventListener(ev, bump));
    return () => { es.close(); setLive(false); };
  }, [user]);

  const tiles = useMemo(() => {
    const mods: string[] = user?.modules || [];
    const has = (m: string) => mods.includes('*') || mods.includes(m);
    const all: { code: PageKey; mod: string; title: string; desc: string; icon: any; show?: boolean }[] = [
      { code: 'DB01', mod: 'dashboard', title: t.dashboard, desc: 'KPI & ekspor CSV/PDF real-time', icon: BarChart3 },
      { code: 'MRP01', mod: 'mrp', title: t.mrp, desc: 'Perhitungan kebutuhan multi-level BOM', icon: FileSpreadsheet },
      { code: 'MR01', mod: 'mr', title: t.mr, desc: 'Pengajuan & cek ketersediaan stok', icon: ClipboardList },
      { code: 'PR01', mod: 'pr', title: t.pr, desc: 'Approval berjenjang & pemisahan tugas', icon: FileCheck2 },
      { code: 'SUP01', mod: 'supplier', title: t.supplier, desc: 'Database supplier & rating kinerja', icon: Users },
      { code: 'RFQ01', mod: 'rfq', title: t.rfq, desc: 'Komparasi penawaran berbobot', icon: Scale },
      { code: 'PO01', mod: 'po', title: t.po, desc: 'Approval, release, revisi, PDF & email', icon: ShoppingCart },
      { code: 'MO01', mod: 'monitoring', title: t.monitoring, desc: 'Status fulfillment & alert H-3', icon: Activity },
      { code: 'GR01', mod: 'gr', title: t.gr, desc: 'Partial receipt, QI foto & NCR', icon: PackageCheck },
      { code: 'INV01', mod: 'inventory', title: t.inventory, desc: 'Dual UOM, lot, serial & cetak barcode', icon: Boxes },
      { code: 'MD01', mod: 'master', title: t.master, desc: 'Material, BOM, gudang, karyawan, UOM', icon: Database },
      { code: 'INVF01', mod: 'invoice', title: t.invoice, desc: 'Modul opsional (tanpa pembayaran)', icon: ReceiptText, show: user?.enable_invoice_verification !== false },
      { code: 'USR01', mod: 'users', title: t.users, desc: 'Tambah user & atur hak akses per nama', icon: UserCog, show: user?.role === 'Admin' },
      { code: 'CFG01', mod: 'config', title: t.config, desc: 'Aturan approval, bobot RFQ & H-3', icon: Settings, show: user?.role === 'Admin' },
      { code: 'AUD01', mod: 'audit', title: t.audit, desc: 'Jejak perubahan seluruh dokumen', icon: ShieldAlert, show: ['Admin', 'Manajemen'].includes(user?.role) },
    ];
    return all.filter((x) => x.show !== false && has(x.mod));
  }, [lang, user]);

  // The sidebar lists only the pages the signed-in procurement user may open
  useEffect(() => {
    onAccess(['PROC', ...tiles.map((x) => shellCode(x.code))]);
  }, [tiles]);

  function logout() {
    setToken(null);
    setUser(null);
    setNotifs([]);
    onNavigate('PROC');
  }

  if (checking) return <div className="p-10 text-center text-sm text-slate-500">Memuat modul Procurement...</div>;
  if (!user) {
    return (
      <div className="proc-module">
        <LoginPage onLogin={(u) => { setUser(u); setLang(u.lang || 'id'); refreshSession(); onNavigate('PROC'); }} />
      </div>
    );
  }

  const unread = notifs.filter((n) => !n.is_read).length;
  const allowed = page === 'HOME' || tiles.some((x) => x.code === page);

  return (
    <div className="proc-module space-y-5">
      {/* Signed-in procurement user */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#DCE1E8] bg-white px-4 py-2.5 shadow-xs">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0B1221] text-sm font-bold text-[#F3D27A]">
          {String(user.nama || user.username).charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-bold">{user.nama}</div>
          <div className="text-xs text-slate-500">@{user.username} · {user.role} · Client {user.client}/{user.branch_code}</div>
        </div>
        <div className="ml-auto flex items-center gap-2 text-xs">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ${live ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${live ? 'bg-emerald-500' : 'bg-slate-400'}`} /> {live ? t.realtimeLive : t.realtimeOff}
          </span>
          <button type="button" onClick={() => setLang(lang === 'id' ? 'en' : 'id')} className="rounded-lg border border-[#CBD5E1] px-2.5 py-1 font-semibold hover:bg-[#EEF0F4]">{lang.toUpperCase()}</button>
          <div className="relative">
            <button type="button" onClick={() => setNotifOpen((o) => !o)} className="relative rounded-lg p-2 hover:bg-[#EEF0F4]" aria-label={t.notifications}>
              <Bell className="h-4 w-4" />
              {unread > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#B45309] text-[9px] font-bold text-white">{unread}</span>}
            </button>
            {notifOpen && (
              <div className="absolute right-0 z-40 mt-2 max-h-80 w-80 overflow-y-auto rounded-xl border border-[#DCE1E8] bg-white p-2 shadow-lg">
                <div className="border-b px-2 py-1.5 text-xs font-bold">{t.notifications} ({unread})</div>
                {notifs.length === 0 ? <div className="p-3 text-xs text-slate-400">Tidak ada notifikasi.</div> : notifs.map((n) => (
                  <div key={n.notification_id} className="border-b border-slate-100 p-2 text-xs hover:bg-[#F8F5EE]">
                    <div className="font-semibold">{n.judul}</div>
                    <div className="text-[11px] text-slate-500">{n.pesan}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button type="button" onClick={logout} className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 font-semibold hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700">
            <LogOut className="h-3.5 w-3.5" /> Ganti pengguna
          </button>
        </div>
      </div>

      {!allowed && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Akses ditolak: role '{user.role}' tidak memiliki izin untuk {tcode}.
        </div>
      )}

      {allowed && page === 'HOME' && (
        <div className="space-y-4">
          <div>
            <h2>{t.welcome}</h2>
            <p className="mt-1 text-sm text-slate-500">Pilih tile modul atau ketik T-Code pada kotak pencarian di atas (Ctrl K).</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {tiles.map((item) => {
              const Icon = item.icon;
              const code = shellCode(item.code);
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onNavigate(code)}
                  className="group flex min-h-[128px] flex-col rounded-xl border border-[#DCE1E8] bg-[#FDFCFA] p-4 text-left shadow-card transition hover:-translate-y-0.5 hover:border-[#E5C068] hover:shadow-md active:scale-[0.98]"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B1221] text-[#F3D27A]"><Icon className="h-4 w-4" /></span>
                    <span className="rounded bg-[#EEF0F4] px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">{code}</span>
                  </div>
                  <div className="text-sm font-bold text-[#0F172A]">{item.title}</div>
                  <div className="mt-1 line-clamp-2 text-xs leading-snug text-slate-500">{item.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {allowed && page === 'DB01' && <DashboardPage refreshTick={refreshTick} />}
      {allowed && page === 'MRP01' && <MRPPage notify={notify} refreshTick={refreshTick} />}
      {allowed && page === 'MR01' && <MRPage notify={notify} refreshTick={refreshTick} />}
      {allowed && page === 'PR01' && <PRPage notify={notify} refreshTick={refreshTick} />}
      {allowed && page === 'SUP01' && <SupplierPage notify={notify} refreshTick={refreshTick} />}
      {allowed && page === 'RFQ01' && <RFQPage notify={notify} refreshTick={refreshTick} />}
      {allowed && page === 'PO01' && <POPage notify={notify} refreshTick={refreshTick} />}
      {allowed && page === 'MO01' && <MonitoringPage notify={notify} refreshTick={refreshTick} />}
      {allowed && page === 'GR01' && <GRPage notify={notify} refreshTick={refreshTick} />}
      {allowed && page === 'INV01' && <InventoryPage notify={notify} refreshTick={refreshTick} />}
      {allowed && page === 'MD01' && <MasterDataPage notify={notify} />}
      {allowed && page === 'INVF01' && <InvoicePage notify={notify} />}
      {allowed && page === 'USR01' && <UsersPage notify={notify} />}
      {allowed && page === 'CFG01' && <ConfigPage notify={notify} onConfigChanged={refreshSession} />}
      {allowed && page === 'AUD01' && <AuditLogPage notify={notify} />}
    </div>
  );
}
