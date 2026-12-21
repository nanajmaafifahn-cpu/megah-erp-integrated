/* Shared: document flow across SOM, MM, PP and FI */
// find the first document of the chain (inquiry / quotation / order, POS sale, or a delivery without reference)
function flowRoot(id) {
  let s = doc(id); if (s) { while (s.ref && doc(s.ref)) s = doc(s.ref); return {t: 'sd', o: s}; }
  const d = dlv(id); if (d) return d.sos.length ? flowRoot(d.sos[0]) : {t: 'do', o: d};
  const g = D.gis.find(x => x.id === id); if (g) return flowRoot(g.do || g.pos);
  const i = invOf(id); if (i) return i.ref ? flowRoot(i.ref) : (i.sos || []).length ? flowRoot(i.sos[0]) : i.pos ? flowRoot(i.pos) : {t: 'inv', o: i};
  const m = D.memos.find(x => x.id === id); if (m) return flowRoot(m.inv);
  const p = D.payments.find(x => x.id === id); if (p) return flowRoot(p.inv);
  const pf = D.proformas.find(x => x.id === id); if (pf) return flowRoot(pf.so);
  const pos = D.posOrders.find(x => x.id === id); if (pos) return {t: 'pos', o: pos};
  const j = D.journals.find(x => x.id === id); if (j) return flowRoot(j.ref);
  const c = D.invoices.find(x => x.cancelDoc === id); if (c) return flowRoot(c.id);
  return null;
}
function flowRows(r) {
  const out = [], add = (lv, type, id, date, st, open) => out.push({lv, type, id, date, st, open});
  const je = (lv, ref) => D.journals.filter(j => j.ref === ref).forEach(j => add(lv, 'Accounting document', j.id, j.date, 'Posted · ' + rp(j.lines.reduce((a, l) => a + l.dr, 0))));
  const gi = (lv, id) => { const g = D.gis.find(x => x.id === id); if (g) { add(lv, 'Goods issue', g.id, g.date, rp(g.value)); je(lv + 1, g.id); } };
  const billing = (lv, i) => {
    add(lv, INVK[i.kind || 'INV'], i.id, i.date, i.state, 'inv'); je(lv + 1, i.id);
    D.payments.filter(p => p.inv === i.id).forEach(p => { add(lv + 1, 'Incoming payment', p.id, p.date, rp(p.amt) + ' · ' + p.method); je(lv + 2, p.id); });
    D.memos.filter(m => m.inv === i.id).forEach(m => { add(lv + 1, 'Credit memo', m.id, m.date, rp(m.total) + ' · ' + m.reason); je(lv + 2, m.id); });
    D.invoices.filter(x => x.ref === i.id).forEach(x => billing(lv + 1, x));
    if (i.cancelDoc) { add(lv + 1, 'Cancellation', i.cancelDoc, i.cancelled, 'Reversed'); je(lv + 2, i.cancelDoc); }
  };
  const delivery = (lv, d) => {
    add(lv, d.type === 'Standard' ? 'Outbound delivery' : d.type + ' delivery', d.id, d.date, d.state, 'do');
    if (d.gi) gi(lv + 1, d.gi);
    D.invoices.filter(i => (i.dos || []).includes(d.id)).forEach(i => billing(lv + 1, i));
  };
  const sd = (lv, s) => {
    add(lv, KIND[kindOf(s)], s.id, s.date, s.state, 'so');
    D.sos.filter(x => x.ref === s.id).forEach(x => sd(lv + 1, x));
    D.proformas.filter(p => p.so === s.id).forEach(p => add(lv + 1, 'Pro forma invoice', p.id, p.date, rp(p.total) + ' · not posted'));
    D.dos.filter(d => (d.sos || []).includes(s.id)).forEach(d => delivery(lv + 1, d));
  };
  if (r.t === 'sd') sd(0, r.o); else if (r.t === 'do') delivery(0, r.o); else if (r.t === 'inv') billing(0, r.o);
  else { const p = r.o; add(0, 'POS sale', p.id, p.date, rp(p.total) + ' · ' + p.method); if (p.gi) gi(1, p.gi); D.invoices.filter(i => i.pos === p.id).forEach(i => billing(1, i)); }
  return out;
}
function flowHTML(id) {
  const r = flowRoot(id);
  if (!r) return `<h3>Document flow</h3><p>No document flow found for ${esc(id)}.</p><div class="acts"><button class="btn" data-close="1">Close</button></div>`;
  return `<h3>Document flow</h3><p class="small mut">Every document linked to <b>${esc(id)}</b>, from the first pre-sales document to the accounting documents.</p><div class="scroll" style="max-height:62vh;overflow-y:auto"><table><thead><tr><th>Document</th><th>Number</th><th>Date</th><th>Status</th></tr></thead><tbody>
  ${flowRows(r).map(x => `<tr style="${x.id === id ? 'background:var(--soft);font-weight:700' : ''}"><td style="padding-left:${8 + x.lv * 18}px;white-space:nowrap">${x.lv ? '↳ ' : ''}${esc(x.type)}</td><td>${x.open ? `<a href="#" data-open="${x.open}" data-id="${esc(x.id)}">${esc(x.id)}</a>` : esc(x.id)}</td><td style="white-space:nowrap">${x.date ? fmtD(x.date) : ''}</td><td class="small">${esc(x.st)}</td></tr>`).join('')}</tbody></table></div><div class="acts" style="margin-top:12px"><button class="btn p" data-close="1">Close</button></div>`;
}
