# scripts/create_admin_dev.py
from app.database import SessionLocal
from app.models import User, UserRole
from app.core.security import hash_password

def main():
    db = SessionLocal()

    # Puedes cambiar estos datos si quieres
    email = "pedroalejandrohonores@hotmail.com"
    plain_pwd = "pastel123"   # <- ESTA será la nueva contraseña
    print(f"Configurando usuario admin: {email} / {plain_pwd}")

    user = db.query(User).filter(User.email == email).first()

    if user:
        print("Usuario ya existe, actualizando contraseña y rol...")
        user.password_hash = hash_password(plain_pwd)
        user.role = UserRole.admin
        user.is_active = True
    else:
        print("Usuario no existe, creándolo...")
        user = User(
            email=email,
            full_name="Admin Pedro",
            password_hash=hash_password(plain_pwd),
            role=UserRole.admin,
            is_active=True,
        )
        db.add(user)

    db.commit()
    db.refresh(user)
    print("Usuario admin listo:")
    print("  id:", user.id)
    print("  email:", user.email)
    print("  role:", user.role)
    print("  is_active:", user.is_active)

    db.close()

if __name__ == "__main__":
    main()
