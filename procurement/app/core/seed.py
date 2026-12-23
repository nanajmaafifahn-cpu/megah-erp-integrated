from datetime import date, timedelta
from decimal import Decimal
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.rbac import (
    ROLE_ADMIN,
    ROLE_FINANCE,
    ROLE_MANAGEMENT,
    ROLE_PPIC,
    ROLE_PRODUCTION,
    ROLE_PURCHASING,
    ROLE_WAREHOUSE,
)
from app.core.security import hash_password
from app.models import (
    ApprovalRule,
    BOM,
    BOMDetail,
    Branch,
    Employee,
    Inventory,
    Material,
    ProductionPlan,
    Supplier,
    SupplierEvaluation,
    SupplierMaterial,
    SystemConfig,
    UOM,
    User,
    Warehouse,
)


def seed_database(db: Session) -> None:
    if db.query(Branch).first():
        return

    # 1. Branches (Multi-cabang support)
    branches = [
        Branch(branch_code="HO", client_code="100", nama_cabang="Head Office Jakarta", kota="Jakarta", alamat="Jl. Jend. Sudirman Kav. 21, Jakarta", is_head_office=True),
        Branch(branch_code="SBY", client_code="200", nama_cabang="Cabang Surabaya", kota="Surabaya", alamat="Jl. Basuki Rahmat No. 88, Surabaya", is_head_office=False),
    ]
    db.add_all(branches)
    db.flush()

    # 2. UOM (gram, pcs, karat, carat)
    uoms = [
        UOM(uom_id="GRAM", nama_uom="Gram (g)", tipe="berat", faktor_konversi=Decimal("1.000000")),
        UOM(uom_id="PCS", nama_uom="Pieces (pcs)", tipe="jumlah", faktor_konversi=Decimal("1.000000")),
        UOM(uom_id="KARAT", nama_uom="Karat (kadar emas)", tipe="kadar", faktor_konversi=Decimal("0.041667")),  # 1/24 purity
        UOM(uom_id="CARAT", nama_uom="Carat (batu, 0.2g)", tipe="berat", faktor_konversi=Decimal("0.200000")),
    ]
    db.add_all(uoms)
    db.flush()

    # 3. Warehouses (3 gudang sesuai spesifikasi: Bahan Baku, Produksi, Marketing)
    warehouses = [
        Warehouse(warehouse_id="WH-RM", nama_gudang="Gudang Bahan Baku Utama", lokasi="Lantai 1 - Brankas Utama HO", tipe_gudang="Raw Material", branch_code="HO"),
        Warehouse(warehouse_id="WH-PROD", nama_gudang="Gudang Produksi / Workshop", lokasi="Lantai 2 - Area Manufaktur HO", tipe_gudang="Produksi", branch_code="HO"),
        Warehouse(warehouse_id="WH-MKT", nama_gudang="Gudang Marketing / Showroom", lokasi="Lantai 3 - Vault Distribusi HO", tipe_gudang="Marketing", branch_code="HO"),
    ]
    db.add_all(warehouses)
    db.flush()

    # 4. Employees (6 role inti + Admin)
    employees = [
        Employee(employee_id="EMP-001", nama="Akbar Frimasr", jabatan="System Administrator", departemen="IT & ERP", batas_approval=Decimal("999999999"), branch_code="HO", email="admin@megahabadi.co.id"),
        Employee(employee_id="EMP-002", nama="Budi Santoso", jabatan="Direktur Operasional", departemen="Manajemen", batas_approval=Decimal("500000000"), branch_code="HO", email="budi.santoso@megahabadi.co.id"),
        Employee(employee_id="EMP-003", nama="Siti Rahmawati", jabatan="Supervisor PPIC", departemen="PPIC", batas_approval=Decimal("10000000"), branch_code="HO", email="siti.rahma@megahabadi.co.id"),
        Employee(employee_id="EMP-004", nama="Andi Wijaya", jabatan="Lead Pengrajin", departemen="Production", batas_approval=Decimal("5000000"), branch_code="HO", email="andi.wijaya@megahabadi.co.id"),
        Employee(employee_id="EMP-005", nama="Dewi Lestari", jabatan="Kepala Gudang", departemen="Warehouse", batas_approval=Decimal("5000000"), branch_code="HO", email="dewi.lestari@megahabadi.co.id"),
        Employee(employee_id="EMP-006", nama="Rama Pratama", jabatan="Manager Purchasing", departemen="Purchasing", batas_approval=Decimal("50000000"), branch_code="HO", email="rama.pratama@megahabadi.co.id"),
        Employee(employee_id="EMP-007", nama="Nadia Kusuma", jabatan="Staff Finance", departemen="Finance", batas_approval=Decimal("20000000"), branch_code="HO", email="nadia.kusuma@megahabadi.co.id"),
    ]
    db.add_all(employees)
    db.flush()

    # Users (demo password for all seeded accounts documented clearly)
    users = [
        User(username="admin", password_hash=hash_password("Admin@123"), role=ROLE_ADMIN, employee_id="EMP-001", default_client="100"),
        User(username="akbarfrimasr", password_hash=hash_password("010504"), role=ROLE_ADMIN, employee_id="EMP-001", default_client="100"),
        User(username="manajemen", password_hash=hash_password("Demo@123"), role=ROLE_MANAGEMENT, employee_id="EMP-002", default_client="100"),
        User(username="budi", password_hash=hash_password("Demo@123"), role=ROLE_MANAGEMENT, employee_id="EMP-002", default_client="100"),
        User(username="ppic", password_hash=hash_password("Demo@123"), role=ROLE_PPIC, employee_id="EMP-003", default_client="100"),
        User(username="siti", password_hash=hash_password("Demo@123"), role=ROLE_PPIC, employee_id="EMP-003", default_client="100"),
        User(username="production", password_hash=hash_password("Demo@123"), role=ROLE_PRODUCTION, employee_id="EMP-004", default_client="100"),
        User(username="andi", password_hash=hash_password("Demo@123"), role=ROLE_PRODUCTION, employee_id="EMP-004", default_client="100"),
        User(username="warehouse", password_hash=hash_password("Demo@123"), role=ROLE_WAREHOUSE, employee_id="EMP-005", default_client="100"),
        User(username="dewi", password_hash=hash_password("Demo@123"), role=ROLE_WAREHOUSE, employee_id="EMP-005", default_client="100"),
        User(username="purchasing", password_hash=hash_password("Demo@123"), role=ROLE_PURCHASING, employee_id="EMP-006", default_client="100"),
        User(username="rama", password_hash=hash_password("Demo@123"), role=ROLE_PURCHASING, employee_id="EMP-006", default_client="100"),
        User(username="finance", password_hash=hash_password("Demo@123"), role=ROLE_FINANCE, employee_id="EMP-007", default_client="100"),
        User(username="nadia", password_hash=hash_password("Demo@123"), role=ROLE_FINANCE, employee_id="EMP-007", default_client="100"),
        User(username="sby_warehouse", password_hash=hash_password("Demo@123"), role=ROLE_WAREHOUSE, employee_id="EMP-005", default_client="200"),
        User(username="sby_purchasing", password_hash=hash_password("Demo@123"), role=ROLE_PURCHASING, employee_id="EMP-006", default_client="200"),
    ]
    db.add_all(users)
    db.flush()

    # 5. Materials (20 material: emas, perak, batu permata, komponen, SC, FG)
    materials_data = [
        ("MAT-AU24-001", "Emas Murni Batangan 24K", "Emas", "Fine Gold", "RM", 100, "GRAM", "GRAM", "24K", 1450000, 50, "899100000001"),
        ("MAT-AU22-002", "Emas Butir Alloy 22K", "Emas", "Alloy Gold", "RM", 50, "GRAM", "GRAM", "22K", 1320000, 40, "899100000002"),
        ("MAT-AU18-003", "Emas Lembaran Kuning 18K", "Emas", "Alloy Gold", "RM", 25, "GRAM", "GRAM", "18K", 1100000, 60, "899100000003"),
        ("MAT-AU18-004", "Emas Putih Kawat 18K", "Emas", "White Gold", "RM", 20, "GRAM", "GRAM", "18K", 1150000, 30, "899100000004"),
        ("MAT-AU18-005", "Emas Rose Gold 18K", "Emas", "Rose Gold", "RM", 20, "GRAM", "GRAM", "18K", 1140000, 25, "899100000005"),
        ("MAT-AG925-006", "Perak Sterling Butir 925", "Perak", "Sterling Silver", "RM", 500, "GRAM", "GRAM", "925", 18000, 200, "899100000006"),
        ("MAT-AG999-007", "Perak Murni Batangan 999", "Perak", "Fine Silver", "RM", 1000, "GRAM", "GRAM", "999", 21000, 150, "899100000007"),
        ("MAT-AG925-008", "Perak Kawat Halus 925", "Perak", "Sterling Silver", "RM", 100, "GRAM", "GRAM", "925", 22000, 80, "899100000008"),
        ("MAT-GEM-009", "Berlian Round Brilliant 0.25ct", "Batu Permata", "Diamond", "RM", 0.25, "PCS", "CARAT", None, 4800000, 10, "899100000009"),
        ("MAT-GEM-010", "Berlian Melee 0.05ct", "Batu Permata", "Diamond", "RM", 0.05, "PCS", "CARAT", None, 750000, 30, "899100000010"),
        ("MAT-GEM-011", "Ruby Natural Oval 0.5ct", "Batu Permata", "Corundum", "RM", 0.5, "PCS", "CARAT", None, 2200000, 8, "899100000011"),
        ("MAT-GEM-012", "Sapphire Blue 0.5ct", "Batu Permata", "Corundum", "RM", 0.5, "PCS", "CARAT", None, 2500000, 8, "899100000012"),
        ("MAT-GEM-013", "Mutiara Air Laut South Sea", "Batu Permata", "Pearl", "RM", 1.8, "PCS", "GRAM", None, 1300000, 12, "899100000013"),
        ("MAT-CMP-014", "Clasp Lobster Emas 18K", "Komponen", "Finding", "RM", 0.8, "PCS", "GRAM", "18K", 450000, 40, "899100000014"),
        ("MAT-CMP-015", "Ring Bail Liontin 18K", "Komponen", "Finding", "RM", 0.4, "PCS", "GRAM", "18K", 260000, 50, "899100000015"),
        ("MAT-CMP-016", "Tembaga Campuran Alloy", "Komponen", "Alloy Mix", "RM", 100, "GRAM", "GRAM", None, 350, 300, "899100000016"),
        ("MAT-CMP-017", "Box Velvet Cincin Premium", "Komponen", "Packaging", "RM", 85, "PCS", "GRAM", None, 45000, 100, "899100000017"),
        ("MAT-CMP-018", "Cairan Plating Rhodium 100ml", "Komponen", "Chemical", "RM", 100, "PCS", "GRAM", None, 950000, 5, "899100000018"),
        ("MAT-SC-019", "Rangka Cincin Solitaire 18K", "Semi Component", "Ring Frame", "SC", 3.5, "PCS", "GRAM", "18K", 4200000, 10, "899100000019"),
        ("MAT-FG-020", "Cincin Berlian Solitaire Aurora 18K", "Finish Good", "Ring Solitaire", "FG", 3.55, "PCS", "GRAM", "18K", 11500000, 5, "899100000020"),
    ]
    materials = []
    for mid, name, kat, fam, jns, brt, u_qty, u_brt, kadar, harga, minst, bc in materials_data:
        materials.append(
            Material(
                material_id=mid,
                nama_material=name,
                kategori=kat,
                family=fam,
                jenis=jns,
                berat=Decimal(str(brt)),
                uom_jumlah_id=u_qty,
                uom_berat_id=u_brt,
                kadar=kadar,
                harga_estimasi=Decimal(str(harga)),
                min_stock=Decimal(str(minst)),
                barcode=bc,
                spesifikasi=f"{kat} - {fam}" + (f" ({kadar})" if kadar else ""),
                branch_code="HO",
            )
        )
    db.add_all(materials)
    db.flush()

    # 6. Suppliers (5 supplier terpusat)
    suppliers = [
        Supplier(supplier_id="SUP-001", nama_supplier="PT Logam Mulia Nusantara", alamat="Jl. Gajah Mada No. 12, Jakarta", kontak="Hendra Gunawan", telepon="021-5551001", email="sales@logammulianusantara.co.id", status="Active", rating_kualitas=Decimal("94"), rating_ketepatan=Decimal("92"), lead_time_rata=3, branch_code="HO"),
        Supplier(supplier_id="SUP-002", nama_supplier="CV Permata Abadi Gem", alamat="Jl. Braga No. 45, Bandung", kontak="Maya Sari", telepon="022-5552002", email="order@permataabadigem.co.id", status="Active", rating_kualitas=Decimal("91"), rating_ketepatan=Decimal("87"), lead_time_rata=5, branch_code="HO"),
        Supplier(supplier_id="SUP-003", nama_supplier="PT Silver Indo Metal", alamat="Jl. Ahmad Yani No. 77, Surabaya", kontak="Rizky Mahendra", telepon="031-5553003", email="supply@silverindometal.co.id", status="Active", rating_kualitas=Decimal("88"), rating_ketepatan=Decimal("90"), lead_time_rata=4, branch_code="HO"),
        Supplier(supplier_id="SUP-004", nama_supplier="UD Komponen Perhiasan Jaya", alamat="Jl. Kepatihan No. 9, Yogyakarta", kontak="Agus Setiawan", telepon="0274-5554004", email="cs@komponenjaya.co.id", status="Active", rating_kualitas=Decimal("84"), rating_ketepatan=Decimal("82"), lead_time_rata=6, branch_code="HO"),
        Supplier(supplier_id="SUP-005", nama_supplier="PT Global Gold & Gems", alamat="Menara Kuningan Lt. 15, Jakarta", kontak="Linda Hartono", telepon="021-5555005", email="b2b@globalgoldgems.co.id", status="Active", rating_kualitas=Decimal("96"), rating_ketepatan=Decimal("89"), lead_time_rata=7, branch_code="HO"),
    ]
    db.add_all(suppliers)
    db.flush()

    # Supplier-Material mapping
    sm_pairs = [
        ("SUP-001", "MAT-AU24-001", 3, 1445000),
        ("SUP-001", "MAT-AU22-002", 3, 1315000),
        ("SUP-001", "MAT-AU18-003", 4, 1090000),
        ("SUP-001", "MAT-AU18-004", 4, 1140000),
        ("SUP-005", "MAT-AU24-001", 5, 1460000),
        ("SUP-005", "MAT-AU18-003", 5, 1085000),
        ("SUP-005", "MAT-GEM-009", 6, 4750000),
        ("SUP-002", "MAT-GEM-009", 5, 4800000),
        ("SUP-002", "MAT-GEM-010", 4, 740000),
        ("SUP-002", "MAT-GEM-011", 5, 2180000),
        ("SUP-002", "MAT-GEM-012", 5, 2480000),
        ("SUP-003", "MAT-AG925-006", 4, 17800),
        ("SUP-003", "MAT-AG999-007", 4, 20800),
        ("SUP-003", "MAT-AG925-008", 5, 21500),
        ("SUP-004", "MAT-CMP-014", 6, 440000),
        ("SUP-004", "MAT-CMP-015", 6, 255000),
        ("SUP-004", "MAT-CMP-017", 4, 42000),
        ("SUP-004", "MAT-CMP-018", 7, 930000),
    ]
    for sup_id, mat_id, lt, price in sm_pairs:
        db.add(SupplierMaterial(supplier_id=sup_id, material_id=mat_id, lead_time=lt, harga_referensi=Decimal(str(price))))

    # Historical Supplier Evaluations
    today = date.today()
    db.add_all([
        SupplierEvaluation(supplier_id="SUP-001", tanggal=today - timedelta(days=30), nilai_harga=Decimal("90"), nilai_kualitas=Decimal("95"), nilai_ketepatan=Decimal("93"), catatan="Pengiriman emas tepat waktu, kadar sesuai sertifikat."),
        SupplierEvaluation(supplier_id="SUP-002", tanggal=today - timedelta(days=20), nilai_harga=Decimal("85"), nilai_kualitas=Decimal("92"), nilai_ketepatan=Decimal("86"), catatan="Clarity berlian konsisten."),
        SupplierEvaluation(supplier_id="SUP-005", tanggal=today - timedelta(days=15), nilai_harga=Decimal("88"), nilai_kualitas=Decimal("96"), nilai_ketepatan=Decimal("89"), catatan="Kualitas premium, lead time sedikit panjang."),
    ])

    # 7. Multi-level Jewelry BOM: FG Ring -> SC Ring Frame + Diamond + Box; SC Ring Frame -> Gold 18K + Alloy
    bom_sc = BOM(bom_id="BOM-SC-019", product_id="MAT-SC-019", versi="1.0", family_template="Ring Frame", routing_info="Peleburan -> Casting -> Poles Awal", is_temporary=False, status="Active")
    bom_fg = BOM(bom_id="BOM-FG-020", product_id="MAT-FG-020", versi="1.0", family_template="Ring Solitaire", routing_info="Setting Batu -> Poles Akhir -> QC -> Packing", is_temporary=False, status="Active")
    db.add_all([bom_sc, bom_fg])
    db.flush()
    db.add_all([
        BOMDetail(bom_id="BOM-SC-019", material_id="MAT-AU18-003", quantity=Decimal("3.5"), berat=Decimal("3.5"), catatan="Emas kuning 18K untuk rangka"),
        BOMDetail(bom_id="BOM-SC-019", material_id="MAT-CMP-016", quantity=Decimal("0.5"), berat=Decimal("0.5"), catatan="Alloy campuran"),
        BOMDetail(bom_id="BOM-FG-020", material_id="MAT-SC-019", quantity=Decimal("1"), berat=Decimal("3.5"), catatan="Rangka cincin setengah jadi (multi-level)"),
        BOMDetail(bom_id="BOM-FG-020", material_id="MAT-GEM-009", quantity=Decimal("1"), berat=Decimal("0.25"), catatan="Berlian utama solitaire"),
        BOMDetail(bom_id="BOM-FG-020", material_id="MAT-CMP-017", quantity=Decimal("1"), berat=Decimal("85"), catatan="Kotak velvet premium"),
    ])

    # 8. Initial Inventory Stock (dual UOM: stock & stock_berat)
    init_stocks = [
        ("MAT-AU24-001", "WH-RM", 40, 40),
        ("MAT-AU18-003", "WH-RM", 15, 15),   # Kurang untuk produksi 10 cincin (butuh 35g)
        ("MAT-AU18-004", "WH-RM", 25, 25),
        ("MAT-AG925-006", "WH-RM", 300, 300),
        ("MAT-GEM-009", "WH-RM", 4, 1.0),    # Kurang untuk produksi 10 cincin (butuh 10 pcs)
        ("MAT-GEM-010", "WH-RM", 50, 2.5),
        ("MAT-CMP-014", "WH-RM", 60, 48),
        ("MAT-CMP-016", "WH-RM", 200, 200),
        ("MAT-CMP-017", "WH-RM", 25, 2125),
        ("MAT-SC-019", "WH-PROD", 2, 7.0),   # 2 rangka tersedia -> butuh 8 rangka tambahan
        ("MAT-FG-020", "WH-MKT", 3, 10.65),
    ]
    for mat_id, wh_id, qty, brt in init_stocks:
        db.add(Inventory(material_id=mat_id, warehouse_id=wh_id, stock=Decimal(str(qty)), stock_berat=Decimal(str(brt))))

    # 9. Sample Production Plan / Sales Order
    db.add_all([
        ProductionPlan(plan_id="PP-2026-001", source_type="ProductionPlan", spk_number="SPK-2026-001", product_id="MAT-FG-020", quantity=Decimal("10"), tanggal_rencana=today + timedelta(days=14), status="Planned", branch_code="HO"),
        ProductionPlan(plan_id="SO-2026-001", source_type="SalesOrder", spk_number="SPK-2026-002", product_id="MAT-SC-019", quantity=Decimal("5"), tanggal_rencana=today + timedelta(days=10), status="Planned", branch_code="HO"),
    ])

    # 10. Approval Rules (configurable without code change)
    db.add_all([
        ApprovalRule(doc_type="PR", level=1, min_value=Decimal("0"), max_value=Decimal("25000000"), min_qty=Decimal("0"), required_role=ROLE_PURCHASING, description="Approval Level 1 (≤ Rp 25 Juta)"),
        ApprovalRule(doc_type="PR", level=2, min_value=Decimal("25000000.01"), max_value=None, min_qty=Decimal("0"), required_role=ROLE_MANAGEMENT, description="Approval Level 2 (> Rp 25 Juta membutuhkan 2 tingkat: Purchasing + Manajemen)"),
        ApprovalRule(doc_type="PO", level=1, min_value=Decimal("0"), max_value=Decimal("50000000"), min_qty=Decimal("0"), required_role=ROLE_PURCHASING, description="PO Level 1 (≤ Rp 50 Juta)"),
        ApprovalRule(doc_type="PO", level=2, min_value=Decimal("50000000.01"), max_value=None, min_qty=Decimal("0"), required_role=ROLE_MANAGEMENT, description="PO Level 2 (> Rp 50 Juta membutuhkan 2 tingkat)"),
    ])

    # 11. System Configs
    db.add_all([
        SystemConfig(config_key="enable_invoice_verification", config_value=str(settings.ENABLE_INVOICE_VERIFICATION).lower(), description="Aktifkan/nonaktifkan modul opsional Verifikasi Invoice (tanpa pembayaran)"),
        SystemConfig(config_key="po_deadline_alert_days", config_value="3", description="Peringatan otomatis PO mendekati deadline (H-N hari)"),
        SystemConfig(config_key="rfq_weight_price", config_value="0.45", description="Bobot evaluasi harga pada perbandingan RFQ"),
        SystemConfig(config_key="rfq_weight_quality", config_value="0.35", description="Bobot evaluasi kualitas pada perbandingan RFQ"),
        SystemConfig(config_key="rfq_weight_leadtime", config_value="0.20", description="Bobot evaluasi lead time pada perbandingan RFQ"),
        SystemConfig(config_key="serial_format", config_value="{PREFIX}-{YYMMDD}-{SEQ:04d}", description="Format serial number otomatis saat GR Posted"),
    ])

    db.commit()
