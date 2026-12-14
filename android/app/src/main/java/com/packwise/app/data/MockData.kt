package com.packwise.app.data

/**
 * Niyamak mock data — models and sample data.
 * All data is frontend-only; your team will wire to real API later.
 */

// ── Inspection Status ──
enum class InspectionStatus(val label: String) {
    CREATED("Created"),
    IMAGES_UPLOADED("Images Uploaded"),
    ANALYZING("Analyzing"),
    ANALYSIS_COMPLETE("Analysis Complete"),
    FINALIZED("Finalized"),
    COMPLETED("Completed"),
}

// ── Overall Compliance Outcome ──
enum class ComplianceOutcome(val label: String) {
    NO_POTENTIAL_VIOLATIONS("Compliant"),
    POTENTIAL_NON_COMPLIANCE("Non-Compliant"),
    NEEDS_MANUAL_VERIFICATION("Needs Verification"),
    INSUFFICIENT_EVIDENCE("Insufficient Evidence"),
}

// ── Finding Result State ──
enum class FindingResult(val label: String) {
    PASS("Pass"),
    POTENTIAL_NON_COMPLIANCE("Potential Non-Compliance"),
    INSUFFICIENT_EVIDENCE("Insufficient Evidence"),
    NOT_APPLICABLE("Not Applicable"),
}

// ── Adjudication Action ──
enum class AdjudicationAction(val label: String) {
    CONFIRMED("Confirmed"),
    DISMISSED("Dismissed"),
    NOT_APPLICABLE("Not Applicable"),
    CORRECTED("Corrected"),
    PENDING("Pending Adjudication"),
}

// ── Severity ──
enum class FindingSeverity { CRITICAL, WARNING, INFO }

// ── Category ──
enum class ProductCategory(val label: String) {
    PACKAGED_FOOD("Packaged Food"),
    HOUSEHOLD_PERSONAL_CARE("Household/Personal Care"),
}

// ── Analysis Mode ──
enum class AnalysisMode(val label: String) {
    PHYSICAL("Physical Inspection"),
    ONLINE_LISTING("Online Listing"),
}

// ── Inspection Context ──
enum class InspectionContext(val label: String) {
    RETAIL("Retail"),
    WAREHOUSE("Warehouse"),
    ECOMMERCE("E-commerce"),
}

// ── Officer Role ──
enum class OfficerRole(val label: String) {
    INSPECTOR("Inspector"),
    SUPERVISOR("Supervisor"),
}

// ── Analysis Stage (for analyzing pipeline screen) ──
enum class AnalysisStage(val label: String, val description: String) {
    STARTING("Initializing", "Preparing image analysis pipeline..."),
    OCR("OCR Processing", "Extracting text from package images..."),
    EXTRACTION("Field Extraction", "Parsing statutory declarations..."),
    COMPLIANCE("Compliance Check", "Evaluating against PCR 2011 rules..."),
    COMPLETED("Complete", "Analysis finished successfully."),
    ERROR("Error", "An error occurred during analysis."),
}

// ══════════════════════════════════════
// DATA CLASSES
// ══════════════════════════════════════

@androidx.compose.runtime.Immutable
data class OfficerProfile(
    val officerId: String,
    val fullName: String,
    val designation: String,
    val zone: String,
    val role: OfficerRole,
    val email: String? = null,
    val phone: String? = null,
    val lastLoginAt: String? = null,
    val previousLoginAt: String? = null,
)

@androidx.compose.runtime.Immutable
data class HumanOverrideData(
    val isOverride: Boolean = false,
    val finalDecision: ComplianceOutcome = ComplianceOutcome.NO_POTENTIAL_VIOLATIONS,
    val justificationNotes: String = "",
    val timestamp: String = "",
)

@androidx.compose.runtime.Immutable
data class InspectionItem(
    val id: String,
    val inspectionNumber: String,
    val productName: String,
    val brandName: String,
    val category: ProductCategory,
    val location: String,
    val date: String,
    val status: InspectionStatus,
    val overallOutcome: ComplianceOutcome?,
    val analysisMode: AnalysisMode = AnalysisMode.PHYSICAL,
    val officerName: String? = null,
    val imageCount: Int = 0,
    val findingsCount: Int = 0,
    val pendingAdjudicationCount: Int = 0,
    val hasReport: Boolean = false,
    val syncState: SyncState = SyncState.SYNCED,
    val isHumanOverridden: Boolean = false,
    val humanOverrideNotes: String? = null,
)

@androidx.compose.runtime.Immutable
data class DeclarationField(
    val id: String,
    val fieldName: String,
    val displayLabel: String,
    val extractedValue: String?,
    val confidence: Float = 0f,
    val sourcePanel: String? = null,
    val isEdited: Boolean = false,
    val correctedValue: String? = null,
)

@androidx.compose.runtime.Immutable
data class ComplianceFinding(
    val id: String,
    val inspectionId: String,
    val ruleCode: String,
    val ruleDescription: String,
    val resultState: FindingResult,
    val severity: FindingSeverity,
    val adjudicationStatus: AdjudicationAction = AdjudicationAction.PENDING,
    val adjudicationNotes: String? = null,
    val evidenceText: String? = null,
)

@androidx.compose.runtime.Immutable
data class PackageImage(
    val id: String,
    val viewType: String,   // "front", "back", "side"
    val filePath: String,
    val qualityStatus: String = "GOOD",  // GOOD, WARNING, POOR
)

@androidx.compose.runtime.Immutable
data class InspectionReport(
    val id: String,
    val inspectionId: String,
    val inspectionNumber: String,
    val productName: String,
    val brandName: String,
    val overallStatus: String,
    val reportVersion: Int = 1,
    val generatedAt: String,
    val pdfAvailable: Boolean = true,
    val docxAvailable: Boolean = true,
)

@androidx.compose.runtime.Immutable
data class ListingComparison(
    val fieldName: String,
    val physicalValue: String?,
    val onlineValue: String?,
    val isMatch: Boolean,
    val adjudicationStatus: String? = null,
)

@androidx.compose.runtime.Immutable
data class InspectorSummary(
    val officerId: String,
    val fullName: String,
    val designation: String,
    val totalInspections: Int,
    val completedInspections: Int,
    val pendingActions: Int,
    val lastActive: String,
)

@androidx.compose.runtime.Immutable
data class DashboardStats(
    val totalInspections: Int,
    val completed: Int,
    val pending: Int,
    val nonCompliant: Int,
    val complianceRate: Float,
    val passRate: Float,
)

@androidx.compose.runtime.Immutable
data class PendingAction(
    val inspectionId: String,
    val inspectionNumber: String,
    val productName: String,
    val ruleDescription: String,
    val severity: FindingSeverity,
)

// ══════════════════════════════════════
// MOCK DATA
// ══════════════════════════════════════

object MockData {

    var currentOfficer = OfficerProfile(
        officerId = "LMO-MH-4081",
        fullName = "Officer A. K. Sharma",
        designation = "Legal Metrology Inspector (Senior Grade)",
        zone = "Maharashtra Division — Pune HQ",
        role = OfficerRole.INSPECTOR,
        email = "ak.sharma@legalmetrology.gov.in",
        phone = "+91 98230 45678",
        lastLoginAt = "2026-10-02T10:00:00",
        previousLoginAt = "2026-10-01T16:30:00",
    )

    val dashboardStats = DashboardStats(
        totalInspections = 47,
        completed = 38,
        pending = 9,
        nonCompliant = 7,
        complianceRate = 85.1f,
        passRate = 80.9f,
    )

    val pendingActions = listOf(
        PendingAction("insp-002", "PW-281E9852", "Sweet Toast", "Net quantity declaration missing unit qualifier", FindingSeverity.CRITICAL),
        PendingAction("insp-003", "PW-3B44B819", "Milk Toast", "MRP font height below statutory minimum", FindingSeverity.WARNING),
    )

    val recentInspections = listOf(
        InspectionItem("insp-001", "PW-281E9852", "Sweet Toast", "Kwality", ProductCategory.PACKAGED_FOOD, "Pune Market Yard", "02 Oct 2026", InspectionStatus.COMPLETED, ComplianceOutcome.NO_POTENTIAL_VIOLATIONS, officerName = "Officer A. K. Sharma", imageCount = 2, findingsCount = 3, hasReport = true),
        InspectionItem("insp-002", "PW-3B44B819", "Milk Toast", "Kwality", ProductCategory.PACKAGED_FOOD, "Hadapsar, Pune", "02 Oct 2026", InspectionStatus.COMPLETED, ComplianceOutcome.NO_POTENTIAL_VIOLATIONS, officerName = "Officer A. K. Sharma", imageCount = 2, findingsCount = 4, hasReport = true),
        InspectionItem("insp-003", "PW-C9D17439", "Daily Shine Shampoo", "Dove", ProductCategory.HOUSEHOLD_PERSONAL_CARE, "Shivajinagar, Pune", "01 Oct 2026", InspectionStatus.COMPLETED, ComplianceOutcome.NO_POTENTIAL_VIOLATIONS, officerName = "Officer A. K. Sharma", imageCount = 1, findingsCount = 2, hasReport = true),
        InspectionItem("insp-004", "PW-8472AF10", "Total Care Toothpaste", "Colgate", ProductCategory.HOUSEHOLD_PERSONAL_CARE, "Kothrud, Pune", "01 Oct 2026", InspectionStatus.COMPLETED, ComplianceOutcome.POTENTIAL_NON_COMPLIANCE, officerName = "Officer A. K. Sharma", imageCount = 2, findingsCount = 5, hasReport = true),
        InspectionItem("insp-005", "PW-1093BA44", "2-Minute Masala Noodles", "Maggi", ProductCategory.PACKAGED_FOOD, "Deccan Gymkhana, Pune", "30 Sep 2026", InspectionStatus.COMPLETED, ComplianceOutcome.NO_POTENTIAL_VIOLATIONS, officerName = "Officer A. K. Sharma", imageCount = 3, findingsCount = 6, hasReport = true),
    )

    val sampleDeclarations = listOf(
        DeclarationField("d1", "commodity_name", "Product Name", "Maggi 2-Minute Masala Noodles", 0.96f, "front"),
        DeclarationField("d2", "manufacturer_details", "Manufacturer", "Nestle India Ltd, Moga, Punjab", 0.92f, "back"),
        DeclarationField("d3", "net_quantity", "Net Quantity", "280g (4 x 70g)", 0.98f, "front"),
        DeclarationField("d4", "mrp", "MRP", "₹56.00 (Inclusive of all taxes)", 0.95f, "front"),
        DeclarationField("d5", "date_of_manufacture_packing", "Date of Packing", "AUG 2026", 0.88f, "back"),
        DeclarationField("d6", "consumer_care_details", "Consumer Care", "1800-103-1947 | consumer.services@in.nestle.com", 0.91f, "back"),
        DeclarationField("d7", "country_of_origin", "Country of Origin", "India", 0.97f, "back"),
    )

    val sampleFindings = listOf(
        ComplianceFinding("f1", "insp-001", "PCR-6.1.a", "Commodity name declared on principal display panel", FindingResult.PASS, FindingSeverity.INFO, AdjudicationAction.CONFIRMED),
        ComplianceFinding("f2", "insp-001", "PCR-6.1.b", "Manufacturer name and address declared", FindingResult.PASS, FindingSeverity.INFO, AdjudicationAction.CONFIRMED),
        ComplianceFinding("f3", "insp-001", "PCR-6.1.c", "Net quantity in standard metric units", FindingResult.PASS, FindingSeverity.INFO, AdjudicationAction.CONFIRMED),
        ComplianceFinding("f4", "insp-001", "PCR-6.1.d", "MRP includes tax qualifier", FindingResult.PASS, FindingSeverity.INFO, AdjudicationAction.CONFIRMED),
        ComplianceFinding("f5", "insp-001", "PCR-6.1.e", "Date of manufacture/packing present", FindingResult.PASS, FindingSeverity.INFO, AdjudicationAction.CONFIRMED),
        ComplianceFinding("f6", "insp-001", "PCR-6.1.f", "Consumer care details present", FindingResult.PASS, FindingSeverity.INFO, AdjudicationAction.CONFIRMED),
        ComplianceFinding("f7", "insp-002", "PCR-6.1.c", "Net quantity missing unit qualifier 'g' or 'ml'", FindingResult.POTENTIAL_NON_COMPLIANCE, FindingSeverity.CRITICAL, AdjudicationAction.PENDING),
        ComplianceFinding("f8", "insp-002", "PCR-R18", "MRP font height below 1mm statutory minimum", FindingResult.POTENTIAL_NON_COMPLIANCE, FindingSeverity.WARNING, AdjudicationAction.PENDING),
    )

    val sampleReports = listOf(
        InspectionReport("rpt-001", "insp-001", "NYMK-2026-0001", "Maggi Masala Noodles", "Nestle", "Compliant", generatedAt = "20 Sep 2026 11:00 AM"),
        InspectionReport("rpt-004", "insp-004", "NYMK-2026-0004", "Amul Butter", "Amul", "Compliant", generatedAt = "19 Sep 2026 10:15 AM"),
        InspectionReport("rpt-005", "insp-005", "NYMK-2026-0005", "Dove Shampoo", "HUL", "Compliant", generatedAt = "19 Sep 2026 12:30 PM"),
        InspectionReport("rpt-006", "insp-006", "NYMK-2026-0006", "Tata Salt", "Tata Consumer", "Compliant", generatedAt = "18 Sep 2026 03:00 PM"),
        InspectionReport("rpt-007", "insp-007", "NYMK-2026-0007", "Parle-G Biscuits", "Parle", "Non-Compliant", generatedAt = "18 Sep 2026 04:00 PM"),
    )

    val sampleInspectors = listOf(
        InspectorSummary("DOCA-INSP-901", "Jatin Watwani", "Inspector (Legal Metrology)", 47, 38, 2, "20 Sep 2026"),
        InspectorSummary("DOCA-INSP-842", "Rajesh Sharma", "Inspector (Legal Metrology)", 52, 48, 1, "20 Sep 2026"),
        InspectorSummary("DOCA-INSP-756", "Priya Singh", "Inspector (Legal Metrology)", 31, 28, 3, "19 Sep 2026"),
        InspectorSummary("DOCA-INSP-623", "Ankit Verma", "Inspector (Legal Metrology)", 25, 22, 0, "18 Sep 2026"),
    )

    val sampleListingComparisons = listOf(
        ListingComparison("Net Quantity", "280g", "280 grams", true),
        ListingComparison("MRP", "₹56.00", "₹52.00", false),
        ListingComparison("Manufacturer", "Nestle India Ltd", "Nestle India Limited", true),
        ListingComparison("Country of Origin", "India", "India", true),
        ListingComparison("Consumer Care", "1800-103-1947", "Not Listed", false),
    )
}

sealed class ServerSyncStatus {
    object Idle : ServerSyncStatus()
    object Syncing : ServerSyncStatus()
    data class Connected(val url: String, val count: Int) : ServerSyncStatus()
    data class Error(val message: String) : ServerSyncStatus()
}
