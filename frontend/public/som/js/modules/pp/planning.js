/* PP – Production Planning: demand, MRP, scheduling, capacity planning and production orders
   Flow: sales orders / forecast (PIR) / minimum stock -> MRP -> planned orders + purchase requisitions
   -> capacity check & leveling -> production order (SPK) -> release (MM SPK) -> goods issue in MM (MIGO)
   -> confirmation per operation (weight in/out, shrinkage) -> goods receipt FG into MM -> TECO. */

const PRIO = {1: 'High', 2: 'Normal', 3: 'Low'};
const OSTAT = {HOLD: 'Waiting for shrinkage approval', CRTD: 'Created', REL: 'Released', PCNF: 'Partially confirmed', CNF: 'Confirmed', DLV: 'Delivered (GR)', TECO: 'Technically completed'};
const ppTag = s => `<span class="tag ${({HOLD: 'b', CRTD: 'w', REL: 'i', PCNF: 'w', CNF: 'ok', DLV: 'ok', TECO: '', Open: 'w', 'Sent to MM': 'i', 'PO created': 'ok', Firm: 'i', Planned: ''})[s] ?? ''}" title="${esc(OSTAT[s] || s)}">${esc(s)}</span>`;

// ---------- scheduling: working days (Mon–Sat), operation duration from the routing and the work-center capacity
const isWork = d => new Date(d).getDay() !== 0;
const nextWork = d => { let x = new Date(d); while (!isWork(x)) x = addDays(x, 1); return x; };
const addWork = (d, n) => { let x = nextWork(d); while (n > 0) { x = addDays(x, 1); if (isWork(x)) n--; } return x; };
const subWork = (d, n) => { let x = new Date(d); while (!isWork(x)) x = addDays(x, -1); while (n > 0) { x = addDays(x, -1); if (isWork(x)) n--; } return x; };
const opMinutes = (op, qty) => (+op.setup || 0) + (+op.run || 0) * qty;
const opDays = (op, qty) => Math.max(1, Math.ceil(opMinutes(op, qty) / wcMinPerDay(op.wc)));
const leadDays = (it, qty) => routingFor(it).ops.reduce((a, op) => a + opDays(op, qty), 0);

// forward scheduling from a start date: every operation starts the working day after the previous one ends
function scheduleFwd(o, start) {
  let d = nextWork(start < today() ? today() : start);
  o.ops.forEach(op => { const n = opDays(op, o.qty); op.start = ds(d); op.finish = ds(addWork(d, n - 1)); d = addWork(d, n); });
  o.start = o.ops[0].start; o.finish = o.ops[o.ops.length - 1].finish;
  o.late = !!o.need && o.finish > o.need;
  return o;
}
// backward scheduling from the requirement date (MRP), forward from today when that start is already past
function scheduleBack(o) {
  const n = o.ops.reduce((a, op) => a + opDays(op, o.qty), 0);
  return scheduleFwd(o, subWork(new Date(o.need), n - 1));
}
const opsOf = it => routingFor(it).ops.map(op => ({...op, conf: null}));
const compsOf = (it, qty) => (bomFor(it) || {comps: []}).comps.map(c => ({mat: c.mat, qty: Math.round(c.qty * (1 + (+c.scrap || 0) / 100) * qty * 1000) / 1000}));

// ---------- demand
const availFG = it => D.serials.filter(s => s.item === it && s.status === 'Available').length;
const soDemand = it => D.sos.filter(s => kindOf(s) === 'SO' && !['Done', 'Cancelled', 'Rejected'].includes(s.state)).reduce((a, s) => a + s.lines.filter(l => l.item === it && !l.do).length, 0);
const pirIn = (it, months) => D.pp.pirs.filter(p => p.item === it && months.includes(p.month)).reduce((a, p) => a + (+p.qty || 0), 0);
const horizon = () => [monthKey(today()), monthKey(addDays(today(), 31))];
const openOrders = it => D.pp.orders.filter(o => o.item === it && !['DLV', 'TECO'].includes(o.status));
const legacyOpen = it => D.prs.filter(p => p.item === it && ['Requested', 'In Production'].includes(p.state) && !p.ppOrder && !p.plo);
const supplyOf = it => openOrders(it).reduce((a, o) => a + o.qty, 0) + legacyOpen(it).reduce((a, p) => a + p.qty, 0) + D.pp.plos.filter(p => p.item === it && p.firm).reduce((a, p) => a + p.qty, 0);

// ---------- MRP run (regenerative): FG net requirements -> planned orders; BOM explosion -> purchase requisitions
function runMRP() {
  const pp = ensurePP(), months = horizon(), res = {plos: 0, preqs: 0, items: []};
  pp.plos = pp.plos.filter(p => p.firm);
  pp.preqs = pp.preqs.filter(r => r.state !== 'Open');
  // production requests created automatically by SOM (stock below minimum after a sale) become firm planned orders
  D.prs.filter(r => r.state === 'Requested' && !r.ppOrder && !pp.plos.some(x => x.pr === r.id)).forEach(r => {
    const p = {id: nextNo('plo', 'PLO'), item: r.item, qty: r.qty, need: r.need, prio: 1, firm: true, pr: r.id, src: `Production request ${r.id} (SOM)`, ops: opsOf(r.item)};
    scheduleBack(p); pp.plos.push(p); r.plo = p.id; res.plos++;
  });
  for (const it of D.items) {
    const stock = availFG(it.id), safety = +it.min || 0, pir = pirIn(it.id, months), sup = supplyOf(it.id);
    // requirement = forecast in the horizon + safety (minimum) stock; sales orders are covered by reserved serials
    const net = Math.max(0, pir + safety - stock - sup);
    res.items.push({item: it.id, stock, safety, pir, sup, net});
    if (!net) continue;
    const m = months.find(k => pirIn(it.id, [k]) > 0) || months[0];
    const need = ds(Math.max(+addDays(today(), 7), +monthEnd(m)));
    const p = {id: nextNo('plo', 'PLO'), item: it.id, qty: net, need, prio: stock < safety ? 1 : 2, firm: false, src: stock < safety ? 'Below safety stock' : 'Forecast (PIR)', ops: opsOf(it.id)};
    scheduleBack(p); pp.plos.push(p); res.plos++;
  }
  // dependent requirements of planned orders and of production orders whose material has not been issued yet
  const gross = {};
  const add = (it, qty, date) => compsOf(it, qty).forEach(c => { const g = gross[c.mat] || (gross[c.mat] = {qty: 0, date}); g.qty += c.qty; if (date < g.date) g.date = date; });
  pp.plos.forEach(p => add(p.item, p.qty, p.start));
  pp.orders.filter(o => ['CRTD', 'REL'].includes(o.status) && !issuedToSpk(o.spk)).forEach(o => add(o.item, o.qty, o.start));
  for (const [code, g] of Object.entries(gross)) {
    const m = mat(code), avail = matStock(code) + matOpenPO(code) + pp.preqs.filter(r => r.mat === code && r.state !== 'PO created').reduce((a, r) => a + r.qty, 0);
    const short = g.qty - avail;
    if (short <= 0.0001) continue;
    // round up to the purchase unit (bar / pcs) from the MM material master
    const conv = +m.conversion_rate || 0, qty = conv > 0 && m.base_uom === 'Gram' ? Math.ceil(short / conv) * conv : Math.ceil(short * 100) / 100;
    pp.preqs.push({id: nextNo('preq', 'PR'), mat: code, qty: Math.round(qty * 100) / 100, uom: m.base_uom, need: ds(subWork(new Date(g.date), 1)), state: 'Open', po: ''});
    res.preqs++;
  }
  pp.mrp = {at: Date.now(), plos: res.plos, preqs: res.preqs, user: role().name, items: res.items, mmLoaded: !MMX.err && MMX.at > 0};
  log('MRP', `MRP run: ${res.plos} planned order(s), ${res.preqs} purchase requisition(s)`);
  return res;
}

// ---------- planned order -> production order (SPK)
function convertPlo(p, req) {
  const pp = D.pp, n = pp.orders.length + 1, d = today();
  req = req || (p.pr && D.prs.find(r => r.id === p.pr));
  const o = {id: `PO${String(d.getFullYear()).slice(2)}${pad(n, 5)}`, spk: `SPK-PP-${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1, 2)}-${pad(n, 3)}`,
    item: p.item, qty: p.qty, need: p.need, prio: p.prio, status: 'CRTD', created: ds(d), plo: p.id, src: p.src,
    ops: p.ops.map(op => ({...op, conf: null})), comps: compsOf(p.item, p.qty), gr: null, mmSpk: false};
  scheduleFwd(o, new Date(p.start));
  if (req) { o.pr = req.id; req.ppOrder = o.id; req.state = 'In Production'; req.spk = o.spk; delete req.plo; }
  pp.orders.push(o); pp.plos = pp.plos.filter(x => x !== p);
  log(o.id, `Production order ${o.id} (${o.spk}) created from ${p.id}: ${o.qty} × ${item(o.item).name}`);
  return o;
}
// manual production order (e.g. a customer request) for a product and quantity
function createOrder(it, qty, need, prio, req) {
  const p = {id: 'manual', item: it, qty: Math.max(1, Math.round(+qty || 1)), need: need || ds(addDays(today(), 14)), prio: +prio || 2, src: req ? `Production request ${req.id} (SOM)` : 'Manual (PPIC)', ops: opsOf(it)};
  scheduleBack(p); return convertPlo(p, req);
}
// QC failed: a rework order takes the failed pcs back through finishing, polishing and QC (no new material)
function createRework(o, qty, grams) {
  const pp = D.pp, n = pp.orders.length + 1, d = today();
  const ops = routingFor(o.item).ops.filter(op => ['WC-FIN', 'WC-POL', 'WC-QC'].includes(op.wc)).map((op, i) => ({...op, no: pad((i + 1) * 10, 4), desc: 'Rework: ' + op.desc, setup: Math.round(op.setup / 2), conf: null}));
  const r = {id: `PO${String(d.getFullYear()).slice(2)}${pad(n, 5)}`, spk: `SPK-RW-${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1, 2)}-${pad(n, 3)}`,
    item: o.item, qty, need: o.need, prio: 1, status: 'REL', released: ds(d), created: ds(d), src: `Rework of ${o.id} (QC failed)`, rework: true, parent: o.id,
    wStart: Math.round(grams * 1000) / 1000, ops, comps: [], gr: null, mmSpk: false};
  scheduleFwd(r, d); pp.orders.push(r); o.reworkOrders = [...(o.reworkOrders || []), r.id];
  log(o.id, `QC failed for ${qty} pcs: rework order ${r.id} created`); log(r.id, `Rework order for ${qty} pcs (${gr(grams)}) from ${o.id}`);
  return r;
}

// release: availability check of every component against the MM vault stock (missing-parts check)
function missingParts(o) {
  return o.comps.map(c => ({...c, avail: matStock(c.mat) + issuedToSpk(o.spk, c.mat)})).filter(c => c.avail + 0.0001 < c.qty);
}
function releaseOrder(o) {
  o.status = 'REL'; o.released = ds(today());
  log(o.id, `Released: ${o.spk} sent to MM, the warehouse issues the materials to this SPK (MIGO, GI to SPK)`);
}

// confirmation of one operation: good qty, rework qty, weight in/out (g), actual minutes
function confirmOp(o, i, c) {
  const op = o.ops[i];
  op.conf = {good: +c.good, rework: +c.rework || 0, wIn: +c.wIn, wOut: +c.wOut, loss: Math.round((+c.wIn - +c.wOut) * 1000) / 1000, min: +c.min || 0, at: Date.now(), user: role().name, note: c.note || ''};
  const done = o.ops.filter(x => x.conf).length;
  o.status = done === o.ops.length ? 'CNF' : 'PCNF';
  log(o.id, `Operation ${op.no} ${op.desc} confirmed: ${op.conf.good} pcs good, ${op.conf.rework} rework, ${gr(op.conf.wIn)} in / ${gr(op.conf.wOut)} out, shrinkage ${gr(op.conf.loss)}`);
  // shrinkage control: above the tolerance per operation the order waits for the supervisor's approval
  const pct = op.conf.wIn ? op.conf.loss / op.conf.wIn * 100 : 0;
  if (pct > +D.pp.tol) { op.conf.hold = true; o.hold = true; log(o.id, `Shrinkage ${pct.toFixed(2)}% at ${op.no} is above the tolerance of ${D.pp.tol}%: waiting for supervisor approval`); }
  // final QC: failed pcs go to a rework order, their weight is split off pro rata
  if (op.wc === 'WC-QC' && op.conf.rework > 0) {
    const tot = op.conf.good + op.conf.rework, rg = tot ? op.conf.wOut * op.conf.rework / tot : 0;
    op.conf.wOut = Math.round((op.conf.wOut - rg) * 1000) / 1000;
    createRework(o, op.conf.rework, rg);
  }
}
function approveLoss(o) {
  o.ops.filter(op => op.conf && op.conf.hold && !op.conf.appr).forEach(op => { op.conf.appr = role().name; op.conf.apprAt = Date.now(); });
  o.hold = false; log(o.id, `Shrinkage approved by ${role().name}`);
}
const orderLoss = o => o.ops.reduce((a, op) => a + (op.conf ? op.conf.loss : 0), 0);
const lossPct = o => { const f = o.ops.find(op => op.conf); return f && f.conf.wIn ? orderLoss(o) / f.conf.wIn * 100 : 0; };
const lastConf = o => [...o.ops].reverse().find(op => op.conf);

// goods receipt FG: booked by the server into MM as a new FG lot (movement GR_FG) through a completed production request
function receiveFG(o) {
  const lc = lastConf(o), qty = lc ? lc.conf.good : o.qty, grams = lc ? lc.conf.wOut : 0;
  o.gr = {qty, grams, date: ds(today()), loss: Math.round(orderLoss(o) * 1000) / 1000};
  o.status = 'DLV';
  const req = o.pr && D.prs.find(r => r.id === o.pr);
  if (req) Object.assign(req, {qty, grams, susut: o.gr.loss, state: 'Production Done', spk: o.spk});
  else D.prs.push({id: o.id, item: o.item, qty, grams, susut: o.gr.loss, reason: o.rework ? `Rework order ${o.id}` : `Production order ${o.id}`, date: o.created, need: o.need, state: 'Production Done', spk: o.spk, serials: [], ppOrder: o.id});
  D.spks.push({id: o.spk, item: o.item, qty, status: 'Done', created: o.created, pr: o.id});
  log(o.id, `Goods receipt FG: ${qty} pcs (${gr(grams)}) into the MM main warehouse, total shrinkage ${gr(o.gr.loss)}`);
}
function tecoOrder(o) { o.status = 'TECO'; o.teco = ds(today()); log(o.id, 'Technically completed (TECO)'); }

// ---------- capacity: load per work center per week (minutes) from planned orders and open production orders
const weekStart = d => { const x = new Date(d); const k = (x.getDay() + 6) % 7; return ds(addDays(new Date(x.getFullYear(), x.getMonth(), x.getDate()), -k)); };
function capacityWeeks(n = 6) { const w0 = new Date(weekStart(today())); return Array.from({length: n}, (_, i) => ds(addDays(w0, i * 7))); }
const loadRows = () => [...D.pp.plos.map(p => ({doc: p, kind: 'PLO'})), ...D.pp.orders.filter(o => ['CRTD', 'REL', 'PCNF'].includes(o.status)).map(o => ({doc: o, kind: 'ORD'}))];
function capacityLoad(weeks) {
  const L = {};
  D.pp.wcs.forEach(w => { L[w.id] = {}; weeks.forEach(k => L[w.id][k] = 0); });
  loadRows().forEach(({doc}) => doc.ops.forEach(op => { if (op.conf) return; const k = weekStart(op.start); if (L[op.wc] && k in L[op.wc]) L[op.wc][k] += opMinutes(op, doc.qty); }));
  return L;
}
const weekCap = id => wcMinPerDay(id) * (+wc(id).days || 6);
// leveling: move the lowest-priority, not yet released orders out of overloaded weeks, one week at a time
function levelCapacity() {
  const weeks = capacityWeeks(10); let moves = 0;
  for (let guard = 0; guard < 60; guard++) {
    const L = capacityLoad(weeks);
    let hit = null;
    for (const w of D.pp.wcs) for (const k of weeks.slice(0, 6)) if (L[w.id][k] > weekCap(w.id) && !hit) hit = {wc: w.id, k};
    if (!hit) break;
    const cand = loadRows().filter(r => r.kind === 'PLO' || r.doc.status === 'CRTD').map(r => r.doc)
      .filter(d => d.ops.some(op => op.wc === hit.wc && weekStart(op.start) === hit.k))
      .sort((a, b) => b.prio - a.prio || (b.need || '').localeCompare(a.need || ''))[0];
    if (!cand) break;
    scheduleFwd(cand, addDays(new Date(cand.start), 7)); moves++;
    log(cand.id, `Capacity leveling: moved one week (${wc(hit.wc).name} overloaded in week of ${fmtD(hit.k)})`);
  }
  return moves;
}
