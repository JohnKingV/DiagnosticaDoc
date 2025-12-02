# scripts/create_test_user.py

from pathlib import Path
import sys

# === Arreglo de ruta para que se pueda importar "app" ===
BASE_DIR = Path(__file__).resolve().parents[1]  # .../backend
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

# Ahora ya podemos importar desde app.*
from app.database import SessionLocal
from app.models import Usuario, UserRole
from app.core.security import hash_password


def main():
    db = SessionLocal()

    email = "test@login.com"
    plain_pwd = "prueba1234"

    # Por si ya existe
    existing = db.query(Usuario).filter(Usuario.email == email).first()
    if existing:
        print(f"Ya existía usuario con email {email}, id={existing.id}")
        return

    user = Usuario(
        email=email.lower(),
        full_name="Usuario Test Login",
        password_hash=hash_password(plain_pwd),
        role=UserRole.admin,
        is_active=True,
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    print("USUARIO DE PRUEBA CREADO:")
    print(f"  id:    {user.id}")
    print(f"  email: {user.email}")
    print(f"  pass:  {plain_pwd!r}")


if __name__ == "__main__":
    main()
