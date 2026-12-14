package com.packwise.app.ui.screens

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.data.*
import com.packwise.app.ui.components.ProfileAvatar
import com.packwise.app.ui.components.NiyamakBackgroundLayout
import java.util.Calendar
import androidx.compose.ui.tooling.preview.Preview

// New Premium Colors mapped to Niyamak Dashboard Theme
private val BgLight = Color(0xFFF7F8FC)
private val TextDark = Color(0xFF1E1E2D)
private val TextGray = Color(0xFF8A8A9E)

private val PurplePrimary = Color(0xFF7A5AF8)
private val PurpleLight = Color(0xFFF3F0FF)

private val OrangeIcon = Color(0xFFF09A59)
private val OrangeIconBg = Color(0xFFFFF2E8)
private val OrangeLight = Color(0xFFFFF7F0)

private val GreenPrimary = Color(0xFF6BCE8D)
private val GreenLight = Color(0xFFEEFAEE)

private val BluePrimary = Color(0xFF5E8BFF)
private val BlueLight = Color(0xFFEEF3FF)

@Composable
fun DashboardScreen(
    viewModel: HomeViewModel = androidx.lifecycle.viewmodel.compose.viewModel(),
    onNewInspection: () -> Unit = {},
    onInspectionClick: (String) -> Unit = {},
    onViewAllInspections: () -> Unit = {},
) {
    val profile = MockData.currentOfficer
    val recentInspections by viewModel.recentInspections.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()

    val totalScans = recentInspections.size
    val flaggedCount = recentInspections.count { 
        it.overallOutcome == ComplianceOutcome.POTENTIAL_NON_COMPLIANCE || it.findingsCount > 0 
    }
    val compliantCount = recentInspections.count { 
        it.overallOutcome == ComplianceOutcome.NO_POTENTIAL_VIOLATIONS || (it.overallOutcome != ComplianceOutcome.POTENTIAL_NON_COMPLIANCE && it.findingsCount == 0)
    }
    val complianceRate = if (totalScans > 0) {
        Math.round((compliantCount.toFloat() / totalScans) * 100)
    } else {
        100
    }

    val isInitialLoading = isLoading && recentInspections.isEmpty()

    val greeting = remember {
        when (Calendar.getInstance().get(Calendar.HOUR_OF_DAY)) {
            in 5..11 -> "Good Morning,"
            in 12..16 -> "Good Afternoon,"
            else -> "Good Evening,"
        }
    }

    LaunchedEffect(Unit) {
        viewModel.refresh()
    }

    val topColor = com.packwise.app.ui.theme.NavyPrimary
    val bottomColor = Color(0xFFFFF2DC)

    com.packwise.app.ui.components.NiyamakBackgroundLayout(topColor = topColor, bottomColor = bottomColor) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
        ) {
            Box(modifier = Modifier.fillMaxWidth()) {
                // The Content that sits over the scrolling wave
                Column(
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Spacer(modifier = Modifier.height(24.dp))
                    
                    // White floating pill Nav Bar
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 24.dp),
                        shape = RoundedCornerShape(24.dp),
                        colors = CardDefaults.cardColors(containerColor = Color.White),
                        elevation = CardDefaults.cardElevation(defaultElevation = 8.dp)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(64.dp)
                                .padding(horizontal = 16.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            // App Icon on Top Left
                            androidx.compose.foundation.Image(
                                painter = androidx.compose.ui.res.painterResource(id = com.packwise.app.R.drawable.new_app_icon),
                                contentDescription = "Niyamak Logo",
                                modifier = Modifier
                                    .height(48.dp)
                                    .padding(start = 4.dp, end = 16.dp),
                                contentScale = androidx.compose.ui.layout.ContentScale.Fit
                            )

                            // Profile Picture on Top Right
                            ProfileAvatar(
                                name = profile.fullName,
                                role = profile.role,
                                size = 44.dp,
                                backgroundColor = topColor,
                                textColor = Color.White
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(24.dp))

                    Column(modifier = Modifier.padding(horizontal = 24.dp)) {
                        // Greeting
                        Text(
                            text = greeting,
                            fontSize = 16.sp,
                            color = Color.White.copy(alpha = 0.8f),
                            fontWeight = FontWeight.Medium
                        )
                        Text(
                            text = profile.fullName,
                            fontSize = 30.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White,
                            modifier = Modifier.padding(top = 4.dp)
                        )

                        Spacer(modifier = Modifier.height(10.dp))

                        // Live Cloud Sync Status Pill
                        val serverStatus by viewModel.serverStatus.collectAsState()
                        Surface(
                            shape = RoundedCornerShape(20.dp),
                            color = when (serverStatus) {
                                is ServerSyncStatus.Connected -> Color.White.copy(alpha = 0.2f)
                                is ServerSyncStatus.Syncing -> Color(0xFF38BDF8).copy(alpha = 0.25f)
                                is ServerSyncStatus.Error -> Color(0xFFEF4444).copy(alpha = 0.25f)
                                else -> Color.White.copy(alpha = 0.15f)
                            },
                            modifier = Modifier.clickable { viewModel.refresh() }
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                            ) {
                                Text(
                                    text = when (val s = serverStatus) {
                                        is ServerSyncStatus.Connected -> "🟢 Cloud Online (${s.count} Cases Synced)"
                                        is ServerSyncStatus.Syncing -> "🔄 Connecting to Cloud Server..."
                                        is ServerSyncStatus.Error -> "⚠️ Offline: ${s.message.take(28)} • Tap ↻"
                                        else -> "⚡ Tap to Sync Cloud Backend"
                                    },
                                    color = Color.White,
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Icon(
                                    Icons.Default.Refresh,
                                    contentDescription = "Refresh",
                                    tint = Color.White,
                                    modifier = Modifier.size(14.dp)
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(20.dp))

                        // Grid Cards (4 Stat Boxes)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(16.dp)
                        ) {
                            // Completed Scans (Purple)
                            GridCard(
                                title = "Total Scans",
                                value = if (isInitialLoading) "..." else totalScans.toString(),
                                subtitle = "Live Audits",
                                bgColor = PurpleLight,
                                iconBgColor = PurplePrimary,
                                iconColor = Color.White,
                                icon = Icons.Rounded.CheckCircle,
                                modifier = Modifier.weight(1f)
                            )

                            // Non-Compliant (Orange)
                            GridCard(
                                title = "Flagged",
                                value = if (isInitialLoading) "..." else flaggedCount.toString(),
                                subtitle = "Violations Found",
                                bgColor = OrangeLight,
                                iconBgColor = OrangeIconBg,
                                iconColor = OrangeIcon,
                                icon = Icons.Rounded.ReportProblem,
                                modifier = Modifier.weight(1f)
                            )
                        }

                        Spacer(modifier = Modifier.height(16.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(16.dp)
                        ) {
                            // Analytics (Green)
                            GridCard(
                                title = "Compliance",
                                value = if (isInitialLoading) "..." else "$complianceRate%",
                                subtitle = "Pass Rate",
                                bgColor = GreenLight,
                                iconBgColor = GreenPrimary.copy(alpha = 0.2f),
                                iconColor = GreenPrimary,
                                icon = Icons.Rounded.Analytics,
                                modifier = Modifier.weight(1f)
                            )

                            // Officer Badge (Blue)
                            GridCard(
                                title = "Officer ID",
                                value = profile.officerId.takeLast(4),
                                subtitle = "Maharashtra HQ",
                                bgColor = BlueLight,
                                iconBgColor = BluePrimary,
                                iconColor = Color.White,
                                icon = Icons.Rounded.VerifiedUser,
                                modifier = Modifier.weight(1f)
                            )
                        }

                        Spacer(modifier = Modifier.height(32.dp))
                        
                        // Recent Activity List Header
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                "Recent Inspections",
                                fontSize = 20.sp,
                                fontWeight = FontWeight.Bold,
                                color = TextDark
                            )
                            TextButton(onClick = onViewAllInspections) {
                                Text("View All", color = PurplePrimary, fontWeight = FontWeight.Medium)
                            }
                        }
                        
                        Spacer(modifier = Modifier.height(16.dp))
                        
                        // Live Backend Recent List
                        if (isLoading && recentInspections.isEmpty()) {
                            com.packwise.app.ui.components.SyncingPill(
                                message = "Syncing with Legal Metrology Portal...",
                                modifier = Modifier.padding(bottom = 12.dp)
                            )
                            repeat(4) {
                                com.packwise.app.ui.components.ShimmerInspectionItem()
                                Spacer(modifier = Modifier.height(12.dp))
                            }
                        } else if (recentInspections.isEmpty()) {
                            Card(
                                colors = CardDefaults.cardColors(containerColor = Color.White),
                                shape = RoundedCornerShape(16.dp),
                                modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp)
                            ) {
                                Column(
                                    modifier = Modifier.fillMaxWidth().padding(24.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Icon(
                                        Icons.Rounded.Inbox,
                                        contentDescription = null,
                                        tint = TextGray,
                                        modifier = Modifier.size(36.dp)
                                    )
                                    Text(
                                        "No inspections recorded yet",
                                        fontWeight = FontWeight.SemiBold,
                                        color = TextDark,
                                        fontSize = 15.sp
                                    )
                                    Text(
                                        "Start a new scan to audit packaged commodities.",
                                        fontSize = 12.sp,
                                        color = TextGray
                                    )
                                }
                            }
                        } else {
                            if (isLoading) {
                                com.packwise.app.ui.components.SyncingPill(
                                    message = "Updating latest records from cloud...",
                                    modifier = Modifier.padding(bottom = 12.dp)
                                )
                            }
                            recentInspections.take(5).forEach { inspection ->
                                com.packwise.app.ui.components.InspectionListItem(
                                    item = inspection,
                                    onClick = { onInspectionClick(inspection.id) }
                                )
                                Spacer(modifier = Modifier.height(12.dp))
                            }
                        }
                        
                        Spacer(modifier = Modifier.height(40.dp))
                    }
                }
            }
        }
    }
}

@Composable
private fun GridCard(
    title: String,
    value: String,
    subtitle: String,
    bgColor: Color,
    iconBgColor: Color,
    iconColor: Color,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    modifier: Modifier = Modifier
) {
    Card(
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = bgColor),
        elevation = CardDefaults.cardElevation(0.dp),
        modifier = modifier
    ) {
        Column(modifier = Modifier.padding(20.dp)) {
            Text(title, fontSize = 13.sp, color = TextGray)
            Spacer(modifier = Modifier.height(12.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(value, fontSize = 28.sp, fontWeight = FontWeight.Bold, color = TextDark)
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .background(iconBgColor, RoundedCornerShape(12.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(icon, contentDescription = null, tint = iconColor, modifier = Modifier.size(20.dp))
                }
            }
            Spacer(modifier = Modifier.height(4.dp))
            Text(subtitle, fontSize = 12.sp, color = TextGray)
        }
    }
}


@Preview(showBackground = true)
@Composable
fun DashboardScreenPreview() {
    MaterialTheme {
        DashboardScreen()
    }
}
