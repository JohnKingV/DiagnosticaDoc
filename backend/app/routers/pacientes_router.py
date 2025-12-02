# app/routers/pacientes_router.py

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.deps import get_db
from app import models, schemas

router = APIRouter(prefix="/pacientes", tags=["Pacientes"])


# ============================================================
#  UTILIDADES INTERNAS
# ============================================================

def _get_paciente_or_404(paciente_id: int, db: Session) -> models.Paciente:
    paciente = (
        db.query(models.Paciente)
        .filter(models.Paciente.id == paciente_id)
        .first()
    )
    if not paciente:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Paciente no encontrado",
        )
    return paciente


def _get_paciente_by_documento(documento: str, db: Session) -> Optional[models.Paciente]:
    return (
        db.query(models.Paciente)
        .filter(models.Paciente.documento == documento)
        .first()
    )


# ============================================================
#  ENDPOINTS BÁSICOS / PING
# ============================================================

@router.get("/_ping", summary="Ping Pacientes")
def ping():
    return {"ok": True}


# ============================================================
#  ENDPOINT PÚBLICO (NO REQUIERE LOGIN)
# ============================================================

@router.get(
    "/public",
    response_model=List[schemas.PacienteOut],
    summary="Listar pacientes (público, solo lectura)",
)
def listar_pacientes_public(
    db: Session = Depends(get_db),
    q: Optional[str] = Query(
        default=None,
        description="Filtro opcional por nombre/apellido/documento",
    ),
):
    """
    Lista de pacientes accesible sin autenticación.

    ⚠ Solo para DEMO/proyecto. En un sistema real no se debería exponer todo.
    Permite un filtro de texto simple por nombres, apellidos o documento.
    """
    query = db.query(models.Paciente)

    if q:
        like = f"%{q}%"
        query = query.filter(
            (models.Paciente.nombres.ilike(like))
            | (models.Paciente.apellidos.ilike(like))
            | (models.Paciente.documento.ilike(like))
        )

    pacientes = query.order_by(models.Paciente.id.desc()).all()
    return pacientes


# ============================================================
#  ENDPOINTS INTERNOS (USO CON LOGIN)
# ============================================================

@router.get(
    "",
    response_model=List[schemas.PacienteOut],
    summary="Listar pacientes (uso interno)",
)
def listar_pacientes(
    db: Session = Depends(get_db),
    q: Optional[str] = Query(
        default=None,
        description="Filtro opcional por nombre/apellido/documento",
    ),
):
    """
    Listado para panel interno (admin / recepcion / etc.).
    Misma lógica que el público, pero pensado para vistas internas.
    """
    query = db.query(models.Paciente)

    if q:
        like = f"%{q}%"
        query = query.filter(
            (models.Paciente.nombres.ilike(like))
            | (models.Paciente.apellidos.ilike(like))
            | (models.Paciente.documento.ilike(like))
        )

    pacientes = query.order_by(models.Paciente.id.desc()).all()
    return pacientes


@router.get(
    "/{paciente_id}",
    response_model=schemas.PacienteOut,
    summary="Obtener un paciente por ID",
)
def obtener_paciente(
    paciente_id: int,
    db: Session = Depends(get_db),
):
    """
    Obtiene un paciente por su ID numérico.
    """
    return _get_paciente_or_404(paciente_id, db)


@router.get(
    "/buscar/documento/{documento}",
    response_model=schemas.PacienteOut,
    summary="Buscar paciente por documento (RUT)",
)
def buscar_paciente_por_documento(
    documento: str,
    db: Session = Depends(get_db),
):
    """
    Busca un paciente por su documento (RUT normalizado).

    Si no existe, devuelve 404.
    """
    paciente = _get_paciente_by_documento(documento, db)
    if not paciente:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Paciente no encontrado para ese documento",
        )
    return paciente


# ============================================================
#  CREAR / ACTUALIZAR / ELIMINAR
# ============================================================

@router.post(
    "",
    response_model=schemas.PacienteOut,
    status_code=status.HTTP_201_CREATED,
    summary="Crear paciente",
)
def crear_paciente(
    payload: schemas.PacienteCreate,
    db: Session = Depends(get_db),
):
    """
    Crea un paciente a partir del esquema PacienteCreate.

    Campos esperados (según schemas.PacienteBase):
    - nombres
    - apellidos
    - documento (RUT opcional, validado)
    - telefono (opcional, ≥8 dígitos)
    - email (opcional)
    - fecha_nacimiento (opcional, no futuro)

    El RUT/documento se valida y normaliza en schemas.PacienteBase.
    """
    # Si viene documento, comprobamos duplicado de forma explícita
    if payload.documento:
        existente = _get_paciente_by_documento(payload.documento, db)
        if existente:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ya existe un paciente con ese documento (RUT).",
            )

    paciente = models.Paciente(
        nombres=payload.nombres,
        apellidos=payload.apellidos,
        documento=payload.documento,
        telefono=payload.telefono,
        email=payload.email,
        fecha_nacimiento=payload.fecha_nacimiento,
    )

    db.add(paciente)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        # Por si choca con la constraint única del documento
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se pudo crear el paciente (documento o user duplicado).",
        )

    db.refresh(paciente)
    return paciente


@router.put(
    "/{paciente_id}",
    response_model=schemas.PacienteOut,
    summary="Actualizar paciente (reemplazo completo)",
)
def actualizar_paciente(
    paciente_id: int,
    payload: schemas.PacienteUpdate,
    db: Session = Depends(get_db),
):
    """
    Actualiza un paciente existente.

    - Permite PATCH por campo (solo se actualiza lo que viene no-nulo).
    - Vuelve a validar RUT, teléfono y fecha de nacimiento.
    """
    paciente = _get_paciente_or_404(paciente_id, db)

    # Documento: si viene uno nuevo, comprobamos duplicado
    if payload.documento is not None:
        if payload.documento != paciente.documento:
            existente = _get_paciente_by_documento(payload.documento, db)
            if existente and existente.id != paciente.id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Ya existe otro paciente con ese documento (RUT).",
                )
            paciente.documento = payload.documento

    if payload.nombres is not None:
        paciente.nombres = payload.nombres

    if payload.apellidos is not None:
        paciente.apellidos = payload.apellidos

    if payload.telefono is not None:
        paciente.telefono = payload.telefono

    if payload.email is not None:
        paciente.email = payload.email

    if payload.fecha_nacimiento is not None:
        paciente.fecha_nacimiento = payload.fecha_nacimiento

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se pudo actualizar el paciente (documento o user duplicado).",
        )

    db.refresh(paciente)
    return paciente


@router.delete(
    "/{paciente_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Eliminar paciente",
)
def eliminar_paciente(
    paciente_id: int,
    db: Session = Depends(get_db),
):
    """
    Elimina un paciente por ID.

    Ten en cuenta que si tiene estudios/citas relacionados y no hay
    ON DELETE CASCADE configurado, puede fallar por integridad referencial.
    """
    paciente = _get_paciente_or_404(paciente_id, db)

    db.delete(paciente)
    db.commit()
    return None
