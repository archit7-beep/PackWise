package com.packwise.app.ui.screens

import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.ui.theme.*
import kotlinx.coroutines.delay

@Composable
fun SplashScreen(
    onNavigateToLogin: () -> Unit = {},
) {
    var visible by remember { mutableStateOf(false) }
    val alpha by animateFloatAsState(
        targetValue = if (visible) 1f else 0f,
        animationSpec = tween(800, easing = EaseOutCubic),
        label = "splash_alpha",
    )

    LaunchedEffect(Unit) {
        visible = true
        delay(2500)
        onNavigateToLogin()
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(NavyPrimary)
            .padding(bottom = 32.dp),
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier
                .align(Alignment.Center)
                .offset(y = (-40).dp) // Shift slightly towards upper-middle
                .alpha(alpha),
        ) {
            Text(
                text = "niyamak",
                fontFamily = SamarkanFontFamily,
                fontSize = 48.sp,
                color = White,
            )

            Spacer(modifier = Modifier.height(12.dp))

            Text(
                text = "AI-Assisted Legal Metrology Inspection",
                fontSize = 13.sp,
                color = Cream.copy(alpha = 0.85f),
                textAlign = TextAlign.Center,
                letterSpacing = 0.5.sp,
            )

            Spacer(modifier = Modifier.height(16.dp))

            // Tricolor strip
            com.packwise.app.ui.components.TricolorStrip(
                modifier = Modifier.width(100.dp)
            )
        }

        Text(
            text = "DEPARTMENT OF CONSUMER AFFAIRS",
            fontSize = 10.sp,
            fontWeight = FontWeight.Bold,
            color = Cream.copy(alpha = 0.6f),
            textAlign = TextAlign.Center,
            letterSpacing = 1.5.sp,
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .alpha(alpha),
        )
    }
}
