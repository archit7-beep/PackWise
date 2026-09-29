import asyncio
from sqlalchemy.ext.asyncio import create_async_engine
import os
from dotenv import load_dotenv
from sqlalchemy import text

async def main():
    load_dotenv('.env')
    db_url = os.environ.get('DATABASE_URL', 'postgresql+asyncpg://postgres:postgres@localhost:5432/packwise')
    engine = create_async_engine(db_url)
    async with engine.connect() as conn:
        result = await conn.execute(
            text("SELECT llm_verification_status, llm_verification_message FROM compliance_results WHERE inspection_id = '94da43dc-ae25-491d-b525-8b1d962b74f0'")
        )
        row = result.fetchone()
        print(f"Row: {row}")

if __name__ == "__main__":
    asyncio.run(main())
