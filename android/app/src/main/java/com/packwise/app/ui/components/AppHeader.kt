package com.packwise.app.ui.components

import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material.icons.filled.Wifi
import androidx.compose.material.icons.filled.WifiOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.data.InspectionRepository
import com.packwise.app.data.MockData
import com.packwise.app.ui.theme.*

/**
 * Tricolor strip — the signature horizontal bar that appears
 * below headers on government apps (DigiLocker, Parivahan, etc.)
 */
@Composable
fun TricolorStrip(modifier: Modifier = Modifier) {
    Row(modifier = modifier.fillMaxWidth().height(3.dp)) {
        Box(modifier = Modifier.weight(1f).fillMaxHeight().background(TricolorSaffron))
        Box(modifier = Modifier.weight(1f).fillMaxHeight().background(TricolorWhite))
        Box(modifier = Modifier.weight(1f).fillMaxHeight().background(TricolorGreen))
    }
}

@Composable
fun NiyamakAppHeader(
    title: String = "",
    onBack: (() -> Unit)? = null,
    onProfileClick: (() -> Unit)? = null,
    showAvatar: Boolean = true,
    containerColor: Color = White,
    contentColor: Color = NavyPrimary,
    actions: @Composable RowScope.() -> Unit = {},
) {
    val context = LocalContext.current
    val isOffline by InspectionRepository.isOfflineMode.collectAsState()

    Column(modifier = Modifier.fillMaxWidth()) {
        // Top Offline Alert Strip if Wi-Fi is Off
        if (isOffline) {
            Surface(
                color = Color(0xFFEF4444),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 4.dp),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Default.WifiOff,
                        contentDescription = "Wi-Fi Off",
                        tint = Color.White,
                        modifier = Modifier.size(13.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "OFFLINE MODE ACTIVE • Local Storage & On-Device Neural Engine",
                        fontSize = 10.5.sp,
                        fontWeight = FontWeight.Black,
                        color = Color.White,
                        letterSpacing = 0.5.sp
                    )
                }
            }
        }

        Card(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 8.dp),
            shape = androidx.compose.foundation.shape.RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = containerColor),
            elevation = CardDefaults.cardElevation(defaultElevation = if (containerColor == Color.Transparent) 0.dp else 6.dp)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(58.dp)
                    .padding(horizontal = 14.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (onBack != null) {
                    IconButton(onClick = onBack, modifier = Modifier.size(32.dp)) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Back",
                            tint = contentColor,
                        )
                    }
                    Spacer(modifier = Modifier.width(6.dp))
                } else {
                    // Logo Image in header
                    androidx.compose.foundation.Image(
                        painter = androidx.compose.ui.res.painterResource(id = com.packwise.app.R.drawable.new_app_icon),
                        contentDescription = "App Icon",
                        modifier = Modifier
                            .height(42.dp)
                            .padding(start = 2.dp, end = 10.dp),
                        contentScale = androidx.compose.ui.layout.ContentScale.Fit
                    )
                }

                if (title.isNotBlank()) {
                    Text(
                        text = title,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        color = contentColor,
                        maxLines = 1
                    )
                }

                Spacer(modifier = Modifier.weight(1f))

                // Wi-Fi / Offline Quick Toggle Button
                Surface(
                    onClick = {
                        val newState = InspectionRepository.toggleOfflineMode()
                        val msg = if (newState) {
                            "⚠️ Offline Mode Activated (Wi-Fi Off). Scans will process locally & save to local vault."
                        } else {
                            "🟢 Online Mode Activated. Connected to PackWise Cloud & Web Command Center."
                        }
                        Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                    },
                    shape = androidx.compose.foundation.shape.RoundedCornerShape(100.dp),
                    color = if (isOffline) Color(0xFFFEE2E2) else Color(0xFFECFDF5),
                    border = androidx.compose.foundation.BorderStroke(
                        1.dp,
                        if (isOffline) Color(0xFFEF4444) else Color(0xFF10B981)
                    ),
                    modifier = Modifier.padding(end = 6.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = if (isOffline) Icons.Default.WifiOff else Icons.Default.Wifi,
                            contentDescription = if (isOffline) "Wi-Fi Off" else "Online",
                            tint = if (isOffline) Color(0xFFDC2626) else Color(0xFF059669),
                            modifier = Modifier.size(13.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = if (isOffline) "Offline" else "Online",
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = if (isOffline) Color(0xFFDC2626) else Color(0xFF059669)
                        )
                    }
                }

                actions()

                if (showAvatar) {
                    Spacer(modifier = Modifier.width(4.dp))
                    Box(modifier = Modifier.clickable { onProfileClick?.invoke() }) {
                        ProfileAvatar(
                            name = MockData.currentOfficer.fullName,
                            role = MockData.currentOfficer.role,
                            size = 34.dp,
                            backgroundColor = NavyPrimary,
                            textColor = White
                        )
                    }
                }
            }
        }
    }
}
