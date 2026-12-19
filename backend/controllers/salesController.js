const store = require('../config/db');

function round2(n) {
  return Number((Number(n) || 0).toFixed(2));
}

function formatDateYYYYMMDD(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function todayYmd(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysYmd(days) {
  const d = new Date();
  d.setDate(d.getDate() + Number(days || 0));
  return todayYmd(d);
}

function generateDocNumber(draft) {
  const dateStr = formatDateYYYYMMDD();
  const prefix = `DOC-${dateStr}-`;
  let maxSeq = 0;
  for (const sm of draft.stock_movements) {
    if (String(sm.doc_number || '').startsWith(prefix)) {
      const parsed = parseInt(sm.doc_number.split('-').pop(), 10);
      if (!Number.isNaN(parsed) && parsed > maxSeq) maxSeq = parsed;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

function nextSalesDoc(list, field, prefix) {
  const year = new Date().getFullYear();
  const fullPrefix = `${prefix}-${year}-`;
  let maxSeq = 0;
  for (const row of list || []) {
    const val = String(row[field] || '');
    if (val.startsWith(fullPrefix)) {
      const n = parseInt(val.split('-').pop(), 10);
      if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${fullPrefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

function getPricePerGram(state, pricelistId, karatSpec) {
  const pl =
    (state.sales_pricelists || []).find((p) => p.id === pricelistId) ||
    (state.sales_pricelists || [])[0];
  if (!pl || !pl.rates) return 1000000;
  if (pl.rates[karatSpec] != null) return Number(pl.rates[karatSpec]);
  if (/24K/i.test(karatSpec || '')) return Number(pl.rates['24K'] || 1450000);
  if (/22K/i.test(karatSpec || '')) return Number(pl.rates['22K'] || 1330000);
  if (/18K/i.test(karatSpec || '')) return Number(pl.rates['18K'] || 1090000);
  if (/Perak|925/i.test(karatSpec || '')) return Number(pl.rates['Perak 925'] || 21000);
  return 1000000;
}

function getMakingFee(material) {
  if (!material) return 350000;
  if (material.making_fee != null && Number(material.making_fee) > 0) return Number(material.making_fee);
  if (/Perak|925/i.test(material.karat_spec || '')) return 95000;
  if (/Gelang|Bangle/i.test(material.name || '')) return 900000;
  return 450000;
}

function calcLinePricing(state, pricelistId, material, qtyBase, qtyAlt, discPct = 0) {
  const ppg = getPricePerGram(state, pricelistId, material.karat_spec);
  const fee = getMakingFee(material);
  const qb = Number(qtyBase || 0);
  const qa = Number(qtyAlt || 1);
  const disc = Math.max(0, Math.min(100, Number(discPct || 0)));
  const base = Math.round(qb * ppg + fee * qa);
  const subtotal = Math.round(base * (1 - disc / 100));
  return { price_per_gram: ppg, making_fee: fee, disc_pct: disc, base, subtotal };
}

function calcCustomerAr(state, customerId) {
  return (state.invoices_ar || [])
    .filter((inv) => inv.customer_id === customerId && inv.status !== 'Paid')
    .reduce((sum, inv) => sum + Math.max(0, Number(inv.total || 0) - Number(inv.paid || 0)), 0);
}

function getBranchName(state, branchId) {
  const b = (state.sales_branches || []).find((x) => x.id === branchId);
  return b ? b.name : branchId || 'Toko Pusat';
}

function getCustomer(state, customerId) {
  return (state.customers || []).find((c) => c.id === customerId) || { id: customerId, name: 'Walk-in Customer', tipe: 'Retail', limit: 0, termin: 0 };
}

/**
 * Atomic deduction of MM serial_lots + logging SALES_OUT in stock_movements.
 * Supports full lot sale (status -> SOLD, qty -> 0) and partial lot sale.
 */
function deductLotsAtomically(draft, lines, referenceDoc, toLocationName, soldBy) {
  const now = store.nowSql();
  const createdMovements = [];

  for (const line of lines) {
    const cleanSerial = String(line.serial_number || '').trim().toUpperCase();
    const lot = draft.serial_lots.find((sl) => sl.serial_number === cleanSerial);
    if (!lot) {
      throw Object.assign(new Error(`Lot ${cleanSerial} tidak ditemukan di stok Materials Management.`), {
        statusCode: 404,
      });
    }
    if (lot.lot_status === 'SOLD' || Number(lot.qty_base || 0) <= 0) {
      throw Object.assign(
        new Error(`Anti-minus: Lot ${cleanSerial} sudah berstatus SOLD atau saldo habis.`),
        { statusCode: 400 }
      );
    }

    const reqBase = Number(line.qty_base || lot.qty_base);
    if (!Number.isFinite(reqBase) || reqBase <= 0) {
      throw Object.assign(new Error(`Jumlah jual untuk ${cleanSerial} tidak valid.`), { statusCode: 400 });
    }
    if (reqBase > Number(lot.qty_base) + 0.001) {
      throw Object.assign(
        new Error(`Anti-minus: Jumlah jual (${reqBase}) melebihi stok lot ${cleanSerial} (${lot.qty_base}).`),
        { statusCode: 400 }
      );
    }

    const mat = draft.materials.find((m) => m.id === lot.material_id) || {};
    const conv = Number(mat.conversion_rate || 1);
    const soldBase = round2(reqBase);
    const soldAlt = round2(line.qty_alt != null ? Number(line.qty_alt) : soldBase / conv);
    const remainingBase = round2(Number(lot.qty_base) - soldBase);
    const fromLocation = lot.location;

    if (remainingBase <= 0.001) {
      lot.lot_status = 'SOLD';
      lot.qty_base = 0;
      lot.qty_alt = 0;
      lot.sold_so_number = referenceDoc;
      lot.sold_channel = toLocationName;
      lot.sold_by = soldBy;
      lot.sold_at = now;
    } else {
      lot.qty_base = remainingBase;
      lot.qty_alt = round2(remainingBase / conv);
    }

    const docNumber = generateDocNumber(draft);
    const mv = {
      id: store.nextId(draft, 'stock_movements'),
      doc_number: docNumber,
      movement_type: 'SALES_OUT',
      serial_number: lot.serial_number,
      material_id: lot.material_id,
      qty_base: soldBase,
      qty_alt: soldAlt,
      from_location: fromLocation,
      to_location: toLocationName,
      reference_doc: referenceDoc,
      shrinkage_gram: 0,
      sold_by: soldBy,
      created_at: now,
    };
    draft.stock_movements.push(mv);
    createdMovements.push(mv);
  }

  return createdMovements;
}

// ============================================================================
// 1. OVERVIEW / DASHBOARD
// ============================================================================
function getSalesOverview(req, res) {
  try {
    const state = store.getState();
    const t0 = todayYmd();
    const monthPrefix = t0.slice(0, 7);
    const invoices = state.invoices_ar || [];
    const orders = state.sales_orders || [];
    const posList = state.pos_transactions || [];
    const matById = new Map(state.materials.map((m) => [m.id, m]));

    const salesToday = invoices
      .filter((i) => i.date === t0)
      .reduce((s, i) => s + Number(i.total || 0), 0);
    const salesMonth = invoices
      .filter((i) => String(i.date || '').startsWith(monthPrefix))
      .reduce((s, i) => s + Number(i.total || 0), 0);
    const totalSalesAll = invoices.reduce((s, i) => s + Number(i.total || 0), 0);
    const arOpenTotal = invoices
      .filter((i) => i.status !== 'Paid')
      .reduce((s, i) => s + Math.max(0, Number(i.total || 0) - Number(i.paid || 0)), 0);
    const openInvoicesCount = invoices.filter((i) => i.status !== 'Paid').length;
    const pendingApprovals = orders.filter((o) => o.status === 'Pending Approval').length;
    const activeOrders = orders.filter((o) => ['Sales Order', 'Done'].includes(o.status)).length;
    const readyFgLots = state.serial_lots.filter((l) => {
      const m = matById.get(l.material_id);
      return m && m.category === 'FG' && l.lot_status !== 'SOLD' && Number(l.qty_base) > 0;
    }).length;

    // Sales by branch
    const branchTotals = new Map((state.sales_branches || []).map((b) => [b.id, { branch_id: b.id, name: b.name, total: 0 }]));
    for (const inv of invoices) {
      const entry = branchTotals.get(inv.branch_id);
      if (entry) entry.total += Number(inv.total || 0);
    }

    // Sales by similarity group / category
    const catTotals = new Map();
    for (const inv of invoices) {
      for (const l of inv.lines || []) {
        const m = matById.get(l.material_id);
        const grp = m?.similarity_group || l.karat_spec || 'Perhiasan';
        catTotals.set(grp, (catTotals.get(grp) || 0) + Number(l.subtotal || 0));
      }
    }

    const recentOrders = [...orders]
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .slice(0, 6)
      .map((o) => {
        const c = getCustomer(state, o.customer_id);
        const inv = invoices.find((i) => i.source_type === 'SO' && i.source_doc === o.so_number);
        return {
          ...o,
          customer_name: c.name,
          customer_type: c.tipe,
          branch_name: getBranchName(state, o.branch_id),
          invoice_number: inv?.invoice_number || null,
          invoice_status: inv?.status || null,
        };
      });

    res.json({
      kpis: {
        sales_today: salesToday,
        sales_month: salesMonth,
        total_sales_all: totalSalesAll,
        ar_open: arOpenTotal,
        open_invoices_count: openInvoicesCount,
        pending_approvals: pendingApprovals,
        active_orders: activeOrders,
        pos_count: posList.length,
        ready_fg_lots: readyFgLots,
      },
      byBranch: Array.from(branchTotals.values()),
      byCategory: Array.from(catTotals.entries())
        .map(([category, total]) => ({ category, total }))
        .sort((a, b) => b.total - a.total),
      recentOrders,
    });
  } catch (err) {
    console.error('[Sales Overview Error]', err);
    res.status(500).json({ error: 'Gagal memuat dashboard Sales Order Management.' });
  }
}

// ============================================================================
// 2. LIVE FG CATALOG FROM MATERIALS MANAGEMENT (SINGLE SOURCE OF TRUTH)
// ============================================================================
function getSalesCatalog(req, res) {
  try {
    const state = store.getState();
    const matById = new Map(state.materials.map((m) => [m.id, m]));

    // All active FG lots from MM (both READY_TO_SELL at Marketing & SURVEYED_WAREHOUSE at Gudang Utama)
    const sellableLots = state.serial_lots
      .filter((sl) => {
        const m = matById.get(sl.material_id);
        return (
          m &&
          m.category === 'FG' &&
          sl.lot_status !== 'SOLD' &&
          sl.location !== 'PRODUKSI_SPK' &&
          Number(sl.qty_base || 0) > 0
        );
      })
      .map((sl) => {
        const m = matById.get(sl.material_id);
        const retailPrice = calcLinePricing(state, 'RET', m, sl.qty_base, sl.qty_alt, 0);
        const resellerPrice = calcLinePricing(state, 'RES', m, sl.qty_base, sl.qty_alt, 0);
        return {
          id: sl.id,
          serial_number: sl.serial_number,
          material_id: m.id,
          material_code: m.material_code,
          material_name: m.name,
          similarity_group: m.similarity_group,
          karat_spec: m.karat_spec,
          qty_base: round2(sl.qty_base),
          base_uom: m.base_uom,
          qty_alt: round2(sl.qty_alt),
          alt_uom: m.alt_uom,
          conversion_rate: m.conversion_rate,
          making_fee: getMakingFee(m),
          location: sl.location,
          lot_status: sl.lot_status,
          spk_number: sl.spk_number || null,
          survey_status: sl.survey_status || 'UNSURVEYED',
          retail_price: retailPrice.subtotal,
          reseller_price: resellerPrice.subtotal,
          retail_ppg: retailPrice.price_per_gram,
          reseller_ppg: resellerPrice.price_per_gram,
          created_at: sl.created_at,
        };
      })
      .sort((a, b) => {
        // Ready-to-sell Marketing lots first, then newest
        const rankA = a.lot_status === 'READY_TO_SELL' ? 0 : 1;
        const rankB = b.lot_status === 'READY_TO_SELL' ? 0 : 1;
        return rankA - rankB || String(b.created_at).localeCompare(String(a.created_at));
      });

    const fgMaterials = state.materials
      .filter((m) => m.category === 'FG')
      .map((m) => ({
        ...m,
        making_fee: getMakingFee(m),
        available_lots_count: sellableLots.filter((l) => l.material_id === m.id).length,
      }));

    res.json({
      branches: state.sales_branches || [],
      pricelists: state.sales_pricelists || [],
      rules: state.sales_rules || { maxNoApproval: 50000000, maxDisc: 5 },
      fgMaterials,
      lots: sellableLots,
    });
  } catch (err) {
    console.error('[Sales Catalog Error]', err);
    res.status(500).json({ error: 'Gagal memuat katalog produk FG dari MM.' });
  }
}

// ============================================================================
// 3. CUSTOMERS
// ============================================================================
function listCustomers(req, res) {
  try {
    const { search = '' } = req.query;
    const state = store.getState();
    const q = String(search || '').trim().toLowerCase();

    const customers = (state.customers || [])
      .map((c) => ({
        ...c,
        branch_name: getBranchName(state, c.branch),
        ar_open: calcCustomerAr(state, c.id),
        orders_count: (state.sales_orders || []).filter((o) => o.customer_id === c.id).length,
      }))
      .filter((c) => !q || `${c.id} ${c.name} ${c.tipe} ${c.phone}`.toLowerCase().includes(q));

    res.json({ customers });
  } catch (err) {
    console.error('[List Customers Error]', err);
    res.status(500).json({ error: 'Gagal memuat daftar pelanggan.' });
  }
}

function createCustomer(req, res) {
  try {
    const { name, tipe = 'Retail', phone = '-', limit = 0, termin = 0, branch = 'TP' } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Nama pelanggan wajib diisi.' });
    }

    const created = store.transaction((draft) => {
      const nextNum = (draft.customers || []).length + 1;
      const newCust = {
        id: `C${String(nextNum).padStart(3, '0')}`,
        name: String(name).trim(),
        tipe: tipe === 'Reseller' ? 'Reseller' : 'Retail',
        phone: String(phone || '-').trim(),
        limit: Math.max(0, Number(limit || 0)),
        termin: Math.max(0, Number(termin || 0)),
        branch: branch || 'TP',
      };
      draft.customers.push(newCust);
      return newCust;
    });

    res.status(201).json({ message: `Pelanggan ${created.name} berhasil ditambahkan.`, customer: created });
  } catch (err) {
    console.error('[Create Customer Error]', err);
    res.status(500).json({ error: 'Gagal menambahkan pelanggan baru.' });
  }
}

// ============================================================================
// 4. QUOTATIONS & SALES ORDERS
// ============================================================================
function enrichOrder(state, o) {
  const c = getCustomer(state, o.customer_id);
  const inv = (state.invoices_ar || []).find((i) => i.source_type === 'SO' && i.source_doc === o.so_number);
  const rules = state.sales_rules || { maxNoApproval: 50000000, maxDisc: 5 };
  const maxDisc = Math.max(0, ...(o.lines || []).map((l) => Number(l.disc_pct || 0)));
  const arOpen = calcCustomerAr(state, o.customer_id);

  const warnings = [];
  if (maxDisc > rules.maxDisc) {
    warnings.push(`Diskon ${maxDisc}% melebihi batas ${rules.maxDisc}% (butuh persetujuan Admin).`);
  }
  if (Number(o.total_amount || 0) > rules.maxNoApproval) {
    warnings.push(`Total pesanan melebihi batas Rp ${rules.maxNoApproval.toLocaleString('id-ID')} (butuh persetujuan Admin).`);
  }
  if (c.limit > 0 && arOpen + Number(o.total_amount || 0) > c.limit && ['Draft', 'Quotation Sent', 'Pending Approval'].includes(o.status)) {
    warnings.push(`Total melebihi batas kredit pelanggan (AR terbuka Rp ${arOpen.toLocaleString('id-ID')}).`);
  }

  return {
    ...o,
    customer_name: c.name,
    customer_type: c.tipe,
    customer_limit: c.limit,
    customer_termin: c.termin,
    customer_ar_open: arOpen,
    branch_name: getBranchName(state, o.branch_id),
    invoice: inv || null,
    warnings,
    needs_approval: warnings.length > 0,
  };
}

function listOrders(req, res) {
  try {
    const { scope = 'all', search = '' } = req.query;
    const state = store.getState();
    const q = String(search || '').trim().toLowerCase();

    const quotationStates = ['Draft', 'Quotation Sent', 'Pending Approval', 'Rejected'];
    const orderStates = ['Sales Order', 'Done', 'Cancelled'];

    const orders = (state.sales_orders || [])
      .filter((o) => {
        if (scope === 'quotations') return quotationStates.includes(o.status);
        if (scope === 'orders') return orderStates.includes(o.status);
        return true;
      })
      .map((o) => enrichOrder(state, o))
      .filter((o) => {
        if (!q) return true;
        const hay = `${o.so_number} ${o.customer_name} ${o.branch_name} ${o.status} ${(o.lines || []).map((l) => l.serial_number).join(' ')}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)) || b.id - a.id);

    res.json({ orders });
  } catch (err) {
    console.error('[List Orders Error]', err);
    res.status(500).json({ error: 'Gagal memuat daftar Sales Order.' });
  }
}

function createOrder(req, res) {
  try {
    const {
      customer_id,
      branch_id = 'TP',
      notes = '',
      sales_person = 'Staff Sales',
      lines = [],
      confirm_immediately = false,
      actor_role = 'SALES',
    } = req.body || {};

    if (!customer_id) return res.status(400).json({ error: 'Pelanggan wajib dipilih.' });
    if (!Array.isArray(lines) || lines.length === 0) {
      return res.status(400).json({ error: 'Tambahkan minimal 1 lot produk FG ke pesanan.' });
    }

    const result = store.transaction((draft) => {
      const cust = getCustomer(draft, customer_id);
      const plId = cust.tipe === 'Reseller' ? 'RES' : 'RET';
      const matById = new Map(draft.materials.map((m) => [m.id, m]));

      const builtLines = [];
      let totalBeforeDisc = 0;
      let totalAmount = 0;

      for (const raw of lines) {
        const cleanSerial = String(raw.serial_number || '').trim().toUpperCase();
        const lot = draft.serial_lots.find((sl) => sl.serial_number === cleanSerial);
        if (!lot) {
          throw Object.assign(new Error(`Serial ${cleanSerial} tidak ditemukan di stok MM.`), { statusCode: 404 });
        }
        if (lot.lot_status === 'SOLD' || Number(lot.qty_base || 0) <= 0) {
          throw Object.assign(new Error(`Lot ${cleanSerial} sudah berstatus SOLD.`), { statusCode: 400 });
        }
        const m = matById.get(lot.material_id);
        if (!m) throw Object.assign(new Error(`Material untuk ${cleanSerial} tidak ditemukan.`), { statusCode: 404 });

        const qb = raw.qty_base != null ? Number(raw.qty_base) : Number(lot.qty_base);
        if (!Number.isFinite(qb) || qb <= 0 || qb > Number(lot.qty_base) + 0.001) {
          throw Object.assign(new Error(`Qty untuk ${cleanSerial} tidak valid atau melebihi stok lot (${lot.qty_base}).`), { statusCode: 400 });
        }
        const qa = round2(qb / Number(m.conversion_rate || 1));
        const calc = calcLinePricing(draft, plId, m, qb, qa, raw.disc_pct || 0);

        totalBeforeDisc += calc.base;
        totalAmount += calc.subtotal;

        builtLines.push({
          serial_number: lot.serial_number,
          material_id: m.id,
          material_code: m.material_code,
          material_name: m.name,
          karat_spec: m.karat_spec,
          spk_number: lot.spk_number || null,
          qty_base: round2(qb),
          base_uom: m.base_uom,
          qty_alt: qa,
          alt_uom: m.alt_uom,
          price_per_gram: calc.price_per_gram,
          making_fee: calc.making_fee,
          disc_pct: calc.disc_pct,
          subtotal: calc.subtotal,
        });
      }

      const soNumber = nextSalesDoc(draft.sales_orders, 'so_number', 'SO');
      const now = store.nowSql();
      const order = {
        id: store.nextId(draft, 'sales_orders'),
        so_number: soNumber,
        customer_id: cust.id,
        branch_id,
        pricelist_id: plId,
        order_date: todayYmd(),
        sales_person: String(sales_person || 'Staff Sales'),
        status: 'Draft',
        approved_by: '',
        notes: String(notes || '').trim(),
        lines: builtLines,
        total_before_disc: Math.round(totalBeforeDisc),
        total_amount: Math.round(totalAmount),
        created_at: now,
      };
      draft.sales_orders.push(order);

      let movements = [];
      let invoice = null;

      if (confirm_immediately) {
        const enriched = enrichOrder(draft, order);
        if (enriched.needs_approval && actor_role !== 'ADMIN') {
          order.status = 'Pending Approval';
        } else {
          const branchName = getBranchName(draft, order.branch_id);
          movements = deductLotsAtomically(draft, order.lines, order.so_number, branchName, order.sales_person);
          order.status = 'Sales Order';
          if (enriched.needs_approval) order.approved_by = order.sales_person;

          const invNo = nextSalesDoc(draft.invoices_ar, 'invoice_number', 'INV');
          invoice = {
            id: store.nextId(draft, 'invoices_ar'),
            invoice_number: invNo,
            source_type: 'SO',
            source_doc: order.so_number,
            branch_id: order.branch_id,
            customer_id: order.customer_id,
            date: todayYmd(),
            due_date: addDaysYmd(cust.termin || 0),
            total: order.total_amount,
            paid: 0,
            status: 'Unpaid',
            lines: order.lines,
            payments: [],
            created_at: now,
          };
          draft.invoices_ar.push(invoice);
        }
      }

      return { order: enrichOrder(draft, order), movements, invoice };
    });

    res.status(201).json({
      message:
        result.order.status === 'Sales Order'
          ? `${result.order.so_number} dikonfirmasi! Stok MM otomatis terpotong (${result.movements.length} mutasi SALES_OUT).`
          : result.order.status === 'Pending Approval'
          ? `${result.order.so_number} disimpan dan masuk antrean persetujuan Admin.`
          : `Quotation ${result.order.so_number} berhasil dibuat.`,
      ...result,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    if (status === 500) console.error('[Create Order Error]', err);
    res.status(status).json({ error: err.message || 'Gagal membuat Quotation / Sales Order.' });
  }
}

function handleOrderAction(req, res) {
  try {
    const soKey = String(req.params.id || '').trim();
    const { action, actor_name = 'Manager ERP', actor_role = 'ADMIN' } = req.body || {};

    const result = store.transaction((draft) => {
      const order = draft.sales_orders.find(
        (o) => o.so_number === soKey || String(o.id) === soKey
      );
      if (!order) {
        throw Object.assign(new Error(`Dokumen ${soKey} tidak ditemukan.`), { statusCode: 404 });
      }

      let movements = [];
      let invoice = null;
      const now = store.nowSql();
      const cust = getCustomer(draft, order.customer_id);

      if (action === 'send') {
        order.status = 'Quotation Sent';
      } else if (action === 'cancel') {
        if (['Sales Order', 'Done'].includes(order.status)) {
          throw Object.assign(new Error('Sales Order yang sudah terkonfirmasi tidak dapat dibatalkan.'), { statusCode: 400 });
        }
        order.status = 'Cancelled';
      } else if (action === 'reject') {
        order.status = 'Rejected';
      } else if (action === 'done') {
        order.status = 'Done';
      } else if (action === 'confirm' || action === 'approve') {
        if (['Sales Order', 'Done'].includes(order.status)) {
          throw Object.assign(new Error(`${order.so_number} sudah dikonfirmasi sebelumnya.`), { statusCode: 400 });
        }

        const enriched = enrichOrder(draft, order);
        if (action === 'confirm' && enriched.needs_approval && actor_role !== 'ADMIN') {
          order.status = 'Pending Approval';
          return { order: enrichOrder(draft, order), movements: [], invoice: null };
        }

        // Atomic MM stock deduction + SALES_OUT + Invoice AR
        const branchName = getBranchName(draft, order.branch_id);
        movements = deductLotsAtomically(draft, order.lines, order.so_number, branchName, actor_name);
        order.status = 'Sales Order';
        if (action === 'approve' || enriched.needs_approval) {
          order.approved_by = actor_name;
        }

        const invNo = nextSalesDoc(draft.invoices_ar, 'invoice_number', 'INV');
        invoice = {
          id: store.nextId(draft, 'invoices_ar'),
          invoice_number: invNo,
          source_type: 'SO',
          source_doc: order.so_number,
          branch_id: order.branch_id,
          customer_id: order.customer_id,
          date: todayYmd(),
          due_date: addDaysYmd(cust.termin || 0),
          total: order.total_amount,
          paid: 0,
          status: 'Unpaid',
          lines: order.lines,
          payments: [],
          created_at: now,
        };
        draft.invoices_ar.push(invoice);
      } else {
        throw Object.assign(new Error(`Aksi "${action}" tidak dikenal.`), { statusCode: 400 });
      }

      return { order: enrichOrder(draft, order), movements, invoice };
    });

    const msgMap = {
      send: `Quotation ${result.order.so_number} ditandai terkirim.`,
      cancel: `${result.order.so_number} dibatalkan.`,
      reject: `${result.order.so_number} ditolak untuk direvisi.`,
      done: `${result.order.so_number} ditandai selesai.`,
      confirm:
        result.order.status === 'Pending Approval'
          ? `${result.order.so_number} butuh persetujuan Admin.`
          : `${result.order.so_number} dikonfirmasi! Stok MM otomatis terpotong dan Invoice ${result.invoice?.invoice_number} terbit.`,
      approve: `${result.order.so_number} disetujui! Stok MM terpotong dan Invoice ${result.invoice?.invoice_number} terbit.`,
    };

    res.json({
      message: msgMap[action] || 'Status pesanan diperbarui.',
      ...result,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    if (status === 500) console.error('[Order Action Error]', err);
    res.status(status).json({ error: err.message || 'Gagal memproses aksi pesanan.' });
  }
}

function payInvoice(req, res) {
  try {
    const invKey = String(req.params.id || '').trim();
    const { amount, method = 'Transfer' } = req.body || {};

    const result = store.transaction((draft) => {
      const inv = (draft.invoices_ar || []).find(
        (i) => i.invoice_number === invKey || String(i.id) === invKey
      );
      if (!inv) throw Object.assign(new Error(`Invoice ${invKey} tidak ditemukan.`), { statusCode: 404 });

      const remaining = Math.max(0, Number(inv.total || 0) - Number(inv.paid || 0));
      if (remaining <= 0 || inv.status === 'Paid') {
        throw Object.assign(new Error(`Invoice ${inv.invoice_number} sudah lunas.`), { statusCode: 400 });
      }

      const payAmt = Math.min(Number(amount || remaining), remaining);
      if (!Number.isFinite(payAmt) || payAmt <= 0) {
        throw Object.assign(new Error('Nominal pembayaran harus lebih dari 0.'), { statusCode: 400 });
      }

      inv.paid = Math.round(Number(inv.paid || 0) + payAmt);
      inv.status = inv.paid >= inv.total - 1 ? 'Paid' : 'Partial';
      if (!Array.isArray(inv.payments)) inv.payments = [];
      const payId = `PAY-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
      inv.payments.push({ id: payId, date: todayYmd(), amount: Math.round(payAmt), method });

      if (inv.status === 'Paid' && inv.source_type === 'SO') {
        const so = (draft.sales_orders || []).find((o) => o.so_number === inv.source_doc);
        if (so && so.status === 'Sales Order') so.status = 'Done';
      }

      return inv;
    });

    res.json({
      message: `Pembayaran ${result.invoice_number} tercatat (${result.status}). Piutang AR diperbarui realtime.`,
      invoice: result,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    if (status === 500) console.error('[Pay Invoice Error]', err);
    res.status(status).json({ error: err.message || 'Gagal mencatat pembayaran invoice.' });
  }
}

// ============================================================================
// 5. POS CASHIER SESSIONS & CHECKOUT
// ============================================================================
function listSessions(req, res) {
  try {
    const state = store.getState();
    const sessions = [...(state.cashier_sessions || [])]
      .map((s) => ({
        ...s,
        branch_name: getBranchName(state, s.branch_id),
        expected_cash: Number(s.opening_cash || 0) + Number(s.cash_sales || 0),
      }))
      .sort((a, b) => String(b.opened_at).localeCompare(String(a.opened_at)) || b.id - a.id);

    res.json({ sessions });
  } catch (err) {
    console.error('[List Sessions Error]', err);
    res.status(500).json({ error: 'Gagal memuat daftar sesi kasir.' });
  }
}

function openSession(req, res) {
  try {
    const { branch_id = 'TP', opening_cash = 2000000, cashier_name = 'Staff Sales' } = req.body || {};

    const session = store.transaction((draft) => {
      const existing = (draft.cashier_sessions || []).find(
        (s) => s.status === 'Open' && s.branch_id === branch_id
      );
      if (existing) {
        return { ...existing, branch_name: getBranchName(draft, existing.branch_id), resumed: true };
      }

      const code = nextSalesDoc(draft.cashier_sessions, 'session_code', `SES-${branch_id}`);
      const created = {
        id: store.nextId(draft, 'cashier_sessions'),
        session_code: code,
        branch_id,
        cashier_name: String(cashier_name || 'Staff Sales'),
        opened_at: store.nowSql(),
        closed_at: null,
        opening_cash: Math.max(0, Number(opening_cash || 0)),
        sales_total: 0,
        cash_sales: 0,
        counted_cash: null,
        variance: null,
        status: 'Open',
      };
      draft.cashier_sessions.push(created);
      return { ...created, branch_name: getBranchName(draft, branch_id), resumed: false };
    });

    res.status(201).json({
      message: session.resumed
        ? `Melanjutkan sesi kasir ${session.session_code}.`
        : `Sesi kasir ${session.session_code} dibuka.`,
      session,
    });
  } catch (err) {
    console.error('[Open Session Error]', err);
    res.status(500).json({ error: 'Gagal membuka sesi kasir.' });
  }
}

function closeSession(req, res) {
  try {
    const sesKey = String(req.params.id || '').trim();
    const { counted_cash } = req.body || {};

    const closed = store.transaction((draft) => {
      const s = (draft.cashier_sessions || []).find(
        (x) => x.session_code === sesKey || String(x.id) === sesKey
      );
      if (!s) throw Object.assign(new Error(`Sesi ${sesKey} tidak ditemukan.`), { statusCode: 404 });
      if (s.status === 'Closed') throw Object.assign(new Error(`Sesi ${s.session_code} sudah ditutup.`), { statusCode: 400 });

      const expected = Number(s.opening_cash || 0) + Number(s.cash_sales || 0);
      const counted = Number(counted_cash != null ? counted_cash : expected);
      s.counted_cash = Math.round(counted);
      s.variance = Math.round(counted - expected);
      s.closed_at = store.nowSql();
      s.status = 'Closed';
      return { ...s, branch_name: getBranchName(draft, s.branch_id), expected_cash: expected };
    });

    res.json({ message: `Sesi ${closed.session_code} ditutup.`, session: closed });
  } catch (err) {
    const status = err.statusCode || 500;
    if (status === 500) console.error('[Close Session Error]', err);
    res.status(status).json({ error: err.message || 'Gagal menutup sesi kasir.' });
  }
}

function listPosTransactions(req, res) {
  try {
    const { search = '' } = req.query;
    const state = store.getState();
    const q = String(search || '').trim().toLowerCase();

    const transactions = [...(state.pos_transactions || [])]
      .map((p) => {
        const c = getCustomer(state, p.customer_id);
        const inv = (state.invoices_ar || []).find((i) => i.source_type === 'POS' && i.source_doc === p.pos_number);
        return {
          ...p,
          customer_name: c.name,
          branch_name: getBranchName(state, p.branch_id),
          invoice_number: inv?.invoice_number || null,
          invoice_status: inv?.status || 'Paid',
        };
      })
      .filter((p) => {
        if (!q) return true;
        const hay = `${p.pos_number} ${p.branch_name} ${p.customer_name} ${p.method} ${(p.lines || []).map((l) => l.serial_number).join(' ')}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)) || b.id - a.id);

    res.json({ transactions });
  } catch (err) {
    console.error('[List POS Transactions Error]', err);
    res.status(500).json({ error: 'Gagal memuat riwayat transaksi POS.' });
  }
}

function postPosCheckout(req, res) {
  try {
    const {
      branch_id = 'TP',
      session_code = null,
      customer_id = 'C001',
      method = 'Cash',
      cashier_name = 'Staff Sales',
      items = [],
    } = req.body || {};

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Keranjang belanja POS masih kosong.' });
    }

    const result = store.transaction((draft) => {
      const cust = getCustomer(draft, customer_id);
      const plId = cust.tipe === 'Reseller' ? 'RES' : 'RET';
      const matById = new Map(draft.materials.map((m) => [m.id, m]));

      const builtLines = [];
      let total = 0;

      for (const raw of items) {
        const cleanSerial = String(raw.serial_number || '').trim().toUpperCase();
        const lot = draft.serial_lots.find((sl) => sl.serial_number === cleanSerial);
        if (!lot) throw Object.assign(new Error(`Barcode ${cleanSerial} tidak ditemukan di stok MM.`), { statusCode: 404 });
        if (lot.lot_status === 'SOLD' || Number(lot.qty_base || 0) <= 0) {
          throw Object.assign(new Error(`Anti-minus: Lot ${cleanSerial} sudah berstatus SOLD atau stok habis.`), { statusCode: 400 });
        }

        const m = matById.get(lot.material_id);
        const qb = raw.qty_base != null ? Number(raw.qty_base) : Number(lot.qty_base);
        if (!Number.isFinite(qb) || qb <= 0 || qb > Number(lot.qty_base) + 0.001) {
          throw Object.assign(new Error(`Qty untuk ${cleanSerial} melebihi saldo lot (${lot.qty_base}).`), { statusCode: 400 });
        }
        const qa = round2(qb / Number(m.conversion_rate || 1));
        const calc = calcLinePricing(draft, plId, m, qb, qa, raw.disc_pct || 0);
        total += calc.subtotal;

        builtLines.push({
          serial_number: lot.serial_number,
          material_id: m.id,
          material_code: m.material_code,
          material_name: m.name,
          karat_spec: m.karat_spec,
          spk_number: lot.spk_number || null,
          qty_base: round2(qb),
          base_uom: m.base_uom,
          qty_alt: qa,
          alt_uom: m.alt_uom,
          disc_pct: calc.disc_pct,
          subtotal: calc.subtotal,
        });
      }

      if (method === 'Credit') {
        if (!cust.limit || cust.limit <= 0) {
          throw Object.assign(new Error(`Pelanggan ${cust.name} tidak memiliki limit kredit.`), { statusCode: 400 });
        }
        const openAr = calcCustomerAr(draft, cust.id);
        if (openAr + total > cust.limit) {
          throw Object.assign(new Error(`Limit kredit ${cust.name} tidak mencukupi.`), { statusCode: 400 });
        }
      }

      const posNumber = nextSalesDoc(draft.pos_transactions, 'pos_number', `POS-${branch_id}`);
      const branchName = getBranchName(draft, branch_id);
      const now = store.nowSql();
      const today = todayYmd();

      // Atomic deduction in MM + SALES_OUT in stock_movements
      const movements = deductLotsAtomically(draft, builtLines, posNumber, branchName, cashier_name);

      const posRecord = {
        id: store.nextId(draft, 'pos_transactions'),
        pos_number: posNumber,
        session_code: session_code || null,
        branch_id,
        customer_id: cust.id,
        date: today,
        method,
        cashier_name: String(cashier_name || 'Staff Sales'),
        total: Math.round(total),
        lines: builtLines,
        created_at: now,
      };
      draft.pos_transactions.push(posRecord);

      const isCredit = method === 'Credit';
      const invNo = nextSalesDoc(draft.invoices_ar, 'invoice_number', 'INV');
      const invoice = {
        id: store.nextId(draft, 'invoices_ar'),
        invoice_number: invNo,
        source_type: 'POS',
        source_doc: posNumber,
        branch_id,
        customer_id: cust.id,
        date: today,
        due_date: addDaysYmd(isCredit ? cust.termin || 14 : 0),
        total: Math.round(total),
        paid: isCredit ? 0 : Math.round(total),
        status: isCredit ? 'Unpaid' : 'Paid',
        lines: builtLines,
        payments: isCredit
          ? []
          : [{ id: `PAY-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`, date: today, amount: Math.round(total), method }],
        created_at: now,
      };
      draft.invoices_ar.push(invoice);

      // Update active cashier session if provided
      if (session_code) {
        const ses = (draft.cashier_sessions || []).find((s) => s.session_code === session_code && s.status === 'Open');
        if (ses) {
          ses.sales_total = Math.round(Number(ses.sales_total || 0) + total);
          if (method === 'Cash') ses.cash_sales = Math.round(Number(ses.cash_sales || 0) + total);
        }
      }

      return {
        transaction: { ...posRecord, customer_name: cust.name, branch_name: branchName },
        invoice,
        movements,
      };
    });

    res.status(201).json({
      message: `Pembayaran ${result.transaction.pos_number} berhasil! Stok MM terpotong & tercatat di MB51.`,
      ...result,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    if (status === 500) console.error('[POS Checkout Error]', err);
    res.status(status).json({ error: err.message || 'Gagal memproses pembayaran POS.' });
  }
}

// ============================================================================
// 6. SALES ANALYSIS & AR INVOICES
// ============================================================================
function getSalesAnalysis(req, res) {
  try {
    const state = store.getState();
    const invoices = state.invoices_ar || [];

    // Last 14 days trend (SO vs POS)
    const daily = [];
    for (let i = 13; i >= 0; i--) {
      const d = addDaysYmd(-i);
      const soAmt = invoices
        .filter((inv) => inv.date === d && inv.source_type === 'SO')
        .reduce((s, inv) => s + Number(inv.total || 0), 0);
      const posAmt = invoices
        .filter((inv) => inv.date === d && inv.source_type === 'POS')
        .reduce((s, inv) => s + Number(inv.total || 0), 0);
      daily.push({
        date: d,
        label: d.slice(5),
        so_sales: soAmt,
        pos_sales: posAmt,
        total: soAmt + posAmt,
      });
    }

    // Sales & AR by customer
    const byCustMap = new Map();
    for (const inv of invoices) {
      const c = getCustomer(state, inv.customer_id);
      if (!byCustMap.has(c.id)) {
        byCustMap.set(c.id, {
          customer_id: c.id,
          name: c.name,
          tipe: c.tipe,
          limit: c.limit,
          total_sales: 0,
          paid: 0,
          ar_open: 0,
          invoice_count: 0,
        });
      }
      const entry = byCustMap.get(c.id);
      entry.total_sales += Number(inv.total || 0);
      entry.paid += Number(inv.paid || 0);
      entry.ar_open += Math.max(0, Number(inv.total || 0) - Number(inv.paid || 0));
      entry.invoice_count += 1;
    }

    const invoicesEnriched = [...invoices]
      .map((inv) => ({
        ...inv,
        customer_name: getCustomer(state, inv.customer_id).name,
        branch_name: getBranchName(state, inv.branch_id),
        balance: Math.max(0, Number(inv.total || 0) - Number(inv.paid || 0)),
      }))
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));

    const totalRevenue = invoices.reduce((s, i) => s + Number(i.total || 0), 0);
    const totalPaid = invoices.reduce((s, i) => s + Number(i.paid || 0), 0);
    const totalAr = Math.max(0, totalRevenue - totalPaid);

    res.json({
      summary: {
        total_revenue: totalRevenue,
        total_paid: totalPaid,
        total_ar: totalAr,
        invoice_count: invoices.length,
        unpaid_count: invoices.filter((i) => i.status !== 'Paid').length,
      },
      daily,
      byCustomer: Array.from(byCustMap.values()).sort((a, b) => b.total_sales - a.total_sales),
      invoices: invoicesEnriched,
    });
  } catch (err) {
    console.error('[Sales Analysis Error]', err);
    res.status(500).json({ error: 'Gagal memuat analisis penjualan.' });
  }
}

module.exports = {
  getSalesOverview,
  getSalesCatalog,
  listCustomers,
  createCustomer,
  listOrders,
  createOrder,
  handleOrderAction,
  payInvoice,
  listSessions,
  openSession,
  closeSession,
  listPosTransactions,
  postPosCheckout,
  getSalesAnalysis,
};
