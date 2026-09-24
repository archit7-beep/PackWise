package com.packwise.app.ui.screens

import androidx.lifecycle.ViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

class CameraViewModel : ViewModel() {
    private val _isPermissionGranted = MutableStateFlow(false)
    val isPermissionGranted: StateFlow<Boolean> = _isPermissionGranted.asStateFlow()

    private val _isCapturing = MutableStateFlow(false)
    val isCapturing: StateFlow<Boolean> = _isCapturing.asStateFlow()

    fun updatePermissionState(granted: Boolean) {
        _isPermissionGranted.value = granted
    }

    fun onCaptureStarted() {
        _isCapturing.value = true
    }

    fun onCaptureFinished() {
        _isCapturing.value = false
    }
}
