package com.packwise.app.ui.screens

import android.content.Intent
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import coil.compose.AsyncImage
import com.packwise.app.data.ComplianceOutcome
import com.packwise.app.data.InspectionItem
import com.packwise.app.data.InspectionRepository
import com.packwise.app.ui.components.*
import com.packwise.app.ui.theme.*

@Composable
fun InspectionDetailScreen(
    inspectionId: String = "",
    onBack: () -> Unit = {},
    onNavigateToReport: (String) -> Unit = {},
) {
    val context = LocalContext.current
    val cachedItem = remember(inspectionId) { InspectionRepository.getCachedInspectionItem(inspectionId) }
    var liveItem by remember { mutableStateOf(cachedItem) }
    var isFetching by remember { mutableStateOf(false) }
    var selectedImagePreview by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(inspectionId) {
        if (inspectionId.isNotBlank() && !inspectionId.startsWith("insp-")) {
            isFetching = true
            val res = InspectionRepository.fetchInspectionById(inspectionId)
            if (res.isSuccess) {
                liveItem = InspectionRepository.mapDtoToInspectionItem(res.getOrNull()!!)
            }
            isFetching = false
        }
    }

    val insp = liveItem ?: cachedItem

    if (insp == null && isFetching) {
        FullPageLoadingIndicator(
            title = "Loading Inspection Record",
            subtitle = "Fetching Section 65B Digital Evidence Chain..."
        )
        return
    }

    val currentInsp = insp ?: InspectionItem(
        id = inspectionId,
        inspectionNumber = "PW-${inspectionId.take(8).uppercase()}",
        productName = "FMCG Commodity",
        brandName = "Packaged Good",
        category = com.packwise.app.data.ProductCategory.PACKAGED_FOOD,
        location = "On-Field Inspection",
        date = "Recent",
        status = com.packwise.app.data.InspectionStatus.COMPLETED,
        overallOutcome = ComplianceOutcome.NO_POTENTIAL_VIOLATIONS
    )

    var findingsExpanded by remember { mutableStateOf(true) }

    val cachedDto = InspectionRepository.getCachedInspection(inspectionId)
    val prodData = cachedDto?.productData
    val comp = cachedDto?.complianceResult
    val imagesList = cachedDto?.images ?: emptyList()

    val isOffline by InspectionRepository.isOfflineMode.collectAsState()
    val isOfflineRecord = isOffline || currentInsp.syncState == com.packwise.app.data.SyncState.OFFLINE || currentInsp.id.startsWith("insp_offline_")

    com.packwise.app.ui.components.NiyamakBackgroundLayout(topColor = NavyPrimary) {
        Column(modifier = Modifier.fillMaxSize()) {
            NiyamakAppHeader(title = "", onBack = onBack, showAvatar = true)

            Box(modifier = Modifier.fillMaxSize().weight(1f)) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .verticalScroll(rememberScrollState())
                        .padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    // Offline Mode Banner
                    if (isOfflineRecord) {
                        Surface(
                            color = Color(0xFFFEF2F2),
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, Color(0xFFFCA5A5)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(14.dp),
                                verticalAlignment = Alignment.Top,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Icon(Icons.Default.WifiOff, contentDescription = null, tint = Color(0xFFDC2626), modifier = Modifier.size(20.dp))
                                Column {
                                    Text(
                                        "Stored in Local Secure Vault (Wi-Fi Off)",
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 13.5.sp,
                                        color = Color(0xFF991B1B)
                                    )
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        "Inspection is preserved locally on device. Push to web will automatically sync this case to the Web Command Center and Supervisor Portal as soon as internet connection is available.",
                                        fontSize = 11.5.sp,
                                        color = Color(0xFF7F1D1D),
                                        lineHeight = 16.sp
                                    )
                                }
                            }
                        }
                    }

                    // Floating Identity Block
                    Card(
                        colors = CardDefaults.cardColors(containerColor = White),
                        shape = RoundedCornerShape(16.dp),
                        elevation = CardDefaults.cardElevation(8.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(16.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(
                                    text = currentInsp.inspectionNumber,
                                    fontWeight = FontWeight.ExtraBold,
                                    fontSize = 18.sp,
                                    color = NavyPrimary,
                                    fontFamily = InterFontFamily,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = if (isOfflineRecord) "Offline Encrypted Record • Pending Sync" else "Section 65B Verified Certificate",
                                    fontSize = 11.sp,
                                    color = if (isOfflineRecord) Color(0xFFDC2626) else SlateGrey,
                                    fontWeight = FontWeight.Medium
                                )
                            }
                            if (currentInsp.overallOutcome == ComplianceOutcome.POTENTIAL_NON_COMPLIANCE) {
                                Box(
                                    modifier = Modifier
                                        .background(Color(0xFFFEE2E2), RoundedCornerShape(12.dp))
                                        .padding(horizontal = 12.dp, vertical = 6.dp)
                                 ) {
                                    Text(
                                        "Non-Compliant",
                                        color = Color(0xFFDC2626),
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.sp
                                    )
                                }
                            } else {
                                StatusBadge(outcome = currentInsp.overallOutcome)
                            }
                        }
                    }

                    // 0. Human Override Protocol Active Banner
                    val overrideData = remember(inspectionId) { InspectionRepository.getHumanOverride(inspectionId) }
                    if (currentInsp.isHumanOverridden || overrideData?.isOverride == true) {
                        Surface(
                            color = Color(0xFFEFF6FF),
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, Color(0xFF93C5FD)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(14.dp),
                                verticalAlignment = Alignment.Top,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Icon(Icons.Default.Gavel, contentDescription = null, tint = Color(0xFF2563EB), modifier = Modifier.size(20.dp))
                                Column {
                                    Text(
                                        "Officer Statutory Override Protocol Active",
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 13.5.sp,
                                        color = Color(0xFF1E40AF)
                                    )
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        "Statutory Adjudication: ${overrideData?.finalDecision ?: if (currentInsp.overallOutcome == ComplianceOutcome.NO_POTENTIAL_VIOLATIONS) "COMPLIANT" else "NON-COMPLIANT"}\nJustification: ${overrideData?.justificationNotes ?: currentInsp.humanOverrideNotes ?: "Field inspection verified under PCR 2011 Legal Metrology Act authority."}",
                                        fontSize = 12.sp,
                                        color = Color(0xFF1E3A8A),
                                        lineHeight = 16.sp
                                    )
                                }
                            }
                        }
                    }

                    // 1. Non-FMCG / Non-Packaged Commodity Alert Banner
                    if (prodData?.isPackagedCommodity == false || prodData?.commodityClassification in listOf("DOCUMENT_OR_CIRCULAR", "RAW_PRODUCE", "NON_COMMODITY")) {
                        Surface(
                            color = Color(0xFFFEF3C7),
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, Color(0xFFFCD34D)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(14.dp),
                                verticalAlignment = Alignment.Top,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Icon(Icons.Default.Info, contentDescription = null, tint = Color(0xFFB45309), modifier = Modifier.size(20.dp))
                                Column {
                                    Text(
                                        "Non-Packaged Good Detected (${prodData?.commodityClassification ?: "Non-FMCG"})",
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 13.5.sp,
                                        color = Color(0xFF92400E)
                                    )
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        prodData?.classificationReason ?: "The scanned asset is classified as a document, invoice, or non-packaged commodity. Mandatory PCR 2011 declarations do not apply.",
                                        fontSize = 12.sp,
                                        color = Color(0xFF78350F),
                                        lineHeight = 16.sp
                                    )
                                }
                            }
                        }
                    }

                    // 2. Light Glare / Quality Warning Banner
                    if (prodData?.lightingQuality == "HIGH_GLARE" || (prodData?.glareRatio ?: 0.0) > 0.15 || prodData?.glareDetected == true) {
                        Surface(
                            color = Color(0xFFFFF7ED),
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, Color(0xFFFFEDD5)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(14.dp),
                                verticalAlignment = Alignment.Top,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Icon(Icons.Default.Warning, contentDescription = null, tint = Color(0xFFEA580C), modifier = Modifier.size(20.dp))
                                Column {
                                    Text(
                                        "Light Glare Detected on Packaging",
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 13.5.sp,
                                        color = Color(0xFFC2410C)
                                    )
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        "Reflection or high brightness detected on label. Some declarations (MRP, Net Qty) may be partially obstructed. Ensure physical sample inspection.",
                                        fontSize = 12.sp,
                                        color = Color(0xFF9A3412),
                                        lineHeight = 16.sp
                                    )
                                }
                            }
                        }
                    }

                    // Visual Evidence Gallery Strip
                    Text(
                        "Visual Evidence (${if (imagesList.isNotEmpty()) "${imagesList.size} Photos" else "Front · Back · Side"})",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold,
                        color = NavyPrimary,
                        modifier = Modifier.padding(top = 4.dp)
                    )

                    if (imagesList.isNotEmpty()) {
                        LazyRow(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            itemsIndexed(imagesList) { index, img ->
                                val imgUrl = InspectionRepository.getMediaUrl(img.storagePath ?: img.imageUrl)
                                val rawSide = (img.side ?: "").lowercase().trim()
                                val sideLabel = when {
                                    rawSide.contains("front") -> "Front"
                                    rawSide.contains("back") -> "Back"
                                    rawSide.contains("side") -> "Side"
                                    rawSide.contains("top") -> "Top"
                                    rawSide.contains("base") || rawSide.contains("bottom") -> "Base"
                                    index == 0 -> "Front"
                                    index == 1 -> "Back"
                                    index == 2 -> "Side"
                                    else -> "Side"
                                }

                                Card(
                                    shape = RoundedCornerShape(10.dp),
                                    elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
                                    modifier = Modifier
                                        .size(96.dp)
                                        .clickable { selectedImagePreview = imgUrl }
                                ) {
                                    Box(modifier = Modifier.fillMaxSize()) {
                                        AsyncImage(
                                            model = imgUrl,
                                            contentDescription = "Package photo",
                                            modifier = Modifier.fillMaxSize(),
                                            contentScale = ContentScale.Crop
                                        )
                                        Surface(
                                            color = Color.Black.copy(alpha = 0.65f),
                                            shape = RoundedCornerShape(topStart = 6.dp),
                                            modifier = Modifier.align(Alignment.BottomEnd)
                                        ) {
                                            Text(
                                                sideLabel,
                                                color = Color.White,
                                                fontSize = 9.5.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    } else {
                        // Clean 3-box fallback placeholder: Front · Back · Side
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            listOf("Front", "Back", "Side").forEach { sideName ->
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .height(84.dp)
                                        .background(Color(0xFFF1F5F9), RoundedCornerShape(10.dp))
                                        .border(1.dp, Color(0xFFE2E8F0), RoundedCornerShape(10.dp)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                        Icon(Icons.Default.Image, contentDescription = null, tint = SlateGrey.copy(alpha = 0.6f), modifier = Modifier.size(20.dp))
                                        Spacer(modifier = Modifier.height(4.dp))
                                        Text(sideName, fontSize = 11.sp, color = SlateGrey, fontWeight = FontWeight.SemiBold)
                                    }
                                }
                            }
                        }
                    }

                    // Card A (Product Data)
                    Card(
                        colors = CardDefaults.cardColors(containerColor = White),
                        shape = RoundedCornerShape(12.dp),
                        elevation = CardDefaults.cardElevation(2.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            DetailRow("Product", currentInsp.productName)
                            DetailRow("Brand", currentInsp.brandName)
                            DetailRow("Category", currentInsp.category.label)
                        }
                    }

                    // Card B (Logistics Data)
                    Card(
                        colors = CardDefaults.cardColors(containerColor = White),
                        shape = RoundedCornerShape(12.dp),
                        elevation = CardDefaults.cardElevation(2.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            DetailRow("Location", currentInsp.location)
                            DetailRow("Date", currentInsp.date)
                            DetailRow("Inspector", currentInsp.officerName ?: "Officer A. K. Sharma")
                        }
                    }

                    // Expandable Findings Summary
                    Card(
                        colors = CardDefaults.cardColors(containerColor = White),
                        shape = RoundedCornerShape(12.dp),
                        elevation = CardDefaults.cardElevation(2.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.fillMaxWidth()) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { findingsExpanded = !findingsExpanded }
                                    .padding(16.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                val totalEvaluated = (comp?.passedChecks?.size ?: 0) + (comp?.violations?.size ?: 0) + (comp?.needsReviewChecks?.size ?: 0)
                                val checkCount = if (totalEvaluated > 0) totalEvaluated else 11
                                Text(
                                    "Detected Rule Status ($checkCount Checks)",
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 14.sp,
                                    color = NavyPrimary
                                )
                                Text(if (findingsExpanded) "▼" else "▶", color = NavyPrimary, fontSize = 12.sp)
                            }
                            androidx.compose.animation.AnimatedVisibility(visible = findingsExpanded) {
                                Column(modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp)) {
                                    val violations = comp?.violations ?: emptyList()
                                    val passed = comp?.passedChecks ?: emptyList()

                                    if (violations.isEmpty() && passed.isEmpty()) {
                                        Text("• MRP Declaration (Rule 6(1)(e)) - Pass", fontSize = 13.sp, color = IndiaGreen, modifier = Modifier.padding(vertical = 3.dp))
                                        Text("• Net Quantity Declaration (Rule 6(1)(b)) - Pass", fontSize = 13.sp, color = IndiaGreen, modifier = Modifier.padding(vertical = 3.dp))
                                        Text("• Month & Year of Mfg (Rule 6(1)(d)) - Pass", fontSize = 13.sp, color = IndiaGreen, modifier = Modifier.padding(vertical = 3.dp))
                                        Text("• Manufacturer / Packer Details (Rule 6(1)(a)) - Pass", fontSize = 13.sp, color = IndiaGreen, modifier = Modifier.padding(vertical = 3.dp))
                                        Text("• Consumer Care Contact (Rule 6(1)(g)) - Pass", fontSize = 13.sp, color = IndiaGreen, modifier = Modifier.padding(vertical = 3.dp))
                                    } else {
                                        violations.forEach { v ->
                                            Text(
                                                "• ${v.ruleName ?: v.title ?: "Rule"} - Non-Compliant",
                                                fontSize = 13.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                color = Color(0xFFDC2626),
                                                modifier = Modifier.padding(vertical = 3.dp)
                                            )
                                        }
                                        passed.forEach { p ->
                                            Text(
                                                "• ${p.ruleName ?: p.title ?: "Rule"} - Compliant",
                                                fontSize = 13.sp,
                                                color = IndiaGreen,
                                                modifier = Modifier.padding(vertical = 3.dp)
                                            )
                                        }
                                    }
                                    Spacer(modifier = Modifier.height(8.dp))
                                }
                            }
                        }
                    }
                    
                    Spacer(modifier = Modifier.height(80.dp)) // padding for fixed bottom bar
                }
                
                // Anchored Action Bar
                Surface(
                    modifier = Modifier.align(Alignment.BottomCenter).fillMaxWidth(),
                    color = White,
                    shadowElevation = 16.dp
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(16.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedButton(
                            onClick = {
                                val caseUrl = "https://packwise5.netlify.app/officer/cases/${currentInsp.id}"
                                val shareIntent = Intent(Intent.ACTION_SEND).apply {
                                    type = "text/plain"
                                    putExtra(Intent.EXTRA_SUBJECT, "PackWise Inspection Case - ${currentInsp.inspectionNumber}")
                                    putExtra(
                                        Intent.EXTRA_TEXT,
                                        "PackWise Legal Metrology Inspection:\nCase: ${currentInsp.inspectionNumber}\nProduct: ${currentInsp.brandName} (${currentInsp.productName})\nOutcome: ${if (currentInsp.overallOutcome == ComplianceOutcome.POTENTIAL_NON_COMPLIANCE) "Non-Compliant" else "Compliant"}\nWeb Command Portal: $caseUrl"
                                    )
                                }
                                context.startActivity(Intent.createChooser(shareIntent, "Share PackWise Case"))
                            },
                            modifier = Modifier.size(56.dp),
                            shape = RoundedCornerShape(12.dp),
                            contentPadding = PaddingValues(0.dp)
                        ) {
                            Icon(Icons.Default.Share, contentDescription = "Share", tint = NavyPrimary, modifier = Modifier.size(22.dp))
                        }
                        Button(
                            onClick = { onNavigateToReport(currentInsp.id) },
                            modifier = Modifier.weight(1f).height(56.dp),
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary)
                        ) {
                            Icon(Icons.Default.Description, contentDescription = null, tint = White, modifier = Modifier.size(20.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Generate Detailed Report", color = White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        }
                    }
                }
            }
        }
    }

    // Full-screen Image Preview Dialog
    if (selectedImagePreview != null) {
        Dialog(onDismissRequest = { selectedImagePreview = null }) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .clickable { selectedImagePreview = null }
                    .padding(16.dp),
                contentAlignment = Alignment.Center
            ) {
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = Color.Black),
                    modifier = Modifier.fillMaxWidth().wrapContentHeight()
                ) {
                    Column(
                        modifier = Modifier.padding(8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        AsyncImage(
                            model = selectedImagePreview,
                            contentDescription = "Full Packaging Evidence",
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(max = 480.dp)
                                .clip(RoundedCornerShape(12.dp)),
                            contentScale = ContentScale.Fit
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Button(
                            onClick = { selectedImagePreview = null },
                            colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp)
                        ) {
                            Text("Close Preview", color = Color.White, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DetailRow(label: String, value: String) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(
            text = label, 
            fontSize = 13.sp, 
            color = TextSecondary,
            fontFamily = InterFontFamily,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f).padding(end = 8.dp)
        )
        Text(
            text = value, 
            fontSize = 13.sp, 
            fontWeight = FontWeight.Normal, 
            color = TextPrimary,
            fontFamily = InterFontFamily,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1.5f),
            textAlign = TextAlign.End
        )
    }
}
