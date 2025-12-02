# app/routers/imagenes_router.py
from pathlib import Path
import uuid
from typing import List, Optional

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status,
    UploadFile,
    File,
    Form,
    Query,
)
from sqlalchemy.orm import Session

from app.deps import get_db, get_current_user
from app import models, schemas
from app.models import User, UserRole, Estudio, Imagen

router = APIRouter(prefix="/imagenes", tags=["Imagenes"])

# Carpeta donde se guardarán los archivos
UPLOAD_DIR = Path("media/imagenes")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


# =========================
# Helpers internos
# =========================
def _get_estudio_or_400(db: Session, estudio_id: int) -> Estudio:
    estudio = db.query(models.Estudio).filter(models.Estudio.id == estudio_id).first()
    if not estudio:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Estudio {estudio_id} no existe",
        )
    return estudio


def _get_imagen_or_404(db: Session, imagen_id: int) -> Imagen:
    img = db.query(models.Imagen).filter(models.Imagen.id == imagen_id).first()
    if not img:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Imagen {imagen_id} no encontrada",
        )
    return img


def _ensure_can_view_imagen(user: User, img: Imagen) -> None:
    """
    Quién puede ver una imagen:

    - admin: solo imágenes de estudios que él mismo creó
             (estudio.creado_por_id == user.id).
    - medico: solo imágenes de estudios donde él es el médico.
    - paciente: solo imágenes de estudios donde él es el paciente.
    """
    est = img.estudio

    if user.role == UserRole.admin:
        if est.creado_por_id != user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No puedes ver imágenes de estudios creados por otros usuarios",
            )
        return

    if user.role == UserRole.medico:
        if not user.medico or est.medico_id != user.medico.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No puedes ver imágenes de estudios de otros médicos",
            )
        return

    if user.role == UserRole.paciente:
        if not user.paciente or est.paciente_id != user.paciente.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No puedes ver imágenes de otros pacientes",
            )
        return

    # Otros roles
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="No tienes permisos para ver imágenes clínicas",
    )


def _ensure_can_edit_imagen(user: User, img: Imagen) -> None:
    """
    Quién puede crear/editar/borrar imágenes:

    - admin: solo imágenes de estudios que él mismo creó.
    - medico: solo imágenes de sus propios estudios.
    - paciente / otros: NO pueden crear ni editar ni borrar.
    """
    est = img.estudio

    if user.role == UserRole.admin:
        if est.creado_por_id != user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No puedes modificar imágenes de estudios creados por otros usuarios",
            )
        return

    if user.role == UserRole.medico:
        if not user.medico or est.medico_id != user.medico.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No puedes modificar imágenes de estudios de otros médicos",
            )
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="No tienes permisos para modificar imágenes clínicas",
    )


def _ensure_can_attach_to_estudio(user: User, estudio: Estudio) -> None:
    """
    Quién puede asociar imágenes a un estudio:

    - admin: solo a estudios creados por él mismo.
    - medico: solo al estudio donde él es el médico.
    """
    if user.role == UserRole.admin:
        if estudio.creado_por_id != user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No puedes adjuntar imágenes a estudios creados por otros usuarios",
            )
        return

    if user.role != UserRole.medico or not user.medico:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo el médico a cargo puede adjuntar imágenes al estudio",
        )

    if estudio.medico_id != user.medico.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No puedes adjuntar imágenes a estudios de otros médicos",
        )


# ============================================
# ENDPOINTS JSON (solo metadatos)
# ============================================
@router.get("", response_model=List[schemas.ImagenOut])
def listar_imagenes(
    estudio_id: Optional[int] = Query(
        None, description="Filtrar por estudio_id (opcional)"
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Lista de imágenes visible según rol:

    - admin: imágenes de estudios que él creó (puede filtrar por estudio_id).
    - medico: imágenes de sus estudios.
    - paciente: imágenes de sus estudios.
    """
    q = db.query(models.Imagen).join(models.Imagen.estudio)

    if estudio_id is not None:
        q = q.filter(models.Imagen.estudio_id == estudio_id)

    if current_user.role == UserRole.medico:
        if not current_user.medico:
            return []
        q = q.filter(models.Estudio.medico_id == current_user.medico.id)

    elif current_user.role == UserRole.paciente:
        if not current_user.paciente:
            return []
        q = q.filter(models.Estudio.paciente_id == current_user.paciente.id)

    elif current_user.role == UserRole.admin:
        # Admin solo ve imágenes de estudios que él creó
        q = q.filter(models.Estudio.creado_por_id == current_user.id)

    else:
        return []

    imgs = q.order_by(models.Imagen.id.desc()).all()
    return imgs


@router.post(
    "",
    response_model=schemas.ImagenOut,
    status_code=status.HTTP_201_CREATED,
)
def crear_imagen(
    payload: schemas.ImagenCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Crea un registro de imagen (solo metadatos, sin archivo).

    - MÉDICO: puede crear imágenes solo en estudios propios.
    - ADMIN: puede crear imágenes solo en estudios que él creó.
    """
    if current_user.role not in (UserRole.medico, UserRole.admin):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo usuarios con rol 'medico' o 'admin' pueden crear imágenes",
        )

    data = payload.model_dump()
    est = _get_estudio_or_400(db, data["estudio_id"])
    _ensure_can_attach_to_estudio(current_user, est)

    img = models.Imagen(**data)
    db.add(img)
    db.commit()
    db.refresh(img)
    return img


@router.patch(
    "/{imagen_id}",
    response_model=schemas.ImagenOut,
    status_code=status.HTTP_200_OK,
)
def actualizar_imagen(
    imagen_id: int,
    payload: schemas.ImagenUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    img = _get_imagen_or_404(db, imagen_id)
    _ensure_can_edit_imagen(current_user, img)

    data = payload.model_dump(exclude_unset=True)
    if "estudio_id" in data:
        est = _get_estudio_or_400(db, data["estudio_id"])
        _ensure_can_attach_to_estudio(current_user, est)
        img.estudio_id = data["estudio_id"]

    for k, v in data.items():
        if k != "estudio_id":
            setattr(img, k, v)

    db.add(img)
    db.commit()
    db.refresh(img)
    return img


@router.delete(
    "/{imagen_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def eliminar_imagen(
    imagen_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    img = _get_imagen_or_404(db, imagen_id)
    _ensure_can_edit_imagen(current_user, img)
    db.delete(img)
    db.commit()
    return None


# ============================================
# ENDPOINTS MULTIPART (archivo real)
# ============================================
@router.post(
    "/upload",
    response_model=schemas.ImagenOut,
    status_code=status.HTTP_201_CREATED,
)
async def subir_imagen(
    estudio_id: int = Form(...),
    file: UploadFile = File(...),
    filename: str | None = Form(None),
    mimetype: str | None = Form(None),
    size_bytes: int | None = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Crea una imagen NUEVA recibiendo un archivo real (multipart/form-data).

    - MÉDICO: puede subir imágenes solo a estudios propios.
    - ADMIN: puede subir imágenes solo a estudios que él creó.
    """
    if current_user.role not in (UserRole.medico, UserRole.admin):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo usuarios con rol 'medico' o 'admin' pueden subir imágenes",
        )

    est = _get_estudio_or_400(db, estudio_id)
    _ensure_can_attach_to_estudio(current_user, est)

    # Nombre de archivo
    original_name = filename or file.filename or "archivo"
    ext = Path(original_name).suffix or ""
    unique_name = f"{uuid.uuid4().hex}{ext}"
    out_path = UPLOAD_DIR / unique_name

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Archivo vacío")

    out_path.write_bytes(content)

    img = models.Imagen(
        estudio_id=estudio_id,
        filename=original_name,
        url=f"/media/imagenes/{unique_name}",
        mimetype=mimetype or file.content_type,
        size_bytes=size_bytes or len(content),
    )
    db.add(img)
    db.commit()
    db.refresh(img)
    return img


@router.patch(
    "/{imagen_id}/upload",
    response_model=schemas.ImagenOut,
    status_code=status.HTTP_200_OK,
)
async def actualizar_imagen_con_archivo(
    imagen_id: int,
    file: UploadFile = File(...),
    filename: str | None = Form(None),
    mimetype: str | None = Form(None),
    size_bytes: int | None = Form(None),
    estudio_id: int | None = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Actualiza el archivo físico de una imagen existente.

    - MÉDICO: puede hacerlo solo en estudios propios.
    - ADMIN: solo en estudios que él creó.
    - Permite opcionalmente cambiar:
      - estudio_id
      - filename, mimetype, size_bytes
    """
    img = _get_imagen_or_404(db, imagen_id)
    _ensure_can_edit_imagen(current_user, img)

    # Si quieren reasignar a otro estudio, verificar permisos
    if estudio_id is not None:
        est = _get_estudio_or_400(db, estudio_id)
        _ensure_can_attach_to_estudio(current_user, est)
        img.estudio_id = estudio_id
    else:
        # usamos el estudio actual
        est = img.estudio
        _ensure_can_attach_to_estudio(current_user, est)

    original_name = filename or file.filename or img.filename or "archivo"
    ext = Path(original_name).suffix or ""
    unique_name = f"{uuid.uuid4().hex}{ext}"
    out_path = UPLOAD_DIR / unique_name

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Archivo vacío")

    out_path.write_bytes(content)

    img.filename = original_name
    img.url = f"/media/imagenes/{unique_name}"
    img.mimetype = mimetype or file.content_type
    img.size_bytes = size_bytes or len(content)

    db.add(img)
    db.commit()
    db.refresh(img)
    return img
