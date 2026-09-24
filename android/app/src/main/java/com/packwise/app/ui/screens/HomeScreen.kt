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
    onNewInspection: () -> Unit = {},
    onInspectionClick: (String) -> Unit = {},
    onViewAllInspections: () -> Unit = {},
) {
    val profile = MockData.currentOfficer
    val stats = MockData.dashboardStats
    
    val greeting = remember {
        when (Calendar.getInstance().get(Calendar.HOUR_OF_DAY)) {
            in 5..11 -> "Good Morning,"
            in 12..16 -> "Good Afternoon,"
            else -> "Good Evening,"
        }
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
                            fontSize = 32.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White,
                            modifier = Modifier.padding(top = 4.dp)
                        )

                        Spacer(modifier = Modifier.height(24.dp))

                        // Grid Cards
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(16.dp)
                        ) {
                            // Completed Scans (Purple)
                            GridCard(
                                title = "Total Scans",
                                value = stats.completed.toString(),
                                subtitle = "Completed",
                                bgColor = PurpleLight,
                                iconBgColor = PurplePrimary,
                                iconColor = Color.White,
                                icon = Icons.Rounded.CheckCircle,
                                modifier = Modifier.weight(1f)
                            )

                            // Non-Compliant (Orange)
                            GridCard(
                                title = "Flagged",
                                value = stats.nonCompliant.toString(),
                                subtitle = "Issues Found",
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
                                value = "${stats.complianceRate}%",
                                subtitle = "Pass Rate",
                                bgColor = GreenLight,
                                iconBgColor = GreenPrimary.copy(alpha = 0.2f),
                                iconColor = GreenPrimary,
                                icon = Icons.Rounded.Analytics,
                                modifier = Modifier.weight(1f)
                            )

                            // Saved Drafts (Blue)
                            GridCard(
                                title = "Drafts",
                                value = "2",
                                subtitle = "Saved",
                                bgColor = BlueLight,
                                iconBgColor = BluePrimary,
                                iconColor = Color.White,
                                icon = Icons.Rounded.Save,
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
                        
                        // Simplified Recent List
                        MockData.recentInspections.take(4).forEach { inspection ->
                            com.packwise.app.ui.components.InspectionListItem(item = inspection, onClick = { onInspectionClick(inspection.id) })
                            Spacer(modifier = Modifier.height(12.dp))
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
