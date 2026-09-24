package com.packwise.app.ui.screens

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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.data.MockData
import com.packwise.app.ui.components.NiyamakAppHeader
import com.packwise.app.ui.theme.*

@Composable
fun ListingComparisonScreen(
    inspectionId: String = "",
    onBack: () -> Unit = {},
) {
    val comparisons = MockData.sampleListingComparisons

    com.packwise.app.ui.components.NiyamakBackgroundLayout(topColor = com.packwise.app.ui.theme.NavyPrimary) {
        Column(modifier = Modifier.fillMaxSize()) {
        NiyamakAppHeader(title = "Listing Comparison", onBack = onBack)

        Column(
            modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Card(colors = CardDefaults.cardColors(containerColor = NavyContainer), shape = RoundedCornerShape(24.dp), elevation = CardDefaults.cardElevation(0.dp)) {
                Row(modifier = Modifier.padding(14.dp), verticalAlignment = Alignment.Top) {
                    Icon(Icons.Default.Search, contentDescription = null, tint = NavyPrimary, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(10.dp))
                    Column {
                        Text("Physical vs Online Listing", fontWeight = FontWeight.SemiBold, fontSize = 14.sp, color = NavyPrimary)
                        Text("Compare statutory declarations on the physical package against the e-commerce listing.", fontSize = 12.sp, color = NavyDark)
                    }
                }
            }

            comparisons.forEach { comp ->
                Card(
                    colors = CardDefaults.cardColors(containerColor = White),
                    shape = RoundedCornerShape(24.dp),
                    elevation = CardDefaults.cardElevation(0.dp),
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text(comp.fieldName, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, color = NavyPrimary)
                            Icon(
                                if (comp.isMatch) Icons.Default.CheckCircle else Icons.Default.Warning,
                                contentDescription = null,
                                tint = if (comp.isMatch) IndiaGreen else StatusFail,
                                modifier = Modifier.size(20.dp),
                            )
                        }
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Column(modifier = Modifier.weight(1f).background(SurfaceBright, RoundedCornerShape(12.dp)).padding(10.dp)) {
                                Text("PHYSICAL", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextTertiary, letterSpacing = 0.5.sp)
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(comp.physicalValue ?: "—", fontSize = 13.sp, color = TextPrimary)
                            }
                            Column(modifier = Modifier.weight(1f).background(SurfaceBright, RoundedCornerShape(12.dp)).padding(10.dp)) {
                                Text("ONLINE", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextTertiary, letterSpacing = 0.5.sp)
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(comp.onlineValue ?: "—", fontSize = 13.sp, color = TextPrimary)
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

@Composable
fun DraftOfflineScreen(
    onBack: () -> Unit = {},
    onRetry: () -> Unit = {},
) {
    com.packwise.app.ui.components.NiyamakBackgroundLayout(topColor = com.packwise.app.ui.theme.NavyPrimary) {
        Column(modifier = Modifier.fillMaxSize()) {
        NiyamakAppHeader(title = "Offline Draft", onBack = onBack)

        Column(
            modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Spacer(modifier = Modifier.height(40.dp))

            Icon(Icons.Default.CloudOff, contentDescription = null, tint = Saffron, modifier = Modifier.size(64.dp))

            Text("Inspection Saved Locally", fontSize = 20.sp, fontWeight = FontWeight.Bold, color = NavyPrimary)
            Text("Waiting for connection to sync with server.", fontSize = 14.sp, color = TextSecondary)

            Card(
                colors = CardDefaults.cardColors(containerColor = White),
                shape = RoundedCornerShape(24.dp),
                elevation = CardDefaults.cardElevation(0.dp),
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    SyncPhaseRow("Connecting to server", false, false)
                    SyncPhaseRow("Creating inspection", false, false)
                    SyncPhaseRow("Uploading images", false, false)
                    SyncPhaseRow("Starting AI analysis", false, false)
                }
            }

            Card(
                colors = CardDefaults.cardColors(containerColor = StatusWarningBg),
                shape = RoundedCornerShape(24.dp),
                elevation = CardDefaults.cardElevation(0.dp),
            ) {
                Row(modifier = Modifier.padding(14.dp)) {
                    Icon(Icons.Default.WifiOff, contentDescription = null, tint = StatusWarningText, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(10.dp))
                    Text("Your draft is safely stored on this device. It will automatically sync when the connection is restored.", fontSize = 13.sp, color = StatusWarningText)
                }
            }

            Button(
                onClick = onRetry,
                shape = RoundedCornerShape(50.dp),
                colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary, contentColor = Color(0xFFFFF2DC)),
                modifier = Modifier.fillMaxWidth().height(48.dp),
            ) {
                Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(20.dp))
                Spacer(modifier = Modifier.width(8.dp))
                Text("Retry Connection", fontWeight = FontWeight.SemiBold)
            }

        Spacer(modifier = Modifier.height(16.dp))
        }
    }
}
}

@Composable
private fun SyncPhaseRow(label: String, isDone: Boolean, isActive: Boolean) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .size(22.dp)
                .background(
                    when {
                        isDone -> IndiaGreen
                        isActive -> NavyPrimary
                        else -> SurfaceVariant
                    },
                    shape = androidx.compose.foundation.shape.CircleShape,
                ),
        ) {
            if (isDone) Text("✓", fontSize = 11.sp, color = White, fontWeight = FontWeight.Bold)
        }
        Spacer(modifier = Modifier.width(10.dp))
        Text(label, fontSize = 13.sp, color = if (isDone) IndiaGreen else if (isActive) NavyPrimary else TextTertiary)
    }
}
