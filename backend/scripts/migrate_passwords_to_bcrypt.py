# scripts/migrate_passwords_to_bcrypt.py
from app.database import SessionLocal
from app.models import User
from app.core.security import hash_password

from passlib.exc import UnknownHashError
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def is_bcrypt(hash_str: str) -> bool:
    """Chequea si parece un hash bcrypt."""
    if not hash_str:
        return False
    # Bcrypt suele empezar con "$2a$", "$2b$", "$2y$"
    return hash_str.startswith("$2a$") or hash_str.startswith("$2b$") or hash_str.startswith("$2y$")

def main():
    db = SessionLocal()
    users = db.query(User).all()
    print(f"Usuarios encontrados: {len(users)}")

    changed = 0
    for u in users:
        ph = u.password_hash
        if not ph:
            continue

        if is_bcrypt(ph):
            # Ya está en formato bcrypt, no lo tocamos
            print(f"[OK] User {u.id} ({u.email}) ya tiene bcrypt, se deja igual.")
            continue

        # Asumimos que lo que hay es la contraseña en texto plano
        print(f"[MIGRAR] User {u.id} ({u.email}) con password_hash no-bcrypt, migrando...")
        u.password_hash = hash_password(ph)
        changed += 1

    db.commit()
    print(f"Contraseñas migradas a bcrypt: {changed}")
    db.close()

if __name__ == "__main__":
    main()
