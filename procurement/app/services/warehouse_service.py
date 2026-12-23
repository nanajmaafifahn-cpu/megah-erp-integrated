import csv
import io
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import barcode
from barcode.writer import SVGWriter
from fpdf import FPDF
from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.events import broker
from app.models import (
    GoodsReceipt,
    GRDetail,
    Inventory,
    InventoryTransaction,
    LotSerial,
    Material,
    MaterialRequest,
    NCRReport,
    Notification,
    PODetail,
    PurchaseOrder,
    PurchaseRequisition,
    QualityInspection,
    Supplier,
    SupplierEvaluation,
    User,
    Warehouse,
)
from app.repositories.common import (
    get_config_value,
    log_audit,
    next_doc_number,
    next_lot_serial_number,
    to_float,
)


# ---------------------------------------------------------------------------
# G. Goods Receipt (GR), Partial Receipt, QI & NCR
# ---------------------------------------------------------------------------
def create_gr(db: Session, data: dict, user: User) -> GoodsReceipt:
    po = db.query(PurchaseOrder).filter(PurchaseOrder.po_id == data["po_id"]).first()
    if not po:
        raise HTTPException(status_code=404, detail="PO tidak ditemukan.")
    if po.status not in ["Released", "Partially Received"]:
        raise HTTPException(status_code=400, detail=f"GR hanya dapat dibuat dari PO berstatus Released / Partially Received (saat ini: {po.status}).")
    wh = db.query(Warehouse).filter(Warehouse.warehouse_id == data["warehouse_id"]).first()
    if not wh:
        raise HTTPException(status_code=404, detail="Gudang tujuan tidak ditemukan.")
    details_in = data.get("details") or []
    if not details_in:
        raise HTTPException(status_code=400, detail="GR minimal harus memiliki satu baris item.")

    over_ok = bool(data.get("over_receipt_approved", False))
    po_detail_map = {d.po_detail_id: d for d in po.details}
    for item in details_in:
        pd = po_detail_map.get(int(item["po_detail_id"]))
        if not pd:
            raise HTTPException(status_code=404, detail=f"Baris PO {item['po_detail_id']} tidak ditemukan pada {po.po_id}.")
        qty = float(item["quantity"])
        if qty <= 0:
            raise HTTPException(status_code=400, detail="Jumlah penerimaan harus lebih dari nol.")
        remaining = to_float(pd.quantity) - to_float(pd.qty_diterima)
        if qty > remaining + 1e-6 and not over_ok:
            raise HTTPException(
                status_code=400,
                detail=f"Jumlah GR ({qty}) untuk {pd.material_id} melebihi sisa PO ({remaining}). Diperlukan approval khusus (over-receipt).",
            )

    gr_id = next_doc_number(db, "GR")
    gr = GoodsReceipt(
        gr_id=gr_id,
        po_id=po.po_id,
        warehouse_id=wh.warehouse_id,
        tanggal_terima=data.get("tanggal_terima") or date.today(),
        status="Received",
        over_receipt_approved=over_ok,
        spk_number=data.get("spk_number"),
        catatan=data.get("catatan", ""),
        branch_code=getattr(user, "_session_branch", "HO"),
        created_by_user_id=user.user_id,
    )
    db.add(gr)
    db.flush()

    for item in details_in:
        pd = po_detail_map[int(item["po_detail_id"])]
        mat = db.query(Material).filter(Material.material_id == pd.material_id).first()
        qty = float(item["quantity"])
        berat = float(item.get("berat") if item.get("berat") is not None else qty * (to_float(mat.berat) if mat else 0))
        # Business Rule 9: lot & serial generated ONLY when GR is Posted, NOT at creation
        db.add(
            GRDetail(
                gr_id=gr_id,
                po_detail_id=pd.po_detail_id,
                material_id=pd.material_id,
                quantity=Decimal(str(qty)),
                berat=Decimal(str(berat)),
                lot_number=None,
                serial_number=None,
            )
        )

    log_audit(db, "GR", gr_id, "CREATE", user.user_id, None, {"po_id": po.po_id, "status": gr.status})
    db.commit()
    db.refresh(gr)
    broker.publish_sync("gr_updated", {"gr_id": gr_id, "po_id": po.po_id, "status": gr.status})
    return gr


def inspect_gr(db: Session, gr_id: str, hasil: str, catatan: str, foto_path: str | None, tindak_lanjut: str, user: User) -> QualityInspection:
    gr = db.query(GoodsReceipt).filter(GoodsReceipt.gr_id == gr_id).first()
    if not gr:
        raise HTTPException(status_code=404, detail="Goods Receipt tidak ditemukan.")
    if gr.status == "Posted":
        raise HTTPException(status_code=400, detail="GR yang sudah Posted tidak dapat diinspeksi ulang.")
    if hasil not in ["Lulus", "Tidak Lulus", "Perlu Tindak Lanjut"]:
        raise HTTPException(status_code=400, detail="Hasil inspeksi harus Lulus, Tidak Lulus, atau Perlu Tindak Lanjut.")

    qi = QualityInspection(
        gr_id=gr_id,
        hasil_pemeriksaan=hasil,
        status="Completed",
        catatan=catatan,
        foto_path=foto_path,
        inspected_by_user_id=user.user_id,
        waktu=datetime.now(timezone.utc),
    )
    db.add(qi)
    db.flush()
    gr.status = "Inspected"

    if hasil != "Lulus":
        ncr = NCRReport(
            inspection_id=qi.inspection_id,
            gr_id=gr_id,
            deskripsi=catatan or f"Ketidaksesuaian kualitas pada {gr_id} ({hasil})",
            tindak_lanjut=tindak_lanjut or "Retur",
            status="Open",
        )
        db.add(ncr)
        db.add(
            Notification(
                tipe="QI_FAIL",
                judul=f"QI {hasil}: {gr_id}",
                pesan=f"Pemeriksaan kualitas {gr_id} (PO {gr.po_id}) berstatus {hasil}. NCR dibuat untuk tindak lanjut {ncr.tindak_lanjut}.",
                entity="GR",
                entity_id=gr_id,
                target_role="Purchasing",
            )
        )

    log_audit(db, "QI", str(qi.inspection_id), "INSPECT", user.user_id, None, {"gr_id": gr_id, "hasil": hasil})
    db.commit()
    db.refresh(qi)
    broker.publish_sync("gr_updated", {"gr_id": gr_id, "status": gr.status, "qi_result": hasil})
    return qi


def post_gr(db: Session, gr_id: str, qi_exception_approved: bool, user: User) -> GoodsReceipt:
    gr = db.query(GoodsReceipt).filter(GoodsReceipt.gr_id == gr_id).first()
    if not gr:
        raise HTTPException(status_code=404, detail="Goods Receipt tidak ditemukan.")
    if gr.status == "Posted":
        raise HTTPException(status_code=400, detail="GR sudah pernah di-posting.")

    latest_qi = (
        db.query(QualityInspection)
        .filter(QualityInspection.gr_id == gr_id)
        .order_by(QualityInspection.inspection_id.desc())
        .first()
    )
    if not latest_qi:
        raise HTTPException(status_code=400, detail="GR tidak dapat di-posting sebelum dilakukan Quality Inspection.")
    if latest_qi.hasil_pemeriksaan != "Lulus" and not (qi_exception_approved or gr.qi_exception_approved):
        raise HTTPException(
            status_code=400,
            detail=f"GR tidak dapat di-posting karena hasil inspeksi '{latest_qi.hasil_pemeriksaan}'. Diperlukan pengecualian yang disetujui.",
        )

    gr.qi_exception_approved = bool(qi_exception_approved or gr.qi_exception_approved)
    po = db.query(PurchaseOrder).filter(PurchaseOrder.po_id == gr.po_id).first()
    lot_no = next_lot_serial_number(db, "LOT", gr.tanggal_terima)

    for d in gr.details:
        mat = db.query(Material).filter(Material.material_id == d.material_id).first()
        prefix = mat.jenis if mat and mat.jenis in ("RM", "SC", "FG") else "RM"
        serial_no = next_lot_serial_number(db, prefix, gr.tanggal_terima)
        d.lot_number = lot_no
        d.serial_number = serial_no

        inv = (
            db.query(Inventory)
            .filter(Inventory.material_id == d.material_id, Inventory.warehouse_id == gr.warehouse_id)
            .first()
        )
        if not inv:
            inv = Inventory(material_id=d.material_id, warehouse_id=gr.warehouse_id, stock=Decimal("0"), stock_berat=Decimal("0"))
            db.add(inv)
            db.flush()

        inv.stock = Decimal(str(to_float(inv.stock) + to_float(d.quantity)))
        inv.stock_berat = Decimal(str(to_float(inv.stock_berat) + to_float(d.berat)))

        db.add(
            InventoryTransaction(
                inventory_id=inv.inventory_id,
                gr_detail_id=d.gr_detail_id,
                jenis_transaksi="GR_IN",
                quantity=d.quantity,
                berat=d.berat,
                spk_number=gr.spk_number,
                referensi=gr.gr_id,
            )
        )
        db.add(
            LotSerial(
                material_id=d.material_id,
                warehouse_id=gr.warehouse_id,
                gr_detail_id=d.gr_detail_id,
                lot_number=lot_no,
                serial_number=serial_no,
                quantity=d.quantity,
                berat=d.berat,
                spk_number=gr.spk_number,
                status="Available",
            )
        )

        # Update PO fulfillment
        pd = db.query(PODetail).filter(PODetail.po_detail_id == d.po_detail_id).first()
        if pd:
            pd.qty_diterima = Decimal(str(to_float(pd.qty_diterima) + to_float(d.quantity)))

    gr.status = "Posted"
    # Recompute PO status & automatic supplier evaluation
    if po:
        all_done = all(to_float(pd.qty_diterima) >= to_float(pd.quantity) - 1e-6 for pd in po.details)
        po.status = "Fully Received" if all_done else "Partially Received"
        on_time = gr.tanggal_terima <= po.tanggal_kirim
        late_days = max(0, (gr.tanggal_terima - po.tanggal_kirim).days)
        timeliness_score = 100.0 if on_time else max(40.0, 100.0 - late_days * 5.0)
        quality_score = 95.0 if latest_qi.hasil_pemeriksaan == "Lulus" else 65.0
        db.add(
            SupplierEvaluation(
                supplier_id=po.supplier_id,
                po_id=po.po_id,
                tanggal=date.today(),
                nilai_harga=Decimal("88"),
                nilai_kualitas=Decimal(str(quality_score)),
                nilai_ketepatan=Decimal(str(timeliness_score)),
                catatan=f"Evaluasi otomatis dari posting {gr.gr_id} ({'Tepat waktu' if on_time else f'Terlambat {late_days} hari'})",
            )
        )

    log_audit(db, "GR", gr_id, "POST", user.user_id, {"status": "Inspected"}, {"status": "Posted", "lot_number": lot_no})
    db.commit()
    db.refresh(gr)
    broker.publish_sync("gr_posted", {"gr_id": gr_id, "po_id": gr.po_id, "po_status": po.status if po else None, "lot_number": lot_no})
    return gr


def issue_stock_to_spk(db: Session, material_id: str, warehouse_id: str, qty: float, berat: float, spk_number: str, user: User) -> Inventory:
    inv = db.query(Inventory).filter(Inventory.material_id == material_id, Inventory.warehouse_id == warehouse_id).first()
    if not inv or to_float(inv.stock) < qty:
        raise HTTPException(status_code=400, detail="Stok tidak mencukupi. Stok tidak boleh dikurangi melebihi jumlah tersedia.")
    inv.stock = Decimal(str(to_float(inv.stock) - qty))
    inv.stock_berat = Decimal(str(max(0.0, to_float(inv.stock_berat) - berat)))
    db.add(
        InventoryTransaction(
            inventory_id=inv.inventory_id,
            jenis_transaksi="SPK_ISSUE",
            quantity=Decimal(str(-qty)),
            berat=Decimal(str(-berat)),
            spk_number=spk_number,
            referensi=spk_number,
        )
    )
    log_audit(db, "INVENTORY", str(inv.inventory_id), "SPK_ISSUE", user.user_id, None, {"material_id": material_id, "qty": qty, "spk": spk_number})
    db.commit()
    db.refresh(inv)
    broker.publish_sync("inventory_updated", {"material_id": material_id, "warehouse_id": warehouse_id, "stock": to_float(inv.stock)})
    return inv


# ---------------------------------------------------------------------------
# Barcode SVG generator (Code-128)
# ---------------------------------------------------------------------------
def generate_barcode_svg(code_value: str) -> bytes:
    code_cls = barcode.get_barcode_class("code128")
    buf = io.BytesIO()
    code_cls(code_value, writer=SVGWriter()).write(buf, options={"module_height": 12.0, "font_size": 9, "quiet_zone": 2.5})
    return buf.getvalue()


# ---------------------------------------------------------------------------
# F. PO Monitoring & H-3 Deadline Alerts
# ---------------------------------------------------------------------------
def get_po_monitoring(db: Session, status_filter: str | None = None, supplier_id: str | None = None) -> list[dict]:
    alert_days = int(get_config_value(db, "po_deadline_alert_days", "3") or "3")
    today = date.today()
    q = db.query(PurchaseOrder)
    if status_filter:
        q = q.filter(PurchaseOrder.status == status_filter)
    if supplier_id:
        q = q.filter(PurchaseOrder.supplier_id == supplier_id)
    pos = q.order_by(PurchaseOrder.tanggal_kirim.asc()).all()
    items = []
    for po in pos:
        days_left = (po.tanggal_kirim - today).days
        is_open = po.status not in ["Fully Received", "Closed", "Cancelled"]
        alert_state = "OK"
        if is_open:
            if days_left < 0:
                alert_state = "LATE"
            elif days_left <= alert_days:
                alert_state = "NEAR_DEADLINE"
        for d in po.details:
            ordered = to_float(d.quantity)
            received = to_float(d.qty_diterima)
            remaining = max(0.0, ordered - received)
            pct = round((received / ordered * 100.0) if ordered > 0 else 0.0, 1)
            items.append({
                "po_id": po.po_id,
                "po_detail_id": d.po_detail_id,
                "supplier_id": po.supplier_id,
                "supplier_name": po.supplier.nama_supplier if po.supplier else po.supplier_id,
                "material_id": d.material_id,
                "material_name": d.material.nama_material if d.material else d.material_id,
                "qty_dipesan": ordered,
                "qty_dikirim": to_float(d.qty_dikirim),
                "qty_diterima": received,
                "sisa_pesanan": remaining,
                "fulfillment_pct": pct,
                "tanggal_kirim": str(po.tanggal_kirim),
                "days_left": days_left,
                "alert_state": alert_state,
                "status": po.status,
            })
    return items


def check_and_create_deadline_notifications(db: Session) -> list[Notification]:
    alert_days = int(get_config_value(db, "po_deadline_alert_days", "3") or "3")
    today = date.today()
    open_pos = db.query(PurchaseOrder).filter(PurchaseOrder.status.in_(["Released", "Partially Received", "Approved"])).all()
    created = []
    for po in open_pos:
        days_left = (po.tanggal_kirim - today).days
        tipe = None
        judul = None
        if days_left < 0:
            tipe = "PO_LATE"
            judul = f"PO Terlambat ({abs(days_left)} hari): {po.po_id}"
        elif days_left <= alert_days:
            tipe = "PO_DEADLINE"
            judul = f"PO Mendekati Deadline (H-{days_left}): {po.po_id}"
        if tipe:
            exists = (
                db.query(Notification)
                .filter(Notification.entity == "PO", Notification.entity_id == po.po_id, Notification.tipe == tipe, Notification.is_read.is_(False))
                .first()
            )
            if not exists:
                n = Notification(
                    tipe=tipe,
                    judul=judul,
                    pesan=f"PO {po.po_id} untuk {po.supplier.nama_supplier if po.supplier else po.supplier_id} memiliki deadline kirim {po.tanggal_kirim}.",
                    entity="PO",
                    entity_id=po.po_id,
                    target_role="Purchasing",
                )
                db.add(n)
                created.append(n)
    if created:
        db.commit()
        for n in created:
            db.refresh(n)
            broker.publish_sync("notification", {"id": n.notification_id, "tipe": n.tipe, "judul": n.judul})
    return created


# ---------------------------------------------------------------------------
# I. Dashboard & Reports (CSV / PDF)
# ---------------------------------------------------------------------------
def get_dashboard_data(
    db: Session,
    start_date: date | None = None,
    end_date: date | None = None,
    supplier_id: str | None = None,
    departemen: str | None = None,
    material_id: str | None = None,
) -> dict:
    mr_q = db.query(MaterialRequest)
    pr_q = db.query(PurchaseRequisition)
    po_q = db.query(PurchaseOrder)

    if start_date:
        mr_q = mr_q.filter(MaterialRequest.tanggal >= start_date)
        pr_q = pr_q.filter(PurchaseRequisition.tanggal >= start_date)
        po_q = po_q.filter(PurchaseOrder.tanggal >= start_date)
    if end_date:
        mr_q = mr_q.filter(MaterialRequest.tanggal <= end_date)
        pr_q = pr_q.filter(PurchaseRequisition.tanggal <= end_date)
        po_q = po_q.filter(PurchaseOrder.tanggal <= end_date)
    if departemen:
        mr_q = mr_q.filter(MaterialRequest.departemen == departemen)
        pr_q = pr_q.filter(PurchaseRequisition.departemen == departemen)
    if supplier_id:
        po_q = po_q.filter(PurchaseOrder.supplier_id == supplier_id)
    if material_id:
        po_q = po_q.join(PODetail, PODetail.po_id == PurchaseOrder.po_id).filter(PODetail.material_id == material_id).distinct()

    mrs = mr_q.all()
    prs = pr_q.all()
    pos = po_q.all()

    def _count_by_status(rows):
        out: dict[str, int] = {}
        for r in rows:
            out[r.status] = out.get(r.status, 0) + 1
        return out

    total_ordered = 0.0
    total_received = 0.0
    total_po_value = 0.0
    late_pos = 0
    near_pos = 0
    by_supplier: dict[str, dict] = {}
    today = date.today()
    alert_days = int(get_config_value(db, "po_deadline_alert_days", "3") or "3")

    for po in pos:
        val = to_float(po.total_nilai)
        total_po_value += val
        sup_name = po.supplier.nama_supplier if po.supplier else po.supplier_id
        entry = by_supplier.setdefault(po.supplier_id, {"supplier_id": po.supplier_id, "supplier_name": sup_name, "po_count": 0, "total_nilai": 0.0})
        entry["po_count"] += 1
        entry["total_nilai"] += val
        if po.status not in ["Fully Received", "Closed", "Cancelled"]:
            if po.tanggal_kirim < today:
                late_pos += 1
            elif (po.tanggal_kirim - today).days <= alert_days:
                near_pos += 1
        for d in po.details:
            total_ordered += to_float(d.quantity)
            total_received += to_float(d.qty_diterima)

    fulfillment_rate = round((total_received / total_ordered * 100.0) if total_ordered > 0 else 0.0, 2)
    return {
        "mr_total": len(mrs),
        "pr_total": len(prs),
        "po_total": len(pos),
        "po_total_value": round(total_po_value, 2),
        "late_po_count": late_pos,
        "near_deadline_po_count": near_pos,
        "fulfillment_rate": fulfillment_rate,
        "mr_by_status": _count_by_status(mrs),
        "pr_by_status": _count_by_status(prs),
        "po_by_status": _count_by_status(pos),
        "spend_by_supplier": sorted(by_supplier.values(), key=lambda x: x["total_nilai"], reverse=True),
        "total_ordered_qty": round(total_ordered, 4),
        "total_received_qty": round(total_received, 4),
    }


def export_po_report_csv(db: Session) -> str:
    rows = get_po_monitoring(db)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["PO ID", "Supplier", "Material", "Qty Dipesan", "Qty Diterima", "Sisa", "Fulfillment %", "Deadline", "Status", "Alert"])
    for r in rows:
        writer.writerow([r["po_id"], r["supplier_name"], r["material_name"], r["qty_dipesan"], r["qty_diterima"], r["sisa_pesanan"], r["fulfillment_pct"], r["tanggal_kirim"], r["status"], r["alert_state"]])
    return output.getvalue()


def export_po_report_pdf(db: Session) -> bytes:
    rows = get_po_monitoring(db)
    pdf = FPDF(orientation="L")
    pdf.add_page()
    pdf.set_font("Helvetica", "B", 14)
    pdf.cell(0, 10, "PT MEGAH ABADI - LAPORAN MONITORING PROCUREMENT PO", ln=True)
    pdf.set_font("Helvetica", "B", 8)
    headers = [("PO ID", 28), ("Supplier", 55), ("Material", 55), ("Pesan", 20), ("Terima", 20), ("Sisa", 20), ("%", 16), ("Deadline", 24), ("Status", 32)]
    for h, w in headers:
        pdf.cell(w, 7, h, 1)
    pdf.ln()
    pdf.set_font("Helvetica", "", 8)
    for r in rows:
        pdf.cell(28, 6, r["po_id"], 1)
        pdf.cell(55, 6, r["supplier_name"][:28], 1)
        pdf.cell(55, 6, r["material_name"][:28], 1)
        pdf.cell(20, 6, f"{r['qty_dipesan']:.2f}", 1, 0, "R")
        pdf.cell(20, 6, f"{r['qty_diterima']:.2f}", 1, 0, "R")
        pdf.cell(20, 6, f"{r['sisa_pesanan']:.2f}", 1, 0, "R")
        pdf.cell(16, 6, f"{r['fulfillment_pct']:.0f}%", 1, 0, "R")
        pdf.cell(24, 6, r["tanggal_kirim"], 1)
        pdf.cell(32, 6, r["status"][:18], 1, 1)
    return bytes(pdf.output())
