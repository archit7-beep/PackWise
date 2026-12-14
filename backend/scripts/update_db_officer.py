import asyncio
from app.database.connection import async_session_factory
from app.database.models import User, UserRole
from sqlalchemy import select, update

async def main():
    async with async_session_factory() as session:
        # Check all existing users
        res = await session.execute(select(User))
        users = res.scalars().all()
        print("--- CURRENT USERS IN DB ---")
        for u in users:
            print(f"ID: {u.id} | Email: {u.email} | Name: {u.full_name} | Role: {u.role}")

        # Update inspector / officer users to Officer A. K. Sharma
        for u in users:
            if u.role in [UserRole.INSPECTOR.value, "officer", "user", UserRole.USER.value] or "officer" in u.email:
                old_name = u.full_name
                u.full_name = "Officer A. K. Sharma"
                print(f"Updated user {u.email}: '{old_name}' -> '{u.full_name}'")
        
        await session.commit()

        # Re-query and show final state
        res_after = await session.execute(select(User))
        print("\n--- UPDATED USERS IN DB ---")
        for u in res_after.scalars().all():
            print(f"ID: {u.id} | Email: {u.email} | Name: {u.full_name} | Role: {u.role}")

if __name__ == "__main__":
    asyncio.run(main())
