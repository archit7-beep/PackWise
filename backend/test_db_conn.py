import asyncio
import sys
from app.database.connection import async_session_factory
from app.database.models import Inspection

async def main():
    try:
        async with async_session_factory() as session:
            # Try to query the db
            from sqlalchemy import select
            result = await session.execute(select(Inspection).limit(1))
            print("Successfully connected and queried.")
    except Exception as e:
        print("DATABASE ERROR:")
        print(e)
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(main())
