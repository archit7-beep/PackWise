import asyncio
import os
import sys
import shutil

# Add backend directory to sys.path so 'app' can be imported
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from sqlalchemy.orm import selectinload
from sqlalchemy.future import select
from app.database.connection import async_session_factory
from app.database.models import Inspection, ExtractedProduct, ComplianceResult
from app.services.report_service import generate_compliance_pdf

async def main():
    async with async_session_factory() as session:
        try:
            # Find an inspection that has a compliance result and extracted product
            stmt = select(Inspection).options(
                selectinload(Inspection.extracted_product),
                selectinload(Inspection.compliance_result).selectinload(ComplianceResult.violations)
            ).join(ExtractedProduct).join(ComplianceResult)
            
            result = await session.execute(stmt)
            inspection = result.scalars().first()
            
            if not inspection:
                # Fallback: Just get any inspection if the joins fail
                result = await session.execute(
                    select(Inspection).options(
                        selectinload(Inspection.extracted_product),
                        selectinload(Inspection.compliance_result).selectinload(ComplianceResult.violations)
                    )
                )
                inspection = result.scalars().first()
                if not inspection:
                    print("No inspection found at all in the database.")
                    return
                print("No complete inspection with compliance result found. Falling back to the first available inspection.")

            pdf_path = await generate_compliance_pdf(inspection)
            dest_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "test_report_v2.pdf")
            shutil.copy(pdf_path, dest_path)
            print(f"Report generated successfully at: {dest_path}")
        except Exception as e:
            print(f"Error generating report: {e}")

if __name__ == "__main__":
    asyncio.run(main())
