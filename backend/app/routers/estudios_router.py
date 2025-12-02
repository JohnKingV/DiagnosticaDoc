# app/routers/estudios_router.py
from typing import List
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.deps import get_db, get_current_user
from app import models, schemas
from app.models import User, UserRole

router = APIRouter(prefix="/estudios", tags=["Estudios"])


# ===============================
# Helpers de permisos
# ===============================


def _ensure_can_create_estudio(current_user: User) -> None:
    """
    Sólo admin y médico pueden crear estudios.
    """
    if current_user.role not in (UserRole.admin, UserRole.medico):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para crear estudios",
        )


def _ensure_can_manage_estudio(current_user: User, estudio: models.Estudio) -> None:
    """
    Regla de acceso para ver/editar/borrar un estudio.

    - admin: sólo estudios que él mismo creó (creado_por_id == current_user.id)
    - medico: estudios donde:
        * es el médico asignado (medico_id == su medico.id), o
        * él mismo creó el estudio (creado_por_id == current_user.id)
    - paciente: sólo estudios donde es el paciente (paciente_id == su paciente.id)
    """
    # Admin
    if current_user.role == UserRole.admin:
        if estudio.creado_por_id is None or estudio.creado_por_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para acceder a este estudio",
            )
        return

    # Médico
    if current_user.role == UserRole.medico:
        medico = current_user.medico
        medico_id = medico.id if medico else None

        if (
            medico_id is not None
            and (
                estudio.medico_id == medico_id
                or estudio.creado_por_id == current_user.id
            )
        ):
            return

        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para acceder a este estudio",
        )

    # Paciente
    if current_user.role == UserRole.paciente:
        paciente = current_user.paciente
        paciente_id = paciente.id if paciente else None
        if paciente_id is None or estudio.paciente_id != paciente_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para acceder a este estudio",
            )
        return

    # Otros roles
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="No tienes permiso para acceder a este estudio",
    )


# ===============================
# Endpoints
# ===============================


@router.get(
    "",
    response_model=List[schemas.EstudioOut],
    summary="Listar estudios según el usuario autenticado",
)
def listar_estudios(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    - admin: sólo estudios creados por él (creado_por_id == current_user.id)
    - medico: estudios donde es el médico asignado O los que él mismo creó
    - paciente: sólo estudios donde él es el paciente
    - otros: lista vacía
    """
    q = db.query(models.Estudio)

    # ADMIN → sólo lo que él ha creado
    if current_user.role == UserRole.admin:
        q = q.filter(models.Estudio.creado_por_id == current_user.id)
        return q.order_by(models.Estudio.id.desc()).all()

    # MÉDICO → sus estudios
    if current_user.role == UserRole.medico:
        medico = current_user.medico
        medico_id = medico.id if medico else None

        if medico_id is None:
            return []

        q = q.filter(
            (models.Estudio.medico_id == medico_id)
            | (models.Estudio.creado_por_id == current_user.id)
        )
        return q.order_by(models.Estudio.id.desc()).all()

    # PACIENTE → sus propios estudios
    if current_user.role == UserRole.paciente:
        paciente = current_user.paciente
        paciente_id = paciente.id if paciente else None

        if paciente_id is None:
            return []

        q = q.filter(models.Estudio.paciente_id == paciente_id)
        return q.order_by(models.Estudio.id.desc()).all()

    # Otros roles → nada
    return []


@router.get(
    "/{estudio_id}",
    response_model=schemas.EstudioOut,
    summary="Obtener estudio por ID",
)
def obtener_estudio(
    estudio_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    estudio = db.query(models.Estudio).filter(models.Estudio.id == estudio_id).first()
    if not estudio:
        raise HTTPException(status_code=404, detail="Estudio no encontrado")

    _ensure_can_manage_estudio(current_user, estudio)
    return estudio


@router.post(
    "",
    response_model=schemas.EstudioOut,
    status_code=status.HTTP_201_CREATED,
    summary="Crear estudio",
)
def crear_estudio(
    payload: schemas.EstudioCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_can_create_estudio(current_user)

    estudio = models.Estudio(
        paciente_id=payload.paciente_id,
        medico_id=payload.medico_id,
        titulo=payload.titulo,
        descripcion=payload.descripcion,
        fecha_estudio=payload.fecha_estudio or date.today(),
        creado_por_id=current_user.id,  # clave para el scope
    )

    db.add(estudio)
    db.commit()
    db.refresh(estudio)
    return estudio


@router.put(
    "/{estudio_id}",
    response_model=schemas.EstudioOut,
    summary="Actualizar estudio",
)
def actualizar_estudio(
    estudio_id: int,
    payload: schemas.EstudioUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    estudio = db.query(models.Estudio).filter(models.Estudio.id == estudio_id).first()
    if not estudio:
        raise HTTPException(status_code=404, detail="Estudio no encontrado")

    _ensure_can_manage_estudio(current_user, estudio)

    if payload.paciente_id is not None:
        estudio.paciente_id = payload.paciente_id
    if payload.medico_id is not None:
        estudio.medico_id = payload.medico_id
    if payload.titulo is not None:
        estudio.titulo = payload.titulo
    if payload.descripcion is not None:
        estudio.descripcion = payload.descripcion
    if payload.fecha_estudio is not None:
        estudio.fecha_estudio = payload.fecha_estudio

    db.add(estudio)
    db.commit()
    db.refresh(estudio)
    return estudio


@router.delete(
    "/{estudio_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Eliminar estudio",
)
def eliminar_estudio(
    estudio_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    estudio = db.query(models.Estudio).filter(models.Estudio.id == estudio_id).first()
    if not estudio:
        raise HTTPException(status_code=404, detail="Estudio no encontrado")

    _ensure_can_manage_estudio(current_user, estudio)

    db.delete(estudio)
    db.commit()
    return
