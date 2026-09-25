package com.packwise.app.ui.screens

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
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
) {
    val allFindings = MockData.sampleFindings.filter { it.inspectionId == inspectionId.ifBlank { "insp-001" } }
    val pendingFindings = allFindings.filter { it.adjudicationStatus == AdjudicationAction.PENDING }

    var activeFilter by remember { mutableStateOf("all") }
    val displayFindings = if (activeFilter == "pending") pendingFindings else allFindings

    // Adjudication modal state
    var adjudicatingFinding by remember { mutableStateOf<ComplianceFinding?>(null) }
    var selectedAction by remember { mutableStateOf(AdjudicationAction.CONFIRMED) }
    var adjNotes by remember { mutableStateOf("") }

    Column(modifier = Modifier.fillMaxSize().background(Background)) {
        NiyamakAppHeader(title = "Compliance Findings", onBack = onBack)

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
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

            // Summary card
            Card(
                colors = CardDefaults.cardColors(containerColor = White),
                shape = RoundedCornerShape(8.dp),
                modifier = Modifier.border(1.dp, BorderSubtle, RoundedCornerShape(8.dp)),
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Text("Compliance Summary", fontWeight = FontWeight.Bold, fontSize = 13.sp, color = NavyPrimary)
                    HorizontalDivider(color = BorderSubtle, modifier = Modifier.padding(vertical = 6.dp))
                    Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                        Text("Pass", fontSize = 12.sp, color = TextSecondary)
                        Text("${allFindings.count { it.resultState == FindingResult.PASS }}", fontWeight = FontWeight.Bold, color = IndiaGreen)
                    }
                    Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                        Text("Non-Compliance", fontSize = 12.sp, color = TextSecondary)
                        Text("${allFindings.count { it.resultState == FindingResult.POTENTIAL_NON_COMPLIANCE }}", fontWeight = FontWeight.Bold, color = StatusFailText)
                    }
                    Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                        Text("Pending Adjudication", fontSize = 12.sp, color = TextSecondary)
                        Text("${pendingFindings.size}", fontWeight = FontWeight.Bold, color = StatusWarningText)
                    }
                }
            }

            // Findings list
            displayFindings.forEach { finding ->
                Card(
                    colors = CardDefaults.cardColors(containerColor = White),
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, BorderSubtle, RoundedCornerShape(8.dp)),
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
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

                        Text(finding.ruleDescription, fontSize = 13.sp, color = TextPrimary)

                        // Adjudication status
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(
                                text = "Adjudication: ${finding.adjudicationStatus.label}",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (finding.adjudicationStatus == AdjudicationAction.PENDING) StatusWarningText else IndiaGreen,
                            )

                            if (finding.adjudicationStatus == AdjudicationAction.PENDING) {
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    OutlinedButton(
                                        onClick = { onEvidenceReview(inspectionId, finding.id) },
                                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                        shape = RoundedCornerShape(6.dp),
                                        border = BorderStroke(1.dp, BorderSubtle),
                                    ) {
                                        Text("Evidence", fontSize = 11.sp, color = NavyPrimary, fontWeight = FontWeight.Bold)
                                    }
                                    Button(
                                        onClick = {
                                            adjudicatingFinding = finding
                                            selectedAction = AdjudicationAction.CONFIRMED
                                            adjNotes = ""
                                        },
                                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                        shape = RoundedCornerShape(6.dp),
                                        colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
                                    ) {
                                        Icon(Icons.Default.Gavel, contentDescription = null, modifier = Modifier.size(14.dp))
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text("Adjudicate", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Proceed button
            if (pendingFindings.isEmpty()) {
                Button(
                    onClick = { onProceedToReview(inspectionId) },
                    shape = RoundedCornerShape(8.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
                    modifier = Modifier.fillMaxWidth().height(52.dp),
                ) {
                    Text("Proceed to Review & Submit →", fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                }
            } else {
                Card(
                    colors = CardDefaults.cardColors(containerColor = StatusWarningBg),
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.border(1.dp, StatusWarning.copy(alpha = 0.25f), RoundedCornerShape(8.dp)),
                ) {
                    Row(modifier = Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text("⚠", fontSize = 18.sp)
                        Spacer(modifier = Modifier.width(10.dp))
                        Text("${pendingFindings.size} finding(s) require adjudication before finalization.", fontSize = 13.sp, color = StatusWarningText, fontWeight = FontWeight.SemiBold)
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))
        }
    }

    // Adjudication dialog
    if (adjudicatingFinding != null) {
        AlertDialog(
            onDismissRequest = { adjudicatingFinding = null },
            title = { Text("Adjudicate Finding", fontWeight = FontWeight.Bold, color = NavyPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(adjudicatingFinding!!.ruleDescription, fontSize = 13.sp, color = TextPrimary)
                    Text("ACTION", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = TextSecondary, letterSpacing = 0.5.sp)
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
                    onClick = { adjudicatingFinding = null },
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
