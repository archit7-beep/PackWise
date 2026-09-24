package com.packwise.app.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.data.*
import com.packwise.app.ui.components.NiyamakAppHeader
import com.packwise.app.ui.theme.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NewInspectionScreen(
    onBack: () -> Unit = {},
    onContinue: (String) -> Unit = {},
) {
    var frontImageUploaded by remember { mutableStateOf(false) }
    var backImageUploaded by remember { mutableStateOf(false) }
    var isUploading by remember { mutableStateOf(false) }
    var isAnalyzed by remember { mutableStateOf(false) }

    var productName by remember { mutableStateOf("") }
    var brandName by remember { mutableStateOf("") }
    var selectedCategory by remember { mutableStateOf(ProductCategory.PACKAGED_FOOD) }
    var location by remember { mutableStateOf("") }

    val coroutineScope = rememberCoroutineScope()

    // Trigger analysis when both images are uploaded
    LaunchedEffect(frontImageUploaded, backImageUploaded) {
        if (frontImageUploaded && backImageUploaded && !isAnalyzed) {
            isUploading = true
            kotlinx.coroutines.delay(2000) // Mock upload/analyze delay
            
            // Auto-fill mock data
            productName = "Maggi 2-Minute Noodles"
            brandName = "Nestle"
            selectedCategory = ProductCategory.PACKAGED_FOOD
            
            isUploading = false
            isAnalyzed = true
        }
    }

    Column(modifier = Modifier.fillMaxSize().background(Background)) {
        NiyamakAppHeader(title = "New Inspection", onBack = onBack)

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            // Step 1: Image Capture
            Text("1. PACKAGE IMAGES (FRONT & BACK)", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = TextSecondary, letterSpacing = 0.5.sp)
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                ImageSlot(
                    label = "Front Image",
                    hasImage = frontImageUploaded,
                    onClick = { frontImageUploaded = true },
                    onDelete = { frontImageUploaded = false; isAnalyzed = false },
                    modifier = Modifier.weight(1f)
                )
                ImageSlot(
                    label = "Back Image",
                    hasImage = backImageUploaded,
                    onClick = { backImageUploaded = true },
                    onDelete = { backImageUploaded = false; isAnalyzed = false },
                    modifier = Modifier.weight(1f)
                )
            }

            if (isUploading) {
                Card(
                    colors = CardDefaults.cardColors(containerColor = NavyContainer),
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        CircularProgressIndicator(modifier = Modifier.size(24.dp), color = NavyPrimary, strokeWidth = 2.dp)
                        Text("Uploading and analyzing images... Please wait.", fontSize = 14.sp, color = NavyPrimary, fontWeight = FontWeight.Medium)
                    }
                }
            }

            // Form Content (disabled until both images upload and analyze)
            val formEnabled = isAnalyzed
            
            HorizontalDivider(color = BorderSubtle)
            
            Text("2. EXTRACTED DETAILS (EDITABLE)", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = if (formEnabled) TextSecondary else TextTertiary, letterSpacing = 0.5.sp)

            FormField(label = "PRODUCT NAME *", value = productName, onValueChange = { productName = it }, placeholder = "e.g. Maggi Masala Noodles", enabled = formEnabled)
            FormField(label = "BRAND NAME *", value = brandName, onValueChange = { brandName = it }, placeholder = "e.g. Nestle", enabled = formEnabled)

            Text("CATEGORY *", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = if (formEnabled) TextSecondary else TextTertiary, letterSpacing = 0.5.sp)
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                ProductCategory.entries.forEach { cat ->
                    FilterChip(
                        selected = selectedCategory == cat,
                        onClick = { if (formEnabled) selectedCategory = cat },
                        label = { Text(cat.label, fontSize = 13.sp) },
                        enabled = formEnabled,
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = NavyPrimary,
                            selectedLabelColor = White,
                        ),
                        border = FilterChipDefaults.filterChipBorder(
                            borderColor = NavyPrimary,
                            enabled = true,
                            selected = selectedCategory == cat,
                        ),
                    )
                }
            }

            // Continue Button
            Button(
                onClick = {
                    onContinue("insp-new-${System.currentTimeMillis()}")
                },
                enabled = formEnabled && productName.isNotBlank() && brandName.isNotBlank(),
                shape = RoundedCornerShape(6.dp),
                colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary, disabledContainerColor = NavyPrimary.copy(alpha = 0.4f)),
                modifier = Modifier.fillMaxWidth().height(52.dp),
            ) {
                Text("Proceed to Findings →", fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
            }

            Spacer(modifier = Modifier.height(20.dp))
        }
    }
}

@Composable
private fun ImageSlot(label: String, hasImage: Boolean, onClick: () -> Unit, onDelete: () -> Unit, modifier: Modifier = Modifier) {
    Card(
        colors = CardDefaults.cardColors(containerColor = if (hasImage) SurfaceVariant else White),
        shape = RoundedCornerShape(8.dp),
        modifier = modifier
            .height(120.dp)
            .border(
                1.dp,
                if (hasImage) IndiaGreen else BorderSubtle,
                RoundedCornerShape(8.dp)
            )
            .clickable(enabled = !hasImage, onClick = onClick)
    ) {
        Box(contentAlignment = Alignment.Center, modifier = Modifier.fillMaxSize()) {
            if (hasImage) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Icon(Icons.Default.CheckCircle, contentDescription = null, tint = IndiaGreen, modifier = Modifier.size(32.dp))
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(label, fontSize = 12.sp, color = NavyPrimary, fontWeight = FontWeight.Medium)
                }
                IconButton(onClick = onDelete, modifier = Modifier.align(Alignment.TopEnd).padding(4.dp).size(24.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Remove", tint = StatusFail, modifier = Modifier.size(16.dp))
                }
            } else {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Icon(Icons.Default.CameraAlt, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(28.dp))
                    Spacer(modifier = Modifier.height(4.dp))
                    Text("Tap to capture", fontSize = 12.sp, color = TextSecondary)
                    Text(label, fontSize = 11.sp, color = TextTertiary, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
private fun FormField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    singleLine: Boolean = true,
    minLines: Int = 1,
    enabled: Boolean = true,
) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(label, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = if (enabled) TextSecondary else TextTertiary, letterSpacing = 0.5.sp)
        OutlinedTextField(
            value = value,
            onValueChange = onValueChange,
            placeholder = { Text(placeholder, fontSize = 14.sp, color = TextTertiary) },
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(8.dp),
            enabled = enabled,
            colors = OutlinedTextFieldDefaults.colors(
                unfocusedContainerColor = White,
                focusedContainerColor = White,
                disabledContainerColor = SurfaceVariant,
                unfocusedBorderColor = BorderSubtle,
                focusedBorderColor = NavyPrimary,
                disabledBorderColor = BorderSubtle,
            ),
            singleLine = singleLine,
            minLines = minLines,
        )
    }
}
