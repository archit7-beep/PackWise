import asyncio
import sys
import uuid
import pprint
from pydantic import ValidationError

sys.path.append('d:\\Coding\\PackWise\\backend')

from app.database.connection import async_session_factory
from app.services.inspection_service import get_inspection
from app.services.compliance_service import compliance_service
from app.schemas.compliance import ComplianceResult
from app.schemas.extraction import ExtractedProductData

async def main():
    async with async_session_factory() as db:
        inspection = await get_inspection(db, uuid.UUID('fbbbfe92-c3bb-43c7-8e11-06d5a0ec6d86'))
        data = ExtractedProductData(**inspection.extracted_product.data)
        compliance_data = await compliance_service.evaluate_rules(data)
        try:
            res = ComplianceResult(**compliance_data)
            print("SUCCESS")
        except ValidationError as e:
            print("VALIDATION ERROR")
            print(e)
            
if __name__ == "__main__":
    asyncio.run(main())
