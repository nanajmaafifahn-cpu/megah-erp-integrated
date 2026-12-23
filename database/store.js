const fs = require('fs');
const path = require('path');

const IS_VERCEL = Boolean(process.env.VERCEL);
const STORE_PATH = IS_VERCEL
  ? '/tmp/erp_megah_abadi.json'
  : path.resolve(__dirname, 'erp_data.json');

function nowSql(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

function dateOffsetYmd(daysDelta) {
  const d = new Date();
  d.setDate(d.getDate() + daysDelta);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// ---------------------------------------------------------------------------
// Integration with the SOM module (Sales Order Management)
// ---------------------------------------------------------------------------
// SOM sign-ins added to the shared user list (the SOM pages open inside this shell)
const SOM_USERS = [
  { username: 'supervisor', password: '123', full_name: 'Supervisor ERP', role: 'SALES_SUPERVISOR' },
  { username: 'finance', password: '123', full_name: 'Staff Finance', role: 'FINANCE' },
  // Procurement module workspace (its internal users such as lano, bagas and arindo sign in inside the module)
  { username: 'procurement', password: '123', full_name: 'Staff Procurement', role: 'PROCUREMENT' },
];

// The SOM product range as MM finished-goods materials, with opening stock lots (warehouse + marketing)
// produced by completed SPKs. SOM sells these lots per pcs; each pcs keeps the lot's average weight.
const SOM_PRODUCTS = [
  { code: 'FG-CC18-01', name: 'Solitaire Ring', group: 'Cincin', karat: '18K', fee: 450000, g: 3.2, min: 7 },
  { code: 'FG-CC22-02', name: 'Classic Plain Ring', group: 'Cincin', karat: '22K', fee: 250000, g: 4.1, min: 4 },
  { code: 'FG-KL17-01', name: 'Italian Chain Necklace', group: 'Kalung', karat: '17K', fee: 600000, g: 8.5, min: 4 },
  { code: 'FG-KL24-02', name: 'Heart Pendant Necklace', group: 'Kalung', karat: '24K', fee: 750000, g: 6.0, min: 7 },
  { code: 'FG-GL18-01', name: 'Engraved Bangle', group: 'Gelang', karat: '18K', fee: 900000, g: 12.4, min: 4 },
  { code: 'FG-GL17-02', name: 'Nori Chain Bracelet', group: 'Gelang', karat: '17K', fee: 500000, g: 7.3, min: 4 },
  { code: 'FG-AT18-01', name: 'Gemstone Stud Earrings', group: 'Anting', karat: '18K', fee: 380000, g: 2.1, min: 4 },
  { code: 'FG-LT22-01', name: 'Initial Pendant', group: 'Liontin', karat: '22K', fee: 300000, g: 2.6, min: 4 },
  { code: 'FG-CP92-01', name: 'Silver Gemstone Ring', group: 'Cincin', karat: 'Perak 925', fee: 85000, g: 5.0, min: 5 },
  { code: 'FG-GP92-02', name: 'Silver Chain Bracelet', group: 'Gelang', karat: 'Perak 925', fee: 95000, g: 11.0, min: 5 },
];

function addSomFinishedGoods({ materials, mock_spk_orders, serial_lots, stock_movements }) {
  const r2 = (n) => Number(n.toFixed(2));
  let docSeq = stock_movements.length;
  const move = (type, lot, from, to, at) => {
    docSeq += 1;
    stock_movements.push({
      id: stock_movements.length + 1,
      doc_number: `DOC-${at.slice(0, 10).replace(/-/g, '')}-${String(docSeq).padStart(4, '0')}`,
      movement_type: type, serial_number: lot.serial_number, material_id: lot.material_id,
      qty_base: lot.qty_base, qty_alt: lot.qty_alt, from_location: from, to_location: to,
      reference_doc: lot.spk_number, shrinkage_gram: 0, created_at: at,
    });
  };
  SOM_PRODUCTS.forEach((p, i) => {
    const day = String(5 + i).padStart(2, '0');
    const mat = {
      id: materials.length + 1, material_code: p.code, name: p.name, category: 'FG', similarity_group: p.group,
      karat_spec: p.karat, base_uom: 'Gram', alt_uom: 'Pcs', conversion_rate: p.g, min_stock: r2(p.min * p.g),
      making_fee: p.fee, created_at: `2026-12-${day} 08:00:00`,
    };
    materials.push(mat);
    const spk = {
      id: mock_spk_orders.length + 1, spk_number: `SPK-2026-${110 + i}`, product_target: `${p.name} (Batch Desember SOM)`,
      material_id: mat.id, target_qty: r2(14 * p.g), status: 'COMPLETED', created_at: `2026-12-${day} 07:30:00`,
    };
    mock_spk_orders.push(spk);
    [['GUDANG_UTAMA', 'SURVEYED_WAREHOUSE', 8, 0.99], ['CABANG_MARKETING', 'READY_TO_SELL', 6, 1.01]].forEach(([location, lot_status, pcs, f], k) => {
      const at = `2026-12-${day} ${k ? '15' : '13'}:00:00`;
      const lot = {
        id: serial_lots.length + 1, serial_number: `MA-FG-202612${day}-${String(6 + i * 2 + k).padStart(4, '0')}`,
        material_id: mat.id, qty_base: r2(pcs * p.g * f), qty_alt: pcs, location, lot_status, po_number: null,
        spk_number: spk.spk_number, survey_status: 'SURVEYED', last_surveyed_at: at,
        survey_notes: k ? 'Lolos QC akhir & serah terima cabang' : 'QC FG lolos, simpan brankas FG', created_at: at,
      };
      serial_lots.push(lot);
      move('GR_FG', lot, 'PRODUKSI_SPK', 'GUDANG_UTAMA', `2026-12-${day} 12:00:00`);
      if (k) move('TRANSFER_MKT', lot, 'GUDANG_UTAMA', 'CABANG_MARKETING', at);
    });
  });
}

function buildSeedState() {
  const createdDefault = '2026-11-20 08:00:00';

  const users = [
    { id: 1, username: 'admin', password: '123', full_name: 'Manager ERP', role: 'ADMIN', created_at: createdDefault },
    { id: 2, username: 'gudang', password: '123', full_name: 'Staff Gudang', role: 'WAREHOUSE', created_at: createdDefault },
    { id: 3, username: 'produksi', password: '123', full_name: 'Staff PPIC', role: 'PRODUCTION', created_at: createdDefault },
    { id: 4, username: 'sales', password: '123', full_name: 'Staff Sales', role: 'SALES', created_at: createdDefault },
    ...SOM_USERS.map((u, i) => ({ id: 5 + i, ...u, created_at: createdDefault })),
  ];

  const materials = [
    {
      id: 1,
      material_code: 'RM-AU24-001',
      name: 'Emas Batangan 24K (Fine Gold 999.9)',
      category: 'RM',
      similarity_group: 'Logam Mulia',
      karat_spec: '24K',
      base_uom: 'Gram',
      alt_uom: 'Batang',
      conversion_rate: 10,
      min_stock: 250,
      making_fee: 0,
      created_at: createdDefault,
    },
    {
      id: 2,
      material_code: 'RM-AU18-006',
      name: 'Emas Batangan 18K (Alloy 750)',
      category: 'RM',
      similarity_group: 'Logam Mulia',
      karat_spec: '18K',
      base_uom: 'Gram',
      alt_uom: 'Pcs',
      conversion_rate: 10,
      min_stock: 150,
      making_fee: 0,
      created_at: createdDefault,
    },
    {
      id: 3,
      material_code: 'RM-AG925-002',
      name: 'Perak Murni 925 (Sterling Silver)',
      category: 'RM',
      similarity_group: 'Logam Mulia',
      karat_spec: 'Perak 925',
      base_uom: 'Gram',
      alt_uom: 'Batang',
      conversion_rate: 50,
      min_stock: 400,
      making_fee: 0,
      created_at: createdDefault,
    },
    {
      id: 4,
      material_code: 'RM-ZIR-003',
      name: 'Batu Zircon 2mm Grade AAA',
      category: 'RM',
      similarity_group: 'Batu Permata',
      karat_spec: 'Non-Logam',
      base_uom: 'Carat',
      alt_uom: 'Pcs',
      conversion_rate: 0.5,
      min_stock: 80,
      making_fee: 0,
      created_at: createdDefault,
    },
    {
      id: 5,
      material_code: 'RM-RHO-004',
      name: 'Cairan Krum Rhodium White Finish',
      category: 'RM',
      similarity_group: 'Bahan Krum',
      karat_spec: 'Non-Logam',
      base_uom: 'ml',
      alt_uom: 'Gram',
      conversion_rate: 1.2,
      min_stock: 200,
      making_fee: 0,
      created_at: createdDefault,
    },
    {
      id: 6,
      material_code: 'RM-DMN-005',
      name: 'Berlian Melee 0.05ct VVS1',
      category: 'RM',
      similarity_group: 'Batu Permata',
      karat_spec: 'Non-Logam',
      base_uom: 'Carat',
      alt_uom: 'Pcs',
      conversion_rate: 0.05,
      min_stock: 5,
      making_fee: 0,
      created_at: createdDefault,
    },
    {
      id: 7,
      material_code: 'SC-RNG18-001',
      name: 'Rangka Cincin Polos 18K (Casting)',
      category: 'SC',
      similarity_group: 'Cincin',
      karat_spec: '18K',
      base_uom: 'Gram',
      alt_uom: 'Pcs',
      conversion_rate: 3.2,
      min_stock: 40,
      making_fee: 250000,
      created_at: createdDefault,
    },
    {
      id: 8,
      material_code: 'SC-CLSP-002',
      name: 'Pengait Kalung Lobster 18K',
      category: 'SC',
      similarity_group: 'Kalung',
      karat_spec: '18K',
      base_uom: 'Gram',
      alt_uom: 'Pcs',
      conversion_rate: 0.85,
      min_stock: 20,
      making_fee: 150000,
      created_at: createdDefault,
    },
    {
      id: 9,
      material_code: 'FG-SOL18-001',
      name: 'Cincin Solitaire Emas 18K',
      category: 'FG',
      similarity_group: 'Cincin',
      karat_spec: '18K',
      base_uom: 'Gram',
      alt_uom: 'Pcs',
      conversion_rate: 4.5,
      min_stock: 25,
      making_fee: 450000,
      created_at: createdDefault,
    },
    {
      id: 10,
      material_code: 'FG-KLG925-002',
      name: 'Kalung Rantai Perak 925',
      category: 'FG',
      similarity_group: 'Kalung',
      karat_spec: 'Perak 925',
      base_uom: 'Gram',
      alt_uom: 'Pcs',
      conversion_rate: 12.0,
      min_stock: 50,
      making_fee: 95000,
      created_at: createdDefault,
    },
    {
      id: 11,
      material_code: 'FG-GLG18-003',
      name: 'Gelang Bangle Emas 18K',
      category: 'FG',
      similarity_group: 'Gelang',
      karat_spec: '18K',
      base_uom: 'Gram',
      alt_uom: 'Pcs',
      conversion_rate: 9.5,
      min_stock: 30,
      making_fee: 900000,
      created_at: createdDefault,
    },
  ];

  const mock_purchase_orders = [
    { id: 1, po_number: 'PO-2026-001', vendor_name: 'PT Antam Logam Mulia Tbk', material_id: 1, order_qty_base: 200, status: 'OPEN', created_at: '2026-12-01 09:00:00' },
    { id: 2, po_number: 'PO-2026-002', vendor_name: 'CV Silver Nusantara', material_id: 3, order_qty_base: 300, status: 'OPEN', created_at: '2026-12-02 10:15:00' },
    { id: 3, po_number: 'PO-2026-003', vendor_name: 'PT Gemstones Prima Abadi', material_id: 4, order_qty_base: 100, status: 'OPEN', created_at: '2026-12-03 11:30:00' },
    { id: 4, po_number: 'PO-2026-004', vendor_name: 'PT Kimia Plating Indonesia', material_id: 5, order_qty_base: 240, status: 'OPEN', created_at: '2026-12-04 08:45:00' },
    { id: 5, po_number: 'PO-2026-005', vendor_name: 'PT Antam Logam Mulia Tbk', material_id: 1, order_qty_base: 300, status: 'RECEIVED', created_at: '2026-11-20 09:00:00' },
    { id: 6, po_number: 'PO-2026-006', vendor_name: 'CV Silver Nusantara', material_id: 3, order_qty_base: 450, status: 'RECEIVED', created_at: '2026-11-22 10:00:00' },
    { id: 7, po_number: 'PO-2026-007', vendor_name: 'PT Gemstones Prima Abadi', material_id: 6, order_qty_base: 8, status: 'RECEIVED', created_at: '2026-11-24 13:20:00' },
  ];

  const mock_spk_orders = [
    { id: 1, spk_number: 'SPK-2026-101', product_target: 'Cincin Solitaire Emas 18K (Batch Desember A)', material_id: 9, target_qty: 45, status: 'IN_PROGRESS', created_at: '2026-12-01 08:30:00' },
    { id: 2, spk_number: 'SPK-2026-102', product_target: 'Kalung Rantai Perak 925 (Batch Desember A)', material_id: 10, target_qty: 120, status: 'IN_PROGRESS', created_at: '2026-12-02 09:00:00' },
    { id: 3, spk_number: 'SPK-2026-103', product_target: 'Gelang Bangle Emas 18K (Order Cabang Jakarta)', material_id: 11, target_qty: 57, status: 'OPEN', created_at: '2026-12-03 10:00:00' },
    { id: 4, spk_number: 'SPK-2026-104', product_target: 'Cincin Solitaire Emas 18K (Order Cabang Surabaya)', material_id: 9, target_qty: 36, status: 'OPEN', created_at: '2026-12-04 08:15:00' },
    { id: 5, spk_number: 'SPK-2026-098', product_target: 'Cincin Solitaire Emas 18K (Batch November B)', material_id: 9, target_qty: 54, status: 'COMPLETED', created_at: '2026-11-25 08:00:00' },
    { id: 6, spk_number: 'SPK-2026-099', product_target: 'Kalung Rantai Perak 925 (Batch November B)', material_id: 10, target_qty: 144, status: 'COMPLETED', created_at: '2026-11-26 09:30:00' },
  ];

  const serial_lots = [
    {
      id: 1, serial_number: 'MA-RM-20261121-0001', material_id: 1, qty_base: 200, qty_alt: 20,
      location: 'GUDANG_UTAMA', lot_status: 'SURVEYED_WAREHOUSE', po_number: 'PO-2026-005', spk_number: null,
      survey_status: 'SURVEYED', last_surveyed_at: '2026-12-03 09:00:00', survey_notes: 'Timbang ulang brankas utama A1 sesuai', created_at: '2026-11-21 10:15:00',
    },
    {
      id: 2, serial_number: 'MA-RM-20261126-0008', material_id: 2, qty_base: 120, qty_alt: 12,
      location: 'GUDANG_UTAMA', lot_status: 'SURVEYED_WAREHOUSE', po_number: 'PO-2026-005', spk_number: null,
      survey_status: 'SURVEYED', last_surveyed_at: '2026-12-03 09:30:00', survey_notes: 'Cek kadar 18K & berat brankas A2 OK', created_at: '2026-11-26 10:00:00',
    },
    {
      id: 3, serial_number: 'MA-RM-20261128-0009', material_id: 2, qty_base: 60, qty_alt: 6,
      location: 'GUDANG_UTAMA', lot_status: 'SURVEYED_WAREHOUSE', po_number: 'PO-2026-005', spk_number: null,
      survey_status: 'UNSURVEYED', last_surveyed_at: null, survey_notes: null, created_at: '2026-11-28 14:00:00',
    },
    {
      id: 4, serial_number: 'MA-RM-20261123-0002', material_id: 3, qty_base: 300, qty_alt: 6,
      location: 'GUDANG_UTAMA', lot_status: 'SURVEYED_WAREHOUSE', po_number: 'PO-2026-006', spk_number: null,
      survey_status: 'SURVEYED', last_surveyed_at: '2026-12-03 10:15:00', survey_notes: 'Fisik 6 batang perak utuh', created_at: '2026-11-23 11:00:00',
    },
    {
      id: 5, serial_number: 'MA-RM-20261124-0003', material_id: 4, qty_base: 120, qty_alt: 240,
      location: 'GUDANG_UTAMA', lot_status: 'SURVEYED_WAREHOUSE', po_number: 'PO-2026-007', spk_number: null,
      survey_status: 'UNSURVEYED', last_surveyed_at: null, survey_notes: null, created_at: '2026-11-24 14:10:00',
    },
    {
      id: 6, serial_number: 'MA-RM-20261125-0004', material_id: 5, qty_base: 240, qty_alt: 200,
      location: 'GUDANG_UTAMA', lot_status: 'SURVEYED_WAREHOUSE', po_number: 'PO-2026-006', spk_number: null,
      survey_status: 'UNSURVEYED', last_surveyed_at: null, survey_notes: null, created_at: '2026-11-25 09:45:00',
    },
    {
      id: 7, serial_number: 'MA-RM-20261125-0005', material_id: 6, qty_base: 5, qty_alt: 100,
      location: 'GUDANG_UTAMA', lot_status: 'SURVEYED_WAREHOUSE', po_number: 'PO-2026-007', spk_number: null,
      survey_status: 'UNSURVEYED', last_surveyed_at: null, survey_notes: null, created_at: '2026-11-25 14:20:00',
    },
    {
      id: 8, serial_number: 'MA-SC-20261127-0001', material_id: 7, qty_base: 64, qty_alt: 20,
      location: 'GUDANG_UTAMA', lot_status: 'SURVEYED_WAREHOUSE', po_number: null, spk_number: 'SPK-2026-098',
      survey_status: 'SURVEYED', last_surveyed_at: '2026-12-03 11:00:00', survey_notes: 'QC rangka casting lolos', created_at: '2026-11-27 10:30:00',
    },
    {
      id: 9, serial_number: 'MA-SC-20261128-0002', material_id: 8, qty_base: 34, qty_alt: 40,
      location: 'GUDANG_UTAMA', lot_status: 'SURVEYED_WAREHOUSE', po_number: null, spk_number: 'SPK-2026-099',
      survey_status: 'UNSURVEYED', last_surveyed_at: null, survey_notes: null, created_at: '2026-11-28 11:20:00',
    },
    {
      id: 10, serial_number: 'MA-FG-20261202-0001', material_id: 11, qty_base: 47.5, qty_alt: 5,
      location: 'GUDANG_UTAMA', lot_status: 'SURVEYED_WAREHOUSE', po_number: null, spk_number: 'SPK-2026-098',
      survey_status: 'SURVEYED', last_surveyed_at: '2026-12-03 14:00:00', survey_notes: 'Siap kirim ke cabang Jakarta', created_at: '2026-12-02 15:40:00',
    },
    {
      id: 11, serial_number: 'MA-RM-20261121-0006', material_id: 1, qty_base: 100, qty_alt: 10,
      location: 'PRODUKSI_SPK', lot_status: 'IN_SPK', po_number: 'PO-2026-005', spk_number: 'SPK-2026-101',
      survey_status: 'SURVEYED', last_surveyed_at: '2026-12-02 09:00:00', survey_notes: 'Timbang keluar SPK-2026-101', created_at: '2026-11-21 10:25:00',
    },
    {
      id: 12, serial_number: 'MA-RM-20261129-0010', material_id: 2, qty_base: 80, qty_alt: 8,
      location: 'PRODUKSI_SPK', lot_status: 'IN_SPK', po_number: 'PO-2026-005', spk_number: 'SPK-2026-101',
      survey_status: 'SURVEYED', last_surveyed_at: '2026-11-29 08:15:00', survey_notes: 'Verifikasi sebelum keluar ke SPK', created_at: '2026-11-29 08:20:00',
    },
    {
      id: 13, serial_number: 'MA-SC-20261129-0003', material_id: 7, qty_base: 32, qty_alt: 10,
      location: 'PRODUKSI_SPK', lot_status: 'IN_SPK', po_number: null, spk_number: 'SPK-2026-101',
      survey_status: 'SURVEYED', last_surveyed_at: '2026-12-02 09:10:00', survey_notes: 'Komponen rangka SPK-101', created_at: '2026-11-29 09:00:00',
    },
    {
      id: 14, serial_number: 'MA-RM-20261123-0007', material_id: 3, qty_base: 150, qty_alt: 3,
      location: 'PRODUKSI_SPK', lot_status: 'IN_SPK', po_number: 'PO-2026-006', spk_number: 'SPK-2026-102',
      survey_status: 'SURVEYED', last_surveyed_at: '2026-12-03 10:10:00', survey_notes: 'Timbang keluar SPK-2026-102', created_at: '2026-11-23 11:30:00',
    },
    {
      id: 15, serial_number: 'MA-FG-20261129-0002', material_id: 9, qty_base: 54, qty_alt: 12,
      location: 'CABANG_MARKETING', lot_status: 'READY_TO_SELL', po_number: null, spk_number: 'SPK-2026-098',
      survey_status: 'SURVEYED', last_surveyed_at: '2026-11-29 17:00:00', survey_notes: 'Lolos QC akhir & serah terima cabang', created_at: '2026-11-29 16:00:00',
    },
    {
      id: 16, serial_number: 'MA-FG-20261130-0003', material_id: 10, qty_base: 144, qty_alt: 12,
      location: 'CABANG_MARKETING', lot_status: 'READY_TO_SELL', po_number: null, spk_number: 'SPK-2026-099',
      survey_status: 'SURVEYED', last_surveyed_at: '2026-11-30 16:00:00', survey_notes: 'Lolos QC akhir & serah terima cabang', created_at: '2026-11-30 14:30:00',
    },
    {
      id: 17, serial_number: 'MA-FG-20261201-0004', material_id: 9, qty_base: 27, qty_alt: 6,
      location: 'CABANG_MARKETING', lot_status: 'READY_TO_SELL', po_number: null, spk_number: 'SPK-2026-098',
      survey_status: 'SURVEYED', last_surveyed_at: '2026-12-01 15:00:00', survey_notes: 'Lolos QC akhir & serah terima cabang', created_at: '2026-12-01 13:15:00',
    },
    {
      id: 18, serial_number: 'MA-FG-20261203-0005', material_id: 11, qty_base: 28.5, qty_alt: 3,
      location: 'CABANG_MARKETING', lot_status: 'READY_TO_SELL', po_number: null, spk_number: 'SPK-2026-098',
      survey_status: 'SURVEYED', last_surveyed_at: '2026-12-03 16:20:00', survey_notes: 'Display cabang siap jual', created_at: '2026-12-03 15:00:00',
    },
  ];

  const stock_movements = [
    { id: 1, doc_number: 'DOC-20261121-0001', movement_type: 'GR_PO', serial_number: 'MA-RM-20261121-0001', material_id: 1, qty_base: 200, qty_alt: 20, from_location: 'VENDOR', to_location: 'GUDANG_UTAMA', reference_doc: 'PO-2026-005', shrinkage_gram: 0, created_at: '2026-11-21 10:15:00' },
    { id: 2, doc_number: 'DOC-20261121-0002', movement_type: 'GR_PO', serial_number: 'MA-RM-20261121-0006', material_id: 1, qty_base: 100, qty_alt: 10, from_location: 'VENDOR', to_location: 'GUDANG_UTAMA', reference_doc: 'PO-2026-005', shrinkage_gram: 0, created_at: '2026-11-21 10:25:00' },
    { id: 3, doc_number: 'DOC-20261123-0003', movement_type: 'GR_PO', serial_number: 'MA-RM-20261123-0002', material_id: 3, qty_base: 300, qty_alt: 6, from_location: 'VENDOR', to_location: 'GUDANG_UTAMA', reference_doc: 'PO-2026-006', shrinkage_gram: 0, created_at: '2026-11-23 11:00:00' },
    { id: 4, doc_number: 'DOC-20261123-0004', movement_type: 'GR_PO', serial_number: 'MA-RM-20261123-0007', material_id: 3, qty_base: 150, qty_alt: 3, from_location: 'VENDOR', to_location: 'GUDANG_UTAMA', reference_doc: 'PO-2026-006', shrinkage_gram: 0, created_at: '2026-11-23 11:30:00' },
    { id: 5, doc_number: 'DOC-20261124-0005', movement_type: 'GR_PO', serial_number: 'MA-RM-20261124-0003', material_id: 4, qty_base: 120, qty_alt: 240, from_location: 'VENDOR', to_location: 'GUDANG_UTAMA', reference_doc: 'PO-2026-007', shrinkage_gram: 0, created_at: '2026-11-24 14:10:00' },
    { id: 6, doc_number: 'DOC-20261125-0006', movement_type: 'GR_PO', serial_number: 'MA-RM-20261125-0004', material_id: 5, qty_base: 240, qty_alt: 200, from_location: 'VENDOR', to_location: 'GUDANG_UTAMA', reference_doc: 'PO-2026-006', shrinkage_gram: 0, created_at: '2026-11-25 09:45:00' },
    { id: 7, doc_number: 'DOC-20261125-0007', movement_type: 'GR_PO', serial_number: 'MA-RM-20261125-0005', material_id: 6, qty_base: 5, qty_alt: 100, from_location: 'VENDOR', to_location: 'GUDANG_UTAMA', reference_doc: 'PO-2026-007', shrinkage_gram: 0, created_at: '2026-11-25 14:20:00' },
    { id: 8, doc_number: 'DOC-20261126-0008', movement_type: 'GI_SPK', serial_number: 'MA-SC-20261127-0001', material_id: 7, qty_base: 64, qty_alt: 20, from_location: 'GUDANG_UTAMA', to_location: 'PRODUKSI_SPK', reference_doc: 'SPK-2026-098', shrinkage_gram: 0, created_at: '2026-11-26 08:40:00' },
    { id: 9, doc_number: 'DOC-20261126-0020', movement_type: 'GR_PO', serial_number: 'MA-RM-20261126-0008', material_id: 2, qty_base: 120, qty_alt: 12, from_location: 'VENDOR', to_location: 'GUDANG_UTAMA', reference_doc: 'PO-2026-005', shrinkage_gram: 0, created_at: '2026-11-26 10:00:00' },
    { id: 10, doc_number: 'DOC-20261127-0022', movement_type: 'GI_SPK', serial_number: 'MA-RM-20261124-0003', material_id: 4, qty_base: 135, qty_alt: 270, from_location: 'GUDANG_UTAMA', to_location: 'PRODUKSI_SPK', reference_doc: 'SPK-2026-098', shrinkage_gram: 0, created_at: '2026-11-27 11:00:00' },
    { id: 11, doc_number: 'DOC-20261128-0009', movement_type: 'GR_FG', serial_number: 'MA-FG-20261129-0002', material_id: 9, qty_base: 54, qty_alt: 12, from_location: 'PRODUKSI_SPK', to_location: 'GUDANG_UTAMA', reference_doc: 'SPK-2026-098', shrinkage_gram: 0.35, created_at: '2026-11-29 16:00:00' },
    { id: 12, doc_number: 'DOC-20261130-0010', movement_type: 'TRANSFER_MKT', serial_number: 'MA-FG-20261129-0002', material_id: 9, qty_base: 54, qty_alt: 12, from_location: 'GUDANG_UTAMA', to_location: 'CABANG_MARKETING', reference_doc: 'SPK-2026-098', shrinkage_gram: 0, created_at: '2026-11-30 09:20:00' },
    { id: 13, doc_number: 'DOC-20261128-0011', movement_type: 'GI_SPK', serial_number: 'MA-SC-20261128-0002', material_id: 8, qty_base: 34, qty_alt: 40, from_location: 'GUDANG_UTAMA', to_location: 'PRODUKSI_SPK', reference_doc: 'SPK-2026-099', shrinkage_gram: 0, created_at: '2026-11-28 11:20:00' },
    { id: 14, doc_number: 'DOC-20261129-0021', movement_type: 'GI_SPK', serial_number: 'MA-RM-20261129-0010', material_id: 2, qty_base: 80, qty_alt: 8, from_location: 'GUDANG_UTAMA', to_location: 'PRODUKSI_SPK', reference_doc: 'SPK-2026-101', shrinkage_gram: 0, created_at: '2026-11-29 08:20:00' },
    { id: 15, doc_number: 'DOC-20261129-0023', movement_type: 'GI_SPK', serial_number: 'MA-RM-20261125-0004', material_id: 5, qty_base: 240, qty_alt: 200, from_location: 'GUDANG_UTAMA', to_location: 'PRODUKSI_SPK', reference_doc: 'SPK-2026-099', shrinkage_gram: 0, created_at: '2026-11-29 13:15:00' },
    { id: 16, doc_number: 'DOC-20261130-0012', movement_type: 'GR_FG', serial_number: 'MA-FG-20261130-0003', material_id: 10, qty_base: 144, qty_alt: 12, from_location: 'PRODUKSI_SPK', to_location: 'GUDANG_UTAMA', reference_doc: 'SPK-2026-099', shrinkage_gram: 0.4, created_at: '2026-11-30 14:30:00' },
    { id: 17, doc_number: 'DOC-20261201-0013', movement_type: 'TRANSFER_MKT', serial_number: 'MA-FG-20261130-0003', material_id: 10, qty_base: 144, qty_alt: 12, from_location: 'GUDANG_UTAMA', to_location: 'CABANG_MARKETING', reference_doc: 'SPK-2026-099', shrinkage_gram: 0, created_at: '2026-12-01 10:05:00' },
    { id: 18, doc_number: 'DOC-20261201-0014', movement_type: 'GR_FG', serial_number: 'MA-FG-20261201-0004', material_id: 9, qty_base: 27, qty_alt: 6, from_location: 'PRODUKSI_SPK', to_location: 'GUDANG_UTAMA', reference_doc: 'SPK-2026-098', shrinkage_gram: 0.2, created_at: '2026-12-01 13:15:00' },
    { id: 19, doc_number: 'DOC-20261202-0015', movement_type: 'TRANSFER_MKT', serial_number: 'MA-FG-20261201-0004', material_id: 9, qty_base: 27, qty_alt: 6, from_location: 'GUDANG_UTAMA', to_location: 'CABANG_MARKETING', reference_doc: 'SPK-2026-098', shrinkage_gram: 0, created_at: '2026-12-02 10:30:00' },
    { id: 20, doc_number: 'DOC-20261202-0016', movement_type: 'GR_FG', serial_number: 'MA-FG-20261202-0001', material_id: 11, qty_base: 47.5, qty_alt: 5, from_location: 'PRODUKSI_SPK', to_location: 'GUDANG_UTAMA', reference_doc: 'SPK-2026-098', shrinkage_gram: 0.25, created_at: '2026-12-02 15:40:00' },
    { id: 21, doc_number: 'DOC-20261202-0017', movement_type: 'GI_SPK', serial_number: 'MA-RM-20261121-0006', material_id: 1, qty_base: 100, qty_alt: 10, from_location: 'GUDANG_UTAMA', to_location: 'PRODUKSI_SPK', reference_doc: 'SPK-2026-101', shrinkage_gram: 0, created_at: '2026-12-02 09:05:00' },
    { id: 22, doc_number: 'DOC-20261202-0018', movement_type: 'GI_SPK', serial_number: 'MA-SC-20261129-0003', material_id: 7, qty_base: 32, qty_alt: 10, from_location: 'GUDANG_UTAMA', to_location: 'PRODUKSI_SPK', reference_doc: 'SPK-2026-101', shrinkage_gram: 0, created_at: '2026-12-02 09:15:00' },
    { id: 23, doc_number: 'DOC-20261203-0019', movement_type: 'GI_SPK', serial_number: 'MA-RM-20261123-0007', material_id: 3, qty_base: 150, qty_alt: 3, from_location: 'GUDANG_UTAMA', to_location: 'PRODUKSI_SPK', reference_doc: 'SPK-2026-102', shrinkage_gram: 0, created_at: '2026-12-03 10:15:00' },
    { id: 24, doc_number: 'DOC-20261203-0024', movement_type: 'TRANSFER_MKT', serial_number: 'MA-FG-20261203-0005', material_id: 11, qty_base: 28.5, qty_alt: 3, from_location: 'GUDANG_UTAMA', to_location: 'CABANG_MARKETING', reference_doc: 'SPK-2026-098', shrinkage_gram: 0, created_at: '2026-12-03 15:00:00' },
  ];

  addSomFinishedGoods({ materials, mock_spk_orders, serial_lots, stock_movements });

  return {
    counters: {
      users: users.length,
      materials: materials.length,
      mock_purchase_orders: mock_purchase_orders.length,
      mock_spk_orders: mock_spk_orders.length,
      serial_lots: serial_lots.length,
      stock_movements: stock_movements.length,
    },
    users,
    materials,
    mock_purchase_orders,
    mock_spk_orders,
    serial_lots,
    stock_movements,
    som: null,
    som_rev: 0,
  };
}

let cachedState = null;

// ---------------------------------------------------------------------------
// Storage: PostgreSQL when DATABASE_URL is set (e.g. Neon via Vercel), otherwise the JSON file as before.
// The whole ERP state stays one JSON document (row id 1), so every controller keeps working unchanged:
// each API request loads the latest state (sync) and writes it back once before responding (flush).
// ---------------------------------------------------------------------------
const DB_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
const USE_DB = Boolean(DB_URL);
let pool = null;
let tableReady = false;
let dbRev = null; // revision of the row the cached state was loaded from (null = no row yet)
let dirty = false;

function db() {
  if (!pool) {
    const { Pool } = require('pg');
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(DB_URL);
    pool = new Pool({ connectionString: DB_URL, ssl: local ? false : { rejectUnauthorized: false }, max: 3 });
  }
  return pool;
}

function persist(state) {
  if (USE_DB) {
    dirty = true;
    return;
  }
  try {
    const dir = path.dirname(STORE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(state, null, 2), 'utf8');
  } catch (err) {
    console.warn(`[STORE] Gagal menulis state ke ${STORE_PATH}, tetap menggunakan memori:`, err.message);
  }
}

function ensureMigration(state) {
  let changed = false;

  // Ensure the SOM sign-ins exist
  for (const u of SOM_USERS) {
    if (!state.users.some((x) => x.username === u.username)) {
      const nextUserId = state.users.reduce((m, x) => Math.max(m, Number(x.id || 0)), 0) + 1;
      state.users.push({ id: nextUserId, ...u, created_at: nowSql() });
      changed = true;
    }
  }

  // The supervisor oversees every module (was a sales-only supervisor)
  const sup = state.users.find((x) => x.username === 'supervisor' && x.full_name === 'Sales Supervisor');
  if (sup) {
    sup.full_name = 'Supervisor ERP';
    changed = true;
  }

  // Ensure making_fee exists on FG materials
  const feeMap = { 'FG-SOL18-001': 450000, 'FG-KLG925-002': 95000, 'FG-GLG18-003': 900000 };
  for (const m of state.materials) {
    if (m.making_fee == null) {
      m.making_fee = feeMap[m.material_code] ?? (m.category === 'FG' ? 350000 : 0);
      changed = true;
    }
  }

  if (state.som === undefined) {
    state.som = null;
    state.som_rev = 0;
    changed = true;
  }

  if (changed) persist(state);
  return state;
}

function isValid(parsed) {
  return parsed && Array.isArray(parsed.materials) && parsed.materials.length > 0 && Array.isArray(parsed.users) && parsed.users.length > 0;
}

function loadState() {
  if (cachedState) return cachedState;

  if (USE_DB) {
    // filled by sync() at the start of every request
    cachedState = ensureMigration(buildSeedState());
    return cachedState;
  }

  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (isValid(parsed)) {
        cachedState = ensureMigration(parsed);
        return cachedState;
      }
    } catch (err) {
      console.warn('[STORE] File state rusak/tidak terbaca, melakukan auto-seed ulang:', err.message);
    }
  }

  cachedState = buildSeedState();
  persist(cachedState);
  console.log(`[STORE] Auto-seed berhasil ke ${STORE_PATH}`);
  return cachedState;
}

// load the latest state from the database (first run: seed it)
async function sync() {
  if (!USE_DB) {
    loadState();
    return;
  }
  if (!tableReady) {
    await db().query('CREATE TABLE IF NOT EXISTS erp_state (id INTEGER PRIMARY KEY, rev INTEGER NOT NULL, data JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())');
    tableReady = true;
  }
  const r = await db().query('SELECT rev, data FROM erp_state WHERE id = 1');
  dirty = false;
  if (r.rows.length && isValid(r.rows[0].data)) {
    dbRev = r.rows[0].rev;
    cachedState = ensureMigration(r.rows[0].data);
  } else {
    dbRev = r.rows.length ? r.rows[0].rev : null;
    cachedState = buildSeedState();
    dirty = true;
    console.log('[STORE] Auto-seed database');
  }
}

// write the state back if this request changed it; refuse if another request saved in between
async function flush() {
  if (!USE_DB || !dirty) return;
  const data = JSON.stringify(cachedState);
  const r = dbRev === null
    ? await db().query('INSERT INTO erp_state (id, rev, data) VALUES (1, 1, $1) ON CONFLICT (id) DO NOTHING RETURNING rev', [data])
    : await db().query('UPDATE erp_state SET data = $1, rev = rev + 1, updated_at = now() WHERE id = 1 AND rev = $2 RETURNING rev', [data, dbRev]);
  if (!r.rows.length) {
    cachedState = null;
    throw Object.assign(new Error('Data baru saja diubah oleh pengguna lain. Silakan ulangi.'), { statusCode: 409 });
  }
  dbRev = r.rows[0].rev;
  dirty = false;
}

function getState() {
  return loadState();
}

function nextId(draft, table) {
  if (!draft.counters) draft.counters = {};
  const maxExisting = (draft[table] || []).reduce((m, r) => Math.max(m, Number(r.id || 0)), 0);
  const next = Math.max(Number(draft.counters[table] || 0), maxExisting) + 1;
  draft.counters[table] = next;
  return next;
}

/**
 * Atomic transaction wrapper: deep-clones state before running fn(draft).
 * If fn throws, live state is untouched (full rollback).
 */
function transaction(fn) {
  const current = loadState();
  const draft = JSON.parse(JSON.stringify(current));
  const result = fn(draft);
  cachedState = draft;
  persist(cachedState);
  return result;
}

function reset() {
  cachedState = buildSeedState();
  persist(cachedState);
  return { seeded: true, message: `Store berhasil di-reset & di-seed ulang (${USE_DB ? 'database' : STORE_PATH}).` };
}

if (require.main === module) {
  const forceReset = process.argv.includes('--reset');
  if (forceReset) {
    const res = reset();
    console.log(`[SEED] ${res.message}`);
  } else {
    loadState();
    console.log(`[SEED] Store siap di ${STORE_PATH}`);
  }
}

module.exports = {
  STORE_PATH,
  IS_VERCEL,
  USE_DB,
  nowSql,
  getState,
  nextId,
  transaction,
  reset,
  sync,
  flush,
};
