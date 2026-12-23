from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any
from sqlalchemy.orm import Session
from app.models.master import AuditLog, DocumentSequence, SystemConfig


def to_float(val: Any) -> float:
    if val is None:
        return 0.0
    if isinstance(val, Decimal):
        return float(val)
    return float(val)


def next_doc_number(db: Session, doc_type: str, ref_date: date | None = None, width: int = 4) -> str:
    d = ref_date or date.today()
    period = f"{d.year}"
    seq = (
        db.query(DocumentSequence)
        .filter(DocumentSequence.doc_type == doc_type, DocumentSequence.period_key == period)
        .with_for_update()
        .first()
    )
    if not seq:
        seq = DocumentSequence(doc_type=doc_type, period_key=period, last_number=0)
        db.add(seq)
        db.flush()
    seq.last_number += 1
    db.flush()
    return f"{doc_type}-{period}-{seq.last_number:0{width}d}"


def next_lot_serial_number(db: Session, prefix: str, ref_date: date | None = None, width: int = 4) -> str:
    d = ref_date or date.today()
    yymmdd = d.strftime("%y%m%d")
    doc_type = f"SN_{prefix}"
    seq = (
        db.query(DocumentSequence)
        .filter(DocumentSequence.doc_type == doc_type, DocumentSequence.period_key == yymmdd)
        .with_for_update()
        .first()
    )
    if not seq:
        seq = DocumentSequence(doc_type=doc_type, period_key=yymmdd, last_number=0)
        db.add(seq)
        db.flush()
    seq.last_number += 1
    db.flush()
    fmt = get_config_value(db, "serial_format", "{PREFIX}-{YYMMDD}-{SEQ:04d}")
    return fmt.format(PREFIX=prefix, YYMMDD=yymmdd, SEQ=seq.last_number)


def get_config_value(db: Session, key: str, default: str = "") -> str:
    row = db.query(SystemConfig).filter(SystemConfig.config_key == key).first()
    return row.config_value if row else default


def log_audit(
    db: Session,
    entity: str,
    entity_id: str,
    aksi: str,
    user_id: int | None = None,
    nilai_sebelum: dict | None = None,
    nilai_sesudah: dict | None = None,
) -> AuditLog:
    entry = AuditLog(
        entity=entity,
        entity_id=str(entity_id),
        aksi=aksi,
        user_id=user_id,
        waktu=datetime.now(timezone.utc),
        nilai_sebelum=nilai_sebelum,
        nilai_sesudah=nilai_sesudah,
    )
    db.add(entry)
    db.flush()
    return entry
