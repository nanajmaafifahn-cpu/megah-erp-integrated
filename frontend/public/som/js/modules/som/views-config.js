/* SOM: sales analysis, customers, pricelist, sales rules, organisation */
V.salesrep = () => {
  const days = [...Array(14)].map((_, k) => ds(addDays(today(), k - 13)));
  const R = salesRows();
  const so = days.map(d => R.filter(i => i.date === d && !i.pos).reduce((a, i) => a + i.net, 0));
  const pos = days.map(d => R.filter(i => i.date === d && i.pos).reduce((a, i) => a + i.net, 0));
  const max = Math.max(1, ...days.map((_, k) => so[k] + pos[k]));
  const byCust = {}; R.forEach(i => byCust[i.cust] = (byCust[i.cust] || 0) + i.net);
  return CP('Sales Analysis', XBTN('salesrep')) + `<div class="card" style="margin-bottom:14px"><h3>Net sales in the last 14 days</h3><p class="small mut" style="margin:4px 0 12px">Excl. PPN, net of credit memos. Dark = sales orders, gold = store/branch/event POS</p>
  ${days.map((d, k) => `<div class="bar"><span>${fmtD(d)}</span><span class="t" style="display:flex"><i style="width:${Math.max(0, so[k]) / max * 100}%;border-radius:0"></i><i class="m" style="width:${Math.max(0, pos[k]) / max * 100}%;border-radius:0"></i></span><span class="r">${rp(so[k] + pos[k])}</span></div>`).join('')}</div>
  <div class="card"><h3 style="margin-bottom:8px">Sales by customer</h3><div class="scroll"><table><thead><tr><th>Customer</th><th>Type</th><th class="r">Total sales</th><th class="r">Receivables</th></tr></thead><tbody>${Object.entries(byCust).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<tr><td>${esc(cust(c).name)}</td><td>${esc(cust(c).tipe)}</td><td class="r">${rp(v)}</td><td class="r">${rp(arOpen(c))}</td></tr>`).join('')}</tbody></table></div></div>`;
};

V.customers = () => { const rows = flt(D.customers, c => c.id + c.name + c.tipe + (c.addr || '') + c.phone);
  return CP('Customer', SR('Search customers…') + XBTN('customers') + mdNew('customers')) + mdTable('customers', [['Code', c => esc(c.id)], ['Name', c => `<b>${esc(c.name)}</b>${c.addr ? `<div class="avail">${esc(c.addr)}</div>` : ''}`], ['Type', c => esc(c.tipe)], ['Phone', c => esc(c.phone)], ['Credit limit', c => c.limit ? rp(c.limit) : 'Cash', 1], ['Terms', c => c.termin ? c.termin + ' days' : '–', 1], ['Receivables', c => rp(arOpen(c.id)), 1]], rows); };
V.pricelist = () => CP('Price per gram pricelist', mdNew('pricelists', '+ New pricelist') + (mdCan('pricelists') ? '<button class="btn" data-act="kar-new">+ Add karat</button>' : '')) + `<div class="card"><p class="small mut" style="margin-top:0">Change a value and click outside the field; prices in all draft quotations update immediately. Gold prices in this data are samples.</p><div class="scroll"><table><thead><tr><th>Karat</th>${D.pricelists.map(p => `<th class="r">${esc(p.name)}<div class="avail">${esc(p.id)} · ${esc(p.tipe)}</div>${mdActs('pricelists', p.id)}</th>`).join('')}<th class="r">Standard cost / g</th>${mdCan('pricelists') ? '<th></th>' : ''}</tr></thead><tbody>
${D.kadar.map(k => `<tr><td><b>${esc(k)}</b><div class="avail">${D.items.filter(i => i.kadar === k).length} product(s)</div></td>${D.pricelists.map(p => `<td class="r"><input type="number" min="0" step="1000" data-plk="${p.id}|${esc(k)}" value="${p.g[k] || 0}" style="width:140px;text-align:right" aria-label="${esc(p.name)} ${esc(k)}"></td>`).join('')}<td class="r"><input type="number" min="0" step="1000" data-stdk="${esc(k)}" value="${D.stdCost[k] || 0}" style="width:130px;text-align:right" aria-label="Standard cost ${esc(k)}"></td>${mdCan('pricelists') ? `<td class="r"><button class="btn sm d" data-act="kar-del" data-k="${esc(k)}">Delete</button></td>` : ''}</tr>`).join('')}</tbody></table></div></div>
<p class="small mut">Each distribution channel points to one pricelist (Organization Structure). Standard cost per gram values goods issues in the journal.</p>`;
V.rules = () => CP('Sales Rules') + `<div class="card" style="max-width:640px"><div class="fields" style="grid-template-columns:1fr">
<div class="f"><label for="r1">Maximum net value without approval</label><input id="r1" type="number" step="1000000" value="${D.rules.maxNoApproval}"></div>
<div class="f"><label for="r2">Maximum discount without approval (%)</label><input id="r2" type="number" step="0.5" value="${D.rules.maxDisc}"></div>
<div class="f"><label for="r3">PPN / output tax rate (%)</label><input id="r3" type="number" step="0.01" min="0" value="${D.rules.ppn}"></div>
<div class="f"><label for="r4">Default delivery lead time (days)</label><input id="r4" type="number" step="1" min="0" value="${D.rules.leadDays}"></div>
<div class="f"><label class="chk" style="display:flex;gap:8px;align-items:center"><input id="r5" type="checkbox" ${D.rules.creditBlock ? 'checked' : ''} style="width:auto"> Block orders over the credit limit (supervisor release)</label></div>
<div class="f"><label class="chk" style="display:flex;gap:8px;align-items:center"><input id="r6" type="checkbox" ${D.rules.autoDlv ? 'checked' : ''} style="width:auto"> Create outbound deliveries automatically on order confirmation</label></div></div>
<p class="small mut">Orders over the value or discount limit enter the supervisor approval queue. With the credit block on, orders that push receivables over the credit limit are blocked until released; with it off they only show a warning. The PPN rate applies to new quotations, orders, invoices and POS sales (11% = 12% × DPP 11/12). Gold jewelry can have special PPN rules, so check the rate with your tax advisor.</p><button class="btn p" data-act="rules-save">Save rules</button></div>`;
V.org = () => {
  const C = D.org.cc;
  return CP('Organization Structure') + `<p class="small mut" style="margin-top:-6px">SAP SD organizational units. A sales area (sales organization / distribution channel / division) is set on every sales document; the distribution channel decides the pricelist, and billing posts to the company code. Units still used by documents cannot be deleted.</p>
  <div class="grid g2">${mdTable('company', [['Code', c => `<b>${esc(c.id)}</b>`], ['Company', c => `${esc(c.name)}<div class="avail">${esc(c.addr || '')}</div><div class="avail">NPWP ${esc(c.npwp || '–')} · ${esc(c.cur)}</div>`]], [C], 'Company code')}
  ${mdTable('sorg', [['Code', s => `<b>${esc(s.id)}</b>`], ['Name', s => esc(s.name)], ['Company code', s => esc(s.cc)]], null, 'Sales organizations')}
  ${mdTable('dch', [['Code', d => `<b>${esc(d.id)}</b>`], ['Name', d => esc(d.name)], ['Pricelist', d => esc((D.pricelists.find(p => p.id === plForDch(d.id)) || {}).name || '–')]], null, 'Distribution channels')}
  ${mdTable('div', [['Code', d => `<b>${esc(d.id)}</b>`], ['Name', d => esc(d.name)]], null, 'Divisions')}
  ${mdTable('branches', [['Code', b => `<b>${esc(b.id)}</b>`], ['Name', b => esc(b.name)]], null, 'Sales offices (branches)')}
  ${mdTable('shipPts', [['Code', p => `<b>${esc(p.id)}</b>`], ['Name', p => esc(p.name)], ['Branch', p => esc(br(p.branch).name)]], null, 'Shipping points')}</div>`;
};
