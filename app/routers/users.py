from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import schemas, services
from ..database import get_db
from ..deps import get_current_user
from ..models import User, UserRole

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("", response_model=list[schemas.UserShort])
def list_users(
    role: Optional[UserRole] = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Names and roles only (no emails). Used to pick team members and judges."""
    return services.list_users(db, role)
