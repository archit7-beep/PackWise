package com.packwise.app.ui.screens

import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.ui.components.NiyamakAppHeader
import com.packwise.app.ui.theme.*
import kotlinx.coroutines.delay

enum class CaptureState { IDLE, PROCESSING, PASS, FAIL }

data class ImageSlotState(
    val viewType: String,
    val label: String,
    val state: CaptureState = CaptureState.IDLE,
)

@Composable
fun CaptureImagesScreen(
    inspectionId: String = "",
    onBack: () -> Unit = {},
    onProceedToAnalysis: (String) -> Unit = {},
) {
    var frontSlot by remember { mutableStateOf(ImageSlotState("front", "Front View")) }
    var backSlot by remember { mutableStateOf(ImageSlotState("back", "Back View")) }
    var sideSlot by remember { mutableStateOf(ImageSlotState("side", "Side View (Optional)")) }

    val canProceed = frontSlot.state == CaptureState.PASS || backSlot.state == CaptureState.PASS
    val offWhiteBg = Color(0xFFF8F9FA)

    // Simulate processing
    LaunchedEffect(frontSlot.state) {
        if (frontSlot.state == CaptureState.PROCESSING) {
            delay(1500)
            frontSlot = frontSlot.copy(state = CaptureState.PASS)
        }
    }
    LaunchedEffect(backSlot.state) {
        if (backSlot.state == CaptureState.PROCESSING) {
            delay(1500)
            backSlot = backSlot.copy(state = CaptureState.PASS)
        }
    }
    LaunchedEffect(sideSlot.state) {
        if (sideSlot.state == CaptureState.PROCESSING) {
            delay(1500)
            sideSlot = sideSlot.copy(state = CaptureState.FAIL) // Simulate fail for side
        }
    }

    com.packwise.app.ui.components.NiyamakBackgroundLayout(topColor = NavyPrimary) {
        Column(modifier = Modifier.fillMaxSize()) {
            NiyamakAppHeader(title = "", onBack = onBack, showAvatar = true)

            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(20.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    shape = RoundedCornerShape(24.dp),
                    elevation = CardDefaults.cardElevation(defaultElevation = 8.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            "Upload Label Photos",
                            fontSize = 20.sp,
                            fontWeight = FontWeight.Bold,
                            color = NavyPrimary,
                            modifier = Modifier.align(Alignment.Start)
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            "Provide clear, well-lit images of the packaging for deterministic compliance analysis.",
                            fontSize = 13.sp,
                            color = TextSecondary,
                            modifier = Modifier.align(Alignment.Start)
                        )

                        Spacer(modifier = Modifier.height(32.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(16.dp)
                        ) {
                            Box(modifier = Modifier.weight(1f)) {
                                ModernImageSlot(
                                    slot = frontSlot,
                                    height = 150.dp,
                                    onPickImage = { frontSlot = frontSlot.copy(state = CaptureState.PROCESSING) },
                                    onDeleteImage = { frontSlot = frontSlot.copy(state = CaptureState.IDLE) }
                                )
                            }
                            Box(modifier = Modifier.weight(1f)) {
                                ModernImageSlot(
                                    slot = backSlot,
                                    height = 150.dp,
                                    onPickImage = { backSlot = backSlot.copy(state = CaptureState.PROCESSING) },
                                    onDeleteImage = { backSlot = backSlot.copy(state = CaptureState.IDLE) }
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(24.dp))

                        Box(modifier = Modifier.fillMaxWidth(0.7f)) {
                            ModernImageSlot(
                                slot = sideSlot,
                                height = 110.dp,
                                onPickImage = { sideSlot = sideSlot.copy(state = CaptureState.PROCESSING) },
                                onDeleteImage = { sideSlot = sideSlot.copy(state = CaptureState.IDLE) }
                            )
                        }

                        Spacer(modifier = Modifier.height(40.dp))

                        Button(
                            onClick = { onProceedToAnalysis(inspectionId) },
                            enabled = canProceed,
                            shape = RoundedCornerShape(16.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = IndiaGreen,
                                disabledContainerColor = Color(0xFFD1D5DB)
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(56.dp),
                        ) {
                            Text("Analyze Label", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                        }
                    }
                }
                Spacer(modifier = Modifier.height(24.dp))
            }
        }
    }
}

@Composable
private fun ModernImageSlot(
    slot: ImageSlotState,
    height: Dp,
    onPickImage: () -> Unit,
    onDeleteImage: () -> Unit,
) {
    val infiniteTransition = rememberInfiniteTransition()
    val neonAlpha by infiniteTransition.animateFloat(
        initialValue = 0.4f,
        targetValue = 1.0f,
        animationSpec = infiniteRepeatable(
            animation = tween(800, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse
        )
    )

    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.fillMaxWidth()
    ) {
        Box(modifier = Modifier.fillMaxWidth().height(height)) {
            when (slot.state) {
                CaptureState.IDLE -> {
                    val stroke = Stroke(
                        width = 4f,
                        pathEffect = PathEffect.dashPathEffect(floatArrayOf(15f, 15f), 0f)
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .drawBehind {
                                drawRoundRect(
                                    color = Color(0xFFD1D5DB),
                                    style = stroke,
                                    cornerRadius = androidx.compose.ui.geometry.CornerRadius(16.dp.toPx())
                                )
                            }
                            .clickable { onPickImage() },
                        contentAlignment = Alignment.Center
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Icon(Icons.Default.CameraAlt, contentDescription = null, tint = Color(0xFF9CA3AF), modifier = Modifier.size(28.dp))
                            Spacer(modifier = Modifier.height(8.dp))
                            Text("Add Image", fontSize = 12.sp, fontWeight = FontWeight.Medium, color = Color(0xFF6B7280))
                        }
                    }
                }
                CaptureState.PROCESSING -> {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(Color(0xFFE0F2FE), RoundedCornerShape(16.dp))
                            .border(2.dp, Color(0xFF0EA5E9).copy(alpha = neonAlpha), RoundedCornerShape(16.dp)),
                        contentAlignment = Alignment.Center
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            CircularProgressIndicator(color = Color(0xFF0EA5E9), modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
                            Spacer(modifier = Modifier.height(8.dp))
                            Text("Analyzing...", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color(0xFF0369A1))
                        }
                    }
                }
                CaptureState.PASS -> {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(Color(0xFFF0FDF4), RoundedCornerShape(16.dp))
                            .border(2.dp, IndiaGreen, RoundedCornerShape(16.dp))
                            .clickable { onDeleteImage() },
                        contentAlignment = Alignment.BottomCenter
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.align(Alignment.Center).padding(bottom = 16.dp)) {
                            Icon(Icons.Default.CheckCircle, contentDescription = null, tint = IndiaGreen, modifier = Modifier.size(32.dp))
                            Spacer(modifier = Modifier.height(8.dp))
                            Text("Uploaded", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = IndiaGreen)
                        }
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(IndiaGreen.copy(alpha = 0.15f), RoundedCornerShape(bottomStart = 16.dp, bottomEnd = 16.dp))
                                .padding(vertical = 4.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("Optimal Contrast", fontSize = 9.sp, color = IndiaGreen, fontWeight = FontWeight.Bold)
                        }
                    }
                }
                CaptureState.FAIL -> {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(Color(0xFFFEF2F2), RoundedCornerShape(16.dp))
                            .border(2.dp, Color(0xFFEF4444), RoundedCornerShape(16.dp))
                            .clickable { onDeleteImage() },
                        contentAlignment = Alignment.BottomCenter
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.align(Alignment.Center).padding(bottom = 20.dp)) {
                            Icon(Icons.Default.Warning, contentDescription = null, tint = Color(0xFFEF4444), modifier = Modifier.size(28.dp))
                            Spacer(modifier = Modifier.height(4.dp))
                            Text("Retake", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color(0xFFEF4444))
                        }
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(Color(0xFFFEF3C7), RoundedCornerShape(bottomStart = 16.dp, bottomEnd = 16.dp))
                                .padding(vertical = 4.dp, horizontal = 4.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("⚠️ Unclear: Check lighting", fontSize = 9.sp, color = Color(0xFFB45309), fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
                        }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))
        Text(
            text = slot.label,
            fontSize = 13.sp,
            fontWeight = FontWeight.SemiBold,
            color = NavyPrimary,
            textAlign = TextAlign.Center
        )
    }
}
