/* Shared: starting data (the completed order history, sold from the MM finished-goods lots) */
// inquiry > quotation > sales order (> supervisor approval) > delivery > picking > goods issue > invoice > payment > done,
// every goods issue is booked on the MM lot by the server (movement SALES_OUT)
function seedCompleted(n = 30) {
  const saved = state.role, sales = ROLES.find(r => r.id === 'sales').name;
  const custs = ['C002', 'C003', 'C004', 'C005', 'C006', 'C001'];
  const avail = (it, used) => D.serials.find(s => s.item === it && s.status === 'Available' && SALE_LOCS.includes(s.loc) && !used.has(s.id));
  for (let k = 0; k < n; k++) {
    const days = 60 - 2 * k, d0 = addDays(today(), -days), c = custs[k % custs.length], cu = cust(c), b = cu.branch || 'HO', dch = custDch(c), logFrom = D.logs.length;
    const its = [D.items[k % D.items.length].id]; if (k % 3 === 0) its.push(D.items[(k * 7 + 3) % D.items.length].id);
    state.role = 'sales';
    // inquiry
    const used = new Set(), lines = [];
    its.forEach((it, j) => { const s = avail(it, used); if (s) { used.add(s.id); lines.push({item: it, serial: s.id, berat: s.berat, qty: 1, disc: (k + j) % 4 === 0 ? 2 : 0}); } });
    if (!lines.length) continue;
    const inq = {id: nextNo(...KNUM.INQ), kind: 'INQ', cust: c, branch: b, sorg: '1000', dch, div: '00', shipPt: shipFor(b), reqDate: ds(addDays(d0, D.rules.leadDays)), po: '', pl: plForDch(dch), date: ds(addDays(d0, -2)), user: sales, state: 'Open', lines, ref: '', approvedBy: '', note: 'Customer request by phone / WhatsApp'};
    D.sos.push(inq); log(inq.id, 'Inquiry created');
    // quotation > sent > sales order
    const quo = copyDoc(inq, 'QUO', addDays(d0, -1)); inq.state = 'Quoted'; quo.state = 'Quotation Sent'; log(quo.id, `Quotation sent to ${cu.name}`);
    const so = copyDoc(quo, 'SO', d0); quo.state = 'Ordered'; so.po = `PO-${c}-${pad(k + 1, 2)}`;
    const appr = checkSO(so).filter(i => i.appr);
    if (appr.length) { so.state = 'Pending Approval'; log(so.id, 'Submitted for approval: ' + appr.map(i => i.msg).join(' ')); so.approvedBy = ROLES.find(r => r.id === 'sup').name; log(so.id, `Approved and released by ${so.approvedBy}`); }
    confirmSO(so, true, d0);
    // delivery > picking > goods issue
    state.role = 'sales';
    const d = createDelivery({type: 'Standard', cust: c, shipPt: so.shipPt, refs: so.lines.map((_, i) => ({so, i})), at: d0}, true);
    state.role = 'gudang';
    d.lines.forEach(l => { l.ok = true; log(d.id, `Serial ${l.serial} picked`, [l.serial]); }); d.state = 'Picked'; log(d.id, 'Picking complete: picked quantity = delivery quantity');
    postGI(d, addDays(d0, 1), true);
    // invoice (SOM) > payment (Finance) > done
    state.role = 'sales'; const inv = createInvoice([d], addDays(d0, 1), true);
    state.role = 'fin'; const payAt = addDays(d0, Math.min(3 + (k % 3) * 2, days)); payInvoice(inv, inv.total, ['Transfer', 'Transfer', 'Cash', 'EDC'][k % 4], true, payAt);
    state.role = 'sales'; so.state = 'Done'; log(so.id, 'Order completed: delivered, billed and paid');
    D.logs.slice(logFrom).forEach((l, i) => l.t = +at0(d0) + 9 * 3600000 + i * 60000);
  }
  state.role = saved;
}
