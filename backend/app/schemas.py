from __future__ import annotations

import re
from datetime import datetime, date
from typing import Optional, Literal

from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator


# ==========================================================
# BASE ORM → convierte modelos SQLAlchemy a Pydantic
# ==========================================================

class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ==========================================================
# Helpers (RUT / Teléfono)
# ==========================================================

RUT_RE = re.compile(r"^[0-9]{7,8}-[0-9Kk]$")


def _normalizar_rut(raw: str) -> str:
    s = raw.replace(".", "").replace(" ", "").upper()
    if "-" not in s and len(s) >= 2:
        s = f"{s[:-1]}-{s[-1]}"
    return s


def _rut_valido(raw: str) -> bool:
    s = _normalizar_rut(raw)
    if not RUT_RE.match(s):
        return False

    cuerpo, dv = s.split("-")
    reversed_digits = list(map(int, reversed(cuerpo)))
    factors = [2, 3, 4, 5, 6, 7]

    acc = 0
    j = 0
    for d in reversed_digits:
        acc += d * factors[j]
        j = (j + 1) % len(factors)

    mod = 11 - (acc % 11)
    dv_real = "0" if mod == 11 else "K" if mod == 10 else str(mod)
    return dv_real == dv


# ==========================================================
# AUTH / USUARIOS
# ==========================================================

RoleLiteral = Literal["admin", "medico", "paciente"]


class UserBase(BaseModel):
    email: EmailStr
    full_name: Optional[str] = None
    role: RoleLiteral


class UserCreate(BaseModel):
    email: EmailStr
    full_name: Optional[str] = None
    password: str = Field(min_length=6, max_length=72)
    role: RoleLiteral

    # Datos opcionales si es paciente
    nombres: Optional[str] = None
    apellidos: Optional[str] = None
    documento: Optional[str] = None
    telefono: Optional[str] = None
    fecha_nacimiento: Optional[date] = None


class UserOut(ORMModel, UserBase):
    id: int
    is_active: bool
    avatar_url: Optional[str] = None

    # usados en frontend
    medico_id: Optional[int] = None
    paciente_id: Optional[int] = None


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenWithUser(Token):
    user: UserOut


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserUpdateMe(BaseModel):
    full_name: Optional[str] = None
    nombres: Optional[str] = None
    apellidos: Optional[str] = None
    email: Optional[EmailStr] = None
    avatar_url: Optional[str] = None

    model_config = {"from_attributes": True}


class PasswordChange(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(min_length=6, max_length=72)


# ==========================================================
# PACIENTES
# ==========================================================

class PacienteBase(BaseModel):
    nombres: str = Field(..., min_length=1, max_length=200)
    apellidos: str = Field(..., min_length=1, max_length=200)
    documento: Optional[str] = None
    telefono: Optional[str] = None
    email: Optional[EmailStr] = None
    fecha_nacimiento: Optional[date] = None

    @field_validator("documento")
    @classmethod
    def validar_rut(cls, v):
        if not v:
            return None
        v = v.strip()
        if not _rut_valido(v):
            raise ValueError("RUT inválido. Ej: 12345678-9")
        return _normalizar_rut(v)

    @field_validator("telefono")
    @classmethod
    def validar_tel(cls, v):
        if not v:
            return None
        digits = [c for c in v if c.isdigit()]
        if len(digits) < 8:
            raise ValueError("Teléfono debe tener mínimo 8 dígitos")
        return v

    @field_validator("fecha_nacimiento")
    @classmethod
    def validar_fecha(cls, v):
        if not v:
            return None
        today = date.today()
        if v > today:
            raise ValueError("Fecha futura no válida")
        if today.year - v.year > 120:
            raise ValueError("Fecha demasiado antigua")
        return v


class PacienteCreate(PacienteBase):
    pass


class PacienteUpdate(PacienteBase):
    pass


class PacienteOut(ORMModel, PacienteBase):
    id: int
    creado_en: datetime


# Versión ligera (para citas)
class PacienteBasic(ORMModel):
    id: int
    nombres: Optional[str]
    apellidos: Optional[str]
    email: Optional[EmailStr]
    documento: Optional[str]


# ==========================================================
# MÉDICOS / HORARIOS
# ==========================================================

class MedicoBase(BaseModel):
    nombre: str = Field(..., min_length=1)
    email: Optional[EmailStr] = None
    especialidad: Optional[str] = None
    registro_colegio: Optional[str] = None


class HorarioMedicoBase(BaseModel):
    dia_semana: str = Field(..., min_length=1)
    hora_inicio: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    hora_fin: str = Field(..., pattern=r"^\d{2}:\d{2}$")


class HorarioMedicoCreate(HorarioMedicoBase):
    pass


class HorarioMedicoOut(ORMModel, HorarioMedicoBase):
    id: int
    medico_id: int
    creado_en: datetime


class MedicoCreate(MedicoBase):
    email: EmailStr
    password: Optional[str] = Field(default=None, min_length=6, max_length=72)
    horarios: list[HorarioMedicoCreate] = []


class MedicoUpdate(BaseModel):
    nombre: Optional[str] = None
    email: Optional[EmailStr] = None
    especialidad: Optional[str] = None
    registro_colegio: Optional[str] = None
    password: Optional[str] = Field(default=None, min_length=6, max_length=72)
    horarios: Optional[list[HorarioMedicoCreate]] = None


class MedicoOut(ORMModel, MedicoBase):
    id: int
    creado_en: datetime
    horarios: list[HorarioMedicoOut] = []
    avatar_url: Optional[str] = None


# ==========================================================
# ESTUDIOS
# ==========================================================

class EstudioBase(BaseModel):
    paciente_id: int
    titulo: str = Field(..., min_length=1)
    descripcion: Optional[str] = None
    fecha_estudio: Optional[date] = None
    medico_id: Optional[int] = None


class EstudioCreate(EstudioBase):
    pass


class EstudioUpdate(BaseModel):
    paciente_id: Optional[int] = None
    titulo: Optional[str] = None
    descripcion: Optional[str] = None
    fecha_estudio: Optional[date] = None
    medico_id: Optional[int] = None


class EstudioOut(ORMModel, EstudioBase):
    id: int
    creado_en: datetime
    imagenes: list["ImagenOut"] = []


# ==========================================================
# IMÁGENES
# ==========================================================

class ImagenBase(BaseModel):
    estudio_id: int
    filename: str
    url: Optional[str]
    mimetype: Optional[str]
    size_bytes: Optional[int]


class ImagenCreate(ImagenBase):
    pass


class ImagenUpdate(BaseModel):
    filename: Optional[str]
    url: Optional[str]
    mimetype: Optional[str]
    size_bytes: Optional[int]


class ImagenOut(ORMModel, ImagenBase):
    id: int
    creado_en: datetime


# ==========================================================
# ESTADOS INFORME / INFORMES
# ==========================================================

class EstadoInformeOut(ORMModel):
    id: int
    codigo: str
    nombre: str
    descripcion: Optional[str]


class InformeBase(BaseModel):
    estudio_id: int
    estado_id: int = 1
    contenido: str = Field(..., min_length=1)
    observaciones: Optional[str] = None


class InformeCreate(InformeBase):
    pass


class InformeUpdate(BaseModel):
    estudio_id: Optional[int] = None
    estado_id: Optional[int] = None
    contenido: Optional[str] = None
    observaciones: Optional[str] = None


class InformeOut(ORMModel):
    id: int
    estudio_id: int
    estado_id: int
    contenido: str
    observaciones: Optional[str]
    creado_en: datetime

    paciente_id: Optional[int]
    paciente_nombre: Optional[str]
    paciente_rut: Optional[str]

    medico_id: Optional[int]
    medico_nombre: Optional[str]

    class Config:
        from_attributes = True


# ==========================================================
# CITAS — COMPATIBLE CON TU BD
# ==========================================================

class CitaBase(BaseModel):
    paciente_id: Optional[int] = None
    medico_id: int
    horario_id: Optional[int] = None
    modalidad: Literal["presencial", "teleconsulta"]
    motivo: Optional[str] = None
    fecha: date
    hora: str = Field(..., pattern=r"^\d{2}:\d{2}$")  # HH:MM exacto


class CitaCreate(CitaBase):
    contacto_nombre: Optional[str] = None
    contacto_email: Optional[EmailStr] = None
    contacto_telefono: Optional[str] = None


class CitaRead(ORMModel, CitaBase):
    id: int
    nro_reserva: str
    creado_en: datetime
    paciente: Optional[PacienteBasic] = None


# ==========================================================
# Set-Password (flujo)
# ==========================================================

class RequestSetPassword(BaseModel):
    email: EmailStr


class ValidateTokenOut(BaseModel):
    email: EmailStr
    valid: bool


class SetPasswordIn(BaseModel):
    token: str
    new_password: str = Field(..., min_length=8, max_length=72)
