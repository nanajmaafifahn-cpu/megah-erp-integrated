from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rbac import (
    ROLE_ADMIN,
    ROLE_MANAGEMENT,
    ROLE_PPIC,
    ROLE_PRODUCTION,
    ROLE_PURCHASING,
    ROLE_WAREHOUSE,
    can_view_price,
    get_current_user,
    require_roles,
)
from app.models import (
    DocumentApproval,
    EmailLog,
    MaterialRequest,
    MRPResult,
    ProductionPlan,
    PurchaseOrder,
    PurchaseRequisition,
    RFQ,
    RFQDetail,
    User,
)
from app.repositories.common import to_float
from app.services import procurement_service as svc

router = APIRouter(prefix="/api", tags=["Procurement (MRP, MR, PR, RFQ, PO)"])


# --- Schemas ---
class ProductionPlanIn(BaseModel):
    plan_id: str
    source_type: str = "ProductionPlan"
    spk_number: str | None = None
    product_id: str
    quantity: float
    tanggal_rencana: date | None = None


class MRPRunIn(BaseModel):
    plan_ids: list[str] | None = None


class MRDetailIn(BaseModel):
    material_id: str
    quantity: float
    uom_id: str | None = None
    catatan: str = ""


class MRIn(BaseModel):
    mrp_id: str | None = None
    departemen: str | None = None
    tujuan_penggunaan: str = ""
    spk_number: str | None = None
    tanggal_kebutuhan: date | None = None
    allow_duplicate: bool = False
    details: list[MRDetailIn]


class PRDetailIn(BaseModel):
    material_id: str
    quantity: float
    estimasi_harga: float | None = None
    tanggal_dibutuhkan: date | None = None


class PRIn(BaseModel):
    mr_id: str | None = None
    departemen: str | None = None
    tanggal_dibutuhkan: date | None = None
    catatan: str = ""
    details: list[PRDetailIn]


class DecisionIn(BaseModel):
    catatan: str = ""


class RFQCreateIn(BaseModel):
    pr_id: str
    supplier_ids: list[str]
    deadline_penawaran: date | None = None


class RFQQuoteItem(BaseModel):
    material_id: str
    harga_penawaran: float


class RFQQuoteIn(BaseModel):
    lead_time_hari: int | None = None
    skor_kualitas: float | None = None
    items: list[RFQQuoteItem]


class POFromPRIn(BaseModel):
    pr_id: str
    supplier_id: str
    rfq_id: str | None = None
    tanggal_kirim: date | None = None
    catatan: str = ""


class POReviseDetailIn(BaseModel):
    po_detail_id: int
    quantity: float | None = None
    harga: float | None = None


class POReviseIn(BaseModel):
    tanggal_kirim: date | None = None
    alasan: str = "Revisi PO"
    details: list[POReviseDetailIn] | None = None


class SendEmailIn(BaseModel):
    recipient: str | None = None


# --- Production Plans / Sales Orders ---
@router.get("/production-plans")
def list_plans(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    rows = db.query(ProductionPlan).order_by(ProductionPlan.tanggal_rencana).all()
    return [
        {
            "plan_id": p.plan_id,
            "source_type": p.source_type,
            "spk_number": p.spk_number,
            "product_id": p.product_id,
            "product_name": p.product.nama_material if p.product else p.product_id,
            "quantity": to_float(p.quantity),
            "tanggal_rencana": str(p.tanggal_rencana),
            "status": p.status,
        }
        for p in rows
    ]


@router.post("/production-plans", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PPIC]))])
def create_plan(payload: ProductionPlanIn, db: Session = Depends(get_db)):
    p = ProductionPlan(
        plan_id=payload.plan_id,
        source_type=payload.source_type,
        spk_number=payload.spk_number,
        product_id=payload.product_id,
        quantity=payload.quantity,
        tanggal_rencana=payload.tanggal_rencana or date.today(),
    )
    db.add(p)
    db.commit()
    return {"plan_id": p.plan_id}


# --- MRP ---
@router.post("/mrp/run", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PPIC, ROLE_MANAGEMENT]))])
def api_run_mrp(payload: MRPRunIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    res = svc.run_mrp(db, payload.plan_ids, user)
    return {
        "run_batch": res["run_batch"],
        "shortages": res["shortages"],
        "total_items": res["total_items"],
        "results": [
            {
                "mrp_id": r.mrp_id,
                "run_batch": r.run_batch,
                "material_id": r.material_id,
                "material_name": r.material.nama_material if r.material else r.material_id,
                "kebutuhan_kotor": to_float(r.kebutuhan_kotor),
                "stok_tersedia": to_float(r.stok_tersedia),
                "po_open": to_float(r.po_open),
                "total_kebutuhan": to_float(r.total_kebutuhan),
                "usulan_pembelian": r.usulan_pembelian,
                "tanggal_perhitungan": r.tanggal_perhitungan.isoformat(),
            }
            for r in res["results"]
        ],
    }


@router.get("/mrp/results")
def list_mrp_results(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    rows = db.query(MRPResult).order_by(MRPResult.tanggal_perhitungan.desc()).all()
    return [
        {
            "mrp_id": r.mrp_id,
            "run_batch": r.run_batch,
            "plan_id": r.plan_id,
            "material_id": r.material_id,
            "material_name": r.material.nama_material if r.material else r.material_id,
            "kebutuhan_kotor": to_float(r.kebutuhan_kotor),
            "stok_tersedia": to_float(r.stok_tersedia),
            "po_open": to_float(r.po_open),
            "total_kebutuhan": to_float(r.total_kebutuhan),
            "usulan_pembelian": r.usulan_pembelian,
            "tanggal_perhitungan": r.tanggal_perhitungan.isoformat(),
        }
        for r in rows
    ]


# --- Material Requests ---
def _mr_dict(m: MaterialRequest) -> dict:
    return {
        "mr_id": m.mr_id,
        "mrp_id": m.mrp_id,
        "employee_id": m.employee_id,
        "employee_name": m.employee.nama if m.employee else m.employee_id,
        "departemen": m.departemen,
        "tujuan_penggunaan": m.tujuan_penggunaan,
        "spk_number": m.spk_number,
        "tanggal": str(m.tanggal),
        "tanggal_kebutuhan": str(m.tanggal_kebutuhan),
        "status": m.status,
        "stok_cukup": m.stok_cukup,
        "details": [
            {
                "mr_detail_id": d.mr_detail_id,
                "material_id": d.material_id,
                "material_name": d.material.nama_material if d.material else d.material_id,
                "quantity": to_float(d.quantity),
                "uom_id": d.uom_id,
                "stok_saat_cek": to_float(d.stok_saat_cek),
                "catatan": d.catatan,
            }
            for d in m.details
        ],
    }


@router.get("/mrs")
def list_mrs(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    return [_mr_dict(m) for m in db.query(MaterialRequest).order_by(MaterialRequest.created_at.desc()).all()]


@router.post("/mrs", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PPIC, ROLE_PRODUCTION, ROLE_WAREHOUSE, ROLE_MANAGEMENT]))])
def api_create_mr(payload: MRIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return _mr_dict(svc.create_mr(db, payload.model_dump(), user))


@router.post("/mrs/{mr_id}/convert-to-pr", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PPIC, ROLE_PURCHASING]))])
def api_convert_mr(mr_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    pr = svc.convert_mr_to_pr(db, mr_id, user)
    return _pr_dict(pr, db, can_view_price(user.role))


# --- Purchase Requisitions ---
def _pr_dict(pr: PurchaseRequisition, db: Session, show_price: bool) -> dict:
    approvals = db.query(DocumentApproval).filter(DocumentApproval.doc_type == "PR", DocumentApproval.doc_id == pr.pr_id).order_by(DocumentApproval.approval_id.asc()).all()
    return {
        "pr_id": pr.pr_id,
        "mr_id": pr.mr_id,
        "employee_id": pr.employee_id,
        "departemen": pr.departemen,
        "tanggal": str(pr.tanggal),
        "tanggal_dibutuhkan": str(pr.tanggal_dibutuhkan),
        "total_estimasi": to_float(pr.total_estimasi) if show_price else None,
        "total_qty": to_float(pr.total_qty),
        "required_levels": pr.required_levels,
        "current_level": pr.current_level,
        "status": pr.status,
        "catatan": pr.catatan,
        "created_by_user_id": pr.created_by_user_id,
        "details": [
            {
                "pr_detail_id": d.pr_detail_id,
                "material_id": d.material_id,
                "material_name": d.material.nama_material if d.material else d.material_id,
                "quantity": to_float(d.quantity),
                "estimasi_harga": to_float(d.estimasi_harga) if show_price else None,
                "subtotal": to_float(d.subtotal) if show_price else None,
                "tanggal_dibutuhkan": str(d.tanggal_dibutuhkan) if d.tanggal_dibutuhkan else None,
            }
            for d in pr.details
        ],
        "approvals": [
            {"level": a.level, "action": a.action, "approver": a.approver.username if a.approver else "-", "catatan": a.catatan, "waktu": a.waktu.isoformat()}
            for a in approvals
        ],
    }


@router.get("/prs")
def list_prs(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    show_price = can_view_price(user.role)
    return [_pr_dict(p, db, show_price) for p in db.query(PurchaseRequisition).order_by(PurchaseRequisition.created_at.desc()).all()]


@router.post("/prs", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PPIC, ROLE_PURCHASING, ROLE_MANAGEMENT]))])
def api_create_pr(payload: PRIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return _pr_dict(svc.create_pr(db, payload.model_dump(), user), db, can_view_price(user.role))


@router.post("/prs/{pr_id}/submit", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PPIC, ROLE_PURCHASING, ROLE_MANAGEMENT]))])
def api_submit_pr(pr_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return _pr_dict(svc.submit_pr(db, pr_id, user), db, can_view_price(user.role))


@router.post("/prs/{pr_id}/approve", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING, ROLE_MANAGEMENT]))])
def api_approve_pr(pr_id: str, payload: DecisionIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return _pr_dict(svc.decide_pr(db, pr_id, "Approved", payload.catatan, user), db, can_view_price(user.role))


@router.post("/prs/{pr_id}/reject", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING, ROLE_MANAGEMENT]))])
def api_reject_pr(pr_id: str, payload: DecisionIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return _pr_dict(svc.decide_pr(db, pr_id, "Rejected", payload.catatan, user), db, can_view_price(user.role))


# --- RFQ ---
def _rfq_dict(r: RFQ) -> dict:
    return {
        "rfq_id": r.rfq_id,
        "pr_id": r.pr_id,
        "supplier_id": r.supplier_id,
        "supplier_name": r.supplier.nama_supplier if r.supplier else r.supplier_id,
        "tanggal": str(r.tanggal),
        "deadline_penawaran": str(r.deadline_penawaran) if r.deadline_penawaran else None,
        "lead_time_hari": r.lead_time_hari,
        "skor_kualitas": to_float(r.skor_kualitas),
        "skor_total": to_float(r.skor_total) if r.skor_total is not None else None,
        "status": r.status,
        "catatan_keputusan": r.catatan_keputusan,
        "details": [
            {
                "rfq_detail_id": d.rfq_detail_id,
                "material_id": d.material_id,
                "material_name": d.material.nama_material if d.material else d.material_id,
                "quantity": to_float(d.quantity),
                "harga_penawaran": to_float(d.harga_penawaran),
            }
            for d in r.details
        ],
    }


@router.get("/rfqs", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING, ROLE_MANAGEMENT]))])
def list_rfqs(pr_id: str | None = None, db: Session = Depends(get_db)):
    q = db.query(RFQ)
    if pr_id:
        q = q.filter(RFQ.pr_id == pr_id)
    return [_rfq_dict(r) for r in q.order_by(RFQ.rfq_id.desc()).all()]


@router.post("/rfqs", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING]))])
def api_create_rfqs(payload: RFQCreateIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return [_rfq_dict(r) for r in svc.create_rfqs_from_pr(db, payload.pr_id, payload.supplier_ids, payload.deadline_penawaran, user)]


@router.put("/rfqs/{rfq_id}/quotes", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING]))])
def api_quote_rfq(rfq_id: str, payload: RFQQuoteIn, db: Session = Depends(get_db)):
    rfq = db.query(RFQ).filter(RFQ.rfq_id == rfq_id).first()
    if not rfq:
        raise HTTPException(status_code=404, detail="RFQ tidak ditemukan.")
    if payload.lead_time_hari is not None:
        rfq.lead_time_hari = payload.lead_time_hari
    if payload.skor_kualitas is not None:
        rfq.skor_kualitas = payload.skor_kualitas
    price_map = {i.material_id: i.harga_penawaran for i in payload.items}
    for d in rfq.details:
        if d.material_id in price_map:
            d.harga_penawaran = price_map[d.material_id]
    rfq.status = "Quoted"
    db.commit()
    db.refresh(rfq)
    return _rfq_dict(rfq)


@router.get("/rfqs/compare/{pr_id}", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING, ROLE_MANAGEMENT]))])
def api_compare_rfqs(pr_id: str, db: Session = Depends(get_db)):
    return svc.compare_rfqs(db, pr_id)


@router.post("/rfqs/{rfq_id}/award", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING, ROLE_MANAGEMENT]))])
def api_award_rfq(rfq_id: str, payload: DecisionIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return _rfq_dict(svc.award_rfq(db, rfq_id, payload.catatan, user))


# --- Purchase Orders ---
def _po_dict(po: PurchaseOrder, show_price: bool) -> dict:
    return {
        "po_id": po.po_id,
        "supplier_id": po.supplier_id,
        "supplier_name": po.supplier.nama_supplier if po.supplier else po.supplier_id,
        "pr_id": po.pr_id,
        "rfq_id": po.rfq_id,
        "tanggal": str(po.tanggal),
        "tanggal_kirim": str(po.tanggal_kirim),
        "total_nilai": to_float(po.total_nilai) if show_price else None,
        "revisi_ke": po.revisi_ke,
        "required_levels": po.required_levels,
        "current_level": po.current_level,
        "status": po.status,
        "catatan": po.catatan,
        "details": [
            {
                "po_detail_id": d.po_detail_id,
                "material_id": d.material_id,
                "material_name": d.material.nama_material if d.material else d.material_id,
                "quantity": to_float(d.quantity),
                "qty_dikirim": to_float(d.qty_dikirim),
                "qty_diterima": to_float(d.qty_diterima),
                "sisa_pesanan": max(0.0, to_float(d.quantity) - to_float(d.qty_diterima)),
                "harga": to_float(d.harga) if show_price else None,
                "spesifikasi": d.spesifikasi,
            }
            for d in po.details
        ],
        "revisions": [
            {"revisi_ke": rev.revisi_ke, "alasan": rev.alasan, "waktu": rev.waktu.isoformat(), "sebelum": rev.snapshot_sebelum, "sesudah": rev.snapshot_sesudah}
            for rev in po.revisions
        ],
    }


@router.get("/pos")
def list_pos(status: str | None = None, supplier_id: str | None = None, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    q = db.query(PurchaseOrder)
    if status:
        q = q.filter(PurchaseOrder.status == status)
    if supplier_id:
        q = q.filter(PurchaseOrder.supplier_id == supplier_id)
    show_price = can_view_price(user.role)
    return [_po_dict(po, show_price) for po in q.order_by(PurchaseOrder.created_at.desc()).all()]


@router.get("/pos/{po_id}")
def get_po(po_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    po = db.query(PurchaseOrder).filter(PurchaseOrder.po_id == po_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="PO tidak ditemukan.")
    return _po_dict(po, can_view_price(user.role))


@router.post("/pos/from-pr", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING]))])
def api_create_po_from_pr(payload: POFromPRIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    po = svc.create_po_from_pr(db, payload.pr_id, payload.supplier_id, payload.tanggal_kirim, payload.rfq_id, payload.catatan, user)
    return _po_dict(po, can_view_price(user.role))


@router.put("/pos/{po_id}", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING]))])
def api_revise_po(po_id: str, payload: POReviseIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    po = svc.revise_po(db, po_id, payload.model_dump(exclude_none=True), payload.alasan, user)
    return _po_dict(po, can_view_price(user.role))


@router.post("/pos/{po_id}/approve", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING, ROLE_MANAGEMENT]))])
def api_approve_po(po_id: str, payload: DecisionIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return _po_dict(svc.approve_po(db, po_id, "Approved", payload.catatan, user), can_view_price(user.role))


@router.post("/pos/{po_id}/release", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING, ROLE_MANAGEMENT]))])
def api_release_po(po_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return _po_dict(svc.release_po(db, po_id, user), can_view_price(user.role))


@router.get("/pos/{po_id}/pdf", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING, ROLE_MANAGEMENT, ROLE_WAREHOUSE]))])
def api_po_pdf(po_id: str, db: Session = Depends(get_db)):
    data = svc.generate_po_pdf(db, po_id)
    return Response(content=data, media_type="application/pdf", headers={"Content-Disposition": f'inline; filename="{po_id}.pdf"'})


@router.post("/pos/{po_id}/send-email", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING]))])
def api_send_po_email(po_id: str, payload: SendEmailIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    log = svc.send_po_email(db, po_id, payload.recipient, user)
    return {"email_id": log.email_id, "recipient": log.recipient, "status": log.status, "sent_at": log.sent_at.isoformat()}


@router.get("/email-logs", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_PURCHASING, ROLE_MANAGEMENT]))])
def list_email_logs(db: Session = Depends(get_db)):
    return [
        {"email_id": e.email_id, "recipient": e.recipient, "subject": e.subject, "entity_id": e.entity_id, "status": e.status, "sent_at": e.sent_at.isoformat()}
        for e in db.query(EmailLog).order_by(EmailLog.email_id.desc()).limit(50).all()
    ]
