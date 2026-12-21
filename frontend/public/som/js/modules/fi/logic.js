/* FI – Financial Accounting (kept until the teammate FI module arrives): journal posting, incoming payments */
const accName = a => (D.coa.find(x => x.id === a) || {}).name || a;
const PAYACC = {Cash: '1110', Transfer: '1120', Giro: '1120', EDC: '1130'};
// post a balanced accounting document (amounts are whole rupiah)
function post(ref, at, text, lines) {
  const L = lines.map(l => ({acc: l.acc, dr: Math.round(l.dr || 0), cr: Math.round(l.cr || 0)})).filter(l => l.dr || l.cr);
  if (!L.length) return null;
  const je = {id: nextNo('je', 'JE'), cc: D.org.cc.id, date: ds(at0(at)), ref, text, lines: L, user: role().name};
  D.journals.push(je); return je;
}
const setInvState = i => { if (!live(i)) return; const b = bal(i); i.state = b <= 1 ? 'Paid' : (i.paid || i.credit) ? 'Partial' : 'Unpaid'; };
function payInvoice(inv, amt, method, silent, at) {
  amt = Math.min(Math.round(+amt || 0), Math.round(bal(inv))); if (amt <= 0) return;
  const p = {id: nextNo('pay', 'PAY'), inv: inv.id, date: ds(at0(at)), amt, method};
  D.payments.push(p); inv.paid += amt; setInvState(inv);
  post(p.id, at, `Incoming payment ${inv.id} (${method})`, [{acc: PAYACC[method] || '1120', dr: amt}, {acc: '1200', cr: amt}]);
  log(inv.id, `Payment of ${rp(amt)} (${method}) recorded as ${p.id}; status ${inv.state}`);
  if (inv.so) log(inv.so, `Payment of ${rp(amt)} for ${inv.id}`);
  if (!silent) toast('Payment recorded, AR updated');
}
