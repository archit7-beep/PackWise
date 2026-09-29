from typing import Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, HttpUrl

from app.services.ecommerce_scraper_service import (
    EcommerceAuditReport,
    ScrapedProductListing,
    ecommerce_service,
    PRESET_LISTINGS
)

router = APIRouter()


class ScrapeAuditRequest(BaseModel):
    url: Optional[str] = None
    preset_id: Optional[str] = None
    raw_html: Optional[str] = None
    override_fields: Optional[dict] = None


@router.get("/presets")
async def get_presets():
    """Returns curated presets across Amazon, Blinkit, Zepto, Flipkart for immediate testing."""
    return ecommerce_service.get_presets()


@router.post("/audit", response_model=EcommerceAuditReport)
async def scrape_and_audit(req: ScrapeAuditRequest):
    """
    Scrapes an e-commerce product listing URL (or loads a preset / raw HTML)
    and executes an automated Legal Metrology Rule 6(10)/(11) digital listing compliance audit.
    """
    if req.preset_id and req.preset_id in PRESET_LISTINGS:
        preset = PRESET_LISTINGS[req.preset_id]
        pdata = preset["data"]
        listing = ScrapedProductListing(
            url=preset["url"],
            marketplace=preset["marketplace"],
            **pdata
        )
    elif req.url:
        listing = await ecommerce_service.scrape_url(url=req.url, raw_html=req.raw_html)
    elif req.raw_html:
        listing = await ecommerce_service.scrape_url(url="https://marketplace.in/product-listing", raw_html=req.raw_html)
    else:
        # Default to first preset if no arguments passed
        default_preset = list(PRESET_LISTINGS.values())[0]
        listing = ScrapedProductListing(
            url=default_preset["url"],
            marketplace=default_preset["marketplace"],
            **default_preset["data"]
        )

    # Optional manual override for interactive testing in UI
    if req.override_fields:
        for k, v in req.override_fields.items():
            if hasattr(listing, k):
                setattr(listing, k, v)

    audit_result = ecommerce_service.audit_listing(listing)
    return audit_result
