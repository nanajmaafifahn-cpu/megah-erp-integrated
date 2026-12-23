import asyncio
from fastapi import APIRouter, Depends, HTTPException, Query, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.events import broker, format_sse
from app.core.rbac import ALL_ROLES, ROLE_ADMIN, ROLE_MANAGEMENT, ROLE_MODULES, get_current_user, require_roles
from app.core.security import create_access_token, hash_password, verify_password
from app.models import ApprovalRule, AuditLog, Branch, Employee, Notification, SystemConfig, User
from app.repositories.common import log_audit, to_float

router = APIRouter(tags=["Auth & System"])


class LoginRequest(BaseModel):
    username: str
    password: str
    client: str = "100"
    branch: str = "HO"
    lang: str = "id"


class ConfigUpdate(BaseModel):
    config_value: str


class ApprovalRuleIn(BaseModel):
    doc_type: str
    level: int
    min_value: float = 0
    max_value: float | None = None
    min_qty: float = 0
    required_role: str
    description: str = ""
    is_active: bool = True


class UserCreateIn(BaseModel):
    username: str
    password: str
    role: str
    nama: str | None = None
    jabatan: str | None = None
    departemen: str | None = None
    batas_approval: float = 0
    branch_code: str = "HO"
    employee_id: str | None = None
    default_client: str = "100"


class UserUpdateIn(BaseModel):
    role: str | None = None
    is_active: bool | None = None
    default_client: str | None = None
    branch_code: str | None = None
    batas_approval: float | None = None
    new_password: str | None = None


@router.get("/api/health")
def health():
    return {"status": "ok", "service": "MEGAH ABADI Procurement ERP"}


@router.get("/api/systems")
def list_systems(db: Session = Depends(get_db)):
    branches = db.query(Branch).filter(Branch.is_active.is_(True)).all()
    return [
        {
            "system_id": "MAB-PRD" if b.is_head_office else f"MAB-{b.branch_code}",
            "client": b.client_code,
            "branch_code": b.branch_code,
            "nama_cabang": b.nama_cabang,
            "kota": b.kota,
            "description": f"PT Megah Abadi - {b.nama_cabang} (Client {b.client_code})",
        }
        for b in branches
    ]


@router.post("/api/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == payload.username.strip(), User.is_active.is_(True)).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Username atau password tidak sesuai.")
    branch = db.query(Branch).filter(Branch.client_code == payload.client, Branch.is_active.is_(True)).first()
    branch_code = branch.branch_code if branch else payload.branch
    token = create_access_token({
        "sub": user.username,
        "role": user.role,
        "client": payload.client,
        "branch": branch_code,
        "lang": payload.lang,
    })
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "user_id": user.user_id,
            "username": user.username,
            "role": user.role,
            "nama": user.employee.nama if user.employee else user.username,
            "departemen": user.employee.departemen if user.employee else "-",
            "employee_id": user.employee_id,
            "batas_approval": to_float(user.employee.batas_approval) if user.employee else 0,
            "client": payload.client,
            "branch_code": branch_code,
            "lang": payload.lang,
            "modules": ROLE_MODULES.get(user.role, []),
        },
    }


@router.get("/api/auth/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    inv_cfg = db.query(SystemConfig).filter(SystemConfig.config_key == "enable_invoice_verification").first()
    inv_enabled = (inv_cfg.config_value.lower() == "true") if inv_cfg else False
    return {
        "user_id": user.user_id,
        "username": user.username,
        "role": user.role,
        "nama": user.employee.nama if user.employee else user.username,
        "departemen": user.employee.departemen if user.employee else "-",
        "employee_id": user.employee_id,
        "batas_approval": to_float(user.employee.batas_approval) if user.employee else 0,
        "client": getattr(user, "_session_client", "100"),
        "branch_code": getattr(user, "_session_branch", "HO"),
        "lang": getattr(user, "_session_lang", "id"),
        "modules": ROLE_MODULES.get(user.role, []),
        "enable_invoice_verification": inv_enabled,
    }


@router.get("/api/auth/users", dependencies=[Depends(require_roles([ROLE_ADMIN]))])
def list_users(db: Session = Depends(get_db)):
    rows = db.query(User).order_by(User.user_id.asc()).all()
    return {
        "roles": ALL_ROLES,
        "users": [
            {
                "user_id": u.user_id,
                "username": u.username,
                "role": u.role,
                "nama": u.employee.nama if u.employee else u.username,
                "jabatan": u.employee.jabatan if u.employee else u.role,
                "departemen": u.employee.departemen if u.employee else u.role,
                "batas_approval": to_float(u.employee.batas_approval) if u.employee else 0,
                "employee_id": u.employee_id,
                "branch_code": u.employee.branch_code if u.employee else "HO",
                "default_client": u.default_client,
                "is_active": u.is_active,
                "modules": ROLE_MODULES.get(u.role, []),
            }
            for u in rows
        ],
    }


@router.post("/api/auth/users", dependencies=[Depends(require_roles([ROLE_ADMIN]))])
def create_user(payload: UserCreateIn, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    uname = payload.username.strip().lower()
    if not uname or len(payload.password) < 4:
        raise HTTPException(status_code=400, detail="Username wajib diisi dan password minimal 4 karakter.")
    if payload.role not in ALL_ROLES:
        raise HTTPException(status_code=400, detail=f"Role tidak valid. Pilih salah satu: {', '.join(ALL_ROLES)}.")
    if db.query(User).filter(User.username == uname).first():
        raise HTTPException(status_code=409, detail="Username sudah digunakan.")

    emp_id = payload.employee_id
    if not emp_id:
        count = db.query(Employee).count() + 1
        emp_id = f"EMP-{count:03d}"
        while db.query(Employee).filter(Employee.employee_id == emp_id).first():
            count += 1
            emp_id = f"EMP-{count:03d}"
        default_limit = {
            "Admin": 999999999,
            "Manajemen": 500000000,
            "Purchasing": 50000000,
            "Finance": 20000000,
            "PPIC": 10000000,
            "Production": 5000000,
            "Warehouse": 5000000,
        }.get(payload.role, 0)
        emp = Employee(
            employee_id=emp_id,
            nama=(payload.nama or uname).strip(),
            jabatan=(payload.jabatan or f"Staff {payload.role}").strip(),
            departemen=(payload.departemen or payload.role).strip(),
            batas_approval=payload.batas_approval or default_limit,
            branch_code=payload.branch_code or "HO",
            email=f"{uname}@megahabadi.co.id",
        )
        db.add(emp)
        db.flush()

    client_code = payload.default_client or ("200" if payload.branch_code == "SBY" else "100")
    u = User(
        username=uname,
        password_hash=hash_password(payload.password),
        role=payload.role,
        employee_id=emp_id,
        default_client=client_code,
    )
    db.add(u)
    db.flush()
    log_audit(db, "USER", str(u.user_id), "CREATE", current.user_id, None, {"username": u.username, "role": u.role, "branch": payload.branch_code})
    db.commit()
    return {
        "user_id": u.user_id,
        "username": u.username,
        "role": u.role,
        "employee_id": u.employee_id,
        "default_client": u.default_client,
        "modules": ROLE_MODULES.get(u.role, []),
    }


@router.put("/api/auth/users/{user_id}", dependencies=[Depends(require_roles([ROLE_ADMIN]))])
def update_user(user_id: int, payload: UserUpdateIn, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    u = db.query(User).filter(User.user_id == user_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="Pengguna tidak ditemukan.")
    before = {"role": u.role, "is_active": u.is_active, "default_client": u.default_client}
    if payload.role is not None:
        if payload.role not in ALL_ROLES:
            raise HTTPException(status_code=400, detail="Role tidak valid.")
        u.role = payload.role
    if payload.is_active is not None:
        u.is_active = payload.is_active
    if payload.default_client is not None:
        u.default_client = payload.default_client
    if payload.new_password:
        if len(payload.new_password) < 4:
            raise HTTPException(status_code=400, detail="Password baru minimal 4 karakter.")
        u.password_hash = hash_password(payload.new_password)
    if u.employee:
        if payload.branch_code is not None:
            u.employee.branch_code = payload.branch_code
        if payload.batas_approval is not None:
            u.employee.batas_approval = payload.batas_approval
    log_audit(db, "USER", str(user_id), "UPDATE", current.user_id, before, {"role": u.role, "is_active": u.is_active, "password_reset": bool(payload.new_password)})
    db.commit()
    return {"user_id": u.user_id, "username": u.username, "role": u.role, "is_active": u.is_active}


@router.get("/api/configs")
def list_configs(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    rows = db.query(SystemConfig).order_by(SystemConfig.config_key.asc()).all()
    return [{"config_key": r.config_key, "config_value": r.config_value, "description": r.description} for r in rows]


@router.put("/api/configs/{config_key}", dependencies=[Depends(require_roles([ROLE_ADMIN]))])
def update_config(config_key: str, payload: ConfigUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    row = db.query(SystemConfig).filter(SystemConfig.config_key == config_key).first()
    if not row:
        row = SystemConfig(config_key=config_key, config_value=payload.config_value, description="")
        db.add(row)
        before = None
    else:
        before = row.config_value
        row.config_value = payload.config_value
    log_audit(db, "CONFIG", config_key, "UPDATE", user.user_id, {"value": before}, {"value": payload.config_value})
    db.commit()
    broker.publish_sync("config_updated", {"key": config_key, "value": payload.config_value})
    return {"config_key": row.config_key, "config_value": row.config_value, "description": row.description}


@router.get("/api/approval-rules")
def list_approval_rules(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    rows = db.query(ApprovalRule).order_by(ApprovalRule.doc_type, ApprovalRule.level).all()
    return [
        {
            "rule_id": r.rule_id,
            "doc_type": r.doc_type,
            "level": r.level,
            "min_value": to_float(r.min_value),
            "max_value": to_float(r.max_value) if r.max_value is not None else None,
            "min_qty": to_float(r.min_qty),
            "required_role": r.required_role,
            "description": r.description,
            "is_active": r.is_active,
        }
        for r in rows
    ]


@router.post("/api/approval-rules", dependencies=[Depends(require_roles([ROLE_ADMIN]))])
def create_approval_rule(payload: ApprovalRuleIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    r = ApprovalRule(**payload.model_dump())
    db.add(r)
    db.flush()
    log_audit(db, "APPROVAL_RULE", str(r.rule_id), "CREATE", user.user_id, None, payload.model_dump())
    db.commit()
    return {"rule_id": r.rule_id, **payload.model_dump()}


@router.put("/api/approval-rules/{rule_id}", dependencies=[Depends(require_roles([ROLE_ADMIN]))])
def update_approval_rule(rule_id: int, payload: ApprovalRuleIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    r = db.query(ApprovalRule).filter(ApprovalRule.rule_id == rule_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Aturan approval tidak ditemukan.")
    for k, v in payload.model_dump().items():
        setattr(r, k, v)
    log_audit(db, "APPROVAL_RULE", str(rule_id), "UPDATE", user.user_id, None, payload.model_dump())
    db.commit()
    return {"rule_id": r.rule_id, **payload.model_dump()}


@router.get("/api/audit-logs", dependencies=[Depends(require_roles([ROLE_ADMIN, ROLE_MANAGEMENT]))])
def list_audit_logs(entity: str | None = None, limit: int = Query(100, le=500), db: Session = Depends(get_db)):
    q = db.query(AuditLog)
    if entity:
        q = q.filter(AuditLog.entity == entity)
    rows = q.order_by(AuditLog.log_id.desc()).limit(limit).all()
    return [
        {
            "log_id": r.log_id,
            "entity": r.entity,
            "entity_id": r.entity_id,
            "aksi": r.aksi,
            "user": r.user.username if r.user else "system",
            "waktu": r.waktu.isoformat() if r.waktu else None,
            "nilai_sebelum": r.nilai_sebelum,
            "nilai_sesudah": r.nilai_sesudah,
        }
        for r in rows
    ]


@router.get("/api/notifications")
def list_notifications(unread_only: bool = False, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    q = db.query(Notification)
    if user.role not in [ROLE_ADMIN, ROLE_MANAGEMENT]:
        q = q.filter((Notification.target_role.is_(None)) | (Notification.target_role == user.role))
    if unread_only:
        q = q.filter(Notification.is_read.is_(False))
    rows = q.order_by(Notification.notification_id.desc()).limit(50).all()
    return [
        {
            "notification_id": n.notification_id,
            "tipe": n.tipe,
            "judul": n.judul,
            "pesan": n.pesan,
            "entity": n.entity,
            "entity_id": n.entity_id,
            "target_role": n.target_role,
            "is_read": n.is_read,
            "created_at": n.created_at.isoformat() if n.created_at else None,
        }
        for n in rows
    ]


@router.post("/api/notifications/{notification_id}/read")
def mark_notification_read(notification_id: int, db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    n = db.query(Notification).filter(Notification.notification_id == notification_id).first()
    if not n:
        raise HTTPException(status_code=404, detail="Notifikasi tidak ditemukan.")
    n.is_read = True
    db.commit()
    return {"ok": True}


@router.get("/api/events")
async def sse_events(request: Request):
    broker.set_loop(asyncio.get_running_loop())
    queue = broker.subscribe()

    async def event_stream():
        try:
            yield format_sse({"type": "connected", "payload": {"status": "ok"}})
            while True:
                if await request.is_disconnected():
                    break
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=20.0)
                    yield format_sse(event)
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
        finally:
            broker.unsubscribe(queue)

    return StreamingResponse(event_stream(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@router.websocket("/ws/events")
async def ws_events(websocket: WebSocket):
    await websocket.accept()
    broker.set_loop(asyncio.get_running_loop())
    queue = broker.subscribe()
    try:
        while True:
            event = await queue.get()
            await websocket.send_json(event)
    except WebSocketDisconnect:
        pass
    finally:
        broker.unsubscribe(queue)
