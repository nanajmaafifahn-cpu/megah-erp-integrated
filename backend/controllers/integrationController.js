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

function enrichLot(sl, matById) {
  const m = matById.get(sl.material_id) || {};
  return {
    id: sl.id,
    serial_number: sl.serial_number,
    material_id: sl.material_id,
    material_code: m.material_code || null,
    material_name: m.name || null,
    category: m.category || null,
    similarity_group: m.similarity_group || null,
    karat_spec: m.karat_spec || null,
    qty_base: round2(sl.qty_base),
    base_uom: m.base_uom || null,
    qty_alt: round2(sl.qty_alt),
    alt_uom: m.alt_uom || null,
    conversion_rate: m.conversion_rate || null,
    location: sl.location,
    lot_status: sl.lot_status,
    po_number: sl.po_number || null,
    spk_number: sl.spk_number || null,
    survey_status: sl.survey_status || 'UNSURVEYED',
    last_surveyed_at: sl.last_surveyed_at || null,
    survey_notes: sl.survey_notes || null,
    created_at: sl.created_at,
  };
}

/**
 * GET /api/integration/fg-stock
 * Mengembalikan perbandingan stok FG (Produksi/Gudang vs Cabang Marketing)
 * serta daftar lot FG berstatus READY_TO_SELL lengkap dengan Historical SPK.
 */
function getFgStock(req, res) {
  try {
    const state = store.getState();
    const fgMaterials = state.materials.filter((m) => m.category === 'FG');
    const matById = new Map(state.materials.map((m) => [m.id, m]));

    let totalProdWhBase = 0;
    let totalMktBase = 0;

    const materials = fgMaterials.map((m) => {
      let gudangBase = 0;
      let spkBase = 0;
      let marketingBase = 0;
      let gudangAlt = 0;
      let spkAlt = 0;
      let marketingAlt = 0;
      let readyLotCount = 0;

      for (const sl of state.serial_lots) {
        if (sl.material_id !== m.id || sl.lot_status === 'SOLD') continue;
        const qb = Number(sl.qty_base || 0);
        const qa = Number(sl.qty_alt || 0);
        if (sl.location === 'GUDANG_UTAMA') {
          gudangBase += qb;
          gudangAlt += qa;
        } else if (sl.location === 'PRODUKSI_SPK') {
          spkBase += qb;
          spkAlt += qa;
        } else if (sl.location === 'CABANG_MARKETING') {
          marketingBase += qb;
          marketingAlt += qa;
        }
        if (sl.lot_status === 'READY_TO_SELL' && qb > 0) {
          readyLotCount += 1;
        }
      }

      const prodWhBase = round2(gudangBase + spkBase);
      const prodWhAlt = round2(gudangAlt + spkAlt);
      const mktBase = round2(marketingBase);
      const mktAlt = round2(marketingAlt);

      totalProdWhBase += prodWhBase;
      totalMktBase += mktBase;

      return {
        id: m.id,
        material_code: m.material_code,
        material_name: m.name,
        category: m.category,
        similarity_group: m.similarity_group,
        karat_spec: m.karat_spec,
        base_uom: m.base_uom,
        alt_uom: m.alt_uom,
        conversion_rate: m.conversion_rate,
        min_stock: m.min_stock,
        on_hand_production_warehouse: {
          qty_base: prodWhBase,
          qty_alt: prodWhAlt,
          gudang_utama_qty_base: round2(gudangBase),
          produksi_spk_qty_base: round2(spkBase),
        },
        on_hand_marketing: {
          qty_base: mktBase,
          qty_alt: mktAlt,
        },
        total_active_qty_base: round2(prodWhBase + mktBase),
        total_active_qty_alt: round2(prodWhAlt + mktAlt),
        ready_to_sell_lots: readyLotCount,
      };
    });

    const lots = state.serial_lots
      .filter((sl) => sl.lot_status === 'READY_TO_SELL' && Number(sl.qty_base || 0) > 0)
      .map((sl) => {
        const enriched = enrichLot(sl, matById);
        return {
          serial_number: enriched.serial_number,
          material_code: enriched.material_code,
          material_name: enriched.material_name,
          category: enriched.category,
          karat_spec: enriched.karat_spec,
          qty_base: enriched.qty_base,
          base_uom: enriched.base_uom,
          qty_alt: enriched.qty_alt,
          alt_uom: enriched.alt_uom,
          location: enriched.location,
          lot_status: enriched.lot_status,
          spk_number: enriched.spk_number,
          survey_status: enriched.survey_status,
          last_surveyed_at: enriched.last_surveyed_at,
          created_at: enriched.created_at,
        };
      })
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));

    res.json({
      source: 'PT Megah Abadi ERP - Modul MM',
      timestamp: new Date().toISOString(),
      summary: {
        total_fg_materials: materials.length,
        total_production_warehouse_qty_base: round2(totalProdWhBase),
        total_marketing_qty_base: round2(totalMktBase),
        total_ready_to_sell_lots: lots.length,
      },
      materials,
      lots,
    });
  } catch (err) {
    console.error('[Integration FG Stock Error]', err);
    res.status(500).json({ error: 'Gagal memuat data stok FG untuk integrasi Sales.' });
  }
}

/**
 * GET /api/integration/lot/:serial_number
 * Detail lengkap lot saat pemindaian barcode di modul Sales & Order Management.
 */
function getIntegrationLot(req, res) {
  try {
    const cleanSerial = String(req.params.serial_number || '').trim().toUpperCase();
    if (!cleanSerial) {
      return res.status(400).json({ error: 'Parameter serial_number wajib diisi.' });
    }

    const state = store.getState();
    const matById = new Map(state.materials.map((m) => [m.id, m]));
    const raw = state.serial_lots.find((sl) => sl.serial_number === cleanSerial);

    if (!raw) {
      return res.status(404).json({
        error: `Serial number ${cleanSerial} tidak ditemukan di sistem MM.`,
        serial_number: cleanSerial,
      });
    }

    const lot = enrichLot(raw, matById);
    const available = lot.lot_status !== 'SOLD' && Number(lot.qty_base) > 0;

    const spkInfo = lot.spk_number
      ? state.mock_spk_orders.find((s) => s.spk_number === lot.spk_number) || null
      : null;

    const history = state.stock_movements
      .filter((sm) => sm.serial_number === cleanSerial)
      .map((sm) => {
        const m = matById.get(sm.material_id) || {};
        return {
          doc_number: sm.doc_number,
          movement_type: sm.movement_type,
          qty_base: round2(sm.qty_base),
          base_uom: m.base_uom || null,
          qty_alt: round2(sm.qty_alt),
          alt_uom: m.alt_uom || null,
          from_location: sm.from_location,
          to_location: sm.to_location,
          reference_doc: sm.reference_doc || null,
          shrinkage_gram: Number(sm.shrinkage_gram || 0),
          sold_by: sm.sold_by || null,
          created_at: sm.created_at,
        };
      })
      .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));

    res.json({
      source: 'PT Megah Abadi ERP - Modul MM',
      available_for_sale: available,
      lot: {
        ...lot,
        available_for_sale: available,
      },
      spk_info: spkInfo,
      history,
    });
  } catch (err) {
    console.error('[Integration Lot Detail Error]', err);
    res.status(500).json({ error: 'Gagal memuat detail lot integrasi.' });
  }
}

/**
 * POST /api/integration/sales-deduct
 * Memotong saldo lot secara atomik saat terjadi transaksi penjualan di modul Sales & Order Management.
 */
function postSalesDeduct(req, res) {
  try {
    const { serial_number, so_number, branch_channel = 'CABANG / EVENT', sold_by = 'Sales Staff' } = req.body || {};

    const cleanSerial = String(serial_number || '').trim().toUpperCase();
    const cleanSo = String(so_number || '').trim();
    const cleanChannel = String(branch_channel || 'CABANG / EVENT').trim();
    const cleanSoldBy = String(sold_by || 'Sales Staff').trim();

    if (!cleanSerial) {
      return res.status(400).json({ error: 'Field serial_number wajib diisi.' });
    }
    if (!cleanSo) {
      return res.status(400).json({ error: 'Field so_number wajib diisi.' });
    }

    const result = store.transaction((draft) => {
      const lot = draft.serial_lots.find((sl) => sl.serial_number === cleanSerial);
      if (!lot) {
        throw Object.assign(new Error(`Serial number ${cleanSerial} tidak ditemukan di sistem MM.`), {
          statusCode: 404,
        });
      }

      if (lot.lot_status === 'SOLD' || Number(lot.qty_base || 0) <= 0) {
        throw Object.assign(
          new Error(`Lot ${cleanSerial} sudah berstatus SOLD atau saldo aktif telah habis.`),
          { statusCode: 400 }
        );
      }

      const soldQtyBase = round2(lot.qty_base);
      const soldQtyAlt = round2(lot.qty_alt);
      const fromLocation = lot.location;
      const now = store.nowSql();
      const docNumber = generateDocNumber(draft);

      // Ubah status lot menjadi SOLD dan nolkan saldo aktif lot
      lot.lot_status = 'SOLD';
      lot.qty_base = 0;
      lot.qty_alt = 0;
      lot.sold_so_number = cleanSo;
      lot.sold_channel = cleanChannel;
      lot.sold_by = cleanSoldBy;
      lot.sold_at = now;

      const movement = {
        id: store.nextId(draft, 'stock_movements'),
        doc_number: docNumber,
        movement_type: 'SALES_OUT',
        serial_number: lot.serial_number,
        material_id: lot.material_id,
        qty_base: soldQtyBase,
        qty_alt: soldQtyAlt,
        from_location: fromLocation,
        to_location: cleanChannel,
        reference_doc: cleanSo,
        shrinkage_gram: 0,
        sold_by: cleanSoldBy,
        created_at: now,
      };
      draft.stock_movements.push(movement);

      const matById = new Map(draft.materials.map((m) => [m.id, m]));
      const enriched = enrichLot(lot, matById);

      return {
        doc_number: docNumber,
        sold_qty_base: soldQtyBase,
        sold_qty_alt: soldQtyAlt,
        lot: {
          ...enriched,
          sold_qty_base: soldQtyBase,
          sold_qty_alt: soldQtyAlt,
          sold_so_number: cleanSo,
          sold_channel: cleanChannel,
          sold_by: cleanSoldBy,
          sold_at: now,
        },
        movement,
      };
    });

    res.status(200).json({
      success: true,
      message: `Lot ${result.lot.serial_number} berhasil dipotong untuk penjualan ${cleanSo}.`,
      doc_number: result.doc_number,
      movement_type: 'SALES_OUT',
      so_number: cleanSo,
      branch_channel: cleanChannel,
      sold_by: cleanSoldBy,
      sold_qty_base: result.sold_qty_base,
      sold_qty_alt: result.sold_qty_alt,
      lot: result.lot,
      movement: result.movement,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    if (status === 500) console.error('[Integration Sales Deduct Error]', err);
    res.status(status).json({ error: err.message || 'Gagal memproses pengurangan stok penjualan.' });
  }
}

module.exports = {
  getFgStock,
  getIntegrationLot,
  postSalesDeduct,
};
