"""Vercel entry point for the Procurement module (teammate's FastAPI backend in procurement/app).

Integration glue only; the module code is unchanged:
- the web calls the module under /api/proc/... (the rest of /api belongs to the Node backend),
  so the prefix is mapped back to /api/... before the request reaches FastAPI;
- the module keeps its tables in its own Postgres schema "procurement" in the shared database;
- the internal procurement users shown in the module's login (lano, bagas, arindo) are added.
"""
import os
import sys
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "procurement"))

SCHEMA = "procurement"
url = os.environ.get("DATABASE_URL_UNPOOLED") or os.environ.get("DATABASE_URL", "")
for prefix in ("postgres://", "postgresql://"):
    if url.startswith(prefix):
        import psycopg2

        rest = url[len(prefix):]
        conn = psycopg2.connect("postgresql://" + rest)
        conn.autocommit = True
        with conn.cursor() as cur:
            cur.execute(f"CREATE SCHEMA IF NOT EXISTS {SCHEMA}")
        conn.close()
        sep = "&" if "?" in rest else "?"
        os.environ["DATABASE_URL"] = f"postgresql+psycopg2://{rest}{sep}options=-csearch_path%3D{SCHEMA}"
        break
# The function file system is read-only except /tmp (QI photo uploads).
os.environ.setdefault("UPLOAD_DIR", "/tmp/uploads")

from app.main import app as proc_app  # noqa: E402
from app.core.database import Base, SessionLocal, engine  # noqa: E402
from app.core.seed import seed_database  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.models.master import Employee, User  # noqa: E402

# Internal procurement users listed on the module's login page
TEAM = [
    ("lano", "EMP-008", "Lano", "Direktur Operasional", "Manajemen", "Manajemen", "500000000"),
    ("bagas", "EMP-009", "Bagas", "Staff Purchasing", "Purchasing", "Purchasing", "50000000"),
    ("arindo", "EMP-010", "Arindo", "Staff Gudang", "Warehouse", "Warehouse", "5000000"),
]


def _prepare():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        for username, emp_id, nama, jabatan, dept, role, limit in TEAM:
            if db.query(User).filter(User.username == username).first():
                continue
            if not db.get(Employee, emp_id):
                db.add(Employee(employee_id=emp_id, nama=nama, jabatan=jabatan, departemen=dept,
                                batas_approval=Decimal(limit), branch_code="HO"))
                db.flush()
            db.add(User(username=username, password_hash=hash_password("Demo@123"), role=role,
                        employee_id=emp_id, default_client="100"))
        db.commit()
    finally:
        db.close()


_prepare()


async def app(scope, receive, send):
    """Map /api/proc/... to the module's own /api/... paths."""
    if scope["type"] in ("http", "websocket"):
        path = scope.get("path", "")
        if path.startswith("/api/proc/") or path == "/api/proc":
            new = "/api/" + path[len("/api/proc/"):]
            scope = dict(scope, path=new, raw_path=new.encode())
    await proc_app(scope, receive, send)
