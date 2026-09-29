import difflib
from app.core.logging import logger
from app.schemas.extraction import ExtractedProductData
from app.services.nlp_service import nlp_service

class ClusteringService:
    async def cluster_images(self, ocr_data: dict) -> list[list[str]]:
        """
        Groups image_ids into clusters based on whether they belong to the same product.
        Returns a list of clusters (each cluster is a list of image_ids).
        """
        regions = ocr_data.get("regions", [])
        image_ids = list(dict.fromkeys(r.get("image_id") for r in regions if r.get("image_id")))
        
        extractions_by_image = {}
        for img_id in image_ids:
            img_regions = [r for r in regions if r.get("image_id") == img_id]
            full_text = "\n".join(r.get("text", "") for r in img_regions)
            logger.info(f"Running preliminary extraction for clustering on image: {img_id}")
            extracted = await nlp_service.extract_from_ocr(full_text, img_regions, use_llm=False)
            extractions_by_image[img_id] = extracted
            
        clusters = []
        for img_id in image_ids:
            extracted = extractions_by_image[img_id]
            placed = False
            for cluster in clusters:
                conflict = False
                for existing_id in cluster:
                    existing_extracted = extractions_by_image[existing_id]
                    if self._check_conflict(extracted, existing_extracted):
                        conflict = True
                        break
                if not conflict:
                    cluster.append(img_id)
                    placed = True
                    break
            if not placed:
                clusters.append([img_id])
                
        logger.info(f"Clustered {len(image_ids)} images into {len(clusters)} distinct products.")
        return clusters

    def _check_conflict(self, e1: ExtractedProductData, e2: ExtractedProductData) -> bool:
        """
        Returns True if e1 and e2 belong to demonstrably DIFFERENT products.
        """
        # 1. FSSAI License Check
        f1 = e1.packaging.fssai_license_number.value if e1.packaging and e1.packaging.fssai_license_number else None
        f2 = e2.packaging.fssai_license_number.value if e2.packaging and e2.packaging.fssai_license_number else None
        if f1 and f2:
            # Allow minor OCR errors (up to 2 character mismatch)
            similarity = difflib.SequenceMatcher(None, str(f1), str(f2)).ratio()
            if similarity < 0.8:
                logger.info(f"Conflict found (FSSAI): {f1} vs {f2}")
                return True
                
        # 2. Brand Name Check
        b1 = e1.metrology.brand_name.value if e1.metrology and e1.metrology.brand_name else None
        b2 = e2.metrology.brand_name.value if e2.metrology and e2.metrology.brand_name else None
        if b1 and b2:
            if b1.strip().lower() != b2.strip().lower():
                logger.info(f"Conflict found (Brand): {b1} vs {b2}")
                return True

        # 3. Product Type Check
        pt1 = e1.product_type
        pt2 = e2.product_type
        if pt1 and pt2 and pt1 != pt2:
            # If one is food and another is cosmetic, they are different!
            logger.info(f"Conflict found (Product Type): {pt1} vs {pt2}")
            return True

        return False

clustering_service = ClusteringService()
