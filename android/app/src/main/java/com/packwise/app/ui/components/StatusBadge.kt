package com.packwise.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.data.*
import com.packwise.app.ui.theme.*
import androidx.compose.ui.text.style.TextOverflow

@Composable
fun StatusBadge(
    outcome: ComplianceOutcome?,
    modifier: Modifier = Modifier,
) {
    val (bg, textColor, text) = when (outcome) {
        ComplianceOutcome.NO_POTENTIAL_VIOLATIONS -> Triple(StatusPassBg, StatusPassText, "Compliant")
        ComplianceOutcome.POTENTIAL_NON_COMPLIANCE -> Triple(StatusFailBg, StatusFailText, "Non-Compliant")
        ComplianceOutcome.NEEDS_MANUAL_VERIFICATION -> Triple(StatusWarningBg, StatusWarningText, "Needs Review")
        ComplianceOutcome.INSUFFICIENT_EVIDENCE -> Triple(StatusQueuedBg, TextSecondary, "Insufficient Evidence")
        null -> Triple(StatusQueuedBg, TextSecondary, "Pending")
    }

    Text(
        text = text,
        color = textColor,
        fontSize = 11.sp,
        fontWeight = FontWeight.Bold,
        fontFamily = InterFontFamily,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        modifier = modifier
            .background(bg, RoundedCornerShape(4.dp))
            .border(1.dp, textColor.copy(alpha = 0.25f), RoundedCornerShape(4.dp))
            .padding(horizontal = 8.dp, vertical = 2.dp),
    )
}

@Composable
fun InspectionStatusBadge(
    status: InspectionStatus,
    modifier: Modifier = Modifier,
) {
    val (bg, textColor, text) = when (status) {
        InspectionStatus.COMPLETED, InspectionStatus.FINALIZED -> Triple(StatusPassBg, StatusPassText, status.label)
        InspectionStatus.ANALYZING -> Triple(StatusReviewBg, StatusReviewText, status.label)
        InspectionStatus.ANALYSIS_COMPLETE -> Triple(SaffronContainer, SaffronDark, status.label)
        InspectionStatus.IMAGES_UPLOADED -> Triple(NavyContainer, NavyPrimary, status.label)
        InspectionStatus.CREATED -> Triple(StatusQueuedBg, TextSecondary, status.label)
    }

    Text(
        text = text,
        color = textColor,
        fontSize = 11.sp,
        fontWeight = FontWeight.SemiBold,
        fontFamily = InterFontFamily,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        modifier = modifier
            .background(bg, RoundedCornerShape(4.dp))
            .border(1.dp, textColor.copy(alpha = 0.25f), RoundedCornerShape(4.dp))
            .padding(horizontal = 8.dp, vertical = 2.dp),
    )
}

@Composable
fun FindingResultBadge(
    result: FindingResult,
    modifier: Modifier = Modifier,
) {
    val (bg, textColor, text) = when (result) {
        FindingResult.PASS -> Triple(StatusPassBg, StatusPassText, "PASS")
        FindingResult.POTENTIAL_NON_COMPLIANCE -> Triple(StatusFailBg, StatusFailText, "FAIL")
        FindingResult.INSUFFICIENT_EVIDENCE -> Triple(StatusWarningBg, StatusWarningText, "REVIEW")
        FindingResult.NOT_APPLICABLE -> Triple(StatusQueuedBg, TextSecondary, "N/A")
    }

    Text(
        text = text,
        color = textColor,
        fontSize = 10.sp,
        fontWeight = FontWeight.Bold,
        fontFamily = InterFontFamily,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        modifier = modifier
            .background(bg, RoundedCornerShape(4.dp))
            .border(1.dp, textColor.copy(alpha = 0.25f), RoundedCornerShape(4.dp))
            .padding(horizontal = 6.dp, vertical = 1.dp),
    )
}

@Composable
fun SeverityBadge(
    severity: FindingSeverity,
    modifier: Modifier = Modifier,
) {
    val (bg, textColor, text) = when (severity) {
        FindingSeverity.CRITICAL -> Triple(SeverityCriticalBg, SeverityCritical, "CRITICAL")
        FindingSeverity.WARNING -> Triple(SeverityModerateBg, SeverityModerate, "WARNING")
        FindingSeverity.INFO -> Triple(NavyContainer, NavyPrimary, "INFO")
    }

    Text(
        text = text,
        color = textColor,
        fontSize = 10.sp,
        fontWeight = FontWeight.Bold,
        fontFamily = InterFontFamily,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        modifier = modifier
            .background(bg, RoundedCornerShape(4.dp))
            .border(1.dp, textColor.copy(alpha = 0.25f), RoundedCornerShape(4.dp))
            .padding(horizontal = 6.dp, vertical = 1.dp),
    )
}

@Composable
fun RoleBadge(
    role: OfficerRole,
    modifier: Modifier = Modifier,
) {
    val (bg, borderColor, textColor, text) = when (role) {
        OfficerRole.INSPECTOR -> listOf(RoleInspectorBg, RoleInspectorBorder, RoleInspectorText, "INSPECTOR")
        OfficerRole.SUPERVISOR -> listOf(RoleSupervisorBg, RoleSupervisorBorder, RoleSupervisorText, "SUPERVISOR")
    }

    @Suppress("UNCHECKED_CAST")
    Text(
        text = text as String,
        color = textColor as Color,
        fontSize = 9.sp,
        fontWeight = FontWeight.Bold,
        fontFamily = InterFontFamily,
        letterSpacing = 0.5.sp,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        modifier = modifier
            .background(bg as Color, RoundedCornerShape(50))
            .border(1.dp, borderColor as Color, RoundedCornerShape(50))
            .padding(horizontal = 7.dp, vertical = 1.dp),
    )
}
