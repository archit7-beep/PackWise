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
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.data.*
import com.packwise.app.ui.components.*
import com.packwise.app.ui.theme.*
import androidx.compose.ui.graphics.Color

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun InspectionsListScreen(
    onInspectionClick: (String) -> Unit = {},
    onNewInspection: () -> Unit = {},
) {
    val liveInspections by InspectionRepository.inspections.collectAsState()
    val isPreloading by InspectionRepository.isPreloading.collectAsState()
    
    LaunchedEffect(Unit) {
        if (liveInspections.isEmpty()) {
            InspectionRepository.fetchAllInspections()
        }
    }

    val inspections = liveInspections
    var searchQuery by remember { mutableStateOf("") }
    var selectedChip by remember { mutableStateOf("all") }

    val chips = listOf(
        "all" to "All",
        "needs_verification" to "Needs Verification",
        "non_compliant" to "Non-Compliant",
        "compliant" to "Compliant",
        "completed" to "Completed",
    )

    val filtered = inspections.filter { insp ->
        val matchesSearch = searchQuery.isBlank() ||
            insp.productName.contains(searchQuery, ignoreCase = true) ||
            insp.inspectionNumber.contains(searchQuery, ignoreCase = true)
        val matchesChip = when (selectedChip) {
            "needs_verification" -> insp.overallOutcome == ComplianceOutcome.NEEDS_MANUAL_VERIFICATION
            "non_compliant" -> insp.overallOutcome == ComplianceOutcome.POTENTIAL_NON_COMPLIANCE
            "compliant" -> insp.overallOutcome == ComplianceOutcome.NO_POTENTIAL_VIOLATIONS
            "completed" -> insp.status == InspectionStatus.COMPLETED || insp.status == InspectionStatus.FINALIZED
            else -> true
        }
        matchesSearch && matchesChip
    }

    NiyamakBackgroundLayout(topColor = com.packwise.app.ui.theme.NavyPrimary) {
        Column(modifier = Modifier.fillMaxSize()) {
        NiyamakAppHeader(title = "Inspections", showAvatar = true)

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Spacer(modifier = Modifier.height(8.dp))
            
            // Search bar (White Capsule)
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = { Text("Search inspections...", fontSize = 14.sp, color = TextTertiary) },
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

            // Filter chips
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.horizontalScroll(rememberScrollState()),
            ) {
                chips.forEach { (id, label) ->
                    val isSelected = selectedChip == id
                    
                    val (selBg, selText) = when (id) {
                        "needs_verification" -> Color(0xFFFDE68A) to Color(0xFF78350F) // Amber
                        "non_compliant" -> Color(0xFFFECACA) to Color(0xFF7F1D1D) // Rust
                        "compliant" -> Color(0xFFD1FAE5) to Color(0xFF064E3B) // Sage
                        else -> Color(0xFFFFF2DC) to Color(0xFF1E293B) // Default Cream / Charcoal
                    }

                    FilterChip(
                        selected = isSelected,
                        onClick = { selectedChip = id },
                        label = { Text(label, fontSize = 12.sp, fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium) },
                        shape = androidx.compose.foundation.shape.CircleShape,
                        colors = FilterChipDefaults.filterChipColors(
                            containerColor = Color.Transparent,
                            labelColor = Color(0xFFFFF2DC),
                            selectedContainerColor = selBg,
                            selectedLabelColor = selText,
                        ),
                        border = FilterChipDefaults.filterChipBorder(
                            borderColor = Color.Transparent,
                            enabled = true,
                            selected = isSelected,
                        ),
                    )
                }
            }

            Text("${filtered.size} inspections", fontSize = 12.sp, color = TextSecondary)

            // Inspections list
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                if (isPreloading && liveInspections.isEmpty()) {
                    com.packwise.app.ui.components.SyncingPill(
                        message = "Loading from Legal Metrology Portal...",
                        modifier = Modifier.align(Alignment.CenterHorizontally).padding(vertical = 4.dp)
                    )
                    repeat(6) {
                        com.packwise.app.ui.components.ShimmerInspectionItem()
                    }
                } else if (filtered.isEmpty()) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier.fillMaxWidth().padding(32.dp),
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Icon(Icons.Default.Inbox, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(28.dp))
                            Spacer(modifier = Modifier.height(6.dp))
                            Text("No inspections found", fontWeight = FontWeight.SemiBold, color = TextPrimary)
                            Text("Try adjusting your search or filter.", fontSize = 12.sp, color = TextSecondary)
                        }
                    }
                } else {
                    filtered.forEach { insp ->
                        com.packwise.app.ui.components.InspectionListItem(
                            item = insp,
                            onClick = { onInspectionClick(insp.id) }
                        )
                    }
                }
            }

        }
    }
}
}
