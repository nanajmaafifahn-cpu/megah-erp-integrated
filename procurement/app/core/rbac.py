from typing import Iterable
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import decode_access_token
from app.models.master import User

bearer_scheme = HTTPBearer(auto_error=False)

# Role names aligned with specification
ROLE_ADMIN = "Admin"
ROLE_MANAGEMENT = "Manajemen"
ROLE_PPIC = "PPIC"
ROLE_PRODUCTION = "Production"
ROLE_WAREHOUSE = "Warehouse"
ROLE_PURCHASING = "Purchasing"
ROLE_FINANCE = "Finance"

ALL_ROLES = [
    ROLE_ADMIN,
    ROLE_MANAGEMENT,
    ROLE_PPIC,
    ROLE_PRODUCTION,
    ROLE_WAREHOUSE,
    ROLE_PURCHASING,
    ROLE_FINANCE,
]

# Modules allowed per role (UI & backend authorization map)
ROLE_MODULES: dict[str, list[str]] = {
    ROLE_ADMIN: ["*"],
    ROLE_MANAGEMENT: ["dashboard", "mrp", "mr", "pr", "supplier", "rfq", "po", "monitoring", "gr", "inventory", "master", "invoice", "audit"],
    ROLE_PPIC: ["dashboard", "mrp", "mr", "pr", "inventory", "master"],
    ROLE_PRODUCTION: ["dashboard", "mr", "inventory"],
    ROLE_WAREHOUSE: ["dashboard", "mr", "po", "monitoring", "gr", "inventory"],
    ROLE_PURCHASING: ["dashboard", "mr", "pr", "supplier", "rfq", "po", "monitoring", "gr", "master"],
    ROLE_FINANCE: ["dashboard", "po", "gr", "invoice"],
}

# Sensitive supplier/price visibility restricted to Purchasing, Manajemen, Admin (and Finance for invoice verification)
PRICE_VISIBLE_ROLES = {ROLE_ADMIN, ROLE_MANAGEMENT, ROLE_PURCHASING, ROLE_FINANCE}
SUPPLIER_VISIBLE_ROLES = {ROLE_ADMIN, ROLE_MANAGEMENT, ROLE_PURCHASING}


def can_view_price(role: str) -> bool:
    return role in PRICE_VISIBLE_ROLES


def can_view_supplier(role: str) -> bool:
    return role in SUPPLIER_VISIBLE_ROLES


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Autentikasi diperlukan.")
    try:
        payload = decode_access_token(credentials.credentials)
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token tidak valid atau sudah kedaluwarsa.")
    username = payload.get("sub")
    if not username:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token tidak valid.")
    user = db.query(User).filter(User.username == username, User.is_active.is_(True)).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Pengguna tidak ditemukan atau tidak aktif.")
    # Attach runtime context from token (client, branch, language)
    user._session_client = payload.get("client", "100")
    user._session_branch = payload.get("branch", user.employee.branch_code if user.employee else "HO")
    user._session_lang = payload.get("lang", "id")
    return user


def require_roles(allowed: Iterable[str]):
    allowed_set = set(allowed)

    def _checker(user: User = Depends(get_current_user)) -> User:
        if user.role == ROLE_ADMIN or user.role in allowed_set:
            return user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Akses ditolak. Role '{user.role}' tidak memiliki izin untuk aksi ini.",
        )

    return _checker
