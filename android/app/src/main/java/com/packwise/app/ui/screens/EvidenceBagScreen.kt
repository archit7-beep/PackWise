package com.packwise.app.ui.screens

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Image
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.data.AdjudicationAction
import com.packwise.app.ui.components.NiyamakAppHeader
import com.packwise.app.ui.theme.*

@Composable
fun EvidenceReviewScreen(
    inspectionId: String = "",
    findingId: String = "",
    onBack: () -> Unit = {},
) {
    var remarks by remember { mutableStateOf("") }
    var saving by remember { mutableStateOf(false) }

    Column(modifier = Modifier.fillMaxSize().background(Background)) {
        NiyamakAppHeader(title = "Evidence Review", onBack = onBack)

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            // Package images
            Text("PACKAGE EVIDENCE IMAGES", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = TextSecondary, letterSpacing = 0.5.sp)
            listOf("Front Panel", "Back Panel", "Side Panel").forEach { panel ->
                Card(
                    colors = CardDefaults.cardColors(containerColor = White),
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.border(1.dp, BorderSubtle, RoundedCornerShape(8.dp)),
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text(panel, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, color = NavyPrimary)
                        Spacer(modifier = Modifier.height(8.dp))
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(160.dp)
                                .background(SurfaceVariant, RoundedCornerShape(8.dp)),
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Icon(Icons.Default.Image, contentDescription = null, tint = NavyPrimary.copy(alpha = 0.4f), modifier = Modifier.size(40.dp))
                                Spacer(modifier = Modifier.height(4.dp))
                                Text("$panel image", fontSize = 12.sp, color = TextTertiary)
                            }
                        }
                    }
                }
            }

            // Finding detail (if findingId provided)
            if (findingId.isNotBlank()) {
                Card(
                    colors = CardDefaults.cardColors(containerColor = White),
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.border(1.dp, BorderSubtle, RoundedCornerShape(8.dp)),
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text("Related Finding", fontWeight = FontWeight.Bold, fontSize = 13.sp, color = NavyPrimary)
                        HorizontalDivider(color = BorderSubtle, modifier = Modifier.padding(vertical = 6.dp))
                        Text("Review the evidence images above to determine the accuracy of this finding.", fontSize = 13.sp, color = TextSecondary)
                    }
                }
            }

            // Officer remarks
            Text("OFFICER REMARKS", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = TextSecondary, letterSpacing = 0.5.sp)
            OutlinedTextField(
                value = remarks,
                onValueChange = { remarks = it },
                placeholder = { Text("Add your observations...", color = TextTertiary) },
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedContainerColor = White,
                    focusedContainerColor = White,
                    unfocusedBorderColor = BorderSubtle,
                    focusedBorderColor = NavyPrimary,
                ),
                minLines = 3,
            )

            // Decision buttons
            Text("DECISION", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = TextSecondary, letterSpacing = 0.5.sp)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                Button(
                    onClick = { onBack() },
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = IndiaGreen),
                    modifier = Modifier.weight(1f),
                ) {
                    Text("Confirm", fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                }
                OutlinedButton(
                    onClick = { onBack() },
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, StatusFail),
                    modifier = Modifier.weight(1f),
                ) {
                    Text("Dismiss", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = StatusFail)
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                OutlinedButton(
                    onClick = { onBack() },
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, NavyPrimary),
                    modifier = Modifier.weight(1f),
                ) {
                    Text("Not Applicable", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = NavyPrimary)
                }
                OutlinedButton(
                    onClick = { onBack() },
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, Saffron),
                    modifier = Modifier.weight(1f),
                ) {
                    Text("Correct", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = SaffronDark)
                }
            }

            Spacer(modifier = Modifier.height(16.dp))
        }
    }
}
