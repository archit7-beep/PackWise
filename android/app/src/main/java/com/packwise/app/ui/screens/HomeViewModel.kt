package com.packwise.app.ui.screens

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.packwise.app.data.InspectionItem
import com.packwise.app.data.InspectionRepository
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

class HomeViewModel : ViewModel() {
    val recentInspections: StateFlow<List<InspectionItem>> = InspectionRepository.inspections
    val isLoading: StateFlow<Boolean> = InspectionRepository.isPreloading
    val serverStatus = InspectionRepository.serverSyncStatus

    init {
        refresh()
    }

    fun refresh() {
        viewModelScope.launch {
            InspectionRepository.fetchAllInspections()
        }
    }
}

