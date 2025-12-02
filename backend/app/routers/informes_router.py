# app/routers/informes_router.py

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session

from app.deps import get_db, get_current_user
from app import models, schemas
from app.models import User, UserRole

router = APIRouter(prefix="/informes", tags=["Informes"])


# ======================================================
# Función para enriquecer INFORME → InformeOut
# ======================================================
def build_informe_out(inf: models.Informe) -> schemas.InformeOut:

    est = inf.estudio
    paciente = est.paciente if est else None
    medico = est.medico if est else None

    return schemas.InformeOut(
        id=inf.id,
        estudio_id=inf.estudio_id,
        estado_id=inf.estado_id,
        contenido=inf.contenido,
        observaciones=inf.observaciones,
        creado_en=inf.creado_en,

        # ===== Campos derivados (NO están en BD) =====

        paciente_id=paciente.id if paciente else None,
        paciente_nombre=f"{paciente.nombres} {paciente.apellidos}".strip() if paciente else None,
        paciente_rut=paciente.documento if paciente else None,

        medico_id=medico.id if medico else None,
        medico_nombre=medico.nombre if medico else None,
    )


# ======================================================
# Helpers de permisos
# ======================================================

def _ensure_can_access_informe(current_user: User, informe: models.Informe) -> None:
    est = informe.estudio

    if current_user.role == UserRole.admin:
        return

    # MÉDICO
    if current_user.role == UserRole.medico:
        if not current_user.medico or est.medico_id != current_user.medico.id:
            raise HTTPException(403, "No tienes permiso para acceder a informes de otros médicos")
        return

    # PACIENTE
    if current_user.role == UserRole.paciente:
        if not current_user.paciente or est.paciente_id != current_user.paciente.id:
            raise HTTPException(403, "No puedes acceder a informes de otros pacientes")
        return

    raise HTTPException(403, "No tienes permiso para acceder a informes clínicos")


def _ensure_can_create(current_user: User) -> None:
    if current_user.role not in (UserRole.admin, UserRole.medico):
        raise HTTPException(403, "Solo 'admin' o 'medico' pueden crear informes")


# ======================================================
# LISTAR INFORMES
# ======================================================

@router.get(
    "",
    response_model=List[schemas.InformeOut],
    summary="Listar informes visibles para el usuario autenticado",
)
def listar_informes(
    estudio_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(models.Informe).join(models.Informe.estudio)

    # ----- FILTRO POR ESTUDIO -----
    if estudio_id is not None:
        q = q.filter(models.Informe.estudio_id == estudio_id)

    # ----- ADMIN -----
    if current_user.role == UserRole.admin:
        informes = q.order_by(models.Informe.creado_en.desc()).all()
        return [build_informe_out(i) for i in informes]

    # ----- MÉDICO -----
    if current_user.role == UserRole.medico:
        if not current_user.medico:
            return []
        q = q.filter(models.Estudio.medico_id == current_user.medico.id)
        informes = q.order_by(models.Informe.creado_en.desc()).all()
        return [build_informe_out(i) for i in informes]

    # ----- PACIENTE -----
    if current_user.role == UserRole.paciente:
        if not current_user.paciente:
            return []
        q = q.filter(models.Estudio.paciente_id == current_user.paciente.id)
        informes = q.order_by(models.Informe.creado_en.desc()).all()
        return [build_informe_out(i) for i in informes]

    raise HTTPException(403, "No tienes permisos para listar informes clínicos")


# ======================================================
# OBTENER INFORME POR ID
# ======================================================

@router.get(
    "/{informe_id}",
    response_model=schemas.InformeOut,
    summary="Obtener informe por ID",
)
def obtener_informe(
    informe_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    informe = (
        db.query(models.Informe)
        .filter(models.Informe.id == informe_id)
        .first()
    )

    if not informe:
        raise HTTPException(404, "Informe no encontrado")

    _ensure_can_access_informe(current_user, informe)

    return build_informe_out(informe)


# ======================================================
# CREAR INFORME
# ======================================================

@router.post(
    "",
    response_model=schemas.InformeOut,
    status_code=201,
    summary="Crear informe",
)
def crear_informe(
    payload: schemas.InformeCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_can_create(current_user)

    est = db.query(models.Estudio).filter(models.Estudio.id == payload.estudio_id).first()
    if not est:
        raise HTTPException(404, "Estudio no encontrado")

    if current_user.role == UserRole.medico:
        if est.medico_id != current_user.medico.id:
            raise HTTPException(403, "No puedes crear informes para estudios de otros médicos")

    estado = db.query(models.EstadoInforme).filter(models.EstadoInforme.id == payload.estado_id).first()
    if not estado:
        raise HTTPException(404, "Estado de informe no encontrado")

    informe = models.Informe(
        estudio_id=payload.estudio_id,
        estado_id=payload.estado_id,
        contenido=payload.contenido,
        observaciones=payload.observaciones,
        creado_por_id=current_user.id,
    )

    db.add(informe)
    db.commit()
    db.refresh(informe)

    return build_informe_out(informe)


# ======================================================
# ACTUALIZAR INFORME
# ======================================================

@router.patch(
    "/{informe_id}",
    response_model=schemas.InformeOut,
    summary="Actualizar informe (parcial)",
)
def actualizar_informe(
    informe_id: int,
    payload: schemas.InformeUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    informe = db.query(models.Informe).filter(models.Informe.id == informe_id).first()
    if not informe:
        raise HTTPException(404, "Informe no encontrado")

    _ensure_can_access_informe(current_user, informe)

    data = payload.model_dump(exclude_unset=True)

    # Cambio de estudio
    if "estudio_id" in data:
        new_est = db.query(models.Estudio).filter(models.Estudio.id == data["estudio_id"]).first()
        if not new_est:
            raise HTTPException(404, "Estudio no encontrado")
        informe.estudio_id = data["estudio_id"]

    # Cambio de estado
    if "estado_id" in data:
        estado = db.query(models.EstadoInforme).filter(models.EstadoInforme.id == data["estado_id"]).first()
        if not estado:
            raise HTTPException(404, "Estado no encontrado")
        informe.estado_id = data["estado_id"]

    if "contenido" in data:
        informe.contenido = data["contenido"]

    if "observaciones" in data:
        informe.observaciones = data["observaciones"]

    db.commit()
    db.refresh(informe)

    return build_informe_out(informe)


# ======================================================
# ELIMINAR INFORME
# ======================================================

@router.delete(
    "/{informe_id}",
    status_code=204,
    summary="Eliminar informe",
)
def eliminar_informe(
    informe_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    informe = db.query(models.Informe).filter(models.Informe.id == informe_id).first()
    if not informe:
        raise HTTPException(404, "Informe no encontrado")

    _ensure_can_access_informe(current_user, informe)

    db.delete(informe)
    db.commit()

    return None
