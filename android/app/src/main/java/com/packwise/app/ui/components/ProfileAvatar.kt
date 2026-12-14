package com.packwise.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.data.OfficerRole
import com.packwise.app.ui.theme.*

@Composable
fun ProfileAvatar(
    name: String,
    role: OfficerRole = OfficerRole.INSPECTOR,
    size: Dp = 40.dp,
    modifier: Modifier = Modifier,
    backgroundColor: Color? = null,
    textColor: Color = White,
) {
    val cleanName = name.removePrefix("Officer ").removePrefix("officer ").trim()
    val initials = if (cleanName.contains("A. K.", ignoreCase = true) || cleanName.contains("A.K", ignoreCase = true) || name.contains("A. K.", ignoreCase = true)) {
        "A.K"
    } else {
        val parts = cleanName.split(" ").filter { it.isNotBlank() }
        if (parts.size >= 2) {
            "${parts[0].first().uppercase()}${parts[1].first().uppercase()}"
        } else {
            cleanName.take(2).uppercase()
        }
    }

    val defaultBgColor = when (role) {
        OfficerRole.INSPECTOR -> NavyPrimary
        OfficerRole.SUPERVISOR -> RoleSupervisorText
    }

    val finalBg = backgroundColor ?: defaultBgColor

    Box(
        contentAlignment = Alignment.Center,
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .background(finalBg),
    ) {
        Text(
            text = initials,
            color = textColor,
            fontSize = (size.value * (if (initials.length > 2) 0.32f else 0.38f)).sp,
            fontWeight = FontWeight.Bold,
        )
    }
}
