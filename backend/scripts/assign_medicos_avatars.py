"""
Script para asignar y persistir `avatar_url` en los usuarios vinculados a médicos.
Usa ui-avatars.com para generar una imagen basada en el nombre si el usuario no tiene avatar.

Ejecución (desde carpeta backend y con venv activado):
    .\.venv\Scripts\Activate.ps1
    python scripts\assign_medicos_avatars.py

"""
from urllib.parse import quote_plus
from app.database import SessionLocal
from app import models

DEFAULT_BG = "0B6AA3"
DEFAULT_COLOR = "fff"


def main():
    db = SessionLocal()
    try:
        meds = db.query(models.Medico).all()
        updated = 0
        for m in meds:
            name = (m.nombre or "").strip() or f"Médico {m.id}"
            generated = f"https://ui-avatars.com/api/?name={quote_plus(name)}&background={DEFAULT_BG}&color={DEFAULT_COLOR}&rounded=true"
            if m.user_id:
                user = db.query(models.Usuario).filter(models.Usuario.id == m.user_id).first()
                if user:
                    if not user.avatar_url:
                        user.avatar_url = generated
                        db.add(user)
                        updated += 1
            # Si no tiene usuario, no persistimos en BD (medico no tiene columna avatar_url)
        if updated:
            db.commit()
        print(f"Procesados {len(meds)} médicos. Usuarios actualizados: {updated}")
    finally:
        db.close()


if __name__ == '__main__':
    main()
