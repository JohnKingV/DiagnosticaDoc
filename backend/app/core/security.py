# app/core/security.py
import os
from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any

from jose import jwt, JWTError
from passlib.context import CryptContext
from passlib.exc import UnknownHashError

# ========================
# Config
# ========================
# En producción DEBES sobreescribir SECRET_KEY por variable de entorno segura
SECRET_KEY: str = os.getenv("SECRET_KEY", "cambia-esta-clave-en-produccion")
ALGORITHM: str = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES: int = int(
    os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "120")
)

# Contexto de hash de contraseñas (bcrypt)
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


# ========================
# Password helpers
# ========================
def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Compara contraseña en texto plano con el hash guardado.

    NOTA:
    - Intentamos primero verificar como hash (bcrypt).
    - Si el formato no se reconoce (usuarios antiguos con texto plano),
      hacemos una comparación directa.
    - Idealmente, cuando migres todo a bcrypt, elimina el fallback.
    """
    if not hashed_password:
        return False

    try:
        return pwd_context.verify(plain_password, hashed_password)
    except UnknownHashError:
        # ⚠️ Fallback solo para desarrollo / cuentas antiguas
        return plain_password == hashed_password


def hash_password(plain_password: str) -> str:
    """Genera y devuelve el hash seguro de la contraseña."""
    return pwd_context.hash(plain_password)


# ========================
# JWT helpers
# ========================
def create_access_token(
    data: Dict[str, Any],
    expires_delta: Optional[timedelta] = None,
) -> str:
    """
    Crea un JWT de acceso.
    - `data` debería incluir al menos un `sub` (subject), idealmente el id del usuario.
    - Añade `iat` y `exp`.
    """
    to_encode = data.copy()
    now = datetime.now(timezone.utc)

    if expires_delta is None:
        expires_delta = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)

    expire = now + expires_delta
    to_encode.update({"iat": now, "exp": expire})

    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def create_setpwd_token(email: str, expires_minutes: int = 60) -> str:
    """
    Token especial de un solo uso para flujos de "set password" / recuperación.
    Scope = 'set_password'.
    """
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=expires_minutes)

    payload = {
        "sub": email,
        "scope": "set_password",
        "iat": now,
        "exp": expire,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def parse_setpwd_token(token: str) -> Optional[str]:
    """
    Valida el token de set-password y retorna el email si es válido.
    Devuelve None si el token es inválido, expiró o el scope no coincide.
    """
    try:
        data = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        if data.get("scope") != "set_password":
            return None
        return data.get("sub")
    except JWTError:
        return None
