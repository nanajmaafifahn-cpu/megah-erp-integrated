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

function buildSeedState() {
  const createdDefault = '2026-11-20 08:00:00';

  const users = [
    { id: 1, username: 'admin', password: '123', full_name: 'Manager ERP', role: 'ADMIN', created_at: createdDefault },
    { id: 2, username: 'gudang', password: '123', full_name: 'Staff Gudang', role: 'WAREHOUSE', created_at: createdDefault },
    { id: 3, username: 'produksi', password: '123', full_name: 'Staff PPIC', role: 'PRODUCTION', created_at: createdDefault },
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
  ];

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
  };
}

let cachedState = null;

function persist(state) {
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

function loadState() {
  if (cachedState) return cachedState;

  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.materials) && parsed.materials.length > 0 && Array.isArray(parsed.users) && parsed.users.length > 0) {
        cachedState = parsed;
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
  return { seeded: true, message: `Store berhasil di-reset & di-seed ulang (${STORE_PATH}).` };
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
  nowSql,
  getState,
  nextId,
  transaction,
  reset,
};
