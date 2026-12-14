package com.packwise.app.ui.screens

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.PhotoCamera
import androidx.compose.material.icons.outlined.PhotoLibrary
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import coil.compose.AsyncImage
import com.packwise.app.data.InspectionRepository
import com.packwise.app.ui.components.*
import com.packwise.app.ui.theme.*
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.io.File
import java.io.FileOutputStream

data class PanelImageState(
    val uri: Uri? = null,
    val bitmap: Bitmap? = null,
    val label: String,
    val isOptional: Boolean = false
) {
    val hasImage: Boolean get() = uri != null || bitmap != null
}

@Composable
fun CaptureImagesScreen(
    inspectionId: String = "",
    onBack: () -> Unit = {},
    onProceedToAnalysis: (String) -> Unit = {},
) {
    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()

    // ── Product 1 Slots (Primary Commodity) ──
    var p1Front by remember { mutableStateOf(PanelImageState(label = "Front (PDP)", isOptional = false)) }
    var p1Back by remember { mutableStateOf(PanelImageState(label = "Back (Rules)", isOptional = false)) }
    var p1Side by remember { mutableStateOf(PanelImageState(label = "Side (MRP)", isOptional = true)) }

    // ── Product 2 Slots (Secondary / Dual-Pack Commodity) ──
    var showProduct2Section by remember { mutableStateOf(false) }
    var p2Front by remember { mutableStateOf(PanelImageState(label = "Front (PDP)", isOptional = false)) }
    var p2Back by remember { mutableStateOf(PanelImageState(label = "Back (Rules)", isOptional = false)) }
    var p2Side by remember { mutableStateOf(PanelImageState(label = "Side (MRP)", isOptional = true)) }

    var isUploading by remember { mutableStateOf(false) }
    var uploadError by remember { mutableStateOf<String?>(null) }
    var activeSlotForPicker by remember { mutableStateOf<String?>(null) } 
    var tempCameraUri by remember { mutableStateOf<Uri?>(null) }

    // Multi-Image Gallery Picker Launcher
    val multiGalleryLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetMultipleContents()
    ) { uris: List<Uri> ->
        if (uris.isNotEmpty()) {
            val queue = uris.toMutableList()
            // Fill Product 1 empty slots first
            if (!p1Front.hasImage && queue.isNotEmpty()) {
                p1Front = p1Front.copy(uri = queue.removeAt(0), bitmap = null)
            }
            if (!p1Back.hasImage && queue.isNotEmpty()) {
                p1Back = p1Back.copy(uri = queue.removeAt(0), bitmap = null)
            }
            if (!p1Side.hasImage && queue.isNotEmpty()) {
                p1Side = p1Side.copy(uri = queue.removeAt(0), bitmap = null)
            }
            // If there are still images left, open Product 2 and fill them
            if (queue.isNotEmpty()) {
                showProduct2Section = true
                if (!p2Front.hasImage && queue.isNotEmpty()) {
                    p2Front = p2Front.copy(uri = queue.removeAt(0), bitmap = null)
                }
                if (!p2Back.hasImage && queue.isNotEmpty()) {
                    p2Back = p2Back.copy(uri = queue.removeAt(0), bitmap = null)
                }
                if (!p2Side.hasImage && queue.isNotEmpty()) {
                    p2Side = p2Side.copy(uri = queue.removeAt(0), bitmap = null)
                }
            }
        }
        activeSlotForPicker = null
    }

    // Single Gallery Picker Launcher (Slot-specific)
    val singleGalleryLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri != null) {
            when (activeSlotForPicker) {
                "p1_front" -> p1Front = p1Front.copy(uri = uri, bitmap = null)
                "p1_back" -> p1Back = p1Back.copy(uri = uri, bitmap = null)
                "p1_side" -> p1Side = p1Side.copy(uri = uri, bitmap = null)
                "p2_front" -> p2Front = p2Front.copy(uri = uri, bitmap = null)
                "p2_back" -> p2Back = p2Back.copy(uri = uri, bitmap = null)
                "p2_side" -> p2Side = p2Side.copy(uri = uri, bitmap = null)
            }
        }
        activeSlotForPicker = null
    }

    // Camera Capture Launcher (Full Resolution via FileProvider)
    val takePictureLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.TakePicture()
    ) { success: Boolean ->
        if (success && tempCameraUri != null) {
            val capturedUri = tempCameraUri
            when (activeSlotForPicker) {
                "p1_front" -> p1Front = p1Front.copy(uri = capturedUri, bitmap = null)
                "p1_back" -> p1Back = p1Back.copy(uri = capturedUri, bitmap = null)
                "p1_side" -> p1Side = p1Side.copy(uri = capturedUri, bitmap = null)
                "p2_front" -> p2Front = p2Front.copy(uri = capturedUri, bitmap = null)
                "p2_back" -> p2Back = p2Back.copy(uri = capturedUri, bitmap = null)
                "p2_side" -> p2Side = p2Side.copy(uri = capturedUri, bitmap = null)
            }
        }
        activeSlotForPicker = null
    }

    // Helper to initiate camera capture safely
    fun triggerCameraCapture() {
        try {
            val cacheImagesDir = File(context.cacheDir, "camera_photos")
            if (!cacheImagesDir.exists()) {
                cacheImagesDir.mkdirs()
            }
            val slotTag = activeSlotForPicker ?: "img"
            val photoFile = File.createTempFile("pkg_${slotTag}_", ".jpg", cacheImagesDir)
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", photoFile)
            tempCameraUri = uri
            takePictureLauncher.launch(uri)
        } catch (e: Exception) {
            Toast.makeText(context, "Could not open camera: ${e.localizedMessage ?: "Unknown error"}. Falling back to gallery.", Toast.LENGTH_SHORT).show()
            try {
                singleGalleryLauncher.launch("image/*")
            } catch (_: Exception) {}
        }
    }

    // Camera Permission Launcher
    val cameraPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { isGranted: Boolean ->
        if (isGranted) {
            triggerCameraCapture()
        } else {
            Toast.makeText(context, "Camera permission is required to take photos directly. You can also pick from Gallery.", Toast.LENGTH_LONG).show()
            activeSlotForPicker = null
        }
    }

    // Function to check permission and launch camera
    fun startCameraFlow() {
        val hasPermission = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.CAMERA
        ) == PackageManager.PERMISSION_GRANTED

        if (hasPermission) {
            triggerCameraCapture()
        } else {
            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    // Picker Dialog Bottom Sheet / Modal
    var showSourceDialog by remember { mutableStateOf(false) }

    if (showSourceDialog) {
        AlertDialog(
            onDismissRequest = { 
                showSourceDialog = false
                activeSlotForPicker = null
            },
            title = {
                Text(
                    "Select Photo Source",
                    fontWeight = FontWeight.Bold,
                    color = NavyPrimary,
                    fontSize = 18.sp
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        "Capture package label via Camera or pick a clear photo from your device gallery.",
                        fontSize = 13.sp,
                        color = TextSecondary
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        showSourceDialog = false
                        startCameraFlow()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary)
                ) {
                    Icon(Icons.Outlined.PhotoCamera, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Camera")
                }
            },
            dismissButton = {
                OutlinedButton(
                    onClick = {
                        showSourceDialog = false
                        try {
                            singleGalleryLauncher.launch("image/*")
                        } catch (e: Exception) {
                            Toast.makeText(context, "Could not open gallery: ${e.localizedMessage}", Toast.LENGTH_SHORT).show()
                        }
                    }
                ) {
                    Icon(Icons.Outlined.PhotoLibrary, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Gallery")
                }
            },
            shape = RoundedCornerShape(16.dp),
            containerColor = Color.White
        )
    }

    val p1Count = (if (p1Front.hasImage) 1 else 0) + (if (p1Back.hasImage) 1 else 0) + (if (p1Side.hasImage) 1 else 0)
    val p2Count = if (showProduct2Section) {
        (if (p2Front.hasImage) 1 else 0) + (if (p2Back.hasImage) 1 else 0) + (if (p2Side.hasImage) 1 else 0)
    } else 0
    val totalImageCount = p1Count + p2Count

    val canProceed = p1Front.hasImage || p1Back.hasImage

    var uploadStageText by remember { mutableStateOf("⚡ Preprocessing & enhancing package photos...") }

    fun handleStartAnalysis() {
        if (!canProceed || isUploading) return

        coroutineScope.launch {
            isUploading = true
            uploadError = null
            uploadStageText = "⚡ Preprocessing & optimizing image resolution..."

            val filesToUpload = mutableListOf<File>()

            // 1. Process Product 1 Images
            p1Front.uri?.let { uriToFile(context, it, "p1_front") }?.let { filesToUpload.add(it) }
            p1Front.bitmap?.let { bitmapToFile(context, it, "p1_front") }?.let { filesToUpload.add(it) }

            p1Back.uri?.let { uriToFile(context, it, "p1_back") }?.let { filesToUpload.add(it) }
            p1Back.bitmap?.let { bitmapToFile(context, it, "p1_back") }?.let { filesToUpload.add(it) }

            p1Side.uri?.let { uriToFile(context, it, "p1_side") }?.let { filesToUpload.add(it) }
            p1Side.bitmap?.let { bitmapToFile(context, it, "p1_side") }?.let { filesToUpload.add(it) }

            // 2. Process Product 2 Images (if present)
            if (showProduct2Section) {
                p2Front.uri?.let { uriToFile(context, it, "p2_front") }?.let { filesToUpload.add(it) }
                p2Front.bitmap?.let { bitmapToFile(context, it, "p2_front") }?.let { filesToUpload.add(it) }

                p2Back.uri?.let { uriToFile(context, it, "p2_back") }?.let { filesToUpload.add(it) }
                p2Back.bitmap?.let { bitmapToFile(context, it, "p2_back") }?.let { filesToUpload.add(it) }

                p2Side.uri?.let { uriToFile(context, it, "p2_side") }?.let { filesToUpload.add(it) }
                p2Side.bitmap?.let { bitmapToFile(context, it, "p2_side") }?.let { filesToUpload.add(it) }
            }

            if (filesToUpload.isEmpty()) {
                isUploading = false
                uploadError = "Please capture or select at least one clear image of the commodity label."
                return@launch
            }

            val progressJob = launch {
                delay(2000)
                uploadStageText = "🔍 Neural OCR extracting text & declarations..."
                delay(3000)
                uploadStageText = "⚖️ Validating Legal Metrology Act rules..."
                delay(3000)
                uploadStageText = "🛡️ Compiling Section 37 digital audit trail..."
            }

            val result = InspectionRepository.uploadPhotos(filesToUpload)
            progressJob.cancel()
            isUploading = false

            if (result.isSuccess) {
                val dto = result.getOrNull()!!
                Toast.makeText(context, "Evidence uploaded! Auditing Sec 37 compliance...", Toast.LENGTH_SHORT).show()
                onProceedToAnalysis(dto.id)
            } else {
                val err = result.exceptionOrNull()?.message ?: "Upload failed. Please check connection."
                uploadError = err
                Toast.makeText(context, "Upload error: $err", Toast.LENGTH_LONG).show()
            }
        }
    }

    if (isUploading) {
        com.packwise.app.ui.components.FullPageLoadingIndicator(
            title = "Processing Package Images",
            subtitle = uploadStageText
        )
    }

    NiyamakBackgroundLayout(topColor = NavyPrimary) {
        Column(modifier = Modifier.fillMaxSize()) {
            NiyamakAppHeader(title = "", onBack = onBack, showAvatar = true)

            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 6.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    shape = RoundedCornerShape(20.dp),
                    elevation = CardDefaults.cardElevation(defaultElevation = 6.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        // ── Top Header Row ──
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .padding(end = 8.dp)
                            ) {
                                Text(
                                    "Capture Commodity Labels",
                                    fontSize = 17.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = NavyPrimary
                                )
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    "Legal Metrology (Packaged Commodities) Rules",
                                    fontSize = 11.sp,
                                    color = TextSecondary,
                                    lineHeight = 14.sp
                                )
                            }
                            Surface(
                                color = StatusPassBg,
                                shape = RoundedCornerShape(8.dp),
                                border = BorderStroke(1.dp, IndiaGreen.copy(alpha = 0.25f))
                            ) {
                                Text(
                                    "SEC 37 AUDIT",
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = IndiaGreen,
                                    modifier = Modifier.padding(horizontal = 7.dp, vertical = 4.dp)
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(14.dp))

                        // ── Commodity Mode Switcher (1 Product vs Dual Pack) ──
                        Surface(
                            color = Color(0xFFF1F5F9),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(3.dp),
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Surface(
                                    color = if (!showProduct2Section) NavyPrimary else Color.Transparent,
                                    shape = RoundedCornerShape(9.dp),
                                    modifier = Modifier
                                        .weight(1f)
                                        .clickable {
                                            showProduct2Section = false
                                            p2Front = p2Front.copy(uri = null, bitmap = null)
                                            p2Back = p2Back.copy(uri = null, bitmap = null)
                                            p2Side = p2Side.copy(uri = null, bitmap = null)
                                        }
                                ) {
                                    Text(
                                        "1 Product (Single)",
                                        color = if (!showProduct2Section) Color.White else TextSecondary,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        textAlign = TextAlign.Center,
                                        modifier = Modifier.padding(vertical = 7.dp)
                                    )
                                }

                                Surface(
                                    color = if (showProduct2Section) NavyPrimary else Color.Transparent,
                                    shape = RoundedCornerShape(9.dp),
                                    modifier = Modifier
                                        .weight(1f)
                                        .clickable { showProduct2Section = true }
                                ) {
                                    Text(
                                        "2 Products (Combo / Dual)",
                                        color = if (showProduct2Section) Color.White else TextSecondary,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        textAlign = TextAlign.Center,
                                        modifier = Modifier.padding(vertical = 7.dp)
                                    )
                                }
                            }
                        }

                        Spacer(modifier = Modifier.height(14.dp))

                        // ── SECTION 1: PRIMARY COMMODITY (PRODUCT 1) ──
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Surface(
                                color = NavyPrimary,
                                shape = RoundedCornerShape(4.dp)
                            ) {
                                Text(
                                    "SECTION 1",
                                    fontSize = 9.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White,
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                )
                            }
                            Text(
                                "Primary Commodity",
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = NavyPrimary
                            )
                        }

                        Spacer(modifier = Modifier.height(8.dp))

                        // Product 1: 3-Column Slot Row
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Box(modifier = Modifier.weight(1f)) {
                                InteractiveImageSlot(
                                    state = p1Front,
                                    height = 115.dp,
                                    onPickImage = {
                                        activeSlotForPicker = "p1_front"
                                        showSourceDialog = true
                                    },
                                    onDeleteImage = {
                                        p1Front = p1Front.copy(uri = null, bitmap = null)
                                    }
                                )
                            }
                            Box(modifier = Modifier.weight(1f)) {
                                InteractiveImageSlot(
                                    state = p1Back,
                                    height = 115.dp,
                                    onPickImage = {
                                        activeSlotForPicker = "p1_back"
                                        showSourceDialog = true
                                    },
                                    onDeleteImage = {
                                        p1Back = p1Back.copy(uri = null, bitmap = null)
                                    }
                                )
                            }
                            Box(modifier = Modifier.weight(1f)) {
                                InteractiveImageSlot(
                                    state = p1Side,
                                    height = 115.dp,
                                    onPickImage = {
                                        activeSlotForPicker = "p1_side"
                                        showSourceDialog = true
                                    },
                                    onDeleteImage = {
                                        p1Side = p1Side.copy(uri = null, bitmap = null)
                                    }
                                )
                            }
                        }

                        // ── SECTION 2: MULTI-PRODUCT / SECONDARY COMMODITY ──
                        if (showProduct2Section) {
                            Spacer(modifier = Modifier.height(14.dp))
                            HorizontalDivider(color = Color(0xFFE2E8F0), thickness = 1.dp)
                            Spacer(modifier = Modifier.height(12.dp))

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(
                                    modifier = Modifier.weight(1f, fill = false),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Surface(
                                        color = Color(0xFFD97706),
                                        shape = RoundedCornerShape(4.dp)
                                    ) {
                                        Text(
                                            "SECTION 2",
                                            fontSize = 9.5.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = Color.White,
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                        )
                                    }
                                    Text(
                                        "Secondary Commodity",
                                        fontSize = 12.5.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = NavyPrimary,
                                        maxLines = 1
                                    )
                                }
                                Surface(
                                    color = StatusFailBg,
                                    shape = RoundedCornerShape(6.dp),
                                    modifier = Modifier
                                        .clickable {
                                            p2Front = p2Front.copy(uri = null, bitmap = null)
                                            p2Back = p2Back.copy(uri = null, bitmap = null)
                                            p2Side = p2Side.copy(uri = null, bitmap = null)
                                        }
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 3.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(3.dp)
                                    ) {
                                        Icon(
                                            Icons.Default.DeleteOutline,
                                            contentDescription = "Clear Section 2",
                                            tint = StatusFail,
                                            modifier = Modifier.size(13.dp)
                                        )
                                        Text(
                                            "Clear",
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = StatusFail,
                                            maxLines = 1
                                        )
                                    }
                                }
                            }

                            Spacer(modifier = Modifier.height(8.dp))

                            // Product 2: 3-Column Slot Row
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Box(modifier = Modifier.weight(1f)) {
                                    InteractiveImageSlot(
                                        state = p2Front,
                                        height = 115.dp,
                                        onPickImage = {
                                            activeSlotForPicker = "p2_front"
                                            showSourceDialog = true
                                        },
                                        onDeleteImage = {
                                            p2Front = p2Front.copy(uri = null, bitmap = null)
                                        }
                                    )
                                }
                                Box(modifier = Modifier.weight(1f)) {
                                    InteractiveImageSlot(
                                        state = p2Back,
                                        height = 115.dp,
                                        onPickImage = {
                                            activeSlotForPicker = "p2_back"
                                            showSourceDialog = true
                                        },
                                        onDeleteImage = {
                                            p2Back = p2Back.copy(uri = null, bitmap = null)
                                        }
                                    )
                                }
                                Box(modifier = Modifier.weight(1f)) {
                                    InteractiveImageSlot(
                                        state = p2Side,
                                        height = 115.dp,
                                        onPickImage = {
                                            activeSlotForPicker = "p2_side"
                                            showSourceDialog = true
                                        },
                                        onDeleteImage = {
                                            p2Side = p2Side.copy(uri = null, bitmap = null)
                                        }
                                    )
                                }
                            }
                        }

                        Spacer(modifier = Modifier.height(16.dp))

                        // ── Multi-Select Gallery Action Button ──
                        Button(
                            onClick = {
                                try {
                                    multiGalleryLauncher.launch("image/*")
                                } catch (_: Exception) {
                                    singleGalleryLauncher.launch("image/*")
                                }
                            },
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFF1F5F9)),
                            elevation = ButtonDefaults.buttonElevation(0.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(46.dp)
                        ) {
                            Icon(
                                Icons.Outlined.PhotoLibrary,
                                contentDescription = null,
                                tint = NavyPrimary,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                "Multi-Select from Gallery (Auto-Fill)",
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = NavyPrimary
                            )
                        }

                        Spacer(modifier = Modifier.height(14.dp))

                        // Error Banner
                        AnimatedVisibility(visible = uploadError != null) {
                            Surface(
                                color = StatusFailBg,
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(bottom = 14.dp)
                            ) {
                                Row(
                                    modifier = Modifier.padding(12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Icon(
                                        Icons.Default.ErrorOutline,
                                        contentDescription = null,
                                        tint = StatusFail,
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Text(
                                        uploadError ?: "",
                                        fontSize = 12.sp,
                                        color = StatusFail,
                                        lineHeight = 16.sp
                                    )
                                }
                            }
                        }

                        // Start Analysis Button
                        Button(
                            onClick = { handleStartAnalysis() },
                            enabled = canProceed && !isUploading,
                            shape = RoundedCornerShape(14.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = NavyPrimary,
                                disabledContainerColor = Color(0xFFD1D5DB)
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(52.dp),
                        ) {
                            if (isUploading) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(20.dp),
                                    color = Color.White,
                                    strokeWidth = 2.5.dp
                                )
                                Spacer(modifier = Modifier.width(10.dp))
                                Text(
                                    "Uploading Evidence to Engine...",
                                    fontSize = 14.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White
                                )
                            } else {
                                Icon(Icons.Default.QrCodeScanner, contentDescription = null, modifier = Modifier.size(20.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                val buttonText = if (showProduct2Section && p2Count > 0) {
                                    "Audit 2 Products ($totalImageCount Photos)"
                                } else if (totalImageCount > 1) {
                                    "Audit $totalImageCount Commodity Photos"
                                } else {
                                    "Audit Commodity Compliance"
                                }
                                Text(
                                    buttonText,
                                    fontSize = 14.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White
                                )
                            }
                        }
                    }
                }
                Spacer(modifier = Modifier.height(110.dp))
            }
        }
    }
}

@Composable
private fun InteractiveImageSlot(
    state: PanelImageState,
    height: Dp = 115.dp,
    onPickImage: () -> Unit,
    onDeleteImage: () -> Unit,
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.fillMaxWidth()
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(height)
        ) {
            if (state.hasImage) {
                // Show Real Image Preview
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color(0xFFF1F5F9))
                        .border(1.5.dp, IndiaGreen, RoundedCornerShape(12.dp))
                ) {
                    if (state.uri != null) {
                        AsyncImage(
                            model = state.uri,
                            contentDescription = state.label,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize()
                        )
                    } else if (state.bitmap != null) {
                        Image(
                            bitmap = state.bitmap.asImageBitmap(),
                            contentDescription = state.label,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize()
                        )
                    }

                    // Remove button (Top Right)
                    Surface(
                        shape = CircleShape,
                        color = Color.Black.copy(alpha = 0.65f),
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .padding(4.dp)
                            .size(22.dp)
                            .clickable { onDeleteImage() }
                    ) {
                        Icon(
                            Icons.Default.Close,
                            contentDescription = "Remove photo",
                            tint = Color.White,
                            modifier = Modifier
                                .padding(4.dp)
                                .size(14.dp)
                        )
                    }

                    // Quality Badge (Bottom)
                    Surface(
                        color = IndiaGreen,
                        shape = RoundedCornerShape(bottomStart = 10.dp, bottomEnd = 10.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .align(Alignment.BottomCenter)
                    ) {
                        Row(
                            modifier = Modifier.padding(vertical = 2.dp),
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                Icons.Default.CheckCircle,
                                contentDescription = null,
                                tint = Color.White,
                                modifier = Modifier.size(10.dp)
                            )
                            Spacer(modifier = Modifier.width(3.dp))
                            Text(
                                "Ready",
                                fontSize = 9.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                        }
                    }
                }
            } else {
                // Dashed placeholder slot
                val stroke = Stroke(
                    width = 2.5f,
                    pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 10f), 0f)
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .drawBehind {
                            drawRoundRect(
                                color = Color(0xFFCBD5E1),
                                style = stroke,
                                cornerRadius = androidx.compose.ui.geometry.CornerRadius(12.dp.toPx())
                            )
                        }
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color(0xFFF8FAFC))
                        .clickable { onPickImage() },
                    contentAlignment = Alignment.Center
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center,
                        modifier = Modifier.padding(4.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(34.dp)
                                .background(NavyContainer, CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                Icons.Default.AddAPhoto,
                                contentDescription = null,
                                tint = NavyPrimary,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            if (state.isOptional) "Optional" else "Required",
                            fontSize = 9.5.sp,
                            color = if (state.isOptional) TextTertiary else IndiaGreen,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(6.dp))
        Text(
            text = state.label,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            color = NavyPrimary,
            textAlign = TextAlign.Center,
            maxLines = 2,
            lineHeight = 13.sp
        )
    }
}

// ── Image Conversion Helpers ──

private fun uriToFile(context: Context, uri: Uri, fileNamePrefix: String): File? {
    return try {
        val inputStream = context.contentResolver.openInputStream(uri) ?: return null
        val file = File(context.cacheDir, "${fileNamePrefix}_${System.currentTimeMillis()}.jpg")
        val outputStream = FileOutputStream(file)
        inputStream.use { input ->
            outputStream.use { output ->
                input.copyTo(output)
            }
        }
        file
    } catch (e: Exception) {
        null
    }
}

private fun bitmapToFile(context: Context, bitmap: Bitmap, fileNamePrefix: String): File? {
    return try {
        val file = File(context.cacheDir, "${fileNamePrefix}_${System.currentTimeMillis()}.jpg")
        val outputStream = FileOutputStream(file)
        outputStream.use { output ->
            bitmap.compress(Bitmap.CompressFormat.JPEG, 92, output)
        }
        file
    } catch (e: Exception) {
        null
    }
}


