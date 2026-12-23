from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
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


class Branch(Base):
    __tablename__ = "branches"

    branch_code = Column(String(10), primary_key=True)
    client_code = Column(String(3), nullable=False, default="100")
    nama_cabang = Column(String(120), nullable=False)
    kota = Column(String(80), nullable=False, default="Jakarta")
    alamat = Column(Text, default="")
    is_head_office = Column(Boolean, default=False, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)


class UOM(Base):
    __tablename__ = "uoms"

    uom_id = Column(String(20), primary_key=True)
    nama_uom = Column(String(60), nullable=False)
    tipe = Column(String(20), nullable=False)  # berat | jumlah | kadar
    faktor_konversi = Column(Numeric(18, 6), nullable=False, default=1)
    is_active = Column(Boolean, default=True, nullable=False)


class Warehouse(Base):
    __tablename__ = "warehouses"

    warehouse_id = Column(String(20), primary_key=True)
    nama_gudang = Column(String(120), nullable=False)
    lokasi = Column(String(120), nullable=False)
    tipe_gudang = Column(String(30), nullable=False, default="Produksi")  # Produksi | Marketing | Raw Material | QC
    branch_code = Column(String(10), ForeignKey("branches.branch_code", ondelete="RESTRICT"), nullable=False, default="HO")
    is_active = Column(Boolean, default=True, nullable=False)

    branch = relationship("Branch")


class Employee(Base):
    __tablename__ = "employees"

    employee_id = Column(String(20), primary_key=True)
    nama = Column(String(120), nullable=False)
    jabatan = Column(String(80), nullable=False)
    departemen = Column(String(60), nullable=False)
    batas_approval = Column(Numeric(18, 2), nullable=False, default=0)
    branch_code = Column(String(10), ForeignKey("branches.branch_code", ondelete="RESTRICT"), nullable=False, default="HO")
    email = Column(String(120), default="")
    is_active = Column(Boolean, default=True, nullable=False)

    branch = relationship("Branch")


class User(Base):
    __tablename__ = "users"

    user_id = Column(Integer, primary_key=True, autoincrement=True)
    username = Column(String(60), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(40), nullable=False)
    employee_id = Column(String(20), ForeignKey("employees.employee_id", ondelete="RESTRICT"), nullable=True)
    default_client = Column(String(3), nullable=False, default="100")
    preferred_lang = Column(String(5), nullable=False, default="id")
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    employee = relationship("Employee")


class Material(Base):
    __tablename__ = "materials"

    material_id = Column(String(30), primary_key=True)
    nama_material = Column(String(160), nullable=False)
    kategori = Column(String(60), nullable=False)  # Emas | Perak | Batu Permata | Komponen | Finish Good | Semi Component
    family = Column(String(60), nullable=False, default="Umum")
    jenis = Column(String(10), nullable=False, default="RM")  # RM | SC | FG
    berat = Column(Numeric(18, 4), nullable=False, default=0)
    uom_jumlah_id = Column(String(20), ForeignKey("uoms.uom_id", ondelete="RESTRICT"), nullable=False)
    uom_berat_id = Column(String(20), ForeignKey("uoms.uom_id", ondelete="RESTRICT"), nullable=True)
    kadar = Column(String(30), nullable=True)  # e.g., 24K, 18K, 925 Sterling
    harga_estimasi = Column(Numeric(18, 2), nullable=False, default=0)
    min_stock = Column(Numeric(18, 4), nullable=False, default=0)
    barcode = Column(String(60), unique=True, nullable=False, index=True)
    spesifikasi = Column(Text, default="")
    branch_code = Column(String(10), ForeignKey("branches.branch_code", ondelete="RESTRICT"), nullable=False, default="HO")
    is_active = Column(Boolean, default=True, nullable=False)

    uom_jumlah = relationship("UOM", foreign_keys=[uom_jumlah_id])
    uom_berat = relationship("UOM", foreign_keys=[uom_berat_id])


class Supplier(Base):
    __tablename__ = "suppliers"

    supplier_id = Column(String(20), primary_key=True)
    nama_supplier = Column(String(160), nullable=False)
    alamat = Column(Text, default="")
    kontak = Column(String(100), default="")
    telepon = Column(String(40), default="")
    email = Column(String(120), default="")
    status = Column(String(20), nullable=False, default="Active")  # Active | Inactive | Blacklisted
    rating_kualitas = Column(Numeric(5, 2), nullable=False, default=80)
    rating_ketepatan = Column(Numeric(5, 2), nullable=False, default=80)
    lead_time_rata = Column(Integer, nullable=False, default=7)
    branch_code = Column(String(10), ForeignKey("branches.branch_code", ondelete="RESTRICT"), nullable=False, default="HO")
    is_active = Column(Boolean, default=True, nullable=False)


class SupplierMaterial(Base):
    __tablename__ = "supplier_materials"
    __table_args__ = (UniqueConstraint("supplier_id", "material_id", name="uq_supplier_material"),)

    supplier_material_id = Column(Integer, primary_key=True, autoincrement=True)
    supplier_id = Column(String(20), ForeignKey("suppliers.supplier_id", ondelete="RESTRICT"), nullable=False)
    material_id = Column(String(30), ForeignKey("materials.material_id", ondelete="RESTRICT"), nullable=False)
    lead_time = Column(Integer, nullable=False, default=7)
    harga_referensi = Column(Numeric(18, 2), nullable=False, default=0)

    supplier = relationship("Supplier")
    material = relationship("Material")


class BOM(Base):
    __tablename__ = "boms"

    bom_id = Column(String(30), primary_key=True)
    product_id = Column(String(30), ForeignKey("materials.material_id", ondelete="RESTRICT"), nullable=False)
    versi = Column(String(20), nullable=False, default="1.0")
    family_template = Column(String(60), nullable=True)
    routing_info = Column(Text, default="")
    is_temporary = Column(Boolean, default=False, nullable=False)  # BOM sementara sampel
    status = Column(String(20), nullable=False, default="Active")  # Draft | Active | Archived
    is_active = Column(Boolean, default=True, nullable=False)

    product = relationship("Material")
    details = relationship("BOMDetail", back_populates="bom", cascade="all, delete-orphan")


class BOMDetail(Base):
    __tablename__ = "bom_details"

    bom_detail_id = Column(Integer, primary_key=True, autoincrement=True)
    bom_id = Column(String(30), ForeignKey("boms.bom_id", ondelete="RESTRICT"), nullable=False)
    material_id = Column(String(30), ForeignKey("materials.material_id", ondelete="RESTRICT"), nullable=False)
    quantity = Column(Numeric(18, 4), nullable=False)
    berat = Column(Numeric(18, 4), nullable=False, default=0)
    catatan = Column(String(200), default="")

    bom = relationship("BOM", back_populates="details")
    material = relationship("Material")


class ApprovalRule(Base):
    __tablename__ = "approval_rules"

    rule_id = Column(Integer, primary_key=True, autoincrement=True)
    doc_type = Column(String(10), nullable=False)  # PR | PO
    level = Column(Integer, nullable=False)  # 1, 2, ...
    min_value = Column(Numeric(18, 2), nullable=False, default=0)
    max_value = Column(Numeric(18, 2), nullable=True)  # NULL = unlimited
    min_qty = Column(Numeric(18, 4), nullable=False, default=0)
    required_role = Column(String(40), nullable=False)
    description = Column(String(200), default="")
    is_active = Column(Boolean, default=True, nullable=False)


class SystemConfig(Base):
    __tablename__ = "system_configs"

    config_key = Column(String(80), primary_key=True)
    config_value = Column(String(500), nullable=False)
    description = Column(String(255), default="")
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class DocumentSequence(Base):
    __tablename__ = "document_sequences"
    __table_args__ = (UniqueConstraint("doc_type", "period_key", name="uq_doc_seq"),)

    seq_id = Column(Integer, primary_key=True, autoincrement=True)
    doc_type = Column(String(20), nullable=False)  # MR, PR, RFQ, PO, GR, LOT, SERIAL_RM, ...
    period_key = Column(String(12), nullable=False)  # YYYY or YYMMDD
    last_number = Column(Integer, nullable=False, default=0)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    log_id = Column(Integer, primary_key=True, autoincrement=True)
    entity = Column(String(60), nullable=False, index=True)
    entity_id = Column(String(60), nullable=False, index=True)
    aksi = Column(String(40), nullable=False)
    user_id = Column(Integer, ForeignKey("users.user_id", ondelete="RESTRICT"), nullable=True)
    waktu = Column(DateTime(timezone=True), default=utcnow, index=True)
    nilai_sebelum = Column(JSON, nullable=True)
    nilai_sesudah = Column(JSON, nullable=True)

    user = relationship("User")
