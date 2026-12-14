import asyncio
import bcrypt
from app.database.connection import async_session_factory
from app.database.models import User, UserRole
from sqlalchemy.future import select

def get_password_hash(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

USERS = [
    {"email": "admin@packwise.local",     "full_name": "Admin User",            "password": "Admin@2024",      "role": UserRole.ADMIN.value},
    {"email": "supervisor@packwise.local","full_name": "Ravi Sharma",           "password": "Supervisor@2024", "role": UserRole.SUPERVISOR.value},
    {"email": "officer1@packwise.local",  "full_name": "Officer A. K. Sharma",  "password": "Officer@2024",    "role": UserRole.INSPECTOR.value},
    {"email": "officer2@packwise.local",  "full_name": "Officer A. K. Sharma",  "password": "Officer@2024",    "role": UserRole.INSPECTOR.value},
    {"email": "officer3@packwise.local",  "full_name": "Officer A. K. Sharma",  "password": "Officer@2024",    "role": UserRole.INSPECTOR.value},
]

async def seed():
    async with async_session_factory() as db:
        for u in USERS:
            existing = await db.execute(select(User).where(User.email == u["email"]))
            if existing.scalars().first():
                print(f"  [SKIP] {u['email']} already exists")
                continue
            user = User(
                email=u["email"],
                full_name=u["full_name"],
                hashed_password=get_password_hash(u["password"]),
                role=u["role"],
                is_active=True,
            )
            db.add(user)
            print(f"  [CREATE] {u['email']} ({u['role']})")
        await db.commit()
    print("Done! All users created.")

asyncio.run(seed())
