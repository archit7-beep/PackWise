package com.packwise.app.ui.screens

import android.widget.Toast
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.data.*
import com.packwise.app.ui.components.*
import com.packwise.app.ui.theme.*

@Composable
fun FindingsScreen(
    inspectionId: String = "",
    onBack: () -> Unit = {},
    onEvidenceReview: (String, String) -> Unit = { _, _ -> },
    onProceedToReview: (String) -> Unit = {},
    onPushToCommandNode: (String) -> Unit = {},
) {
    val context = LocalContext.current
    val cachedDto = remember(inspectionId) { InspectionRepository.getCachedInspection(inspectionId) }
    val initialFindings = remember(cachedDto) { 
        InspectionRepository.getAdjudicatedFindings(inspectionId) 
            ?: cachedDto?.let { InspectionRepository.mapDtoToFindings(it) } 
    }
    var liveFindings by remember { mutableStateOf(initialFindings) }

    LaunchedEffect(inspectionId) {
        if (liveFindings == null && inspectionId.isNotBlank() && !inspectionId.startsWith("insp-")) {
            val res = InspectionRepository.fetchInspectionById(inspectionId)
            if (res.isSuccess) {
                val stored = InspectionRepository.getAdjudicatedFindings(inspectionId)
                liveFindings = stored ?: InspectionRepository.mapDtoToFindings(res.getOrNull()!!)
            }
        }
    }

    val allFindings = liveFindings ?: (cachedDto?.let { InspectionRepository.mapDtoToFindings(it) }) ?: emptyList()
    val pendingFindings = allFindings.filter { it.adjudicationStatus == AdjudicationAction.PENDING }

    var activeFilter by remember { mutableStateOf("all") }
    val displayFindings = if (activeFilter == "pending") pendingFindings else allFindings

    // Adjudication modal state
    var adjudicatingFinding by remember { mutableStateOf<ComplianceFinding?>(null) }
    var selectedAction by remember { mutableStateOf(AdjudicationAction.CONFIRMED) }
    var adjNotes by remember { mutableStateOf("") }

    fun applyAdjudication(findingId: String, action: AdjudicationAction, notes: String = "") {
        val updated = allFindings.map { f ->
            if (f.id == findingId) {
                f.copy(adjudicationStatus = action, adjudicationNotes = notes)
            } else f
        }
        liveFindings = updated
        InspectionRepository.saveAdjudicatedFindings(inspectionId, updated)
    }

    fun confirmAllPending() {
        val updated = allFindings.map { f ->
            if (f.adjudicationStatus == AdjudicationAction.PENDING) {
                f.copy(adjudicationStatus = AdjudicationAction.CONFIRMED, adjudicationNotes = "Quick confirmed by inspector")
            } else f
        }
        liveFindings = updated
        InspectionRepository.saveAdjudicatedFindings(inspectionId, updated)
    }

    val isOffline by InspectionRepository.isOfflineMode.collectAsState()

    fun handlePushToCommandNode() {
        if (isOffline) {
            Toast.makeText(
                context,
                "💾 Saved to local database. Will automatically push to Web Command Node when Wi-Fi is restored.",
                Toast.LENGTH_LONG
            ).show()
            onPushToCommandNode(inspectionId)
            return
        }
        confirmAllPending()
        Toast.makeText(
            context,
            "🚀 Transmitted to Web Command Operations Center (Sector 4) for Legal Notice Issuance",
            Toast.LENGTH_LONG
        ).show()
        onPushToCommandNode(inspectionId)
    }

    Column(modifier = Modifier.fillMaxSize().background(Background)) {
        NiyamakAppHeader(title = "Compliance Findings", onBack = onBack)

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            val cachedDtoData = InspectionRepository.getCachedInspection(inspectionId)
            val prodData = cachedDtoData?.productData

            // ── Fast-Track Web Command Node Card / Offline Mode Banner ──
            Surface(
                color = if (isOffline) Color(0xFF1E293B) else Color(0xFF0F172A),
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, if (isOffline) Color(0xFFEF4444).copy(alpha = 0.5f) else Color(0xFF334155)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(if (isOffline) "📶" else "⚡", fontSize = 14.sp)
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                if (isOffline) "Offline Mode — Local Storage Vault" else "Web Command Operations Mode",
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 13.sp,
                                color = if (isOffline) Color(0xFFF87171) else Color.White
                            )
                        }
                        Spacer(modifier = Modifier.height(3.dp))
                        Text(
                            if (isOffline) 
                                "Push to web is paused while offline. Saved to local storage — will automatically push to web as soon as internet is available."
                            else 
                                "Skip manual mobile confirmation and dispatch evidence directly to the Web Command Center.",
                            fontSize = 11.5.sp,
                            color = Color(0xFF94A3B8),
                            lineHeight = 15.sp
                        )
                    }

                    Button(
                        onClick = { handlePushToCommandNode() },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (isOffline) Color(0xFF475569) else Saffron,
                            disabledContainerColor = Color(0xFF334155)
                        ),
                        shape = RoundedCornerShape(8.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                        modifier = Modifier.height(36.dp)
                    ) {
                        Text(
                            if (isOffline) "Saved Locally" else "Push to Web", 
                            fontSize = 12.sp, 
                            fontWeight = FontWeight.Bold, 
                            color = if (isOffline) Color(0xFFE2E8F0) else Color.White
                        )
                    }
                }
            }

            // 1. Non-FMCG Alert Banner
            if (prodData?.isPackagedCommodity == false || prodData?.commodityClassification in listOf("DOCUMENT_OR_CIRCULAR", "RAW_PRODUCE", "NON_COMMODITY")) {
                Surface(
                    color = Color(0xFFFEF3C7),
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, Color(0xFFFCD34D)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        verticalAlignment = Alignment.Top,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(Icons.Default.Info, contentDescription = null, tint = Color(0xFFB45309), modifier = Modifier.size(20.dp))
                        Column {
                            Text(
                                "Non-Packaged Good Alert (${prodData?.commodityClassification ?: "Non-FMCG"})",
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.5.sp,
                                color = Color(0xFF92400E)
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                prodData?.classificationReason ?: "Item classified as a non-commodity or flat paper document. Mandatory Legal Metrology PCR declarations do not apply.",
                                fontSize = 12.sp,
                                color = Color(0xFF78350F),
                                lineHeight = 16.sp
                            )
                        }
                    }
                }
            }

            // 2. Glare Alert Banner
            if (prodData?.lightingQuality == "HIGH_GLARE" || (prodData?.glareRatio ?: 0.0) > 0.15 || prodData?.glareDetected == true) {
                Surface(
                    color = Color(0xFFFFF7ED),
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, Color(0xFFFFEDD5)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        verticalAlignment = Alignment.Top,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(Icons.Default.Warning, contentDescription = null, tint = Color(0xFFEA580C), modifier = Modifier.size(20.dp))
                        Column {
                            Text(
                                "Glare Reflection Warning",
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.5.sp,
                                color = Color(0xFFC2410C)
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                "Surface glare detected. Statutory parameters may be obscured. Confirm with physical package.",
                                fontSize = 12.sp,
                                color = Color(0xFF9A3412),
                                lineHeight = 16.sp
                            )
                        }
                    }
                }
            }

            // Summary card
            Card(
                colors = CardDefaults.cardColors(containerColor = White),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, BorderSubtle, RoundedCornerShape(12.dp)),
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Compliance Summary", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = NavyPrimary)
                        if (pendingFindings.isNotEmpty()) {
                            Surface(
                                shape = RoundedCornerShape(16.dp),
                                color = Saffron.copy(alpha = 0.15f),
                                border = BorderStroke(1.dp, Saffron.copy(alpha = 0.4f))
                            ) {
                                Text(
                                    "${pendingFindings.size} Pending",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Saffron,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                )
                            }
                        }
                    }

                    HorizontalDivider(color = BorderSubtle, modifier = Modifier.padding(vertical = 4.dp))

                    Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                        Text("Compliant Declarations (Pass)", fontSize = 12.5.sp, color = TextSecondary)
                        Text("${allFindings.count { it.resultState == FindingResult.PASS }}", fontWeight = FontWeight.Bold, color = IndiaGreen)
                    }
                    Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                        Text("Potential Non-Compliance", fontSize = 12.5.sp, color = TextSecondary)
                        Text("${allFindings.count { it.resultState == FindingResult.POTENTIAL_NON_COMPLIANCE }}", fontWeight = FontWeight.Bold, color = StatusFailText)
                    }
                    Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                        Text("Pending Officer Adjudication", fontSize = 12.5.sp, color = TextSecondary)
                        Text("${pendingFindings.size}", fontWeight = FontWeight.Bold, color = StatusWarningText)
                    }

                    if (pendingFindings.isNotEmpty()) {
                        Spacer(modifier = Modifier.height(4.dp))
                        Button(
                            onClick = { confirmAllPending() },
                            shape = RoundedCornerShape(8.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary.copy(alpha = 0.08f), contentColor = NavyPrimary),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                            modifier = Modifier.fillMaxWidth().height(36.dp)
                        ) {
                            Icon(Icons.Default.DoneAll, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Quick Confirm All (${pendingFindings.size})", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }

            // Filter chips
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                FilterChip(
                    selected = activeFilter == "all",
                    onClick = { activeFilter = "all" },
                    label = { Text("All (${allFindings.size})", fontSize = 13.sp) },
                    colors = FilterChipDefaults.filterChipColors(selectedContainerColor = NavyPrimary, selectedLabelColor = White),
                    border = FilterChipDefaults.filterChipBorder(borderColor = NavyPrimary, enabled = true, selected = activeFilter == "all"),
                )
                FilterChip(
                    selected = activeFilter == "pending",
                    onClick = { activeFilter = "pending" },
                    label = { Text("Pending (${pendingFindings.size})", fontSize = 13.sp) },
                    colors = FilterChipDefaults.filterChipColors(selectedContainerColor = Saffron, selectedLabelColor = White),
                    border = FilterChipDefaults.filterChipBorder(borderColor = Saffron, enabled = true, selected = activeFilter == "pending"),
                )
            }

            // Findings list
            displayFindings.forEach { finding ->
                Card(
                    colors = CardDefaults.cardColors(containerColor = White),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, BorderSubtle, RoundedCornerShape(10.dp)),
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = finding.ruleCode, 
                                fontWeight = FontWeight.ExtraBold, 
                                fontSize = 13.sp, 
                                color = NavyPrimary, 
                                fontFamily = InterFontFamily,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                FindingResultBadge(result = finding.resultState)
                                SeverityBadge(severity = finding.severity)
                            }
                        }

                        Text(finding.ruleDescription, fontSize = 12.5.sp, color = TextPrimary, lineHeight = 17.sp)

                        HorizontalDivider(color = BorderSubtle.copy(alpha = 0.5f), modifier = Modifier.padding(vertical = 2.dp))

                        // Adjudication status & action controls
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(
                                text = "Status: ${finding.adjudicationStatus.label}",
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (finding.adjudicationStatus == AdjudicationAction.PENDING) StatusWarningText else IndiaGreen,
                            )

                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                if (finding.adjudicationStatus == AdjudicationAction.PENDING) {
                                    // Quick 1-tap Confirm
                                    Button(
                                        onClick = { applyAdjudication(finding.id, AdjudicationAction.CONFIRMED, "Confirmed by inspector") },
                                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                                        shape = RoundedCornerShape(6.dp),
                                        colors = ButtonDefaults.buttonColors(containerColor = IndiaGreen),
                                        modifier = Modifier.height(28.dp)
                                    ) {
                                        Icon(Icons.Default.Check, contentDescription = null, modifier = Modifier.size(13.dp))
                                        Spacer(modifier = Modifier.width(3.dp))
                                        Text("Confirm", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                    }

                                    // Detailed Adjudicate Dialog
                                    OutlinedButton(
                                        onClick = {
                                            adjudicatingFinding = finding
                                            selectedAction = AdjudicationAction.CONFIRMED
                                            adjNotes = ""
                                        },
                                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                                        shape = RoundedCornerShape(6.dp),
                                        border = BorderStroke(1.dp, BorderSubtle),
                                        modifier = Modifier.height(28.dp)
                                    ) {
                                        Icon(Icons.Default.Gavel, contentDescription = null, modifier = Modifier.size(13.dp), tint = NavyPrimary)
                                        Spacer(modifier = Modifier.width(3.dp))
                                        Text("Edit", fontSize = 11.sp, color = NavyPrimary, fontWeight = FontWeight.Bold)
                                    }
                                } else {
                                    // Change action button
                                    OutlinedButton(
                                        onClick = {
                                            adjudicatingFinding = finding
                                            selectedAction = finding.adjudicationStatus
                                            adjNotes = finding.adjudicationNotes ?: ""
                                        },
                                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                                        shape = RoundedCornerShape(6.dp),
                                        border = BorderStroke(1.dp, BorderSubtle),
                                        modifier = Modifier.height(28.dp)
                                    ) {
                                        Text("Change", fontSize = 11.sp, color = TextSecondary, fontWeight = FontWeight.Medium)
                                    }
                                }
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(6.dp))

            // Primary Proceed Button (ALWAYS ACTIVE - auto-confirms remaining if tapped)
            Button(
                onClick = {
                    if (pendingFindings.isNotEmpty()) {
                        confirmAllPending()
                    } else {
                        InspectionRepository.saveAdjudicatedFindings(inspectionId, allFindings)
                    }
                    onProceedToReview(inspectionId)
                },
                shape = RoundedCornerShape(10.dp),
                colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
            ) {
                Text(
                    text = if (pendingFindings.isEmpty()) "Proceed to Review & Submit →" else "Accept All & Proceed to Review →",
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold
                )
            }

            // Extra clearance for bottom floating navigation bar
            Spacer(modifier = Modifier.height(110.dp))
        }
    }

    // Adjudication modal dialog
    if (adjudicatingFinding != null) {
        val target = adjudicatingFinding!!
        AlertDialog(
            onDismissRequest = { adjudicatingFinding = null },
            title = { Text("Adjudicate Finding", fontWeight = FontWeight.Bold, color = NavyPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(target.ruleDescription, fontSize = 13.sp, color = TextPrimary)
                    Text("DECISION", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = TextSecondary, letterSpacing = 0.5.sp)
                    listOf(AdjudicationAction.CONFIRMED, AdjudicationAction.DISMISSED, AdjudicationAction.NOT_APPLICABLE, AdjudicationAction.CORRECTED).forEach { action ->
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { selectedAction = action }
                                .padding(vertical = 4.dp),
                        ) {
                            RadioButton(selected = selectedAction == action, onClick = { selectedAction = action }, colors = RadioButtonDefaults.colors(selectedColor = NavyPrimary))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(action.label, fontSize = 14.sp, color = TextPrimary)
                        }
                    }
                    OutlinedTextField(
                        value = adjNotes,
                        onValueChange = { adjNotes = it },
                        label = { Text("Notes (optional)") },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(8.dp),
                        minLines = 2,
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        applyAdjudication(target.id, selectedAction, adjNotes)
                        adjudicatingFinding = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
                ) {
                    Text("Submit Decision")
                }
            },
            dismissButton = {
                TextButton(onClick = { adjudicatingFinding = null }) {
                    Text("Cancel", color = TextSecondary)
                }
            },
        )
    }
}
