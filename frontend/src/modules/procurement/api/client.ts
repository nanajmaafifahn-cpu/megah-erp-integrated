const TOKEN_KEY = 'megah_proc_token';

// The module's API runs under /api/proc in the integrated web (its own paths start with /api/)
export const procPath = (path: string) => (path.startsWith('/api/') ? '/api/proc/' + path.slice(5) : path);

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = { ...(options.headers as Record<string, string>) };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!(options.body instanceof FormData) && options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(procPath(path), { ...options, headers });
  if (res.status === 401 && path !== '/api/auth/login') {
    setToken(null);
    window.dispatchEvent(new Event('megah-unauthorized'));
  }
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const err = await res.json();
      msg = err.detail || err.error || msg;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) return res.json();
  return (await res.text()) as unknown as T;
}

export async function downloadWithAuth(path: string, filename: string) {
  const token = getToken();
  const res = await fetch(procPath(path), { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new Error(`Gagal mengunduh (${res.status})`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function formatIDR(val: number | null | undefined): string {
  if (val === null || val === undefined) return 'Terbatas';
  return 'Rp ' + Number(val).toLocaleString('id-ID', { maximumFractionDigits: 0 });
}

export function formatNum(val: number | null | undefined): string {
  if (val === null || val === undefined) return '-';
  return Number(val).toLocaleString('id-ID', { maximumFractionDigits: 3 });
}

export function statusBadge(status: string): string {
  const s = (status || '').toLowerCase();
  if (['approved', 'released', 'fully received', 'posted', 'lulus', 'awarded', 'matched', 'allocated', 'active', 'ok'].some((k) => s.includes(k))) {
    return 'bg-emerald-100 text-emerald-700';
  }
  if (['pending', 'partially', 'inspected', 'near_deadline', 'sent', 'quoted', 'verified', 'perlu'].some((k) => s.includes(k))) {
    return 'bg-amber-100 text-amber-800';
  }
  if (['rejected', 'tidak lulus', 'late', 'cancelled', 'discrepancy', 'inactive', 'open'].some((k) => s.includes(k))) {
    return 'bg-red-100 text-red-700';
  }
  return 'bg-slate-100 text-slate-700';
}
