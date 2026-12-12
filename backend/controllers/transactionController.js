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

function generateSerialNumber(draft, category) {
  const dateStr = formatDateYYYYMMDD();
  const prefix = `MA-${category}-${dateStr}-`;
  let maxSeq = 0;
  for (const sl of draft.serial_lots) {
    if (String(sl.serial_number || '').startsWith(prefix)) {
      const parsed = parseInt(sl.serial_number.split('-').pop(), 10);
      if (!Number.isNaN(parsed) && parsed > maxSeq) maxSeq = parsed;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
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

function getReferences(req, res) {
  try {
    const state = store.getState();
    const matById = new Map(state.materials.map((m) => [m.id, m]));

    const purchaseOrders = state.mock_purchase_orders
      .map((po) => {
        const m = matById.get(po.material_id) || {};
        return {
          ...po,
          material_code: m.material_code,
          material_name: m.name,
          category: m.category,
          karat_spec: m.karat_spec,
          base_uom: m.base_uom,
          alt_uom: m.alt_uom,
          conversion_rate: m.conversion_rate,
        };
      })
      .sort((a, b) => (a.status === 'OPEN' ? 1 : 2) - (b.status === 'OPEN' ? 1 : 2) || a.po_number.localeCompare(b.po_number));

    const spkOrderRank = { IN_PROGRESS: 1, OPEN: 2, COMPLETED: 3 };
    const spkOrders = state.mock_spk_orders
      .map((spk) => {
        const m = matById.get(spk.material_id) || {};
        return {
          ...spk,
          material_code: m.material_code || null,
          material_name: m.name || null,
          category: m.category || null,
          karat_spec: m.karat_spec || null,
          base_uom: m.base_uom || null,
          alt_uom: m.alt_uom || null,
          conversion_rate: m.conversion_rate || null,
        };
      })
      .sort((a, b) => (spkOrderRank[a.status] || 9) - (spkOrderRank[b.status] || 9) || a.spk_number.localeCompare(b.spk_number));

    const materials = state.materials
      .map((m) => {
        let vault_qty_base = 0;
        let spk_qty_base = 0;
        for (const sl of state.serial_lots) {
          if (sl.material_id === m.id && sl.lot_status !== 'SOLD') {
            if (sl.location === 'GUDANG_UTAMA') vault_qty_base += Number(sl.qty_base || 0);
            if (sl.location === 'PRODUKSI_SPK') spk_qty_base += Number(sl.qty_base || 0);
          }
        }
        return {
          ...m,
          vault_qty_base: round2(vault_qty_base),
          spk_qty_base: round2(spk_qty_base),
        };
      })
      .sort((a, b) => a.category.localeCompare(b.category) || a.material_code.localeCompare(b.material_code));

    const karatSet = ['24K', '18K', 'Perak 925'];
    const goldVaultByKarat = karatSet.map((k) => {
      let vault_gram = 0;
      let spk_gram = 0;
      for (const sl of state.serial_lots) {
        if (sl.lot_status === 'SOLD') continue;
        const m = matById.get(sl.material_id);
        if (!m || m.base_uom !== 'Gram' || m.karat_spec !== k) continue;
        if (sl.location === 'GUDANG_UTAMA') vault_gram += Number(sl.qty_base || 0);
        if (sl.location === 'PRODUKSI_SPK') spk_gram += Number(sl.qty_base || 0);
      }
      return { karat_spec: k, vault_gram: round2(vault_gram), spk_gram: round2(spk_gram) };
    });

    res.json({ purchaseOrders, spkOrders, materials, goldVaultByKarat });
  } catch (err) {
    console.error('[References Error]', err);
    res.status(500).json({ error: 'Gagal memuat referensi PO dan SPK.' });
  }
}

function postGoodsReceipt(req, res) {
  try {
    const {
      receipt_type = 'GR_PO',
      po_number = null,
      spk_number = null,
      material_id,
      qty_base,
      qty_alt,
      shrinkage_gram = 0,
      mark_reference_done = true,
    } = req.body;

    if (!['GR_PO', 'GR_FG'].includes(receipt_type)) {
      return res.status(400).json({ error: 'Tipe penerimaan harus GR_PO atau GR_FG.' });
    }

    const shrinkage = Number(shrinkage_gram || 0);
    if (!Number.isFinite(shrinkage) || shrinkage < 0) {
      return res.status(400).json({ error: 'Susut produksi (Gram) tidak boleh negatif.' });
    }

    const result = store.transaction((draft) => {
      let resolvedMaterialId = material_id ? Number(material_id) : null;
      let referenceDoc = null;

      if (receipt_type === 'GR_PO') {
        if (!po_number) {
          throw Object.assign(new Error('Nomor PO wajib dipilih untuk penerimaan GR_PO.'), { statusCode: 400 });
        }
        const po = draft.mock_purchase_orders.find((p) => p.po_number === po_number);
        if (!po) {
          throw Object.assign(new Error(`PO ${po_number} tidak ditemukan.`), { statusCode: 404 });
        }
        resolvedMaterialId = po.material_id;
        referenceDoc = po.po_number;
      } else {
        if (!spk_number) {
          throw Object.assign(new Error('Nomor SPK wajib dipilih untuk penerimaan hasil FG.'), { statusCode: 400 });
        }
        const spk = draft.mock_spk_orders.find((s) => s.spk_number === spk_number);
        if (!spk) {
          throw Object.assign(new Error(`SPK ${spk_number} tidak ditemukan.`), { statusCode: 404 });
        }
        resolvedMaterialId = resolvedMaterialId || spk.material_id;
        referenceDoc = spk.spk_number;
      }

      const material = draft.materials.find((m) => m.id === resolvedMaterialId);
      if (!material) {
        throw Object.assign(new Error('Material tidak ditemukan.'), { statusCode: 404 });
      }

      let finalQtyBase = Number(qty_base);
      let finalQtyAlt = Number(qty_alt);

      if (Number.isFinite(finalQtyBase) && finalQtyBase > 0 && (!Number.isFinite(finalQtyAlt) || finalQtyAlt <= 0)) {
        finalQtyAlt = Number((finalQtyBase / material.conversion_rate).toFixed(4));
      } else if (Number.isFinite(finalQtyAlt) && finalQtyAlt > 0 && (!Number.isFinite(finalQtyBase) || finalQtyBase <= 0)) {
        finalQtyBase = Number((finalQtyAlt * material.conversion_rate).toFixed(4));
      }

      if (!Number.isFinite(finalQtyBase) || finalQtyBase <= 0) {
        throw Object.assign(new Error('Kuantitas penerimaan harus lebih dari 0.'), { statusCode: 400 });
      }

      finalQtyBase = round2(finalQtyBase);
      finalQtyAlt = round2(finalQtyBase / material.conversion_rate);

      const serialNumber = generateSerialNumber(draft, material.category);
      const docNumber = generateDocNumber(draft);
      const fromLocation = receipt_type === 'GR_PO' ? 'VENDOR' : 'PRODUKSI_SPK';
      const now = store.nowSql();

      const newLot = {
        id: store.nextId(draft, 'serial_lots'),
        serial_number: serialNumber,
        material_id: material.id,
        qty_base: finalQtyBase,
        qty_alt: finalQtyAlt,
        location: 'GUDANG_UTAMA',
        lot_status: 'SURVEYED_WAREHOUSE',
        po_number: receipt_type === 'GR_PO' ? referenceDoc : null,
        spk_number: receipt_type === 'GR_FG' ? referenceDoc : null,
        survey_status: 'UNSURVEYED',
        last_surveyed_at: null,
        survey_notes: null,
        created_at: now,
      };
      draft.serial_lots.push(newLot);

      draft.stock_movements.push({
        id: store.nextId(draft, 'stock_movements'),
        doc_number: docNumber,
        movement_type: receipt_type,
        serial_number: serialNumber,
        material_id: material.id,
        qty_base: finalQtyBase,
        qty_alt: finalQtyAlt,
        from_location: fromLocation,
        to_location: 'GUDANG_UTAMA',
        reference_doc: referenceDoc,
        shrinkage_gram: Number(shrinkage.toFixed(3)),
        created_at: now,
      });

      if (receipt_type === 'GR_PO' && mark_reference_done) {
        const po = draft.mock_purchase_orders.find((p) => p.po_number === referenceDoc);
        if (po) po.status = 'RECEIVED';
      }
      if (receipt_type === 'GR_FG' && mark_reference_done) {
        const spk = draft.mock_spk_orders.find((s) => s.spk_number === referenceDoc);
        if (spk) spk.status = 'COMPLETED';
      }

      const matById = new Map(draft.materials.map((m) => [m.id, m]));
      return { lot: enrichLot(newLot, matById), doc_number: docNumber };
    });

    res.status(201).json({
      message: `Goods Receipt (${receipt_type}) berhasil diposting.`,
      doc_number: result.doc_number,
      shrinkage_gram: Number(shrinkage.toFixed(3)),
      lot: result.lot,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    if (status === 500) console.error('[Goods Receipt Error]', err);
    res.status(status).json({ error: err.message || 'Gagal memproses Goods Receipt.' });
  }
}

function postGoodsIssue(req, res) {
  try {
    const { serial_number, target_type, spk_number = null, shrinkage_gram = 0 } = req.body;

    if (!serial_number || !serial_number.trim()) {
      return res.status(400).json({ error: 'Serial number wajib diisi atau di-scan.' });
    }
    if (!['SPK', 'MARKETING'].includes(target_type)) {
      return res.status(400).json({ error: 'Tujuan harus SPK atau MARKETING.' });
    }

    const shrinkage = Number(shrinkage_gram || 0);
    if (!Number.isFinite(shrinkage) || shrinkage < 0) {
      return res.status(400).json({ error: 'Susut produksi (Gram) tidak boleh negatif.' });
    }

    const cleanSerial = serial_number.trim().toUpperCase();

    const result = store.transaction((draft) => {
      const lot = draft.serial_lots.find((sl) => sl.serial_number === cleanSerial);
      if (!lot) {
        throw Object.assign(new Error(`Barcode / Serial ${cleanSerial} tidak ditemukan di sistem.`), { statusCode: 404 });
      }
      if (lot.lot_status === 'SOLD') {
        throw Object.assign(new Error(`Lot ${cleanSerial} sudah berstatus SOLD dan tidak dapat dipindahkan.`), { statusCode: 400 });
      }

      if (target_type === 'SPK') {
        if (lot.location !== 'GUDANG_UTAMA') {
          throw Object.assign(
            new Error(`Lot ${cleanSerial} berada di ${lot.location}. Hanya lot di GUDANG_UTAMA yang dapat dikeluarkan ke SPK.`),
            { statusCode: 400 }
          );
        }
        if (!spk_number) {
          throw Object.assign(new Error('Nomor SPK tujuan wajib dipilih.'), { statusCode: 400 });
        }
        const spk = draft.mock_spk_orders.find((s) => s.spk_number === spk_number);
        if (!spk) {
          throw Object.assign(new Error(`SPK ${spk_number} tidak ditemukan.`), { statusCode: 404 });
        }
        if (spk.status === 'OPEN') spk.status = 'IN_PROGRESS';
      } else if (target_type === 'MARKETING') {
        if (lot.location === 'CABANG_MARKETING') {
          throw Object.assign(new Error(`Lot ${cleanSerial} sudah berada di CABANG_MARKETING.`), { statusCode: 400 });
        }
      }

      const docNumber = generateDocNumber(draft);
      const fromLocation = lot.location;
      const toLocation = target_type === 'SPK' ? 'PRODUKSI_SPK' : 'CABANG_MARKETING';
      const newStatus = target_type === 'SPK' ? 'IN_SPK' : 'READY_TO_SELL';
      const movementType = target_type === 'SPK' ? 'GI_SPK' : 'TRANSFER_MKT';
      const updatedSpkNumber = target_type === 'SPK' ? spk_number : lot.spk_number;
      const refDoc = target_type === 'SPK' ? spk_number : (lot.spk_number || lot.po_number || 'TRF-CABANG');

      lot.location = toLocation;
      lot.lot_status = newStatus;
      lot.spk_number = updatedSpkNumber;

      draft.stock_movements.push({
        id: store.nextId(draft, 'stock_movements'),
        doc_number: docNumber,
        movement_type: movementType,
        serial_number: lot.serial_number,
        material_id: lot.material_id,
        qty_base: lot.qty_base,
        qty_alt: lot.qty_alt,
        from_location: fromLocation,
        to_location: toLocation,
        reference_doc: refDoc,
        shrinkage_gram: Number(shrinkage.toFixed(3)),
        created_at: store.nowSql(),
      });

      const matById = new Map(draft.materials.map((m) => [m.id, m]));
      return { updatedLot: enrichLot(lot, matById), doc_number: docNumber, movement_type: movementType };
    });

    res.json({
      message:
        target_type === 'SPK'
          ? `Lot ${result.updatedLot.serial_number} berhasil dikeluarkan ke Produksi (${spk_number}).`
          : `Lot ${result.updatedLot.serial_number} berhasil ditransfer ke Cabang Marketing.`,
      doc_number: result.doc_number,
      movement_type: result.movement_type,
      lot: result.updatedLot,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    if (status === 500) console.error('[Goods Issue Error]', err);
    res.status(status).json({ error: err.message || 'Gagal memproses Goods Issue / Transfer.' });
  }
}

function postBatchSpkIssue(req, res) {
  try {
    const { spk_number, items } = req.body;

    if (!spk_number || !String(spk_number).trim()) {
      return res.status(400).json({ error: 'Nomor SPK wajib dipilih.' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Daftar item antrean SPK tidak boleh kosong.' });
    }

    const processed = store.transaction((draft) => {
      const spk = draft.mock_spk_orders.find((s) => s.spk_number === spk_number);
      if (!spk) {
        throw Object.assign(new Error(`SPK ${spk_number} tidak ditemukan.`), { statusCode: 404 });
      }

      const matById = new Map(draft.materials.map((m) => [m.id, m]));
      const results = [];

      for (const rawItem of items) {
        const cleanSerial = String(rawItem?.serial_number || '').trim().toUpperCase();
        if (!cleanSerial) {
          throw Object.assign(new Error('Terdapat item tanpa serial number.'), { statusCode: 400 });
        }

        const lot = draft.serial_lots.find((sl) => sl.serial_number === cleanSerial);
        if (!lot) {
          throw Object.assign(new Error(`Serial ${cleanSerial} tidak ditemukan.`), { statusCode: 404 });
        }
        const m = matById.get(lot.material_id);
        if (!m) {
          throw Object.assign(new Error(`Material untuk serial ${cleanSerial} tidak ditemukan.`), { statusCode: 404 });
        }
        if (lot.location !== 'GUDANG_UTAMA' || lot.lot_status === 'SOLD') {
          throw Object.assign(
            new Error(`Serial ${cleanSerial} tidak berada di GUDANG_UTAMA (posisi: ${lot.location}).`),
            { statusCode: 400 }
          );
        }

        // Validasi anti-minus
        const requestedBase =
          rawItem.qty_base != null && rawItem.qty_base !== ''
            ? Number(rawItem.qty_base)
            : Number(lot.qty_base);

        if (!Number.isFinite(requestedBase) || requestedBase <= 0) {
          throw Object.assign(
            new Error(`Kuantitas keluar untuk ${cleanSerial} harus lebih dari 0.`),
            { statusCode: 400 }
          );
        }
        if (requestedBase > Number(lot.qty_base) + 0.0001) {
          throw Object.assign(
            new Error(
              `Anti-minus: Qty ${requestedBase} ${m.base_uom} untuk ${cleanSerial} melebihi saldo lot (${lot.qty_base} ${m.base_uom}).`
            ),
            { statusCode: 400 }
          );
        }

        const issueQtyBase = round2(requestedBase);
        const issueQtyAlt = round2(issueQtyBase / m.conversion_rate);
        const remainingBase = round2(Number(lot.qty_base) - issueQtyBase);
        const docNumber = generateDocNumber(draft);
        const now = store.nowSql();

        let issuedSerial = lot.serial_number;

        if (remainingBase <= 0.001) {
          lot.location = 'PRODUKSI_SPK';
          lot.lot_status = 'IN_SPK';
          lot.spk_number = spk.spk_number;
        } else {
          const remainingAlt = round2(remainingBase / m.conversion_rate);
          lot.qty_base = remainingBase;
          lot.qty_alt = remainingAlt;

          issuedSerial = generateSerialNumber(draft, m.category);
          draft.serial_lots.push({
            id: store.nextId(draft, 'serial_lots'),
            serial_number: issuedSerial,
            material_id: lot.material_id,
            qty_base: issueQtyBase,
            qty_alt: issueQtyAlt,
            location: 'PRODUKSI_SPK',
            lot_status: 'IN_SPK',
            po_number: lot.po_number,
            spk_number: spk.spk_number,
            survey_status: lot.survey_status,
            last_surveyed_at: lot.last_surveyed_at,
            survey_notes: `Split dari ${lot.serial_number} untuk ${spk.spk_number}`,
            created_at: now,
          });
        }

        draft.stock_movements.push({
          id: store.nextId(draft, 'stock_movements'),
          doc_number: docNumber,
          movement_type: 'GI_SPK',
          serial_number: issuedSerial,
          material_id: lot.material_id,
          qty_base: issueQtyBase,
          qty_alt: issueQtyAlt,
          from_location: 'GUDANG_UTAMA',
          to_location: 'PRODUKSI_SPK',
          reference_doc: spk.spk_number,
          shrinkage_gram: 0,
          created_at: now,
        });

        results.push({
          doc_number: docNumber,
          source_serial: lot.serial_number,
          serial_number: issuedSerial,
          material_code: m.material_code,
          material_name: m.name,
          qty_base: issueQtyBase,
          qty_alt: issueQtyAlt,
          base_uom: m.base_uom,
          alt_uom: m.alt_uom,
          remaining_vault_qty: remainingBase > 0.001 ? remainingBase : 0,
        });
      }

      if (spk.status === 'OPEN') spk.status = 'IN_PROGRESS';
      return results;
    });

    res.status(201).json({
      message: `${processed.length} item berhasil diproses ke ${spk_number} secara atomik.`,
      spk_number,
      processed_count: processed.length,
      results: processed,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    if (status === 500) console.error('[Batch SPK Issue Error]', err);
    res.status(status).json({ error: err.message || 'Gagal memproses batch pengeluaran ke SPK.' });
  }
}

module.exports = {
  getReferences,
  postGoodsReceipt,
  postGoodsIssue,
  postBatchSpkIssue,
};
