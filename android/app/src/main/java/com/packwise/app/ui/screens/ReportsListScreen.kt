package com.packwise.app.ui.screens

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.data.InspectionRepository
import com.packwise.app.network.ApiClient
import com.packwise.app.ui.components.NiyamakAppHeader
import com.packwise.app.ui.components.NiyamakBackgroundLayout
import com.packwise.app.ui.components.ShimmerInspectionItem
import com.packwise.app.ui.components.SyncingPill
import com.packwise.app.ui.theme.*
import kotlinx.coroutines.launch

@Composable
fun ReportsListScreen(
    onReportClick: (String) -> Unit = {},
) {
    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()
    val rawInspections by InspectionRepository.inspections.collectAsState()
    val isPreloading by InspectionRepository.isPreloading.collectAsState()
    var searchQuery by remember { mutableStateOf("") }

    LaunchedEffect(Unit) {
        if (rawInspections.isEmpty()) {
            InspectionRepository.fetchAllInspections()
        }
    }

    val reports = remember(rawInspections) {
        InspectionRepository.getReports()
    }

    val filteredReports = remember(reports, searchQuery) {
        if (searchQuery.isBlank()) reports else {
            reports.filter {
                it.productName.contains(searchQuery, ignoreCase = true) ||
                it.brandName.contains(searchQuery, ignoreCase = true) ||
                it.inspectionNumber.contains(searchQuery, ignoreCase = true)
            }
        }
    }

    NiyamakBackgroundLayout(topColor = NavyPrimary) {
        Column(modifier = Modifier.fillMaxSize()) {
            NiyamakAppHeader(title = "", showAvatar = true)

            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Spacer(modifier = Modifier.height(16.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = "Inspection Reports",
                            fontSize = 20.sp,
                            fontWeight = FontWeight.Bold,
                            color = NavyPrimary
                        )
                        Text(
                            text = "Legal Metrology Act (Sec 37) Certifications",
                            fontSize = 12.sp,
                            color = TextSecondary
                        )
                    }

                    if (isPreloading) {
                        SyncingPill()
                    }
                }

                // Search bar (White Capsule)
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    placeholder = { Text("Search by brand, product or PW-ID...", fontSize = 14.sp, color = TextTertiary) },
                    leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null, tint = TextTertiary) },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(50.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        unfocusedContainerColor = Color.White,
                        focusedContainerColor = Color.White,
                        unfocusedBorderColor = Color.Transparent,
                        focusedBorderColor = Color.Transparent,
                    ),
                    singleLine = true,
                )

                Text(
                    "${filteredReports.size} official reports available",
                    fontSize = 12.sp,
                    color = TextSecondary,
                    fontWeight = FontWeight.Medium
                )

                // Reports list or Shimmer
                if (filteredReports.isEmpty() && isPreloading) {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        repeat(4) {
                            ShimmerInspectionItem()
                        }
                    }
                } else if (filteredReports.isEmpty()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 40.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                Icons.Default.Description,
                                contentDescription = null,
                                tint = TextTertiary,
                                modifier = Modifier.size(48.dp)
                            )
                            Text(
                                "No reports found matching '$searchQuery'",
                                fontSize = 14.sp,
                                color = TextSecondary,
                                fontWeight = FontWeight.Medium
                            )
                        }
                    }
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        filteredReports.forEach { report ->
                            Card(
                                colors = CardDefaults.cardColors(containerColor = White),
                                shape = RoundedCornerShape(20.dp),
                                elevation = CardDefaults.cardElevation(0.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { onReportClick(report.inspectionId) }
                            ) {
                                Column(
                                    modifier = Modifier.padding(16.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp),
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            report.inspectionNumber,
                                            fontSize = 12.5.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = NavyPrimary,
                                            fontFamily = FontFamily.Monospace
                                        )
                                        Text(
                                            report.generatedAt,
                                            fontSize = 11.sp,
                                            color = TextSecondary
                                        )
                                    }
                                    
                                    Text(
                                        report.productName,
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = TextPrimary
                                    )

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            report.brandName,
                                            fontSize = 13.sp,
                                            color = TextSecondary,
                                            fontWeight = FontWeight.Medium
                                        )
                                        val isCompliant = report.overallStatus.equals("Compliant", ignoreCase = true)
                                        val statusColor = if (isCompliant) IndiaGreen else StatusFail
                                        val statusBg = if (isCompliant) StatusPassBg else StatusFailBg
                                        
                                        Surface(
                                            color = statusBg,
                                            shape = RoundedCornerShape(8.dp)
                                        ) {
                                            Text(
                                                report.overallStatus,
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = statusColor,
                                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                            )
                                        }
                                    }

                                    Row(
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        modifier = Modifier.padding(top = 8.dp)
                                    ) {
                                        Button(
                                            onClick = { onReportClick(report.inspectionId) },
                                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                                            shape = RoundedCornerShape(50.dp),
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = NavyPrimary,
                                                contentColor = Color(0xFFFFF2DC)
                                            ),
                                            modifier = Modifier.height(32.dp)
                                        ) {
                                            Icon(
                                                Icons.Default.Visibility,
                                                contentDescription = null,
                                                modifier = Modifier.size(14.dp)
                                            )
                                            Spacer(modifier = Modifier.width(6.dp))
                                            Text("VIEW FINDINGS", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                        }

                                        Button(
                                            onClick = {
                                                val pdfUrl = "${ApiClient.DEFAULT_BASE_URL}api/v1/inspections/${report.inspectionId}/report"
                                                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(pdfUrl))
                                                try {
                                                    context.startActivity(intent)
                                                } catch (e: Exception) {
                                                    Toast.makeText(context, "Opening PDF report...", Toast.LENGTH_SHORT).show()
                                                }
                                            },
                                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                                            shape = RoundedCornerShape(50.dp),
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = Color(0xFFFFF2DC),
                                                contentColor = NavyPrimary
                                            ),
                                            modifier = Modifier.height(32.dp)
                                        ) {
                                            Icon(
                                                Icons.Default.PictureAsPdf,
                                                contentDescription = null,
                                                modifier = Modifier.size(14.dp)
                                            )
                                            Spacer(modifier = Modifier.width(6.dp))
                                            Text("DOWNLOAD PDF", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(24.dp))
            }
        }
    }
}

