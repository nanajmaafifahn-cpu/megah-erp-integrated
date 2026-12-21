/* SOM – Sales Order Management: sales document checks, confirmation, billing, memos, POS */
function checkSO(so) {
  const k = kindOf(so), net = soTotal(so), c = cust(so.cust), issues = [];
  if (!so.lines.length) issues.push({lvl: 'b', msg: `${KIND[k]} has no item lines yet.`});
  if (k === 'INQ') return issues;
  so.lines.forEach((l, i) => { if (!l.serial) issues.push({lvl: 'b', msg: `Line ${i + 1}: ${item(l.item).name} is out of stock. Only FG in stock can be sold (make to stock); Production Planning replenishes the stock.`}); });
  const maxD = Math.max(0, ...so.lines.map(l => effDisc(l, so.pl)));
  if (maxD > D.rules.maxDisc) issues.push({lvl: 'w', appr: true, msg: `Discount ${maxD}% below the list price (line discount and manual price changes) exceeds the ${D.rules.maxDisc}% limit: supervisor approval required.`});
  if (net > D.rules.maxNoApproval) issues.push({lvl: 'w', appr: true, msg: `Net value ${rp(net)} exceeds the ${rp(D.rules.maxNoApproval)} limit: supervisor approval required.`});
  if (c.limit > 0) {
    const open = arOpen(so.cust), g = soGross(so);
    if (open + g > c.limit) issues.push(D.rules.creditBlock
      ? {lvl: 'w', appr: true, msg: `Credit block: outstanding AR ${rp(open)} + order ${rp(g)} incl. PPN > limit ${rp(c.limit)}. The supervisor must release the order.`}
      : {lvl: 'w', msg: `Credit limit warning: outstanding AR ${rp(open)} + order ${rp(g)} incl. PPN > limit ${rp(c.limit)}.`});
  }
  if (so.reqDate && so.reqDate < ds(today()) && ['Draft', 'Quotation Sent', 'Rejected'].includes(so.state)) issues.push({lvl: 'w', msg: 'The requested delivery date is in the past.'});
  return issues;
}

// copy a preceding document (inquiry > quotation > sales order) into a new one with its own number
function copyDoc(src, kind, at) {
  const n = JSON.parse(JSON.stringify(src));
  Object.assign(n, {id: nextNo(...KNUM[kind]), kind, ref: src.id, date: ds(at0(at)), user: role().name, state: 'Draft', approvedBy: ''});
  if (kind === 'QUO') n.validTo = ds(addDays(at0(at), 14)); else delete n.validTo;
  delete n.confirmed;
  n.lines = n.lines.map(l => {
    delete l.do; delete l.inv;
    if (l.serial) { const s = ser(l.serial); if (!s || s.status !== 'Available') { const alt = D.serials.find(x => x.item === l.item && x.status === 'Available' && !n.lines.some(y => y.serial === x.id) && SALE_LOCS.includes(x.loc)); if (alt) { l.serial = alt.id; l.berat = alt.berat; } else { l.serial = ''; } } }
    return l;
  });
  D.sos.push(n); log(n.id, `${KIND[kind]} created with reference to ${KIND[kindOf(src)]} ${src.id}`); log(src.id, `${KIND[kind]} ${n.id} created from this document`);
  return n;
}

// run the SAP checks on a sales order: blocking errors, approval / credit block, or confirm
function submitSO(so) {
  const iss = checkSO(so);
  if (iss.some(i => i.lvl === 'b')) { toast(iss.find(i => i.lvl === 'b').msg, true); return false; }
  if (iss.some(i => i.appr)) { so.state = 'Pending Approval'; log(so.id, 'Submitted for approval: ' + iss.filter(i => i.appr).map(i => i.msg).join(' ')); toast('Supervisor approval required: SO added to the approval queue'); return true; }
  confirmSO(so); return true;
}

function confirmSO(so, silent, at) {
  // reserve the FG serials; stock that drops below the minimum is replenished by Production Planning (make to stock)
  so.lines.forEach(l => { const s = ser(l.serial); s.status = 'Reserved'; s.ref = so.id; });
  [...new Set(so.lines.map(l => l.item))].forEach(it => { const p = reorderCheck(it, at); if (p) log(so.id, `${item(it).name} below minimum stock after this order: production request ${p.id} sent to PPIC`); });
  so.state = 'Sales Order'; so.confirmed = Date.now();
  log(so.id, `Sales order confirmed; stock reserved; confirmed delivery date ${fmtD(confDate(so))}`, so.lines.filter(l => l.serial).map(l => l.serial));
  if (D.rules.autoDlv && openLines(so).length) createDelivery({type: 'Standard', cust: so.cust, shipPt: so.shipPt, refs: openLines(so), at}, true);
  if (!silent) toast(`${so.id} confirmed`);
}

// billing document with reference to one or more deliveries of the same customer (collective billing)
function createInvoice(dos, at, silent) {
  const a = at0(at), c = cust(dos[0].cust), lines = [];
  dos.forEach(d => d.lines.forEach(dl => { const so = doc(dl.so), l = so.lines[dl.li], lc = lineCalc(l, so.pl); lines.push({item: l.item, serial: l.serial, so: so.id, do: d.id, base: Math.round(lc.base), sub: Math.round(lc.sub)}); }));
  const base = lines.reduce((x, l) => x + l.base, 0), net = lines.reduce((x, l) => x + l.sub, 0), tax = taxOf(net);
  const sos = [...new Set(lines.map(l => l.so))];
  const inv = {id: nextNo('inv', 'INV'), kind: 'INV', so: sos[0], sos, dos: dos.map(d => d.id), pos: '', cust: c.id, date: ds(a), due: ds(addDays(a, soTerm(doc(sos[0])))), base, disc: base - net, net, tax, total: net + tax, paid: 0, credit: 0, state: 'Unpaid', lines};
  D.invoices.push(inv);
  dos.forEach(d => d.inv = inv.id);
  lines.forEach(l => { const so = doc(l.so), sl = so.lines.find(x => x.serial === l.serial); if (sl) sl.inv = inv.id; });
  post(inv.id, a, `Billing ${inv.id} – ${c.name}`, [{acc: '1200', dr: inv.total}, {acc: '4150', dr: inv.disc}, {acc: '4100', cr: base}, {acc: '2110', cr: tax}]);
  log(inv.id, `Created with reference to ${inv.dos.join(', ')}; net ${rp(net)} + PPN ${rp(tax)}; posted to accounting`);
  sos.forEach(s => log(s, `Invoice ${inv.id} created; AR increased by ${rp(inv.total)}`));
  if (!silent) toast(`${inv.id} created and posted`);
  return inv;
}
// split deliveries into billing documents: one per delivery, or collective per customer (an invoice split when customers differ)
function runBilling(dos, collective) {
  if (!collective) return dos.map(d => createInvoice([d], null, true));
  const g = {}; dos.forEach(d => (g[d.cust] = g[d.cust] || []).push(d));
  return Object.values(g).map(ds_ => createInvoice(ds_, null, true));
}

// cancel a billing document: reverse its accounting document and return the deliveries to the billing due list
function cancelInvoice(inv) {
  inv.state = 'Cancelled'; inv.cancelDoc = nextNo('canc', 'CANC'); inv.cancelled = ds(today());
  D.journals.filter(j => j.ref === inv.id).forEach(j => post(inv.cancelDoc, null, `Reversal of ${j.id} (${inv.id} cancelled)`, j.lines.map(l => ({acc: l.acc, dr: l.cr, cr: l.dr}))));
  (inv.dos || []).forEach(id => { const d = dlv(id); if (d && d.inv === inv.id) d.inv = ''; });
  inv.lines.forEach(l => { const so = doc(l.so); const sl = so && so.lines.find(x => x.serial === l.serial); if (sl && sl.inv === inv.id) sl.inv = ''; });
  log(inv.id, `Cancelled by ${inv.cancelDoc}; accounting document reversed`); (inv.sos || []).forEach(s => log(s, `Invoice ${inv.id} cancelled; deliveries back in the billing due list`));
}

// credit memo: returns or price allowance on selected invoice lines
function creditMemo(inv, idx, pct, reason, restock, at, silent) {
  const lines = idx.map(k => { const l = inv.lines[k]; return {item: l.item, serial: l.serial, desc: l.desc || '', sub: Math.round(l.sub * pct / 100)}; });
  const net = lines.reduce((a, l) => a + l.sub, 0), tax = taxOf(net);
  const cm = {id: nextNo('cm', 'CM'), kind: 'CM', inv: inv.id, cust: inv.cust, date: ds(at0(at)), reason, pct, restock, lines, net, tax, total: net + tax};
  idx.forEach(k => inv.lines[k].cm = cm.id);
  D.memos.push(cm); inv.credit = (inv.credit || 0) + cm.total; setInvState(inv);
  post(cm.id, at, `Credit memo ${cm.id} for ${inv.id}: ${reason}`, [{acc: '4160', dr: net}, {acc: '2110', dr: tax}, {acc: '1200', cr: cm.total}]);
  if (restock) {
    const ss = lines.map(l => ser(l.serial)).filter(Boolean), v = ss.reduce((a, s) => a + costOf(s), 0);
    ss.forEach(s => { s.status = 'Available'; s.loc = 'WFG'; s.ref = ''; });
    post(cm.id, at, `Returned goods back to stock (${cm.id})`, [{acc: '1310', dr: v}, {acc: '5100', cr: v}]);
    log(cm.id, `Returned goods back in the FG warehouse: ${ss.map(s => s.id).join(', ')}`, ss.map(s => s.id));
  }
  log(cm.id, `Credit memo for ${inv.id}: ${reason}; ${rp(cm.total)} incl. PPN`); log(inv.id, `Credit memo ${cm.id} issued (${rp(cm.total)})`);
  if (inv.so) log(inv.so, `Credit memo ${cm.id} issued for ${inv.id}`);
  if (!silent) toast(`${cm.id} posted; AR reduced by ${rp(cm.total)}`);
  return cm;
}
// debit memo: an additional charge billed with reference to an invoice
function debitMemo(inv, net, desc) {
  net = Math.round(+net || 0); const tax = taxOf(net), c = cust(inv.cust);
  const dm = {id: nextNo('dm', 'DM'), kind: 'DM', ref: inv.id, so: inv.so, sos: inv.sos || [], dos: [], pos: '', cust: inv.cust, date: ds(today()), due: ds(addDays(today(), c.termin || 0)), base: net, disc: 0, net, tax, total: net + tax, paid: 0, credit: 0, state: 'Unpaid', lines: [{item: '', serial: '', desc, base: net, sub: net}]};
  D.invoices.push(dm);
  post(dm.id, null, `Debit memo ${dm.id} for ${inv.id}: ${desc}`, [{acc: '1200', dr: dm.total}, {acc: '4100', cr: net}, {acc: '2110', cr: tax}]);
  log(dm.id, `Debit memo with reference to ${inv.id}: ${desc}`); log(inv.id, `Debit memo ${dm.id} issued (${rp(dm.total)})`);
  if (inv.so) log(inv.so, `Debit memo ${dm.id} issued`);
  return dm;
}

function posCheckout(o, silent) {
  const pl = plFor(o.cust).id, at = o.date || new Date();
  const lines = o.lines.map(l => { const lc = lineCalc({item: l.item, berat: l.berat, qty: 1, disc: l.disc}, pl); return {...l, base: Math.round(lc.base), sub: Math.round(lc.sub)}; });
  const base = lines.reduce((a, l) => a + l.base, 0), net = lines.reduce((a, l) => a + l.sub, 0), tax = taxOf(net), total = net + tax;
  const p = {id: nextNo('pos', `POS-${o.branch}`), branch: o.branch, loc: o.loc, cust: o.cust, date: ds(at), t: +at, method: o.method, net, tax, total, lines, session: o.sessionId};
  D.posOrders.push(p);
  // goods issue straight from the display stock
  const gi = {id: nextNo('gi', 'GI'), do: '', pos: p.id, cust: o.cust, date: p.date, lines: lines.map(l => ({serial: l.serial, item: l.item, cost: costOf(ser(l.serial))}))};
  gi.value = gi.lines.reduce((a, l) => a + l.cost, 0); D.gis.push(gi); p.gi = gi.id;
  lines.forEach(l => { const s = ser(l.serial); s.status = 'Sold'; s.loc = 'CUST'; s.ref = p.id; });
  post(gi.id, at, `Goods issue for ${p.id}`, [{acc: '5100', dr: gi.value}, {acc: '1310', cr: gi.value}]);
  const kredit = o.method === 'Credit';
  const inv = {id: nextNo('inv', 'INV'), kind: 'INV', so: '', sos: [], dos: [], pos: p.id, cust: o.cust, date: p.date, due: ds(addDays(at, kredit ? cust(o.cust).termin : 0)), base, disc: base - net, net, tax, total, paid: 0, credit: 0, state: 'Unpaid', lines: lines.map(l => ({item: l.item, serial: l.serial, base: l.base, sub: l.sub}))};
  D.invoices.push(inv);
  post(inv.id, at, `POS billing ${inv.id}`, [{acc: '1200', dr: total}, {acc: '4150', dr: base - net}, {acc: '4100', cr: base}, {acc: '2110', cr: tax}]);
  log(p.id, `POS sale at ${br(o.branch).name}: ${lines.length} item(s), ${rp(total)} incl. PPN (${o.method}); goods issue ${gi.id}`, lines.map(l => l.serial));
  log(inv.id, `Automatic invoice from ${p.id}`);
  if (!kredit) payInvoice(inv, total, o.method, true, at);
  if (o.sessionId) { const s = D.sessions.find(x => x.id === o.sessionId); if (s) { s.sales += total; if (o.method === 'Cash') s.cash += total; } }
  [...new Set(lines.map(l => l.item))].forEach(it => reorderCheck(it, at));
  return p;
}
