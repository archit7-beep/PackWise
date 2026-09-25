package com.packwise.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CloudDone
import androidx.compose.material.icons.outlined.CloudOff
import androidx.compose.material.icons.outlined.CloudUpload
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Error
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.data.ComplianceOutcome
import com.packwise.app.data.InspectionItem
import com.packwise.app.data.SyncState
import com.packwise.app.ui.theme.*

@Composable
fun InspectionListItem(
    item: InspectionItem,
    modifier: Modifier = Modifier,
    onClick: () -> Unit = {}
) {
    Card(
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = White),
        elevation = CardDefaults.cardElevation(0.dp),
        modifier = modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
    ) {
        Row(
            modifier = Modifier.padding(16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            // Outcome Indicator
            val (icon, color, bg) = when(item.overallOutcome) {
                ComplianceOutcome.NO_POTENTIAL_VIOLATIONS -> Triple(Icons.Rounded.CheckCircle, IndiaGreen, IndiaGreenContainer)
                ComplianceOutcome.POTENTIAL_NON_COMPLIANCE -> Triple(Icons.Rounded.Error, StatusFail, StatusFailBg)
                else -> Triple(Icons.Rounded.Info, StatusReview, StatusReviewBg)
            }
            
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .background(bg, RoundedCornerShape(12.dp)),
                contentAlignment = Alignment.Center
            ) {
                Icon(icon, contentDescription = null, tint = color)
            }
            
            Spacer(modifier = Modifier.width(16.dp))
            
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = item.productName,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.SemiBold,
                    fontFamily = InterFontFamily,
                    color = TextPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(modifier = Modifier.height(4.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = item.category.label,
                        fontSize = 13.sp,
                        fontFamily = InterFontFamily,
                        color = TextSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false)
                    )
                    Text(" • ", fontSize = 13.sp, color = TextSecondary)
                    Text(
                        text = item.date,
                        fontSize = 12.sp,
                        fontFamily = InterFontFamily,
                        color = TextSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
            
            Spacer(modifier = Modifier.width(8.dp))
            
            // Sync status
            val (syncIcon, syncTint) = when (item.syncState) {
                SyncState.SYNCED -> Icons.Outlined.CloudDone to TextTertiary
                SyncState.PENDING -> Icons.Outlined.CloudUpload to StatusReview
                SyncState.CONFLICT -> Icons.Outlined.CloudOff to StatusFail
                SyncState.OFFLINE -> Icons.Outlined.CloudOff to TextTertiary
            }
            
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .background(SurfaceVariant.copy(alpha = 0.5f), CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = syncIcon,
                    contentDescription = "Sync: ${item.syncState.name}",
                    tint = syncTint,
                    modifier = Modifier.size(16.dp),
                )
            }
        }
    }
}
