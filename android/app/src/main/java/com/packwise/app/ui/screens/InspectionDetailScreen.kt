package com.packwise.app.ui.screens

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.data.ComplianceOutcome
import com.packwise.app.data.MockData
import com.packwise.app.ui.components.*
import com.packwise.app.ui.theme.*

@Composable
fun InspectionDetailScreen(
    inspectionId: String = "",
    onBack: () -> Unit = {},
) {
    val insp = MockData.recentInspections.find { it.id == inspectionId } ?: MockData.recentInspections.first()
    var findingsExpanded by remember { mutableStateOf(false) }

    com.packwise.app.ui.components.NiyamakBackgroundLayout(topColor = NavyPrimary) {
        Column(modifier = Modifier.fillMaxSize()) {
            NiyamakAppHeader(title = "", onBack = onBack, showAvatar = true)

            Box(modifier = Modifier.fillMaxSize().weight(1f)) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .verticalScroll(rememberScrollState())
                        .padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    // Floating Identity Block
                    Card(
                        colors = CardDefaults.cardColors(containerColor = White),
                        shape = RoundedCornerShape(16.dp),
                        elevation = CardDefaults.cardElevation(8.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(16.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = insp.inspectionNumber,
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 18.sp,
                                color = NavyPrimary,
                                fontFamily = InterFontFamily,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            if (insp.overallOutcome == ComplianceOutcome.POTENTIAL_NON_COMPLIANCE) {
                                Box(
                                    modifier = Modifier
                                        .background(Color(0xFFFEE2E2), RoundedCornerShape(12.dp))
                                        .padding(horizontal = 12.dp, vertical = 6.dp)
                                ) {
                                    Text(
                                        "Non-Compliant",
                                        color = Color(0xFFDC2626),
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.sp
                                    )
                                }
                            } else {
                                StatusBadge(outcome = insp.overallOutcome)
                            }
                        }
                    }
                    
                    // Card A (Product Data)
                    Card(
                        colors = CardDefaults.cardColors(containerColor = White),
                        shape = RoundedCornerShape(12.dp),
                        elevation = CardDefaults.cardElevation(2.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            DetailRow("Product", insp.productName)
                            DetailRow("Brand", insp.brandName)
                            DetailRow("Category", insp.category.label)
                        }
                    }

                    // Card B (Logistics Data)
                    Card(
                        colors = CardDefaults.cardColors(containerColor = White),
                        shape = RoundedCornerShape(12.dp),
                        elevation = CardDefaults.cardElevation(2.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            DetailRow("Location", insp.location)
                            DetailRow("Date", insp.date)
                            DetailRow("Inspector", insp.officerName ?: "—")
                        }
                    }

                    // Visual Evidence Strip
                    Text("Visual Evidence", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = NavyPrimary, modifier = Modifier.padding(top = 8.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        repeat(3) {
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .aspectRatio(1f)
                                    .background(Color(0xFFE2E8F0), RoundedCornerShape(12.dp)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(androidx.compose.material.icons.Icons.Default.Search, contentDescription = null, tint = Color(0xFF94A3B8), modifier = Modifier.size(24.dp))
                            }
                        }
                    }

                    // Expandable Findings Summary
                    Card(
                        colors = CardDefaults.cardColors(containerColor = White),
                        shape = RoundedCornerShape(12.dp),
                        elevation = CardDefaults.cardElevation(2.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.fillMaxWidth()) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { findingsExpanded = !findingsExpanded }
                                    .padding(16.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("Detected Rule Status (${insp.findingsCount} Checks)", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = NavyPrimary)
                                Text(if (findingsExpanded) "▼" else "▶", color = NavyPrimary, fontSize = 12.sp)
                            }
                            androidx.compose.animation.AnimatedVisibility(visible = findingsExpanded) {
                                Column(modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp)) {
                                    Text("• MRP Declaration - Pass", fontSize = 13.sp, color = TextSecondary, modifier = Modifier.padding(vertical = 4.dp))
                                    Text("• Net Quantity - Fail (Missing)", fontSize = 13.sp, color = Color(0xFFDC2626), modifier = Modifier.padding(vertical = 4.dp))
                                    Text("• Veg/Non-Veg Logo - Pass", fontSize = 13.sp, color = TextSecondary, modifier = Modifier.padding(vertical = 4.dp))
                                    Spacer(modifier = Modifier.height(8.dp))
                                }
                            }
                        }
                    }
                    
                    Spacer(modifier = Modifier.height(80.dp)) // padding for fixed bottom bar
                }
                
                // Anchored Action Bar
                Surface(
                    modifier = Modifier.align(Alignment.BottomCenter).fillMaxWidth(),
                    color = White,
                    shadowElevation = 16.dp
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(16.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedButton(
                            onClick = { /* share */ },
                            modifier = Modifier.size(56.dp),
                            shape = RoundedCornerShape(12.dp),
                            contentPadding = PaddingValues(0.dp)
                        ) {
                            Text("Share", color = NavyPrimary, fontSize = 12.sp)
                        }
                        Button(
                            onClick = { /* Generate Report */ },
                            modifier = Modifier.weight(1f).height(56.dp),
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary)
                        ) {
                            Text("Generate Detailed Report", color = White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DetailRow(label: String, value: String) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(
            text = label, 
            fontSize = 13.sp, 
            color = TextSecondary,
            fontFamily = InterFontFamily,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f).padding(end = 8.dp)
        )
        Text(
            text = value, 
            fontSize = 13.sp, 
            fontWeight = FontWeight.Normal, 
            color = TextPrimary,
            fontFamily = InterFontFamily,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1.5f),
            textAlign = TextAlign.End
        )
    }
}
