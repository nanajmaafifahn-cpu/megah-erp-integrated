from datetime import date
from pathlib import Path
import shutil
import uuid
from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.rbac import (
    ROLE_ADMIN,
    ROLE_FINANCE,
    ROLE_MANAGEMENT,
    ROLE_PPIC,
    ROLE_PRODUCTION,
    ROLE_PURCHASING,
    ROLE_WAREHOUSE,
    get_current_user,
    require_roles,
)
from app.models import (
    GoodsReceipt,
    Inventory,
    InventoryTransaction,
    InvoiceVerification,
    LotSerial,
    NCRReport,
    PurchaseOrder,
    User,
)
from app.repositories.common import get_config_value, log_audit, next_doc_number, to_float
from app.services import warehouse_service as svc

router = APIRouter(prefix="/api", tags=["Warehouse, Monitoring, Dashboard & Invoice"])


class GRDetailIn(BaseModel):
    po_detail_id: int
    quantity: float
    berat: float | None = None


class GRIn(BaseModel):
    po_id: str
    warehouse_id: str
    tanggal_terima: date | None = None
    over_receipt_approved: bool = False
    spk_number: str | None = None
    catatan: str = ""
    details: list[GRDetailIn]


class GRPostIn(BaseModel):
    qi_exception_approved: bool = False


class SPKIssueIn(BaseModel):
    material_id: str
    warehouse_id: str
    quantity: float
    berat: float = 0
    spk_number: str


class NCRUpdateIn(BaseModel):
    status: str
    tindak_lanjut: str | None = None


class InvoiceIn(BaseModel):
    nomor_invoice_supplier: str
    po_id: str
    gr_id: str | None = None
    tanggal_invoice: date | None = None
    nilai_invoice: float
    catatan: str = ""


# --- Goods Receipt ---
def _gr_dict(gr: GoodsReceipt) -> dict:
    return {
        "gr_id": gr.gr_id,
        "po_id": gr.po_id,
        "warehouse_id": gr.warehouse_id,
        "warehouse_name": gr.warehouse.nama_gudang if gr.warehouse else gr.warehouse_id,
        "tanggal_terima": str(gr.tanggal_terima),
        "status": gr.status,
        "over_receipt_approved": gr.over_receipt_approved,
        "qi_exception_approved": gr.qi_exception_approved,
        "spk_number": gr.spk_number,
        "catatan": gr.catatan,
        "details": [
            {
                "gr_detail_id": d.gr_detail_id,
                "po_detail_id": d.po_detail_id,
                "material_id": d.material_id,
                "material_name": d.material.nama_material if d.material else d.material_id,
                "quantity": to_float(d.quantity),
                "berat": to_float(d.berat),
                "lot_number": d.lot_number,
                "serial_number": d.serial_number,
            }
            for d in gr.details
        ],
        "inspections": [
            {
                "inspection_id": qi.inspection_id,
                "hasil_pemeriksaan": qi.hasil_pemeriksaan,
                "status": qi.status,
                "catatan": qi.catatan,
                "foto_path": qi.foto_path,
                "waktu": qi.waktu.isoformat(),
            }
            for qi in gr.inspections
        ],
    }


@router.get("/grs")
def list_grs(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    return [_gr_dict(g) for g in db.query(GoodsReceipt).order_by(GoodsReceipt.created_at.desc()).all()]


@router.post("/grs", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_WAREHOUSE]))])
def api_create_gr(payload: GRIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return _gr_dict(svc.create_gr(db, payload.model_dump(), user))


@router.post("/grs/{gr_id}/inspect", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_WAREHOUSE]))])
async def api_inspect_gr(
    gr_id: str,
    hasil_pemeriksaan: str = Form(...),
    catatan: str = Form(""),
    tindak_lanjut: str = Form("Retur"),
    foto: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    foto_url = None
    if foto and foto.filename:
        ext = Path(foto.filename).suffix.lower()
        if ext not in {".png", ".jpg", ".jpeg", ".webp"}:
            raise HTTPException(status_code=400, detail="Format foto QI harus PNG, JPG, JPEG, atau WEBP.")
        fname = f"{gr_id}-{uuid.uuid4().hex[:8]}{ext}"
        dest = Path(settings.UPLOAD_DIR, "qi", fname)
        with dest.open("wb") as f:
            shutil.copyfileobj(foto.file, f)
        foto_url = f"/uploads/qi/{fname}"
    qi = svc.inspect_gr(db, gr_id, hasil_pemeriksaan, catatan, foto_url, tindak_lanjut, user)
    return {
        "inspection_id": qi.inspection_id,
        "gr_id": qi.gr_id,
        "hasil_pemeriksaan": qi.hasil_pemeriksaan,
        "catatan": qi.catatan,
        "foto_path": qi.foto_path,
    }


@router.post("/grs/{gr_id}/post", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_WAREHOUSE]))])
def api_post_gr(gr_id: str, payload: GRPostIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return _gr_dict(svc.post_gr(db, gr_id, payload.qi_exception_approved, user))


@router.get("/ncrs")
def list_ncrs(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    return [
        {
            "ncr_id": n.ncr_id,
            "gr_id": n.gr_id,
            "inspection_id": n.inspection_id,
            "deskripsi": n.deskripsi,
            "tindak_lanjut": n.tindak_lanjut,
            "status": n.status,
            "created_at": n.created_at.isoformat(),
        }
        for n in db.query(NCRReport).order_by(NCRReport.ncr_id.desc()).all()
    ]


@router.put("/ncrs/{ncr_id}", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING, ROLE_WAREHOUSE]))])
def update_ncr(ncr_id: int, payload: NCRUpdateIn, db: Session = Depends(get_db)):
    n = db.query(NCRReport).filter(NCRReport.ncr_id == ncr_id).first()
    if not n:
        raise HTTPException(status_code=404, detail="NCR tidak ditemukan.")
    n.status = payload.status
    if payload.tindak_lanjut:
        n.tindak_lanjut = payload.tindak_lanjut
    db.commit()
    return {"ncr_id": n.ncr_id, "status": n.status, "tindak_lanjut": n.tindak_lanjut}


# --- Inventory, Lot, Serial, SPK & Barcode ---
@router.get("/inventory")
def list_inventory(warehouse_id: str | None = None, tipe_gudang: str | None = None, db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    rows = db.query(Inventory).all()
    out = []
    for inv in rows:
        if warehouse_id and inv.warehouse_id != warehouse_id:
            continue
        if tipe_gudang and inv.warehouse and inv.warehouse.tipe_gudang != tipe_gudang:
            continue
        out.append({
            "inventory_id": inv.inventory_id,
            "material_id": inv.material_id,
            "material_name": inv.material.nama_material if inv.material else inv.material_id,
            "kategori": inv.material.kategori if inv.material else "",
            "family": inv.material.family if inv.material else "",
            "kadar": inv.material.kadar if inv.material else None,
            "barcode": inv.material.barcode if inv.material else "",
            "warehouse_id": inv.warehouse_id,
            "warehouse_name": inv.warehouse.nama_gudang if inv.warehouse else inv.warehouse_id,
            "tipe_gudang": inv.warehouse.tipe_gudang if inv.warehouse else "",
            "stock": to_float(inv.stock),
            "uom_jumlah": inv.material.uom_jumlah_id if inv.material else "",
            "stock_berat": to_float(inv.stock_berat),
            "uom_berat": inv.material.uom_berat_id if inv.material else "",
            "min_stock": to_float(inv.material.min_stock) if inv.material else 0,
        })
    return out


@router.get("/inventory/transactions")
def list_inv_transactions(material_id: str | None = None, spk_number: str | None = None, db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    q = db.query(InventoryTransaction)
    if spk_number:
        q = q.filter(InventoryTransaction.spk_number == spk_number)
    rows = q.order_by(InventoryTransaction.inventory_trx_id.desc()).limit(200).all()
    out = []
    for t in rows:
        if material_id and t.inventory and t.inventory.material_id != material_id:
            continue
        out.append({
            "inventory_trx_id": t.inventory_trx_id,
            "material_id": t.inventory.material_id if t.inventory else "",
            "warehouse_id": t.inventory.warehouse_id if t.inventory else "",
            "jenis_transaksi": t.jenis_transaksi,
            "quantity": to_float(t.quantity),
            "berat": to_float(t.berat),
            "spk_number": t.spk_number,
            "referensi": t.referensi,
            "tanggal": t.tanggal.isoformat(),
        })
    return out


@router.get("/inventory/lot-serials")
def list_lot_serials(query: str | None = None, spk_number: str | None = None, db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    q = db.query(LotSerial)
    if query:
        like = f"%{query}%"
        q = q.filter((LotSerial.lot_number.ilike(like)) | (LotSerial.serial_number.ilike(like)) | (LotSerial.material_id.ilike(like)))
    if spk_number:
        q = q.filter(LotSerial.spk_number == spk_number)
    rows = q.order_by(LotSerial.lot_serial_id.desc()).limit(200).all()
    return [
        {
            "lot_serial_id": ls.lot_serial_id,
            "material_id": ls.material_id,
            "material_name": ls.material.nama_material if ls.material else ls.material_id,
            "warehouse_id": ls.warehouse_id,
            "lot_number": ls.lot_number,
            "serial_number": ls.serial_number,
            "quantity": to_float(ls.quantity),
            "berat": to_float(ls.berat),
            "spk_number": ls.spk_number,
            "status": ls.status,
            "created_at": ls.created_at.isoformat(),
        }
        for ls in rows
    ]


@router.post("/inventory/issue-spk", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_WAREHOUSE, ROLE_PRODUCTION]))])
def api_issue_spk(payload: SPKIssueIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    inv = svc.issue_stock_to_spk(db, payload.material_id, payload.warehouse_id, payload.quantity, payload.berat, payload.spk_number, user)
    return {"inventory_id": inv.inventory_id, "material_id": inv.material_id, "stock": to_float(inv.stock), "stock_berat": to_float(inv.stock_berat)}


@router.get("/barcode/{code}.svg")
def api_barcode_svg(code: str):
    svg = svc.generate_barcode_svg(code)
    return Response(content=svg, media_type="image/svg+xml")


# --- PO Monitoring ---
@router.get("/monitoring/pos")
def api_po_monitoring(status: str | None = None, supplier_id: str | None = None, db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    return svc.get_po_monitoring(db, status, supplier_id)


@router.post("/monitoring/check-deadlines", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING, ROLE_MANAGEMENT, ROLE_WAREHOUSE]))])
def api_check_deadlines(db: Session = Depends(get_db)):
    created = svc.check_and_create_deadline_notifications(db)
    return {"notifications_created": len(created), "items": [{"id": n.notification_id, "tipe": n.tipe, "judul": n.judul} for n in created]}


# --- Dashboard & Reports ---
@router.get("/dashboard")
def api_dashboard(
    start_date: date | None = None,
    end_date: date | None = None,
    supplier_id: str | None = None,
    departemen: str | None = None,
    material_id: str | None = None,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    return svc.get_dashboard_data(db, start_date, end_date, supplier_id, departemen, material_id)


@router.get("/reports/export/csv")
def api_export_csv(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    csv_data = svc.export_po_report_csv(db)
    return Response(content=csv_data, media_type="text/csv", headers={"Content-Disposition": 'attachment; filename="laporan-procurement-po.csv"'})


@router.get("/reports/export/pdf")
def api_export_pdf(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    pdf_data = svc.export_po_report_pdf(db)
    return Response(content=pdf_data, media_type="application/pdf", headers={"Content-Disposition": 'attachment; filename="laporan-procurement-po.pdf"'})


# --- Optional Module: Invoice Verification (NO payment execution) ---
def _ensure_invoice_module_enabled(db: Session):
    if get_config_value(db, "enable_invoice_verification", "true").lower() != "true":
        raise HTTPException(status_code=403, detail="Modul opsional Verifikasi Invoice sedang dinonaktifkan di konfigurasi.")


@router.get("/invoices", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_FINANCE, ROLE_MANAGEMENT]))])
def list_invoices(db: Session = Depends(get_db)):
    _ensure_invoice_module_enabled(db)
    rows = db.query(InvoiceVerification).order_by(InvoiceVerification.created_at.desc()).all()
    return [
        {
            "invoice_id": i.invoice_id,
            "nomor_invoice_supplier": i.nomor_invoice_supplier,
            "po_id": i.po_id,
            "gr_id": i.gr_id,
            "tanggal_invoice": str(i.tanggal_invoice),
            "nilai_invoice": to_float(i.nilai_invoice),
            "status": i.status,
            "catatan": i.catatan,
        }
        for i in rows
    ]


@router.post("/invoices", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_FINANCE]))])
def create_invoice(payload: InvoiceIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    _ensure_invoice_module_enabled(db)
    po = db.query(PurchaseOrder).filter(PurchaseOrder.po_id == payload.po_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="PO tidak ditemukan.")
    matched = abs(payload.nilai_invoice - to_float(po.total_nilai)) < 1.0 and bool(payload.gr_id)
    inv_id = next_doc_number(db, "INVF")
    inv = InvoiceVerification(
        invoice_id=inv_id,
        nomor_invoice_supplier=payload.nomor_invoice_supplier,
        po_id=payload.po_id,
        gr_id=payload.gr_id,
        tanggal_invoice=payload.tanggal_invoice or date.today(),
        nilai_invoice=payload.nilai_invoice,
        status="Matched" if matched else "Discrepancy",
        catatan=payload.catatan,
        created_by_user_id=user.user_id,
    )
    db.add(inv)
    log_audit(db, "INVOICE", inv_id, "VERIFY", user.user_id, None, {"po_id": payload.po_id, "status": inv.status})
    db.commit()
    return {"invoice_id": inv.invoice_id, "status": inv.status, "nilai_invoice": to_float(inv.nilai_invoice)}
