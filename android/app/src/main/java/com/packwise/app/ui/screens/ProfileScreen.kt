package com.packwise.app.ui.screens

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
    val profile = MockData.currentOfficer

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

        // Group 1: Registration & Licences
        SettingsSection(title = "Registration & Licences") {
            SettingsRow(icon = Icons.Outlined.Assignment, label = "Application Status", onClick = {})
            HorizontalDivider(color = CardBorder, modifier = Modifier.padding(start = 56.dp))
            SettingsRow(icon = Icons.Outlined.VerifiedUser, label = "Metrology Approvals", onClick = {})
            HorizontalDivider(color = CardBorder, modifier = Modifier.padding(start = 56.dp))
            SettingsRow(icon = Icons.Outlined.Badge, label = "My Certificates", onClick = {})
        }

        // Group 2: Device Management
        SettingsSection(title = "Device Management") {
            SettingsRow(icon = Icons.Outlined.Smartphone, label = "Registered Verification Devices", onClick = {})
            HorizontalDivider(color = CardBorder, modifier = Modifier.padding(start = 56.dp))
            SettingsRow(icon = Icons.Outlined.History, label = "Calibration History", onClick = {})
        }

        // Group 3: Help & Support
        SettingsSection(title = "Help & Support") {
            SettingsRow(icon = Icons.Outlined.Phone, label = "National Consumer Helpline", onClick = {})
            HorizontalDivider(color = CardBorder, modifier = Modifier.padding(start = 56.dp))
            SettingsRow(icon = Icons.Outlined.Message, label = "App Feedback", onClick = {})
            HorizontalDivider(color = CardBorder, modifier = Modifier.padding(start = 56.dp))
            SettingsRow(icon = Icons.Outlined.Logout, label = "Log Out", onClick = onSignOut)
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
        Icon(Icons.Default.ChevronRight, contentDescription = null, tint = TextMuted, modifier = Modifier.size(20.dp))
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun EditProfileView(onBack: () -> Unit) {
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
        Button(
            onClick = { /* Change photo */ },
            shape = RoundedCornerShape(50.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFFFF2DC), contentColor = NavyPrimary)
        ) {
            Icon(Icons.Outlined.Image, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(8.dp))
            Text("Change photo", fontWeight = FontWeight.SemiBold)
        }

        Spacer(modifier = Modifier.height(32.dp))

        // Form Fields
        Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            EditField(label = "First Name", value = firstName, onValueChange = { firstName = it }, labelColor = Color(0xFFFFF2DC))
            
            val slateLabel = Color(0xFF475569)
            EditField(label = "Last Name", value = lastName, onValueChange = { lastName = it }, labelColor = slateLabel)
            EditField(label = "Emails", value = email, onValueChange = { email = it }, labelColor = slateLabel)
            EditField(
                label = "Location", 
                value = location, 
                onValueChange = { location = it },
                labelColor = slateLabel,
                trailingIcon = Icons.Outlined.MyLocation
            )
        }
        
        Spacer(modifier = Modifier.height(40.dp))
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun EditField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    labelColor: Color = Color(0xFF1A1A1A),
    trailingIcon: ImageVector? = null
) {
    Column {
        Text(
            text = label,
            fontSize = 14.sp,
            fontWeight = FontWeight.Medium,
            color = labelColor,
            modifier = Modifier.padding(bottom = 8.dp)
        )
        OutlinedTextField(
            value = value,
            onValueChange = onValueChange,
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(12.dp),
            colors = TextFieldDefaults.colors(
                unfocusedContainerColor = White,
                focusedContainerColor = White,
                unfocusedIndicatorColor = Color(0xFFE5E5E5), // Faint border
                focusedIndicatorColor = NavyPrimary
            ),
            trailingIcon = {
                if (trailingIcon != null) {
                    Icon(trailingIcon, contentDescription = null, tint = Color(0xFF475569)) // Soft slate tone
                }
            }
        )
    }
}
