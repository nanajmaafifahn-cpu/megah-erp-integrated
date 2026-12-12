const store = require('../config/db');

function round2(n) {
  return Number((Number(n) || 0).toFixed(2));
}

function round3(n) {
  return Number((Number(n) || 0).toFixed(3));
}

function getDashboard(req, res) {
  try {
    const { category = '', location = '', search = '' } = req.query;
    const state = store.getState();
    const matById = new Map(state.materials.map((m) => [m.id, m]));

    // 1. KPI Summary
    let totalMetalGram = 0;
    let activeLots = 0;
    let inSpkQty = 0;
    let inSpkLots = 0;
    let readySellQty = 0;
    let readySellPcs = 0;
    let readySellLots = 0;
    let warehouseQty = 0;
    let warehouseLots = 0;

    for (const sl of state.serial_lots) {
      const m = matById.get(sl.material_id);
      if (!m) continue;
      if (sl.lot_status !== 'SOLD') {
        activeLots += 1;
        if (m.base_uom === 'Gram' && m.karat_spec !== 'Non-Logam') {
          totalMetalGram += Number(sl.qty_base || 0);
        }
        if (sl.location === 'PRODUKSI_SPK') {
          inSpkQty += Number(sl.qty_base || 0);
          inSpkLots += 1;
        } else if (sl.location === 'GUDANG_UTAMA') {
          warehouseQty += Number(sl.qty_base || 0);
          warehouseLots += 1;
        }
      }
      if (sl.location === 'CABANG_MARKETING' && sl.lot_status === 'READY_TO_SELL') {
        readySellQty += Number(sl.qty_base || 0);
        readySellPcs += Number(sl.qty_alt || 0);
        readySellLots += 1;
      }
    }

    // 1b. Kontrol Saldo Emas (Realtime) per kadar: 24K, 18K, Perak 925
    const karatOrder = ['24K', '18K', 'Perak 925'];
    const karatAgg = new Map(
      karatOrder.map((k) => [
        k,
        { karat_spec: k, vault_gram: 0, vault_lots: 0, spk_gram: 0, spk_lots: 0, marketing_gram: 0 },
      ])
    );

    for (const sl of state.serial_lots) {
      if (sl.lot_status === 'SOLD') continue;
      const m = matById.get(sl.material_id);
      if (!m || m.base_uom !== 'Gram' || !karatAgg.has(m.karat_spec)) continue;
      const entry = karatAgg.get(m.karat_spec);
      if (sl.location === 'GUDANG_UTAMA') {
        entry.vault_gram += Number(sl.qty_base || 0);
        entry.vault_lots += 1;
      } else if (sl.location === 'PRODUKSI_SPK') {
        entry.spk_gram += Number(sl.qty_base || 0);
        entry.spk_lots += 1;
      } else if (sl.location === 'CABANG_MARKETING') {
        entry.marketing_gram += Number(sl.qty_base || 0);
      }
    }

    const goldBalanceByKarat = karatOrder.map((k) => {
      const e = karatAgg.get(k);
      return {
        karat_spec: e.karat_spec,
        vault_gram: round2(e.vault_gram),
        vault_lots: e.vault_lots,
        spk_gram: round2(e.spk_gram),
        spk_lots: e.spk_lots,
        marketing_gram: round2(e.marketing_gram),
      };
    });

    const totalShrinkageGram = round3(
      state.stock_movements.reduce((acc, sm) => acc + Number(sm.shrinkage_gram || 0), 0)
    );

    // 2. Grafik perbandingan stok berdasarkan Similarity Group & Lokasi
    const simMap = new Map();
    for (const m of state.materials) {
      if (!simMap.has(m.similarity_group)) {
        simMap.set(m.similarity_group, {
          similarity_group: m.similarity_group,
          GUDANG_UTAMA: 0,
          PRODUKSI_SPK: 0,
          CABANG_MARKETING: 0,
          total_qty: 0,
        });
      }
    }
    for (const sl of state.serial_lots) {
      if (sl.lot_status === 'SOLD') continue;
      const m = matById.get(sl.material_id);
      if (!m) continue;
      const g = simMap.get(m.similarity_group);
      const q = Number(sl.qty_base || 0);
      if (sl.location === 'GUDANG_UTAMA') g.GUDANG_UTAMA += q;
      else if (sl.location === 'PRODUKSI_SPK') g.PRODUKSI_SPK += q;
      else if (sl.location === 'CABANG_MARKETING') g.CABANG_MARKETING += q;
      g.total_qty += q;
    }

    const bySimilarityGroup = Array.from(simMap.values())
      .map((g) => ({
        similarity_group: g.similarity_group,
        GUDANG_UTAMA: round2(g.GUDANG_UTAMA),
        PRODUKSI_SPK: round2(g.PRODUKSI_SPK),
        CABANG_MARKETING: round2(g.CABANG_MARKETING),
        total_qty: round2(g.total_qty),
      }))
      .sort((a, b) => b.total_qty - a.total_qty);

    // 3. Ringkasan per Lokasi
    const byLocation = [
      { location: 'GUDANG_UTAMA', label: 'Gudang Utama', total_qty: round2(warehouseQty), lot_count: warehouseLots },
      { location: 'PRODUKSI_SPK', label: 'Produksi (SPK)', total_qty: round2(inSpkQty), lot_count: inSpkLots },
      { location: 'CABANG_MARKETING', label: 'Cabang Marketing', total_qty: round2(readySellQty), lot_count: readySellLots },
    ];

    // 4. Tabel Stock Overview Realtime
    const catFilter = category && ['FG', 'SC', 'RM'].includes(category.toUpperCase()) ? category.toUpperCase() : '';
    const locFilter =
      location && ['GUDANG_UTAMA', 'PRODUKSI_SPK', 'CABANG_MARKETING'].includes(location.toUpperCase())
        ? location.toUpperCase()
        : '';
    const qLower = search && search.trim() ? search.trim().toLowerCase() : '';

    const catOrder = { RM: 1, SC: 2, FG: 3 };
    const stockOverview = state.materials
      .filter((m) => {
        if (catFilter && m.category !== catFilter) return false;
        if (qLower) {
          const hay = `${m.material_code} ${m.name} ${m.similarity_group}`.toLowerCase();
          if (!hay.includes(qLower)) return false;
        }
        return true;
      })
      .map((m) => {
        const lots = state.serial_lots.filter(
          (sl) => sl.material_id === m.id && (!locFilter || sl.location === locFilter)
        );
        let gudang_qty = 0;
        let produksi_qty = 0;
        let marketing_qty = 0;
        let total_base = 0;
        let total_alt = 0;
        let lot_count = 0;
        for (const sl of lots) {
          if (sl.lot_status === 'SOLD') continue;
          const qb = Number(sl.qty_base || 0);
          const qa = Number(sl.qty_alt || 0);
          if (sl.location === 'GUDANG_UTAMA') gudang_qty += qb;
          else if (sl.location === 'PRODUKSI_SPK') produksi_qty += qb;
          else if (sl.location === 'CABANG_MARKETING') marketing_qty += qb;
          total_base += qb;
          total_alt += qa;
          lot_count += 1;
        }
        const tb = round2(total_base);
        return {
          ...m,
          gudang_qty: round2(gudang_qty),
          produksi_qty: round2(produksi_qty),
          marketing_qty: round2(marketing_qty),
          total_base: tb,
          total_alt: round2(total_alt),
          lot_count,
          below_min_stock: tb < Number(m.min_stock || 0),
        };
      })
      .sort((a, b) => {
        const cDiff = (catOrder[a.category] || 9) - (catOrder[b.category] || 9);
        if (cDiff !== 0) return cDiff;
        return a.material_code.localeCompare(b.material_code);
      });

    const filteredOverview = locFilter ? stockOverview.filter((r) => r.total_base > 0) : stockOverview;

    res.json({
      kpis: {
        total_metal_gram: round2(totalMetalGram),
        active_lots: activeLots,
        in_spk_qty: round2(inSpkQty),
        in_spk_lots: inSpkLots,
        ready_sell_qty: round2(readySellQty),
        ready_sell_pcs: round2(readySellPcs),
        ready_sell_lots: readySellLots,
        total_shrinkage_gram: totalShrinkageGram,
      },
      goldBalanceByKarat,
      bySimilarityGroup,
      byLocation,
      stockOverview: filteredOverview,
    });
  } catch (err) {
    console.error('[Dashboard Error]', err);
    res.status(500).json({ error: 'Gagal memuat data dashboard MMBE.' });
  }
}

module.exports = { getDashboard };
