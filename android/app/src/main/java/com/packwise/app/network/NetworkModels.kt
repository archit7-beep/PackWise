package com.packwise.app.network

import com.google.gson.annotations.SerializedName

// ── DTOs matching PackWise backend FastAPI schemas ──

data class InspectionDto(
    @SerializedName("id") val id: String,
    @SerializedName("status") val status: String,
    @SerializedName("ocr_result") val ocrResult: OcrResultDto? = null,
    @SerializedName("product_data") val productData: ProductDataDto? = null,
    @SerializedName("compliance_result") val complianceResult: ComplianceResultDto? = null,
    @SerializedName("images") val images: List<ImageItemDto>? = null,
    @SerializedName("created_at") val createdAt: String? = null,
    @SerializedName("updated_at") val updatedAt: String? = null,
    @SerializedName("error_message") val errorMessage: String? = null
)

data class ImageItemDto(
    @SerializedName("storage_path") val storagePath: String? = null,
    @SerializedName("image_url") val imageUrl: String? = null,
    @SerializedName("side") val side: String? = null
)

data class OcrResultDto(
    @SerializedName("full_text") val fullText: String? = null,
    @SerializedName("language") val language: String? = null,
    @SerializedName("confidence") val confidence: Double? = null
)

data class ProductDataDto(
    @SerializedName("metrology") val metrology: Map<String, Any>? = null,
    @SerializedName("packaging") val packaging: Map<String, Any>? = null,
    @SerializedName("sustainability") val sustainability: SustainabilityDto? = null,
    @SerializedName("is_packaged_commodity") val isPackagedCommodity: Boolean? = true,
    @SerializedName("commodity_classification") val commodityClassification: String? = null,
    @SerializedName("classification_reason") val classificationReason: String? = null,
    @SerializedName("glare_ratio") val glareRatio: Double? = null,
    @SerializedName("lighting_quality") val lightingQuality: String? = null,
    @SerializedName("glare_detected") val glareDetected: Boolean? = false
)

data class SustainabilityDto(
    @SerializedName("packaging_type") val packagingType: String? = null,
    @SerializedName("material_description") val materialDescription: String? = null,
    @SerializedName("recyclable") val recyclable: String? = null,
    @SerializedName("recycling_detail") val recyclingDetail: String? = null,
    @SerializedName("carbon_footprint") val carbonFootprint: String? = null,
    @SerializedName("carbon_footprint_detail") val carbonFootprintDetail: String? = null,
    @SerializedName("disposal") val disposal: String? = null,
    @SerializedName("disposal_bin") val disposalBin: String? = null,
    @SerializedName("disposal_instructions") val disposalInstructions: String? = null,
    @SerializedName("steps") val steps: List<String>? = null,
    @SerializedName("eco_score") val ecoScore: Double? = null,
    @SerializedName("eco_rating") val ecoRating: String? = null
)

data class ComplianceResultDto(
    @SerializedName("status") val status: String? = null,
    @SerializedName("verdict") val verdict: String? = null,
    @SerializedName("score") val score: Double? = null,
    @SerializedName("total_penalty_exposure_inr") val totalPenaltyExposureInr: Double? = 0.0,
    @SerializedName("rule_pack_version") val rulePackVersion: String? = null,
    @SerializedName("violations") val violations: List<ViolationDto>? = null,
    @SerializedName("needs_review_checks") val needsReviewChecks: List<ViolationDto>? = null,
    @SerializedName("passed_checks") val passedChecks: List<ViolationDto>? = null,
    @SerializedName("exempted_checks") val exemptedChecks: List<ViolationDto>? = null,
    @SerializedName("full_audit_trail") val fullAuditTrail: List<AuditTrailDto>? = null,
    @SerializedName("llm_verification_status") val llmVerificationStatus: String? = null,
    @SerializedName("llm_verification_message") val llmVerificationMessage: String? = null
)

data class ViolationDto(
    @SerializedName("rule_id") val ruleId: String? = null,
    @SerializedName("title") val title: String? = null,
    @SerializedName("rule_name") val ruleName: String? = null,
    @SerializedName("message") val message: String? = null,
    @SerializedName("explanation") val explanation: String? = null,
    @SerializedName("severity") val severity: String? = null,
    @SerializedName("legal_basis") val legalBasis: String? = null,
    @SerializedName("suggested_fix") val suggestedFix: String? = null,
    @SerializedName("penalty_exposure") val penaltyExposure: PenaltyExposureDto? = null,
    @SerializedName("rule_version") val ruleVersion: String? = null
)

data class PenaltyExposureDto(
    @SerializedName("fine_min_inr") val fineMinInr: Double? = null,
    @SerializedName("fine_max_inr") val fineMaxInr: Double? = null,
    @SerializedName("basis") val basis: String? = null
)

data class AuditTrailDto(
    @SerializedName("finding_id") val findingId: String? = null,
    @SerializedName("legal_provision") val legalProvision: String? = null,
    @SerializedName("outcome") val outcome: String? = null,
    @SerializedName("reasoning") val reasoning: String? = null,
    @SerializedName("evaluated_as_of_date") val evaluatedAsOfDate: String? = null
)
