package com.packwise.app.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.unit.dp
import com.packwise.app.ui.theme.BgLight

@Composable
fun NiyamakBackgroundLayout(
    modifier: Modifier = Modifier,
    topColor: Color = Color(0xFF386BF6), // Royal Blue as in reference image
    bottomColor: Color = Color(0xFFFFF2DC),
    content: @Composable BoxScope.() -> Unit
) {
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(bottomColor)
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val width = size.width
            val waveHeight = 360.dp.toPx()

            val path = Path().apply {
                moveTo(0f, 0f)
                lineTo(width, 0f)
                lineTo(width, waveHeight - 40f)
                
                cubicTo(
                    width * 0.7f, waveHeight + 60f,
                    width * 0.3f, waveHeight - 80f,
                    0f, waveHeight + 20f
                )
                
                lineTo(0f, 0f)
                close()
            }
            
            drawPath(
                path = path,
                color = topColor
            )
        }
        
        // The actual content goes over the canvas
        Box(modifier = Modifier.fillMaxSize(), content = content)
    }
}
