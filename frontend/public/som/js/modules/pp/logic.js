/* PP – Production Planning: make-to-stock replenishment, production requests, SPK
   Integrated version: FG stock belongs to MM. A completed production request is received by the server into MM
   as a new FG lot in the main warehouse (GR_FG); its pcs then appear here as sellable serials (see integration/mm-bridge.js). */
// FG is produced ahead for stock; Production Planning refills each product up to its minimum stock level
const availQty = it => D.serials.filter(s => s.item === it && s.status === 'Available').length;
const resQty = it => D.serials.filter(s => s.item === it && s.status === 'Reserved').length;
// open supply: production requests plus PP planned / production orders that are not linked to a request
const openProd = it => D.prs.filter(p => p.item === it && ['Requested', 'In Production'].includes(p.state)).reduce((a, p) => a + p.qty, 0)
  + (D.pp ? D.pp.orders.filter(o => o.item === it && !o.pr && !o.gr && o.status !== 'TECO').reduce((a, o) => a + o.qty, 0) + D.pp.plos.filter(x => x.item === it && !x.pr).reduce((a, x) => a + x.qty, 0) : 0);
const minOf = it => +(item(it).min ?? 4);
const belowMin = it => availQty(it) < minOf(it);
const suggestQty = it => Math.max(1, minOf(it) * 2 - availQty(it) - openProd(it));
function createProdReq(it, qty, reason, at) {
  const p = {id: nextNo('pr', 'PP'), item: it, qty: Math.max(1, Math.round(+qty || 0)), reason, date: ds(at0(at)), need: ds(addDays(at0(at), 14)), state: 'Requested', spk: '', serials: []};
  D.prs.push(p); log(p.id, `Production request for stock: ${p.qty} × ${item(it).name} (${reason})`); return p;
}
// reorder point: available + already planned below the minimum creates a request
function reorderCheck(it, at) { if (availQty(it) + openProd(it) < minOf(it)) return createProdReq(it, suggestQty(it), 'Reorder point', at); }
// Issue SPK: the production request becomes a PP production order (routing, BOM, SPK); see modules/pp/planning.js
function startProduction(p, at) {
  ensurePP();
  const o = createOrder(p.item, p.qty, p.need, 1, p);
  log(p.id, `Production order ${o.id} (SPK ${o.spk}) created for this request`);
  return o;
}
function finishProduction(p) {
  const sp = D.spks.find(x => x.id === p.spk); if (sp) sp.status = 'Done';
  p.state = 'Production Done'; log(p.id, `${p.qty} FG received from QC into the MM main warehouse as a new FG lot (${p.spk})`);
}
