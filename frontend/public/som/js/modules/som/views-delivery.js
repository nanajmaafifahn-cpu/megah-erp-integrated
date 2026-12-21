/* SOM – delivery screens: outbound deliveries (picking) and goods issues */
V.deliveries = () => { const rows = flt([...D.dos].reverse(), d => d.id + (d.sos || []).join(' ') + d.so + cust(d.cust).name + d.state + d.type + (d.inv || ''));
  const canD = state.role === 'gudang' || sells();
  return CP('Outbound Deliveries', SR('Search DO, SO, customer…') + (canD ? '<button class="btn" data-act="foc-new">+ Delivery without reference</button>' : '') + (can('duelist') ? '<button class="btn p" data-go="duelist">Delivery due list</button>' : '')) + `<div class="card"><div class="scroll"><table><thead><tr><th>Number</th><th>Type</th><th>Reference</th><th>Customer</th><th>Shipping point</th><th>Date</th><th class="r">Items</th><th>Status</th><th>Billing</th></tr></thead><tbody>
  ${rows.map(d => `<tr class="click" data-open="do" data-id="${esc(d.id)}"><td><b>${esc(d.id)}</b></td><td class="small">${esc(d.type)}</td><td>${esc((d.sos || []).join(', ') || '–')}</td><td>${esc(cust(d.cust).name)}</td><td class="small">${esc(d.shipPt)}</td><td>${fmtD(d.date)}</td><td class="r">${d.lines.length}</td><td>${tagState(d.state)}</td><td class="small">${d.type !== 'Standard' ? 'Not relevant' : d.inv ? esc(d.inv) : d.state === 'Goods Issued' ? tagState('Not billed') : '–'}</td></tr>`).join('') || '<tr><td colspan="9" class="mut">No deliveries yet.</td></tr>'}</tbody></table></div></div>`; };

V.do = () => {
  const d = D.dos.find(x => x.id === state.id); if (!d) return CP('Delivery not found', '', [['Outbound Deliveries', 'deliveries']]);
  const gi = d.state === 'Goods Issued', canG = state.role === 'gudang', canF = sells(), billRel = d.type === 'Standard';
  let acts = '';
  if (!gi) acts += `<button class="btn g" data-act="do-gi" ${d.state === 'Picked' && canG ? '' : 'disabled'}>Post goods issue</button>`;
  if (gi && billRel && !d.inv) acts += `<button class="btn g" data-act="do-bill" ${canF ? '' : 'disabled title="Sales only (Sales Order Management)"'}>Create invoice</button>`;
  acts += `<button class="btn" data-act="flow" data-id="${esc(d.id)}">Document flow</button>`;
  const g = d.gi ? D.gis.find(x => x.id === d.gi) : null;
  return CP(esc(d.id), '', [['Outbound Deliveries', 'deliveries']]) + `
  <div class="bar2"><div class="acts">${acts}</div><div class="status">${['Ready to Pick', 'Picked', 'Goods Issued'].map(s => `<span class="${s === d.state ? 'on' : ''}">${s}</span>`).join('')}</div></div>
  ${!gi && !canG ? '<div class="alert w">Picking and goods issue are done by the Inventory role. Sign out and sign in with the Inventory account to try it.</div>' : ''}
  ${d.state === 'Picked' ? '<div class="alert ok">Picking complete: picked quantity equals delivery quantity. Goods issue can now be posted.</div>' : ''}
  <div class="card"><div class="mut small">Outbound delivery · ${esc(d.type)}</div><div class="docno">${esc(d.id)}</div><div class="fields">
    <div class="f"><label>Reference</label>${(d.sos || []).length ? d.sos.map(s => `<a href="#" data-open="so" data-id="${esc(s)}">${esc(s)}</a>`).join(', ') : 'Without reference'}</div>
    <div class="f"><label>Ship-to party</label>${esc(cust(d.cust).name)}</div>
    <div class="f"><label>Shipping point</label>${esc(d.shipPt)} · ${esc(shp(d.shipPt).name)}</div>
    <div class="f"><label>Delivery date</label>${fmtD(d.date)}</div>
    <div class="f"><label>Planned goods issue</label>${fmtD(d.plannedGI || d.date)}</div>
    <div class="f"><label>Goods issue</label>${g ? `${esc(g.id)} · ${fmtD(g.date)} · ${rp(g.value)}` : 'Not posted'}</div>
    <div class="f"><label>Billing status</label>${!billRel ? 'Not billing-relevant' : d.inv ? `<a href="#" data-open="inv" data-id="${esc(d.inv)}">${esc(d.inv)}</a>` : gi ? 'In the billing due list' : 'Billing after goods issue'}</div>
    ${d.reason ? `<div class="f"><label>Reason</label>${esc(d.reason)}</div>` : ''}</div>
  ${!gi && d.state === 'Ready to Pick' ? `<form class="scan" id="pickF" style="margin-bottom:10px"><input id="pick" placeholder="Scan the FG serial picked from the shelf, then press Enter" autocomplete="off" aria-label="Scan serial" ${canG ? '' : 'disabled'}><button class="btn p" ${canG ? '' : 'disabled'}>Scan</button><label class="btn" title="Upload a photo or screenshot of the barcode / QR label"${canG ? '' : ' style="pointer-events:none;opacity:.5"'}>Upload barcode<input type="file" accept="image/*" data-scanup="pick" hidden></label></form>` : ''}
  <div class="scroll"><table><thead><tr><th>Item</th><th>Product</th><th>Serial</th><th>Source</th><th>Location</th><th class="r">Weight</th><th>Source SPK</th><th>Picking</th></tr></thead><tbody>
  ${d.lines.map((l, k) => { const s = ser(l.serial); return `<tr><td>${(k + 1) * 10}</td><td>${esc(item(l.item).name)}</td><td><b>${esc(l.serial)}</b> <button class="btn" style="min-height:28px;padding:2px 8px;font-size:12px" data-qr="${esc(l.serial)}" title="Download the QR label of this serial">QR</button></td><td class="small">${esc(l.so || '–')}</td><td>${gi ? 'Customer' : esc(loc(s.loc).name)}</td><td class="r">${gr(s.berat)}</td><td>${esc(s.spk)}</td><td>${l.ok ? '<span class="tag ok">Picked</span>' : `<span class="tag w">Pending</span>${canG && !gi ? ` <button class="btn" style="min-height:32px;padding:4px 8px" data-pickdemo="${esc(l.serial)}">Simulate scan</button>` : ''}`}</td></tr>`; }).join('')}</tbody></table></div>
  <p class="small mut">The system rejects serials that do not match the delivery, so shipped goods always match the order. Goods issue reduces warehouse stock and posts the inventory value to cost of goods sold.</p></div>`;
};

V.gis = () => { const rows = flt([...D.gis].reverse(), g => g.id + g.do + g.pos + cust(g.cust).name);
  return CP('Goods Issues', SR('Search GI, delivery, POS, customer…')) + `<div class="card"><div class="scroll"><table><thead><tr><th>Number</th><th>Date</th><th>Delivery / POS</th><th>Customer</th><th class="r">Items</th><th class="r">Inventory value</th><th>Accounting</th></tr></thead><tbody>
  ${rows.map(g => `<tr><td><b>${esc(g.id)}</b></td><td>${fmtD(g.date)}</td><td>${g.do ? `<a href="#" data-open="do" data-id="${esc(g.do)}">${esc(g.do)}</a>` : esc(g.pos)}</td><td>${esc(cust(g.cust).name)}</td><td class="r">${g.lines.length}</td><td class="r">${rp(g.value)}</td><td class="small">${esc(D.journals.filter(j => j.ref === g.id).map(j => j.id).join(', '))}</td></tr>`).join('') || '<tr><td colspan="7" class="mut">No goods issues yet.</td></tr>'}</tbody></table></div></div>
  <p class="small mut">Each goods issue: stock reduced by the delivery quantity, Dr Cost of goods sold / Cr Finished goods inventory at standard cost, recorded in the document flow.</p>`; };

