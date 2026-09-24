package com.packwise.app.ui.screens

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.ui.components.NiyamakAppHeader
import com.packwise.app.ui.theme.*

@Composable
fun ReportPreviewScreen(
    inspectionId: String = "",
    onBack: () -> Unit = {},
) {
    val warmCream = Color(0xFFFEF3C7)
    
    com.packwise.app.ui.components.NiyamakBackgroundLayout(topColor = NavyPrimary) {
        Column(modifier = Modifier.fillMaxSize()) {
            NiyamakAppHeader(title = "Inspection Report", onBack = onBack, showAvatar = true)

            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                // Floating Metadata Card
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    shape = RoundedCornerShape(16.dp),
                    elevation = CardDefaults.cardElevation(defaultElevation = 6.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(20.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Description, contentDescription = null, tint = NavyPrimary, modifier = Modifier.size(24.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Report Generated", fontWeight = FontWeight.Bold, fontSize = 18.sp, color = NavyPrimary)
                        }
                        
                        Spacer(modifier = Modifier.height(16.dp))
                        
                        // Text Grid
                        EnhancedMetaRow("Inspection Number", "NYMK-2026-0001")
                        HorizontalDivider(color = Color(0xFFF1F5F9), thickness = 1.dp, modifier = Modifier.padding(vertical = 8.dp))
                        
                        EnhancedMetaRow("Product", "Maggi Masala Noodles")
                        HorizontalDivider(color = Color(0xFFF1F5F9), thickness = 1.dp, modifier = Modifier.padding(vertical = 8.dp))
                        
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text("Overall Status", fontSize = 13.sp, color = SlateGrey)
                            // High-contrast status capsule
                            Surface(
                                color = StatusPassBg,
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Text(
                                    text = "Compliant",
                                    color = IndiaGreen,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                )
                            }
                        }
                        HorizontalDivider(color = Color(0xFFF1F5F9), thickness = 1.dp, modifier = Modifier.padding(vertical = 8.dp))
                        
                        EnhancedMetaRow("Report Version", "v1")
                        HorizontalDivider(color = Color(0xFFF1F5F9), thickness = 1.dp, modifier = Modifier.padding(vertical = 8.dp))
                        
                        EnhancedMetaRow("Generated At", "20 Sep 2026, 11:00 AM")
                        
                        Spacer(modifier = Modifier.height(20.dp))
                        
                        // Compliance Metrics Matrix
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            MetricCounter(
                                modifier = Modifier.weight(1f),
                                label = "Rules Checked",
                                value = "16",
                                color = NavyPrimary
                            )
                            MetricCounter(
                                modifier = Modifier.weight(1f),
                                label = "Violations",
                                value = "0",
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
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        // PDF Icon
                        Box(
                            modifier = Modifier
                                .size(48.dp)
                                .background(Color(0xFFEFF6FF), RoundedCornerShape(12.dp)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Default.PictureAsPdf, contentDescription = "PDF", tint = Color(0xFF3B82F6), modifier = Modifier.size(28.dp))
                        }
                        
                        Spacer(modifier = Modifier.width(16.dp))
                        
                        // File Details
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Inspection Certificate", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = NavyPrimary)
                            Spacer(modifier = Modifier.height(2.dp))
                            Text("PDF • 2.4 MB • Version 1", fontSize = 12.sp, color = SlateGrey)
                        }
                        
                        // Action Row
                        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .background(Color(0xFFF1F5F9), CircleShape)
                                    .clickable { /* Download */ },
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Default.Download, contentDescription = "Download", tint = NavyPrimary, modifier = Modifier.size(20.dp))
                            }
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .background(Color(0xFFF1F5F9), CircleShape)
                                    .clickable { /* Share */ },
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Default.Share, contentDescription = "Share", tint = NavyPrimary, modifier = Modifier.size(20.dp))
                            }
                        }
                    }
                }
                
                Spacer(modifier = Modifier.height(12.dp))

                // Isolated Legal Footnote
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color(0xFFF8FAFC).copy(alpha = 0.6f))
                        .border(1.dp, Color(0xFFE2E8F0), RoundedCornerShape(12.dp))
                        .padding(16.dp)
                ) {
                    Text(
                        text = "LEGAL SAFETY STATEMENT: This inspection report is system-generated based on on-device OCR analysis and deterministic compliance rules. It requires an authorized officer's cryptographic signature for final legal validity.",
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

@Composable
private fun EnhancedMetaRow(label: String, value: String) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
        Text(label, fontSize = 13.sp, color = SlateGrey)
        Text(value, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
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
            Text(label, fontSize = 11.sp, fontWeight = FontWeight.Medium, color = SlateGrey)
        }
    }
}
