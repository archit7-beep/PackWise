package com.packwise.app.ui.screens

import android.widget.Toast
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.data.MockData
import com.packwise.app.ui.components.NiyamakAppHeader
import com.packwise.app.ui.components.NiyamakBackgroundLayout
import com.packwise.app.ui.components.ProfileAvatar
import com.packwise.app.ui.theme.*

// Pastel theme extensions if not defined
private val LightGrayBg = Color(0xFFF7F7F7)
private val TextDark = Color(0xFF1A1A1A)
private val TextMuted = Color(0xFF757575)
private val BlueAccent = Color(0xFF0052CC)
private val CardBorder = Color(0xFFE5E5E5)

@Composable
fun ProfileScreen(
    onSignOut: () -> Unit = {},
    onBack: () -> Unit = {},
) {
    var isEditingProfile by remember { mutableStateOf(false) }

    NiyamakBackgroundLayout(topColor = NavyPrimary, bottomColor = Color(0xFFFFF2DC)) {
        Column(modifier = Modifier.fillMaxSize()) {
            // Header
            if (!isEditingProfile) {
                NiyamakAppHeader(
                    title = "Settings",
                    onBack = null,
                    showAvatar = true
                )
            }

            if (isEditingProfile) {
                EditProfileView(onBack = { isEditingProfile = false })
            } else {
                MainSettingsView(
                    onEditProfile = { isEditingProfile = true },
                    onSignOut = onSignOut
                )
            }
        }
    }
}

@Composable
private fun MainSettingsView(
    onEditProfile: () -> Unit,
    onSignOut: () -> Unit
) {
    val context = LocalContext.current
    val profile = MockData.currentOfficer

    fun showComingSoon(feature: String) {
        Toast.makeText(context, "$feature is coming soon in the upcoming update", Toast.LENGTH_SHORT).show()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(24.dp)
    ) {
        // Top Profile Card
        Card(
            shape = RoundedCornerShape(16.dp),
            colors = CardDefaults.cardColors(containerColor = White),
            elevation = CardDefaults.cardElevation(0.dp)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                ProfileAvatar(name = profile.fullName, role = profile.role, size = 56.dp)
                Spacer(modifier = Modifier.width(16.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = profile.fullName,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextDark
                    )
                    Text(
                        text = profile.email ?: "No email set",
                        fontSize = 13.sp,
                        color = TextMuted
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.clickable { onEditProfile() }
                    ) {
                        Icon(Icons.Outlined.Edit, contentDescription = null, tint = BlueAccent, modifier = Modifier.size(14.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Edit Profile", fontSize = 13.sp, color = BlueAccent, fontWeight = FontWeight.Medium)
                    }
                }
            }
        }

        val context = LocalContext.current
        var showServerDialog by remember { mutableStateOf(false) }
        var currentServerUrl by remember { mutableStateOf(com.packwise.app.network.ApiClient.getBaseUrl()) }

        // Server Endpoint Configuration Dialog
        if (showServerDialog) {
            var tempUrlInput by remember { mutableStateOf(com.packwise.app.network.ApiClient.getBaseUrl()) }
            AlertDialog(
                onDismissRequest = { showServerDialog = false },
                title = {
                    Text(
                        "Cloud API & Server Endpoint",
                        fontWeight = FontWeight.Bold,
                        color = NavyPrimary,
                        fontSize = 17.sp
                    )
                },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(
                            "Configure the live AWS server / Cloudflare tunnel API endpoint for PackWise neural backend.",
                            fontSize = 12.5.sp,
                            color = TextMuted,
                            lineHeight = 16.sp
                        )
                        OutlinedTextField(
                            value = tempUrlInput,
                            onValueChange = { tempUrlInput = it },
                            label = { Text("API Base URL") },
                            placeholder = { Text("https://packwise5.netlify.app/") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(10.dp)
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            OutlinedButton(
                                onClick = { tempUrlInput = "https://packwise5.netlify.app/" },
                                modifier = Modifier.weight(1f),
                                contentPadding = PaddingValues(horizontal = 4.dp, vertical = 2.dp)
                            ) {
                                Text("Netlify Edge", fontSize = 11.sp, maxLines = 1)
                            }
                            OutlinedButton(
                                onClick = { tempUrlInput = "https://api.packwise.dpdns.org/" },
                                modifier = Modifier.weight(1f),
                                contentPadding = PaddingValues(horizontal = 4.dp, vertical = 2.dp)
                            ) {
                                Text("Cloudflare", fontSize = 11.sp, maxLines = 1)
                            }
                        }
                    }
                },
                confirmButton = {
                    Button(
                        onClick = {
                            val trimmed = tempUrlInput.trim()
                            if (trimmed.isNotBlank()) {
                                com.packwise.app.network.ApiClient.updateBaseUrl(trimmed)
                                currentServerUrl = com.packwise.app.network.ApiClient.getBaseUrl()
                                showServerDialog = false
                                Toast.makeText(context, "Server URL updated to: $trimmed", Toast.LENGTH_SHORT).show()
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary)
                    ) {
                        Text("Save & Apply")
                    }
                },
                dismissButton = {
                    TextButton(onClick = { showServerDialog = false }) {
                        Text("Cancel", color = TextMuted)
                    }
                },
                shape = RoundedCornerShape(16.dp),
                containerColor = White
            )
        }

        // Group 1: Registration & Licences
        SettingsSection(title = "Registration & Licences") {
            SettingsRow(icon = Icons.Outlined.Assignment, label = "Application Status", isComingSoon = true, onClick = { showComingSoon("Application Status") })
            HorizontalDivider(color = CardBorder, modifier = Modifier.padding(start = 56.dp))
            SettingsRow(icon = Icons.Outlined.VerifiedUser, label = "Metrology Approvals", isComingSoon = true, onClick = { showComingSoon("Metrology Approvals") })
            HorizontalDivider(color = CardBorder, modifier = Modifier.padding(start = 56.dp))
            SettingsRow(icon = Icons.Outlined.Badge, label = "My Certificates", isComingSoon = true, onClick = { showComingSoon("My Certificates") })
        }

        // Group 2: Cloud API & Server Connection
        SettingsSection(title = "Cloud API & Backend Server") {
            SettingsRow(
                icon = Icons.Outlined.Cloud,
                label = "AWS Server / Cloudflare Endpoint",
                isComingSoon = false,
                onClick = { showServerDialog = true }
            )
            HorizontalDivider(color = CardBorder, modifier = Modifier.padding(start = 56.dp))
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(Icons.Outlined.Dns, contentDescription = null, tint = BlueAccent, modifier = Modifier.size(20.dp))
                Spacer(modifier = Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text("Active API Endpoint", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = TextMuted)
                    Text(
                        text = currentServerUrl,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = NavyPrimary,
                        maxLines = 1
                    )
                }
                Surface(
                    color = Color(0xFFECFDF5),
                    shape = RoundedCornerShape(100.dp),
                    border = BorderStroke(1.dp, Color(0xFF10B981))
                ) {
                    Text("Connected", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = Color(0xFF059669), modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp))
                }
            }
        }

        // Group 3: Device Management
        SettingsSection(title = "Device Management") {
            SettingsRow(icon = Icons.Outlined.Smartphone, label = "Registered Verification Devices", isComingSoon = true, onClick = { showComingSoon("Registered Verification Devices") })
            HorizontalDivider(color = CardBorder, modifier = Modifier.padding(start = 56.dp))
            SettingsRow(icon = Icons.Outlined.History, label = "Calibration History", isComingSoon = true, onClick = { showComingSoon("Calibration History") })
        }

        // Group 4: Help & Support
        SettingsSection(title = "Help & Support") {
            SettingsRow(icon = Icons.Outlined.Phone, label = "Helpline", isComingSoon = true, onClick = { showComingSoon("Helpline") })
            HorizontalDivider(color = CardBorder, modifier = Modifier.padding(start = 56.dp))
            SettingsRow(icon = Icons.Outlined.Message, label = "App Feedback", isComingSoon = true, onClick = { showComingSoon("App Feedback") })
            HorizontalDivider(color = CardBorder, modifier = Modifier.padding(start = 56.dp))
            SettingsRow(icon = Icons.Outlined.Logout, label = "Log Out", isComingSoon = false, onClick = onSignOut)
        }
        
        Spacer(modifier = Modifier.height(40.dp))
    }
}

@Composable
private fun SettingsSection(
    title: String,
    content: @Composable ColumnScope.() -> Unit
) {
    Column {
        Text(
            text = title,
            fontSize = 14.sp,
            fontWeight = FontWeight.Medium,
            color = TextMuted,
            modifier = Modifier.padding(start = 8.dp, bottom = 8.dp)
        )
        Card(
            shape = RoundedCornerShape(16.dp),
            colors = CardDefaults.cardColors(containerColor = White),
            elevation = CardDefaults.cardElevation(0.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column {
                content()
            }
        }
    }
}

@Composable
private fun SettingsRow(
    icon: ImageVector,
    label: String,
    isComingSoon: Boolean = false,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(icon, contentDescription = null, tint = TextDark, modifier = Modifier.size(24.dp))
        Spacer(modifier = Modifier.width(16.dp))
        Text(label, fontSize = 15.sp, color = TextDark, modifier = Modifier.weight(1f))
        if (isComingSoon) {
            Surface(
                color = Saffron.copy(alpha = 0.12f),
                shape = RoundedCornerShape(100.dp),
                border = BorderStroke(1.dp, Saffron.copy(alpha = 0.35f)),
                modifier = Modifier.padding(end = 8.dp)
            ) {
                Text(
                    "Coming Soon",
                    fontSize = 10.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = Saffron,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.5.dp)
                )
            }
        }
        Icon(Icons.Default.ChevronRight, contentDescription = null, tint = TextMuted, modifier = Modifier.size(20.dp))
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun EditProfileView(onBack: () -> Unit) {
    val context = LocalContext.current
    val profile = MockData.currentOfficer

    var firstName by remember { mutableStateOf(profile.fullName.split(" ").firstOrNull() ?: "") }
    var lastName by remember { mutableStateOf(profile.fullName.split(" ").drop(1).joinToString(" ")) }
    var email by remember { mutableStateOf(profile.email ?: "") }
    var location by remember { mutableStateOf(profile.zone) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Spacer(modifier = Modifier.height(12.dp))
        
        // Custom Header for Edit Profile
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = White),
            elevation = CardDefaults.cardElevation(defaultElevation = 8.dp)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(64.dp)
                    .padding(horizontal = 16.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onBack, modifier = Modifier.size(32.dp)) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = "Back",
                        tint = NavyPrimary,
                    )
                }
                Spacer(modifier = Modifier.width(16.dp))
                Text("Edit Profile", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = NavyPrimary)
            }
        }

        Spacer(modifier = Modifier.height(32.dp))

        // Big Avatar with border
        Box(
            modifier = Modifier
                .size(108.dp)
                .background(Color.White, androidx.compose.foundation.shape.CircleShape)
                .border(4.dp, Color.Black, androidx.compose.foundation.shape.CircleShape),
            contentAlignment = Alignment.Center
        ) {
            ProfileAvatar(name = profile.fullName, role = profile.role, size = 100.dp, backgroundColor = NavyPrimary, textColor = White)
        }
        
        Spacer(modifier = Modifier.height(16.dp))
        
        // Change Photo Button
        TextButton(onClick = { Toast.makeText(context, "Photo upload coming soon in the next update", Toast.LENGTH_SHORT).show() }) {
            Text("Change Photo", color = BlueAccent, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
        }

        Spacer(modifier = Modifier.height(24.dp))

        // Form Fields
        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            OutlinedTextField(
                value = firstName,
                onValueChange = { firstName = it },
                label = { Text("First Name") },
                modifier = Modifier.fillMaxWidth(),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = NavyPrimary,
                    unfocusedBorderColor = CardBorder,
                    focusedContainerColor = White,
                    unfocusedContainerColor = White
                ),
                shape = RoundedCornerShape(12.dp)
            )

            OutlinedTextField(
                value = lastName,
                onValueChange = { lastName = it },
                label = { Text("Last Name") },
                modifier = Modifier.fillMaxWidth(),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = NavyPrimary,
                    unfocusedBorderColor = CardBorder,
                    focusedContainerColor = White,
                    unfocusedContainerColor = White
                ),
                shape = RoundedCornerShape(12.dp)
            )

            OutlinedTextField(
                value = email,
                onValueChange = { email = it },
                label = { Text("Email Address") },
                modifier = Modifier.fillMaxWidth(),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = NavyPrimary,
                    unfocusedBorderColor = CardBorder,
                    focusedContainerColor = White,
                    unfocusedContainerColor = White
                ),
                shape = RoundedCornerShape(12.dp)
            )

            OutlinedTextField(
                value = location,
                onValueChange = { location = it },
                label = { Text("Assigned Zone / Jurisdiction") },
                modifier = Modifier.fillMaxWidth(),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = NavyPrimary,
                    unfocusedBorderColor = CardBorder,
                    focusedContainerColor = White,
                    unfocusedContainerColor = White
                ),
                shape = RoundedCornerShape(12.dp)
            )
        }

        Spacer(modifier = Modifier.height(32.dp))

        // Save Button
        Button(
            onClick = {
                Toast.makeText(context, "Profile updated successfully", Toast.LENGTH_SHORT).show()
                onBack()
            },
            colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp)
        ) {
            Text("Save Changes", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = White)
        }
        
        Spacer(modifier = Modifier.height(40.dp))
    }
}
