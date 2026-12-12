const store = require('../config/db');

function round2(n) {
  return Number((Number(n) || 0).toFixed(2));
}

function enrichLot(sl, matById) {
  const m = matById.get(sl.material_id) || {};
  return {
    ...sl,
    material_code: m.material_code,
    material_name: m.name,
    category: m.category,
    similarity_group: m.similarity_group,
    karat_spec: m.karat_spec,
    base_uom: m.base_uom,
    alt_uom: m.alt_uom,
    conversion_rate: m.conversion_rate,
  };
}

function listLots(req, res) {
  try {
    const { status = '', location = '', category = '', survey_status = '', search = '' } = req.query;
    const state = store.getState();
    const matById = new Map(state.materials.map((m) => [m.id, m]));

    const statusF = status && ['SURVEYED_WAREHOUSE', 'IN_SPK', 'READY_TO_SELL', 'SOLD'].includes(status.toUpperCase())
      ? status.toUpperCase()
      : '';
    const locF = location && ['GUDANG_UTAMA', 'PRODUKSI_SPK', 'CABANG_MARKETING'].includes(location.toUpperCase())
      ? location.toUpperCase()
      : '';
    const catF = category && ['FG', 'SC', 'RM'].includes(category.toUpperCase()) ? category.toUpperCase() : '';
    const surveyF = survey_status && ['SURVEYED', 'UNSURVEYED'].includes(survey_status.toUpperCase())
      ? survey_status.toUpperCase()
      : '';
    const qLower = search && search.trim() ? search.trim().toLowerCase() : '';

    const lots = state.serial_lots
      .map((sl) => enrichLot(sl, matById))
      .filter((lot) => {
        if (statusF && lot.lot_status !== statusF) return false;
        if (locF && lot.location !== locF) return false;
        if (catF && lot.category !== catF) return false;
        if (surveyF && lot.survey_status !== surveyF) return false;
        if (qLower) {
          const hay = `${lot.serial_number} ${lot.material_code || ''} ${lot.material_name || ''} ${lot.spk_number || ''} ${lot.po_number || ''}`.toLowerCase();
          if (!hay.includes(qLower)) return false;
        }
        return true;
      })
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)) || b.id - a.id);

    const statusMap = new Map();
    let warehouse_surveyed = 0;
    let warehouse_unsurveyed = 0;
    let in_spk = 0;
    let ready_to_sell = 0;

    for (const sl of state.serial_lots) {
      statusMap.set(sl.lot_status, (statusMap.get(sl.lot_status) || 0) + 1);
      if (sl.lot_status !== 'SOLD') {
        if (sl.location === 'GUDANG_UTAMA' && sl.survey_status === 'SURVEYED') warehouse_surveyed += 1;
        if (sl.location === 'GUDANG_UTAMA' && sl.survey_status === 'UNSURVEYED') warehouse_unsurveyed += 1;
        if (sl.location === 'PRODUKSI_SPK') in_spk += 1;
      }
      if (sl.location === 'CABANG_MARKETING' && sl.lot_status === 'READY_TO_SELL') ready_to_sell += 1;
    }

    const statusCounts = Array.from(statusMap.entries()).map(([lot_status, count]) => ({ lot_status, count }));
    const tabCounts = { warehouse_surveyed, warehouse_unsurveyed, in_spk, ready_to_sell };

    res.json({ lots, statusCounts, tabCounts });
  } catch (err) {
    console.error('[List Lots Error]', err);
    res.status(500).json({ error: 'Gagal memuat data lot tracking.' });
  }
}

function getLotBySerial(req, res) {
  try {
    const cleanSerial = String(req.params.serial || '').trim().toUpperCase();
    const state = store.getState();
    const matById = new Map(state.materials.map((m) => [m.id, m]));
    const raw = state.serial_lots.find((sl) => sl.serial_number === cleanSerial);

    if (!raw) {
      return res.status(404).json({ error: `Barcode / Serial ${cleanSerial} tidak ditemukan.` });
    }

    const lot = enrichLot(raw, matById);

    let material_vault_qty = 0;
    let material_spk_qty = 0;
    for (const sl of state.serial_lots) {
      if (sl.material_id === lot.material_id && sl.lot_status !== 'SOLD') {
        if (sl.location === 'GUDANG_UTAMA') material_vault_qty += Number(sl.qty_base || 0);
        if (sl.location === 'PRODUKSI_SPK') material_spk_qty += Number(sl.qty_base || 0);
      }
    }

    res.json({
      lot: {
        ...lot,
        material_vault_qty: round2(material_vault_qty),
        material_spk_qty: round2(material_spk_qty),
      },
    });
  } catch (err) {
    console.error('[Get Lot Error]', err);
    res.status(500).json({ error: 'Gagal mencari serial lot.' });
  }
}

function markLotSurveyed(req, res) {
  try {
    const identifier = String(req.params.id || '').trim();
    const notes = String(req.body?.survey_notes || 'Opname fisik & verifikasi gudang sesuai').trim();

    const updated = store.transaction((draft) => {
      const target = /^\d+$/.test(identifier)
        ? draft.serial_lots.find((sl) => sl.id === Number(identifier))
        : draft.serial_lots.find((sl) => sl.serial_number === identifier.toUpperCase());

      if (!target) {
        const e = new Error(`Lot "${identifier}" tidak ditemukan.`);
        e.statusCode = 404;
        throw e;
      }

      target.survey_status = 'SURVEYED';
      target.last_surveyed_at = store.nowSql();
      target.survey_notes = notes;

      const matById = new Map(draft.materials.map((m) => [m.id, m]));
      return enrichLot(target, matById);
    });

    res.json({
      message: `Lot ${updated.serial_number} ditandai sudah disurvei.`,
      lot: updated,
    });
  } catch (err) {
    if (err.statusCode === 404) {
      return res.status(404).json({ error: err.message });
    }
    console.error('[Survey Lot Error]', err);
    res.status(500).json({ error: 'Gagal memperbarui status survei lot.' });
  }
}

function getLotHistory(req, res) {
  try {
    const cleanSerial = String(req.params.serial || '').trim().toUpperCase();
    const state = store.getState();
    const matById = new Map(state.materials.map((m) => [m.id, m]));
    const raw = state.serial_lots.find((sl) => sl.serial_number === cleanSerial);

    if (!raw) {
      return res.status(404).json({ error: `Lot ${cleanSerial} tidak ditemukan.` });
    }

    const lot = enrichLot(raw, matById);

    const movements = state.stock_movements
      .filter((sm) => sm.serial_number === cleanSerial)
      .map((sm) => {
        const m = matById.get(sm.material_id) || {};
        return {
          ...sm,
          material_code: m.material_code,
          material_name: m.name,
          base_uom: m.base_uom,
          alt_uom: m.alt_uom,
        };
      })
      .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) || a.id - b.id);

    let spkInfo = null;
    let spkConsumedMaterials = [];
    let poInfo = null;

    if (lot.spk_number) {
      const spk = state.mock_spk_orders.find((s) => s.spk_number === lot.spk_number);
      if (spk) {
        const tm = matById.get(spk.material_id) || {};
        spkInfo = {
          ...spk,
          target_material_code: tm.material_code || null,
          target_material_name: tm.name || null,
        };
      }

      spkConsumedMaterials = state.stock_movements
        .filter((sm) => sm.reference_doc === lot.spk_number && sm.movement_type === 'GI_SPK')
        .map((sm) => {
          const m = matById.get(sm.material_id) || {};
          return {
            doc_number: sm.doc_number,
            serial_number: sm.serial_number,
            qty_base: sm.qty_base,
            qty_alt: sm.qty_alt,
            shrinkage_gram: sm.shrinkage_gram,
            created_at: sm.created_at,
            material_code: m.material_code,
            material_name: m.name,
            category: m.category,
            karat_spec: m.karat_spec,
            base_uom: m.base_uom,
            alt_uom: m.alt_uom,
          };
        })
        .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
    }

    if (lot.po_number) {
      poInfo = state.mock_purchase_orders.find((p) => p.po_number === lot.po_number) || null;
    }

    res.json({
      lot,
      spkInfo,
      poInfo,
      spkConsumedMaterials,
      movements,
    });
  } catch (err) {
    console.error('[Lot History Error]', err);
    res.status(500).json({ error: 'Gagal memuat riwayat traceability lot.' });
  }
}

module.exports = {
  listLots,
  getLotBySerial,
  markLotSurveyed,
  getLotHistory,
};
