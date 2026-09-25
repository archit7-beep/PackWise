import os
import tempfile
from pathlib import Path
from datetime import datetime
from jinja2 import Environment, FileSystemLoader
from playwright.async_api import async_playwright

from app.database.models import Inspection

# Set up Jinja2 environment pointing to the templates directory
BASE_DIR = Path(__file__).resolve().parent.parent
TEMPLATE_DIR = BASE_DIR / "templates"
env = Environment(loader=FileSystemLoader(str(TEMPLATE_DIR)))

async def generate_compliance_pdf(inspection: Inspection) -> str:
    """
    Generates a premium PDF compliance report using Playwright and HTML/CSS.
    Returns the path to the temporary PDF file.
    """
    # 1. Prepare Data for Template
    template = env.get_template("report_template.html")
    
    date_str = inspection.created_at.strftime("%B %d, %Y - %H:%M UTC") if inspection.created_at else "Unknown"
    
    product_data = {}
    if inspection.extracted_product:
        product_data = inspection.extracted_product.data
        
    compliance_status = "PENDING"
    score = 0
    penalty = 0
    violations = []
    ai_verification = None
    
    if inspection.compliance_result:
        cr = inspection.compliance_result
        compliance_status = cr.status
        score = cr.score or 0
        penalty = cr.total_penalty_exposure_inr or 0
        
        # Format violations
        for v in cr.violations:
            violations.append({
                "rule_name": v.rule_name,
                "severity": v.severity,
                "message": v.message,
                "detected_value": v.detected_value,
                "expected_requirement": v.expected_requirement
            })
            
        if cr.llm_verification_status:
            ai_verification = {
                "status": cr.llm_verification_status,
                "message": cr.llm_verification_message
            }
            
    # 2. Render HTML
    html_content = template.render(
        inspection_id=str(inspection.id).upper().split('-')[0], # Short ID for display
        inspector_id=str(inspection.inspector_id).upper().split('-')[0] if inspection.inspector_id else None,
        date=date_str,
        compliance_status=compliance_status,
        score=score,
        penalty=penalty,
        product=product_data,
        violations=violations,
        ai_verification=ai_verification
    )
    
    # 3. Generate PDF using headless browser
    temp_file = tempfile.NamedTemporaryFile(delete=False, suffix=".pdf")
    temp_file_path = temp_file.name
    temp_file.close() # Close so Playwright can write to it
    
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page()
        
        # Set HTML content directly
        await page.set_content(html_content, wait_until="networkidle")
        
        # Print to PDF with premium settings
        await page.pdf(
            path=temp_file_path,
            format="A4",
            print_background=True,
            margin={"top": "0px", "right": "0px", "bottom": "0px", "left": "0px"} # Margins are handled by CSS body padding
        )
        
        await browser.close()
        
    return temp_file_path
