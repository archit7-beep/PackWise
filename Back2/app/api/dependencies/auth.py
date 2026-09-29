from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
import jwt
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.core.config import settings
from app.database.connection import get_db
from app.database.models import User, UserRole
from app.schemas.user import TokenData

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/auth/login", auto_error=False)

async def get_current_user(
    token: str = Depends(oauth2_scheme), db: AsyncSession = Depends(get_db)
) -> User:
    from sqlalchemy.future import select
    # DEV MOCK: Bypass auth to allow frontend connection, but fetch a REAL user from DB
    # to avoid Foreign Key violations on inspector_id.
    result = await db.execute(select(User).limit(1))
    user = result.scalars().first()
    if not user:
        import uuid
        user = User(
            id=uuid.uuid4(),
            email="admin@packwise.local",
            hashed_password="mock",
            role=UserRole.ADMIN.value
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
    return user

async def get_current_active_user(
    current_user: User = Depends(get_current_user),
) -> User:
    if not current_user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    return current_user

def check_role(required_roles: list[str]):
    def role_checker(current_user: User = Depends(get_current_active_user)):
        if current_user.role not in required_roles:
            raise HTTPException(status_code=403, detail="The user doesn't have enough privileges")
        return current_user
    return role_checker

get_current_admin_user = check_role([UserRole.ADMIN.value])
get_current_supervisor_user = check_role([UserRole.ADMIN.value, UserRole.SUPERVISOR.value])
get_current_inspector_user = check_role([UserRole.ADMIN.value, UserRole.SUPERVISOR.value, UserRole.INSPECTOR.value])

