from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import UserRole
from ..services.permissions import PERMISSIONS

router = APIRouter(prefix="/api", tags=["roles"])


@router.get("/roles")
def roles():
    """Permission matrix; the UI uses this to enable/disable controls."""
    return {r.value: sorted(p) for r, p in PERMISSIONS.items()}


@router.get("/users")
def users(db: Session = Depends(get_db)):
    return [{"name": u.user_name, "role": u.role} for u in db.query(UserRole).all()]
