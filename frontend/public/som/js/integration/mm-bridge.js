/* Integration: SOM <-> shared backend <-> MM (teammate's Materials Management module)
   - SOM data (D) is stored on the server (/api/som), in the same database as the MM data, instead of localStorage.
   - FG stock belongs to MM: the server mirrors every pcs of an MM finished-goods lot as one SOM serial (serial = LOT/nn).
   - When SOM posts a goods issue (delivery or POS) the server books it on the MM lot (movement SALES_OUT);
     a return on a credit memo books SALES_RETURN; reserved serials are flagged on the lot (reserved_pcs). */
const API = '/api/som';
const QS = new URLSearchParams(location.search), EMBED = QS.has('embed');
if (EMBED) document.documentElement.classList.add('embed');
const SYNC = {rev: 0, last: '', busy: null, again: false};

async function api(method, path, body) {
  const r = await fetch(API + path, {method, headers: body ? {'Content-Type': 'application/json'} : {}, body: typeof body === 'string' ? body : body ? JSON.stringify(body) : undefined});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || `Server error ${r.status}`), {code: r.status});
  return j;
}
const adopt = j => { D = j.som; SYNC.rev = j.rev; SYNC.last = JSON.stringify(D); };

// load the latest SOM data (with FG serials re-synced from the MM lots); first run builds the starting data
async function refresh() {
  const j = await api('GET', '/state');
  if (!j.som) return initSom();
  adopt(j);
}
async function initSom() {
  D = seed();
  let j;
  try { j = await api('POST', '/init', {som: D}); } catch (e) { if (e.code === 409) return refresh(); throw e; }
  adopt(j);
  seedCompleted();
  await saveNow();
}
// reset the shared database (MM opening stock + SOM starting data with 30 completed orders)
async function resetAll() { await api('POST', '/reset'); await initSom(); }

// render() calls save(): only real changes are sent, one request at a time, always the latest data
function save() {
  if (!D) return;
  const body = JSON.stringify(D);
  if (body === SYNC.last) return;
  if (SYNC.busy) { SYNC.again = true; return; }
  SYNC.busy = push(body).finally(() => { SYNC.busy = null; if (SYNC.again) { SYNC.again = false; save(); } });
}
async function push(body) {
  try {
    const j = await api('PUT', '/state', `{"rev":${SYNC.rev},"som":${body}}`);
    SYNC.rev = j.rev; SYNC.last = body;
  } catch (e) {
    toast(e.code === 409 ? `${e.message} The latest data has been loaded.` : `Not saved: ${e.message}`, true);
    if (e.code === 409) { await refresh(); render(); }
  }
}
async function saveNow() { save(); while (SYNC.busy) await SYNC.busy; }

// FG stock levels (the minimum stock comes from the MM material master)
const availQty = it => D.serials.filter(s => s.item === it && s.status === 'Available').length;
const minOf = it => +(item(it).min ?? 4);
const belowMin = it => availQty(it) < minOf(it);
// Production Planning is a teammate module that has not been connected yet: SOM sends no replenishment request
function reorderCheck() { return null; }
// POS sells from the marketing stock of its branch; MM keeps one marketing location (CABANG_MARKETING) for all branches
const posLoc = b => D.locations.find(x => x.branch === b && x.type === 'Marketing') || D.locations.find(x => x.type === 'Marketing' && x.branch === '*');

// embedded in the ERP shell (React): the shell signs in, passes the role and opens SOM pages through messages
function startEmbedded() {
  const r = QS.get('role');
  state.role = ROLES.some(x => x.id === r) ? r : 'sales';
  document.body.classList.remove('out'); $('#uname').textContent = role().name;
  const v = QS.get('view');
  go(state.view !== 'dashboard' && can(state.view) ? state.view : v && can(v) ? v : HOME[state.role] || 'dashboard', state.id);
}
window.addEventListener('message', async e => {
  if (!EMBED || e.origin !== location.origin || !e.data || e.data.type !== 'som-go') return;
  if (ROLES.some(x => x.id === e.data.role)) state.role = e.data.role;
  $('#uname').textContent = role().name;
  if (SYNC.busy) await SYNC.busy;
  try { await refresh(); } catch (err) { toast(err.message, true); }
  closeModal(); go(e.data.view || HOME[state.role] || 'dashboard');
});
// tell the shell which menu item is open, so its sidebar follows links inside SOM
function tellShell() {
  if (!EMBED || parent === window) return;
  const v = state.view === 'so' ? KLIST[kindOf(curSO())] : VSUB[state.view] || state.view;
  parent.postMessage({type: 'som-view', view: v}, location.origin);
}
