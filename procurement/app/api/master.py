from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rbac import (
    ROLE_ADMIN,
    ROLE_MANAGEMENT,
    ROLE_PPIC,
    ROLE_PURCHASING,
    SUPPLIER_VISIBLE_ROLES,
    can_view_price,
    get_current_user,
    require_roles,
)
from app.models import (
    BOM,
    BOMDetail,
    Branch,
    Employee,
    Material,
    Supplier,
    SupplierEvaluation,
    SupplierMaterial,
    UOM,
    User,
    Warehouse,
)
from app.repositories.common import log_audit, to_float

router = APIRouter(prefix="/api", tags=["Master Data"])


class BranchIn(BaseModel):
    branch_code: str
    client_code: str
    nama_cabang: str
    kota: str = ""
    alamat: str = ""
    is_head_office: bool = False


class UOMIn(BaseModel):
    uom_id: str
    nama_uom: str
    tipe: str
    faktor_konversi: float = 1


class WarehouseIn(BaseModel):
    warehouse_id: str
    nama_gudang: str
    lokasi: str
    tipe_gudang: str = "Produksi"
    branch_code: str = "HO"


class EmployeeIn(BaseModel):
    employee_id: str
    nama: str
    jabatan: str
    departemen: str
    batas_approval: float = 0
    branch_code: str = "HO"
    email: str = ""


class MaterialIn(BaseModel):
    material_id: str
    nama_material: str
    kategori: str
    family: str = "Umum"
    jenis: str = "RM"
    berat: float = 0
    uom_jumlah_id: str
    uom_berat_id: str | None = None
    kadar: str | None = None
    harga_estimasi: float = 0
    min_stock: float = 0
    barcode: str
    spesifikasi: str = ""
    branch_code: str = "HO"


class SupplierIn(BaseModel):
    supplier_id: str
    nama_supplier: str
    alamat: str = ""
    kontak: str = ""
    telepon: str = ""
    email: str = ""
    status: str = "Active"
    rating_kualitas: float = 80
    rating_ketepatan: float = 80
    lead_time_rata: int = 7
    branch_code: str = "HO"


class BOMDetailIn(BaseModel):
    material_id: str
    quantity: float
    berat: float = 0
    catatan: str = ""


class BOMIn(BaseModel):
    bom_id: str
    product_id: str
    versi: str = "1.0"
    family_template: str | None = None
    routing_info: str = ""
    is_temporary: bool = False
    status: str = "Active"
    details: list[BOMDetailIn]


# --- Branches ---
@router.get("/branches")
def list_branches(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    rows = db.query(Branch).all()
    return [{"branch_code": b.branch_code, "client_code": b.client_code, "nama_cabang": b.nama_cabang, "kota": b.kota, "alamat": b.alamat, "is_head_office": b.is_head_office, "is_active": b.is_active} for b in rows]


@router.post("/branches", dependencies=[Depends(require_roles([ROLE_ADMIN]))])
def create_branch(payload: BranchIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if db.query(Branch).filter(Branch.branch_code == payload.branch_code).first():
        raise HTTPException(status_code=409, detail="Cabang sudah ada.")
    b = Branch(**payload.model_dump())
    db.add(b)
    log_audit(db, "BRANCH", b.branch_code, "CREATE", user.user_id, None, payload.model_dump())
    db.commit()
    return payload.model_dump()


# --- UOM ---
@router.get("/uoms")
def list_uoms(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    return [{"uom_id": u.uom_id, "nama_uom": u.nama_uom, "tipe": u.tipe, "faktor_konversi": to_float(u.faktor_konversi), "is_active": u.is_active} for u in db.query(UOM).all()]


@router.post("/uoms", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PPIC]))])
def create_uom(payload: UOMIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if db.query(UOM).filter(UOM.uom_id == payload.uom_id).first():
        raise HTTPException(status_code=409, detail="UOM sudah ada.")
    u = UOM(**payload.model_dump())
    db.add(u)
    log_audit(db, "UOM", u.uom_id, "CREATE", user.user_id, None, payload.model_dump())
    db.commit()
    return payload.model_dump()


# --- Warehouses ---
@router.get("/warehouses")
def list_warehouses(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    return [{"warehouse_id": w.warehouse_id, "nama_gudang": w.nama_gudang, "lokasi": w.lokasi, "tipe_gudang": w.tipe_gudang, "branch_code": w.branch_code, "is_active": w.is_active} for w in db.query(Warehouse).all()]


@router.post("/warehouses", dependencies=[Depends(require_roles([ROLE_ADMIN]))])
def create_warehouse(payload: WarehouseIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    w = Warehouse(**payload.model_dump())
    db.add(w)
    log_audit(db, "WAREHOUSE", w.warehouse_id, "CREATE", user.user_id, None, payload.model_dump())
    db.commit()
    return payload.model_dump()


# --- Employees ---
@router.get("/employees")
def list_employees(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    return [
        {
            "employee_id": e.employee_id,
            "nama": e.nama,
            "jabatan": e.jabatan,
            "departemen": e.departemen,
            "batas_approval": to_float(e.batas_approval),
            "branch_code": e.branch_code,
            "email": e.email,
            "is_active": e.is_active,
        }
        for e in db.query(Employee).all()
    ]


@router.post("/employees", dependencies=[Depends(require_roles([ROLE_ADMIN]))])
def create_employee(payload: EmployeeIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    e = Employee(**payload.model_dump())
    db.add(e)
    log_audit(db, "EMPLOYEE", e.employee_id, "CREATE", user.user_id, None, payload.model_dump())
    db.commit()
    return payload.model_dump()


# --- Materials ---
def _mat_dict(m: Material, show_price: bool) -> dict:
    return {
        "material_id": m.material_id,
        "nama_material": m.nama_material,
        "kategori": m.kategori,
        "family": m.family,
        "jenis": m.jenis,
        "berat": to_float(m.berat),
        "uom_jumlah_id": m.uom_jumlah_id,
        "uom_berat_id": m.uom_berat_id,
        "kadar": m.kadar,
        "harga_estimasi": to_float(m.harga_estimasi) if show_price else None,
        "min_stock": to_float(m.min_stock),
        "barcode": m.barcode,
        "spesifikasi": m.spesifikasi,
        "branch_code": m.branch_code,
        "is_active": m.is_active,
    }


@router.get("/materials")
def list_materials(search: str | None = None, kategori: str | None = None, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    q = db.query(Material)
    if kategori:
        q = q.filter(Material.kategori == kategori)
    if search:
        s = f"%{search}%"
        q = q.filter((Material.material_id.ilike(s)) | (Material.nama_material.ilike(s)) | (Material.barcode.ilike(s)))
    show_price = can_view_price(user.role)
    return [_mat_dict(m, show_price) for m in q.order_by(Material.material_id).all()]


@router.get("/materials/barcode/{code}")
def get_material_by_barcode(code: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    m = db.query(Material).filter((Material.barcode == code) | (Material.material_id == code)).first()
    if not m:
        raise HTTPException(status_code=404, detail=f"Material dengan barcode/kode '{code}' tidak ditemukan.")
    return _mat_dict(m, can_view_price(user.role))


@router.post("/materials", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PPIC, ROLE_PURCHASING]))])
def create_material(payload: MaterialIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if db.query(Material).filter((Material.material_id == payload.material_id) | (Material.barcode == payload.barcode)).first():
        raise HTTPException(status_code=409, detail="Kode material atau barcode sudah ada.")
    m = Material(**payload.model_dump())
    db.add(m)
    log_audit(db, "MATERIAL", m.material_id, "CREATE", user.user_id, None, payload.model_dump())
    db.commit()
    return _mat_dict(m, can_view_price(user.role))


@router.post("/materials/{material_id}/deactivate", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PPIC]))])
def deactivate_material(material_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    m = db.query(Material).filter(Material.material_id == material_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Material tidak ditemukan.")
    m.is_active = False
    log_audit(db, "MATERIAL", material_id, "DEACTIVATE", user.user_id, {"is_active": True}, {"is_active": False})
    db.commit()
    return {"material_id": material_id, "is_active": False}


# --- Suppliers (sensitive: restricted to Purchasing, Manajemen, Admin) ---
@router.get("/suppliers", dependencies=[Depends(require_roles(SUPPLIER_VISIBLE_ROLES))])
def list_suppliers(db: Session = Depends(get_db)):
    rows = db.query(Supplier).order_by(Supplier.supplier_id).all()
    out = []
    for s in rows:
        evals = db.query(SupplierEvaluation).filter(SupplierEvaluation.supplier_id == s.supplier_id).all()
        avg_q = round(sum(to_float(e.nilai_kualitas) for e in evals) / len(evals), 1) if evals else to_float(s.rating_kualitas)
        avg_t = round(sum(to_float(e.nilai_ketepatan) for e in evals) / len(evals), 1) if evals else to_float(s.rating_ketepatan)
        avg_h = round(sum(to_float(e.nilai_harga) for e in evals) / len(evals), 1) if evals else 85.0
        mats = db.query(SupplierMaterial).filter(SupplierMaterial.supplier_id == s.supplier_id).all()
        out.append({
            "supplier_id": s.supplier_id,
            "nama_supplier": s.nama_supplier,
            "alamat": s.alamat,
            "kontak": s.kontak,
            "telepon": s.telepon,
            "email": s.email,
            "status": s.status,
            "is_active": s.is_active,
            "lead_time_rata": s.lead_time_rata,
            "rating_kualitas": avg_q,
            "rating_ketepatan": avg_t,
            "rating_harga": avg_h,
            "materials": [{"material_id": sm.material_id, "lead_time": sm.lead_time, "harga_referensi": to_float(sm.harga_referensi)} for sm in mats],
        })
    return out


@router.post("/suppliers", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING]))])
def create_supplier(payload: SupplierIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if db.query(Supplier).filter(Supplier.supplier_id == payload.supplier_id).first():
        raise HTTPException(status_code=409, detail="Supplier ID sudah ada.")
    s = Supplier(**payload.model_dump())
    db.add(s)
    log_audit(db, "SUPPLIER", s.supplier_id, "CREATE", user.user_id, None, payload.model_dump())
    db.commit()
    return payload.model_dump()


@router.post("/suppliers/{supplier_id}/deactivate", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING]))])
def deactivate_supplier(supplier_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    s = db.query(Supplier).filter(Supplier.supplier_id == supplier_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Supplier tidak ditemukan.")
    s.is_active = False
    s.status = "Inactive"
    log_audit(db, "SUPPLIER", supplier_id, "DEACTIVATE", user.user_id, {"is_active": True}, {"is_active": False})
    db.commit()
    return {"supplier_id": supplier_id, "is_active": False, "status": "Inactive"}


@router.get("/suppliers/{supplier_id}/evaluations", dependencies=[Depends(require_roles(SUPPLIER_VISIBLE_ROLES))])
def supplier_evaluations(supplier_id: str, db: Session = Depends(get_db)):
    rows = db.query(SupplierEvaluation).filter(SupplierEvaluation.supplier_id == supplier_id).order_by(SupplierEvaluation.evaluation_id.desc()).all()
    return [
        {
            "evaluation_id": e.evaluation_id,
            "po_id": e.po_id,
            "tanggal": str(e.tanggal),
            "nilai_harga": to_float(e.nilai_harga),
            "nilai_kualitas": to_float(e.nilai_kualitas),
            "nilai_ketepatan": to_float(e.nilai_ketepatan),
            "catatan": e.catatan,
        }
        for e in rows
    ]


# --- BOM ---
@router.get("/boms")
def list_boms(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    rows = db.query(BOM).all()
    return [
        {
            "bom_id": b.bom_id,
            "product_id": b.product_id,
            "product_name": b.product.nama_material if b.product else b.product_id,
            "versi": b.versi,
            "family_template": b.family_template,
            "routing_info": b.routing_info,
            "is_temporary": b.is_temporary,
            "status": b.status,
            "details": [
                {
                    "bom_detail_id": d.bom_detail_id,
                    "material_id": d.material_id,
                    "material_name": d.material.nama_material if d.material else d.material_id,
                    "quantity": to_float(d.quantity),
                    "berat": to_float(d.berat),
                    "catatan": d.catatan,
                }
                for d in b.details
            ],
        }
        for b in rows
    ]


@router.post("/boms", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PPIC]))])
def create_bom(payload: BOMIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if db.query(BOM).filter(BOM.bom_id == payload.bom_id).first():
        raise HTTPException(status_code=409, detail="BOM ID sudah ada.")
    b = BOM(
        bom_id=payload.bom_id,
        product_id=payload.product_id,
        versi=payload.versi,
        family_template=payload.family_template,
        routing_info=payload.routing_info,
        is_temporary=payload.is_temporary,
        status=payload.status,
    )
    db.add(b)
    db.flush()
    for d in payload.details:
        db.add(BOMDetail(bom_id=b.bom_id, **d.model_dump()))
    log_audit(db, "BOM", b.bom_id, "CREATE", user.user_id, None, payload.model_dump())
    db.commit()
    return {"bom_id": b.bom_id}
