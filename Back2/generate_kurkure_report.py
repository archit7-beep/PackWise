import asyncio
import os
import sys
import base64
import tempfile
from pathlib import Path
from datetime import datetime
from jinja2 import Environment, FileSystemLoader
from playwright.async_api import async_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

def get_base64_image(image_path: str) -> str:
    if not os.path.exists(image_path):
        return ""
    with open(image_path, "rb") as img_file:
        return "data:image/jpeg;base64," + base64.b64encode(img_file.read()).decode('utf-8')

async def main():
    BASE_DIR = Path(__file__).resolve().parent / "app"
    TEMPLATE_DIR = BASE_DIR / "templates"
    env = Environment(loader=FileSystemLoader(str(TEMPLATE_DIR)))
    template = env.get_template("report_template.html")

    # Load images
    uploaded_dir = Path(r"C:\Users\Asus\.gemini\antigravity-ide\brain\c0cb286b-195c-4454-8c7c-04837458e574\.user_uploaded")
    img1_path = uploaded_dir / "media_1790367690012.jpg" # Back
    img2_path = uploaded_dir / "media_1790367453990.jpg" # Front
    
    images = []
    if img2_path.exists():
        images.append({"label": "FRONT VIEW", "data_uri": get_base64_image(str(img2_path))})
    if img1_path.exists():
        images.append({"label": "BACK VIEW (NUTRITION & DETAILS)", "data_uri": get_base64_image(str(img1_path))})

    # Mock Data for Kurkure
    product_data = {
        "brand_name": "Kurkure",
        "product_name": "Masala Munch",
        "net_quantity": "135 g",
        "mrp": "Missing or Obscured",
        "fssai_license_number": "10014064000435",
        "customer_care_details": "CONSUMER.FEEDBACK@PEPSICO.COM | 1800 22 4020",
        "manufacturer_details": "PepsiCo India Holdings Pvt. Ltd."
    }

    violations = [
        {
            "rule_name": "Rule 6(1)(e): Retail Sale Price",
            "severity": "CRITICAL",
            "message": "The Maximum Retail Price (MRP) field is blank. The declaration 'MRP (INCL. OF ALL TAXES)' is printed, but the actual price value is missing.",
            "detected_value": "BLANK",
            "expected_requirement": "Numeric value (e.g., ₹20.00)"
        },
        {
            "rule_name": "Rule 6(1)(d): Month and Year of Manufacture",
            "severity": "HIGH",
            "message": "The Date of Manufacture (MFD) is blank.",
            "detected_value": "BLANK",
            "expected_requirement": "Month and year of manufacture must be printed"
        }
    ]
    
    passed_rules = [
        {"rule_name": "Rule 6(1)(a): Name and Address of Manufacturer", "message": "Manufacturer name and address is correctly printed on the back panel."},
        {"rule_name": "Rule 6(1)(b): Common or Generic Name of Commodity", "message": "Product name 'Masala Munch' clearly declared."},
        {"rule_name": "Rule 6(1)(c): Net Quantity", "message": "Net quantity of 135 g is clearly printed."},
        {"rule_name": "Rule 6(1)(h): FSSAI License Number", "message": "Valid FSSAI license number is present."},
        {"rule_name": "Rule 6(1)(g): Customer Care Details", "message": "Email and phone number for consumer feedback are provided."}
    ]

    ai_verification = {
        "status": "NON-COMPLIANT",
        "message": "Computer vision models scanned the back panel of the packaging. The designated boxes for MRP and MFD are distinctly empty. This is a severe violation of the Legal Metrology (Packaged Commodities) Rules, 2011, preventing consumer transparency."
    }

    html_content = template.render(
        inspection_id="PRM-01E4B041",
        inspector_id="OFC-992",
        date=datetime.now().strftime("%B %d, %Y - %H:%M UTC"),
        compliance_status="NON-COMPLIANT",
        score=45,
        penalty=50000,
        product=product_data,
        violations=violations,
        passed_rules=passed_rules,
        ai_verification=ai_verification,
        images=images
    )

    temp_file = tempfile.NamedTemporaryFile(delete=False, suffix=".pdf")
    temp_file_path = temp_file.name
    temp_file.close()
    
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page()
        await page.set_content(html_content, wait_until="networkidle")
        await page.pdf(
            path=temp_file_path,
            format="A4",
            print_background=True,
            margin={"top": "0px", "right": "0px", "bottom": "0px", "left": "0px"}
        )
        await browser.close()

    timestamp = datetime.now().strftime("%H%M%S")
    dest_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), f"Pramaan_PRM-01E4B041_{timestamp}.pdf")
    import shutil
    shutil.copy(temp_file_path, dest_path)
    print(f"Report generated successfully at: {dest_path}")

if __name__ == "__main__":
    asyncio.run(main())
