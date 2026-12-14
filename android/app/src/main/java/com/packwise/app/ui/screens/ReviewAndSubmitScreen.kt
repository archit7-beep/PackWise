package com.packwise.app.ui.screens

import androidx.compose.animation.*
import androidx.compose.animation.core.tween
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.data.ComplianceOutcome
import com.packwise.app.ui.components.NiyamakAppHeader
import com.packwise.app.ui.theme.*

@Composable
fun ReviewAndSubmitScreen(
    inspectionId: String = "",
    onBack: () -> Unit = {},
    onFinalize: (String) -> Unit = {},
    onViewFindings: (String) -> Unit = {},
) {
    val cachedDto = remember(inspectionId) { com.packwise.app.data.InspectionRepository.getCachedInspection(inspectionId) }
    var liveDto by remember { mutableStateOf(cachedDto) }

    LaunchedEffect(inspectionId) {
        if (liveDto == null && inspectionId.isNotBlank()) {
            val res = com.packwise.app.data.InspectionRepository.fetchInspectionById(inspectionId)
            if (res.isSuccess) {
                liveDto = res.getOrNull()
            }
        }
    }

    val dto = liveDto ?: cachedDto
    val metrology = dto?.productData?.metrology ?: emptyMap()
    val comp = dto?.complianceResult

    val productName = (metrology["generic_name_of_commodity"] as? Map<*, *>)?.get("value")?.toString()
        ?: metrology["generic_name_of_commodity"]?.toString() ?: "FMCG Commodity"
    val brandName = (metrology["brand_name"] as? Map<*, *>)?.get("value")?.toString()
        ?: metrology["brand_name"]?.toString() ?: "Pre-Packaged Good"

    val passedCount = comp?.passedChecks?.size ?: 0
    val violationsCount = comp?.violations?.size ?: 0
    val reviewCount = comp?.needsReviewChecks?.size ?: 0
    val totalRules = passedCount + violationsCount + reviewCount.let { if (it == 0) 11 else it }

    val defaultOutcome = if (comp?.verdict == "compliant") ComplianceOutcome.NO_POTENTIAL_VIOLATIONS else ComplianceOutcome.POTENTIAL_NON_COMPLIANCE

    val savedOverride = remember(inspectionId) { com.packwise.app.data.InspectionRepository.getHumanOverride(inspectionId) }
    var isHumanOverride by remember { mutableStateOf(savedOverride?.isOverride ?: false) }
    var finalDecision by remember(defaultOutcome, savedOverride) { 
        mutableStateOf(savedOverride?.finalDecision ?: defaultOutcome) 
    }
    var justificationNotes by remember { mutableStateOf(savedOverride?.justificationNotes ?: "") }
    
    val paleAmber = Color(0xFFFFFBEB)
    val amberBorder = Color(0xFFFCD34D)
    val cardBg = if (isHumanOverride) paleAmber else Color.White
    val cardBorder = if (isHumanOverride) amberBorder else BorderSubtle

    com.packwise.app.ui.components.NiyamakBackgroundLayout(topColor = NavyPrimary) {
        Column(modifier = Modifier.fillMaxSize()) {
            NiyamakAppHeader(title = "Review & Submit", onBack = onBack, showAvatar = true)

            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                // Inspection summary
                Card(
                    colors = CardDefaults.cardColors(containerColor = White),
                    shape = RoundedCornerShape(12.dp),
                    elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("Inspection Summary", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = NavyPrimary)
                        HorizontalDivider(color = BorderSubtle, modifier = Modifier.padding(vertical = 4.dp))
                        SummaryRow("Case ID", "PW-${(dto?.id ?: inspectionId).take(8).uppercase()}")
                        SummaryRow("Product", productName)
                        SummaryRow("Brand", brandName)
                        SummaryRow("Images Captured", "${dto?.images?.size ?: 2}")
                        SummaryRow("Statutory Rules Checked", "$totalRules")
                        SummaryRow(
                            "Violations Detected",
                            if (violationsCount > 0) "$violationsCount Non-Compliance(s)" else "0 (All Passed)",
                            textColor = if (violationsCount > 0) Color(0xFFDC2626) else IndiaGreen
                        )
                    }
                }

                // Officer Adjudication Workspace
                Text(
                    "OFFICER ADJUDICATION WORKSPACE", 
                    fontSize = 12.sp, 
                    fontWeight = FontWeight.Bold, 
                    color = NavyPrimary, 
                    letterSpacing = 0.5.sp,
                    modifier = Modifier.padding(top = 8.dp)
                )

                // Segmented Switch
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color(0xFFE2E8F0), RoundedCornerShape(12.dp))
                        .padding(4.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (!isHumanOverride) White else Color.Transparent)
                            .clickable { 
                                isHumanOverride = false 
                                finalDecision = defaultOutcome
                            }
                            .padding(vertical = 10.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text("AI Deterministic Result", fontSize = 12.sp, fontWeight = if (!isHumanOverride) FontWeight.Bold else FontWeight.Medium, color = if (!isHumanOverride) NavyPrimary else TextSecondary)
                    }
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (isHumanOverride) White else Color.Transparent)
                            .clickable { isHumanOverride = true }
                            .padding(vertical = 10.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text("Human Override Protocol", fontSize = 12.sp, fontWeight = if (isHumanOverride) FontWeight.Bold else FontWeight.Medium, color = if (isHumanOverride) NavyPrimary else TextSecondary)
                    }
                }

                // Dynamic Decision Card
                Card(
                    colors = CardDefaults.cardColors(containerColor = cardBg),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.border(1.dp, cardBorder, RoundedCornerShape(12.dp))
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text("FINAL DECISION", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = if (isHumanOverride) Color(0xFF92400E) else TextSecondary)
                        Spacer(modifier = Modifier.height(12.dp))
                        
                        listOf(
                            ComplianceOutcome.NO_POTENTIAL_VIOLATIONS,
                            ComplianceOutcome.POTENTIAL_NON_COMPLIANCE,
                        ).forEach { outcome ->
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 6.dp)
                                    .clickable(enabled = isHumanOverride) { finalDecision = outcome }
                            ) {
                                RadioButton(
                                    selected = finalDecision == outcome,
                                    onClick = { finalDecision = outcome },
                                    enabled = isHumanOverride,
                                    colors = RadioButtonDefaults.colors(selectedColor = NavyPrimary, disabledSelectedColor = NavyPrimary.copy(alpha = 0.5f)),
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    outcome.label, 
                                    fontSize = 14.sp, 
                                    fontWeight = FontWeight.Medium, 
                                    color = if (isHumanOverride) TextPrimary else TextSecondary
                                )
                            }
                        }

                        // Mandatory Notes sliding in
                        AnimatedVisibility(
                            visible = isHumanOverride,
                            enter = expandVertically(animationSpec = tween(300)) + fadeIn(animationSpec = tween(300)),
                            exit = shrinkVertically(animationSpec = tween(300)) + fadeOut(animationSpec = tween(300))
                        ) {
                            Column(modifier = Modifier.padding(top = 16.dp)) {
                                Text("Justification Notes for Legal Record *", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color(0xFF92400E))
                                Spacer(modifier = Modifier.height(8.dp))
                                OutlinedTextField(
                                    value = justificationNotes,
                                    onValueChange = { justificationNotes = it },
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(8.dp),
                                    colors = OutlinedTextFieldDefaults.colors(
                                        unfocusedContainerColor = White,
                                        focusedContainerColor = White,
                                        unfocusedBorderColor = amberBorder,
                                        focusedBorderColor = Color(0xFFD97706),
                                    ),
                                    minLines = 3,
                                    placeholder = { Text("Required: Explain why AI result is overridden...", fontSize = 13.sp, color = TextTertiary) }
                                )
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                // Finalize button
                val canSubmit = !isHumanOverride || (isHumanOverride && justificationNotes.isNotBlank())
                Button(
                    onClick = { 
                        com.packwise.app.data.InspectionRepository.applyHumanOverride(
                            inspectionId = inspectionId,
                            isOverride = isHumanOverride,
                            finalDecision = finalDecision,
                            justificationNotes = justificationNotes
                        )
                        onFinalize(inspectionId) 
                    },
                    enabled = canSubmit,
                    shape = RoundedCornerShape(50.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
                    modifier = Modifier.fillMaxWidth().height(56.dp),
                ) {
                    Icon(Icons.Default.Shield, contentDescription = null, modifier = Modifier.size(20.dp), tint = Color.White)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Lock Record & Submit Report", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White)
                }

                Spacer(modifier = Modifier.height(24.dp))
            }
        }
    }
}

@Composable
private fun SummaryRow(label: String, value: String, textColor: Color = TextPrimary) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(label, fontSize = 13.sp, color = TextSecondary)
        Text(value, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = textColor)
    }
}
