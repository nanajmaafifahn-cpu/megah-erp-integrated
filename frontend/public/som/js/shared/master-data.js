/* Shared: master data CRUD (customers, branches, sales organization…); FG products, materials and locations are maintained in MM */
// One engine for every master table: list rows with Edit / Delete, one modal form for create and update,
// and a delete that is refused while other documents still use the record.
const LOCTYPES = ['Production', 'Warehouse', 'Marketing'];
const usedBy = checks => checks.map(([n, k]) => k ? `${k} ${n}` : '').filter(Boolean).join(', ');
const MD = {
  customers: {label: 'customer', coll: () => D.customers, auto: ['C', 3], roles: ['sales', 'sup', 'fin'],
    fields: [['name', 'Name', 'text', 1], ['tipe', 'Type', ['Retail', 'Reseller']], ['addr', 'Address'], ['phone', 'Phone'], ['limit', 'Credit limit (Rp, 0 = cash)', 'number'], ['termin', 'Payment terms (days)', 'number'], ['branch', 'Home branch', () => D.branches.map(b => [b.id, b.name])]],
    fix: c => { c.dch = c.tipe === 'Reseller' ? '20' : '10'; },
    used: id => usedBy([['sales document(s)', D.sos.filter(s => s.cust === id).length], ['invoice(s)', D.invoices.filter(i => i.cust === id).length], ['POS sale(s)', D.posOrders.filter(p => p.cust === id).length], ['deliveries', D.dos.filter(d => d.cust === id).length]])},
  branches: {label: 'branch / sales office', coll: () => D.branches, roles: ['gudang', 'sup', 'fin'],
    fields: [['id', 'Code', 'text', 1], ['name', 'Name', 'text', 1]],
    used: id => usedBy([['location(s)', D.locations.filter(l => l.branch === id).length], ['shipping point(s)', D.shipPts.filter(p => p.branch === id).length], ['sales document(s)', D.sos.filter(s => s.branch === id).length], ['customer(s)', D.customers.filter(c => c.branch === id).length]])},
  sorg: {label: 'sales organization', coll: () => D.org.sorg, roles: ['sup', 'fin'],
    fields: [['id', 'Code', 'text', 1], ['name', 'Name', 'text', 1]], fix: s => { s.cc = D.org.cc.id; },
    used: id => usedBy([['sales document(s)', D.sos.filter(s => (s.sorg || '1000') === id).length]]) || (D.org.sorg.length < 2 ? 'the only sales organization' : '')},
  dch: {label: 'distribution channel', coll: () => D.org.dch, roles: ['sup', 'fin'],
    fields: [['id', 'Code', 'text', 1], ['name', 'Name', 'text', 1], ['pl', 'Pricelist', () => D.pricelists.map(p => [p.id, p.name])]],
    used: id => usedBy([['sales document(s)', D.sos.filter(s => s.dch === id).length], ['customer(s)', D.customers.filter(c => custDch(c.id) === id).length]])},
  div: {label: 'division', coll: () => D.org.div, roles: ['sup', 'fin'],
    fields: [['id', 'Code', 'text', 1], ['name', 'Name', 'text', 1]],
    used: id => usedBy([['sales document(s)', D.sos.filter(s => (s.div || '00') === id).length]])},
  shipPts: {label: 'shipping point', coll: () => D.shipPts, roles: ['sup', 'fin'],
    fields: [['id', 'Code', 'text', 1], ['name', 'Name', 'text', 1], ['branch', 'Branch', () => D.branches.map(b => [b.id, b.name])]],
    used: id => usedBy([['sales document(s)', D.sos.filter(s => s.shipPt === id).length], ['deliveries', D.dos.filter(d => d.shipPt === id).length]])},
  pricelists: {label: 'pricelist', coll: () => D.pricelists, roles: ['sup'],
    fields: [['id', 'Code', 'text', 1], ['name', 'Name', 'text', 1], ['tipe', 'Customer type', ['Retail', 'Reseller']]],
    fix: (p, isNew) => { if (isNew) p.g = {...D.pricelists[0].g}; },
    used: id => usedBy([['distribution channel(s)', D.org.dch.filter(d => plForDch(d.id) === id).length], ['sales document(s)', D.sos.filter(s => s.pl === id).length]])},
  company: {label: 'company code', coll: () => [D.org.cc], roles: ['sup', 'fin'], single: true,
    fields: [['id', 'Code', 'text', 1], ['name', 'Company name', 'text', 1], ['addr', 'Address'], ['phone', 'Phone'], ['email', 'Email'], ['npwp', 'NPWP (tax ID)'], ['cur', 'Currency', ['IDR']]]}};
const mdCan = m => MD[m].roles.includes(state.role);
const mdNew = (m, txt = '+ New') => mdCan(m) && !MD[m].single ? `<button class="btn p" data-act="md-new" data-md="${m}">${txt}</button>` : '';
const mdActs = (m, id) => mdCan(m) ? `<span class="racts"><button class="btn sm" data-act="md-edit" data-md="${m}" data-id="${esc(id)}">Edit</button>${MD[m].single ? '' : `<button class="btn sm d" data-act="md-del" data-md="${m}" data-id="${esc(id)}">Delete</button>`}</span>` : '';
// a list card for a master table: cols = [[header, row => html, right-aligned?]]
const mdTable = (m, cols, rows, title) => `<div class="card">${title ? `<div class="vh" style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px"><h3 style="font-size:16px;margin:0">${title}</h3>${mdNew(m, '+ Add')}</div>` : ''}<div class="scroll"><table><thead><tr>${cols.map(c => `<th${c[2] ? ' class="r"' : ''}>${c[0]}</th>`).join('')}${mdCan(m) ? '<th></th>' : ''}</tr></thead><tbody>
  ${(rows || MD[m].coll()).map(r => `<tr>${cols.map(c => `<td${c[2] ? ' class="r"' : ''}>${c[1](r)}</td>`).join('')}${mdCan(m) ? `<td class="r">${mdActs(m, r.id)}</td>` : ''}</tr>`).join('') || `<tr><td colspan="${cols.length + 1}" class="mut">No records yet.</td></tr>`}</tbody></table></div></div>`;
function mdForm(m, id, pre = {}) {
  const M = MD[m], r = id != null ? M.coll().find(x => x.id === id) : null, v = r || pre;
  const auto = M.auto && !r;
  const inp = ([k, lab, type = 'text', req, free]) => {
    if (k === 'id' && r) return `<div class="f"><label>${lab}</label><b>${esc(r.id)}</b><span class="small mut">codes cannot be changed</span></div>`;
    const val = v[k] ?? '', opts = typeof type === 'function' ? type() : Array.isArray(type) ? type.map(x => [x, x]) : null;
    const field = opts && !free ? `<select id="mf_${k}">${opts.map(([o, t]) => `<option value="${esc(o)}" ${String(o) === String(val) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`
      : opts ? `<input id="mf_${k}" list="mfl_${k}" value="${esc(val)}"><datalist id="mfl_${k}">${opts.map(([o]) => `<option value="${esc(o)}">`).join('')}</datalist>`
      : `<input id="mf_${k}" ${type === 'number' ? 'type="number" min="0" step="any"' : ''} value="${esc(val)}" ${req ? 'required' : ''}>`;
    return `<div class="f"><label for="mf_${k}">${lab}${req ? ' *' : ''}</label>${field}</div>`;
  };
  return `<h3>${r ? 'Edit' : 'New'} ${M.label}${r ? ' · ' + esc(r.id) : ''}</h3>${auto ? `<p class="small mut">The code is assigned automatically.</p>` : ''}
  <div class="fields" style="grid-template-columns:1fr">${M.fields.map(inp).join('')}</div>
  <div class="acts"><button class="btn g" data-act="md-save" data-md="${m}" data-id="${r ? esc(r.id) : ''}">Save</button><button class="btn" data-close="1">Cancel</button></div>`;
}
function mdSave(m, id) {
  const M = MD[m], C = M.coll(), r = id ? C.find(x => x.id === id) : null, o = {};
  for (const [k, lab, type, req] of M.fields) {
    if (k === 'id' && r) continue;
    const el = $('#mf_' + k); if (!el) continue;
    let val = el.value.trim();
    if (req && !val) { el.focus(); return toast(`${lab} is required`, true); }
    if (type === 'number') { val = +val || 0; if (val < 0) return toast(`${lab} cannot be negative`, true); }
    o[k] = val;
  }
  if (!r) {
    if (M.auto) { let n = C.length + 1; while (C.some(x => x.id === M.auto[0] + pad(n, M.auto[1]))) n++; o.id = M.auto[0] + pad(n, M.auto[1]); }
    if (C.some(x => String(x.id).toLowerCase() === String(o.id).toLowerCase())) return toast(`Code ${o.id} already exists`, true);
  }
  if (C.some(x => x !== r && x.name && o.name && x.name.toLowerCase() === o.name.toLowerCase())) return toast(`${o.name} already exists`, true);
  const rec = r || {}; Object.assign(rec, o); if (M.fix) M.fix(rec, !r); if (!r) C.push(rec);
  log(rec.id, `${M.label.charAt(0).toUpperCase() + M.label.slice(1)} ${r ? 'changed' : 'created'}`); save();
  return rec;
}
function mdDelete(m, id) {
  const M = MD[m], C = M.coll(), i = C.findIndex(x => x.id === id); if (i < 0) return;
  const u = M.used ? M.used(id) : '';
  if (u) return toast(`Cannot delete ${id}: still used by ${u}.`, true);
  C.splice(i, 1); log(id, `${M.label} deleted`); save(); toast(`${M.label.charAt(0).toUpperCase() + M.label.slice(1)} ${id} deleted`);
}
// sales document delete: only unreleased drafts that no later document refers to
const soDeletable = so => so && !so._new && sells() && ['Open', 'Draft', 'Rejected', 'Quotation Sent'].includes(so.state) && !D.sos.some(x => x.ref === so.id) && !so.lines.some(l => l.do || l.inv) && !D.proformas.some(p => p.so === so.id);
