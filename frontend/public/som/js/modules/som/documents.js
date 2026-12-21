/* SOM: attachments, OCR order scan, printed documents, Excel export */
const FKEY = 'megah-erp-som-files-v4';
let FILES = []; try { FILES = JSON.parse(localStorage.getItem(FKEY) || '[]'); } catch (e) { FILES = []; }
function saveFiles() { try { localStorage.setItem(FKEY, JSON.stringify(FILES)); return true; } catch (e) { toast('Browser storage is full: delete some attachments first', true); return false; } }
const ATT_TYPES = ['Customer PO / order', 'Signed quotation', 'Down payment receipt', 'Transfer / EDC proof', 'Customer ID (KTP / NPWP)', 'Other'];
const attList = doc => FILES.filter(f => f.doc === doc);
const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const XLS = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
function readUpload(f) {
  return new Promise((res, rej) => {
    if (f.type === 'application/pdf') {
      if (f.size > 1.5e6) return rej(new Error('PDF is too large (max 1.5 MB)'));
      const r = new FileReader(); r.onload = () => res({mime: f.type, size: f.size, data: r.result}); r.onerror = () => rej(new Error('The file could not be read')); return r.readAsDataURL(f);
    }
    if (!/^image\//.test(f.type)) return rej(new Error('Only photos (JPG / PNG) or PDF files are allowed'));
    const img = new Image(), u = URL.createObjectURL(f);
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      const data = c.toDataURL('image/jpeg', .78); res({mime: 'image/jpeg', size: Math.round(data.length * .75), data});
    };
    img.onerror = () => rej(new Error('The image could not be read')); img.src = u;
  });
}
function addAttachment(doc, type, name, up) {
  const f = {id: 'F' + Date.now() + Math.floor(Math.random() * 1000), doc, type, name, mime: up.mime, size: up.size, data: up.data, t: Date.now(), user: role().name};
  FILES.push(f); if (!saveFiles()) { FILES.pop(); return null; }
  log(doc, `Attachment uploaded: ${type} (${name})`); return f;
}
async function onFile(t) {
  const f = t.files && t.files[0]; const ocr = t.dataset.ocr, doc = t.dataset.att, type = t.dataset.atype || ($('#attType') ? $('#attType').value : 'Other'); t.value = '';
  if (!f) return;
  if (!sells()) return toast('Only Sales or the Sales Supervisor can upload SOM documents', true);
  if (ocr) return ocrStart(f);
  try { const up = await readUpload(f); if (addAttachment(doc, type, f.name, up)) { toast(`${type} uploaded to ${doc}`); render(); } } catch (e) { toast(e.message, true); }
}
const attCard = doc => {
  const fs = attList(doc), up = sells();
  return `<div class="card"><h3 style="margin-bottom:6px;font-size:16px">Attachments</h3>${fs.map(f => `<div class="att"><span class="ic">${f.mime === 'application/pdf' ? 'PDF' : 'IMG'}</span><div style="min-width:0"><b>${esc(f.type)}</b><div class="small mut" style="overflow-wrap:anywhere">${esc(f.name)} · ${Math.max(1, Math.round(f.size / 1024))} KB</div><div class="small mut">${esc(f.user)}, ${fmtT(f.t)}</div><div class="acts" style="margin-top:6px"><button class="btn" data-act="att-view" data-id="${f.id}">View</button>${up ? `<button class="btn d" data-act="att-del" data-id="${f.id}">Delete</button>` : ''}</div></div></div>`).join('') || '<div class="mut small">No attachments yet.</div>'}
  ${up ? `<div class="acts" style="margin-top:10px"><select class="inp" id="attType" style="flex:1 1 100%;width:100%" aria-label="Attachment type">${ATT_TYPES.map(x => `<option>${x}</option>`).join('')}</select><label class="btn p" style="flex:1">Upload file<input type="file" accept="image/*,application/pdf" data-att="${esc(doc)}" hidden></label></div><p class="small mut" style="margin:6px 0 0">Photo (compressed automatically) or PDF up to 1.5 MB: customer PO, signed quotation, down payment receipt, transfer proof, customer ID.</p>` : ''}</div>`;
};

/* OCR: read a photo of a customer order and fill the quotation */
async function ocrStart(f) {
  let up; try { up = await readUpload(f); } catch (e) { return toast(e.message, true); }
  if (up.mime === 'application/pdf') return toast('OCR needs a photo (JPG / PNG), not a PDF', true);
  modal(`<h3>Reading the order photo…</h3><img src="${up.data}" alt="Order photo" style="max-width:100%;max-height:220px;border-radius:10px;display:block;margin:8px 0"><p class="small mut" id="ocrP">Loading the OCR engine…</p>`);
  try {
    await lib(TESS);
    const r = await Tesseract.recognize(up.data, 'eng', {logger: m => { const p = $('#ocrP'); if (p && m.status) p.textContent = m.status + (m.progress ? ` ${Math.round(m.progress * 100)}%` : ''); }});
    state.ocr = {up, name: f.name}; ocrReview(r.data.text);
  } catch (e) { modal(`<h3>OCR failed</h3><p>${esc(e.message || e)}</p><div class="acts"><button class="btn" data-close="1">Close</button></div>`); }
}
function parseOrder(text) {
  const T = text.toLowerCase().replace(/\s+/g, ' ');
  const words = c => c.name.toLowerCase().split(' ').filter(w => w.length > 3 && !['toko', 'mas', 'emas', 'mrs.', 'mr.'].includes(w));
  const c = D.customers.find(c => c.id !== 'C001' && T.includes(c.name.toLowerCase())) || D.customers.find(c => c.id !== 'C001' && words(c).length && words(c).every(w => T.includes(w)));
  const lines = [];
  text.split(/\n/).forEach(row => {
    const r = row.toLowerCase().replace(/\s+/g, ' ');
    const s = D.serials.find(s => r.includes(s.id.toLowerCase()));
    if (s) return lines.push({serial: s.id, item: s.item, qty: 1, disc: 0});
    const it = D.items.find(i => r.includes(i.id.toLowerCase()) || r.includes(i.name.toLowerCase())); if (!it) return;
    const m = r.match(/(\d+)\s*(x|pcs|pc|pieces?|unit)\b/) || r.match(/^\W*(\d+)\s+[a-z]/);
    const dm = r.match(/(\d+(?:[.,]\d+)?)\s*%/);
    lines.push({item: it.id, qty: Math.min(20, Math.max(1, m ? +m[1] : 1)), disc: dm ? +dm[1].replace(',', '.') : 0});
  });
  return {cust: c, lines};
}
const ocrSummary = p => `<div class="small" style="margin:10px 0;line-height:1.6"><b>Customer:</b> ${p.cust ? esc(p.cust.name) : '<span class="mut">not found; the current customer is kept</span>'}<br><b>Products found:</b> ${p.lines.length ? p.lines.map(l => esc(l.serial ? 'serial ' + l.serial : `${l.qty} × ${item(l.item).name}${l.disc ? ' (disc ' + l.disc + '%)' : ''}`)).join(', ') : '<span class="mut">none</span>'}</div>`;
function ocrReview(text) {
  modal(`<h3>Order scan result</h3><p class="small mut">Check and correct the text read from the photo, then apply it. Product names, product codes, serial numbers and customer names are recognised.</p><textarea id="ocrT" rows="8" class="inp" style="width:100%;font-family:ui-monospace,monospace;font-size:13px">${esc(text)}</textarea><div id="ocrR">${ocrSummary(parseOrder(text))}</div><div class="acts"><button class="btn" data-act="ocr-reparse">Re-read text</button><button class="btn g" data-act="ocr-apply">Apply to quotation</button><button class="btn" data-close="1">Cancel</button></div>`);
}
function addLine(so, it, disc = 0) {
  const s = D.serials.find(x => x.item === it && x.status === 'Available' && !so.lines.some(l => l.serial === x.id) && ['WFG', 'L-TP', 'L-CB', 'L-CS', 'L-EV'].includes(x.loc));
  if (s) so.lines.push({item: it, serial: s.id, berat: s.berat, qty: 1, disc});
  return !!s;
}

/* print-ready documents (quotation / SO and POS receipt) */
const PRINT_CSS = `*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#111;font-size:11.5px;line-height:1.45;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.hd{display:flex;align-items:center;gap:12px;border-bottom:3px solid #c9a24a;padding-bottom:10px;margin-bottom:12px}.logo{width:42px;height:42px;border-radius:9px;background:linear-gradient(135deg,#f0cf86,#c9a24a);color:#13295a;font:800 24px Arial;display:flex;align-items:center;justify-content:center;flex:none}
.co{font-size:16px;color:#13295a;font-weight:800}.ttl{margin-left:auto;text-align:right;font:800 22px Arial;color:#13295a}.sm{font-size:10px;color:#555;font-weight:400}
table{width:100%;border-collapse:collapse}.meta td{padding:3px 6px;vertical-align:top}.meta td:nth-child(odd){color:#555;width:17%}
.ln{margin:10px 0}.ln th{background:#13295a;color:#fff;text-align:left;padding:6px 5px;font-size:10px}.ln td{border-bottom:1px solid #ddd;padding:6px 5px;vertical-align:top}.ln tfoot td{border-top:2px solid #13295a;border-bottom:0;font-size:13px}
.r{text-align:right}.c{text-align:center}.sig{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin-top:26px;text-align:center}.sig b{display:block;border-top:1px solid #999;margin-top:56px;padding-top:4px}
hr{border:0;border-top:1px dashed #999;margin:8px 0}@page{size:A4;margin:14mm}
.lh{display:flex;gap:14px;align-items:center;border-bottom:3px solid #c9a24a;padding-bottom:10px}.lh .logo{width:56px;height:56px;border-radius:12px;font-size:32px}
.lh .co{font-weight:400;font-size:10.5px;color:#444}.lh .co b{display:block;font-size:19px;color:#13295a;letter-spacing:.05em;margin-bottom:2px}.lh .co span{display:block}
.dt{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;margin:16px 0 12px}.dt .t{font:800 26px Arial;color:#13295a;letter-spacing:.06em}.dt .sub{color:#9c7424;font-size:12px;font-style:italic}
.kv{width:auto}.kv td{padding:2px 0 2px 12px;vertical-align:top}.kv td:first-child{color:#555;white-space:nowrap;padding-left:0}
.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}.box{border:1px solid #d9d9d9;border-radius:6px;padding:10px 12px}
.cap{font-size:9.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#9c7424;margin-bottom:4px}
.intro{margin:14px 0 4px}.sum{display:grid;grid-template-columns:1fr 280px;gap:18px;align-items:start;margin-top:4px}
.words{border-left:3px solid #c9a24a;background:#faf6ec;padding:8px 10px}.words i{display:block;margin-top:2px}
.tot td{padding:3px 0}.tot td:last-child{text-align:right}.tot tr.g td{border-top:2px solid #13295a;padding-top:6px;font-size:14px;font-weight:800;color:#13295a}
.tc{margin-top:14px;font-size:10.5px}.tc ol{margin:4px 0 0;padding-left:18px}.tc li{margin:2px 0}
.foot{margin-top:18px;border-top:1px solid #ddd;padding-top:6px;font-size:9px;color:#777;text-align:center}
.ln,.tot,.sig,.box{break-inside:avoid}`;
function printHTML(title, body, narrow) {
  const f = document.createElement('iframe'); f.title = title; f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
  const w = f.contentWindow; w.document.open();
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PRINT_CSS}${narrow ? '@page{size:80mm 200mm;margin:4mm}body{font-size:11px}' : ''}</style></head><body>${body}</body></html>`); w.document.close();
  w.onafterprint = () => setTimeout(() => f.remove(), 500); setTimeout(() => f.remove(), 120000);
  setTimeout(() => { w.focus(); w.print(); }, 250);
}
const PHEAD = (title, no) => LETTERHEAD() + `<div class="dt"><div class="t">${title}</div><table class="kv"><tr><td>Number</td><td><b>${esc(no)}</b></td></tr></table></div>`;
const PTOT = (cols, rows) => rows.map(([l, v, b]) => `<tr><td colspan="${cols}" class="r">${b ? '<b>' + l + '</b>' : l}</td><td class="r">${b ? '<b>' + rp(v) + '</b>' : rp(v)}</td></tr>`).join('');
// amount in Indonesian words for printed documents ("terbilang")
const terbilang = n => {
  const s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  const f = x => x < 12 ? s[x] : x < 20 ? f(x - 10) + ' belas' : x < 100 ? f(Math.floor(x / 10)) + ' puluh' + (x % 10 ? ' ' + f(x % 10) : '')
    : x < 200 ? 'seratus' + (x - 100 ? ' ' + f(x - 100) : '') : x < 1000 ? f(Math.floor(x / 100)) + ' ratus' + (x % 100 ? ' ' + f(x % 100) : '')
    : x < 2000 ? 'seribu' + (x - 1000 ? ' ' + f(x - 1000) : '') : x < 1e6 ? f(Math.floor(x / 1e3)) + ' ribu' + (x % 1e3 ? ' ' + f(x % 1e3) : '')
    : x < 1e9 ? f(Math.floor(x / 1e6)) + ' juta' + (x % 1e6 ? ' ' + f(x % 1e6) : '') : x < 1e12 ? f(Math.floor(x / 1e9)) + ' miliar' + (x % 1e9 ? ' ' + f(x % 1e9) : '')
    : f(Math.floor(x / 1e12)) + ' triliun' + (x % 1e12 ? ' ' + f(x % 1e12) : '');
  const v = Math.floor(Math.abs(+n || 0)), w = v ? f(v) : 'nol';
  return w.charAt(0).toUpperCase() + w.slice(1) + ' rupiah';
};
const LETTERHEAD = () => { const C = D.org.cc; return `<div class="lh"><div class="logo">M</div><div class="co"><b>${esc(C.name.toUpperCase())}</b><span>Gold &amp; Silver Jewelry · Manufacturer &amp; Retailer</span><span>${esc(C.addr || '')}</span><span>Tel ${esc(C.phone || '-')} · ${esc(C.email || '')} · NPWP ${esc(C.npwp || '-')}</span></div></div>`; };
// printed inquiry / quotation / sales order, laid out as a physical business document
function soDocHTML(so) {
  const c = cust(so.cust), k = kindOf(so), pl = D.pricelists.find(p => p.id === so.pl) || {};
  const net = Math.round(soTotal(so)), tax = taxOf(net), base = Math.round(soBase(so)), total = net + tax, term = soTerm(so);
  const T = {INQ: ['INQUIRY', 'Permintaan Penawaran'], QUO: ['QUOTATION', 'Penawaran Harga'], SO: ['SALES ORDER', 'Konfirmasi Pesanan']}[k];
  const valid = so.validTo || ds(addDays(so.date, 14));
  const kv = rows => `<table class="kv">${rows.filter(Boolean).map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>`;
  const intro = {INQ: `We have recorded your inquiry for the items below. A quotation will follow.`, QUO: `Dear Sir / Madam,<br>Thank you for your interest in our products. We are pleased to offer the following items:`, SO: `Dear Sir / Madam,<br>Thank you for your order. We confirm the following items:`}[k];
  const terms = [
    k === 'QUO' ? `Prices follow the gold price per gram on the quotation date and are valid until <b>${fmtD(valid)}</b>. After that date, prices follow the gold rate on the confirmation date.` : `Prices follow the gold price per gram on the order date.`,
    'Weights are the actual weights of the FG serials listed.',
    `Goods are available from stock and can be delivered from ${fmtD(so.reqDate || so.date)}.`,
    `Payment: ${term ? `${term} days after the invoice date, by transfer to the company account stated on the invoice` : 'cash or transfer, before or on delivery'}. Totals include PPN ${esc(D.rules.ppn)}%.`,
    'Goods remain the property of ' + esc(D.org.cc.name) + ' until paid in full.',
    k === 'QUO' ? 'To accept this offer, sign and stamp this quotation and return it to us, or send your purchase order quoting the number above.' : 'Please check this confirmation and notify us within 2 working days of any difference.'];
  return LETTERHEAD() + `
  <div class="dt"><div><div class="t">${T[0]}</div><div class="sub">${T[1]}</div></div>
  ${kv([['Number', `<b>${esc(so.id)}</b>`], ['Date', fmtD(so.date)], k === 'QUO' && ['Valid until', fmtD(valid)], so.ref && ['Reference', esc(so.ref)]])}</div>
  <div class="two"><div class="box"><div class="cap">To / Kepada</div><b style="font-size:13px">${esc(c.name)}</b><br>${esc(c.addr || '')}${c.addr ? '<br>' : ''}Tel ${esc(c.phone || '-')}<br><span class="sm">Customer no. ${esc(c.id)} · ${esc(c.tipe)}</span></div>
  <div class="box"><div class="cap">Details</div>${kv([['Customer PO', esc(so.po || '–')], ['Sales employee', esc(so.user)], ['Payment terms', term ? term + ' days' : 'Cash'], ['Requested delivery', so.reqDate ? fmtD(so.reqDate) : '–'], ['Shipping point', esc(shp(so.shipPt).name)], ['Sales area', esc(salesArea(so))], ['Pricelist', esc(pl.name || '')]])}</div></div>
  <p class="intro">${intro}</p>
  <table class="ln"><thead><tr><th>No</th><th>Description</th><th>Serial FG</th><th>Karat</th><th class="r">Weight</th><th class="r">Price / gram</th><th class="r">Making fee</th><th class="r">Disc</th><th class="r">Amount (Rp)</th></tr></thead><tbody>${so.lines.map((l, i) => { const it = item(l.item); return `<tr><td>${i + 1}</td><td><b>${esc(it.name)}</b><br><span class="sm">${esc(it.id)} · ${esc(it.cat)}</span></td><td>${esc(l.serial)}</td><td>${esc(it.kadar)}</td><td class="r">${gr(l.berat)}</td><td class="r">${rp(linePpg(l, so.pl)).replace('Rp ', '')}</td><td class="r">${rp(lineFee(l)).replace('Rp ', '')}</td><td class="r">${+l.disc || 0}%</td><td class="r">${rp(lineCalc(l, so.pl).sub).replace('Rp ', '')}</td></tr>`; }).join('') || '<tr><td colspan="9" class="c">No items</td></tr>'}</tbody></table>
  <div class="sum"><div class="words"><div class="cap" style="margin:0">Terbilang</div><i>${terbilang(total)}</i></div>
  <table class="tot"><tr><td>Gross value</td><td>${rp(base)}</td></tr>${base - net ? `<tr><td>Discount</td><td>– ${rp(base - net)}</td></tr>` : ''}<tr><td>Net value (DPP)</td><td>${rp(net)}</td></tr><tr><td>PPN ${esc(D.rules.ppn)}%</td><td>${rp(tax)}</td></tr><tr class="g"><td>Total</td><td>${rp(total)}</td></tr></table></div>
  ${so.note ? `<p><b>Notes:</b> ${esc(so.note)}</p>` : ''}
  ${k === 'INQ' ? '' : `<div class="tc"><div class="cap">Terms &amp; conditions</div><ol>${terms.map(t => `<li>${t}</li>`).join('')}</ol></div>`}
  <div class="sig"><div>Prepared by<b>${esc(so.user)}</b>Name &amp; signature</div><div>Approved by<b>${esc(so.approvedBy || 'Sales Supervisor')}</b>Name &amp; signature</div><div>${k === 'QUO' ? 'Accepted by customer' : 'Customer'}<b>${esc(c.name)}</b>Signature, stamp &amp; date</div></div>
  <div class="foot">${esc(D.org.cc.name)} · Company code ${esc(D.org.cc.id)} · ${esc(T[0].charAt(0) + T[0].slice(1).toLowerCase())} ${esc(so.id)} · printed ${fmtT(Date.now())} from Megah ERP</div>`;
}
// invoice, debit memo, pro forma or credit memo
function billDocHTML(i, title) {
  const c = cust(i.cust), lines = i.lines || [];
  return PHEAD(title, i.id) + `<table class="meta"><tr><td>Bill-to party</td><td><b>${esc(c.name)}</b> (${esc(c.id)})<br>${esc(c.phone)}</td><td>Billing date</td><td>${fmtD(i.date)}</td></tr>
  <tr><td>Reference</td><td>${esc([...(i.sos || (i.so ? [i.so] : [])), ...(i.dos || []), i.pos, i.ref, i.inv].filter(Boolean).join(', ') || '–')}</td><td>${i.due ? 'Due date' : 'Payment terms'}</td><td>${i.due ? fmtD(i.due) : (c.termin ? c.termin + ' days' : 'Cash')}</td></tr>
  ${i.reason ? `<tr><td>Reason</td><td colspan="3">${esc(i.reason)}</td></tr>` : ''}</table>
  <table class="ln"><thead><tr><th>No</th><th>Description</th><th>Serial FG</th><th class="r">Amount</th></tr></thead><tbody>${lines.map((l, k) => `<tr><td>${(k + 1) * 10}</td><td>${esc(l.desc || item(l.item).name)}</td><td>${esc(l.serial || '–')}</td><td class="r">${rp(l.sub)}</td></tr>`).join('')}</tbody>
  <tfoot>${PTOT(3, [...(i.disc ? [['Gross value', i.base], ['Discount', i.disc]] : []), ['Net value (DPP)', i.net], [`PPN ${D.rules.ppn}%`, i.tax], ['Total incl. PPN', i.total, 1]])}</tfoot></table>
  ${title === 'PRO FORMA INVOICE' ? '<p class="sm">Pro forma invoice for information or customs purposes only. It is not a demand for payment and is not posted to accounts receivable.</p>' : ''}
  <div class="sig"><div>Finance<b> </b></div><div></div><div>Customer<b>${esc(c.name)}</b></div></div>`;
}
function receiptHTML(p) {
  return `<div class="c"><b style="font-size:13px">PT MEGAH ABADI</b><br>${esc(br(p.branch).name)}<br><br><b>RECEIPT</b><br>${esc(p.id)}<br>${fmtT(p.t)}</div><hr>Customer: ${esc(cust(p.cust).name)}<br>Session: ${esc(p.session || '-')}<hr>
  <table>${p.lines.map(l => `<tr><td style="padding:3px 0">${esc(item(l.item).name)}<br><span class="sm">${esc(l.serial)} · ${esc(item(l.item).kadar)} · ${gr(l.berat)}</span></td><td class="r">${rp(l.sub)}</td></tr>`).join('')}</table><hr>
  <table><tr><td>Subtotal (DPP)</td><td class="r">${rp(p.net ?? p.total)}</td></tr><tr><td>PPN ${D.rules.ppn}%</td><td class="r">${rp(p.tax || 0)}</td></tr><tr><td><b>TOTAL</b></td><td class="r"><b>${rp(p.total)}</b></td></tr><tr><td>Payment</td><td class="r">${esc(p.method)}</td></tr></table><hr><div class="c sm">Keep this receipt as proof of purchase.<br>Each item is identified by its FG serial number.<br>Thank you.</div>`;
}

/* Excel export (ExcelJS), CSV fallback when offline */
async function exportXlsx(fname, sheets) {
  toast('Preparing the Excel file…');
  try {
    await lib(XLS);
    const wb = new ExcelJS.Workbook(); wb.creator = 'PT Megah Abadi ERP'; wb.created = new Date();
    sheets.forEach(s => {
      const ws = wb.addWorksheet(s.name);
      ws.addRow([`PT Megah Abadi – ${s.title || s.name}`]).font = {bold: true, size: 14, color: {argb: 'FF13295A'}};
      ws.addRow([`Exported ${fmtT(Date.now())} by ${role().name}`]).font = {italic: true, color: {argb: 'FF666666'}};
      ws.addRow([]);
      const h = ws.addRow(s.cols.map(c => c[0])); h.eachCell(c => { c.font = {bold: true, color: {argb: 'FFFFFFFF'}}; c.fill = {type: 'pattern', pattern: 'solid', fgColor: {argb: 'FF13295A'}}; });
      s.rows.forEach(r => ws.addRow(r));
      s.cols.forEach((c, i) => { const col = ws.getColumn(i + 1); col.width = c[1] || 16; if (c[2]) col.eachCell((cell, n) => { if (n > 4) cell.numFmt = c[2] === 'rp' ? '"Rp" #,##0' : c[2]; }); });
      if (s.total) { const t = ws.addRow(s.cols.map((c, i) => i === 0 ? 'Total' : c[2] === 'rp' ? s.rows.reduce((a, r) => a + (+r[i] || 0), 0) : '')); t.font = {bold: true}; t.eachCell((cell, n) => { if (s.cols[n - 1][2] === 'rp') cell.numFmt = '"Rp" #,##0'; }); }
      ws.views = [{state: 'frozen', ySplit: 4}];
    });
    const buf = await wb.xlsx.writeBuffer();
    dl(new Blob([buf], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}), `${fname}.xlsx`); toast('Excel file downloaded');
  } catch (e) {
    const s = sheets[0], q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    dl(new Blob(['﻿' + [s.cols.map(c => c[0]), ...s.rows].map(r => r.map(q).join(',')).join('\r\n')], {type: 'text/csv'}), `${fname}.csv`);
    toast('Excel library unavailable (offline): downloaded as CSV instead');
  }
}
function exportWhat(w) {
  const stamp = ds(today()), RP = 'rp';
  if (w === 'journal') return exportXlsx(`Journal-Entries-${stamp}`, [{name: 'Journal', title: 'Journal entries (company code ' + D.org.cc.id + ')',
    cols: [['Entry', 18], ['Date', 13], ['Reference', 20], ['Text', 40], ['Account', 9], ['Account name', 30], ['Debit', 17, RP], ['Credit', 17, RP]],
    rows: D.journals.flatMap(j => j.lines.map(l => [j.id, fmtD(j.date), j.ref, j.text, l.acc, accName(l.acc), l.dr || '', l.cr || '']))}]);
  if (['inquiries', 'quotations', 'orders'].includes(w)) {
    const K = {inquiries: 'INQ', quotations: 'QUO', orders: 'SO'}[w], name = {INQ: 'Inquiries', QUO: 'Quotations', SO: 'Sales Orders'}[K], rows = D.sos.filter(s => kindOf(s) === K);
    return exportXlsx(`${name.replace(' ', '-')}-${stamp}`, [{name, title: name, total: true,
      cols: [['Number', 18], ['Date', 13], ['Customer', 26], ['Sales area', 13], ['Location', 18], ['Customer PO', 16], ['Req. delivery', 13], ['Reference', 16], ['Sales', 16], ['Status', 17], ['Lines', 7], ['Net value', 18, RP], ['Total incl. PPN', 18, RP], ['Approved by', 17], ['Delivery', 20], ['Invoice', 14], ['Attachments', 12]],
      rows: rows.map(s => { const f = soFlags(s); return [s.id, fmtD(s.date), cust(s.cust).name, salesArea(s), br(s.branch).name, s.po || '', s.reqDate ? fmtD(s.reqDate) : '', s.ref || '', s.user, s.state, s.lines.length, Math.round(soTotal(s)), soGross(s), s.approvedBy || '', f.del, f.inv, attList(s.id).length]; })},
      {name: 'Order lines', title: 'Order lines', cols: [['Number', 18], ['Customer', 26], ['Product', 26], ['Karat', 10], ['Serial FG', 16], ['Weight (g)', 11, '0.00'], ['Disc %', 8], ['Subtotal', 18, RP]],
      rows: rows.flatMap(s => s.lines.map(l => [s.id, cust(s.cust).name, item(l.item).name, item(l.item).kadar, l.serial, +l.berat || 0, +l.disc || 0, Math.round(lineCalc(l, s.pl).sub)]))}]);
  }
  if (w === 'posorders') return exportXlsx(`POS-Transactions-${stamp}`, [{name: 'POS Transactions', title: 'POS Transactions', total: true,
    cols: [['Number', 20], ['Time', 18], ['Location', 18], ['Customer', 24], ['Serials', 30], ['Method', 11], ['Total', 18, RP], ['Proof attached', 14]],
    rows: [...D.posOrders].reverse().map(p => [p.id, fmtT(p.t), br(p.branch).name, cust(p.cust).name, p.lines.map(l => l.serial).join(', '), p.method, Math.round(p.total), attList(p.id).length ? 'Yes' : ''])}]);
  if (w === 'sessions') return exportXlsx(`Cashier-Sessions-${stamp}`, [{name: 'Cashier Sessions', title: 'Cashier Sessions', total: true,
    cols: [['Session', 20], ['Location', 18], ['Cashier', 16], ['Opened', 18], ['Closed', 18], ['Sales', 17, RP], ['Expected cash', 17, RP], ['Counted cash', 17, RP], ['Difference', 15, RP], ['Status', 10]],
    rows: [...D.sessions].reverse().map(s => [s.id, br(s.branch).name, s.user, fmtT(s.opened), s.closed ? fmtT(s.closed) : '', s.sales, s.start + s.cash, s.counted ?? '', s.counted != null ? s.counted - s.start - s.cash : '', s.state])}]);
  if (w === 'customers') return exportXlsx(`Customers-${stamp}`, [{name: 'Customers', title: 'Customers', total: true,
    cols: [['Code', 8], ['Name', 28], ['Type', 10], ['Phone', 16], ['Credit limit', 17, RP], ['Terms (days)', 12], ['Receivables', 17, RP]],
    rows: D.customers.map(c => [c.id, c.name, c.tipe, c.phone, c.limit, c.termin, Math.round(arOpen(c.id))])}]);
  if (w === 'salesrep') {
    const days = [...Array(30)].map((_, k) => ds(addDays(today(), k - 29)));
    const R = salesRows(), byCust = {}; R.forEach(i => byCust[i.cust] = (byCust[i.cust] || 0) + i.net);
    const byCat = {}; R.forEach(i => i.lines.forEach(l => { const k = catOf(l); byCat[k] = (byCat[k] || 0) + l.sub; }));
    return exportXlsx(`Sales-Report-${stamp}`, [
      {name: 'Daily sales', title: 'Daily net sales (excl. PPN), last 30 days', total: true, cols: [['Date', 14], ['Sales orders', 18, RP], ['POS', 18, RP], ['Total', 18, RP]],
        rows: days.map(d => { const so = R.filter(i => i.date === d && !i.pos).reduce((a, i) => a + i.net, 0), pos = R.filter(i => i.date === d && i.pos).reduce((a, i) => a + i.net, 0); return [fmtD(d), Math.round(so), Math.round(pos), Math.round(so + pos)]; })},
      {name: 'By customer', title: 'Sales by customer', total: true, cols: [['Customer', 28], ['Type', 10], ['Total sales', 18, RP], ['Receivables', 18, RP]],
        rows: Object.entries(byCust).sort((a, b) => b[1] - a[1]).map(([c, v]) => [cust(c).name, cust(c).tipe, Math.round(v), Math.round(arOpen(c))])},
      {name: 'By category', title: 'Sales by product category', total: true, cols: [['Category', 18], ['Sales', 18, RP]], rows: Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, Math.round(v)])}]);
  }
}
const XBTN = w => `<button class="btn" data-act="xls" data-what="${w}">Export Excel</button>`;
