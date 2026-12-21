/* SOM – outbound delivery, picking and goods issue (the goods issue is booked on the MM lot by the server: SALES_OUT) */
const costOf = s => Math.round((+s.berat || 0) * (D.stdCost[s.kadar] || 0));
/* outbound delivery: with reference to sales orders (partial or combined), free of charge, or without reference */
function createDelivery(o, silent) {
  const at = at0(o.at);
  const d = {id: nextNo('do', 'DO'), type: o.type || 'Standard', so: '', sos: [], cust: o.cust, shipPt: o.shipPt, date: ds(at), gi: '', inv: '', state: 'Ready to Pick', reason: o.reason || '', lines: []};
  if (d.type === 'Standard') {
    o.refs.forEach(({so, i}) => { const l = so.lines[i]; l.do = d.id; d.lines.push({serial: l.serial, item: l.item, so: so.id, li: i, ok: false}); if (!d.sos.includes(so.id)) d.sos.push(so.id); });
    d.so = d.sos[0] || '';
    d.plannedGI = d.sos.map(s => confDate(doc(s))).sort()[0] || d.date;
  } else {
    if (o.ref) { d.so = o.ref; d.sos = [o.ref]; }
    o.serials.forEach(sid => { const s = ser(sid); s.status = 'Reserved'; s.ref = d.id; d.lines.push({serial: sid, item: s.item, so: o.ref || '', li: -1, ok: false}); });
    d.plannedGI = d.date;
  }
  D.dos.push(d);
  log(d.id, `${d.type} delivery created${d.sos.length ? ' with reference to ' + d.sos.join(', ') : ' without reference'}; ${d.lines.length} item(s); shipping point ${d.shipPt}`);
  d.sos.forEach(s => log(s, `${d.type === 'Standard' ? 'Outbound' : d.type} delivery ${d.id} created (${d.lines.filter(l => l.so === s).length} item(s))`));
  if (!silent) toast(`${d.id} created`);
  return d;
}

// post goods issue: stock reduced, inventory value moved to COGS, recorded in the document flow
function postGI(d, at, silent) {
  const gi = {id: nextNo('gi', 'GI'), do: d.id, pos: '', cust: d.cust, date: ds(at0(at)), lines: d.lines.map(l => { const s = ser(l.serial); return {serial: l.serial, item: l.item, cost: costOf(s)}; })};
  gi.value = gi.lines.reduce((a, l) => a + l.cost, 0);
  D.gis.push(gi); d.gi = gi.id; d.state = 'Goods Issued'; d.done = Date.now();
  d.lines.forEach(l => { const s = ser(l.serial); s.status = 'Sold'; s.loc = 'CUST'; s.ref = d.so || d.id; });
  post(gi.id, at, `Goods issue for ${d.id}`, [{acc: d.type === 'Standard' ? '5100' : '5200', dr: gi.value}, {acc: '1310', cr: gi.value}]);
  log(d.id, `Goods issue posted as ${gi.id}: warehouse stock reduced; inventory ${rp(gi.value)} moved to ${d.type === 'Standard' ? 'COGS' : 'free-of-charge expense'}`, d.lines.map(l => l.serial));
  d.sos.forEach(s => log(s, `Goods issue ${gi.id} posted for ${d.id}`));
  if (!silent) toast(`${gi.id} posted for ${d.id}`);
  return gi;
}

function pickScan(d, code) {
  code = code.trim(); const l = d.lines.find(x => x.serial === code);
  if (state.role !== 'gudang') return toast('Only Inventory can pick deliveries', true);
  if (d.state !== 'Ready to Pick') return toast(`${d.id} is already ${d.state.toLowerCase()}`, true);
  if (!l) return toast(`Serial ${code} does not match this delivery`, true);
  if (l.ok) return toast('Serial already scanned', true);
  l.ok = true; log(d.id, `Serial ${code} picked`, [code]);
  if (d.lines.every(x => x.ok)) { d.state = 'Picked'; log(d.id, 'Picking complete: picked quantity = delivery quantity'); toast('Picking complete: post the goods issue'); }
  render(); const i = $('#pick'); if (i) i.focus();
}
