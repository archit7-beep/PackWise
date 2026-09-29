import asyncio
import sys
import uuid
sys.path.append('.')

from app.database.connection import async_session_factory
from app.services.inspection_service import get_inspection

async def main():
    async with async_session_factory() as db:
        insp = await get_inspection(db, uuid.UUID('fbbbfe92-c3bb-43c7-8e11-06d5a0ec6d86'))
        print('compliance_result ORM obj:', insp.compliance_result)
        if insp.compliance_result:
            cr = insp.compliance_result
            print('id:', cr.id)
            print('verdict:', cr.verdict)
            print('score:', cr.score)
            print('violations (ORM):', cr.violations)
            print('passed_checks (JSONB):', cr.passed_checks)

asyncio.run(main())
