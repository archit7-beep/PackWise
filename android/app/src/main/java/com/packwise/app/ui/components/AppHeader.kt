package com.packwise.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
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
    title: String,
    onBack: (() -> Unit)? = null,
    onProfileClick: (() -> Unit)? = null,
    showAvatar: Boolean = true,
    containerColor: Color = White,
    contentColor: Color = NavyPrimary,
    actions: @Composable RowScope.() -> Unit = {},
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 24.dp, vertical = 12.dp),
        shape = androidx.compose.foundation.shape.RoundedCornerShape(24.dp),
        colors = CardDefaults.cardColors(containerColor = containerColor),
        elevation = CardDefaults.cardElevation(defaultElevation = if (containerColor == Color.Transparent) 0.dp else 8.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(64.dp)
                .padding(horizontal = 16.dp),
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
                Spacer(modifier = Modifier.width(8.dp))
            } else {
                // Logo Image in header
                androidx.compose.foundation.Image(
                    painter = androidx.compose.ui.res.painterResource(id = com.packwise.app.R.drawable.new_app_icon),
                    contentDescription = "App Icon",
                    modifier = Modifier
                        .height(48.dp)
                        .padding(start = 4.dp, end = 16.dp),
                    contentScale = androidx.compose.ui.layout.ContentScale.Fit
                )
            }

            Spacer(modifier = Modifier.weight(1f))

            actions()

            if (showAvatar) {
                Spacer(modifier = Modifier.width(8.dp))
                Box(modifier = Modifier.clickable { onProfileClick?.invoke() }) {
                    ProfileAvatar(
                        name = MockData.currentOfficer.fullName,
                        role = MockData.currentOfficer.role,
                        size = 36.dp,
                        backgroundColor = NavyPrimary,
                        textColor = White
                    )
                }
            }
        }
    }
}
