/* SOM: dashboard, inquiries, quotations, sales orders, approvals, POS */
const compact = v => { const a = Math.abs(v), s = v < 0 ? '-' : ''; return a >= 1e9 ? s + +(a / 1e9).toFixed(1) + 'B' : a >= 1e6 ? s + +(a / 1e6).toFixed(a >= 1e7 ? 0 : 1) + 'M' : a >= 1e3 ? s + Math.round(a / 1e3) + 'K' : s + Math.round(a); };
const niceStep = raw => { const p = Math.pow(10, Math.floor(Math.log10(raw || 1))), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };
// column path with a 4px rounded data end and a square end on the baseline
const colPath = (x, y0, y1, w, up, round) => { if (up ? y0 - y1 < .5 : y1 - y0 < .5) return ''; const r = round ? Math.min(4, Math.abs(y1 - y0), w / 2) : 0; return up
  ? `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`
  : `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`; };
function salesChart() {
  const days = [...Array(30)].map((_, k) => ds(addDays(today(), k - 29))), R = salesRows();
  const sum = f => days.map(d => Math.round(R.filter(i => i.date === d && f(i)).reduce((a, i) => a + i.net, 0)));
  const so = sum(i => !i.pos), pos = sum(i => !!i.pos);
  const W = 900, H = 250, L = 52, RM = 10, T = 14, B = 30, pw = W - L - RM, ph = H - T - B;
  const hi = Math.max(1, ...days.map((_, k) => Math.max(0, so[k]) + Math.max(0, pos[k]))), lo = Math.min(0, ...days.map((_, k) => Math.min(0, so[k]) + Math.min(0, pos[k])));
  const st = niceStep(hi / 4), top = Math.ceil(hi / st) * st, bot = lo < 0 ? Math.max(Math.floor(lo / st) * st, lo * 1.25) : 0, y = v => T + ph * (top - v) / (top - bot);
  const band = pw / days.length, bw = Math.min(18, band * .62), g = 2;
  let grid = '', marks = '', hits = '', xl = '';
  const ticks = [0]; for (let v = st; v <= top + 1; v += st) ticks.push(v); for (let v = -st; v >= bot - 1; v -= st) ticks.push(v);
  ticks.forEach(v => grid += `<line x1="${L}" x2="${W - RM}" y1="${y(v)}" y2="${y(v)}" class="${v === 0 ? 'ax' : 'gl'}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" class="tk">${compact(v)}</text>`);
  days.forEach((d, k) => {
    const x = L + band * k + (band - bw) / 2, a = so[k], b = pos[k];
    // positives stack upward from the baseline; a negative day (credit memo larger than sales) hangs below it
    const pa = Math.max(0, a), pb = Math.max(0, b), na = Math.min(0, a), nb = Math.min(0, b);
    if (pa) marks += `<path class="s1" d="${colPath(x, y(0), y(pa), bw, true, !pb)}"/>`;
    if (pb) marks += `<path class="s2" d="${colPath(x, pa ? y(pa) - g : y(0), y(pa + pb), bw, true, true)}"/>`;
    if (na) marks += `<path class="s1" d="${colPath(x, y(0), y(na), bw, false, !nb)}"/>`;
    if (nb) marks += `<path class="s2" d="${colPath(x, na ? y(na) + g : y(0), y(na + nb), bw, false, true)}"/>`;
    const tip = `<b>${fmtD(d)}</b><br><i class="sw s1"></i>Sales orders ${rp(a)}<br><i class="sw s2"></i>POS ${rp(b)}<br>Total ${rp(a + b)}`;
    hits += `<rect x="${L + band * k}" y="${T}" width="${band}" height="${ph}" class="hit" tabindex="0" data-tip="${esc(tip)}" aria-label="${esc(fmtD(d) + ': sales orders ' + rp(a) + ', POS ' + rp(b))}"/>`;
    if (k % 5 === 4 || k === 0) xl += `<text x="${L + band * k + band / 2}" y="${H - 8}" text-anchor="middle" class="tk">${new Date(d).toLocaleDateString('en-GB', {day: '2-digit', month: 'short'})}</text>`;
  });
  const tot = so.reduce((a, v) => a + v, 0) + pos.reduce((a, v) => a + v, 0);
  return `<div class="card viz"><div class="vh"><div><h3>Net sales, last 30 days</h3><p class="small mut">Excl. PPN, net of credit memos · total ${rp(tot)}</p></div>
  <div class="lg"><span><i class="sw s1"></i>Sales orders</span><span><i class="sw s2"></i>POS</span></div></div>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Daily net sales for the last 30 days, sales orders and POS stacked">${grid}${marks}${xl}${hits}</svg>
  <details><summary class="small">Data table</summary><div class="scroll"><table><thead><tr><th>Date</th><th class="r">Sales orders</th><th class="r">POS</th><th class="r">Total</th></tr></thead><tbody>${days.map((d, k) => `<tr><td>${fmtD(d)}</td><td class="r">${rp(so[k])}</td><td class="r">${rp(pos[k])}</td><td class="r">${rp(so[k] + pos[k])}</td></tr>`).join('')}</tbody></table></div></details></div>`;
}
function pipelineChart() {
  const S = D.sos, sum = a => a.reduce((x, v) => x + v, 0);
  const due = D.dos.filter(d => d.type === 'Standard' && d.state === 'Goods Issued' && !d.inv), openInv = D.invoices.filter(i => live(i) && bal(i) > 1);
  const rows = [
    ['Open inquiries', S.filter(s => kindOf(s) === 'INQ' && s.state === 'Open'), 'inquiries', a => sum(a.map(soGross))],
    ['Open quotations', S.filter(s => kindOf(s) === 'QUO' && ['Draft', 'Quotation Sent'].includes(s.state)), 'quotations', a => sum(a.map(soGross))],
    ['Orders pending approval', S.filter(s => s.state === 'Pending Approval'), 'approvals', a => sum(a.map(soGross))],
    ['Order lines to deliver', S.filter(s => kindOf(s) === 'SO' && s.state === 'Sales Order').flatMap(openLines), 'duelist', a => sum(a.map(x => Math.round(lineCalc(x.l, x.so.pl).sub)))],
    ['Deliveries to pick / issue', D.dos.filter(d => d.state !== 'Goods Issued'), 'deliveries', () => null],
    ['Deliveries to bill', due, 'billing', a => sum(a.map(d => doNet(d) + taxOf(doNet(d))))],
    ['Unpaid invoices', openInv, 'invoices', a => sum(a.map(bal))]].map(([l, a, v, f]) => ({l, n: a.length, v, amt: f(a)}));
  const max = Math.max(1, ...rows.map(r => r.n));
  return `<div class="card viz"><div class="vh"><div><h3>Order-to-cash worklist</h3><p class="small mut">Open items at each step today${''}</p></div></div>
  <div class="hb">${rows.map(r => `<button class="hbr" ${can(r.v) ? `data-go="${r.v}"` : 'disabled'} data-tip="${esc(`<b>${r.l}</b><br>${r.n} open item(s)${r.amt != null ? '<br>' + rp(r.amt) : ''}`)}" aria-label="${esc(r.l + ': ' + r.n)}"><span class="hl">${r.l}</span><span class="ht"><i style="width:${r.n ? Math.max(2, r.n / max * 100) : 0}%"></i></span><span class="hv">${r.n}</span></button>`).join('')}</div>
  <details><summary class="small">Data table</summary><table><thead><tr><th>Step</th><th class="r">Open items</th><th class="r">Value incl. PPN</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r.l}</td><td class="r">${r.n}</td><td class="r">${r.amt != null ? rp(r.amt) : '–'}</td></tr>`).join('')}</tbody></table></details></div>`;
}

V.dashboard = () => {
  const t0 = ds(today()), m0 = ds(new Date(today().getFullYear(), today().getMonth(), 1));
  const R = salesRows();
  const sToday = R.filter(i => i.date === t0).reduce((a, i) => a + i.net, 0);
  const sMonth = R.filter(i => i.date >= m0).reduce((a, i) => a + i.net, 0);
  const openInv = D.invoices.filter(i => live(i) && bal(i) > 1);
  const ar = openInv.reduce((a, i) => a + bal(i), 0);
  const waiting = D.sos.filter(s => s.state === 'Pending Approval').length;
  const lowStk = D.items.filter(it => belowMin(it.id)).length;
  const doOpen = D.dos.filter(d => d.state !== 'Goods Issued').length;
  const toBill = D.dos.filter(d => d.type === 'Standard' && d.state === 'Goods Issued' && !d.inv).length;
  const toShip = D.sos.filter(s => kindOf(s) === 'SO' && s.state === 'Sales Order').reduce((a, s) => a + openLines(s).length, 0);
  const byB = {}; D.branches.forEach(b => byB[b.id] = 0);
  R.forEach(i => { const b = rowBranch(i); if (b) byB[b] += i.net; });
  const maxB = Math.max(1, ...Object.values(byB));
  const byC = {}; R.forEach(i => i.lines.forEach(l => { const c = catOf(l); byC[c] = (byC[c] || 0) + l.sub; }));
  const maxC = Math.max(1, ...Object.values(byC));
  const recent = D.sos.filter(s => kindOf(s) === 'SO').reverse().slice(0, 6);
  return CP('Sales Dashboard', `<button class="btn" data-new="so" data-kind="INQ">+ Inquiry</button><button class="btn p" data-new="so" data-kind="QUO">+ New quotation</button>`) + `
  <div class="grid g4">
    <div class="card kpi hi"><div class="mut small">Net sales this month (excl. PPN)</div><div class="n">${rp(sMonth)}</div><div class="small">Today ${rp(sToday)}</div></div>
    <div class="card kpi"><div class="mut small">Outstanding receivables (AR)</div><div class="n">${rp(ar)}</div><div class="small mut">${openInv.length} open invoice(s)</div></div>
    <div class="card kpi" ${can('approvals') ? 'style="cursor:pointer" data-go="approvals"' : ''}><div class="mut small">SOs pending approval / credit block</div><div class="n">${waiting}</div><div class="small mut">${can('approvals') ? 'Click to review' : 'Awaiting supervisor'}</div></div>
    <div class="card kpi"><div class="mut small">Order-to-cash worklist</div><div class="n">${toShip} · ${doOpen} · ${toBill}</div><div class="small mut">to deliver · DOs open · to bill · ${lowStk} below min stock</div></div>
  </div>
  <div class="grid g21" style="margin-top:14px">${salesChart()}${pipelineChart()}</div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>Sales by location</h3><p class="small mut" style="margin:4px 0 10px">Sales orders and POS, net of credit memos</p>
      ${D.branches.map(b => `<div class="bar"><span>${b.name}</span><span class="t"><i style="width:${Math.max(0, byB[b.id]) / maxB * 100}%"></i></span><span class="r">${rp(byB[b.id])}</span></div>`).join('')}</div>
    <div class="card"><h3>Sales by category</h3><p class="small mut" style="margin:4px 0 10px">Based on billing lines</p>
      ${Object.entries(byC).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<div class="bar"><span>${c}</span><span class="t"><i class="m" style="width:${Math.max(0, v) / maxC * 100}%"></i></span><span class="r">${rp(v)}</span></div>`).join('')}</div>
  </div>
  <div class="card" style="margin-top:14px"><h3 style="margin-bottom:8px">Latest sales orders</h3><div class="scroll"><table><thead><tr><th>Number</th><th>Date</th><th>Customer</th><th>Location</th><th class="r">Total incl. PPN</th><th>Status</th><th>Delivery</th><th>Billing</th></tr></thead>
  <tbody>${recent.map(soRow).join('')}</tbody></table></div></div>`;
};

function soFlags(so) {
  const dos = D.dos.filter(d => (d.sos || [d.so]).includes(so.id)), invs = D.invoices.filter(i => live(i) && (i.sos || [i.so]).includes(so.id));
  const L = so.lines, isSO = kindOf(so) === 'SO' && ['Sales Order', 'Done'].includes(so.state);
  const giN = L.filter(l => l.do && (dlv(l.do) || {}).state === 'Goods Issued').length;
  const del = !isSO || !L.length ? '–' : giN === L.length ? 'Delivered' : giN || L.some(l => l.do) ? 'Partially delivered' : 'Not delivered';
  const billN = L.filter(l => l.inv).length;
  const inv = !invs.length ? '–' : billN < L.length ? 'Partially billed' : invs.every(i => i.state === 'Paid') ? 'Paid' : 'Unpaid';
  return {dos, invs, del, inv};
}
const soRow = so => { const f = soFlags(so); return `<tr class="click" data-open="so" data-id="${esc(so.id)}"><td><b>${esc(so.id)}</b>${so.ref ? `<div class="avail">ref. ${esc(so.ref)}</div>` : ''}</td><td>${fmtD(so.date)}</td><td>${esc(cust(so.cust).name)}</td><td>${esc(br(so.branch).name)}</td><td class="r">${rp(soGross(so))}</td><td>${tagState(so.state)}</td><td class="small">${f.del === '–' ? '–' : tagState(f.del)}</td><td>${f.inv === '–' ? '–' : tagState(f.inv)}</td></tr>`; };

const soList = (k) => {
  const title = {INQ: 'Inquiries', QUO: 'Quotations', SO: 'Sales Orders'}[k];
  const rows = flt(D.sos.filter(s => kindOf(s) === k), s => s.id + cust(s.cust).name + s.state + br(s.branch).name + (s.ref || '') + (s.po || '')).reverse();
  const hint = {INQ: 'Pre-sales: a customer request for information. Create a quotation from it with reference.', QUO: 'Pre-sales: a binding offer. The sales order is created with reference to it and gets its own number.', SO: 'Sales orders created directly or with reference to a quotation. Deliveries and billing follow from here.'}[k];
  return CP(title, SR('Search number, customer, status, PO…') + XBTN(KLIST[k]) + (sells() ? `<button class="btn p" data-new="so" data-kind="${k}">+ New</button>` : '')) + `<p class="small mut" style="margin-top:-6px">${hint}</p>` +
  `<div class="card"><div class="scroll"><table><thead><tr><th>Number</th><th>Date</th><th>Customer</th><th>Location</th><th class="r">Total incl. PPN</th><th>Status</th><th>Delivery</th><th>Billing</th></tr></thead><tbody>${rows.map(soRow).join('') || '<tr><td colspan="8" class="mut">No data yet.</td></tr>'}</tbody></table></div></div>`;
};
V.inquiries = () => soList('INQ');
V.quotations = () => soList('QUO');
V.orders = () => soList('SO');
V.approvals = () => {
  const rows = D.sos.filter(s => s.state === 'Pending Approval');
  const isSup = state.role === 'sup';
  return CP('Approval & Credit Release') + (isSup ? '' : `<div class="alert w">You are signed in as <b>${esc(role().name)}</b>. Only the Sales Supervisor can approve. Sign out and sign in with the supervisor account to try it.</div>`) +
  `<div class="card"><div class="scroll"><table><thead><tr><th>Number</th><th>Customer</th><th class="r">Net value</th><th class="r">Incl. PPN</th><th>Approval reason</th><th></th></tr></thead><tbody>${rows.map(s => `<tr><td><a href="#" data-open="so" data-id="${esc(s.id)}"><b>${esc(s.id)}</b></a></td><td>${esc(cust(s.cust).name)}</td><td class="r">${rp(soTotal(s))}</td><td class="r">${rp(soGross(s))}</td><td class="small">${checkSO(s).filter(i => i.appr).map(i => esc(i.msg)).join('<br>')}${attList(s.id).length ? `<div class="mut" style="margin-top:4px">${attList(s.id).length} attachment(s): ${attList(s.id).map(f => esc(f.type)).join(', ')}</div>` : ''}</td><td class="r"><div class="acts" style="justify-content:flex-end"><button class="btn g" data-act="approve" data-id="${esc(s.id)}" ${isSup ? '' : 'disabled'}>Approve / release</button><button class="btn d" data-act="reject" data-id="${esc(s.id)}" ${isSup ? '' : 'disabled'}>Reject</button></div></td></tr>`).join('') || '<tr><td colspan="6" class="mut">No SOs pending approval.</td></tr>'}</tbody></table></div></div>`;
};

function newSO(kind = 'QUO') {
  const r = role(), b = r.branch === 'HO' || !r.branch ? 'HO' : r.branch, c = 'C002', dch = custDch(c);
  return {id: '', kind, cust: c, branch: b, sorg: '1000', dch, div: '00', shipPt: shipFor(b), reqDate: ds(addDays(today(), +D.rules.leadDays || 7)), po: '', pl: plForDch(dch), date: ds(today()), user: r.name, state: kind === 'INQ' ? 'Open' : 'Draft', lines: [], ref: '', approvedBy: '', note: '', _new: true, ...(kind === 'QUO' ? {validTo: ds(addDays(today(), 14))} : {})};
}
V.so = () => {
  let so = state.draft || D.sos.find(s => s.id === state.id);
  if (!so) return CP('Sales document not found', '', [['Sales Orders', 'orders']]);
  const k = kindOf(so), K = KIND[k], S = sells();
  const edit = S && (k === 'INQ' ? so.state === 'Open' : ['Draft', 'Quotation Sent', 'Rejected'].includes(so.state));
  const steps = {INQ: ['Open', 'Quoted'], QUO: ['Draft', 'Quotation Sent', 'Ordered'], SO: ['Draft', 'Pending Approval', 'Sales Order', 'Done']}[k];
  const f = so._new ? {dos: [], invs: [], prs: [], del: '–', inv: '–'} : soFlags(so);
  const issues = so.lines.length ? checkSO(so) : [];
  const net = Math.round(soTotal(so)), tax = taxOf(net), base = Math.round(soBase(so));
  const c = cust(so.cust), isSO = k === 'SO', live2 = !so._new;
  let acts = '';
  if (edit) acts += `<button class="btn p" data-act="so-save">Save</button>`;
  if (k === 'INQ' && so.state === 'Open' && live2 && S) acts += `<button class="btn g" data-act="mk-quo">Create quotation</button>`;
  if (k === 'QUO' && so.state === 'Draft' && live2 && S) acts += `<button class="btn" data-act="so-send">Send quotation</button>`;
  if (k === 'QUO' && ['Draft', 'Quotation Sent'].includes(so.state) && live2 && S) acts += `<button class="btn g" data-act="mk-so">Create sales order</button>`;
  if (isSO && edit) acts += `<button class="btn g" data-act="so-confirm">Confirm order</button>`;
  if (so.state === 'Pending Approval') acts += `<button class="btn g" data-act="approve" data-id="${esc(so.id)}" ${state.role === 'sup' ? '' : 'disabled title="Supervisor only"'}>Approve / release</button><button class="btn d" data-act="reject" data-id="${esc(so.id)}" ${state.role === 'sup' ? '' : 'disabled'}>Reject</button>`;
  if (isSO && so.state === 'Sales Order' && (S || state.role === 'gudang') && openLines(so).length) acts += `<button class="btn g" data-act="so-dlv">Create delivery</button>`;
  if (isSO && so.state === 'Sales Order' && S) acts += `<button class="btn" data-act="so-pf">Pro forma invoice</button><button class="btn" data-act="foc-new" data-so="${esc(so.id)}">Free-of-charge delivery</button>`;
  const cancellable = live2 && S && (k === 'INQ' ? so.state === 'Open' : k === 'QUO' ? ['Draft', 'Quotation Sent'].includes(so.state) : ['Draft', 'Pending Approval', 'Rejected'].includes(so.state) || (so.state === 'Sales Order' && !so.lines.some(l => l.do)));
  if (cancellable) acts += `<button class="btn d" data-act="so-cancel">Cancel ${K.toLowerCase()}</button>`;
  if (isSO && so.state === 'Sales Order' && f.del === 'Delivered' && f.inv === 'Paid') acts += `<button class="btn" data-act="so-done">Mark as done</button>`;
  if (live2 && so.lines.length) acts += `<button class="btn" data-act="so-print">Print / PDF</button>`;
  if (soDeletable(so)) acts += `<button class="btn d" data-act="so-del">Delete</button>`;
  if (live2) acts += `<button class="btn" data-act="flow" data-id="${esc(so.id)}">Document flow</button>`;
  // preceding documents for the timeline
  const chain = []; let p = so; while (p && p.ref) { p = doc(p.ref); if (p) chain.unshift(p); }
  const hasK = x => chain.some(d => kindOf(d) === x);
  const tl = [];
  if (hasK('INQ') || k === 'INQ') tl.push(['Inquiry recorded', live2 || k !== 'INQ']);
  if (k === 'INQ') tl.push(['Quotation created', so.state === 'Quoted']);
  if (hasK('QUO')) tl.push(['Quotation created & sent', true]);
  if (k === 'QUO') tl.push(['Quotation created', live2], ['Quotation sent', so.state !== 'Draft' && live2], ['Sales order created', so.state === 'Ordered']);
  if (isSO) {
    tl.push(['Order confirmed (availability, credit, stock reserved)', ['Sales Order', 'Done'].includes(so.state)]);
    tl.push(['Outbound delivery created', so.lines.length > 0 && so.lines.every(l => l.do)], ['Picking & goods issue posted', f.del === 'Delivered'], ['Billing document created', so.lines.length > 0 && so.lines.every(l => l.inv)], ['Paid', f.inv === 'Paid']);
  }
  const logs = D.logs.filter(l => l.doc === so.id).reverse();
  const smart = !isSO || !live2 ? '' : `<div class="smart">
    <button data-go="deliveries" data-q="${esc(so.id)}"><b>${f.dos.length}</b>Delivery</button>
    <button data-go="invoices" data-q="${esc(so.id)}"><b>${f.invs.length}</b>Invoice</button></div>`;
  const opt = (arr, v, lab) => arr.map(x => `<option value="${esc(x.id)}" ${x.id === v ? 'selected' : ''}>${esc(lab(x))}</option>`).join('');
  const sel = (id, key, arr, lab) => edit ? `<select id="${id}" data-k="${key}">${opt(arr, so[key], lab)}</select>` : '';
  const lineRows = so.lines.map((l, i) => {
    const it = item(l.item), lc = lineCalc(l, so.pl);
    if (!edit) {
      const s = l.serial ? ser(l.serial) : null, d = l.do ? dlv(l.do) : null;
      const st = !isSO ? '' : `<div class="avail">${d ? `<a href="#" data-open="do" data-id="${esc(d.id)}">${esc(d.id)}</a> · ${esc(d.state)}` : 'Not delivered'}${l.inv ? ` · <a href="#" data-open="inv" data-id="${esc(l.inv)}">${esc(l.inv)}</a>` : ''}</div>`;
      return `<tr><td><b>${esc(it.name)}</b><div class="avail">${(i + 1) * 10} · ${esc(it.id)} · ${esc(it.kadar)}</div></td><td>${l.serial ? `<a href="#" data-trace="${esc(l.serial)}">${esc(l.serial)}</a><div class="avail">${esc(s ? 'SPK ' + s.spk : '')}</div>` : '<span class="tag b">Out of stock</span>'}${st}</td><td class="r">${gr(l.berat)}</td><td class="r">${rp(linePpg(l, so.pl))}</td><td class="r">${rp(lineFee(l))}</td><td class="r">${+l.disc || 0}%</td><td class="r"><b>${rp(lc.sub)}</b></td><td></td></tr>`;
    }
    const avail = D.serials.filter(s => s.item === l.item && (s.status === 'Available' || (s.ref === so.id && so.id)) && [...SALE_LOCS, 'PRD'].includes(s.loc));
    const am = availBy(l.item);
    const availTxt = Object.entries(am).map(([x, n]) => `${loc(x).name}: ${n}`).join(' · ') || 'Out of stock at all locations';
    return `<tr><td><select data-li="${i}" data-k="item" aria-label="Product">${opt(D.items, l.item, x => x.name + ' (' + x.kadar + ')')}</select><div class="avail">Availability check: ${esc(availTxt)}</div></td>
      <td><select data-li="${i}" data-k="serial" aria-label="Serial">${l.serial ? '' : '<option value="" selected disabled>Out of stock</option>'}${avail.map(s => `<option value="${esc(s.id)}" ${s.id === l.serial ? 'selected' : ''}>${esc(s.id)} · ${gr(s.berat)} · ${esc(loc(s.loc).name)}</option>`).join('')}</select></td>
      <td class="r"><input type="number" step="0.01" min="0" data-li="${i}" data-k="berat" value="${esc(l.berat)}" style="width:86px;text-align:right" aria-label="Weight in grams">${l.serial && +ser(l.serial).berat !== +l.berat ? `<div class="avail">serial ${gr(ser(l.serial).berat)}</div>` : ''}</td>
      <td class="r"><input type="number" step="1000" min="0" data-li="${i}" data-k="ppg" value="${esc(Math.round(linePpg(l, so.pl)))}" style="width:118px;text-align:right" aria-label="Price per gram">${ovr(l.ppg) && +l.ppg !== pricePerGram(so.pl, it.kadar) ? `<div class="avail">list ${rp(pricePerGram(so.pl, it.kadar))} · <a href="#" data-act="ln-reset" data-li="${i}" data-k="ppg">reset</a></div>` : ''}</td>
      <td class="r"><input type="number" step="1000" min="0" data-li="${i}" data-k="ongkos" value="${esc(lineFee(l))}" style="width:104px;text-align:right" aria-label="Making fee">${ovr(l.ongkos) && +l.ongkos !== +it.ongkos ? `<div class="avail">list ${rp(it.ongkos)} · <a href="#" data-act="ln-reset" data-li="${i}" data-k="ongkos">reset</a></div>` : ''}</td>
      <td class="r"><input type="number" min="0" max="100" step="0.5" data-li="${i}" data-k="disc" value="${esc(l.disc || 0)}" style="width:64px" aria-label="Discount"></td>
      <td class="r"><b>${rp(lc.sub)}</b></td><td><button class="x" data-del="${i}" aria-label="Remove line">×</button></td></tr>`;
  }).join('');
  const pf = D.proformas.filter(x => x.so === so.id);
  return CP(so._new ? 'New' : esc(so.id), '', [[KIND[k] === 'Sales Order' ? 'Sales Orders' : KIND[k] === 'Quotation' ? 'Quotations' : 'Inquiries', KLIST[k]]]) + `
  <div class="bar2"><div class="acts">${acts}</div><div class="status">${steps.map(s => `<span class="${s === so.state || (so.state === 'Rejected' && s === 'Draft') ? 'on' : ''}">${s}</span>`).join('')}</div></div>
  <div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,300px);gap:14px" id="soGrid">
  <div class="card">
    ${smart}
    <div class="mut small">${K}${so.state === 'Cancelled' ? ' · cancelled' : ''}${so.state === 'Rejected' ? ' · rejected by supervisor, please revise' : ''}${so.ref ? ` · with reference to <a href="#" data-open="so" data-id="${esc(so.ref)}">${esc(KIND[kindOf(doc(so.ref))] + ' ' + so.ref)}</a>` : ''}</div>
    <div class="docno">${so._new ? 'New ' + K.toLowerCase() : esc(so.id)}</div>
    <div class="fields">
      <div class="f"><label for="fc">Sold-to party</label>${edit ? `<input id="fc" list="custList" data-k="custName" value="${esc(state.custTyped || c.name)}" autocomplete="off" placeholder="Type a customer name"><datalist id="custList">${D.customers.map(x => `<option value="${esc(x.name)}">${esc(x.id + ' · ' + x.tipe)}</option>`).join('')}</datalist><a href="#" class="small" data-act="cust-new" data-name="${esc(state.custTyped || '')}">+ New customer</a>` : `${esc(c.name)}${c.addr ? `<span class="small mut">${esc(c.addr)}</span>` : ''}`}</div>
      <div class="f"><label for="fdt">Document date</label>${edit ? `<input id="fdt" type="date" data-k="date" value="${esc(so.date)}">` : fmtD(so.date)}</div>
      ${k === 'QUO' ? `<div class="f"><label for="fvt">Valid until</label>${edit ? `<input id="fvt" type="date" data-k="validTo" value="${esc(so.validTo || ds(addDays(so.date, 14)))}">` : fmtD(so.validTo || addDays(so.date, 14))}</div>` : ''}
      <div class="f"><label for="fo">Sales organization</label>${sel('fo', 'sorg', D.org.sorg, x => x.id + ' · ' + x.name) || esc((so.sorg || '1000') + ' · ' + orgName('sorg', so.sorg || '1000'))}</div>
      <div class="f"><label for="fd">Distribution channel</label>${sel('fd', 'dch', D.org.dch, x => x.id + ' · ' + x.name.replace(/ \(.*\)| \/.*$/, '')) || esc((so.dch || custDch(so.cust)) + ' · ' + orgName('dch', so.dch || custDch(so.cust)))}</div>
      <div class="f"><label for="fv">Division</label>${sel('fv', 'div', D.org.div, x => x.id + ' · ' + x.name) || esc((so.div || '00') + ' · ' + orgName('div', so.div || '00'))}</div>
      <div class="f"><label for="fb">Sales office</label>${sel('fb', 'branch', D.branches, x => x.name) || esc(br(so.branch).name)}</div>
      <div class="f"><label for="fs">Shipping point</label>${sel('fs', 'shipPt', D.shipPts, x => x.id + ' · ' + x.name.replace(/^Shipping Point /, '')) || esc(so.shipPt + ' · ' + shp(so.shipPt).name)}</div>
      <div class="f"><label for="fr">Requested delivery date</label>${edit ? `<input id="fr" type="date" data-k="reqDate" value="${esc(so.reqDate || '')}">` : so.reqDate ? fmtD(so.reqDate) : '–'}</div>
      ${isSO && ['Sales Order', 'Done'].includes(so.state) ? `<div class="f"><label>Confirmed delivery date</label><b>${fmtD(confDate(so))}</b></div>` : ''}
      <div class="f"><label for="fp">Customer PO no.</label>${edit ? `<input id="fp" data-k="po" value="${esc(so.po || '')}" placeholder="e.g. Group-01">` : esc(so.po || '–')}</div>
      <div class="f"><label for="fpl">Pricelist</label>${sel('fpl', 'pl', D.pricelists, x => x.name) || esc((D.pricelists.find(x => x.id === so.pl) || {}).name)}</div>
      <div class="f"><label title="All products are sold from stock">Order type</label>MTS (make to stock)<span class="small mut">sold from FG stock</span></div>
      <div class="f"><label for="fse">Sales employee</label>${edit ? `<select id="fse" data-k="user">${[...new Set([so.user, ...ROLES.filter(r => ['sales', 'sup'].includes(r.id)).map(r => r.name)])].map(n => `<option ${n === so.user ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : esc(so.user)}</div>
      <div class="f"><label title="Maintained in the customer master">Credit limit</label>${c.limit ? rp(c.limit) + ` <span class="small mut">(AR ${rp(arOpen(so.cust))})</span>` : 'Cash'}<span class="small mut">from the customer master</span></div>
      <div class="f"><label for="ftm">Payment terms</label>${edit ? `<input id="ftm" type="number" min="0" step="1" data-k="termin" value="${esc(soTerm(so))}" style="max-width:90px"><span class="small mut">days (0 = cash)</span>` : soTerm(so) ? soTerm(so) + ' days' : 'Cash'}</div>
      ${so.approvedBy ? `<div class="f"><label>Approved by</label>${esc(so.approvedBy)}</div>` : ''}
      ${pf.length ? `<div class="f"><label>Pro forma</label>${pf.map(x => `<a href="#" data-act="pf-print" data-id="${esc(x.id)}">${esc(x.id)}</a>`).join(', ')}</div>` : ''}
      <div class="f"><label for="fn">Notes</label>${edit ? `<input id="fn" data-k="note" value="${esc(so.note)}">` : esc(so.note || '–')}</div>
    </div>
    ${edit && issues.length ? issues.map(i => `<div class="alert ${i.lvl}">${esc(i.msg)}</div>`).join('') : ''}
    ${edit && so.lines.length && !issues.length && k !== 'INQ' ? '<div class="alert ok">Pricing, PPN, credit limit, availability and delivery date checked. The order can be confirmed directly without approval.</div>' : ''}
    <div class="scroll"><table><thead><tr><th>Product</th><th>Serial FG${isSO && !edit ? ' / delivery' : ''}</th><th class="r">Weight</th><th class="r">Price/gram</th><th class="r">Making fee</th><th class="r">Disc</th><th class="r">Net value</th><th></th></tr></thead>
    <tbody>${lineRows || `<tr><td colspan="8" class="mut">No lines yet. ${edit ? 'Add products below.' : ''}</td></tr>`}</tbody></table></div>
    ${edit ? `<div class="acts" style="margin-top:10px"><select class="inp" id="addItem" style="width:auto" aria-label="Select a product to add"><option value="" selected disabled>Choose a product to add…</option>${D.items.map(x => `<option value="${esc(x.id)}">${esc(x.name + ' (' + x.kadar + ')')}</option>`).join('')}</select><button class="btn" data-act="add-line" id="addBtn" disabled>+ Add product</button>${S ? `<label class="btn" title="Photo of a handwritten or printed customer order">Scan order photo (OCR)<input type="file" accept="image/*" data-ocr="1" hidden></label>` : ''}</div>` : ''}
    <div class="tot"><div><span class="mut">Gross value</span><span>${rp(base)}</span></div><div><span class="mut">Discount</span><span>– ${rp(base - net)}</span></div><div><span class="mut">Net value (DPP)</span><span>${rp(net)}</span></div><div><span class="mut">PPN ${esc(D.rules.ppn)}%</span><span>${rp(tax)}</span></div><div class="big"><span>Total</span><span>${rp(net + tax)}</span></div></div>
    <p class="small mut">Price = weight × price per gram for the karat and pricelist (from the distribution channel) + making fee, less discount, plus PPN.</p>
  </div>
  <div class="grid" style="align-content:start">
    <div class="card"><h3 style="margin-bottom:8px;font-size:16px">Status</h3><ul class="tl">${tl.map(([t, d]) => `<li class="${d ? 'd' : ''}">${esc(t)}</li>`).join('')}</ul></div>
    ${so._new ? '<div class="card small mut">Save the document first to upload attachments (customer PO, receipts, ID).</div>' : attCard(so.id)}
    <div class="card chat"><h3 style="margin-bottom:6px;font-size:16px">Document history</h3>${logs.map(l => `<div><b>${esc(l.user)}</b> <span class="mut">${fmtT(l.t)}</span><br>${esc(l.msg)}</div>`).join('') || '<div class="mut">No activity yet.</div>'}</div>
  </div></div>`;
}

V.pos = () => {
  const P = state.pos;
  const myB = role().branch === 'HO' ? 'TP' : role().branch;
  const open = D.sessions.find(s => s.state === 'Open' && s.branch === (P ? P.branch : myB));
  if (!P || !open) {
    const opts = D.branches.filter(b => b.id !== 'HO');
    return CP('POS Cashier') + `<div class="card" style="max-width:560px"><h3>Open cashier session</h3><p class="mut small">Select a sales location, then enter the opening cash balance. Any session still open will be resumed.</p>
    <div class="fields" style="grid-template-columns:1fr"><div class="f"><label for="pb">Location</label><select id="pb">${opts.map(b => `<option value="${b.id}" ${b.id === myB ? 'selected' : ''}>${b.name}${D.sessions.some(s => s.state === 'Open' && s.branch === b.id) ? ' (session open)' : ''}</option>`).join('')}</select></div>
    <div class="f"><label for="pc">Opening cash</label><input id="pc" type="number" min="0" step="50000" value="2000000"></div></div>
    <button class="btn p" data-act="pos-open">Open / resume session</button></div>`;
  }
  const l = posLoc(P.branch);
  const stock = D.serials.filter(s => s.loc === l.id && s.status === 'Available' && !P.cart.some(c => c.serial === s.id));
  const plid = plFor(P.cust).id;
  const net = P.cart.reduce((a, c) => a + Math.round(lineCalc({item: c.item, berat: c.berat, qty: 1, disc: c.disc}, plid).sub), 0), tax = taxOf(net), total = net + tax;
  return CP(`POS Cashier · ${esc(br(P.branch).name)}`, `<span class="mut small">${esc(open.id)} · opened ${fmtT(open.opened)}</span><button class="btn" data-act="pos-close">Close session</button>`) + `
  <div class="pos">
    <div class="card">
      <form class="scan" id="scanF"><input id="scan" placeholder="Scan / type an FG serial barcode, then press Enter" autocomplete="off" aria-label="Scan barcode"><button class="btn p">Scan</button><label class="btn" title="Upload a photo or screenshot of the barcode / QR label">Upload barcode<input type="file" accept="image/*" data-scanup="pos" hidden></label></form>
      <p class="small mut" style="margin:8px 0 0">Display stock at ${esc(l.name)}: ${stock.length} item(s). Click a product card to simulate a scan.</p>
      <div class="prods">${stock.map(s => { const it = item(s.item); return `<button class="prod" data-scan="${esc(s.id)}"><div class="pic">${esc(it.kadar)}</div><b>${esc(it.name)}</b><span>${esc(s.id)} · ${gr(s.berat)}</span><br><span>${rp(lineCalc({item: s.item, berat: s.berat, qty: 1}, plid).sub)}</span></button>`; }).join('') || '<p class="mut">Display stock is empty. Request a transfer from the warehouse.</p>'}</div>
    </div>
    <div class="card cart">
      <div class="f" style="grid-template-columns:90px 1fr"><label for="pcu">Customer</label><select id="pcu">${D.customers.map(c => `<option value="${c.id}" ${c.id === P.cust ? 'selected' : ''}>${esc(c.name)} (${c.tipe})</option>`).join('')}</select></div>
      <div class="scroll"><table><thead><tr><th>Item</th><th class="r">Weight</th><th class="r">Price</th><th></th></tr></thead><tbody>
      ${P.cart.map((c, i) => `<tr><td><b>${esc(item(c.item).name)}</b><div class="avail">${esc(c.serial)}</div></td><td class="r">${gr(c.berat)}</td><td class="r">${rp(lineCalc({item: c.item, berat: c.berat, qty: 1, disc: c.disc}, plid).sub)}</td><td><button class="x" data-cdel="${i}" aria-label="Remove">×</button></td></tr>`).join('') || '<tr><td colspan="4" class="mut">Cart is empty. Scan a barcode to add items.</td></tr>'}
      </tbody></table></div>
      <div class="tot" style="justify-content:stretch"><div style="grid-template-columns:1fr auto"><span class="mut" style="text-align:left">Subtotal (DPP)</span><span>${rp(net)}</span></div><div style="grid-template-columns:1fr auto"><span class="mut" style="text-align:left">PPN ${esc(D.rules.ppn)}%</span><span>${rp(tax)}</span></div><div class="big" style="grid-template-columns:1fr auto"><span style="text-align:left">Total</span><span>${rp(total)}</span></div></div>
      <div class="pay">${['Cash', 'Transfer', 'EDC / Card', 'Credit'].map(m => `<button class="${P.method === m ? 'on' : ''}" data-pm="${m}">${m}</button>`).join('')}</div>
      ${P.method === 'Credit' && !cust(P.cust).limit ? '<div class="alert b">This customer has no credit limit.</div>' : ''}
      <button class="btn g" data-act="pos-pay" ${P.cart.length ? '' : 'disabled'} style="min-height:50px;font-size:16px">Pay ${rp(total)}</button>
    </div>
  </div>`;
};
V.sessions = () => CP('Cashier Sessions', XBTN('sessions')) + `<div class="card"><div class="scroll"><table><thead><tr><th>Session</th><th>Location</th><th>Cashier</th><th>Opened</th><th>Closed</th><th class="r">Sales</th><th class="r">Expected cash</th><th class="r">Counted cash</th><th class="r">Difference</th><th>Status</th></tr></thead><tbody>
${[...D.sessions].reverse().map(s => `<tr><td><b>${esc(s.id)}</b></td><td>${esc(br(s.branch).name)}</td><td>${esc(s.user)}</td><td>${fmtT(s.opened)}</td><td>${s.closed ? fmtT(s.closed) : '–'}</td><td class="r">${rp(s.sales)}</td><td class="r">${rp(s.start + s.cash)}</td><td class="r">${s.counted != null ? rp(s.counted) : '–'}</td><td class="r">${s.counted != null ? rp(s.counted - s.start - s.cash) : '–'}</td><td>${tagState(s.state)}</td></tr>`).join('') || '<tr><td colspan="10" class="mut">No sessions yet. Open one from the Cashier menu.</td></tr>'}</tbody></table></div></div>`;
V.posorders = () => { const rows = flt([...D.posOrders].reverse(), p => p.id + br(p.branch).name + cust(p.cust).name + p.lines.map(l => l.serial).join(' '));
  const docs = p => { const fs = attList(p.id); return `<div class="acts" style="flex-wrap:nowrap"><button class="btn" data-act="pos-print" data-id="${esc(p.id)}">Receipt</button>${fs.length ? `<button class="btn" data-act="att-view" data-id="${fs[0].id}">Proof</button>` : ['Transfer', 'EDC'].includes(p.method) && sells() ? `<label class="btn" title="Upload transfer / EDC proof">+ Proof<input type="file" accept="image/*,application/pdf" data-att="${esc(p.id)}" data-atype="Transfer / EDC proof" hidden></label>` : ''}</div>`; };
  return CP('POS Transactions', SR('Search number, location, serial…') + XBTN('posorders')) + `<div class="card"><div class="scroll"><table><thead><tr><th>Number</th><th>Time</th><th>Location</th><th>Customer</th><th>Item</th><th>Method</th><th class="r">Total</th><th>Documents</th></tr></thead><tbody>
  ${rows.map(p => `<tr><td><b>${esc(p.id)}</b></td><td>${fmtT(p.t)}</td><td>${esc(br(p.branch).name)}</td><td>${esc(cust(p.cust).name)}</td><td class="small">${p.lines.map(l => `<a href="#" data-trace="${esc(l.serial)}">${esc(l.serial)}</a>`).join(', ')}</td><td>${esc(p.method)}</td><td class="r">${rp(p.total)}</td><td>${docs(p)}</td></tr>`).join('') || '<tr><td colspan="8" class="mut">No transactions yet.</td></tr>'}</tbody></table></div></div>`; };
function scanToCart(code) {
  const P = state.pos; code = code.trim(); if (!code) return;
  const s = ser(code); const l = posLoc(P.branch);
  if (!s) return toast(`Barcode ${code} not recognized`, true);
  if (P.cart.some(c => c.serial === s.id)) return toast('Item is already in the cart', true);
  if (s.status !== 'Available') return toast(`${s.id} has status ${s.status} (${s.ref})`, true);
  if (s.loc !== l.id) return toast(`${s.id} is at ${loc(s.loc).name}, not at this display`, true);
  P.cart.push({serial: s.id, item: s.item, berat: s.berat, disc: 0}); render();
  const i = $('#scan'); if (i) i.focus();
}
