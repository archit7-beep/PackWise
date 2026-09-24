package com.packwise.app.ui.screens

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
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.data.MockData
import com.packwise.app.ui.components.NiyamakAppHeader
import com.packwise.app.ui.components.NiyamakBackgroundLayout
import com.packwise.app.ui.theme.*

@Composable
fun ReportsListScreen(
    onReportClick: (String) -> Unit = {},
) {
    val reports = MockData.sampleReports
    var searchQuery by remember { mutableStateOf("") }

    val filteredReports = if (searchQuery.isBlank()) reports else {
        reports.filter {
            it.productName.contains(searchQuery, ignoreCase = true) ||
                it.inspectionNumber.contains(searchQuery, ignoreCase = true)
        }
    }

    NiyamakBackgroundLayout(topColor = com.packwise.app.ui.theme.NavyPrimary) {
        Column(modifier = Modifier.fillMaxSize()) {
            NiyamakAppHeader(title = "", showAvatar = true)

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Spacer(modifier = Modifier.height(24.dp))
            
            // Search bar (White Capsule)
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = { Text("Search reports...", fontSize = 14.sp, color = TextTertiary) },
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

            Text("${filteredReports.size} reports generated", fontSize = 12.sp, color = TextSecondary)

            // Reports list
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                filteredReports.forEach { report ->
                    Card(
                        colors = CardDefaults.cardColors(containerColor = White),
                        shape = RoundedCornerShape(20.dp),
                        elevation = CardDefaults.cardElevation(0.dp),
                        modifier = Modifier.fillMaxWidth().clickable { onReportClick(report.inspectionId) }
                    ) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(report.inspectionNumber, fontSize = 12.5.sp, fontWeight = FontWeight.Bold, color = NavyPrimary, fontFamily = FontFamily.Monospace)
                                Text(report.generatedAt, fontSize = 11.sp, color = TextSecondary)
                            }
                            Text(report.productName, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(report.brandName, fontSize = 12.sp, color = TextSecondary)
                                val statusColor = if (report.overallStatus == "Compliant") IndiaGreen else StatusFail
                                Text(report.overallStatus, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = statusColor)
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 8.dp)) {
                                Button(
                                    onClick = { onReportClick(report.inspectionId) },
                                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                                    shape = RoundedCornerShape(50.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary, contentColor = Color(0xFFFFF2DC)),
                                    modifier = Modifier.height(32.dp)
                                ) {
                                    Icon(Icons.Default.PictureAsPdf, contentDescription = null, modifier = Modifier.size(14.dp))
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text("PDF", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                }
                                Button(
                                    onClick = { },
                                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                                    shape = RoundedCornerShape(50.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFFFF2DC), contentColor = NavyPrimary),
                                    modifier = Modifier.height(32.dp)
                                ) {
                                    Icon(Icons.Default.Article, contentDescription = null, modifier = Modifier.size(14.dp))
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text("DOCX", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))
        }
    }
  }
}
