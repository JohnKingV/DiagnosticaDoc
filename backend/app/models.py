# app/models.py
from __future__ import annotations

from datetime import datetime, date
from enum import Enum as PyEnum

from sqlalchemy import (
    Column,
    Integer,
    String,
    Date,
    DateTime,
    Boolean,
    ForeignKey,
    Text,
    UniqueConstraint,
    Index,
    func,
)
from sqlalchemy.orm import relationship
from sqlalchemy import Enum as SAEnum

from app.database import Base


# ==========================================================
# ENUMS
# ==========================================================

class UserRole(str, PyEnum):
    admin = "admin"
    medico = "medico"
    paciente = "paciente"


# ==========================================================
# USUARIOS
# ==========================================================

class Usuario(Base):
    __tablename__ = "usuarios"

    id = Column(Integer, primary_key=True, index=True)

    email = Column("correo", String, unique=True, index=True, nullable=False)
    full_name = Column("nombre_completo", String, nullable=True)
    avatar_url = Column("avatar_url", String, nullable=True)

    password_hash = Column("contrasena_hash", String, nullable=False)

    role = Column(
        "rol",
        SAEnum(UserRole, native_enum=False),
        nullable=False,
        default=UserRole.paciente,
    )

    is_active = Column("esta_activo", Boolean, nullable=False, default=True)

    created_at = Column(
        "creado_en",
        DateTime,
        nullable=False,
        server_default=func.now(),
    )

    # Relaciones 1:1 (opcional)
    medico = relationship(
        "Medico",
        back_populates="user",
        uselist=False,
        passive_deletes=True
    )
    paciente = relationship(
        "Paciente",
        back_populates="user",
        uselist=False,
        passive_deletes=True
    )

    # Relaciones creación
    informes_creados = relationship(
        "Informe",
        back_populates="creado_por",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    estudios_creados = relationship(
        "Estudio",
        back_populates="creado_por",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    def __repr__(self):
        return f"<Usuario {self.id} {self.email} rol={self.role}>"


# ==========================================================
# PACIENTES
# ==========================================================

class Paciente(Base):
    __tablename__ = "pacientes"

    id = Column(Integer, primary_key=True, index=True)
    nombres = Column(String, nullable=False, index=True)
    apellidos = Column(String, nullable=False, index=True)
    documento = Column(String, unique=True, index=True, nullable=True)
    telefono = Column(String, nullable=True)
    email = Column(String, nullable=True, index=True)
    fecha_nacimiento = Column(Date, nullable=True)
    creado_en = Column(DateTime, default=datetime.utcnow, nullable=False)

    user_id = Column(
        Integer,
        ForeignKey("usuarios.id", ondelete="SET NULL"),
        nullable=True,
        unique=True,
        index=True,
    )

    user = relationship("Usuario", back_populates="paciente")
    estudios = relationship(
        "Estudio",
        back_populates="paciente",
        cascade="all, delete-orphan",
        passive_deletes=True
    )
    citas = relationship("Cita", back_populates="paciente")

    def __repr__(self):
        return f"<Paciente {self.id} {self.nombres}>"


# ==========================================================
# MÉDICOS
# ==========================================================

class Medico(Base):
    __tablename__ = "medicos"

    __table_args__ = (
        UniqueConstraint("email", "registro_colegio", name="uq_medicos_email_registro"),
    )

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String, nullable=False, index=True)
    email = Column(String, index=True)
    especialidad = Column(String, nullable=True)
    registro_colegio = Column(String, nullable=True)
    creado_en = Column(DateTime, default=datetime.utcnow, nullable=False)

    user_id = Column(Integer, ForeignKey("usuarios.id", ondelete="SET NULL"), nullable=True, index=True)
    user = relationship("Usuario", back_populates="medico")

    estudios = relationship(
        "Estudio",
        back_populates="medico",
        cascade="all, delete-orphan",
        passive_deletes=True
    )

    horarios = relationship(
        "HorarioMedico",
        back_populates="medico",
        cascade="all, delete-orphan",
        passive_deletes=True
    )

    citas = relationship("Cita", back_populates="medico")

    def __repr__(self):
        return f"<Medico {self.id} {self.nombre}>"


# ==========================================================
# HORARIOS MÉDICOS
# ==========================================================

class HorarioMedico(Base):
    __tablename__ = "horarios_medico"

    id = Column(Integer, primary_key=True)
    medico_id = Column(Integer, ForeignKey("medicos.id", ondelete="CASCADE"), index=True)
    dia_semana = Column(String, nullable=False)
    hora_inicio = Column(String, nullable=False)
    hora_fin = Column(String, nullable=False)
    creado_en = Column(DateTime, default=datetime.utcnow, nullable=False)

    medico = relationship("Medico", back_populates="horarios")
    citas = relationship("Cita", back_populates="horario")

    def __repr__(self):
        return f"<HorarioMedico {self.id} {self.dia_semana}>"


# ==========================================================
# ESTUDIOS
# ==========================================================

class Estudio(Base):
    __tablename__ = "estudios"

    id = Column(Integer, primary_key=True)
    paciente_id = Column(Integer, ForeignKey("pacientes.id", ondelete="CASCADE"))
    medico_id = Column(Integer, ForeignKey("medicos.id", ondelete="SET NULL"))
    titulo = Column(String, nullable=False)
    descripcion = Column(Text, nullable=True)
    fecha_estudio = Column(Date, default=date.today)
    creado_en = Column(DateTime, default=datetime.utcnow, nullable=False)

    creado_por_id = Column(Integer, ForeignKey("usuarios.id", ondelete="RESTRICT"))

    paciente = relationship("Paciente", back_populates="estudios")
    medico = relationship("Medico", back_populates="estudios")
    creado_por = relationship("Usuario", back_populates="estudios_creados")

    imagenes = relationship(
        "Imagen",
        back_populates="estudio",
        cascade="all, delete-orphan",
        passive_deletes=True
    )

    informes = relationship(
        "Informe",
        back_populates="estudio",
        cascade="all, delete-orphan",
        passive_deletes=True
    )

    __table_args__ = (
        Index("ix_estudios_paciente_fecha", "paciente_id", "fecha_estudio"),
    )


# ==========================================================
# IMÁGENES
# ==========================================================

class Imagen(Base):
    __tablename__ = "imagenes"

    id = Column(Integer, primary_key=True)
    estudio_id = Column(Integer, ForeignKey("estudios.id", ondelete="CASCADE"), index=True)

    filename = Column(String, nullable=False)
    url = Column(String)
    mimetype = Column(String)
    size_bytes = Column(Integer)
    creado_en = Column(DateTime, default=datetime.utcnow, nullable=False)

    estudio = relationship("Estudio", back_populates="imagenes")


# ==========================================================
# ESTADOS INFORME
# ==========================================================

class EstadoInforme(Base):
    __tablename__ = "estados_informe"

    id = Column(Integer, primary_key=True)
    codigo = Column(String, unique=True, nullable=False, index=True)
    nombre = Column(String, nullable=False)
    descripcion = Column(Text)

    informes = relationship("Informe", back_populates="estado")


# ==========================================================
# INFORMES
# ==========================================================

class Informe(Base):
    __tablename__ = "informes"

    id = Column(Integer, primary_key=True)

    estudio_id = Column(Integer, ForeignKey("estudios.id", ondelete="CASCADE"))
    estado_id = Column(Integer, ForeignKey("estados_informe.id", ondelete="RESTRICT"))

    contenido = Column(Text, nullable=False)
    observaciones = Column(Text)
    creado_en = Column(DateTime, default=datetime.utcnow)
    actualizado_en = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    creado_por_id = Column(Integer, ForeignKey("usuarios.id", ondelete="RESTRICT"))

    estudio = relationship("Estudio", back_populates="informes")
    estado = relationship("EstadoInforme", back_populates="informes")
    creado_por = relationship("Usuario", back_populates="informes_creados")


# ==========================================================
# CITAS — FULL COMPATIBLE BD
# ==========================================================

class Cita(Base):
    __tablename__ = "citas"

    id = Column(Integer, primary_key=True)

    paciente_id = Column(Integer, ForeignKey("pacientes.id"), nullable=True)
    medico_id = Column(Integer, ForeignKey("medicos.id"), nullable=False)
    horario_id = Column(Integer, ForeignKey("horarios_medico.id"), nullable=True)

    modalidad = Column(String(50), nullable=False)   # obligatorio
    motivo = Column(String, nullable=True)

    fecha = Column(Date, nullable=False)
    hora = Column(String(5), nullable=False)         # HH:MM

    nro_reserva = Column(String(50), nullable=True)
    creado_en = Column(DateTime, server_default=func.now(), nullable=False)

    contacto_nombre = Column(String(200), nullable=True)
    contacto_email = Column(String(120), nullable=True)
    contacto_telefono = Column(String(50), nullable=True)

    paciente = relationship("Paciente", back_populates="citas")
    medico = relationship("Medico", back_populates="citas")
    horario = relationship("HorarioMedico", back_populates="citas")

    __table_args__ = (
        UniqueConstraint("medico_id", "fecha", "hora", name="uq_citas_medico_fecha_hora"),
    )

    def __repr__(self):
        return f"<Cita {self.id} {self.fecha} {self.hora}>"


# ==========================================================
# RETROCOMPATIBILIDAD
# ==========================================================

User = Usuario
