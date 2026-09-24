package com.packwise.app.ui.screens

import androidx.lifecycle.ViewModel
import com.packwise.app.data.InspectionItem
import com.packwise.app.data.MockData
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

class HomeViewModel : ViewModel() {
    private val _recentInspections = MutableStateFlow<List<InspectionItem>>(emptyList())
    val recentInspections: StateFlow<List<InspectionItem>> = _recentInspections.asStateFlow()

    init {
        loadRecentInspections()
    }

    private fun loadRecentInspections() {
        // Mock loading from repository (no DB to avoid backend setup)
        _recentInspections.value = MockData.recentInspections
    }
}
