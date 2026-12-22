/**
 * Integration: SOM (Sales Order Management) <-> MM (Materials Management)
 *
 * The SOM pages keep their own documents (inquiries ... invoices, payments) as one JSON document in the shared
 * store (state.som). Finished-goods stock is owned by MM:
 *  - every pcs of an MM FG lot appears in SOM as one serial "LOT/nn" with the lot's average weight per pcs;
 *  - a goods issue posted in SOM (delivery or POS) books SALES_OUT on the MM lot (1 pcs, its weight);
 *  - a return on a credit memo books SALES_RETURN back onto the lot;
 *  - serials reserved by sales orders are flagged on the lot as reserved_pcs;
 *  - a production request completed in Production Planning (SOM PP pages) is received into MM as a new FG lot
 *    in the main warehouse (GR_FG, with a completed MM SPK record), so its pcs become sellable in SOM.
 */
const store = require('../config/db');

const LOC = { GUDANG_UTAMA: 'WFG', CABANG_MARKETING: 'MKT', PRODUKSI_SPK: 'PRD' };
const SOM_LOCATIONS = [
  { id: 'WFG', name: 'Gudang Utama (MM)', type: 'Warehouse', branch: 'HO' },
  { id: 'MKT', name: 'Cabang Marketing (MM, all branches)', type: 'Marketing', branch: '*' },
  { id: 'PRD', name: 'Produksi SPK (MM)', type: 'Production', branch: 'HO' },
];
const CAT = { Cincin: 'Ring', Kalung: 'Necklace', Gelang: 'Bracelet', Anting: 'Earrings', Liontin: 'Pendant' };
const karat = (k) => (k === 'Perak 925' ? 'Silver 925' : k);
const round2 = (n) => Number((Number(n) || 0).toFixed(2));
const conflict = (msg) => Object.assign(new Error(msg), { statusCode: 409 });

// SOM products, locations and FG serials follow the MM material master and lots
function syncFromMm(draft, som) {
  const fg = draft.materials.filter((m) => m.category === 'FG');
  for (const m of fg) {
    const gpp = Number(m.conversion_rate) || 0;
    let it = som.items.find((i) => i.id === m.material_code);
    if (!it) {
      it = { id: m.material_code, cat: CAT[m.similarity_group] || m.similarity_group || 'Other', fam: m.similarity_group || '', bw: round2(gpp) };
      som.items.push(it);
    }
    it.name = m.name;
    it.kadar = karat(m.karat_spec);
    it.ongkos = Number(m.making_fee) || 0;
    it.min = gpp > 0 ? Math.max(1, Math.round(Number(m.min_stock) / gpp)) : it.min ?? 4;
    if (Array.isArray(som.kadar) && !som.kadar.includes(it.kadar)) som.kadar.push(it.kadar);
  }
  som.locations = SOM_LOCATIONS.map((l) => ({ ...l }));

  const matById = new Map(draft.materials.map((m) => [m.id, m]));
  const byLot = new Map();
  for (const u of som.serials) {
    if (!u.lot) continue;
    if (!byLot.has(u.lot)) byLot.set(u.lot, []);
    byLot.get(u.lot).push(u);
  }
  for (const lot of draft.serial_lots) {
    const m = matById.get(lot.material_id);
    if (!m || m.category !== 'FG') continue;
    const units = byLot.get(lot.serial_number) || [];
    const active = units.filter((u) => u.status === 'Available' || u.status === 'Reserved');
    const target = lot.lot_status === 'SOLD' ? 0 : Math.max(0, Math.floor(Number(lot.qty_alt) + 1e-9));
    const loc = LOC[lot.location] || 'WFG';
    const w = Number(lot.qty_alt) > 0 ? round2(lot.qty_base / lot.qty_alt) : round2(m.conversion_rate);
    for (const u of active) u.loc = loc;
    if (active.length < target) {
      let need = target - active.length;
      // first bring back pcs that MM had taken out earlier, then add new pcs
      for (const u of units) {
        if (need && u.status === 'Withdrawn') { u.status = 'Available'; u.loc = loc; u.ref = ''; need--; }
      }
      let n = units.reduce((mx, u) => Math.max(mx, Number(String(u.id).split('/').pop()) || 0), 0);
      while (need > 0) {
        n += 1;
        need -= 1;
        som.serials.push({
          id: `${lot.serial_number}/${String(n).padStart(2, '0')}`, item: m.material_code, kadar: karat(m.karat_spec),
          berat: w, spk: lot.spk_number || '', loc, status: 'Available', ref: '', lot: lot.serial_number,
        });
      }
    } else if (active.length > target) {
      // MM has fewer pcs than SOM shows (survey correction, issued to an SPK...): free pcs leave SOM stock
      let extra = active.length - target;
      for (let k = active.length - 1; k >= 0 && extra > 0; k--) {
        if (active[k].status === 'Available') { active[k].status = 'Withdrawn'; active[k].loc = 'MM'; extra--; }
      }
    }
    const reserved = (byLot.get(lot.serial_number) || []).filter((u) => u.status === 'Reserved').length;
    if (reserved) lot.reserved_pcs = reserved;
    else delete lot.reserved_pcs;
  }
}

function docNumber(draft, ymd) {
  const prefix = `DOC-${ymd.replace(/-/g, '')}-`;
  let maxSeq = 0;
  for (const sm of draft.stock_movements) {
    if (String(sm.doc_number || '').startsWith(prefix)) {
      const seq = parseInt(sm.doc_number.split('-').pop(), 10);
      if (!Number.isNaN(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

// book on the MM lots every serial that SOM issued (Sold) or took back (Sold -> in stock) since the last save
function bookGoodsMovements(draft, prev, next) {
  const before = new Map(((prev && prev.serials) || []).map((u) => [u.id, u]));
  const lots = new Map(draft.serial_lots.map((l) => [l.serial_number, l]));
  const giOf = new Map();
  for (const g of next.gis || []) for (const l of g.lines || []) giOf.set(l.serial, g);
  const now = store.nowSql();

  for (const u of next.serials) {
    const p = before.get(u.id);
    if (!p) {
      if (u.status === 'Sold') throw conflict(`Serial ${u.id} is not in the MM stock.`);
      continue;
    }
    const wasSold = p.status === 'Sold';
    const isSold = u.status === 'Sold';
    if (wasSold === isSold) continue;
    const lot = lots.get(u.lot);
    if (!lot) throw conflict(`Lot ${u.lot} of serial ${u.id} was not found in MM.`);
    const gi = giOf.get(u.id);
    const at = isSold && gi && gi.date ? `${gi.date} ${now.slice(11)}` : now;
    const movement = {
      id: store.nextId(draft, 'stock_movements'),
      doc_number: docNumber(draft, at.slice(0, 10)),
      serial_number: lot.serial_number,
      material_id: lot.material_id,
      qty_alt: 1,
      shrinkage_gram: 0,
      sold_by: 'SOM',
      created_at: at,
    };
    if (isSold) {
      if (lot.lot_status === 'SOLD' || Number(lot.qty_alt) < 1) {
        throw conflict(`MM lot ${lot.serial_number} has no stock left for serial ${u.id}.`);
      }
      const left = round2(Number(lot.qty_alt) - 1);
      const grams = left <= 0 ? round2(lot.qty_base) : Math.min(round2(u.berat), round2(lot.qty_base));
      Object.assign(movement, {
        movement_type: 'SALES_OUT', qty_base: grams, from_location: lot.location, to_location: 'CUSTOMER',
        reference_doc: u.ref || '', som_doc: gi ? gi.id : '',
      });
      lot.qty_alt = Math.max(0, left);
      lot.qty_base = lot.qty_alt > 0 ? round2(Number(lot.qty_base) - grams) : 0;
      lot.sold_so_number = u.ref || '';
      lot.sold_channel = 'SOM';
      lot.sold_at = at;
      if (lot.qty_alt <= 0) lot.lot_status = 'SOLD';
    } else {
      if (lot.lot_status === 'SOLD') {
        lot.lot_status = 'SURVEYED_WAREHOUSE';
        lot.location = 'GUDANG_UTAMA';
      }
      lot.qty_alt = round2(Number(lot.qty_alt) + 1);
      lot.qty_base = round2(Number(lot.qty_base) + Number(u.berat || 0));
      Object.assign(movement, {
        movement_type: 'SALES_RETURN', qty_base: round2(u.berat), from_location: 'CUSTOMER', to_location: lot.location,
        reference_doc: p.ref || '', som_doc: '',
      });
    }
    draft.stock_movements.push(movement);
  }
}

// production requests that PP completed since the last save become new MM FG lots (goods receipt from production)
function bookProduction(draft, prev, next) {
  const doneBefore = new Set(((prev && prev.prs) || []).filter((p) => p.state === 'Production Done').map((p) => p.id));
  let booked = false;
  for (const p of next.prs || []) {
    if (p.state !== 'Production Done' || p.lot || doneBefore.has(p.id)) continue;
    const m = draft.materials.find((x) => x.material_code === p.item && x.category === 'FG');
    if (!m) throw conflict(`Product ${p.item} is not in the MM material master.`);
    const gpp = Number(m.conversion_rate) || 0;
    const now = store.nowSql();
    const prefix = `MA-FG-${now.slice(0, 10).replace(/-/g, '')}-`;
    const seq = draft.serial_lots.reduce((mx, l) => (String(l.serial_number).startsWith(prefix) ? Math.max(mx, parseInt(l.serial_number.split('-').pop(), 10) || 0) : mx), 0);
    // production orders send the weighed output (grams) and the confirmed shrinkage; older requests use the standard weight
    const qtyBase = Number(p.grams) > 0 ? round2(p.grams) : round2(Number(p.qty) * gpp);
    let spk = draft.mock_spk_orders.find((s) => s.spk_number === p.spk);
    if (!spk) {
      spk = {
        id: store.nextId(draft, 'mock_spk_orders'), spk_number: p.spk, product_target: `${m.name} (PP ${p.id})`,
        material_id: m.id, target_qty: qtyBase, status: 'COMPLETED', created_at: now,
      };
      draft.mock_spk_orders.push(spk);
    } else spk.status = 'COMPLETED';
    const lot = {
      id: store.nextId(draft, 'serial_lots'), serial_number: `${prefix}${String(seq + 1).padStart(4, '0')}`,
      material_id: m.id, qty_base: qtyBase, qty_alt: Number(p.qty), location: 'GUDANG_UTAMA', lot_status: 'SURVEYED_WAREHOUSE',
      po_number: null, spk_number: p.spk, survey_status: 'SURVEYED', last_surveyed_at: now,
      survey_notes: `QC FG passed, received from production (${p.id})`, created_at: now,
    };
    draft.serial_lots.push(lot);
    draft.stock_movements.push({
      id: store.nextId(draft, 'stock_movements'), doc_number: docNumber(draft, now.slice(0, 10)), movement_type: 'GR_FG',
      serial_number: lot.serial_number, material_id: m.id, qty_base: qtyBase, qty_alt: lot.qty_alt,
      from_location: 'PRODUKSI_SPK', to_location: 'GUDANG_UTAMA', reference_doc: p.spk, shrinkage_gram: round2(p.susut || 0), created_at: now,
    });
    p.lot = lot.serial_number;
    booked = true;
  }
  return booked;
}

// Production Planning -> MM: a released production order creates its SPK in MM (status OPEN, so the warehouse can issue
// materials to it in MIGO); a purchase requisition sent by MRP becomes an open MM purchase order (goods receipt in MIGO).
function bookPlanning(draft, next) {
  const pp = next.pp;
  if (!pp) return false;
  let changed = false;
  const now = store.nowSql();
  for (const o of pp.orders || []) {
    if (o.mmSpk || ['CRTD'].includes(o.status)) continue;
    const m = draft.materials.find((x) => x.material_code === o.item && x.category === 'FG');
    if (!m) throw conflict(`Product ${o.item} is not in the MM material master.`);
    if (!draft.mock_spk_orders.some((s) => s.spk_number === o.spk)) {
      draft.mock_spk_orders.push({
        id: store.nextId(draft, 'mock_spk_orders'), spk_number: o.spk, product_target: `${m.name} (PP order ${o.id}, ${o.qty} pcs)`,
        material_id: m.id, target_qty: round2(Number(o.qty) * (Number(m.conversion_rate) || 0)), status: 'OPEN', created_at: now,
      });
    }
    o.mmSpk = true;
    changed = true;
  }
  for (const r of pp.preqs || []) {
    if (r.state !== 'Sent to MM' || r.po) continue;
    const m = draft.materials.find((x) => x.material_code === r.mat);
    if (!m) throw conflict(`Material ${r.mat} is not in the MM material master.`);
    const last = [...draft.mock_purchase_orders].reverse().find((p) => p.material_id === m.id);
    const year = now.slice(0, 4);
    const seq = draft.mock_purchase_orders.reduce((mx, p) => (String(p.po_number).startsWith(`PO-${year}-`) ? Math.max(mx, parseInt(p.po_number.split('-').pop(), 10) || 0) : mx), 0);
    const po = {
      id: store.nextId(draft, 'mock_purchase_orders'), po_number: `PO-${year}-${String(seq + 1).padStart(3, '0')}`,
      vendor_name: last ? last.vendor_name : 'Vendor to be selected', material_id: m.id, order_qty_base: round2(r.qty), status: 'OPEN', created_at: now,
    };
    draft.mock_purchase_orders.push(po);
    r.po = po.po_number;
    r.state = 'PO created';
    changed = true;
  }
  return changed;
}

// after the FG serials are synced: link each received production request to the pcs of its lot
function linkProductionSerials(som) {
  for (const p of som.prs || []) {
    if (p.lot && !(p.serials || []).length) p.serials = som.serials.filter((u) => u.lot === p.lot).map((u) => u.id);
  }
}

const fail = (res, err, what) => {
  const status = err.statusCode || 500;
  if (status === 500) console.error(`[SOM ${what} Error]`, err);
  res.status(status).json({ error: err.message || `Failed to ${what}.` });
};

/** GET /api/som/state — SOM data with the FG serials re-synced from the MM lots (som = null before the first run) */
function getState(req, res) {
  try {
    const state = store.getState();
    if (!state.som) return res.json({ rev: state.som_rev || 0, som: null });
    const draft = JSON.parse(JSON.stringify({ som: state.som, materials: state.materials, serial_lots: state.serial_lots }));
    syncFromMm(draft, draft.som);
    const changed = JSON.stringify([draft.som, draft.serial_lots]) !== JSON.stringify([state.som, state.serial_lots]);
    if (!changed) return res.json({ rev: state.som_rev || 0, som: state.som });
    const som = store.transaction((d) => {
      syncFromMm(d, d.som);
      return d.som;
    });
    res.json({ rev: store.getState().som_rev || 0, som });
  } catch (err) {
    fail(res, err, 'load data');
  }
}

/** POST /api/som/init — first run: store the SOM starting data and fill its FG serials from MM */
function initState(req, res) {
  try {
    const som = req.body && req.body.som;
    if (!som || !Array.isArray(som.serials) || !Array.isArray(som.items)) return res.status(400).json({ error: 'SOM data is missing.' });
    const result = store.transaction((draft) => {
      if (draft.som) throw conflict('SOM data has already been set up.');
      syncFromMm(draft, som);
      draft.som = som;
      draft.som_rev = 1;
      return { rev: 1, som };
    });
    res.json(result);
  } catch (err) {
    fail(res, err, 'set up data');
  }
}

/** PUT /api/som/state — save SOM data; goods issues and returns are booked on the MM lots in the same transaction */
function saveState(req, res) {
  try {
    const { rev, som } = req.body || {};
    if (!som || !Array.isArray(som.serials) || !Array.isArray(som.items)) return res.status(400).json({ error: 'SOM data is missing.' });
    const result = store.transaction((draft) => {
      if (!draft.som) throw conflict('SOM data has not been set up yet.');
      if (Number(rev) !== Number(draft.som_rev || 0)) throw conflict('Another user has just changed the sales data.');
      bookGoodsMovements(draft, draft.som, som);
      const produced = bookProduction(draft, draft.som, som);
      const planned = bookPlanning(draft, som);
      syncFromMm(draft, som);
      if (produced) linkProductionSerials(som);
      draft.som = som;
      draft.som_rev = (draft.som_rev || 0) + 1;
      // new FG pcs from production: send the data back so the page shows them right away
      return produced || planned ? { rev: draft.som_rev, som } : { rev: draft.som_rev };
    });
    res.json(result);
  } catch (err) {
    fail(res, err, 'save');
  }
}

/** POST /api/som/reset — reset the shared store (MM opening stock and users); SOM starting data is rebuilt by the client */
function resetState(req, res) {
  try {
    store.reset();
    res.json({ ok: true });
  } catch (err) {
    fail(res, err, 'reset');
  }
}

module.exports = { getState, initState, saveState, resetState, syncFromMm, bookGoodsMovements, bookProduction, bookPlanning };
