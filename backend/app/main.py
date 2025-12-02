# app/main.py
from pathlib import Path
import logging

from dotenv import load_dotenv
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles

from app.database import engine
from app.models import Base

# Routers
from app.routers.auth_router import router as auth_router
from app.routers.pacientes_router import router as pacientes_router
from app.routers.medicos_router import router as medicos_router
from app.routers.estudios_router import router as estudios_router
from app.routers.imagenes_router import router as imagenes_router
from app.routers.informes_router import router as informes_router
from app.routers.ml_router import router as ml_router
from app.routers.citas_router import router as citas_router
from app.routers.debug_router import router as debug_router
from app.routers.mail_router import router as mail_router


# ======================================================
# CONFIGURACIÓN INICIAL
# ======================================================
ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(ROOT_DIR / ".env")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


# ======================================================
# BASE DE DATOS
# ======================================================
Base.metadata.create_all(bind=engine)


# ======================================================
# INSTANCIA FASTAPI
# ======================================================
app = FastAPI(title="DiagnosticaDoc API", version="1.0.0")


# ======================================================
# CORS — CONFIGURACIÓN: leer .env o usar lista por defecto
# ======================================================
# Puedes definir en backend/.env: ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
raw_origins = os.getenv("ALLOWED_ORIGINS", "")
if raw_origins:
    ALLOWED_ORIGINS = [o.strip() for o in raw_origins.split(",") if o.strip()]
else:
    ALLOWED_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ======================================================
# ARCHIVOS ESTÁTICOS (media/)
# ======================================================
media_dir = ROOT_DIR / "media"
media_dir.mkdir(exist_ok=True)

app.mount("/media", StaticFiles(directory=str(media_dir)), name="media")


# ======================================================
# ROUTERS
# ======================================================
app.include_router(auth_router)
app.include_router(pacientes_router)
app.include_router(medicos_router)
app.include_router(estudios_router)
app.include_router(imagenes_router)
app.include_router(informes_router)  # 👈 /informes está aquí correctamente
app.include_router(ml_router)
app.include_router(citas_router)
app.include_router(debug_router)
app.include_router(mail_router)


# ======================================================
# ROOT REDIRECT
# ======================================================
@app.get("/", include_in_schema=False)
def root():
    return RedirectResponse(url="/docs")
