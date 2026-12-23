from datetime import date, datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    JSON,
)
from sqlalchemy.orm import relationship
from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class ProductionPlan(Base):
    __tablename__ = "production_plans"

    plan_id = Column(String(30), primary_key=True)
    source_type = Column(String(20), nullable=False, default="ProductionPlan")  # ProductionPlan | SalesOrder
    spk_number = Column(String(40), nullable=True, index=True)
    product_id = Column(String(30), ForeignKey("materials.material_id", ondelete="RESTRICT"), nullable=False)
    quantity = Column(Numeric(18, 4), nullable=False)
    tanggal_rencana = Column(Date, nullable=False, default=date.today)
    status = Column(String(20), nullable=False, default="Planned")  # Planned | Processed | Closed
    branch_code = Column(String(10), ForeignKey("branches.branch_code", ondelete="RESTRICT"), nullable=False, default="HO")

    product = relationship("Material")


class MRPResult(Base):
    __tablename__ = "mrp_results"

    mrp_id = Column(String(30), primary_key=True)
    run_batch = Column(String(30), nullable=False, index=True)
    plan_id = Column(String(30), ForeignKey("production_plans.plan_id", ondelete="RESTRICT"), nullable=True)
    material_id = Column(String(30), ForeignKey("materials.material_id", ondelete="RESTRICT"), nullable=False)
    tanggal_perhitungan = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    kebutuhan_kotor = Column(Numeric(18, 4), nullable=False, default=0)
    stok_tersedia = Column(Numeric(18, 4), nullable=False, default=0)
    po_open = Column(Numeric(18, 4), nullable=False, default=0)
    total_kebutuhan = Column(Numeric(18, 4), nullable=False, default=0)  # net requirement
    usulan_pembelian = Column(Boolean, default=False, nullable=False)
    branch_code = Column(String(10), ForeignKey("branches.branch_code", ondelete="RESTRICT"), nullable=False, default="HO")

    material = relationship("Material")
    plan = relationship("ProductionPlan")


class MaterialRequest(Base):
    __tablename__ = "material_requests"

    mr_id = Column(String(30), primary_key=True)
    mrp_id = Column(String(30), ForeignKey("mrp_results.mrp_id", ondelete="RESTRICT"), nullable=True)
    employee_id = Column(String(20), ForeignKey("employees.employee_id", ondelete="RESTRICT"), nullable=False)
    departemen = Column(String(60), nullable=False)
    tujuan_penggunaan = Column(Text, default="")
    spk_number = Column(String(40), nullable=True)
    tanggal = Column(Date, nullable=False, default=date.today)
    tanggal_kebutuhan = Column(Date, nullable=False, default=date.today)
    status = Column(String(30), nullable=False, default="Draft")  # Draft | Verified | Allocated | Converted | Rejected
    stok_cukup = Column(Boolean, default=False, nullable=False)
    branch_code = Column(String(10), ForeignKey("branches.branch_code", ondelete="RESTRICT"), nullable=False, default="HO")
    created_at = Column(DateTime(timezone=True), default=utcnow)

    employee = relationship("Employee")
    details = relationship("MRDetail", back_populates="mr", cascade="all, delete-orphan")


class MRDetail(Base):
    __tablename__ = "mr_details"

    mr_detail_id = Column(Integer, primary_key=True, autoincrement=True)
    mr_id = Column(String(30), ForeignKey("material_requests.mr_id", ondelete="RESTRICT"), nullable=False)
    material_id = Column(String(30), ForeignKey("materials.material_id", ondelete="RESTRICT"), nullable=False)
    quantity = Column(Numeric(18, 4), nullable=False)
    uom_id = Column(String(20), ForeignKey("uoms.uom_id", ondelete="RESTRICT"), nullable=False)
    stok_saat_cek = Column(Numeric(18, 4), nullable=False, default=0)
    catatan = Column(String(200), default="")

    mr = relationship("MaterialRequest", back_populates="details")
    material = relationship("Material")
    uom = relationship("UOM")


class PurchaseRequisition(Base):
    __tablename__ = "purchase_requisitions"

    pr_id = Column(String(30), primary_key=True)
    mr_id = Column(String(30), ForeignKey("material_requests.mr_id", ondelete="RESTRICT"), nullable=True)
    employee_id = Column(String(20), ForeignKey("employees.employee_id", ondelete="RESTRICT"), nullable=False)
    departemen = Column(String(60), nullable=False, default="PPIC")
    tanggal = Column(Date, nullable=False, default=date.today)
    tanggal_dibutuhkan = Column(Date, nullable=False, default=date.today)
    total_estimasi = Column(Numeric(18, 2), nullable=False, default=0)
    total_qty = Column(Numeric(18, 4), nullable=False, default=0)
    required_levels = Column(Integer, nullable=False, default=1)
    current_level = Column(Integer, nullable=False, default=0)
    status = Column(String(30), nullable=False, default="Draft")  # Draft | Submitted | Pending Approval | Approved | Rejected
    catatan = Column(Text, default="")
    branch_code = Column(String(10), ForeignKey("branches.branch_code", ondelete="RESTRICT"), nullable=False, default="HO")
    created_by_user_id = Column(Integer, ForeignKey("users.user_id", ondelete="RESTRICT"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    employee = relationship("Employee")
    details = relationship("PRDetail", back_populates="pr", cascade="all, delete-orphan")
    approvals = relationship("DocumentApproval", primaryjoin="and_(DocumentApproval.doc_type=='PR', foreign(DocumentApproval.doc_id)==PurchaseRequisition.pr_id)", viewonly=True)


class PRDetail(Base):
    __tablename__ = "pr_details"

    pr_detail_id = Column(Integer, primary_key=True, autoincrement=True)
    pr_id = Column(String(30), ForeignKey("purchase_requisitions.pr_id", ondelete="RESTRICT"), nullable=False)
    material_id = Column(String(30), ForeignKey("materials.material_id", ondelete="RESTRICT"), nullable=False)
    quantity = Column(Numeric(18, 4), nullable=False)
    estimasi_harga = Column(Numeric(18, 2), nullable=False, default=0)
    subtotal = Column(Numeric(18, 2), nullable=False, default=0)
    tanggal_dibutuhkan = Column(Date, nullable=True)

    pr = relationship("PurchaseRequisition", back_populates="details")
    material = relationship("Material")


class DocumentApproval(Base):
    __tablename__ = "document_approvals"

    approval_id = Column(Integer, primary_key=True, autoincrement=True)
    doc_type = Column(String(10), nullable=False, index=True)  # PR | PO | GR_OVERRIDE
    doc_id = Column(String(30), nullable=False, index=True)
    level = Column(Integer, nullable=False, default=1)
    approver_user_id = Column(Integer, ForeignKey("users.user_id", ondelete="RESTRICT"), nullable=False)
    action = Column(String(20), nullable=False)  # Approved | Rejected
    catatan = Column(Text, default="")
    waktu = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    approver = relationship("User")


class RFQ(Base):
    __tablename__ = "rfqs"

    rfq_id = Column(String(30), primary_key=True)
    pr_id = Column(String(30), ForeignKey("purchase_requisitions.pr_id", ondelete="RESTRICT"), nullable=False)
    supplier_id = Column(String(20), ForeignKey("suppliers.supplier_id", ondelete="RESTRICT"), nullable=False)
    tanggal = Column(Date, nullable=False, default=date.today)
    deadline_penawaran = Column(Date, nullable=True)
    lead_time_hari = Column(Integer, nullable=False, default=7)
    skor_kualitas = Column(Numeric(5, 2), nullable=False, default=80)
    skor_total = Column(Numeric(6, 2), nullable=True)
    status = Column(String(20), nullable=False, default="Sent")  # Sent | Quoted | Awarded | Not Selected
    catatan_keputusan = Column(Text, default="")
    branch_code = Column(String(10), ForeignKey("branches.branch_code", ondelete="RESTRICT"), nullable=False, default="HO")

    pr = relationship("PurchaseRequisition")
    supplier = relationship("Supplier")
    details = relationship("RFQDetail", back_populates="rfq", cascade="all, delete-orphan")


class RFQDetail(Base):
    __tablename__ = "rfq_details"

    rfq_detail_id = Column(Integer, primary_key=True, autoincrement=True)
    rfq_id = Column(String(30), ForeignKey("rfqs.rfq_id", ondelete="RESTRICT"), nullable=False)
    material_id = Column(String(30), ForeignKey("materials.material_id", ondelete="RESTRICT"), nullable=False)
    quantity = Column(Numeric(18, 4), nullable=False, default=0)
    harga_penawaran = Column(Numeric(18, 2), nullable=False, default=0)

    rfq = relationship("RFQ", back_populates="details")
    material = relationship("Material")


class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"

    po_id = Column(String(30), primary_key=True)
    supplier_id = Column(String(20), ForeignKey("suppliers.supplier_id", ondelete="RESTRICT"), nullable=False)
    pr_id = Column(String(30), ForeignKey("purchase_requisitions.pr_id", ondelete="RESTRICT"), nullable=False)
    rfq_id = Column(String(30), ForeignKey("rfqs.rfq_id", ondelete="RESTRICT"), nullable=True)
    tanggal = Column(Date, nullable=False, default=date.today)
    tanggal_kirim = Column(Date, nullable=False, default=date.today)
    total_nilai = Column(Numeric(18, 2), nullable=False, default=0)
    revisi_ke = Column(Integer, nullable=False, default=0)
    required_levels = Column(Integer, nullable=False, default=1)
    current_level = Column(Integer, nullable=False, default=0)
    status = Column(String(30), nullable=False, default="Draft")
    # Draft | Pending Approval | Approved | Released | Partially Received | Fully Received | Closed | Cancelled
    catatan = Column(Text, default="")
    branch_code = Column(String(10), ForeignKey("branches.branch_code", ondelete="RESTRICT"), nullable=False, default="HO")
    created_by_user_id = Column(Integer, ForeignKey("users.user_id", ondelete="RESTRICT"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    supplier = relationship("Supplier")
    pr = relationship("PurchaseRequisition")
    rfq = relationship("RFQ")
    details = relationship("PODetail", back_populates="po", cascade="all, delete-orphan")
    revisions = relationship("PORevision", back_populates="po", cascade="all, delete-orphan")


class PODetail(Base):
    __tablename__ = "po_details"

    po_detail_id = Column(Integer, primary_key=True, autoincrement=True)
    po_id = Column(String(30), ForeignKey("purchase_orders.po_id", ondelete="RESTRICT"), nullable=False)
    material_id = Column(String(30), ForeignKey("materials.material_id", ondelete="RESTRICT"), nullable=False)
    quantity = Column(Numeric(18, 4), nullable=False)
    qty_dikirim = Column(Numeric(18, 4), nullable=False, default=0)
    qty_diterima = Column(Numeric(18, 4), nullable=False, default=0)
    harga = Column(Numeric(18, 2), nullable=False, default=0)
    spesifikasi = Column(Text, default="")

    po = relationship("PurchaseOrder", back_populates="details")
    material = relationship("Material")


class PORevision(Base):
    __tablename__ = "po_revisions"

    revision_id = Column(Integer, primary_key=True, autoincrement=True)
    po_id = Column(String(30), ForeignKey("purchase_orders.po_id", ondelete="RESTRICT"), nullable=False)
    revisi_ke = Column(Integer, nullable=False)
    alasan = Column(Text, default="")
    snapshot_sebelum = Column(JSON, nullable=False)
    snapshot_sesudah = Column(JSON, nullable=False)
    created_by_user_id = Column(Integer, ForeignKey("users.user_id", ondelete="RESTRICT"), nullable=True)
    waktu = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    po = relationship("PurchaseOrder", back_populates="revisions")


class GoodsReceipt(Base):
    __tablename__ = "goods_receipts"

    gr_id = Column(String(30), primary_key=True)
    po_id = Column(String(30), ForeignKey("purchase_orders.po_id", ondelete="RESTRICT"), nullable=False)
    warehouse_id = Column(String(20), ForeignKey("warehouses.warehouse_id", ondelete="RESTRICT"), nullable=False)
    tanggal_terima = Column(Date, nullable=False, default=date.today)
    status = Column(String(20), nullable=False, default="Draft")  # Draft | Received | Inspected | Posted
    over_receipt_approved = Column(Boolean, default=False, nullable=False)
    qi_exception_approved = Column(Boolean, default=False, nullable=False)
    spk_number = Column(String(40), nullable=True)
    catatan = Column(Text, default="")
    branch_code = Column(String(10), ForeignKey("branches.branch_code", ondelete="RESTRICT"), nullable=False, default="HO")
    created_by_user_id = Column(Integer, ForeignKey("users.user_id", ondelete="RESTRICT"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    po = relationship("PurchaseOrder")
    warehouse = relationship("Warehouse")
    details = relationship("GRDetail", back_populates="gr", cascade="all, delete-orphan")
    inspections = relationship("QualityInspection", back_populates="gr", cascade="all, delete-orphan")


class GRDetail(Base):
    __tablename__ = "gr_details"

    gr_detail_id = Column(Integer, primary_key=True, autoincrement=True)
    gr_id = Column(String(30), ForeignKey("goods_receipts.gr_id", ondelete="RESTRICT"), nullable=False)
    po_detail_id = Column(Integer, ForeignKey("po_details.po_detail_id", ondelete="RESTRICT"), nullable=False)
    material_id = Column(String(30), ForeignKey("materials.material_id", ondelete="RESTRICT"), nullable=False)
    quantity = Column(Numeric(18, 4), nullable=False)
    berat = Column(Numeric(18, 4), nullable=False, default=0)
    lot_number = Column(String(40), nullable=True, index=True)
    serial_number = Column(String(50), nullable=True, unique=True, index=True)

    gr = relationship("GoodsReceipt", back_populates="details")
    po_detail = relationship("PODetail")
    material = relationship("Material")


class QualityInspection(Base):
    __tablename__ = "quality_inspections"

    inspection_id = Column(Integer, primary_key=True, autoincrement=True)
    gr_id = Column(String(30), ForeignKey("goods_receipts.gr_id", ondelete="RESTRICT"), nullable=False)
    hasil_pemeriksaan = Column(String(30), nullable=False)  # Lulus | Tidak Lulus | Perlu Tindak Lanjut
    status = Column(String(20), nullable=False, default="Completed")
    catatan = Column(Text, default="")
    foto_path = Column(String(300), nullable=True)
    inspected_by_user_id = Column(Integer, ForeignKey("users.user_id", ondelete="RESTRICT"), nullable=True)
    waktu = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    gr = relationship("GoodsReceipt", back_populates="inspections")
    ncrs = relationship("NCRReport", back_populates="inspection", cascade="all, delete-orphan")


class NCRReport(Base):
    __tablename__ = "ncr_reports"

    ncr_id = Column(Integer, primary_key=True, autoincrement=True)
    inspection_id = Column(Integer, ForeignKey("quality_inspections.inspection_id", ondelete="RESTRICT"), nullable=False)
    gr_id = Column(String(30), ForeignKey("goods_receipts.gr_id", ondelete="RESTRICT"), nullable=False)
    deskripsi = Column(Text, nullable=False)
    tindak_lanjut = Column(String(40), nullable=False, default="Retur")  # Retur | Pengganti | Penyesuaian
    status = Column(String(20), nullable=False, default="Open")  # Open | In Progress | Closed
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    inspection = relationship("QualityInspection", back_populates="ncrs")


class Inventory(Base):
    __tablename__ = "inventories"
    __table_args__ = (UniqueConstraint("material_id", "warehouse_id", name="uq_inventory_mat_wh"),)

    inventory_id = Column(Integer, primary_key=True, autoincrement=True)
    material_id = Column(String(30), ForeignKey("materials.material_id", ondelete="RESTRICT"), nullable=False)
    warehouse_id = Column(String(20), ForeignKey("warehouses.warehouse_id", ondelete="RESTRICT"), nullable=False)
    stock = Column(Numeric(18, 4), nullable=False, default=0)
    stock_berat = Column(Numeric(18, 4), nullable=False, default=0)

    material = relationship("Material")
    warehouse = relationship("Warehouse")


class InventoryTransaction(Base):
    __tablename__ = "inventory_transactions"

    inventory_trx_id = Column(Integer, primary_key=True, autoincrement=True)
    inventory_id = Column(Integer, ForeignKey("inventories.inventory_id", ondelete="RESTRICT"), nullable=False)
    gr_detail_id = Column(Integer, ForeignKey("gr_details.gr_detail_id", ondelete="RESTRICT"), nullable=True)
    tanggal = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    jenis_transaksi = Column(String(30), nullable=False)  # GR_IN | SPK_ISSUE | ADJUSTMENT
    quantity = Column(Numeric(18, 4), nullable=False)
    berat = Column(Numeric(18, 4), nullable=False, default=0)
    spk_number = Column(String(40), nullable=True, index=True)
    referensi = Column(String(60), default="")

    inventory = relationship("Inventory")


class LotSerial(Base):
    __tablename__ = "lot_serials"

    lot_serial_id = Column(Integer, primary_key=True, autoincrement=True)
    material_id = Column(String(30), ForeignKey("materials.material_id", ondelete="RESTRICT"), nullable=False)
    warehouse_id = Column(String(20), ForeignKey("warehouses.warehouse_id", ondelete="RESTRICT"), nullable=False)
    gr_detail_id = Column(Integer, ForeignKey("gr_details.gr_detail_id", ondelete="RESTRICT"), nullable=True)
    lot_number = Column(String(40), nullable=False, index=True)
    serial_number = Column(String(50), unique=True, nullable=False, index=True)
    quantity = Column(Numeric(18, 4), nullable=False, default=1)
    berat = Column(Numeric(18, 4), nullable=False, default=0)
    spk_number = Column(String(40), nullable=True, index=True)
    status = Column(String(20), nullable=False, default="Available")  # Available | Issued | Hold
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    material = relationship("Material")
    warehouse = relationship("Warehouse")


class SupplierEvaluation(Base):
    __tablename__ = "supplier_evaluations"

    evaluation_id = Column(Integer, primary_key=True, autoincrement=True)
    supplier_id = Column(String(20), ForeignKey("suppliers.supplier_id", ondelete="RESTRICT"), nullable=False)
    po_id = Column(String(30), ForeignKey("purchase_orders.po_id", ondelete="RESTRICT"), nullable=True)
    tanggal = Column(Date, nullable=False, default=date.today)
    nilai_harga = Column(Numeric(5, 2), nullable=False, default=80)
    nilai_kualitas = Column(Numeric(5, 2), nullable=False, default=80)
    nilai_ketepatan = Column(Numeric(5, 2), nullable=False, default=80)
    catatan = Column(Text, default="")

    supplier = relationship("Supplier")


class Notification(Base):
    __tablename__ = "notifications"

    notification_id = Column(Integer, primary_key=True, autoincrement=True)
    tipe = Column(String(30), nullable=False)  # PO_DEADLINE | PO_LATE | APPROVAL | QI_FAIL | SYSTEM
    judul = Column(String(160), nullable=False)
    pesan = Column(Text, nullable=False)
    entity = Column(String(40), nullable=True)
    entity_id = Column(String(40), nullable=True)
    target_role = Column(String(40), nullable=True)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class EmailLog(Base):
    __tablename__ = "email_logs"

    email_id = Column(Integer, primary_key=True, autoincrement=True)
    recipient = Column(String(160), nullable=False)
    subject = Column(String(200), nullable=False)
    body = Column(Text, default="")
    entity = Column(String(40), default="PO")
    entity_id = Column(String(40), default="")
    status = Column(String(30), nullable=False, default="Simulated")  # Sent | Simulated | Failed
    sent_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class InvoiceVerification(Base):
    """Optional module: invoice verification only (NO payment execution)."""
    __tablename__ = "invoice_verifications"

    invoice_id = Column(String(30), primary_key=True)
    nomor_invoice_supplier = Column(String(80), nullable=False)
    po_id = Column(String(30), ForeignKey("purchase_orders.po_id", ondelete="RESTRICT"), nullable=False)
    gr_id = Column(String(30), ForeignKey("goods_receipts.gr_id", ondelete="RESTRICT"), nullable=True)
    tanggal_invoice = Column(Date, nullable=False, default=date.today)
    nilai_invoice = Column(Numeric(18, 2), nullable=False)
    status = Column(String(20), nullable=False, default="Verified")  # Pending | Matched | Discrepancy | Verified
    catatan = Column(Text, default="")
    created_by_user_id = Column(Integer, ForeignKey("users.user_id", ondelete="RESTRICT"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    po = relationship("PurchaseOrder")
    gr = relationship("GoodsReceipt")
