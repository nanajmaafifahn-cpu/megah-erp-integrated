const store = require('../config/db');

function round2(n) {
  return Number((Number(n) || 0).toFixed(2));
}

function listMaterials(req, res) {
  try {
    const { category = '', similarity_group = '', search = '' } = req.query;
    const state = store.getState();

    const catFilter = category && ['FG', 'SC', 'RM'].includes(category.toUpperCase()) ? category.toUpperCase() : '';
    const simFilter = similarity_group && similarity_group.trim() ? similarity_group.trim() : '';
    const qLower = search && search.trim() ? search.trim().toLowerCase() : '';

    const materials = state.materials
      .filter((m) => {
        if (catFilter && m.category !== catFilter) return false;
        if (simFilter && m.similarity_group !== simFilter) return false;
        if (qLower) {
          const hay = `${m.material_code} ${m.name} ${m.karat_spec} ${m.similarity_group}`.toLowerCase();
          if (!hay.includes(qLower)) return false;
        }
        return true;
      })
      .map((m) => {
        let stock_base = 0;
        let stock_alt = 0;
        let lot_count = 0;
        for (const sl of state.serial_lots) {
          if (sl.material_id === m.id && sl.lot_status !== 'SOLD') {
            stock_base += Number(sl.qty_base || 0);
            stock_alt += Number(sl.qty_alt || 0);
            lot_count += 1;
          }
        }
        return {
          ...m,
          stock_base: round2(stock_base),
          stock_alt: round2(stock_alt),
          lot_count,
        };
      })
      .sort((a, b) => a.category.localeCompare(b.category) || a.material_code.localeCompare(b.material_code));

    const simCounts = new Map();
    for (const m of state.materials) {
      simCounts.set(m.similarity_group, (simCounts.get(m.similarity_group) || 0) + 1);
    }
    const similarityGroups = Array.from(simCounts.entries())
      .map(([sg, item_count]) => ({ similarity_group: sg, item_count }))
      .sort((a, b) => a.similarity_group.localeCompare(b.similarity_group));

    res.json({ materials, similarityGroups });
  } catch (err) {
    console.error('[Material List Error]', err);
    res.status(500).json({ error: 'Gagal memuat daftar material.' });
  }
}

function createMaterial(req, res) {
  try {
    const {
      material_code,
      name,
      category,
      similarity_group,
      karat_spec,
      base_uom,
      alt_uom,
      conversion_rate,
      min_stock = 0,
    } = req.body;

    if (!material_code || !name || !category || !similarity_group || !karat_spec || !base_uom || !alt_uom) {
      return res.status(400).json({ error: 'Seluruh field wajib material harus diisi.' });
    }

    const cat = String(category).toUpperCase();
    if (!['FG', 'SC', 'RM'].includes(cat)) {
      return res.status(400).json({ error: 'Kategori harus FG, SC, atau RM.' });
    }

    const rate = Number(conversion_rate);
    if (!Number.isFinite(rate) || rate <= 0) {
      return res.status(400).json({ error: 'Conversion rate harus berupa angka lebih dari 0.' });
    }

    const cleanCode = material_code.trim().toUpperCase();
    const minStockNum = Number(min_stock) || 0;

    const created = store.transaction((draft) => {
      if (draft.materials.some((m) => m.material_code === cleanCode)) {
        const e = new Error('Kode material sudah digunakan.');
        e.statusCode = 409;
        throw e;
      }
      const item = {
        id: store.nextId(draft, 'materials'),
        material_code: cleanCode,
        name: name.trim(),
        category: cat,
        similarity_group: similarity_group.trim(),
        karat_spec: karat_spec.trim(),
        base_uom: base_uom.trim(),
        alt_uom: alt_uom.trim(),
        conversion_rate: rate,
        min_stock: minStockNum,
        created_at: store.nowSql(),
      };
      draft.materials.push(item);
      return item;
    });

    res.status(201).json({ message: 'Material berhasil ditambahkan.', material: created });
  } catch (err) {
    if (err.statusCode === 409) {
      return res.status(409).json({ error: err.message });
    }
    console.error('[Create Material Error]', err);
    res.status(500).json({ error: 'Gagal menambahkan material baru.' });
  }
}

function updateMaterial(req, res) {
  try {
    const id = Number(req.params.id);
    const state = store.getState();
    const existing = state.materials.find((m) => m.id === id);
    if (!existing) {
      return res.status(404).json({ error: 'Material tidak ditemukan.' });
    }

    const {
      material_code = existing.material_code,
      name = existing.name,
      category = existing.category,
      similarity_group = existing.similarity_group,
      karat_spec = existing.karat_spec,
      base_uom = existing.base_uom,
      alt_uom = existing.alt_uom,
      conversion_rate = existing.conversion_rate,
      min_stock = existing.min_stock,
    } = req.body;

    const cat = String(category).toUpperCase();
    if (!['FG', 'SC', 'RM'].includes(cat)) {
      return res.status(400).json({ error: 'Kategori harus FG, SC, atau RM.' });
    }

    const rate = Number(conversion_rate);
    if (!Number.isFinite(rate) || rate <= 0) {
      return res.status(400).json({ error: 'Conversion rate harus lebih dari 0.' });
    }

    const cleanCode = material_code.trim().toUpperCase();

    const updated = store.transaction((draft) => {
      if (draft.materials.some((m) => m.material_code === cleanCode && m.id !== id)) {
        const e = new Error('Kode material sudah digunakan material lain.');
        e.statusCode = 409;
        throw e;
      }
      const target = draft.materials.find((m) => m.id === id);
      target.material_code = cleanCode;
      target.name = name.trim();
      target.category = cat;
      target.similarity_group = similarity_group.trim();
      target.karat_spec = karat_spec.trim();
      target.base_uom = base_uom.trim();
      target.alt_uom = alt_uom.trim();
      target.conversion_rate = rate;
      target.min_stock = Number(min_stock) || 0;
      return { ...target };
    });

    res.json({ message: 'Material berhasil diperbarui.', material: updated });
  } catch (err) {
    if (err.statusCode === 409) {
      return res.status(409).json({ error: err.message });
    }
    console.error('[Update Material Error]', err);
    res.status(500).json({ error: 'Gagal memperbarui material.' });
  }
}

module.exports = {
  listMaterials,
  createMaterial,
  updateMaterial,
};
