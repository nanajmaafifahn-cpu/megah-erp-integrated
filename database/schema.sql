PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('FG', 'SC', 'RM')),
    similarity_group TEXT NOT NULL,
    karat_spec TEXT NOT NULL,
    base_uom TEXT NOT NULL,
    alt_uom TEXT NOT NULL,
    conversion_rate REAL NOT NULL DEFAULT 1 CHECK (conversion_rate > 0),
    min_stock REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS serial_lots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    serial_number TEXT NOT NULL UNIQUE,
    material_id INTEGER NOT NULL,
    qty_base REAL NOT NULL CHECK (qty_base >= 0),
    qty_alt REAL NOT NULL CHECK (qty_alt >= 0),
    location TEXT NOT NULL CHECK (location IN ('GUDANG_UTAMA', 'PRODUKSI_SPK', 'CABANG_MARKETING')),
    lot_status TEXT NOT NULL CHECK (lot_status IN ('SURVEYED_WAREHOUSE', 'IN_SPK', 'READY_TO_SELL', 'SOLD')),
    po_number TEXT,
    spk_number TEXT,
    survey_status TEXT NOT NULL DEFAULT 'UNSURVEYED' CHECK (survey_status IN ('UNSURVEYED', 'SURVEYED')),
    last_surveyed_at TEXT,
    survey_notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (material_id) REFERENCES materials(id) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS stock_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    doc_number TEXT NOT NULL UNIQUE,
    movement_type TEXT NOT NULL CHECK (movement_type IN ('GR_PO', 'GI_SPK', 'GR_FG', 'TRANSFER_MKT')),
    serial_number TEXT NOT NULL,
    material_id INTEGER NOT NULL,
    qty_base REAL NOT NULL,
    qty_alt REAL NOT NULL,
    from_location TEXT NOT NULL,
    to_location TEXT NOT NULL,
    reference_doc TEXT,
    shrinkage_gram REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (material_id) REFERENCES materials(id) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS mock_purchase_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    po_number TEXT NOT NULL UNIQUE,
    vendor_name TEXT NOT NULL,
    material_id INTEGER NOT NULL,
    order_qty_base REAL NOT NULL CHECK (order_qty_base > 0),
    status TEXT NOT NULL CHECK (status IN ('OPEN', 'RECEIVED')) DEFAULT 'OPEN',
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (material_id) REFERENCES materials(id) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS mock_spk_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    spk_number TEXT NOT NULL UNIQUE,
    product_target TEXT NOT NULL,
    material_id INTEGER,
    target_qty REAL NOT NULL CHECK (target_qty > 0),
    status TEXT NOT NULL CHECK (status IN ('OPEN', 'IN_PROGRESS', 'COMPLETED')) DEFAULT 'OPEN',
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (material_id) REFERENCES materials(id) ON UPDATE CASCADE ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('ADMIN', 'WAREHOUSE', 'PRODUCTION')),
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_serial_lots_material ON serial_lots(material_id);
CREATE INDEX IF NOT EXISTS idx_serial_lots_location ON serial_lots(location);
CREATE INDEX IF NOT EXISTS idx_serial_lots_status ON serial_lots(lot_status);
CREATE INDEX IF NOT EXISTS idx_serial_lots_spk ON serial_lots(spk_number);
CREATE INDEX IF NOT EXISTS idx_movements_serial ON stock_movements(serial_number);
CREATE INDEX IF NOT EXISTS idx_movements_type ON stock_movements(movement_type);
CREATE INDEX IF NOT EXISTS idx_movements_ref ON stock_movements(reference_doc);
