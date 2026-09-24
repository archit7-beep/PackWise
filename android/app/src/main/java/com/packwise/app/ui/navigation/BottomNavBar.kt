package com.packwise.app.ui.navigation

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.ui.theme.*

data class NavTab(
    val name: String,
    val route: String,
    val icon: ImageVector,
)

// Inspector tabs
val inspectorTabs = listOf(
    NavTab("Home", "dashboard", Icons.Outlined.Home),
    NavTab("Inspections", "inspections", Icons.Outlined.FactCheck),
    NavTab("New", "new_inspection", Icons.Outlined.AddCircle),
    NavTab("Reports", "reports_list", Icons.Outlined.Assessment),
    NavTab("Profile", "profile", Icons.Outlined.Person),
)



@Composable
fun NiyamakBottomNavBar(
    currentRoute: String,
    onNavigate: (String) -> Unit,
) {
    val tabs = inspectorTabs

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .padding(start = 16.dp, end = 16.dp, bottom = 24.dp, top = 8.dp)
    ) {
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(32.dp),
            colors = CardDefaults.cardColors(containerColor = White),
            elevation = CardDefaults.cardElevation(defaultElevation = 16.dp),
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 12.dp),
                horizontalArrangement = Arrangement.SpaceAround,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                tabs.forEach { tab ->
                    val isActive = currentRoute == tab.route ||
                        (tab.route == "dashboard" && currentRoute == "dashboard") ||
                        (tab.route == "inspections" && currentRoute in listOf("inspections", "draft_offline"))

                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier
                            .clickable(
                                interactionSource = remember { MutableInteractionSource() },
                                indication = null, // Disable harsh ripple for minimalist feel
                                onClick = { onNavigate(tab.route) }
                            )
                            .then(
                                if (isActive) Modifier
                                    .background(NavyPrimary.copy(alpha = 0.08f), RoundedCornerShape(50.dp))
                                    .padding(horizontal = 16.dp, vertical = 8.dp)
                                else Modifier.padding(horizontal = 16.dp, vertical = 8.dp)
                            ),
                    ) {
                        Icon(
                            imageVector = tab.icon,
                            contentDescription = tab.name,
                            tint = if (isActive) NavyPrimary else TextSecondary,
                            modifier = Modifier.size(24.dp),
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = tab.name,
                            fontSize = 11.sp,
                            fontWeight = if (isActive) FontWeight.SemiBold else FontWeight.Medium,
                            color = if (isActive) NavyPrimary else TextSecondary,
                        )
                    }
                }
            }
        }
    }
}
