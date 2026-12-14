package com.packwise.app.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.data.MockData
import com.packwise.app.data.DeclarationField
import com.packwise.app.data.InspectionRepository
import com.packwise.app.ui.components.NiyamakAppHeader
import com.packwise.app.ui.theme.*

@Composable
fun ExtractedDeclarationsScreen(
    inspectionId: String = "",
    onBack: () -> Unit = {},
    onProceedToFindings: (String) -> Unit = {},
) {
    val cachedDto = remember(inspectionId) { InspectionRepository.getCachedInspection(inspectionId) }
    val initialList = remember(cachedDto) {
        if (cachedDto != null) InspectionRepository.mapDtoToDeclarations(cachedDto)
        else emptyList()
    }
    val declarations = remember { mutableStateListOf<DeclarationField>().apply { addAll(initialList) } }

    LaunchedEffect(inspectionId) {
        if (cachedDto == null && inspectionId.isNotBlank() && !inspectionId.startsWith("insp-")) {
            val res = InspectionRepository.fetchInspectionById(inspectionId)
            if (res.isSuccess) {
                declarations.clear()
                declarations.addAll(InspectionRepository.mapDtoToDeclarations(res.getOrNull()!!))
            }
        }
    }

    var activeFilter by remember { mutableStateOf("ALL") }

    val filteredDeclarations = when (activeFilter) {
        "HIGH" -> declarations.filter { it.confidence > 0.9f }
        "REVIEW" -> declarations.filter { it.confidence <= 0.9f }
        else -> declarations
    }

    com.packwise.app.ui.components.NiyamakBackgroundLayout(topColor = NavyPrimary) {
        Column(modifier = Modifier.fillMaxSize()) {
            NiyamakAppHeader(title = "Extracted Declarations", onBack = onBack)

            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                // Info card
                Card(
                    colors = CardDefaults.cardColors(containerColor = NavyContainer),
                    shape = RoundedCornerShape(8.dp),
                ) {
                    Row(modifier = Modifier.padding(14.dp), verticalAlignment = Alignment.Top) {
                        Icon(Icons.Default.Description, contentDescription = null, tint = NavyPrimary, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(10.dp))
                        Column {
                            Text("OCR-Extracted Statutory Declarations", fontWeight = FontWeight.SemiBold, fontSize = 14.sp, color = NavyPrimary)
                            Spacer(modifier = Modifier.height(2.dp))
                            Text("Review and correct any misread values before proceeding to compliance evaluation.", fontSize = 12.sp, color = NavyDark)
                        }
                    }
                }

                // Validation Matrix (Actionable Filters)
                Card(
                    colors = CardDefaults.cardColors(containerColor = White),
                    shape = RoundedCornerShape(12.dp),
                    elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text("Validation Matrix Filters", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = NavyPrimary)
                        Spacer(modifier = Modifier.height(12.dp))
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState())
                        ) {
                            FilterChip(
                                selected = activeFilter == "ALL",
                                onClick = { activeFilter = "ALL" },
                                label = { Text("All (${declarations.size})") }
                            )
                            FilterChip(
                                selected = activeFilter == "HIGH",
                                onClick = { activeFilter = "HIGH" },
                                label = { Text("High Conf. (${declarations.count { it.confidence > 0.9f }})") },
                                colors = FilterChipDefaults.filterChipColors(selectedContainerColor = StatusPassBg)
                            )
                            FilterChip(
                                selected = activeFilter == "REVIEW",
                                onClick = { activeFilter = "REVIEW" },
                                label = { Text("Needs Review (${declarations.count { it.confidence <= 0.9f }})") },
                                colors = FilterChipDefaults.filterChipColors(selectedContainerColor = StatusWarningBg)
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(8.dp))

                // Rule Cards
                filteredDeclarations.forEach { decl ->
                    var isExpanded by remember { mutableStateOf(false) }
                    var editValue by remember { mutableStateOf(decl.extractedValue ?: "") }

                    Card(
                        colors = CardDefaults.cardColors(containerColor = White),
                        shape = RoundedCornerShape(12.dp),
                        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
                        modifier = Modifier.fillMaxWidth().animateContentSize(),
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            // Header Row
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("Rule: ${decl.displayLabel}", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = NavyPrimary)
                                
                                // Status Badge
                                val badgeColor = if (decl.confidence > 0.9f) IndiaGreen else Color(0xFFD97706)
                                val badgeBg = if (decl.confidence > 0.9f) StatusPassBg else StatusWarningBg
                                val badgeText = if (decl.confidence > 0.9f) "Rule Passed" else "Review Needed"
                                
                                Surface(
                                    color = badgeBg,
                                    shape = RoundedCornerShape(8.dp)
                                ) {
                                    Text(
                                        text = badgeText,
                                        color = badgeColor,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                    )
                                }
                            }
                            
                            Spacer(modifier = Modifier.height(12.dp))

                            // Editable OCR Workspace
                            if (!isExpanded) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .background(Color(0xFFF1F5F9), RoundedCornerShape(8.dp))
                                        .clickable { isExpanded = true }
                                        .padding(12.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = decl.extractedValue ?: "Not detected",
                                        fontSize = 15.sp,
                                        color = TextPrimary,
                                        fontFamily = InterFontFamily,
                                        fontWeight = FontWeight.Normal,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f).padding(end = 8.dp)
                                    )
                                    Icon(Icons.Default.Edit, contentDescription = "Edit", tint = NavyPrimary, modifier = Modifier.size(18.dp))
                                }
                            } else {
                                // Expanded Dynamic Field Overlay
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .background(Color(0xFFF8FAFC), RoundedCornerShape(8.dp))
                                        .border(1.dp, NavyPrimary.copy(alpha = 0.3f), RoundedCornerShape(8.dp))
                                        .padding(12.dp)
                                ) {
                                    Text("Edit Extracted Value", fontSize = 12.sp, color = TextSecondary, fontWeight = FontWeight.Medium)
                                    Spacer(modifier = Modifier.height(8.dp))
                                    OutlinedTextField(
                                        value = editValue,
                                        onValueChange = { editValue = it },
                                        modifier = Modifier.fillMaxWidth(),
                                        shape = RoundedCornerShape(8.dp),
                                        colors = OutlinedTextFieldDefaults.colors(
                                            focusedBorderColor = NavyPrimary,
                                            unfocusedBorderColor = BorderSubtle
                                        )
                                    )
                                    Spacer(modifier = Modifier.height(12.dp))
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.End
                                    ) {
                                        TextButton(onClick = { 
                                            isExpanded = false
                                            editValue = decl.extractedValue ?: ""
                                        }) {
                                            Text("Cancel", color = TextSecondary)
                                        }
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Button(
                                            onClick = { 
                                                // Update local list for demo
                                                val index = declarations.indexOfFirst { it.id == decl.id }
                                                if (index != -1) {
                                                    declarations[index] = decl.copy(extractedValue = editValue, confidence = 0.95f)
                                                }
                                                InspectionRepository.updateDeclarationField(inspectionId, decl.id, editValue)
                                                isExpanded = false
                                            },
                                            shape = RoundedCornerShape(8.dp),
                                            colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary)
                                        ) {
                                            Text("Save Corrected Value")
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                // Evaluate Compliance button
                Button(
                    onClick = { onProceedToFindings(inspectionId) },
                    shape = RoundedCornerShape(50.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary, contentColor = Color(0xFFFFF2DC)),
                    modifier = Modifier.fillMaxWidth().height(52.dp),
                ) {
                    Icon(Icons.Outlined.CheckCircle, contentDescription = null, modifier = Modifier.size(20.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Evaluate Compliance →", fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                }

                Spacer(modifier = Modifier.height(24.dp))
            }
        }
    }
}
