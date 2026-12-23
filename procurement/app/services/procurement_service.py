from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import smtplib
from email.message import EmailMessage
from fpdf import FPDF
from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.events import broker
from app.models import (
    ApprovalRule,
    BOM,
    DocumentApproval,
    EmailLog,
    Inventory,
    Material,
    MaterialRequest,
    MRDetail,
    MRPResult,
    Notification,
    PODetail,
    PORevision,
    PRDetail,
    ProductionPlan,
    PurchaseOrder,
    PurchaseRequisition,
    RFQ,
    RFQDetail,
    Supplier,
    User,
)
from app.repositories.common import get_config_value, log_audit, next_doc_number, to_float


# ---------------------------------------------------------------------------
# Approval Rules Helper
# ---------------------------------------------------------------------------
def compute_required_approval_levels(db: Session, doc_type: str, total_value: float, total_qty: float = 0) -> int:
    rules = (
        db.query(ApprovalRule)
        .filter(ApprovalRule.doc_type == doc_type, ApprovalRule.is_active.is_(True))
        .order_by(ApprovalRule.level.asc())
        .all()
    )
    if not rules:
        return 1
    max_level = 1
    for r in rules:
        min_v = to_float(r.min_value)
        max_v = to_float(r.max_value) if r.max_value is not None else float("inf")
        min_q = to_float(r.min_qty)
        if total_value >= min_v and total_value <= max_v and total_qty >= min_q:
            max_level = max(max_level, r.level)
        elif total_value >= min_v and total_qty >= min_q:
            max_level = max(max_level, r.level)
    return max_level


def _get_total_available_stock(db: Session, material_id: str) -> float:
    val = db.query(func.coalesce(func.sum(Inventory.stock), 0)).filter(Inventory.material_id == material_id).scalar()
    return to_float(val)


def _get_open_po_qty(db: Session, material_id: str) -> float:
    open_statuses = ["Draft", "Pending Approval", "Approved", "Released", "Partially Received"]
    rows = (
        db.query(PODetail.quantity, PODetail.qty_diterima)
        .join(PurchaseOrder, PurchaseOrder.po_id == PODetail.po_id)
        .filter(PODetail.material_id == material_id, PurchaseOrder.status.in_(open_statuses))
        .all()
    )
    return sum(max(0.0, to_float(q) - to_float(r)) for q, r in rows)


# ---------------------------------------------------------------------------
# A. MRP Engine (multi-level BOM explosion)
# ---------------------------------------------------------------------------
def _explode_bom(db: Session, product_id: str, required_qty: float, accum: dict[str, float], depth: int = 0) -> None:
    if depth > 6:
        return
    bom = (
        db.query(BOM)
        .filter(BOM.product_id == product_id, BOM.is_active.is_(True), BOM.status == "Active")
        .order_by(BOM.bom_id.desc())
        .first()
    )
    if not bom:
        return
    for d in bom.details:
        gross = required_qty * to_float(d.quantity)
        accum[d.material_id] = accum.get(d.material_id, 0.0) + gross
        # Check if component itself has a sub-BOM (multi-level)
        sub_bom = (
            db.query(BOM)
            .filter(BOM.product_id == d.material_id, BOM.is_active.is_(True), BOM.status == "Active")
            .first()
        )
        if sub_bom:
            stock_sc = _get_total_available_stock(db, d.material_id)
            open_sc = _get_open_po_qty(db, d.material_id)
            net_sc = max(0.0, gross - stock_sc - open_sc)
            if net_sc > 0:
                _explode_bom(db, d.material_id, net_sc, accum, depth + 1)


def run_mrp(db: Session, plan_ids: list[str] | None, user: User) -> dict:
    batch = next_doc_number(db, "MRP")
    query = db.query(ProductionPlan).filter(ProductionPlan.status.in_(["Planned", "Processed"]))
    if plan_ids:
        query = query.filter(ProductionPlan.plan_id.in_(plan_ids))
    plans = query.all()
    if not plans:
        raise HTTPException(status_code=400, detail="Tidak ada Production Plan / Sales Order untuk dihitung MRP.")

    gross_needs: dict[str, float] = {}
    for p in plans:
        _explode_bom(db, p.product_id, to_float(p.quantity), gross_needs)
        p.status = "Processed"

    results = []
    shortage_count = 0
    for mat_id, gross in gross_needs.items():
        stock = _get_total_available_stock(db, mat_id)
        po_open = _get_open_po_qty(db, mat_id)
        net = max(0.0, round(gross - stock - po_open, 4))
        propose = net > 0
        if propose:
            shortage_count += 1
        mrp_id = next_doc_number(db, "MRPR")
        row = MRPResult(
            mrp_id=mrp_id,
            run_batch=batch,
            plan_id=plans[0].plan_id,
            material_id=mat_id,
            tanggal_perhitungan=datetime.now(timezone.utc),
            kebutuhan_kotor=Decimal(str(round(gross, 4))),
            stok_tersedia=Decimal(str(round(stock, 4))),
            po_open=Decimal(str(round(po_open, 4))),
            total_kebutuhan=Decimal(str(round(net, 4))),
            usulan_pembelian=propose,
            branch_code=getattr(user, "_session_branch", "HO"),
        )
        db.add(row)
        results.append(row)

    log_audit(db, "MRP", batch, "RUN_MRP", user.user_id, None, {"plans": [p.plan_id for p in plans], "items": len(results), "shortages": shortage_count})
    db.commit()
    broker.publish_sync("mrp_updated", {"run_batch": batch, "shortages": shortage_count})
    return {"run_batch": batch, "shortages": shortage_count, "total_items": len(results), "results": results}


# ---------------------------------------------------------------------------
# B. Material Request (MR)
# ---------------------------------------------------------------------------
def create_mr(db: Session, data: dict, user: User) -> MaterialRequest:
    if not data.get("details"):
        raise HTTPException(status_code=400, detail="Material Request harus memiliki minimal satu baris material.")

    tgl_kebutuhan = data.get("tanggal_kebutuhan") or date.today()
    # Duplicate detection: same material & same need date in active MR
    for item in data["details"]:
        if float(item["quantity"]) <= 0:
            raise HTTPException(status_code=400, detail="Jumlah material harus lebih dari nol.")
        dup = (
            db.query(MaterialRequest)
            .join(MRDetail, MRDetail.mr_id == MaterialRequest.mr_id)
            .filter(
                MaterialRequest.tanggal_kebutuhan == tgl_kebutuhan,
                MaterialRequest.status.in_(["Draft", "Verified", "Allocated"]),
                MRDetail.material_id == item["material_id"],
            )
            .first()
        )
        if dup and not data.get("allow_duplicate", False):
            raise HTTPException(
                status_code=409,
                detail=f"Duplikasi terdeteksi: Material {item['material_id']} sudah diajukan pada {dup.mr_id} untuk tanggal kebutuhan {tgl_kebutuhan}.",
            )

    mr_id = next_doc_number(db, "MR")
    emp_id = data.get("employee_id") or user.employee_id or "EMP-003"
    all_enough = True
    mr = MaterialRequest(
        mr_id=mr_id,
        mrp_id=data.get("mrp_id"),
        employee_id=emp_id,
        departemen=data.get("departemen") or (user.employee.departemen if user.employee else "PPIC"),
        tujuan_penggunaan=data.get("tujuan_penggunaan", ""),
        spk_number=data.get("spk_number"),
        tanggal=data.get("tanggal") or date.today(),
        tanggal_kebutuhan=tgl_kebutuhan,
        status="Draft",
        stok_cukup=False,
        branch_code=getattr(user, "_session_branch", "HO"),
    )
    db.add(mr)
    db.flush()

    for item in data["details"]:
        mat = db.query(Material).filter(Material.material_id == item["material_id"]).first()
        if not mat:
            raise HTTPException(status_code=404, detail=f"Material {item['material_id']} tidak ditemukan.")
        avail = _get_total_available_stock(db, mat.material_id)
        if avail < float(item["quantity"]):
            all_enough = False
        db.add(
            MRDetail(
                mr_id=mr_id,
                material_id=mat.material_id,
                quantity=Decimal(str(item["quantity"])),
                uom_id=item.get("uom_id") or mat.uom_jumlah_id,
                stok_saat_cek=Decimal(str(avail)),
                catatan=item.get("catatan", ""),
            )
        )

    mr.stok_cukup = all_enough
    mr.status = "Allocated" if all_enough else "Verified"
    log_audit(db, "MR", mr_id, "CREATE", user.user_id, None, {"status": mr.status, "stok_cukup": all_enough})
    db.commit()
    db.refresh(mr)
    broker.publish_sync("mr_updated", {"mr_id": mr_id, "status": mr.status})
    return mr


def convert_mr_to_pr(db: Session, mr_id: str, user: User) -> PurchaseRequisition:
    mr = db.query(MaterialRequest).filter(MaterialRequest.mr_id == mr_id).first()
    if not mr:
        raise HTTPException(status_code=404, detail="Material Request tidak ditemukan.")
    if mr.stok_cukup or mr.status == "Allocated":
        raise HTTPException(status_code=400, detail="Stok gudang mencukupi untuk MR ini sehingga tidak perlu dibuat Purchase Requisition.")
    if mr.status == "Converted":
        raise HTTPException(status_code=409, detail="MR ini sudah pernah dikonversi ke PR.")

    details = []
    for d in mr.details:
        avail = _get_total_available_stock(db, d.material_id)
        shortage = max(0.0, to_float(d.quantity) - avail)
        qty_to_buy = shortage if shortage > 0 else to_float(d.quantity)
        mat = db.query(Material).filter(Material.material_id == d.material_id).first()
        details.append({
            "material_id": d.material_id,
            "quantity": qty_to_buy,
            "estimasi_harga": to_float(mat.harga_estimasi) if mat else 0,
            "tanggal_dibutuhkan": mr.tanggal_kebutuhan,
        })

    pr = create_pr(
        db,
        {
            "mr_id": mr.mr_id,
            "employee_id": mr.employee_id,
            "departemen": mr.departemen,
            "tanggal_dibutuhkan": mr.tanggal_kebutuhan,
            "catatan": f"Otomatis dari {mr.mr_id}",
            "details": details,
        },
        user,
        commit=False,
    )
    mr.status = "Converted"
    log_audit(db, "MR", mr_id, "CONVERT_TO_PR", user.user_id, {"status": "Verified"}, {"status": "Converted", "pr_id": pr.pr_id})
    db.commit()
    db.refresh(pr)
    broker.publish_sync("pr_updated", {"pr_id": pr.pr_id, "status": pr.status})
    return pr


# ---------------------------------------------------------------------------
# C. Purchase Requisition (PR) & Multi-level Approval + SoD
# ---------------------------------------------------------------------------
def create_pr(db: Session, data: dict, user: User, commit: bool = True) -> PurchaseRequisition:
    details_in = data.get("details") or []
    if not details_in:
        raise HTTPException(status_code=400, detail="PR wajib memiliki minimal satu baris material.")
    for item in details_in:
        if float(item.get("quantity", 0)) <= 0:
            raise HTTPException(status_code=400, detail="Jumlah setiap baris material PR harus lebih dari nol.")

    pr_id = next_doc_number(db, "PR")
    total_val = 0.0
    total_qty = 0.0
    emp_id = data.get("employee_id") or user.employee_id or "EMP-003"
    pr = PurchaseRequisition(
        pr_id=pr_id,
        mr_id=data.get("mr_id"),
        employee_id=emp_id,
        departemen=data.get("departemen") or (user.employee.departemen if user.employee else "PPIC"),
        tanggal=data.get("tanggal") or date.today(),
        tanggal_dibutuhkan=data.get("tanggal_dibutuhkan") or (date.today() + timedelta(days=7)),
        status="Draft",
        catatan=data.get("catatan", ""),
        branch_code=getattr(user, "_session_branch", "HO"),
        created_by_user_id=user.user_id,
    )
    db.add(pr)
    db.flush()

    for item in details_in:
        mat = db.query(Material).filter(Material.material_id == item["material_id"]).first()
        if not mat:
            raise HTTPException(status_code=404, detail=f"Material {item['material_id']} tidak ditemukan.")
        qty = float(item["quantity"])
        est_price = float(item.get("estimasi_harga") if item.get("estimasi_harga") is not None else to_float(mat.harga_estimasi))
        subtotal = round(qty * est_price, 2)
        total_val += subtotal
        total_qty += qty
        db.add(
            PRDetail(
                pr_id=pr_id,
                material_id=mat.material_id,
                quantity=Decimal(str(qty)),
                estimasi_harga=Decimal(str(est_price)),
                subtotal=Decimal(str(subtotal)),
                tanggal_dibutuhkan=item.get("tanggal_dibutuhkan") or pr.tanggal_dibutuhkan,
            )
        )

    pr.total_estimasi = Decimal(str(round(total_val, 2)))
    pr.total_qty = Decimal(str(round(total_qty, 4)))
    pr.required_levels = compute_required_approval_levels(db, "PR", total_val, total_qty)
    log_audit(db, "PR", pr_id, "CREATE", user.user_id, None, {"total_estimasi": total_val, "required_levels": pr.required_levels})
    if commit:
        db.commit()
        db.refresh(pr)
        broker.publish_sync("pr_updated", {"pr_id": pr_id, "status": pr.status})
    return pr


def submit_pr(db: Session, pr_id: str, user: User) -> PurchaseRequisition:
    pr = db.query(PurchaseRequisition).filter(PurchaseRequisition.pr_id == pr_id).first()
    if not pr:
        raise HTTPException(status_code=404, detail="PR tidak ditemukan.")
    if pr.status not in ["Draft", "Rejected"]:
        raise HTTPException(status_code=400, detail=f"PR berstatus {pr.status} tidak dapat diajukan kembali.")
    old = pr.status
    pr.status = "Pending Approval"
    pr.current_level = 0
    db.add(Notification(tipe="APPROVAL", judul=f"PR Menunggu Approval: {pr.pr_id}", pesan=f"Total estimasi Rp {to_float(pr.total_estimasi):,.0f} ({pr.required_levels} tingkat approval).", entity="PR", entity_id=pr.pr_id, target_role="Purchasing"))
    log_audit(db, "PR", pr_id, "SUBMIT", user.user_id, {"status": old}, {"status": pr.status})
    db.commit()
    db.refresh(pr)
    broker.publish_sync("pr_updated", {"pr_id": pr_id, "status": pr.status})
    return pr


def decide_pr(db: Session, pr_id: str, action: str, catatan: str, user: User) -> PurchaseRequisition:
    pr = db.query(PurchaseRequisition).filter(PurchaseRequisition.pr_id == pr_id).first()
    if not pr:
        raise HTTPException(status_code=404, detail="PR tidak ditemukan.")
    if pr.status not in ["Submitted", "Pending Approval"]:
        raise HTTPException(status_code=400, detail=f"PR berstatus {pr.status} tidak berada dalam antrean approval.")

    # Segregation of Duties: creator CANNOT approve own PR
    if action == "Approved" and pr.created_by_user_id == user.user_id:
        raise HTTPException(status_code=403, detail="Pemisahan tugas (SoD): pembuat PR tidak boleh menyetujui PR yang dibuatnya sendiri.")

    next_level = pr.current_level + 1
    # Check role & employee authority limit against configurable approval rule
    rule = (
        db.query(ApprovalRule)
        .filter(ApprovalRule.doc_type == "PR", ApprovalRule.level == next_level, ApprovalRule.is_active.is_(True))
        .first()
    )
    if rule and user.role != "Admin" and user.role != rule.required_role:
        raise HTTPException(status_code=403, detail=f"Approval level {next_level} memerlukan role '{rule.required_role}'.")

    old_state = {"status": pr.status, "current_level": pr.current_level}
    db.add(DocumentApproval(doc_type="PR", doc_id=pr.pr_id, level=next_level, approver_user_id=user.user_id, action=action, catatan=catatan))

    if action == "Rejected":
        pr.status = "Rejected"
    else:
        pr.current_level = next_level
        if pr.current_level >= pr.required_levels:
            pr.status = "Approved"
        else:
            pr.status = "Pending Approval"
            next_rule = db.query(ApprovalRule).filter(ApprovalRule.doc_type == "PR", ApprovalRule.level == next_level + 1).first()
            target_role = next_rule.required_role if next_rule else "Manajemen"
            db.add(Notification(tipe="APPROVAL", judul=f"PR Menunggu Approval Level {next_level + 1}: {pr.pr_id}", pesan=f"Level {next_level} telah disetujui oleh {user.username}.", entity="PR", entity_id=pr.pr_id, target_role=target_role))

    log_audit(db, "PR", pr_id, f"APPROVAL_{action.upper()}", user.user_id, old_state, {"status": pr.status, "current_level": pr.current_level, "catatan": catatan})
    db.commit()
    db.refresh(pr)
    broker.publish_sync("pr_updated", {"pr_id": pr_id, "status": pr.status, "level": pr.current_level})
    return pr


# ---------------------------------------------------------------------------
# D. Supplier Management & RFQ Comparison
# ---------------------------------------------------------------------------
def create_rfqs_from_pr(db: Session, pr_id: str, supplier_ids: list[str], deadline: date | None, user: User) -> list[RFQ]:
    pr = db.query(PurchaseRequisition).filter(PurchaseRequisition.pr_id == pr_id).first()
    if not pr:
        raise HTTPException(status_code=404, detail="PR tidak ditemukan.")
    if pr.status != "Approved":
        raise HTTPException(status_code=400, detail="RFQ hanya dapat dibuat dari PR yang sudah Approved.")
    if not supplier_ids:
        raise HTTPException(status_code=400, detail="Pilih minimal satu supplier.")

    created = []
    for sid in supplier_ids:
        sup = db.query(Supplier).filter(Supplier.supplier_id == sid, Supplier.is_active.is_(True)).first()
        if not sup:
            raise HTTPException(status_code=404, detail=f"Supplier {sid} tidak ditemukan atau tidak aktif.")
        rfq_id = next_doc_number(db, "RFQ")
        rfq = RFQ(
            rfq_id=rfq_id,
            pr_id=pr.pr_id,
            supplier_id=sup.supplier_id,
            tanggal=date.today(),
            deadline_penawaran=deadline or (date.today() + timedelta(days=5)),
            lead_time_hari=sup.lead_time_rata,
            skor_kualitas=sup.rating_kualitas,
            status="Sent",
            branch_code=getattr(user, "_session_branch", "HO"),
        )
        db.add(rfq)
        db.flush()
        for pd in pr.details:
            db.add(RFQDetail(rfq_id=rfq_id, material_id=pd.material_id, quantity=pd.quantity, harga_penawaran=pd.estimasi_harga))
        created.append(rfq)
        log_audit(db, "RFQ", rfq_id, "CREATE", user.user_id, None, {"pr_id": pr.pr_id, "supplier_id": sid})

    db.commit()
    for r in created:
        db.refresh(r)
    return created


def compare_rfqs(db: Session, pr_id: str) -> dict:
    rfqs = db.query(RFQ).filter(RFQ.pr_id == pr_id).all()
    if not rfqs:
        return {"pr_id": pr_id, "weights": {}, "ranking": []}

    w_price = float(get_config_value(db, "rfq_weight_price", "0.45"))
    w_qual = float(get_config_value(db, "rfq_weight_quality", "0.35"))
    w_lead = float(get_config_value(db, "rfq_weight_leadtime", "0.20"))
    w_sum = w_price + w_qual + w_lead or 1.0
    w_price, w_qual, w_lead = w_price / w_sum, w_qual / w_sum, w_lead / w_sum

    totals = [sum(to_float(d.harga_penawaran) * to_float(d.quantity) for d in r.details) for r in rfqs]
    min_total = min([t for t in totals if t > 0], default=1.0)
    min_lt = min([max(1, r.lead_time_hari) for r in rfqs], default=1)

    ranking = []
    for r, total in zip(rfqs, totals):
        price_score = (min_total / total * 100.0) if total > 0 else 0.0
        qual_score = to_float(r.skor_kualitas)
        lead_score = (min_lt / max(1, r.lead_time_hari)) * 100.0
        final_score = round(price_score * w_price + qual_score * w_qual + lead_score * w_lead, 2)
        r.skor_total = Decimal(str(final_score))
        ranking.append({
            "rfq_id": r.rfq_id,
            "supplier_id": r.supplier_id,
            "supplier_name": r.supplier.nama_supplier if r.supplier else r.supplier_id,
            "total_penawaran": round(total, 2),
            "lead_time_hari": r.lead_time_hari,
            "skor_harga": round(price_score, 2),
            "skor_kualitas": round(qual_score, 2),
            "skor_lead_time": round(lead_score, 2),
            "skor_total": final_score,
            "status": r.status,
        })
    db.commit()
    ranking.sort(key=lambda x: x["skor_total"], reverse=True)
    return {
        "pr_id": pr_id,
        "weights": {"price": round(w_price, 3), "quality": round(w_qual, 3), "lead_time": round(w_lead, 3)},
        "ranking": ranking,
    }


def award_rfq(db: Session, rfq_id: str, catatan: str, user: User) -> RFQ:
    rfq = db.query(RFQ).filter(RFQ.rfq_id == rfq_id).first()
    if not rfq:
        raise HTTPException(status_code=404, detail="RFQ tidak ditemukan.")
    compare_rfqs(db, rfq.pr_id)
    siblings = db.query(RFQ).filter(RFQ.pr_id == rfq.pr_id).all()
    for s in siblings:
        if s.rfq_id == rfq.rfq_id:
            s.status = "Awarded"
            s.catatan_keputusan = catatan
        else:
            s.status = "Not Selected"
    log_audit(db, "RFQ", rfq_id, "AWARD", user.user_id, None, {"supplier_id": rfq.supplier_id, "catatan": catatan})
    db.commit()
    db.refresh(rfq)
    return rfq


# ---------------------------------------------------------------------------
# E. Purchase Order (PO), Revision, PDF & Email Log
# ---------------------------------------------------------------------------
def create_po_from_pr(db: Session, pr_id: str, supplier_id: str, tanggal_kirim: date | None, rfq_id: str | None, catatan: str, user: User) -> PurchaseOrder:
    pr = db.query(PurchaseRequisition).filter(PurchaseRequisition.pr_id == pr_id).first()
    if not pr:
        raise HTTPException(status_code=404, detail="PR tidak ditemukan.")
    if pr.status != "Approved":
        raise HTTPException(status_code=400, detail="PO hanya dapat dibuat dari PR berstatus Approved.")

    sup = db.query(Supplier).filter(Supplier.supplier_id == supplier_id, Supplier.is_active.is_(True)).first()
    if not sup:
        raise HTTPException(status_code=404, detail="Supplier tidak ditemukan atau tidak aktif.")

    rfq_price_map: dict[str, float] = {}
    if rfq_id:
        rfq = db.query(RFQ).filter(RFQ.rfq_id == rfq_id).first()
        if rfq:
            for d in rfq.details:
                rfq_price_map[d.material_id] = to_float(d.harga_penawaran)

    po_id = next_doc_number(db, "PO")
    est_kirim = tanggal_kirim or (date.today() + timedelta(days=sup.lead_time_rata))
    po = PurchaseOrder(
        po_id=po_id,
        supplier_id=supplier_id,
        pr_id=pr_id,
        rfq_id=rfq_id,
        tanggal=date.today(),
        tanggal_kirim=est_kirim,
        status="Pending Approval",
        catatan=catatan,
        branch_code=getattr(user, "_session_branch", "HO"),
        created_by_user_id=user.user_id,
    )
    db.add(po)
    db.flush()

    total_val = 0.0
    total_qty = 0.0
    for pd in pr.details:
        price = rfq_price_map.get(pd.material_id, to_float(pd.estimasi_harga))
        qty = to_float(pd.quantity)
        total_val += qty * price
        total_qty += qty
        mat = db.query(Material).filter(Material.material_id == pd.material_id).first()
        db.add(
            PODetail(
                po_id=po_id,
                material_id=pd.material_id,
                quantity=pd.quantity,
                qty_dikirim=Decimal("0"),
                qty_diterima=Decimal("0"),
                harga=Decimal(str(price)),
                spesifikasi=mat.spesifikasi if mat else "",
            )
        )
    po.total_nilai = Decimal(str(round(total_val, 2)))
    po.required_levels = compute_required_approval_levels(db, "PO", total_val, total_qty)
    log_audit(db, "PO", po_id, "CREATE_FROM_PR", user.user_id, None, {"pr_id": pr_id, "supplier_id": supplier_id, "total_nilai": total_val})
    db.commit()
    db.refresh(po)
    broker.publish_sync("po_updated", {"po_id": po_id, "status": po.status})
    return po


def revise_po(db: Session, po_id: str, changes: dict, alasan: str, user: User) -> PurchaseOrder:
    po = db.query(PurchaseOrder).filter(PurchaseOrder.po_id == po_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="PO tidak ditemukan.")
    if po.status in ["Closed", "Cancelled", "Fully Received"]:
        raise HTTPException(status_code=400, detail=f"PO berstatus {po.status} tidak dapat direvisi.")

    before = {
        "tanggal_kirim": str(po.tanggal_kirim),
        "total_nilai": to_float(po.total_nilai),
        "status": po.status,
        "details": [{"po_detail_id": d.po_detail_id, "material_id": d.material_id, "quantity": to_float(d.quantity), "harga": to_float(d.harga)} for d in po.details],
    }

    if changes.get("tanggal_kirim"):
        po.tanggal_kirim = changes["tanggal_kirim"]
    if changes.get("details"):
        detail_map = {d.po_detail_id: d for d in po.details}
        for item in changes["details"]:
            d = detail_map.get(item.get("po_detail_id"))
            if d:
                if item.get("quantity") is not None:
                    d.quantity = Decimal(str(item["quantity"]))
                if item.get("harga") is not None:
                    d.harga = Decimal(str(item["harga"]))

    total_val = sum(to_float(d.quantity) * to_float(d.harga) for d in po.details)
    total_qty = sum(to_float(d.quantity) for d in po.details)
    po.total_nilai = Decimal(str(round(total_val, 2)))
    po.revisi_ke += 1
    # Business rule 6: any change on Released PO creates new revision & requires approval
    po.status = "Pending Approval"
    po.current_level = 0
    po.required_levels = compute_required_approval_levels(db, "PO", total_val, total_qty)

    after = {
        "tanggal_kirim": str(po.tanggal_kirim),
        "total_nilai": to_float(po.total_nilai),
        "status": po.status,
        "details": [{"po_detail_id": d.po_detail_id, "material_id": d.material_id, "quantity": to_float(d.quantity), "harga": to_float(d.harga)} for d in po.details],
    }
    db.add(PORevision(po_id=po_id, revisi_ke=po.revisi_ke, alasan=alasan, snapshot_sebelum=before, snapshot_sesudah=after, created_by_user_id=user.user_id))
    log_audit(db, "PO", po_id, "REVISE", user.user_id, before, after)
    db.commit()
    db.refresh(po)
    broker.publish_sync("po_updated", {"po_id": po_id, "status": po.status, "revisi_ke": po.revisi_ke})
    return po


def approve_po(db: Session, po_id: str, action: str, catatan: str, user: User) -> PurchaseOrder:
    po = db.query(PurchaseOrder).filter(PurchaseOrder.po_id == po_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="PO tidak ditemukan.")
    if po.status not in ["Draft", "Pending Approval"]:
        raise HTTPException(status_code=400, detail=f"PO berstatus {po.status} tidak dapat diproses approval.")
    next_lvl = po.current_level + 1
    rule = db.query(ApprovalRule).filter(ApprovalRule.doc_type == "PO", ApprovalRule.level == next_lvl, ApprovalRule.is_active.is_(True)).first()
    if rule and user.role != "Admin" and user.role != rule.required_role:
        raise HTTPException(status_code=403, detail=f"Approval PO level {next_lvl} memerlukan role '{rule.required_role}'.")

    db.add(DocumentApproval(doc_type="PO", doc_id=po_id, level=next_lvl, approver_user_id=user.user_id, action=action, catatan=catatan))
    old = po.status
    if action == "Rejected":
        po.status = "Cancelled"
    else:
        po.current_level = next_lvl
        po.status = "Approved" if po.current_level >= po.required_levels else "Pending Approval"
    log_audit(db, "PO", po_id, f"APPROVAL_{action.upper()}", user.user_id, {"status": old}, {"status": po.status, "level": po.current_level})
    db.commit()
    db.refresh(po)
    broker.publish_sync("po_updated", {"po_id": po_id, "status": po.status})
    return po


def release_po(db: Session, po_id: str, user: User) -> PurchaseOrder:
    po = db.query(PurchaseOrder).filter(PurchaseOrder.po_id == po_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="PO tidak ditemukan.")
    if po.status != "Approved":
        raise HTTPException(status_code=400, detail="Hanya PO berstatus Approved yang dapat di-release ke supplier.")
    po.status = "Released"
    log_audit(db, "PO", po_id, "RELEASE", user.user_id, {"status": "Approved"}, {"status": "Released"})
    db.commit()
    db.refresh(po)
    broker.publish_sync("po_updated", {"po_id": po_id, "status": po.status})
    return po


def generate_po_pdf(db: Session, po_id: str) -> bytes:
    po = db.query(PurchaseOrder).filter(PurchaseOrder.po_id == po_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="PO tidak ditemukan.")
    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Helvetica", "B", 16)
    pdf.cell(0, 10, "PT MEGAH ABADI - PURCHASE ORDER", ln=True)
    pdf.set_font("Helvetica", "", 10)
    pdf.cell(0, 6, f"No. PO: {po.po_id} (Revisi {po.revisi_ke})   |   Status: {po.status}", ln=True)
    pdf.cell(0, 6, f"Ref. PR: {po.pr_id}   |   Tanggal PO: {po.tanggal}   |   Deadline Kirim: {po.tanggal_kirim}", ln=True)
    if po.supplier:
        pdf.cell(0, 6, f"Supplier: {po.supplier.supplier_id} - {po.supplier.nama_supplier} ({po.supplier.email})", ln=True)
    pdf.ln(5)
    pdf.set_font("Helvetica", "B", 9)
    pdf.cell(35, 7, "Kode", 1)
    pdf.cell(65, 7, "Material", 1)
    pdf.cell(22, 7, "Qty", 1, 0, "R")
    pdf.cell(33, 7, "Harga Satuan", 1, 0, "R")
    pdf.cell(35, 7, "Subtotal", 1, 1, "R")
    pdf.set_font("Helvetica", "", 9)
    for d in po.details:
        sub = to_float(d.quantity) * to_float(d.harga)
        name = (d.material.nama_material if d.material else d.material_id)[:36]
        pdf.cell(35, 7, d.material_id, 1)
        pdf.cell(65, 7, name, 1)
        pdf.cell(22, 7, f"{to_float(d.quantity):,.2f}", 1, 0, "R")
        pdf.cell(33, 7, f"Rp {to_float(d.harga):,.0f}", 1, 0, "R")
        pdf.cell(35, 7, f"Rp {sub:,.0f}", 1, 1, "R")
    pdf.set_font("Helvetica", "B", 10)
    pdf.cell(155, 8, "TOTAL NILAI PO", 1, 0, "R")
    pdf.cell(35, 8, f"Rp {to_float(po.total_nilai):,.0f}", 1, 1, "R")
    pdf.ln(6)
    pdf.set_font("Helvetica", "I", 8)
    pdf.cell(0, 5, "Dokumen ini dibuat otomatis oleh MEGAH ABADI Procurement ERP.", ln=True)
    return bytes(pdf.output())


def send_po_email(db: Session, po_id: str, recipient: str | None, user: User) -> EmailLog:
    po = db.query(PurchaseOrder).filter(PurchaseOrder.po_id == po_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="PO tidak ditemukan.")
    to_addr = recipient or (po.supplier.email if po.supplier else "")
    if not to_addr:
        raise HTTPException(status_code=400, detail="Alamat email supplier tidak tersedia.")
    subject = f"Purchase Order {po.po_id} - PT Megah Abadi"
    body = f"Yth. {po.supplier.nama_supplier if po.supplier else 'Supplier'},\nTerlampir Purchase Order {po.po_id} senilai Rp {to_float(po.total_nilai):,.0f} dengan batas kirim {po.tanggal_kirim}."
    status_str = "Simulated"
    if settings.SMTP_HOST:
        try:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = settings.SMTP_FROM
            msg["To"] = to_addr
            msg.set_content(body)
            msg.add_attachment(generate_po_pdf(db, po_id), maintype="application", subtype="pdf", filename=f"{po.po_id}.pdf")
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as smtp:
                smtp.starttls()
                if settings.SMTP_USER:
                    smtp.login(settings.SMTP_USER, settings.SMTP_PASS)
                smtp.send_message(msg)
            status_str = "Sent"
        except Exception as exc:
            status_str = f"Failed: {str(exc)[:18]}"
    log = EmailLog(recipient=to_addr, subject=subject, body=body, entity="PO", entity_id=po_id, status=status_str)
    db.add(log)
    log_audit(db, "PO", po_id, "SEND_EMAIL", user.user_id, None, {"recipient": to_addr, "status": status_str})
    db.commit()
    db.refresh(log)
    return log
