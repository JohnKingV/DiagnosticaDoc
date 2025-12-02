# app/deps.py
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.core.security import SECRET_KEY, ALGORITHM

# Permitir uso sin token para endpoints públicos
oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/auth/token",
    auto_error=False
)


def get_current_user(
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:

    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="No autenticado",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if not token:
        raise credentials_exception

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        sub = payload.get("sub")
        if sub is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    sub_str = str(sub)
    try:
        user_id = int(sub_str)
        user = db.get(User, user_id)
    except (TypeError, ValueError):
        user = db.query(User).filter(User.email == sub_str).first()

    if not user or not user.is_active:
        raise credentials_exception

    return user


def require_roles(*allowed_roles):
    def _dep(user: User = Depends(get_current_user)) -> User:
        if allowed_roles:
            if user.role not in allowed_roles:
                raise HTTPException(403, "No tienes permisos suficientes")
        return user
    return _dep


def get_current_user_optional(
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> Optional[User]:

    if not token:
        return None

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        sub = payload.get("sub")
        if sub is None:
            return None
    except JWTError:
        return None

    sub_str = str(sub)
    try:
        user_id = int(sub_str)
        user = db.get(User, user_id)
    except (TypeError, ValueError):
        user = db.query(User).filter(User.email == sub_str).first()

    if not user or not user.is_active:
        return None

    return user
