# app/routers/medicos_router.py

from typing import List, Optional
from urllib.parse import quote_plus

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.deps import get_db
from app import models, schemas
from app.core.security import hash_password
from app.models import User, UserRole

router = APIRouter(prefix="/medicos", tags=["Medicos"])


@router.get("/_ping", summary="Ping Medicos")
def ping():
    return {"ok": True}


# ============================================================
#  ENDPOINT PÚBLICO (NO REQUIERE LOGIN)
# ============================================================
@router.get(
    "/public",
    response_model=List[schemas.MedicoOut],
    summary="Listar médicos (público, solo lectura)",
)
def listar_medicos_public(db: Session = Depends(get_db)):
    """
    Lista de médicos accesible sin autenticación.

    Se utiliza desde:
    - Página de horarios públicos
    - Flujo de agendamiento de citas
    """
    meds = db.query(models.Medico).order_by(models.Medico.id.desc()).all()
    # Añadir avatar_url dinámico (si existe user.avatar_url, usarlo; sino generar UI-Avatars)
    for m in meds:
        if getattr(m, 'user', None) and getattr(m.user, 'avatar_url', None):
            m.avatar_url = m.user.avatar_url
        else:
            name = (m.nombre or "").strip() or f"Médico {m.id}"
            m.avatar_url = f"https://ui-avatars.com/api/?name={quote_plus(name)}&background=0B6AA3&color=fff&rounded=true"
    return meds


# ============================================================
#  ENDPOINTS PROTEGIDOS (USO INTERNO DEL SISTEMA)
# ============================================================
@router.get(
    "",
    response_model=List[schemas.MedicoOut],
    summary="Listar Médicos (uso interno)",
)
def listar_medicos(db: Session = Depends(get_db)):
    """
    Lista de médicos para el panel interno (administradores / médicos).
    """
    meds = db.query(models.Medico).order_by(models.Medico.id.desc()).all()
    for m in meds:
        if getattr(m, 'user', None) and getattr(m.user, 'avatar_url', None):
            m.avatar_url = m.user.avatar_url
        else:
            name = (m.nombre or "").strip() or f"Médico {m.id}"
            m.avatar_url = f"https://ui-avatars.com/api/?name={quote_plus(name)}&background=0B6AA3&color=fff&rounded=true"
    return meds


@router.get(
    "/{medico_id}",
    response_model=schemas.MedicoOut,
    summary="Obtener un médico por ID",
)
def obtener_medico(medico_id: int, db: Session = Depends(get_db)):
    medico = db.query(models.Medico).filter(models.Medico.id == medico_id).first()
    if not medico:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Médico no encontrado",
        )
    if getattr(medico, 'user', None) and getattr(medico.user, 'avatar_url', None):
        medico.avatar_url = medico.user.avatar_url
    else:
        name = (medico.nombre or "").strip() or f"Médico {medico.id}"
        medico.avatar_url = f"https://ui-avatars.com/api/?name={quote_plus(name)}&background=0B6AA3&color=fff&rounded=true"
    return medico


@router.post(
    "",
    response_model=schemas.MedicoOut,
    status_code=status.HTTP_201_CREATED,
    summary="Crear Médico",
)
def crear_medico(payload: schemas.MedicoCreate, db: Session = Depends(get_db)):
    """
    Crea un médico en la tabla Medico y, si viene email+password,
    crea también un User con rol 'medico' y lo vincula con user_id.
    """

    # Normalizar email
    email_norm = payload.email.strip().lower()

    # Verificar si ya existe médico con ese email + registro_colegio (por tu UNIQUE)
    existente_medico = (
        db.query(models.Medico)
        .filter(
            models.Medico.email == email_norm,
            models.Medico.registro_colegio == payload.registro_colegio,
        )
        .first()
    )
    if existente_medico:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya existe un médico con ese email y registro de colegio",
        )

    # Verificar si ya existe usuario con ese email (si viene password)
    user: Optional[User] = None
    if payload.password:
        existente_user = (
            db.query(User)
            .filter(User.email == email_norm)
            .first()
        )
        if existente_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ya existe un usuario con ese email",
            )

        user = User(
            email=email_norm,
            full_name=payload.nombre.strip(),
            role=UserRole.medico,
            password_hash=hash_password(payload.password),
            is_active=True,
        )
        db.add(user)
        db.flush()  # para obtener user.id

    # Crear el médico (NO usa rut, telefono, telefono2 porque no existen en el modelo)
    medico = models.Medico(
        nombre=payload.nombre.strip(),
        email=email_norm,
        especialidad=payload.especialidad,
        registro_colegio=payload.registro_colegio,
        user_id=user.id if user else None,
    )

    db.add(medico)

    # Crear horarios si vienen
    if payload.horarios:
        for h in payload.horarios:
            db.add(
                models.HorarioMedico(
                    medico=medico,
                    dia_semana=h.dia_semana,
                    hora_inicio=h.hora_inicio,
                    hora_fin=h.hora_fin,
                )
            )

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se pudo crear el médico (email o registro de colegio duplicados).",
        )

    db.refresh(medico)
    return medico


@router.put(
    "/{medico_id}",
    response_model=schemas.MedicoOut,
    summary="Actualizar Médico",
)
def actualizar_medico(
    medico_id: int,
    payload: schemas.MedicoUpdate,
    db: Session = Depends(get_db),
):
    medico = db.query(models.Medico).filter(models.Medico.id == medico_id).first()
    if not medico:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Médico no encontrado",
        )

    # Actualizar campos básicos solo si vienen en el payload
    if payload.nombre is not None:
        medico.nombre = payload.nombre.strip()

    if payload.email is not None:
        email_norm = payload.email.strip().lower()
        # Opcional: podrías validar aquí que no duplique con otro médico
        medico.email = email_norm

    if payload.especialidad is not None:
        medico.especialidad = payload.especialidad

    if payload.registro_colegio is not None:
        medico.registro_colegio = payload.registro_colegio

    # Si el médico tiene usuario vinculado, actualizamos email / nombre / password
    if medico.user_id:
        user = db.query(User).filter(User.id == medico.user_id).first()
        if user:
            if payload.email is not None:
                user.email = medico.email  # ya normalizado arriba
            if payload.nombre is not None:
                user.full_name = medico.nombre
            if payload.password is not None:
                # MedicoUpdate ya valida longitud mínima, etc.
                user.password_hash = hash_password(payload.password)

    # (Opcional) Podrías manejar actualización de horarios si lo necesitas
    # if payload.horarios is not None:
    #     # por ejemplo: borrar horarios previos y crear nuevos
    #     ...

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se pudo actualizar el médico (email o registro de colegio duplicados).",
        )

    db.refresh(medico)
    return medico


@router.delete(
    "/{medico_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Eliminar Médico",
)
def eliminar_medico(medico_id: int, db: Session = Depends(get_db)):
    medico = db.query(models.Medico).filter(models.Medico.id == medico_id).first()
    if not medico:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Médico no encontrado",
        )

    db.delete(medico)
    db.commit()
    return None
