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
    val initials = name.split(" ")
        .take(2)
        .mapNotNull { it.firstOrNull()?.uppercase() }
        .joinToString("")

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
            fontSize = (size.value * 0.38f).sp,
            fontWeight = FontWeight.Bold,
        )
    }
}
