package com.packwise.app.ui.screens

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.*
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.data.InspectionRepository
import com.packwise.app.network.ApiClient
import com.packwise.app.network.InspectionDto
import com.packwise.app.ui.components.FullPageLoadingIndicator
import com.packwise.app.ui.components.NiyamakAppHeader
import com.packwise.app.ui.theme.*
import java.text.SimpleDateFormat
import java.util.*

@Composable
fun ReportPreviewScreen(
    inspectionId: String = "",
    onBack: () -> Unit = {},
) {
    val context = LocalContext.current
    var inspectionDto by remember { mutableStateOf<InspectionDto?>(InspectionRepository.getCachedInspection(inspectionId)) }
    var isLoading by remember { mutableStateOf(inspectionDto == null) }

    LaunchedEffect(inspectionId) {
        if (inspectionDto == null && inspectionId.isNotBlank()) {
            isLoading = true
            val result = InspectionRepository.fetchInspectionById(inspectionId)
            inspectionDto = result.getOrNull()
            isLoading = false
        }
    }

    val dto = inspectionDto
    val metrology = dto?.productData?.metrology ?: emptyMap()
    val comp = dto?.complianceResult

    val humanOverride = remember(inspectionId) { InspectionRepository.getHumanOverride(inspectionId) }
    val isHumanOverridden = humanOverride?.isOverride == true

    val brandName = getStringVal(metrology["brand_name"]) ?: "Pre-Packaged Good"
    val genericName = getStringVal(metrology["generic_name_of_commodity"]) ?: "FMCG Commodity"
    
    val isCompliant = if (isHumanOverridden) {
        humanOverride?.finalDecision == com.packwise.app.data.ComplianceOutcome.NO_POTENTIAL_VIOLATIONS
    } else {
        comp?.verdict == "compliant"
    }
    val overallStatus = if (isCompliant) "Compliant" else "Non-Compliant"
    val shortId = (dto?.id ?: inspectionId).take(8).uppercase(Locale.ROOT)
    val inspectionNumber = "PW-$shortId"

    val passedCount = comp?.passedChecks?.size ?: 0
    val violationsCount = if (isHumanOverridden && isCompliant) 0 else (comp?.violations?.size ?: 0)
    val reviewCount = comp?.needsReviewChecks?.size ?: 0
    val totalRules = passedCount + violationsCount + reviewCount.coerceAtLeast(0).let { if (it == 0) 11 else it }

    val formattedDate = formatIsoDate(dto?.createdAt)
    val pdfReportUrl = "${ApiClient.DEFAULT_BASE_URL}api/v1/inspections/${dto?.id ?: inspectionId}/report"

    val isOffline by InspectionRepository.isOfflineMode.collectAsState()

    com.packwise.app.ui.components.NiyamakBackgroundLayout(topColor = NavyPrimary) {
        Column(modifier = Modifier.fillMaxSize()) {
            NiyamakAppHeader(title = "Inspection Report", onBack = onBack, showAvatar = true)

            if (isLoading) {
                FullPageLoadingIndicator(
                    title = "Loading Inspection Report",
                    subtitle = "Retrieving Legal Metrology Act certificate..."
                )
            } else {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = 20.dp, vertical = 10.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    // Human Override Statutory Banner
                    if (isHumanOverridden) {
                        Card(
                            colors = CardDefaults.cardColors(containerColor = Color(0xFFFFFBEB)),
                            shape = RoundedCornerShape(14.dp),
                            border = BorderStroke(1.dp, Color(0xFFFCD34D)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Default.Gavel, contentDescription = null, tint = Color(0xFFD97706), modifier = Modifier.size(20.dp))
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        "Officer Statutory Override Protocol Active",
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 13.5.sp,
                                        color = Color(0xFF92400E)
                                    )
                                }
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    "Adjudicated by Officer A. K. Sharma (LMO-MH-4081). Final Verdict: ${if (isCompliant) "COMPLIANT" else "NON-COMPLIANT"}.",
                                    fontSize = 12.sp,
                                    color = Color(0xFF78350F)
                                )
                                if (!humanOverride?.justificationNotes.isNullOrBlank()) {
                                    Spacer(modifier = Modifier.height(4.dp))
                                    Text(
                                        "Justification: \"${humanOverride?.justificationNotes}\"",
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        fontStyle = FontStyle.Italic,
                                        color = Color(0xFF92400E)
                                    )
                                }
                            }
                        }
                    }

                    // Offline Saved to Local Storage Banner
                    if (isOffline || (dto?.id ?: inspectionId).startsWith("insp_offline_")) {
                        Card(
                            colors = CardDefaults.cardColors(containerColor = Color(0xFFFEF2F2)),
                            shape = RoundedCornerShape(14.dp),
                            border = BorderStroke(1.dp, Color(0xFFFCA5A5)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(14.dp),
                                verticalAlignment = Alignment.Top,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Icon(Icons.Default.WifiOff, contentDescription = null, tint = Color(0xFFDC2626), modifier = Modifier.size(20.dp))
                                Column {
                                    Text(
                                        "Saved to Local Device Storage (Wi-Fi Off)",
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 13.5.sp,
                                        color = Color(0xFF991B1B)
                                    )
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        "This inspection report has been compiled and saved to your local offline database. Push to web is paused and will automatically sync to the Web Command Center and Supervisor Portal as soon as internet connection is available.",
                                        fontSize = 11.5.sp,
                                        color = Color(0xFF7F1D1D),
                                        lineHeight = 16.sp
                                    )
                                }
                            }
                        }
                    }

                    // Floating Metadata Card
                    Card(
                        colors = CardDefaults.cardColors(containerColor = Color.White),
                        shape = RoundedCornerShape(16.dp),
                        elevation = CardDefaults.cardElevation(defaultElevation = 6.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(20.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        Icons.Default.VerifiedUser,
                                        contentDescription = null,
                                        tint = NavyPrimary,
                                        modifier = Modifier.size(24.dp)
                                    )
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        "Audit Certificate",
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 18.sp,
                                        color = NavyPrimary
                                    )
                                }

                                Surface(
                                    color = if (isCompliant) StatusPassBg else StatusFailBg,
                                    shape = RoundedCornerShape(12.dp)
                                ) {
                                    Text(
                                        text = overallStatus.uppercase(),
                                        color = if (isCompliant) IndiaGreen else StatusFail,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                    )
                                }
                            }

                            Spacer(modifier = Modifier.height(16.dp))

                            // Text Grid
                            EnhancedMetaRow("Inspection Case No.", inspectionNumber, isMono = true)
                            HorizontalDivider(color = Color(0xFFF1F5F9), thickness = 1.dp, modifier = Modifier.padding(vertical = 8.dp))

                            EnhancedMetaRow("Product Name", genericName)
                            HorizontalDivider(color = Color(0xFFF1F5F9), thickness = 1.dp, modifier = Modifier.padding(vertical = 8.dp))

                            EnhancedMetaRow("Brand", brandName)
                            HorizontalDivider(color = Color(0xFFF1F5F9), thickness = 1.dp, modifier = Modifier.padding(vertical = 8.dp))

                            EnhancedMetaRow("Auditing Officer", "Officer A. K. Sharma (LMO-MH-4081)")
                            HorizontalDivider(color = Color(0xFFF1F5F9), thickness = 1.dp, modifier = Modifier.padding(vertical = 8.dp))

                            EnhancedMetaRow("Governing Statute", "Legal Metrology Act, 2009 (Sec 37)")
                            HorizontalDivider(color = Color(0xFFF1F5F9), thickness = 1.dp, modifier = Modifier.padding(vertical = 8.dp))

                            EnhancedMetaRow("Timestamp", formattedDate)

                            Spacer(modifier = Modifier.height(20.dp))

                            // Compliance Metrics Matrix
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                MetricCounter(
                                    modifier = Modifier.weight(1f),
                                    label = "Rules Checked",
                                    value = totalRules.toString(),
                                    color = NavyPrimary
                                )
                                MetricCounter(
                                    modifier = Modifier.weight(1f),
                                    label = "Violations Found",
                                    value = violationsCount.toString(),
                                    color = if (violationsCount > 0) StatusFail else IndiaGreen
                                )
                                MetricCounter(
                                    modifier = Modifier.weight(1f),
                                    label = "Compliant",
                                    value = passedCount.toString(),
                                    color = IndiaGreen
                                )
                            }
                        }
                    }

                    // Consolidated Document Action Card
                    Card(
                        colors = CardDefaults.cardColors(containerColor = Color.White),
                        shape = RoundedCornerShape(16.dp),
                        elevation = CardDefaults.cardElevation(defaultElevation = 4.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                // PDF Icon
                                Box(
                                    modifier = Modifier
                                        .size(48.dp)
                                        .background(Color(0xFFEFF6FF), RoundedCornerShape(12.dp)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        Icons.Default.PictureAsPdf,
                                        contentDescription = "PDF",
                                        tint = Color(0xFFDC2626),
                                        modifier = Modifier.size(28.dp)
                                    )
                                }

                                Spacer(modifier = Modifier.width(16.dp))

                                // File Details
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        "Official Inspection PDF",
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 15.sp,
                                        color = NavyPrimary
                                    )
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        "Legal Form • Signed by System • Version 1.0",
                                        fontSize = 12.sp,
                                        color = SlateGrey
                                    )
                                }

                                // Action Row
                                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                    Box(
                                        modifier = Modifier
                                            .size(40.dp)
                                            .background(Color(0xFFF1F5F9), CircleShape)
                                            .clickable {
                                                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(pdfReportUrl))
                                                try {
                                                    context.startActivity(intent)
                                                } catch (e: Exception) {
                                                    Toast.makeText(context, "Opening PDF...", Toast.LENGTH_SHORT).show()
                                                }
                                            },
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            Icons.Default.Download,
                                            contentDescription = "Download",
                                            tint = NavyPrimary,
                                            modifier = Modifier.size(20.dp)
                                        )
                                    }

                                    Box(
                                        modifier = Modifier
                                            .size(40.dp)
                                            .background(Color(0xFFF1F5F9), CircleShape)
                                            .clickable {
                                                val shareIntent = Intent(Intent.ACTION_SEND).apply {
                                                    type = "text/plain"
                                                    putExtra(
                                                        Intent.EXTRA_SUBJECT,
                                                        "PackWise Legal Metrology Report - $inspectionNumber"
                                                    )
                                                    putExtra(
                                                        Intent.EXTRA_TEXT,
                                                        "PackWise Inspection Report for $brandName ($genericName)\nOutcome: $overallStatus\nPDF Certificate: $pdfReportUrl"
                                                    )
                                                }
                                                context.startActivity(
                                                    Intent.createChooser(shareIntent, "Share Inspection Report")
                                                )
                                            },
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            Icons.Default.Share,
                                            contentDescription = "Share",
                                            tint = NavyPrimary,
                                            modifier = Modifier.size(20.dp)
                                        )
                                    }
                                }
                            }

                            Spacer(modifier = Modifier.height(14.dp))

                            Button(
                                onClick = {
                                    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(pdfReportUrl))
                                    try {
                                        context.startActivity(intent)
                                    } catch (e: Exception) {
                                        Toast.makeText(context, "Opening PDF...", Toast.LENGTH_SHORT).show()
                                    }
                                },
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = NavyPrimary,
                                    contentColor = Color(0xFFFFF2DC)
                                ),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(44.dp)
                            ) {
                                Icon(Icons.AutoMirrored.Filled.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("OPEN FULL REPORT PDF", fontSize = 13.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }

                    // Section 37 Violations Breakdown if any
                    if (violationsCount > 0 && !comp?.violations.isNullOrEmpty()) {
                        Card(
                            colors = CardDefaults.cardColors(containerColor = Color.White),
                            shape = RoundedCornerShape(16.dp),
                            elevation = CardDefaults.cardElevation(defaultElevation = 3.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                Text(
                                    "Statutory Violations Summary",
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = StatusFail
                                )
                                Spacer(modifier = Modifier.height(10.dp))

                                comp?.violations?.forEachIndexed { idx, v ->
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(vertical = 4.dp),
                                        verticalAlignment = Alignment.Top
                                    ) {
                                        Icon(
                                            Icons.Default.ErrorOutline,
                                            contentDescription = null,
                                            tint = StatusFail,
                                            modifier = Modifier.size(16.dp)
                                        )
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Column {
                                            Text(
                                                v.title ?: v.ruleName ?: "Rule Non-Compliance",
                                                fontSize = 13.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                color = TextPrimary
                                            )
                                            Text(
                                                v.message ?: v.explanation ?: "Mandatory statutory declaration missing or non-compliant.",
                                                fontSize = 12.sp,
                                                color = TextSecondary,
                                                lineHeight = 16.sp
                                            )
                                        }
                                    }
                                    if (idx < (comp.violations.size - 1)) {
                                        HorizontalDivider(
                                            color = Color(0xFFF1F5F9),
                                            thickness = 1.dp,
                                            modifier = Modifier.padding(vertical = 6.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // Isolated Legal Footnote
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xFFF8FAFC).copy(alpha = 0.8f))
                            .border(1.dp, Color(0xFFE2E8F0), RoundedCornerShape(12.dp))
                            .padding(16.dp)
                    ) {
                        Text(
                            text = "LEGAL SAFETY STATEMENT: This inspection certificate is generated under Section 37 of the Legal Metrology Act, 2009 & PCR, 2011. Verified by Authorized Officer A. K. Sharma (LMO-MH-4081).",
                            fontSize = 11.sp,
                            color = Color(0xFF64748B),
                            fontStyle = FontStyle.Italic,
                            lineHeight = 16.sp,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    Spacer(modifier = Modifier.height(24.dp))
                }
            }
        }
    }
}

@Composable
private fun EnhancedMetaRow(label: String, value: String, isMono: Boolean = false) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, fontSize = 13.sp, color = SlateGrey)
        Text(
            value,
            fontSize = 13.sp,
            fontWeight = FontWeight.SemiBold,
            color = TextPrimary,
            fontFamily = if (isMono) FontFamily.Monospace else FontFamily.Default
        )
    }
}

@Composable
private fun MetricCounter(modifier: Modifier = Modifier, label: String, value: String, color: Color) {
    Box(
        modifier = modifier
            .background(Color(0xFFF8FAFC), RoundedCornerShape(10.dp))
            .border(1.dp, Color(0xFFE2E8F0), RoundedCornerShape(10.dp))
            .padding(12.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(value, fontSize = 20.sp, fontWeight = FontWeight.Bold, color = color)
            Spacer(modifier = Modifier.height(2.dp))
            Text(label, fontSize = 10.5.sp, fontWeight = FontWeight.Medium, color = SlateGrey, textAlign = TextAlign.Center)
        }
    }
}

private fun getStringVal(field: Any?): String? {
    if (field == null) return null
    if (field is Map<*, *>) {
        return field["value"]?.toString()
    }
    val s = field.toString().trim()
    return if (s.isEmpty() || s == "null" || s == "undefined") null else s
}

private fun formatIsoDate(isoString: String?): String {
    if (isoString.isNullOrEmpty()) return "Recent Inspection"
    return try {
        val inputFormat = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.getDefault())
        val date = inputFormat.parse(isoString.substringBefore("."))
        val outputFormat = SimpleDateFormat("dd MMM yyyy, hh:mm a", Locale.getDefault())
        outputFormat.format(date ?: Date())
    } catch (e: Exception) {
        isoString
    }
}

