# app/routers/citas_router.py

from datetime import date
import random
import string
from typing import List, Optional

from fastapi import (
    APIRouter,
    HTTPException,
    BackgroundTasks,
    Depends,
    status,
)
from sqlalchemy.orm import Session

from app.database import get_db
    # deps
from app.deps import get_current_user, get_current_user_optional
from app.models import Cita, Paciente, Medico, User, UserRole
from app.schemas import CitaCreate, CitaRead
from app.core.mailer import build_email_confirmacion, send_email


router = APIRouter(prefix="/citas", tags=["Citas"])


# ==========================================================
# Generador de número de reserva
# ==========================================================

def _nro_reserva() -> str:
    return "DX-" + "".join(random.choices(string.ascii_uppercase + string.digits, k=6))


# ==========================================================
# PERMISOS (versión correcta y final)
# ==========================================================

def _ensure_can_create_cita(user: Optional[User], payload: CitaCreate):
    """
    ✔ PÚBLICO:
        - permitido solo si paciente_id = None

    ✔ PACIENTE autenticado:
        - si paciente_id = None → permitido (actúa como público)
        - si paciente_id = su propio id → permitido

    ✔ MÉDICO:
        - solo si medico_id coincide con él

    ✔ ADMIN:
        - todo permitido
    """

    # --- PÚBLICO ---
    if user is None:
        if payload.paciente_id is not None:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                "Los usuarios públicos no pueden enviar paciente_id.",
            )
        return

    # --- ADMIN ---
    if user.role == UserRole.admin:
        return

    # --- MÉDICO ---
    if user.role == UserRole.medico:
        if not user.medico or user.medico.id != payload.medico_id:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                "No puedes crear citas para otro médico.",
            )
        return

    # --- PACIENTE ---
    if user.role == UserRole.paciente:

        # Puede agendar sin paciente_id (se creará automático)
        if payload.paciente_id is None:
            return

        # Debe coincidir con su propio paciente_id
        if user.paciente and user.paciente.id == payload.paciente_id:
            return

        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "No puedes crear citas para otros pacientes.",
        )

    raise HTTPException(status.HTTP_403_FORBIDDEN, "Rol no permitido.")


# ==========================================================
# Ver / Modificar
# ==========================================================

def _ensure_can_view_cita(user: Optional[User], cita: Cita):
    if user is None:
        raise HTTPException(403, "Debes iniciar sesión.")

    if user.role == UserRole.admin:
        return

    if user.role == UserRole.medico:
        if user.medico.id != cita.medico_id:
            raise HTTPException(403, "No puedes ver citas de otros médicos.")
        return

    if user.role == UserRole.paciente:
        if user.paciente.id != cita.paciente_id:
            raise HTTPException(403, "No puedes ver citas de otros pacientes.")
        return

    raise HTTPException(403, "Sin permisos.")


def _ensure_can_modify_cita(user: Optional[User], cita: Cita):
    if user is None:
        raise HTTPException(403, "Necesitas iniciar sesión.")

    if user.role == UserRole.admin:
        return

    if user.role == UserRole.medico and user.medico.id == cita.medico_id:
        return

    if user.role == UserRole.paciente and user.paciente.id == cita.paciente_id:
        return

    raise HTTPException(403, "No puedes modificar esta cita.")


# ==========================================================
# CREAR CITA — permite público y autenticados
# ==========================================================

@router.post(
    "",
    response_model=CitaRead,
    status_code=201,
    summary="Crear una cita (público o usuario)",
)
def crear_cita(
    payload: CitaCreate,
    tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    _ensure_can_create_cita(current_user, payload)

    # ----------------------------
    # Validar choque de hora
    # ----------------------------
    choque = (
        db.query(Cita)
        .filter(
            Cita.fecha == payload.fecha,
            Cita.hora == payload.hora,
            Cita.medico_id == payload.medico_id,
        )
        .first()
    )
    if choque:
        raise HTTPException(409, "Horario ya reservado.")

    # =====================================================
    # AUTO-CREAR PACIENTE (si cita es pública o paciente_id=None)
    # =====================================================
    auto_paciente_id = None

    if payload.paciente_id is None:
        partes = (payload.contacto_nombre or "").strip().split()
        nombres = partes[0] if partes else "Paciente"
        apellidos = " ".join(partes[1:]) if len(partes) > 1 else "Agendado"

        nuevo = Paciente(
            nombres=nombres,
            apellidos=apellidos,
            documento=None,
            telefono=payload.contacto_telefono,
            email=payload.contacto_email,
            fecha_nacimiento=None,
        )

        db.add(nuevo)
        db.commit()
        db.refresh(nuevo)

        auto_paciente_id = nuevo.id

    # =====================================================
    # CREAR CITA
    # =====================================================
    cita = Cita(
        paciente_id=auto_paciente_id or payload.paciente_id,
        medico_id=payload.medico_id,
        horario_id=payload.horario_id,
        modalidad=payload.modalidad,
        motivo=payload.motivo,
        fecha=payload.fecha,
        hora=payload.hora,
        nro_reserva=_nro_reserva(),
        contacto_nombre=payload.contacto_nombre,
        contacto_email=payload.contacto_email,
        contacto_telefono=payload.contacto_telefono,
    )

    db.add(cita)
    db.commit()
    db.refresh(cita)

    # =====================================================
    # EMAIL
    # =====================================================
    paciente = db.get(Paciente, cita.paciente_id)
    medico = db.get(Medico, cita.medico_id)

    destinatario = paciente.email or payload.contacto_email

    if destinatario:
        nombre = f"{paciente.nombres} {paciente.apellidos}"

        info = {
            "paciente_nombre": nombre,
            "fecha": cita.fecha.isoformat(),
            "hora": cita.hora,
            "doctor": medico.nombre,
            "especialidad": medico.especialidad or "",
            "modalidad": cita.modalidad,
            "motivo": cita.motivo or "",
            "nro_reserva": cita.nro_reserva,
        }

        msg = build_email_confirmacion(destinatario, info)
        tasks.add_task(send_email, msg)

    return cita


# ==========================================================
# Horas ocupadas
# ==========================================================

@router.get("/ocupadas", response_model=List[str])
def horas_ocupadas(
    medico_id: int,
    fecha: date,
    db: Session = Depends(get_db),
):
    q = db.query(Cita.hora).filter(
        Cita.medico_id == medico_id,
        Cita.fecha == fecha
    ).all()

    return sorted([h for (h,) in q])


# ==========================================================
# Obtener cita
# ==========================================================

@router.get("/{cita_id}", response_model=CitaRead)
def obtener_cita(
    cita_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cita = db.get(Cita, cita_id)
    if not cita:
        raise HTTPException(404, "Cita no encontrada")

    _ensure_can_view_cita(current_user, cita)
    return cita


# ==========================================================
# Listar citas
# ==========================================================

@router.get("", response_model=List[CitaRead])
def listar_citas(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(Cita)

    if current_user.role == UserRole.admin:
        return q.order_by(Cita.fecha.desc(), Cita.hora.desc()).all()

    if current_user.role == UserRole.medico:
        return (
            q.filter(Cita.medico_id == current_user.medico.id)
            .order_by(Cita.fecha.desc(), Cita.hora.desc())
            .all()
        )

    if current_user.role == UserRole.paciente:
        return (
            q.filter(Cita.paciente_id == current_user.paciente.id)
            .order_by(Cita.fecha.desc(), Cita.hora.desc())
            .all()
        )

    return []


# ==========================================================
# Eliminar cita
# ==========================================================

@router.delete("/{cita_id}", status_code=204)
def eliminar_cita(
    cita_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cita = db.get(Cita, cita_id)
    if not cita:
        raise HTTPException(404, "Cita no encontrada")

    _ensure_can_modify_cita(current_user, cita)

    db.delete(cita)
    db.commit()
    return None
