const store = require('../config/db');

function listMovements(req, res) {
  try {
    const { movement_type = '', search = '' } = req.query;
    const state = store.getState();
    const matById = new Map(state.materials.map((m) => [m.id, m]));

    const typeF =
      movement_type && ['GR_PO', 'GI_SPK', 'GR_FG', 'TRANSFER_MKT', 'SALES_OUT'].includes(movement_type.toUpperCase())
        ? movement_type.toUpperCase()
        : '';
    const qLower = search && search.trim() ? search.trim().toLowerCase() : '';

    const movements = state.stock_movements
      .map((sm) => {
        const m = matById.get(sm.material_id) || {};
        return {
          ...sm,
          material_code: m.material_code,
          material_name: m.name,
          category: m.category,
          karat_spec: m.karat_spec,
          base_uom: m.base_uom,
          alt_uom: m.alt_uom,
        };
      })
      .filter((sm) => {
        if (typeF && sm.movement_type !== typeF) return false;
        if (qLower) {
          const hay = `${sm.doc_number} ${sm.serial_number} ${sm.reference_doc || ''} ${sm.material_code || ''} ${sm.material_name || ''}`.toLowerCase();
          if (!hay.includes(qLower)) return false;
        }
        return true;
      })
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)) || b.id - a.id);

    const summaryMap = new Map();
    for (const sm of state.stock_movements) {
      summaryMap.set(sm.movement_type, (summaryMap.get(sm.movement_type) || 0) + 1);
    }
    const summary = Array.from(summaryMap.entries()).map(([mt, count]) => ({ movement_type: mt, count }));

    res.json({ movements, summary });
  } catch (err) {
    console.error('[Movements Error]', err);
    res.status(500).json({ error: 'Gagal memuat riwayat mutasi stok (MB51).' });
  }
}

module.exports = { listMovements };
