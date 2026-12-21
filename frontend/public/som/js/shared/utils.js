/* Shared: DOM, formatting, date helpers and on-demand library loading */
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rp = n => 'Rp ' + Math.round(n || 0).toLocaleString('en-US');
const gr = n => (+n || 0).toLocaleString('en-US', {maximumFractionDigits: 2}) + ' g';
const pad = (n, l = 4) => String(n).padStart(l, '0');
const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const ds = d => { d = new Date(d); return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`; };
const fmtD = d => new Date(d).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'});
const fmtT = d => new Date(d).toLocaleString('en-GB', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'});
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const toast = (m, err) => { const t = $('#toast'); t.textContent = m; t.className = 'on' + (err ? ' err' : ''); clearTimeout(t._h); t._h = setTimeout(() => t.className = '', 3200); };
const LIBS = {};
const lib = src => LIBS[src] || (LIBS[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = () => res(); s.onerror = () => { delete LIBS[src]; s.remove(); rej(new Error('Could not load the library: an internet connection is needed')); }; document.head.appendChild(s); }));
const dl = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
const dataBlob = u => { const [h, b] = u.split(','); const bin = atob(b); const arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i); return new Blob([arr], {type: h.slice(5, h.indexOf(';'))}); };
