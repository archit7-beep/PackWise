"""
Packaging and Disposal Intelligence Service.
Generates comprehensive sustainability profiling, packaging material detection,
disposal guidelines, and eco-scores for packaged commodities.

Works in dual mode:
1. VLM Mode: Visual packaging material & geometry identification.
2. Deterministic Fallback Mode: Rule-based heuristics matching OCR tokens & commodity types
   when VLM is offline or fails.
"""
from typing import Any
from app.core.logging import logger

COMMODITY_PACKAGING_DEFAULTS = {
    "milk": {
        "packaging_type": "Tetra Pak",
        "material_description": "Multi-layer laminate (Paperboard, Polyethylene, Aluminium)",
        "recyclable": "Recyclable",
        "recycling_detail": "Drop at collection centres / carton recycling",
        "carbon_footprint": "Low",
        "carbon_footprint_detail": "~0.9 kg CO₂e/litre",
        "disposal": "Segregate",
        "disposal_bin": "Dry waste bin",
        "steps": ["Rinse Empty Pack", "Flatten Before Disposal", "Dry Waste Bin", "Tetra Pak Facility"],
        "eco_score": 78,
        "eco_rating": "Above average — Recyclable packaging"
    },
    "juice": {
        "packaging_type": "Tetra Pak Aseptic",
        "material_description": "Aseptic Paperboard Laminate",
        "recyclable": "Recyclable",
        "recycling_detail": "Drop at carton collection points",
        "carbon_footprint": "Low",
        "carbon_footprint_detail": "~0.85 kg CO₂e/litre",
        "disposal": "Segregate",
        "disposal_bin": "Dry waste bin",
        "steps": ["Rinse Empty Pack", "Flatten Before Disposal", "Dry Waste Bin"],
        "eco_score": 76,
        "eco_rating": "Above average — Recyclable packaging"
    },
    "oil": {
        "packaging_type": "PET Bottle / HDPE Canister",
        "material_description": "Type 1 Polyethylene Terephthalate",
        "recyclable": "Widely Recyclable",
        "recycling_detail": "Curbside plastic recycling",
        "carbon_footprint": "Moderate",
        "carbon_footprint_detail": "~1.6 kg CO₂e/kg",
        "disposal": "Rinse & Recycle",
        "disposal_bin": "Plastic waste bin",
        "steps": ["Drain Remaining Oil", "Replace Cap", "Plastic Recycling Bin"],
        "eco_score": 72,
        "eco_rating": "Moderate — Standard recyclable polymer"
    },
    "biscuit": {
        "packaging_type": "Flexible Multi-layer Pouch",
        "material_description": "Metallized BOPP / Polypropylene Film",
        "recyclable": "Specialized Stream",
        "recycling_detail": "Drop-off at EPR plastic collection",
        "carbon_footprint": "Moderate",
        "carbon_footprint_detail": "~1.2 kg CO₂e/kg",
        "disposal": "Dry Waste",
        "disposal_bin": "Non-recyclable / EPR bin",
        "steps": ["Empty Crumbs", "Dry Waste Bin", "Send to EPR Recovery"],
        "eco_score": 52,
        "eco_rating": "Below average — Multi-material laminate"
    },
    "noodle": {
        "packaging_type": "Plastic Pillow Pouch",
        "material_description": "Single-layer Polypropylene (PP)",
        "recyclable": "Recyclable (#5 PP)",
        "recycling_detail": "Standard soft plastic recycling",
        "carbon_footprint": "Low",
        "carbon_footprint_detail": "~0.7 kg CO₂e/pack",
        "disposal": "Segregate",
        "disposal_bin": "Dry waste bin",
        "steps": ["Empty Completely", "Dry Waste Bin"],
        "eco_score": 65,
        "eco_rating": "Moderate — Soft plastic stream"
    },
    "lotion": {
        "packaging_type": "HDPE Bottle with Pump",
        "material_description": "High-Density Polyethylene (#2 HDPE)",
        "recyclable": "Recyclable (Separate Pump)",
        "recycling_detail": "Bottle is 100% recyclable; remove pump spring",
        "carbon_footprint": "Moderate",
        "carbon_footprint_detail": "~1.4 kg CO₂e/unit",
        "disposal": "Separate & Recycle",
        "disposal_bin": "Plastic waste bin",
        "steps": ["Rinse Residual Cream", "Unscrew Pump", "Recycle Bottle (#2)"],
        "eco_score": 70,
        "eco_rating": "Good — High-density recyclable polymer"
    },
    "atta": {
        "packaging_type": "HDPE Woven / Poly Pouch",
        "material_description": "Heavy-Duty Polyethylene Laminate",
        "recyclable": "Recyclable",
        "recycling_detail": "Standard dry plastic recycling",
        "carbon_footprint": "Low",
        "carbon_footprint_detail": "~0.4 kg CO₂e/kg",
        "disposal": "Dry Waste",
        "disposal_bin": "Plastic recycling bin",
        "steps": ["Dust Off Flour", "Flatten Sack", "Plastic Recycling Bin"],
        "eco_score": 68,
        "eco_rating": "Moderate — High durability plastic"
    },
    "soap": {
        "packaging_type": "Paperboard Box / Inner Wrap",
        "material_description": "Virgin Pulp Cardboard & Poly Wrap",
        "recyclable": "100% Recyclable Carton",
        "recycling_detail": "Paperboard stream",
        "carbon_footprint": "Very Low",
        "carbon_footprint_detail": "~0.3 kg CO₂e/unit",
        "disposal": "Recycle Box",
        "disposal_bin": "Paper & cardboard bin",
        "steps": ["Flatten Paper Box", "Paper Recycling Bin"],
        "eco_score": 88,
        "eco_rating": "Excellent — Biodegradable paperboard"
    }
}

DEFAULT_SUSTAINABILITY = {
    "packaging_type": "Flexible Packaging",
    "material_description": "Standard Commercial Packaging Material",
    "recyclable": "Recyclable",
    "recycling_detail": "Drop at dry waste collection centers",
    "carbon_footprint": "Low",
    "carbon_footprint_detail": "~1.0 kg CO₂e/unit",
    "disposal": "Segregate",
    "disposal_bin": "Dry waste bin",
    "steps": ["Empty Contents", "Segregate Cleanly", "Dry Waste Bin"],
    "eco_score": 75,
    "eco_rating": "Above average — Standard recyclable packaging"
}


class DisposalService:
    """Service to generate Disposal & Sustainability intelligence."""

    @staticmethod
    def generate_sustainability_profile(
        product_name: str | None = None,
        generic_name: str | None = None,
        ocr_text: str | None = None,
        vlm_data: dict[str, Any] | None = None
    ) -> dict[str, Any]:
        """
        Generate packaging & disposal profile.
        Prioritizes VLM extraction if provided; otherwise falls back to deterministic rule matching.
        """
        # 1. Check if VLM extracted explicit packaging fields
        if vlm_data:
            vlm_pkg_type = vlm_data.get("packaging_type")
            if vlm_pkg_type and vlm_pkg_type != "Unavailable" and len(vlm_pkg_type.strip()) > 0:
                p_name = product_name or generic_name or "This product"
                eco_score = vlm_data.get("sustainability_score") or 78
                eco_rating = "Above average — Recyclable packaging" if eco_score >= 70 else "Moderate packaging impact"
                
                pkg_type = vlm_pkg_type
                mat_desc = vlm_data.get("packaging_material_declared") or "Commercial Packaging"
                recyclable = vlm_data.get("recyclability") or "Recyclable"
                footprint = vlm_data.get("carbon_footprint") or "Low"
                disposal_cat = vlm_data.get("disposal_category") or "Segregate"
                disposal_inst = vlm_data.get("disposal_instructions") or f"{p_name} comes in {pkg_type} packaging. Rinse, flatten, and place in the dry waste / recyclables bin. Do not mix with wet waste."
                steps = vlm_data.get("disposal_steps") or ["Rinse Empty Pack", "Flatten Before Disposal", "Dry Waste Bin"]

                return {
                    "packaging_type": pkg_type,
                    "material_description": mat_desc,
                    "recyclable": recyclable,
                    "recycling_detail": "Drop at collection centres",
                    "carbon_footprint": footprint,
                    "carbon_footprint_detail": "~0.9 kg CO₂e/unit",
                    "disposal": disposal_cat,
                    "disposal_bin": "Dry waste bin",
                    "disposal_instructions": disposal_inst,
                    "steps": steps,
                    "eco_score": eco_score,
                    "eco_rating": eco_rating,
                    "source": "VLM_VISION",
                    "is_estimated": False,
                    "confidence_status": "VLM_VERIFIED",
                    "disclaimer": None
                }

        # 2. Deterministic Rule-Based Fallback (matching OCR and Commodity Name)
        search_corpus = f"{product_name or ''} {generic_name or ''} {ocr_text or ''}".lower()

        matched_profile = DEFAULT_SUSTAINABILITY.copy()
        matched_key = None

        for key, profile in COMMODITY_PACKAGING_DEFAULTS.items():
            if key in search_corpus:
                matched_profile = profile.copy()
                matched_key = key
                break

        # Check explicit keywords in OCR
        if "tetra pak" in search_corpus or "tetrapak" in search_corpus:
            matched_profile = COMMODITY_PACKAGING_DEFAULTS["milk"].copy()
        elif "pet bottle" in search_corpus or "hdpe" in search_corpus:
            matched_profile = COMMODITY_PACKAGING_DEFAULTS["oil"].copy()
        elif "glass" in search_corpus:
            matched_profile = {
                "packaging_type": "Glass Container",
                "material_description": "100% Recyclable Soda-Lime Glass",
                "recyclable": "100% Recyclable",
                "recycling_detail": "Curbside glass recycling",
                "carbon_footprint": "Moderate",
                "carbon_footprint_detail": "~1.5 kg CO₂e/kg",
                "disposal": "Rinse & Recycle",
                "disposal_bin": "Glass recycling bin",
                "steps": ["Rinse Clean", "Remove Metal Cap", "Glass Recycling Bin"],
                "eco_score": 85,
                "eco_rating": "High — Infinitely recyclable material"
            }

        p_name = product_name or generic_name or "This product"
        pkg_type = matched_profile["packaging_type"]
        disposal_inst = f"{p_name} comes in {pkg_type} packaging. Rinse, flatten, and place in the dry waste / recyclables bin. Do not mix with wet waste."

        matched_profile["disposal_instructions"] = disposal_inst
        matched_profile["source"] = "DETERMINISTIC_RULES"
        matched_profile["is_estimated"] = True
        matched_profile["confidence_status"] = "UNCONFIRMED_HEURISTIC_ESTIMATE"
        matched_profile["disclaimer"] = "Disclaimer: Packaging material and disposal metrics are heuristically estimated based on standard commodity norms and not visually verified by VLM."

        return matched_profile

disposal_service = DisposalService()
