package com.packwise.app.ui.screens

import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

@Composable
fun AnalyzingScreen(
    inspectionId: String = "",
    onAnalysisComplete: (String) -> Unit = {},
) {
    val warmCream = Color(0xFFFDFBF7)
    val deepBlue = Color(0xFF003366)
    val slateGrey = Color(0xFF64748B)

    // Dynamic Status Loop
    val statusMessages = listOf(
        "Optimizing captured assets...",
        "Running OCR engine analysis...",
        "Cross-referencing compliance rules...",
        "Compiling structural verification report..."
    )
    var currentStatusIndex by remember { mutableIntStateOf(0) }

    LaunchedEffect(Unit) {
        for (i in statusMessages.indices) {
            currentStatusIndex = i
            delay(1200) // Stay on each message for 1.2s
        }
        delay(500)
        onAnalysisComplete(inspectionId)
    }

    // Pulse Effect for Logo
    val infiniteTransition = rememberInfiniteTransition()
    val scale by infiniteTransition.animateFloat(
        initialValue = 0.96f,
        targetValue = 1.04f,
        animationSpec = infiniteRepeatable(
            animation = tween(1000, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        )
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(warmCream),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Animated Centerpiece
            Box(
                modifier = Modifier.size(130.dp),
                contentAlignment = Alignment.Center
            ) {
                // 10% opacity track overlay + primary progress indicator
                CircularProgressIndicator(
                    modifier = Modifier.fillMaxSize(),
                    color = deepBlue,
                    trackColor = deepBlue.copy(alpha = 0.10f),
                    strokeWidth = 4.dp
                )

                // Pulse Effect Surface
                Surface(
                    modifier = Modifier
                        .size(92.dp)
                        .scale(scale),
                    shape = CircleShape,
                    color = Color.White,
                    shadowElevation = 4.dp
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        // App logo emblem placeholder
                        Icon(
                            imageVector = Icons.Default.Shield,
                            contentDescription = "Logo",
                            tint = deepBlue,
                            modifier = Modifier.size(40.dp)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(36.dp))

            // Typography Stack
            Text(
                text = "Processing Inspection Profile",
                color = deepBlue,
                fontSize = 18.sp,
                fontWeight = FontWeight.SemiBold
            )
            
            Spacer(modifier = Modifier.height(6.dp))
            
            Text(
                text = statusMessages[currentStatusIndex],
                color = slateGrey,
                fontSize = 13.sp,
                fontWeight = FontWeight.Normal
            )
        }
    }
}
