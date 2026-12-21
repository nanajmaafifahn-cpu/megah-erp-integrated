/* FI: incoming payments, journal entries, trial balance, AR aging */
// Finance: incoming payments against the invoices handed over by Sales
V.payments = () => {
  const open = D.invoices.filter(i => live(i) && bal(i) > 1).sort((a, b) => a.due < b.due ? -1 : 1);
  const pays = flt([...D.payments].reverse(), p => p.id + p.inv + cust((D.invoices.find(i => i.id === p.inv) || {}).cust).name + p.method);
  const t = ds(today());
  return CP('Incoming Payments', SR('Search payment, invoice, customer…')) + `<p class="small mut" style="margin-top:-6px">Invoices come from Sales (Sales Order Management). Finance records the customer payments here; each payment clears receivables and posts a cash / bank journal entry.</p>
  <div class="card" style="margin-bottom:14px"><h3 style="font-size:16px;margin-bottom:8px">Open invoices (${open.length})</h3><div class="scroll"><table><thead><tr><th>Invoice</th><th>Customer</th><th>Date</th><th>Due date</th><th class="r">Total</th><th class="r">Balance</th><th>Status</th></tr></thead><tbody>
  ${open.map(i => `<tr class="click" data-open="inv" data-id="${esc(i.id)}"><td><b>${esc(i.id)}</b></td><td>${esc(cust(i.cust).name)}</td><td>${fmtD(i.date)}</td><td>${fmtD(i.due)}${i.due < t ? ' <span class="tag b">Overdue</span>' : ''}</td><td class="r">${rp(i.total)}</td><td class="r"><b>${rp(bal(i))}</b></td><td>${tagState(i.state)}</td></tr>`).join('') || '<tr><td colspan="7" class="mut">No open invoices.</td></tr>'}</tbody></table></div>
  <p class="small mut" style="margin:8px 0 0">Open an invoice and choose <b>Record payment</b>.</p></div>
  <div class="card"><h3 style="font-size:16px;margin-bottom:8px">Payment history</h3><div class="scroll"><table><thead><tr><th>Payment</th><th>Invoice</th><th>Customer</th><th>Date</th><th>Method</th><th class="r">Amount</th></tr></thead><tbody>
  ${pays.map(p => `<tr class="click" data-open="inv" data-id="${esc(p.inv)}"><td><b>${esc(p.id)}</b></td><td>${esc(p.inv)}</td><td>${esc(cust((D.invoices.find(i => i.id === p.inv) || {}).cust).name)}</td><td>${fmtD(p.date)}</td><td>${esc(p.method)}</td><td class="r">${rp(p.amt)}</td></tr>`).join('') || '<tr><td colspan="6" class="mut">No payments yet.</td></tr>'}</tbody></table></div></div>`;
};
V.journal = () => {
  const rows = flt([...D.journals].reverse(), j => j.id + j.ref + j.text + j.lines.map(l => l.acc + accName(l.acc)).join(' '));
  return CP('Journal Entries', SR('Search entry, reference, account…') + XBTN('journal')) + `<p class="small mut" style="margin-top:-6px">Accounting documents posted automatically by goods issues, billing, payments, memos and cancellations (account determination). Company code ${esc(D.org.cc.id)} · ${esc(D.org.cc.name)}.</p><div class="card"><div class="scroll"><table><thead><tr><th>Entry</th><th>Date</th><th>Reference</th><th>Account</th><th class="r">Debit</th><th class="r">Credit</th></tr></thead><tbody>
  ${rows.slice(0, 150).map(j => j.lines.map((l, k) => `<tr${k === 0 ? ' style="border-top:2px solid var(--line)"' : ''}><td>${k === 0 ? `<b>${esc(j.id)}</b><div class="avail">${esc(j.text)}</div>` : ''}</td><td>${k === 0 ? fmtD(j.date) : ''}</td><td>${k === 0 ? `<a href="#" data-act="flow" data-id="${esc(j.ref)}">${esc(j.ref)}</a>` : ''}</td><td>${esc(l.acc)} · ${esc(accName(l.acc))}</td><td class="r">${l.dr ? rp(l.dr) : ''}</td><td class="r">${l.cr ? rp(l.cr) : ''}</td></tr>`).join('')).join('') || '<tr><td colspan="6" class="mut">No journal entries yet.</td></tr>'}</tbody></table></div>${rows.length > 150 ? `<p class="small mut">Showing the latest 150 of ${rows.length} entries; export to Excel for all.</p>` : ''}</div>`;
};
V.ledger = () => {
  const t = {}; D.journals.forEach(j => j.lines.forEach(l => { const a = t[l.acc] = t[l.acc] || {dr: 0, cr: 0}; a.dr += l.dr; a.cr += l.cr; }));
  const dr = Object.values(t).reduce((a, x) => a + x.dr, 0), cr = Object.values(t).reduce((a, x) => a + x.cr, 0);
  return CP('Trial Balance') + `<div class="card"><div class="scroll"><table><thead><tr><th>Account</th><th>Name</th><th>Type</th><th class="r">Debit</th><th class="r">Credit</th><th class="r">Balance</th></tr></thead><tbody>
  ${D.coa.filter(a => t[a.id]).map(a => `<tr><td>${a.id}</td><td><b>${esc(a.name)}</b></td><td class="small">${a.type}</td><td class="r">${rp(t[a.id].dr)}</td><td class="r">${rp(t[a.id].cr)}</td><td class="r"><b>${rp(t[a.id].dr - t[a.id].cr)}</b></td></tr>`).join('')}
  <tr style="border-top:2px solid var(--ink)"><td colspan="3"><b>Total</b></td><td class="r"><b>${rp(dr)}</b></td><td class="r"><b>${rp(cr)}</b></td><td class="r">${Math.abs(dr - cr) < 1 ? tagState('OK') : tagState('Unbalanced')}</td></tr></tbody></table></div>
  <p class="small mut">Balance = debit − credit. Revenue and liability accounts show negative balances (credit side).</p></div>`;
};
V.aging = () => {
  const B = ['Not yet due', '1–30 days', '31–60 days', '> 60 days'];
  const rows = {};
  D.invoices.filter(i => live(i) && bal(i) > 1).forEach(i => { const late = Math.floor((today() - new Date(i.due + 'T00:00:00')) / 864e5); const b = late <= 0 ? 0 : late <= 30 ? 1 : late <= 60 ? 2 : 3; rows[i.cust] = rows[i.cust] || [0, 0, 0, 0]; rows[i.cust][b] += bal(i); });
  const tot = [0, 0, 0, 0]; Object.values(rows).forEach(r => r.forEach((v, k) => tot[k] += v));
  return CP('AR Aging') + `<div class="grid g4" style="margin-bottom:14px">${B.map((b, k) => `<div class="card kpi ${k === 0 ? 'hi' : ''}"><div class="mut small">${b}</div><div class="n">${rp(tot[k])}</div></div>`).join('')}</div>
  <div class="card"><div class="scroll"><table><thead><tr><th>Customer</th>${B.map(b => `<th class="r">${b}</th>`).join('')}<th class="r">Total</th><th class="r">Limit</th></tr></thead><tbody>
  ${Object.entries(rows).map(([c, r]) => `<tr><td>${esc(cust(c).name)}</td>${r.map(v => `<td class="r">${v ? rp(v) : '–'}</td>`).join('')}<td class="r"><b>${rp(r.reduce((a, b) => a + b, 0))}</b></td><td class="r">${cust(c).limit ? rp(cust(c).limit) : '–'}</td></tr>`).join('') || '<tr><td colspan="7" class="mut">No open receivables.</td></tr>'}</tbody></table></div></div>`;
};
