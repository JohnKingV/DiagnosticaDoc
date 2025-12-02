# app/routers/ml_router.py
import os
import io
import logging
from typing import Optional

import numpy as np
from fastapi import APIRouter, Request, HTTPException, UploadFile, File, Depends
from fastapi.responses import JSONResponse
from PIL import Image, ImageFile
from tensorflow.keras.models import load_model

from app.deps import get_current_user
from app.models import User, UserRole

# Evita errores por imágenes truncadas
ImageFile.LOAD_TRUNCATED_IMAGES = True

router = APIRouter(prefix="", tags=["IA Médica"])

# === Config ===
MODEL_PATH = os.getenv("TB_MODEL_PATH", "app/ml/model_tb.keras")
IA_MOCK = os.getenv("IA_MOCK", "0") == "1"
LABELS = ["normal", "tuberculosis"]
IMG_SIZE = (224, 224)  # Ajusta si tu modelo usa otro tamaño

log = logging.getLogger("ml")
if not log.handlers:
    logging.basicConfig(level=logging.INFO)

_model = None
_model_error = None


def _load_model_once():
    """Carga el modelo en memoria una sola vez."""
    global _model, _model_error
    if _model is not None or _model_error is not None:
        return
    try:
        if not os.path.exists(MODEL_PATH):
            raise FileNotFoundError(f"Modelo no encontrado en {os.path.abspath(MODEL_PATH)}")
        _model = load_model(MODEL_PATH)
        log.info(f"[ML] Modelo cargado: {os.path.abspath(MODEL_PATH)}")
    except Exception as e:
        _model_error = e
        log.error(f"[ML] Error cargando modelo: {e}")


def _read_image(b: bytes) -> np.ndarray:
    """Lee bytes de imagen, los normaliza y los lleva al tamaño del modelo."""
    try:
        im = Image.open(io.BytesIO(b)).convert("RGB").resize(IMG_SIZE)
        arr = np.asarray(im, dtype="float32") / 255.0
        return arr
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Imagen inválida: {e}")


def _predict_array(arr: np.ndarray):
    """
    Ejecuta la predicción sobre un array de imagen normalizado.
    Retorna un dict con probabilidades para 'normal' y 'tuberculosis'.
    """
    if IA_MOCK:
        # Simulación para pruebas sin modelo real
        return {"normal": 0.85, "tuberculosis": 0.15}

    _load_model_once()
    if _model_error is not None:
        raise HTTPException(status_code=500, detail=f"No se pudo cargar el modelo: {_model_error}")
    if _model is None:
        raise HTTPException(status_code=500, detail="Modelo no inicializado")

    try:
        batch = np.expand_dims(arr, axis=0)
        preds = _model.predict(batch)[0]
        preds = np.clip(preds, 0.0, 1.0)
        s = float(np.sum(preds)) or 1.0
        preds = preds / s  # normalizamos por si vinieron logits
        return {"normal": float(preds[0]), "tuberculosis": float(preds[1])}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al predecir: {e}")


def _json_out(result: dict):
    """Formatea la salida JSON para el frontend."""
    return JSONResponse(
        {
            "normal": result["normal"],
            "tuberculosis": result["tuberculosis"],
            "predictions": [
                {"label": "Normal", "score": result["normal"]},
                {"label": "Tuberculosis", "score": result["tuberculosis"]},
            ],
        }
    )


def _ensure_can_use_ia(user: User) -> None:
    """
    Quién puede usar la IA de diagnóstico:

    - medico
    - admin

    Paciente NO.
    """
    if user.role not in (UserRole.medico, UserRole.admin):
        raise HTTPException(
            status_code=403,
            detail="Solo usuarios con rol 'medico' o 'admin' pueden usar la IA de diagnóstico",
        )


@router.get("/_ping")
def ping():
    """
    Ping técnico de la IA (no expone datos clínicos).
    Lo puedes dejar abierto o protegerlo, según quieras.
    """
    try:
        _load_model_once()
        ok = _model is not None
        err = str(_model_error) if _model_error else None
    except Exception as e:
        ok, err = False, str(e)
    return {
        "ok": True,
        "model_loaded": ok,
        "model_path": os.path.abspath(MODEL_PATH),
        "mock": IA_MOCK,
        "error": err,
    }


# =========
# 1) /predict → típico con 1 campo `file` (o `image`)
#    Se usa desde tu frontend (AnalisisRxPage)
# =========
@router.post("/predict", summary="Analizar RX (campo file/image)", tags=["IA Médica"])
async def predict_with_uploads(
    file: Optional[UploadFile] = File(default=None),
    image: Optional[UploadFile] = File(default=None),
    current_user: User = Depends(get_current_user),
):
    """
    Endpoint principal de análisis:

    - Acepta `file` o `image` como campo del multipart/form-data.
    - Solo admin y médico pueden usarlo.
    """
    _ensure_can_use_ia(current_user)

    up = file or image
    if up is None:
        raise HTTPException(
            status_code=422,
            detail="Sube la imagen en 'file' (o 'image') como archivo",
        )
    data = await up.read()
    if not data:
        raise HTTPException(status_code=400, detail="Archivo vacío")
    arr = _read_image(data)
    result = _predict_array(arr)
    return _json_out(result)


# =========
# 2) /predict_flex → más tolerante con formularios
#    Útil para Swagger y clientes que mandan campos vacíos
# =========
@router.post(
    "/predict_flex",
    summary="Analizar RX (tolerante a formularios vacíos)",
    tags=["IA Médica"],
)
async def predict_flex(
    request: Request,
    current_user: User = Depends(get_current_user),
):
    """
    Variante flexible:

    - Lee el formulario completo y busca `file` o `image`.
    - Ignora campos vacíos.
    - Solo admin y médico pueden usarla.
    """
    _ensure_can_use_ia(current_user)

    form = await request.form()
    up = form.get("file") or form.get("image")
    if not isinstance(up, UploadFile):
        raise HTTPException(
            status_code=422,
            detail="Sube la imagen en 'file' (o 'image') como archivo",
        )
    data = await up.read()
    if not data:
        raise HTTPException(status_code=400, detail="Archivo vacío")
    arr = _read_image(data)
    result = _predict_array(arr)
    return _json_out(result)
