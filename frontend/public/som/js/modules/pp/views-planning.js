/* PP – Production Planning pages: BOM, routing & work centers, demand, MRP, capacity, scheduling, production orders */
const PP_VIEWS = ['bom', 'routing', 'demand', 'mrp', 'capacity', 'schedule', 'porders'];
const isPPIC = () => state.role === 'ppic';
const ppDis = () => isPPIC() ? '' : 'disabled title="Production Planning only"';
const ppRO = () => isPPIC() ? '' : `<div class="alert w">You are signed in as <b>${esc(role().name)}</b>. This page is read-only; planning is done by the Production Planning role.</div>`;
// MM stock is read from the MM API; load it in the background and redraw the page when it arrives
function ppMM() {
  if (!MMX.busy && Date.now() - MMX.at > 15000) loadMM().then(() => { if (PP_VIEWS.includes(state.view)) render(); });
  return MMX.err ? `<div class="alert b">${esc(MMX.err)}</div>` : !MMX.at ? '<div class="alert">Loading MM stock…</div>' : '';
}
const mmName = code => { const m = mat(code); return m.name && m.name !== code ? m.name : code; };
const KPI = (label, n, hi) => `<div class="card kpi ${hi ? 'hi' : ''}"><div class="mut small">${label}</div><div class="n">${n}</div></div>`;
const H3 = (t, right = '') => `<div class="bar2" style="margin-bottom:8px"><h3 style="font-size:16px">${t}</h3>${right}</div>`;
const prioSel = (id, v, attr = "") => `<select data-pf="${attr}" data-id="${esc(id)}" ${ppDis()} aria-label="Priority" style="min-width:96px">${Object.entries(PRIO).map(([k, l]) => `<option value="${k}" ${+v === +k ? 'selected' : ''}>${l}</option>`).join('')}</select>`;

// ---------- CS03 Bill of Materials
V.bom = () => {
  ensurePP(); const mm = ppMM();
  const rows = flt(D.items, it => it.id + it.name + it.kadar + it.fam);
  return CP('Bill of Materials (CS03)', SR('Search product, karat, family…')) + `<p class="small mut" style="margin-top:-6px">Weight-based BOM per finished good. Component quantities are per 1 pcs in the MM base unit; the scrap % is the planned shrinkage (susut) that MRP adds to the requirement. Components are MM materials.</p>${mm}
  <div class="grid" style="gap:12px">${rows.map(it => { const b = bomFor(it.id) || {comps: []}, metal = b.comps.filter(c => mat(c.mat).base_uom === 'Gram' || /^RM-A|^SC-/.test(c.mat)).reduce((a, c) => a + c.qty, 0);
    return `<div class="card"><div class="bar2"><div><b>${esc(it.name)}</b> <span class="mut small">${esc(it.id)} · ${esc(it.kadar)} · ${esc(it.fam)} · standard weight ${gr(it.bw)}</span></div><div class="acts">${ppTag(b.status || 'Final')}<span class="small mut">Routing ${esc(routingFor(it.id).id)}</span><button class="btn" data-pa="bom-edit" data-id="${esc(it.id)}" ${ppDis()}>Edit</button></div></div>
    <div class="scroll"><table><thead><tr><th>Component</th><th>Description</th><th class="r">Qty / pcs</th><th class="r">Scrap %</th><th class="r">Qty incl. scrap</th><th class="r">MM stock</th><th>Note</th></tr></thead><tbody>
    ${b.comps.map(c => `<tr><td><b>${esc(c.mat)}</b></td><td>${esc(mmName(c.mat))}</td><td class="r">${qtyU(c.qty, mat(c.mat).base_uom)}</td><td class="r">${c.scrap || 0}%</td><td class="r">${qtyU(c.qty * (1 + (+c.scrap || 0) / 100), mat(c.mat).base_uom)}</td><td class="r">${MMX.at ? qtyU(matStock(c.mat), mat(c.mat).base_uom) : '…'}</td><td class="small mut">${esc(c.note || '')}</td></tr>`).join('')}
    </tbody></table></div><p class="small mut" style="margin:6px 0 0">Metal per pcs (BOM): ${gr(metal)} · FG standard weight: ${gr(it.bw)}${it.kadar !== 'Silver 925' && !['18K', '24K'].includes(it.kadar) ? ' · the BOM holds the fine-gold content only' : ''}</p></div>`; }).join('')}</div>`;
};

// ---------- CA03 / CR03 Routings and work centers
V.routing = () => {
  ensurePP();
  return CP('Routings & Work Centers (CA03 / CR03)') + `<p class="small mut" style="margin-top:-6px">Routing templates per product family. Standard times (setup per order, run per pcs) and work-center capacity drive lead-time scheduling and capacity planning. Values are sample data to be confirmed by a time study.</p>${ppRO()}
  <div class="card" style="margin-bottom:14px">${H3('Shrinkage tolerance')}<p class="small" style="margin:0">Maximum shrinkage per operation <input type="number" step="0.1" min="0" value="${D.pp.tol}" data-pf="pp-tol" style="width:70px;text-align:right" ${ppDis()} aria-label="Tolerance"> % of the weight in. A confirmation above it puts the production order on hold until a supervisor approves it. The value is an assumption to be confirmed with the company.</p></div>
  <div class="card" style="margin-bottom:14px">${H3('Work centers')}<div class="scroll"><table><thead><tr><th>Work center</th><th>Name</th><th class="r">Hours / shift</th><th class="r">Parallel units</th><th class="r">Days / week</th><th class="r">Capacity / week</th><th>Cost center</th></tr></thead><tbody>
  ${D.pp.wcs.map(w => `<tr><td><b>${esc(w.id)}</b></td><td>${esc(w.name)}</td><td class="r"><input type="number" min="1" max="24" value="${w.hrs}" data-pf="wc-hrs" data-id="${esc(w.id)}" style="width:64px;text-align:right" ${ppDis()} aria-label="Hours"></td><td class="r"><input type="number" min="1" max="50" value="${w.units}" data-pf="wc-units" data-id="${esc(w.id)}" style="width:64px;text-align:right" ${ppDis()} aria-label="Units"></td><td class="r">${w.days}</td><td class="r">${Math.round(weekCap(w.id) / 60)} h</td><td>${esc(w.cost)}</td></tr>`).join('')}</tbody></table></div></div>
  ${D.pp.routings.map(r => `<div class="card" style="margin-bottom:14px">${H3(`${esc(r.id)} · ${esc(r.name)}`, `<span class="small mut">Families: ${r.fams.map(esc).join(', ')} · products: ${D.items.filter(it => routingFor(it.id).id === r.id).length}</span>`)}<div class="scroll"><table><thead><tr><th>Op.</th><th>Work center</th><th>Description</th><th class="r">Setup (min)</th><th class="r">Run (min / pcs)</th><th class="r">Lead time for 5 pcs</th></tr></thead><tbody>
  ${r.ops.map((op, i) => `<tr><td><b>${op.no}</b></td><td>${esc(wc(op.wc).name)}</td><td>${esc(op.desc)}</td><td class="r"><input type="number" min="0" value="${op.setup}" data-pf="op-setup" data-id="${esc(r.id)}" data-i="${i}" style="width:64px;text-align:right" ${ppDis()} aria-label="Setup"></td><td class="r"><input type="number" min="0" value="${op.run}" data-pf="op-run" data-id="${esc(r.id)}" data-i="${i}" style="width:64px;text-align:right" ${ppDis()} aria-label="Run"></td><td class="r">${opDays(op, 5)} day(s)</td></tr>`).join('')}</tbody></table></div></div>`).join('')}`;
};

// ---------- MD61 Demand management: forecast (PIR) and sales-order requirements
V.demand = () => {
  ensurePP(); const months = horizon();
  const pirs = flt([...D.pp.pirs].sort((a, b) => a.month.localeCompare(b.month) || a.item.localeCompare(b.item)), p => p.id + item(p.item).name + p.month);
  return CP('Demand Management (MD61)', SR('Search product, month…')) + `<p class="small mut" style="margin-top:-6px">Make to stock: products are sold from stock. Demand for MRP = forecast (planned independent requirements, PIR) in the planning horizon + the minimum stock from the MM material master. Confirmed sales orders reserve serials, so their demand shows as reserved stock.</p>${ppRO()}
  <div class="card" style="margin-bottom:14px">${H3(`Requirements per product · horizon ${months.map(fmtM).join(' – ')}`)}<div class="scroll"><table><thead><tr><th>Product</th><th class="r">Available</th><th class="r">Reserved (SO)</th><th class="r">Open SO lines</th><th class="r">Forecast</th><th class="r">Min stock</th><th class="r">Open supply</th></tr></thead><tbody>
  ${D.items.map(it => `<tr><td><b>${esc(it.name)}</b><div class="avail">${esc(it.id)} · ${esc(it.kadar)}</div></td><td class="r">${availFG(it.id)}</td><td class="r">${D.serials.filter(s => s.item === it.id && s.status === 'Reserved').length}</td><td class="r">${soDemand(it.id) || '–'}</td><td class="r">${pirIn(it.id, months) || '–'}</td><td class="r">${it.min}</td><td class="r">${supplyOf(it.id) || '–'}</td></tr>`).join('')}</tbody></table></div></div>
  <div class="card">${H3('Planned independent requirements (forecast)', `<div class="acts"><select id="pirIt" ${ppDis()} aria-label="Product">${D.items.map(it => `<option value="${esc(it.id)}">${esc(it.name)}</option>`).join('')}</select><select id="pirM" ${ppDis()} aria-label="Month">${[0, 31, 62].map(n => monthKey(addDays(today(), n))).map(k => `<option value="${k}">${fmtM(k)}</option>`).join('')}</select><input id="pirQ" type="number" min="1" value="2" style="width:64px;text-align:right" ${ppDis()} aria-label="Quantity"><button class="btn p" data-pa="pir-add" ${ppDis()}>Add forecast</button></div>`)}
  <div class="scroll"><table><thead><tr><th>Number</th><th>Product</th><th>Month</th><th class="r">Qty (pcs)</th><th></th></tr></thead><tbody>
  ${pirs.map(p => `<tr><td><b>${esc(p.id)}</b></td><td>${esc(item(p.item).name)}</td><td>${fmtM(p.month)}</td><td class="r"><input type="number" min="0" value="${p.qty}" data-pf="pir-qty" data-id="${esc(p.id)}" style="width:64px;text-align:right" ${ppDis()} aria-label="Quantity"></td><td class="r"><button class="btn d" data-pa="pir-del" data-id="${esc(p.id)}" ${ppDis()}>Delete</button></td></tr>`).join('') || '<tr><td colspan="5" class="mut">No forecast yet.</td></tr>'}</tbody></table></div></div>`;
};

// ---------- MD01 / MD04 MRP run and results
V.mrp = () => {
  ensurePP(); const mm = ppMM(), r = D.pp.mrp;
  const plos = [...D.pp.plos].sort((a, b) => a.prio - b.prio || a.start.localeCompare(b.start));
  const prs = [...D.pp.preqs].reverse();
  return CP('MRP Run & Results (MD01 / MD04)', `<button class="btn p" data-pa="mrp-run" ${ppDis()}>Run MRP</button>`) + `<p class="small mut" style="margin-top:-6px">Net requirement = forecast + minimum stock − available stock − open supply. MRP creates planned orders (scheduled backwards from the requirement date using the routing), explodes the BOM including scrap %, and creates purchase requisitions for components that MM stock and open purchase orders do not cover.</p>${mm}${ppRO()}
  <div class="grid g4" style="margin-bottom:14px">${KPI('Last MRP run', r ? fmtT(r.at) : 'Not run yet')}${KPI('Planned orders', D.pp.plos.length, D.pp.plos.length)}${KPI('Open purchase requisitions', D.pp.preqs.filter(x => x.state === 'Open').length)}${KPI('Production orders open', D.pp.orders.filter(o => !['DLV', 'TECO'].includes(o.status)).length)}</div>
  ${r ? `<div class="card" style="margin-bottom:14px">${H3('Net requirements calculation (finished goods)')}<div class="scroll"><table><thead><tr><th>Product</th><th class="r">Forecast</th><th class="r">+ Min stock</th><th class="r">− Available</th><th class="r">− Open supply</th><th class="r">= Net requirement</th></tr></thead><tbody>
  ${r.items.map(x => `<tr><td>${esc(item(x.item).name)}</td><td class="r">${x.pir}</td><td class="r">${x.safety}</td><td class="r">${x.stock}</td><td class="r">${x.sup}</td><td class="r"><b>${x.net || '–'}</b></td></tr>`).join('')}</tbody></table></div></div>` : ''}
  <div class="card" style="margin-bottom:14px">${H3('Planned orders')}<div class="scroll"><table><thead><tr><th>Planned order</th><th>Product</th><th class="r">Qty</th><th>Source</th><th>Start</th><th>Finish</th><th>Needed by</th><th>Priority</th><th></th></tr></thead><tbody>
  ${plos.map(p => `<tr><td><b>${esc(p.id)}</b>${p.late ? ' <span class="tag b">Late</span>' : ''}</td><td>${esc(item(p.item).name)}</td><td class="r">${p.qty}</td><td class="small">${esc(p.src)}</td><td>${fmtD(p.start)}</td><td>${fmtD(p.finish)}</td><td>${fmtD(p.need)}</td><td>${prioSel(p.id, p.prio, 'plo-prio')}</td><td class="r"><div class="acts" style="justify-content:flex-end;flex-wrap:nowrap"><button class="btn g" data-pa="plo-conv" data-id="${esc(p.id)}" ${ppDis()}>Convert to production order</button><button class="btn d" data-pa="plo-del" data-id="${esc(p.id)}" ${ppDis()}>Delete</button></div></td></tr>`).join('') || '<tr><td colspan="9" class="mut">No planned orders. Run MRP to calculate requirements.</td></tr>'}</tbody></table></div></div>
  <div class="card">${H3('Purchase requisitions (to MM Purchasing)')}<div class="scroll"><table><thead><tr><th>Requisition</th><th>Material</th><th class="r">Qty</th><th class="r">MM stock</th><th class="r">Open PO</th><th>Needed by</th><th>Status</th><th></th></tr></thead><tbody>
  ${prs.map(x => `<tr><td><b>${esc(x.id)}</b></td><td>${esc(x.mat)}<div class="avail">${esc(mmName(x.mat))}</div></td><td class="r">${qtyU(x.qty, x.uom)}</td><td class="r">${qtyU(matStock(x.mat), x.uom)}</td><td class="r">${qtyU(matOpenPO(x.mat), x.uom)}</td><td>${fmtD(x.need)}</td><td>${ppTag(x.state)}${x.po ? `<div class="avail">${esc(x.po)}</div>` : ''}</td><td class="r">${x.state === 'Open' ? `<button class="btn" data-pa="preq-send" data-id="${esc(x.id)}" ${ppDis()}>Send to MM (create PO)</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="8" class="mut">No purchase requisitions.</td></tr>'}</tbody></table></div></div>`;
};

// ---------- CM01 Capacity planning
V.capacity = () => {
  ensurePP(); const weeks = capacityWeeks(6), L = capacityLoad(weeks);
  const over = D.pp.wcs.reduce((a, w) => a + weeks.filter(k => L[w.id][k] > weekCap(w.id)).length, 0);
  const cell = (w, k) => { const pct = Math.round(L[w.id][k] / weekCap(w.id) * 100); return `<td class="r" data-tip="${esc(wc(w.id).name)}, week of ${fmtD(k)}: ${Math.round(L[w.id][k] / 60)} h of ${Math.round(weekCap(w.id) / 60)} h"><div style="display:flex;align-items:center;gap:6px;justify-content:flex-end"><div class="t" style="width:70px;height:10px;background:var(--soft);border-radius:4px;overflow:hidden"><i style="display:block;height:100%;width:${Math.min(100, pct)}%;background:${pct > 100 ? '#e5534b' : pct > 85 ? '#f0a030' : 'var(--mint2)'}"></i></div><span class="${pct > 100 ? 'tag b' : ''}">${pct}%</span></div></td>`; };
  return CP('Capacity Planning (CM01)', `<button class="btn p" data-pa="cap-level" ${ppDis()}>Level capacity</button>`) + `<p class="small mut" style="margin-top:-6px">Load = setup + run time × qty of every unconfirmed operation of planned orders and open production orders, in the week the operation is scheduled. Capacity = hours × parallel units × working days. Leveling moves the lowest-priority planned or created (not released) orders out of overloaded weeks.</p>${ppRO()}
  <div class="grid g4" style="margin-bottom:14px">${KPI('Overloaded work-center weeks', over, over)}${KPI('Orders in the load', loadRows().length)}${KPI('Total load (6 weeks)', Math.round(Object.values(L).reduce((a, o) => a + Object.values(o).reduce((b, v) => b + v, 0), 0) / 60) + ' h')}</div>
  <div class="card"><div class="scroll"><table><thead><tr><th>Work center</th><th class="r">Capacity / week</th>${weeks.map(k => `<th class="r">Wk ${fmtD(k).slice(0, 6)}</th>`).join('')}</tr></thead><tbody>
  ${D.pp.wcs.map(w => `<tr><td><b>${esc(w.name)}</b><div class="avail">${esc(w.id)}</div></td><td class="r">${Math.round(weekCap(w.id) / 60)} h</td>${weeks.map(k => cell(w, k)).join('')}</tr>`).join('')}</tbody></table></div></div>`;
};

// ---------- CM25 Production scheduling (Gantt over 4 weeks)
V.schedule = () => {
  ensurePP();
  const rows = loadRows().map(r => r.doc).sort((a, b) => a.prio - b.prio || a.start.localeCompare(b.start));
  const d0 = today(), span = 28, x = d => Math.max(0, Math.min(span, Math.round((new Date(d) - d0) / 864e5)));
  const COL = {'WC-MOLD': '#8ab4ff', 'WC-CAST': '#f0a030', 'WC-FIN': '#b48cf2', 'WC-SET': '#4fc3a1', 'WC-POL': '#f28cb4', 'WC-QC': '#9aa5b1'};
  const bar = o => `<div style="position:relative;height:18px;background:var(--soft);border-radius:4px;min-width:280px">${o.ops.map(op => { const a = x(op.start), b = x(addDays(new Date(op.finish), 1)); return b > a ? `<i data-tip="${esc(op.no + ' ' + op.desc)}: ${fmtD(op.start)} – ${fmtD(op.finish)} (${esc(wc(op.wc).name)})" style="position:absolute;left:${a / span * 100}%;width:${(b - a) / span * 100}%;top:2px;bottom:2px;background:${COL[op.wc] || '#999'};border-radius:3px;opacity:${op.conf ? .45 : 1}"></i>` : ''; }).join('')}${o.need ? `<b style="position:absolute;left:${x(o.need) / span * 100}%;top:-2px;bottom:-2px;width:2px;background:#e5534b" data-tip="Needed by ${fmtD(o.need)}"></b>` : ''}</div>`;
  return CP('Production Scheduling (CM25)') + `<p class="small mut" style="margin-top:-6px">Planned and open production orders ordered by priority. Every operation is scheduled on working days (Mon–Sat) from the routing standard times and the work-center capacity. Change the priority or the start date to reschedule; the red line is the requirement date.</p>${ppRO()}
  <div class="card" style="margin-bottom:10px"><div class="acts small">${Object.entries(COL).map(([k, c]) => `<span><i style="display:inline-block;width:10px;height:10px;background:${c};border-radius:2px;margin-right:4px"></i>${esc(wc(k).name)}</span>`).join('')}</div></div>
  <div class="card"><div class="scroll"><table><thead><tr><th>Order</th><th>Product</th><th class="r">Qty</th><th>Priority</th><th>Start</th><th>Finish</th><th>Status</th><th>Next 4 weeks (${fmtD(d0)} – ${fmtD(addDays(d0, span))})</th></tr></thead><tbody>
  ${rows.map(o => { const isP = !o.status; return `<tr><td><b>${esc(o.id)}</b>${o.late ? ' <span class="tag b">Late</span>' : ''}</td><td>${esc(item(o.item).name)}</td><td class="r">${o.qty}</td><td>${prioSel(o.id, o.prio, isP ? 'plo-prio' : 'ord-prio')}</td><td><input type="date" value="${o.start}" data-pf="${isP ? 'plo-start' : 'ord-start'}" data-id="${esc(o.id)}" ${ppDis()} ${!isP && o.status !== 'CRTD' ? 'disabled title="Released orders keep their dates"' : ''} aria-label="Start date"></td><td>${fmtD(o.finish)}</td><td>${isP ? ppTag('Planned') : ppTag(o.status)}</td><td>${bar(o)}</td></tr>`; }).join('') || '<tr><td colspan="8" class="mut">Nothing to schedule. Run MRP or create a production order.</td></tr>'}</tbody></table></div></div>`;
};

// ---------- CO01 / CO02 / CO11N Production orders
V.porders = () => {
  ensurePP(); const mm = ppMM();
  const rows = flt([...D.pp.orders].reverse(), o => o.id + o.spk + item(o.item).name + o.status);
  const open = D.pp.orders.filter(o => !['DLV', 'TECO'].includes(o.status));
  return CP('Production Orders (CO01 / CO02 / CO11N)', SR('Search order, SPK, product, status…') + `<button class="btn p" data-pa="ord-new" ${ppDis()}>New production order</button>`) + `<p class="small mut" style="margin-top:-6px">The production order is the digital SPK. Status: CRTD created → REL released (the SPK is created in MM and the warehouse issues the materials in MIGO) → PCNF / CNF operations confirmed with weight in, weight out and shrinkage → DLV finished goods received into the MM main warehouse → TECO technically completed.</p>${mm}${ppRO()}
  <div class="grid g4" style="margin-bottom:14px">${KPI('Open orders', open.length)}${KPI('Released / in progress', open.filter(o => ['REL', 'PCNF', 'CNF'].includes(o.status)).length)}${KPI('Late', open.filter(o => o.late).length, open.some(o => o.late))}${KPI('Shrinkage (received orders)', gr(D.pp.orders.filter(o => o.gr).reduce((a, o) => a + o.gr.loss, 0)))}</div>
  <div class="card"><div class="scroll"><table><thead><tr><th>Order / SPK</th><th>Product</th><th class="r">Qty</th><th>Priority</th><th>Start – finish</th><th class="r">Operations</th><th class="r">Material issued (MM)</th><th>Status</th><th></th></tr></thead><tbody>
  ${rows.map(o => `<tr class="click" data-pa="ord-open" data-id="${esc(o.id)}"><td><b>${esc(o.id)}</b><div class="avail">${esc(o.spk)}</div></td><td>${esc(item(o.item).name)}<div class="avail">${esc(o.src || '')}</div></td><td class="r">${o.qty}</td><td>${PRIO[o.prio]}</td><td>${fmtD(o.start)} – ${fmtD(o.finish)}${o.late ? ' <span class="tag b">Late</span>' : ''}</td><td class="r">${o.ops.filter(x => x.conf).length} / ${o.ops.length}</td><td class="r">${['CRTD'].includes(o.status) ? '–' : MMX.at ? gr(issuedToSpk(o.spk)) : '…'}</td><td>${ppTag(o.status)}${o.hold ? ' ' + ppTag('HOLD') : ''}${o.rework ? ' <span class="tag">Rework</span>' : ''}</td><td class="r"><button class="btn" data-pa="ord-open" data-id="${esc(o.id)}">Open</button></td></tr>`).join('') || '<tr><td colspan="9" class="mut">No production orders yet. Convert a planned order on the MRP page or create one here.</td></tr>'}</tbody></table></div></div>`;
};

// order detail (modal): header, components vs MM goods issues, operations with confirmations, actions
function orderModal(o) {
  const lc = lastConf(o), canAct = isPPIC();
  const act = {CRTD: `<button class="btn g" data-pa="ord-rel" data-id="${esc(o.id)}">Release (send SPK to MM)</button><button class="btn d" data-pa="ord-del" data-id="${esc(o.id)}">Delete</button>`,
    CNF: `<button class="btn g" data-pa="ord-gr" data-id="${esc(o.id)}">Goods receipt FG into MM</button>`, DLV: `<button class="btn" data-pa="ord-teco" data-id="${esc(o.id)}">Technically complete (TECO)</button>`}[o.status] || '';
  const issued = issuedToSpk(o.spk), nextOp = o.ops.findIndex(op => !op.conf), isSup = state.role === 'sup';
  const holdBox = o.hold ? `<div class="alert w"><b>On hold:</b> shrinkage at ${o.ops.filter(op => op.conf && op.conf.hold && !op.conf.appr).map(op => op.no).join(', ')} is above the tolerance of ${D.pp.tol}% per operation. A supervisor must review and approve it before the order can continue.${isSup ? ` <button class="btn g" data-pa="loss-ok" data-id="${esc(o.id)}">Approve shrinkage</button>` : ''}</div>` : '';
  const rwBox = (o.reworkOrders || []).length ? `<div class="alert">QC rework: ${o.reworkOrders.map(r => `<a href="#" data-pa="ord-open" data-id="${esc(r)}">${esc(r)}</a>`).join(', ')}</div>` : o.rework ? `<div class="alert">Rework order for pcs that failed QC on <a href="#" data-pa="ord-open" data-id="${esc(o.parent)}">${esc(o.parent)}</a>. No new material is issued.</div>` : '';
  return modal(`<h3>Production order ${esc(o.id)} ${ppTag(o.status)}</h3><p class="small mut">${esc(o.spk)} · ${esc(item(o.item).name)} (${esc(o.item)}) · ${o.qty} pcs · priority ${PRIO[o.prio]} · ${fmtD(o.start)} – ${fmtD(o.finish)} · needed by ${fmtD(o.need)}${o.plo && o.plo !== 'manual' ? ` · from ${esc(o.plo)}` : ''}</p>
  ${holdBox}${rwBox}
  ${o.status === 'REL' && !issued && !o.rework ? '<div class="alert w">Released. Waiting for the warehouse to issue the materials to this SPK in MM (MIGO → Goods Issue to SPK).</div>' : ''}
  <h4 style="margin:10px 0 6px">Components (BOM incl. scrap)</h4><div class="scroll"><table><thead><tr><th>Material</th><th class="r">Required</th><th class="r">MM stock</th><th class="r">Issued to SPK</th></tr></thead><tbody>
  ${o.comps.map(c => `<tr><td>${esc(c.mat)}<div class="avail">${esc(mmName(c.mat))}</div></td><td class="r">${qtyU(c.qty, mat(c.mat).base_uom)}</td><td class="r">${qtyU(matStock(c.mat), mat(c.mat).base_uom)}</td><td class="r">${qtyU(issuedToSpk(o.spk, c.mat), mat(c.mat).base_uom)}</td></tr>`).join('')}</tbody></table></div>
  <h4 style="margin:12px 0 6px">Operations</h4><div class="scroll"><table><thead><tr><th>Op.</th><th>Work center</th><th>Dates</th><th class="r">Good / rework</th><th class="r">Weight in → out</th><th class="r">Shrinkage</th><th></th></tr></thead><tbody>
  ${o.ops.map((op, i) => `<tr><td><b>${op.no}</b> ${esc(op.desc)}</td><td>${esc(wc(op.wc).name)}</td><td class="small">${fmtD(op.start)} – ${fmtD(op.finish)}</td><td class="r">${op.conf ? `${op.conf.good} / ${op.conf.rework}` : '–'}</td><td class="r">${op.conf ? `${gr(op.conf.wIn)} → ${gr(op.conf.wOut)}` : '–'}</td><td class="r">${op.conf ? gr(op.conf.loss) + (op.conf.hold ? (op.conf.appr ? ` <span class="tag ok" title="Approved by ${esc(op.conf.appr)}">Approved</span>` : ' <span class="tag b">Hold</span>') : '') : '–'}</td><td class="r">${i === nextOp && ['REL', 'PCNF'].includes(o.status) && canAct && !o.hold ? `<button class="btn g" data-pa="op-conf" data-id="${esc(o.id)}" data-i="${i}">Confirm</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
  ${lc ? `<p class="small" style="margin-top:8px">Total shrinkage ${gr(orderLoss(o))} (${lossPct(o).toFixed(2)}% of the weight into the first operation; tolerance ${D.pp.tol}% per operation)</p>` : ''}
  ${o.gr ? `<div class="alert ok">Received into MM: ${o.gr.qty} pcs, ${gr(o.gr.grams)} on ${fmtD(o.gr.date)}. The pcs are now sellable FG serials in Sales.</div>` : ''}
  <div class="acts" style="margin-top:12px">${canAct && !o.hold ? act : ''}<button class="btn" data-pa="ord-print" data-id="${esc(o.id)}">Print SPK</button><button class="btn p" data-close="1">Close</button></div>`, true);
}

function confModal(o, i) {
  const op = o.ops[i], prev = o.ops[i - 1], wIn = prev && prev.conf ? prev.conf.wOut : o.wStart ? o.wStart : (issuedToSpk(o.spk) && o.comps.filter(c => mat(c.mat).base_uom === 'Gram').reduce((a, c) => a + Math.min(c.qty, issuedToSpk(o.spk, c.mat)), 0)) || o.comps.filter(c => mat(c.mat).base_uom === 'Gram').reduce((a, c) => a + c.qty, 0);
  const isQC = op.wc === 'WC-QC';
  const good = prev && prev.conf ? prev.conf.good : o.qty, plan = Math.round(wIn * (1 - 0.006) * 1000) / 1000;
  return modal(`<h3>Confirm operation ${op.no} · ${esc(op.desc)}</h3><p class="small mut">${esc(o.id)} · ${esc(o.spk)} · ${esc(wc(op.wc).name)} · planned ${opMinutes(op, o.qty)} min</p>
  <div class="fields" style="grid-template-columns:1fr"><div class="f"><label for="cfG">${isQC ? 'Passed QC (pcs)' : 'Good qty (pcs)'}</label><input id="cfG" style="width:100%;min-width:0" type="number" min="0" max="${good}" value="${good}"></div>${isQC ? '<div class="f"><label for="cfR">Failed QC → rework (pcs)</label><input id="cfR" style="width:100%;min-width:0" type="number" min="0" value="0"></div>' : '<input id="cfR" type="hidden" value="0">'}
  <div class="f"><label for="cfI">Weight in (g)</label><input id="cfI" style="width:100%;min-width:0" type="number" step="0.001" min="0" value="${Math.round(wIn * 1000) / 1000}"></div><div class="f"><label for="cfO">Weight out (g)</label><input id="cfO" style="width:100%;min-width:0" type="number" step="0.001" min="0" value="${plan}"></div>
  <div class="f"><label for="cfM">Actual time (min)</label><input id="cfM" style="width:100%;min-width:0" type="number" min="0" value="${opMinutes(op, o.qty)}"></div><div class="f"><label for="cfN">Note</label><input id="cfN" style="width:100%;min-width:0" placeholder="optional"></div></div>
  <p class="small mut">Shrinkage (susut) = weight in − weight out, recorded per operation so the gold loss is visible per stage. Above ${D.pp.tol}% the order is put on hold until a supervisor approves it.${isQC ? ' Pcs that fail QC go to a rework order (finishing, polishing, QC again) with their share of the weight.' : ''}</p>
  <div class="acts"><button class="btn g" data-pa="op-conf-ok" data-id="${esc(o.id)}" data-i="${i}">Save confirmation</button><button class="btn" data-pa="ord-open" data-id="${esc(o.id)}">Back</button></div>`);
}

function spkHTML(o) {
  return `<h2>SURAT PERINTAH KERJA (SPK)</h2><p><b>${esc(o.spk)}</b> · production order ${esc(o.id)} · ${esc(COMPANY.name)}</p>
  <table><tbody><tr><td>Product</td><td><b>${esc(item(o.item).name)}</b> (${esc(o.item)}, ${esc(item(o.item).kadar)})</td></tr><tr><td>Quantity</td><td>${o.qty} pcs</td></tr><tr><td>Schedule</td><td>${fmtD(o.start)} – ${fmtD(o.finish)} (needed by ${fmtD(o.need)})</td></tr><tr><td>Priority</td><td>${PRIO[o.prio]}</td></tr></tbody></table>
  <h3>Components</h3><table><thead><tr><th>Material</th><th>Description</th><th>Qty</th></tr></thead><tbody>${o.comps.map(c => `<tr><td>${esc(c.mat)}</td><td>${esc(mmName(c.mat))}</td><td>${qtyU(c.qty, mat(c.mat).base_uom)}</td></tr>`).join('')}</tbody></table>
  <h3>Operations</h3><table><thead><tr><th>Op.</th><th>Work center</th><th>Description</th><th>Dates</th><th>Good</th><th>Weight in</th><th>Weight out</th><th>Sign</th></tr></thead><tbody>${o.ops.map(op => `<tr><td>${op.no}</td><td>${esc(wc(op.wc).name)}</td><td>${esc(op.desc)}</td><td>${fmtD(op.start)} – ${fmtD(op.finish)}</td><td>${op.conf ? op.conf.good : ''}</td><td>${op.conf ? gr(op.conf.wIn) : ''}</td><td>${op.conf ? gr(op.conf.wOut) : ''}</td><td></td></tr>`).join('')}</tbody></table>`;
}

function bomModal(itId) {
  const b = bomFor(itId), it = item(itId);
  const opts = (sel) => MMX.mats.filter(m => ['RM', 'SC'].includes(m.category)).map(m => `<option value="${esc(m.material_code)}" ${m.material_code === sel ? 'selected' : ''}>${esc(m.material_code)} · ${esc(m.name)}</option>`).join('') || `<option>${esc(sel || '')}</option>`;
  return modal(`<h3>Edit BOM · ${esc(it.name)}</h3><p class="small mut">${esc(itId)} · ${esc(it.kadar)} · quantities per 1 pcs in the MM base unit</p>
  <div class="f" style="margin-bottom:8px"><label for="bSt">BOM status</label><select id="bSt"><option ${b.status === 'Final' ? 'selected' : ''}>Final</option><option ${b.status === 'Sample' ? 'selected' : ''}>Sample</option></select></div>
  <div class="scroll"><table><thead><tr><th>Component</th><th class="r">Qty / pcs</th><th class="r">Scrap %</th><th>Note</th></tr></thead><tbody>
  ${[...b.comps, {mat: '', qty: '', scrap: '', note: ''}].map((c, k) => `<tr><td><select id="bM${k}"><option value="">${k === b.comps.length ? '+ add component' : '(remove)'}</option>${opts(c.mat)}</select></td><td class="r"><input id="bQ${k}" type="number" step="0.001" min="0" value="${c.qty}" style="width:84px;text-align:right"></td><td class="r"><input id="bS${k}" type="number" step="0.5" min="0" value="${c.scrap}" style="width:64px;text-align:right"></td><td><input id="bN${k}" value="${esc(c.note || '')}"></td></tr>`).join('')}</tbody></table></div>
  <div class="acts" style="margin-top:12px"><button class="btn g" data-pa="bom-save" data-id="${esc(itId)}" data-n="${b.comps.length + 1}">Save BOM</button><button class="btn" data-close="1">Cancel</button></div>`, true);
}

function newOrderModal() {
  return modal(`<h3>New production order</h3><div class="fields" style="grid-template-columns:1fr"><div class="f"><label for="noIt">Product</label><select id="noIt">${D.items.map(it => `<option value="${esc(it.id)}">${esc(it.name)} (${esc(it.kadar)})</option>`).join('')}</select></div>
  <div class="f"><label for="noQ">Quantity (pcs)</label><input id="noQ" type="number" min="1" value="5"></div><div class="f"><label for="noN">Needed by</label><input id="noN" type="date" value="${ds(addDays(today(), 14))}"></div>
  <div class="f"><label for="noP">Priority</label><select id="noP">${Object.entries(PRIO).map(([k, l]) => `<option value="${k}" ${k === '2' ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
  <div class="acts"><button class="btn g" data-pa="ord-new-ok">Create</button><button class="btn" data-close="1">Cancel</button></div>`);
}

// ---------- actions (data-pa) and field changes (data-pf) of the PP pages
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-pa]'); if (!t || t.disabled) return;
  e.preventDefault(); e.stopPropagation();
  const a = t.dataset.pa, id = t.dataset.id; ensurePP();
  const o = D.pp.orders.find(x => x.id === id), p = D.pp.plos.find(x => x.id === id);
  if (['ord-open', 'ord-print'].includes(a)) {
    if (MMX.at === 0 || Date.now() - MMX.at > 15000) await loadMM(true);
    if (a === 'ord-print') return printHTML(`SPK ${o.spk}`, spkHTML(o));
    return orderModal(o);
  }
  if (a === 'loss-ok') { if (state.role !== 'sup') return toast('Only a supervisor can approve shrinkage', true); approveLoss(o); render(); toast(`Shrinkage on ${o.id} approved`); return orderModal(o); }
  if (!isPPIC()) return toast('Only Production Planning can change production planning data', true);
  if (a === 'mrp-run') { await loadMM(true); const r = runMRP(); toast(`MRP finished: ${r.plos} planned order(s), ${r.preqs} purchase requisition(s)${MMX.err ? ' (MM stock not available)' : ''}`, !!MMX.err); return render(); }
  if (a === 'plo-conv') { const n = convertPlo(p); toast(`Production order ${n.id} created (${n.spk})`); return render(); }
  if (a === 'plo-del') { D.pp.plos = D.pp.plos.filter(x => x !== p); log(id, 'Planned order deleted'); return render(); }
  if (a === 'preq-send') { const r = D.pp.preqs.find(x => x.id === id); r.state = 'Sent to MM'; log(r.id, `Purchase requisition sent to MM Purchasing: ${qtyU(r.qty, r.uom)} ${r.mat}`); toast(`${r.id} sent to MM: a purchase order is created for the warehouse (MIGO goods receipt)`); render(); setTimeout(() => loadMM(true).then(render), 1500); return; }
  if (a === 'cap-level') { const n = levelCapacity(); toast(n ? `${n} order move(s) to level the capacity` : 'No overload that can be leveled (released orders are not moved)'); return render(); }
  if (a === 'pir-add') { const q = +$('#pirQ').value; if (!(q > 0)) return toast('Enter a quantity', true); D.pp.pirs.push({id: nextNo('pir', 'PIR'), item: $('#pirIt').value, month: $('#pirM').value, qty: q}); toast('Forecast added'); return render(); }
  if (a === 'pir-del') { D.pp.pirs = D.pp.pirs.filter(x => x.id !== id); return render(); }
  if (a === 'bom-edit') { if (!MMX.at) await loadMM(true); return bomModal(id); }
  if (a === 'bom-save') {
    const b = bomFor(id), comps = [];
    for (let k = 0; k < +t.dataset.n; k++) { const m = $('#bM' + k).value, q = +$('#bQ' + k).value; if (m && q > 0) comps.push({mat: m, qty: q, scrap: +$('#bS' + k).value || 0, note: $('#bN' + k).value}); }
    if (!comps.length) return toast('A BOM needs at least one component', true);
    b.comps = comps; b.status = $('#bSt').value; log(id, `BOM changed (${b.status}, ${comps.length} components)`); closeModal(); toast('BOM saved'); return render();
  }
  if (a === 'ord-new') return newOrderModal();
  if (a === 'ord-new-ok') { const n = createOrder($('#noIt').value, $('#noQ').value, $('#noN').value, $('#noP').value); closeModal(); toast(`Production order ${n.id} created`); return render(); }
  if (a === 'ord-del') { D.pp.orders = D.pp.orders.filter(x => x !== o); log(id, 'Production order deleted'); closeModal(); return render(); }
  if (a === 'ord-rel') {
    await loadMM(true);
    const miss = missingParts(o);
    if (miss.length) return toast(`Missing parts in MM: ${miss.map(c => `${c.mat} short ${qtyU(c.qty - c.avail, mat(c.mat).base_uom)}`).join(', ')}. Run MRP to create purchase requisitions.`, true);
    releaseOrder(o); render(); toast(`${o.spk} released and sent to MM`); return orderModal(o);
  }
  if (['op-conf', 'op-conf-ok', 'ord-gr'].includes(a) && o.hold) return toast('This order is on hold: shrinkage above tolerance needs supervisor approval first', true);
  if (a === 'op-conf') return confModal(o, +t.dataset.i);
  if (a === 'op-conf-ok') {
    const c = {good: $('#cfG').value, rework: $('#cfR').value, wIn: $('#cfI').value, wOut: $('#cfO').value, min: $('#cfM').value, note: $('#cfN').value};
    if (!(+c.good >= 0) || !(+c.wIn > 0) || !(+c.wOut >= 0)) return toast('Fill in quantity and weights', true);
    if (+c.wOut > +c.wIn) return toast('Weight out cannot be more than weight in', true);
    if (+c.rework > 0 && +c.good + +c.rework > (o.ops[+t.dataset.i - 1] && o.ops[+t.dataset.i - 1].conf ? o.ops[+t.dataset.i - 1].conf.good : o.qty)) return toast('Passed + failed cannot be more than the pcs received', true);
    confirmOp(o, +t.dataset.i, c); render(); toast(o.hold ? 'Confirmed, but shrinkage is above tolerance: the order waits for supervisor approval' : `Operation ${o.ops[+t.dataset.i].no} confirmed`, o.hold); return orderModal(o);
  }
  if (a === 'ord-gr') { if (!lastConf(o) || !lastConf(o).conf.good) return toast('No good quantity confirmed', true); receiveFG(o); render(); toast(`${o.gr.qty} pcs received into the MM main warehouse`); return orderModal(o); }
  if (a === 'ord-teco') { tecoOrder(o); render(); return orderModal(o); }
}, true);

document.addEventListener('change', e => {
  const t = e.target.closest('[data-pf]'); if (!t || !D || !D.pp) return;
  const f = t.dataset.pf, id = t.dataset.id, v = t.value;
  if (!isPPIC()) return;
  if (f === 'pp-tol') { D.pp.tol = Math.max(0, +v || 0); log('PP', `Shrinkage tolerance set to ${D.pp.tol}%`); }
  if (f === 'wc-hrs' || f === 'wc-units') { const w = wc(id); w[f === 'wc-hrs' ? 'hrs' : 'units'] = Math.max(1, +v || 1); }
  if (f === 'op-setup' || f === 'op-run') { const r = D.pp.routings.find(x => x.id === id); r.ops[+t.dataset.i][f === 'op-setup' ? 'setup' : 'run'] = Math.max(0, +v || 0); }
  if (f === 'pir-qty') { const p = D.pp.pirs.find(x => x.id === id); p.qty = Math.max(0, +v || 0); }
  if (f === 'plo-prio') { const p = D.pp.plos.find(x => x.id === id); p.prio = +v; }
  if (f === 'ord-prio') { const o = D.pp.orders.find(x => x.id === id); o.prio = +v; }
  if (f === 'plo-start' && v) { const p = D.pp.plos.find(x => x.id === id); scheduleFwd(p, new Date(v)); }
  if (f === 'ord-start' && v) { const o = D.pp.orders.find(x => x.id === id); scheduleFwd(o, new Date(v)); log(o.id, `Rescheduled to start ${fmtD(v)}`); }
  render();
});
