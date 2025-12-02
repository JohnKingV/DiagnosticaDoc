from pathlib import Path
import os

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status,
    UploadFile,
    File,
)
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from sqlalchemy import func, text

from app.database import get_db
from app.models import Usuario as User, UserRole, Paciente, Medico
from app.schemas import (
    UserCreate,
    Token,
    TokenWithUser,
    LoginIn,
    UserOut,
    UserUpdateMe,
    PasswordChange,
    RequestSetPassword,
    ValidateTokenOut,
    SetPasswordIn,
)
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_setpwd_token,
    parse_setpwd_token,
)
from app.deps import get_current_user
from app.core.mailer import build_email_set_password, send_email

router = APIRouter(prefix="/auth", tags=["auth"])

FRONTEND_BASE_URL = os.getenv("FRONTEND_BASE_URL", "http://localhost:5173")

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
AVATAR_DIR = ROOT_DIR / "media" / "avatars"
AVATAR_DIR.mkdir(parents=True, exist_ok=True)


# ============================================================
# Registro: crea Usuario + Paciente automáticamente
# ============================================================
@router.post(
    "/register",
    response_model=UserOut,
    status_code=201,
    name="auth_register",
)
def register_user(payload: UserCreate, db: Session = Depends(get_db)):

    # Validar rol
    try:
        role = UserRole(payload.role.lower())
    except Exception:
        raise HTTPException(
            status_code=422,
            detail="Rol inválido: use admin, medico o paciente",
        )

    # Email único
    email_norm = payload.email.strip().lower()
    exists = (
        db.query(User)
        .filter(func.lower(User.email) == email_norm)
        .first()
    )
    if exists:
        raise HTTPException(status_code=400, detail="Email ya registrado")

    # Crear usuario
    user = User(
        email=email_norm,
        full_name=(payload.full_name or "").strip(),
        password_hash=hash_password(payload.password),
        role=role,
        is_active=True,
    )

    db.add(user)
    db.flush()  # obtener user.id

    # Crear registro en pacientes si corresponde
    if role == UserRole.paciente:

        full = (payload.full_name or "").strip()
        partes = full.split(" ", 1)
        nombres = partes[0]
        apellidos = partes[1] if len(partes) > 1 else ""

        paciente = Paciente(
            user_id=user.id,
            nombres=nombres,
            apellidos=apellidos,
            documento=None,
            telefono=None,
            fecha_nacimiento=None,
            email=user.email,
        )
        db.add(paciente)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="No se pudo registrar")

    db.refresh(user)
    return user


# ============================================================
# Login JSON - AHORA INCLUYE medico_id
# ============================================================
@router.post(
    "/login",
    response_model=TokenWithUser,
    name="auth_login_json",
)
def login_json(data: LoginIn, db: Session = Depends(get_db)):
    email_norm = data.email.strip().lower()

    user = (
        db.query(User)
        .filter(func.lower(User.email) == email_norm)
        .first()
    )

    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Credenciales inválidas")

    if not user.is_active:
        raise HTTPException(status_code=400, detail="Usuario inactivo")

    # === Obtener médico asociado ===
    medico = db.query(Medico).filter(Medico.user_id == user.id).first()

    token = create_access_token(
        {"sub": user.email, "role": user.role.value, "uid": user.id}
    )

    # Convertimos UserOut a dict y agregamos medico_id
    user_out = UserOut.model_validate(user).model_dump()
    user_out["medico_id"] = medico.id if medico else None

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user_out,
    }


# ============================================================
# Login OAuth2 (solo token)
# ============================================================
@router.post(
    "/token",
    response_model=Token,
    name="auth_token_password",
)
def login_token(
    form: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    email_norm = form.username.strip().lower()

    user = (
        db.query(User)
        .filter(func.lower(User.email) == email_norm)
        .first()
    )

    if not user or not verify_password(form.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Credenciales inválidas")

    if not user.is_active:
        raise HTTPException(status_code=400, detail="Usuario inactivo")

    token = create_access_token(
        {"sub": user.email, "role": user.role.value, "uid": user.id}
    )
    return {"access_token": token, "token_type": "bearer"}


# ============================================================
# Perfil actual - AHORA INCLUYE medico_id
# ============================================================
@router.get(
    "/me",
    response_model=UserOut,
    name="auth_me",
)
def me(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    medico = db.query(Medico).filter(Medico.user_id == user.id).first()

    out = UserOut.model_validate(user).model_dump()
    out["medico_id"] = medico.id if medico else None

    return out


# ============================================================
# Actualizar perfil
# ============================================================
@router.patch(
    "/me",
    response_model=UserOut,
    name="auth_update_me",
)
def update_me(
    payload: UserUpdateMe,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    if payload.email:
        email_norm = payload.email.strip().lower()
        if email_norm != current_user.email:
            exists = (
                db.query(User)
                .filter(func.lower(User.email) == email_norm)
                .first()
            )
            if exists:
                raise HTTPException(status_code=409, detail="Email ya está en uso")
            current_user.email = email_norm

    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()

    if payload.avatar_url is not None:
        value = payload.avatar_url.strip()
        current_user.avatar_url = value or None

    try:
        db.add(current_user)
        db.commit()
        db.refresh(current_user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Conflicto de datos")

    # devolver con medico_id
    medico = db.query(Medico).filter(Medico.user_id == current_user.id).first()
    out = UserOut.model_validate(current_user).model_dump()
    out["medico_id"] = medico.id if medico else None

    return out


# ============================================================
# Subir avatar
# ============================================================
@router.post(
    "/me/avatar",
    response_model=UserOut,
    name="auth_upload_avatar",
)
async def upload_avatar(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    allowed_ext = {".jpg", ".jpeg", ".png", ".webp"}
    ext = Path(file.filename).suffix.lower()
    if ext not in allowed_ext:
        raise HTTPException(status_code=400, detail="Formato de imagen no permitido")

    filename = f"user-{current_user.id}{ext}"
    dest_path = AVATAR_DIR / filename

    content = await file.read()
    dest_path.write_bytes(content)

    current_user.avatar_url = f"/media/avatars/{filename}"

    db.add(current_user)
    db.commit()
    db.refresh(current_user)

    # devolver con medico_id
    medico = db.query(Medico).filter(Medico.user_id == current_user.id).first()
    out = UserOut.model_validate(current_user).model_dump()
    out["medico_id"] = medico.id if medico else None

    return out


# ============================================================
# Cambiar contraseña
# ============================================================
@router.post(
    "/change-password",
    status_code=200,
)
def change_password(
    payload: PasswordChange,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="La contraseña actual no es válida")

    if payload.current_password == payload.new_password:
        raise HTTPException(status_code=400, detail="La nueva contraseña no puede ser igual a la actual")

    current_user.password_hash = hash_password(payload.new_password)

    try:
        db.add(current_user)
        db.commit()
        db.refresh(current_user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=500, detail="Error al actualizar contraseña")

    return {"ok": True}


# ============================================================
# Request set-password
# ============================================================
@router.post(
    "/request-set-password",
    status_code=204,
)
def request_set_password(
    payload: RequestSetPassword,
    db: Session = Depends(get_db),
):
    email_norm = payload.email.strip().lower()
    user = (
        db.query(User)
        .filter(func.lower(User.email) == email_norm)
        .first()
    )

    if user and user.is_active:
        token = create_setpwd_token(user.email, expires_minutes=60)
        link = f"{FRONTEND_BASE_URL}/set-password?token={token}"
        try:
            msg = build_email_set_password(to_email=user.email, link=link)
            send_email(msg)
        except Exception:
            pass
    return


# ============================================================
# Validate token set-password
# ============================================================
@router.get(
    "/validate-set-password",
    response_model=ValidateTokenOut,
)
def validate_set_password_token(token: str, db: Session = Depends(get_db)):
    email = parse_setpwd_token(token)
    if not email:
        return ValidateTokenOut(email="invalid@example.com", valid=False)

    email_norm = email.strip().lower()
    user = (
        db.query(User)
        .filter(func.lower(User.email) == email_norm)
        .first()
    )
    return ValidateTokenOut(email=email_norm, valid=bool(user and user.is_active))


# ============================================================
# Set password final
# ============================================================
@router.post(
    "/set-password",
    status_code=200,
)
def set_password(body: SetPasswordIn, db: Session = Depends(get_db)):
    email = parse_setpwd_token(body.token)
    if not email:
        raise HTTPException(status_code=400, detail="Token inválido o expirado")

    email_norm = email.strip().lower()
    user = (
        db.query(User)
        .filter(func.lower(User.email) == email_norm)
        .first()
    )

    if not user or not user.is_active:
        raise HTTPException(status_code=404, detail="Usuario no encontrado o inactivo")

    user.password_hash = hash_password(body.new_password)

    db.add(user)
    db.commit()
    db.refresh(user)

    return {"ok": True}
