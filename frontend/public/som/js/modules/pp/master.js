/* PP – Production Planning: master data (work centers, routings, bills of material)
   Stored in D.pp next to the SOM data, so it is saved in the shared ERP database.
   Components are MM materials (raw materials and semi components), always in the MM base unit (Gram, Carat, ml). */

const PP_VERSION = 1;
// gold purity per karat, used for the fine-gold content of karats that MM does not stock as an alloy
const PURITY = {'24K': 0.999, '22K': 0.917, '18K': 0.75, '17K': 0.708};

function ppSeedWorkCenters() {
  // capacity = hours per shift x shifts x parallel units, 6 working days per week (sample data, to be confirmed with production)
  return [
    {id: 'WC-MOLD', name: 'Molding & Wax Injection', hrs: 8, units: 2, days: 6, cost: 'CC-4100'},
    {id: 'WC-CAST', name: 'Casting', hrs: 8, units: 1, days: 6, cost: 'CC-4200'},
    {id: 'WC-FIN', name: 'Finishing & Assembly', hrs: 8, units: 4, days: 6, cost: 'CC-4300'},
    {id: 'WC-SET', name: 'Stone Setting', hrs: 8, units: 2, days: 6, cost: 'CC-4400'},
    {id: 'WC-POL', name: 'Polishing & Plating', hrs: 8, units: 2, days: 6, cost: 'CC-4500'},
    {id: 'WC-QC', name: 'Quality Control', hrs: 8, units: 1, days: 6, cost: 'CC-4600'},
  ];
}

function ppSeedRoutings() {
  // standard times in minutes: setup per order, run per pcs (sample values, to be confirmed by time study)
  const op = (no, wc, desc, setup, run) => ({no, wc, desc, setup, run});
  return [
    {id: 'RT-CAST', name: 'Cast jewelry (plain)', fams: ['Plain', 'Bangle', 'Initial', 'Pendant'], ops: [
      op('0010', 'WC-MOLD', 'Wax injection & tree assembly', 30, 6), op('0020', 'WC-CAST', 'Investment casting', 45, 4),
      op('0030', 'WC-FIN', 'Cutting, filing & assembly', 15, 18), op('0040', 'WC-POL', 'Polishing', 10, 8), op('0050', 'WC-QC', 'Weight, karat & visual check', 5, 3)]},
    {id: 'RT-STONE', name: 'Cast jewelry with stones', fams: ['Solitaire', 'Gemstone'], ops: [
      op('0010', 'WC-MOLD', 'Wax injection & tree assembly', 30, 6), op('0020', 'WC-CAST', 'Investment casting', 45, 4),
      op('0030', 'WC-FIN', 'Cutting, filing & assembly', 15, 15), op('0040', 'WC-SET', 'Stone setting', 15, 25),
      op('0050', 'WC-POL', 'Polishing & rhodium plating', 10, 10), op('0060', 'WC-QC', 'Weight, karat, stone & visual check', 5, 4)]},
    {id: 'RT-CHAIN', name: 'Chain jewelry', fams: ['Chain'], ops: [
      op('0010', 'WC-FIN', 'Wire drawing & link forming', 20, 30), op('0020', 'WC-FIN', 'Soldering & clasp assembly', 10, 12),
      op('0030', 'WC-POL', 'Polishing', 10, 8), op('0040', 'WC-QC', 'Weight, karat & visual check', 5, 3)]},
  ];
}

// one bill of material per finished good, built from the item's karat, weight and family
function ppBomFor(it) {
  const comps = [], w = +it.bw || 0, k = it.kadar;
  const metal = (mat, qty, scrap, note) => comps.push({mat, qty: Math.round(qty * 1000) / 1000, scrap, note});
  if (k === 'Silver 925') metal('RM-AG925-002', w, 4, 'Silver 925 alloy');
  else if (k === '18K') metal('RM-AU18-006', w, 3, '18K alloy');
  else if (k === '24K') metal('RM-AU24-001', w, 2, 'Fine gold');
  else metal('RM-AU24-001', w * (PURITY[k] || 1), 3, `Fine-gold content of ${k} (alloy metal is not stock-managed)`);
  if (it.fam === 'Solitaire') comps.push({mat: 'RM-DMN-005', qty: 0.05, scrap: 0, note: '1 diamond 0.05 ct'});
  if (it.fam === 'Gemstone') comps.push({mat: 'RM-ZIR-003', qty: it.cat === 'Earrings' ? 1 : 0.5, scrap: 0, note: it.cat === 'Earrings' ? '2 zircon stones' : '1 zircon stone'});
  if (it.cat === 'Necklace' || (it.fam === 'Chain' && it.cat === 'Bracelet')) comps.push({mat: 'SC-CLSP-002', qty: 0.85, scrap: 0, note: '1 lobster clasp (0.85 g)'});
  if (['Solitaire', 'Gemstone'].includes(it.fam) || k === 'Silver 925') comps.push({mat: 'RM-RHO-004', qty: 0.2, scrap: 5, note: 'Rhodium plating'});
  return {item: it.id, status: 'Final', base: 1, valid: '2026-12-01', comps};
}

const routingFor = it => (D.pp.routings.find(r => r.id === (D.pp.itemRouting || {})[it]) || D.pp.routings.find(r => r.fams.includes(item(it).fam)) || D.pp.routings[0]);
const bomFor = it => D.pp.boms.find(b => b.item === it && b.status === 'Final') || D.pp.boms.find(b => b.item === it);
const wc = id => D.pp.wcs.find(w => w.id === id) || {id, name: id, hrs: 8, units: 1, days: 6};
const wcMinPerDay = id => { const w = wc(id); return (+w.hrs || 8) * 60 * (+w.units || 1); };

// create the PP data the first time a PP page opens, and add BOMs for FG products that MM added later
function ensurePP() {
  if (!D.pp) D.pp = {v: PP_VERSION, wcs: ppSeedWorkCenters(), routings: ppSeedRoutings(), boms: [], pirs: [], plos: [], preqs: [], orders: [], mrp: null, tol: 1.5, tolV: 2};
  if (D.pp.tolV !== 2) { D.pp.tol = 1.5; D.pp.tolV = 2; }
  D.items.forEach(it => { if (!D.pp.boms.some(b => b.item === it.id)) D.pp.boms.push(ppBomFor(it)); });
  if (!D.pp.pirs.length && !D.pp.pirSeeded) {
    // starting forecast: two months of planned independent requirements for the fast movers (sample data)
    const m0 = monthKey(today()), m1 = monthKey(addDays(today(), 31));
    D.items.slice(0, 6).forEach((it, i) => { D.pp.pirs.push({id: nextNo('pir', 'PIR'), item: it.id, month: m0, qty: 2 + (i % 3)}); D.pp.pirs.push({id: nextNo('pir', 'PIR'), item: it.id, month: m1, qty: 3 + (i % 2)}); });
    D.pp.pirSeeded = true;
  }
  return D.pp;
}
const monthKey = d => { d = new Date(d); return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}`; };
const monthEnd = k => { const [y, m] = k.split('-').map(Number); return new Date(y, m, 0); };
const fmtM = k => { const [y, m] = k.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('en-GB', {month: 'short', year: 'numeric'}); };

// MM data read by PP (raw-material stock, open purchase orders, SPKs and goods issues to SPKs), refreshed on demand
const MMX = {at: 0, busy: null, mats: [], pos: [], spks: [], gi: [], err: ''};
async function loadMM(force) {
  if (MMX.busy) return MMX.busy;
  if (!force && Date.now() - MMX.at < 15000) return;
  MMX.busy = (async () => {
    try {
      const [refs, mv] = await Promise.all([fetch('/api/transactions/references').then(r => r.json()), fetch('/api/movements?movement_type=GI_SPK').then(r => r.json())]);
      MMX.mats = refs.materials || []; MMX.pos = refs.purchaseOrders || []; MMX.spks = refs.spkOrders || [];
      MMX.gi = mv.movements || []; MMX.err = ''; MMX.at = Date.now();
    } catch (e) { MMX.err = 'MM stock could not be loaded: ' + e.message; }
  })().finally(() => { MMX.busy = null; });
  return MMX.busy;
}
const mat = code => MMX.mats.find(m => m.material_code === code) || {material_code: code, name: code, base_uom: ''};
const matStock = code => +(mat(code).vault_qty_base || 0);
const matOpenPO = code => { const m = mat(code); return MMX.pos.filter(p => p.material_id === m.id && p.status === 'OPEN').reduce((a, p) => a + (+p.order_qty_base || 0), 0); };
const issuedToSpk = (spk, code) => MMX.gi.filter(g => g.reference_doc === spk && (!code || g.material_code === code)).reduce((a, g) => a + (+g.qty_base || 0), 0);
const qtyU = (n, uom) => `${(Math.round((+n || 0) * 100) / 100).toLocaleString('en-US')} ${uom || ''}`.trim();
