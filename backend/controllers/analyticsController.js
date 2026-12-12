const store = require('../config/db');

function round2(n) {
  return Number((Number(n) || 0).toFixed(2));
}

function getSimilarityForecast(req, res) {
  try {
    const state = store.getState();
    const matById = new Map(state.materials.map((m) => [m.id, m]));

    // 1. Agregasi material & min_stock per similarity_group
    const groupMeta = new Map();
    for (const m of state.materials) {
      if (!groupMeta.has(m.similarity_group)) {
        groupMeta.set(m.similarity_group, {
          similarity_group: m.similarity_group,
          material_count: 0,
          base_uom: m.base_uom,
          alt_uom: m.alt_uom,
          total_min_stock: 0,
        });
      }
      const g = groupMeta.get(m.similarity_group);
      g.material_count += 1;
      if (m.base_uom < g.base_uom) g.base_uom = m.base_uom;
      if (m.alt_uom < g.alt_uom) g.alt_uom = m.alt_uom;
      g.total_min_stock += Number(m.min_stock || 0);
    }

    // 2. Agregasi serial_lots per similarity_group
    const lotMap = new Map();
    for (const sl of state.serial_lots) {
      const m = matById.get(sl.material_id);
      if (!m) continue;
      if (!lotMap.has(m.similarity_group)) {
        lotMap.set(m.similarity_group, {
          total_qty_base: 0,
          total_qty_alt: 0,
          warehouse_qty_base: 0,
          spk_qty_base: 0,
          active_lots: 0,
        });
      }
      if (sl.lot_status !== 'SOLD') {
        const l = lotMap.get(m.similarity_group);
        const qb = Number(sl.qty_base || 0);
        const qa = Number(sl.qty_alt || 0);
        l.total_qty_base += qb;
        l.total_qty_alt += qa;
        l.active_lots += 1;
        if (sl.location === 'GUDANG_UTAMA') l.warehouse_qty_base += qb;
        if (sl.location === 'PRODUKSI_SPK') l.spk_qty_base += qb;
      }
    }

    // 3. Agregasi pemakaian GI_SPK di stock_movements
    const usageMap = new Map();
    for (const sm of state.stock_movements) {
      if (sm.movement_type !== 'GI_SPK') continue;
      const m = matById.get(sm.material_id);
      if (!m) continue;
      if (!usageMap.has(m.similarity_group)) {
        usageMap.set(m.similarity_group, {
          total_gi_spk_base: 0,
          total_gi_spk_alt: 0,
          periodKeys: new Set(),
          gi_tx_count: 0,
        });
      }
      const u = usageMap.get(m.similarity_group);
      u.total_gi_spk_base += Number(sm.qty_base || 0);
      u.total_gi_spk_alt += Number(sm.qty_alt || 0);
      u.periodKeys.add(sm.reference_doc || String(sm.created_at || '').slice(0, 10));
      u.gi_tx_count += 1;
    }

    const stockRows = Array.from(groupMeta.values()).sort((a, b) =>
      a.similarity_group.localeCompare(b.similarity_group)
    );

    const groups = stockRows.map((row) => {
      const lot = lotMap.get(row.similarity_group) || {};
      const usage = usageMap.get(row.similarity_group) || {};

      const totalMinStock = round2(row.total_min_stock);
      const totalQtyBase = round2(lot.total_qty_base || 0);
      const totalQtyAlt = round2(lot.total_qty_alt || 0);
      const warehouseQtyBase = round2(lot.warehouse_qty_base || 0);
      const totalGiBase = round2(usage.total_gi_spk_base || 0);
      const usagePeriodsCount = usage.periodKeys ? usage.periodKeys.size : 0;
      const periods = Math.max(usagePeriodsCount, 1);

      const movingAvgBase = totalGiBase > 0 ? round2(totalGiBase / periods) : 0;
      const forecastBase =
        movingAvgBase > 0 ? round2(movingAvgBase * 1.15) : round2(totalMinStock * 1.15);

      const needsRestock =
        warehouseQtyBase < forecastBase ||
        totalQtyBase < forecastBase ||
        totalQtyBase < totalMinStock;

      const suggestedOrderBase = needsRestock
        ? round2(Math.max(forecastBase - warehouseQtyBase, totalMinStock - totalQtyBase, 0))
        : 0;

      return {
        similarity_group: row.similarity_group,
        material_count: row.material_count,
        base_uom: row.base_uom,
        alt_uom: row.alt_uom,
        total_qty_base: totalQtyBase,
        total_qty_alt: totalQtyAlt,
        warehouse_qty_base: warehouseQtyBase,
        spk_qty_base: round2(lot.spk_qty_base || 0),
        active_lots: lot.active_lots || 0,
        total_min_stock: totalMinStock,
        total_gi_spk_base: totalGiBase,
        gi_tx_count: usage.gi_tx_count || 0,
        usage_periods: usagePeriodsCount,
        moving_avg_base: movingAvgBase,
        forecast_qty_base: forecastBase,
        suggested_order_base: suggestedOrderBase,
        status: needsRestock ? 'PERLU RESTOCK' : 'AMAN',
      };
    });

    const summary = {
      total_groups: groups.length,
      safe_groups: groups.filter((g) => g.status === 'AMAN').length,
      restock_groups: groups.filter((g) => g.status === 'PERLU RESTOCK').length,
      total_gi_spk_usage: round2(groups.reduce((acc, g) => acc + g.total_gi_spk_base, 0)),
    };

    res.json({ summary, groups });
  } catch (err) {
    console.error('[Similarity Forecast Error]', err);
    res.status(500).json({ error: 'Gagal menghitung analisis & forecast similarity group.' });
  }
}

module.exports = { getSimilarityForecast };
