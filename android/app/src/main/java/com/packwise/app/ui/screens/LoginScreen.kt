package com.packwise.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Login
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material.icons.outlined.Error
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.packwise.app.ui.theme.*
import com.packwise.app.data.MockData
import com.packwise.app.data.OfficerRole
@Composable
fun LoginScreen(
    onLoginSuccess: () -> Unit = {},
) {
    var officerId by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.White)
            .padding(horizontal = 32.dp)
            .verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Spacer(modifier = Modifier.height(80.dp))

        // Logo Block
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            androidx.compose.foundation.Image(
                painter = androidx.compose.ui.res.painterResource(id = com.packwise.app.R.drawable.emblem_logo),
                contentDescription = "App Logo",
                modifier = Modifier.height(72.dp).fillMaxWidth(),
                contentScale = androidx.compose.ui.layout.ContentScale.Fit
            )
            Spacer(modifier = Modifier.height(16.dp))
            Text(
                text = "niyamak",
                fontFamily = SamarkanFontFamily,
                fontSize = 42.sp,
                color = NavyPrimary,
            )
        }

        Spacer(modifier = Modifier.height(16.dp))

        Text(
            text = "An all-access experience",
            fontSize = 18.sp,
            fontWeight = FontWeight.Medium,
            color = Color(0xFF1E293B),
            textAlign = TextAlign.Center,
        )

        Spacer(modifier = Modifier.height(48.dp))

        // Username Field
        TextField(
            value = officerId,
            onValueChange = { officerId = it.uppercase() },
            placeholder = {
                Text("Username", color = Color(0xFF94A3B8), fontSize = 14.sp)
            },
            leadingIcon = {
                Icon(
                    androidx.compose.material.icons.Icons.Default.Person,
                    contentDescription = null,
                    tint = Color(0xFF64748B),
                    modifier = Modifier.size(20.dp)
                )
            },
            modifier = Modifier.fillMaxWidth().height(56.dp),
            shape = RoundedCornerShape(50.dp),
            colors = TextFieldDefaults.colors(
                unfocusedContainerColor = Color(0xFFF1F5F9),
                focusedContainerColor = Color(0xFFF1F5F9),
                unfocusedIndicatorColor = Color.Transparent,
                focusedIndicatorColor = Color.Transparent,
                focusedTextColor = Color(0xFF1E293B),
                unfocusedTextColor = Color(0xFF1E293B)
            ),
            singleLine = true,
        )

        Spacer(modifier = Modifier.height(20.dp))

        // Password Field
        TextField(
            value = password,
            onValueChange = { password = it },
            placeholder = {
                Text("Password", color = Color(0xFF94A3B8), fontSize = 14.sp)
            },
            leadingIcon = {
                Icon(
                    androidx.compose.material.icons.Icons.Default.Lock,
                    contentDescription = null,
                    tint = Color(0xFF64748B),
                    modifier = Modifier.size(20.dp)
                )
            },
            visualTransformation = PasswordVisualTransformation(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
            modifier = Modifier.fillMaxWidth().height(56.dp),
            shape = RoundedCornerShape(50.dp),
            colors = TextFieldDefaults.colors(
                unfocusedContainerColor = Color(0xFFF1F5F9),
                focusedContainerColor = Color(0xFFF1F5F9),
                unfocusedIndicatorColor = Color.Transparent,
                focusedIndicatorColor = Color.Transparent,
                focusedTextColor = Color(0xFF1E293B),
                unfocusedTextColor = Color(0xFF1E293B)
            ),
            singleLine = true,
        )

        Spacer(modifier = Modifier.height(16.dp))

        // Forgot password
        Text(
            text = "Forgot password",
            fontSize = 13.sp,
            fontWeight = FontWeight.SemiBold,
            color = Color(0xFF1E293B),
            modifier = Modifier.align(Alignment.End).padding(end = 8.dp)
        )

        Spacer(modifier = Modifier.height(32.dp))

        // Error message if any
        if (errorMessage != null) {
            Text(
                text = errorMessage!!,
                color = Color.Red,
                fontSize = 12.sp,
                modifier = Modifier.padding(bottom = 16.dp)
            )
        }

        // Login Button
        Button(
            onClick = {
                if (officerId.isBlank() || password.isBlank()) {
                    errorMessage = "Please enter both Username and password."
                } else {
                    MockData.currentOfficer = MockData.currentOfficer.copy(role = OfficerRole.INSPECTOR, officerId = officerId)
                    onLoginSuccess()
                }
            },
            shape = RoundedCornerShape(50.dp),
            colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
            modifier = Modifier.fillMaxWidth().height(56.dp)
        ) {
            Text(
                text = "LOGIN",
                fontSize = 16.sp,
                fontWeight = FontWeight.Bold,
                color = Color.White
            )
        }

        Spacer(modifier = Modifier.height(14.dp))

        // Demo Fill Button (Auto-fill INSPEC and demo)
        OutlinedButton(
            onClick = {
                officerId = "INSPEC"
                password = "demo"
                errorMessage = null
            },
            shape = RoundedCornerShape(50.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFFD97706)),
            colors = ButtonDefaults.outlinedButtonColors(
                containerColor = Color(0xFFFFFBEB),
                contentColor = Color(0xFF92400E)
            ),
            modifier = Modifier.fillMaxWidth().height(48.dp)
        ) {
            Icon(
                Icons.Default.AutoAwesome,
                contentDescription = null,
                tint = Color(0xFFD97706),
                modifier = Modifier.size(18.dp)
            )
            Spacer(modifier = Modifier.width(8.dp))
            Text(
                text = "DEMO FILL",
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold,
                color = Color(0xFF92400E)
            )
        }

        Spacer(modifier = Modifier.height(20.dp))

        // Sign Up text
        Row(
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Don't Have Niyamak Account ? ", fontSize = 12.sp, color = Color(0xFF64748B))
            Text("Sign Up", fontSize = 12.sp, color = Color(0xFF94A3B8))
        }

        Spacer(modifier = Modifier.height(32.dp))

    }
}
