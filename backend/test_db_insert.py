import asyncio
import sys
import uuid
from app.database.connection import async_session_factory
from app.database.models import Inspection, Image, InspectionStatus
from app.services.inspection_service import get_inspection

async def main():
    try:
        async with async_session_factory() as session:
            print("Connected. Trying to insert...")
            inspection_id = uuid.uuid4()
            inspection = Inspection(id=inspection_id, status=InspectionStatus.CREATED.value)
            
            img = Image(id=uuid.uuid4(), inspection_id=inspection_id, storage_path="test_path.jpg")

            session.add(inspection)
            session.add(img)
            await session.commit()
            
            print("Commit successful. Now retrieving...")
            retrieved = await get_inspection(session, inspection_id)
            print("Retrieve successful:", retrieved.id)
            
    except Exception as e:
        print("DATABASE ERROR:")
        print(e)
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(main())
