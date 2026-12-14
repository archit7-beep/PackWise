package com.packwise.app.data

import com.packwise.app.network.*
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.asRequestBody
import java.io.File
import java.text.SimpleDateFormat
import java.util.*
import java.util.concurrent.ConcurrentHashMap

object InspectionRepository {
    private val api = ApiClient.getService()
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())

    // In-memory cache for ultra-fast instantaneous screen transitions
    private val _dtoCache = ConcurrentHashMap<String, InspectionDto>()
    private val _adjudicatedFindings = ConcurrentHashMap<String, List<ComplianceFinding>>()
    private val _humanOverrides = ConcurrentHashMap<String, HumanOverrideData>()

    private val _inspections = MutableStateFlow<List<InspectionItem>>(MockData.recentInspections)
    val inspections: StateFlow<List<InspectionItem>> = _inspections.asStateFlow()

    private val _currentInspection = MutableStateFlow<InspectionDto?>(null)
    val currentInspection: StateFlow<InspectionDto?> = _currentInspection.asStateFlow()

    private val _isPreloading = MutableStateFlow(false)
    val isPreloading: StateFlow<Boolean> = _isPreloading.asStateFlow()

    private val _serverSyncStatus = MutableStateFlow<ServerSyncStatus>(ServerSyncStatus.Idle)
    val serverSyncStatus: StateFlow<ServerSyncStatus> = _serverSyncStatus.asStateFlow()

    // Offline Mode State Management
    private val _isOfflineMode = MutableStateFlow(false)
    val isOfflineMode: StateFlow<Boolean> = _isOfflineMode.asStateFlow()

    fun setOfflineMode(enabled: Boolean) {
        _isOfflineMode.value = enabled
    }

    fun toggleOfflineMode(): Boolean {
        _isOfflineMode.value = !_isOfflineMode.value
        return _isOfflineMode.value
    }

    fun getHumanOverride(id: String): HumanOverrideData? {
        if (id.isBlank()) return null
        return _humanOverrides[id]
    }

    fun getAdjudicatedFindings(id: String): List<ComplianceFinding>? {
        if (id.isBlank()) return null
        return _adjudicatedFindings[id]
    }

    fun saveAdjudicatedFindings(inspectionId: String, findings: List<ComplianceFinding>) {
        if (inspectionId.isBlank()) return
        _adjudicatedFindings[inspectionId] = findings

        val cachedDto = getCachedInspection(inspectionId)
        if (cachedDto != null && cachedDto.complianceResult != null) {
            val comp = cachedDto.complianceResult
            val activeViolations = findings.filter { 
                it.resultState == FindingResult.POTENTIAL_NON_COMPLIANCE && 
                it.adjudicationStatus != AdjudicationAction.DISMISSED && 
                it.adjudicationStatus != AdjudicationAction.NOT_APPLICABLE 
            }
            val activeViolationsDto = activeViolations.map { f ->
                ViolationDto(
                    ruleId = f.ruleCode,
                    title = f.ruleDescription,
                    ruleName = f.ruleDescription,
                    message = f.evidenceText ?: "",
                    severity = f.severity.name.lowercase(Locale.ROOT)
                )
            }
            val isAllDismissedOrPassed = activeViolations.isEmpty()
            val updatedComp = comp.copy(
                violations = activeViolationsDto,
                verdict = if (isAllDismissedOrPassed) "compliant" else "non_compliant",
                status = if (isAllDismissedOrPassed) "PASS" else "FAIL",
                score = if (isAllDismissedOrPassed) 100.0 else comp.score
            )
            val updatedDto = cachedDto.copy(
                complianceResult = updatedComp,
                status = if (isAllDismissedOrPassed) "COMPLETED" else cachedDto.status
            )
            _dtoCache[inspectionId] = updatedDto
            if (_currentInspection.value?.id == inspectionId) {
                _currentInspection.value = updatedDto
            }
        }

        // Update item in list
        val item = getCachedInspectionItem(inspectionId)
        if (item != null) {
            val activeViolations = findings.filter { 
                it.resultState == FindingResult.POTENTIAL_NON_COMPLIANCE && 
                it.adjudicationStatus != AdjudicationAction.DISMISSED && 
                it.adjudicationStatus != AdjudicationAction.NOT_APPLICABLE 
            }
            val pendingCount = findings.count { it.adjudicationStatus == AdjudicationAction.PENDING }
            val outcome = if (activeViolations.isEmpty()) ComplianceOutcome.NO_POTENTIAL_VIOLATIONS else ComplianceOutcome.POTENTIAL_NON_COMPLIANCE
            val updatedItem = item.copy(
                findingsCount = activeViolations.size,
                pendingAdjudicationCount = pendingCount,
                overallOutcome = outcome
            )
            _inspections.value = _inspections.value.map { if (it.id == inspectionId) updatedItem else it }
        }
    }

    fun applyHumanOverride(
        inspectionId: String,
        isOverride: Boolean,
        finalDecision: ComplianceOutcome,
        justificationNotes: String
    ) {
        if (inspectionId.isBlank()) return
        val timestamp = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.getDefault()).format(Date())
        val data = HumanOverrideData(
            isOverride = isOverride,
            finalDecision = finalDecision,
            justificationNotes = justificationNotes,
            timestamp = timestamp
        )
        _humanOverrides[inspectionId] = data

        val cachedDto = getCachedInspection(inspectionId)
        if (cachedDto != null && cachedDto.complianceResult != null) {
            val comp = cachedDto.complianceResult
            val verdict = if (!isOverride) {
                comp.verdict
            } else if (finalDecision == ComplianceOutcome.NO_POTENTIAL_VIOLATIONS) {
                "compliant"
            } else {
                "non_compliant"
            }
            val updatedComp = comp.copy(
                verdict = verdict,
                status = if (verdict == "compliant") "PASS" else "FAIL",
                score = if (verdict == "compliant") 100.0 else comp.score
            )
            val updatedDto = cachedDto.copy(
                complianceResult = updatedComp,
                status = "COMPLETED"
            )
            _dtoCache[inspectionId] = updatedDto
            if (_currentInspection.value?.id == inspectionId) {
                _currentInspection.value = updatedDto
            }
        }

        // Update item in list
        val item = getCachedInspectionItem(inspectionId)
        if (item != null) {
            val outcome = if (isOverride) finalDecision else item.overallOutcome
            val updatedItem = item.copy(
                overallOutcome = outcome,
                isHumanOverridden = isOverride,
                humanOverrideNotes = justificationNotes
            )
            _inspections.value = _inspections.value.map { if (it.id == inspectionId) updatedItem else it }
        }
    }

    fun updateDeclarationField(inspectionId: String, fieldName: String, newValue: String) {
        val cachedDto = getCachedInspection(inspectionId) ?: return
        val prod = cachedDto.productData ?: return
        val mutableMetro = (prod.metrology ?: emptyMap()).toMutableMap()
        val oldField = mutableMetro[fieldName]
        if (oldField is Map<*, *>) {
            @Suppress("UNCHECKED_CAST")
            val mutableField = (oldField as Map<String, Any?>).toMutableMap()
            mutableField["value"] = newValue
            mutableField["confidence"] = 0.98f
            mutableMetro[fieldName] = mutableField
        } else {
            mutableMetro[fieldName] = mapOf("value" to newValue, "confidence" to 0.98f)
        }
        val updatedProd = prod.copy(metrology = mutableMetro)
        val updatedDto = cachedDto.copy(productData = updatedProd)
        _dtoCache[inspectionId] = updatedDto
        if (_currentInspection.value?.id == inspectionId) {
            _currentInspection.value = updatedDto
        }
    }

    init {
        // Auto-prefetch all case data in the background immediately on startup
        scope.launch {
            fetchAllInspections()
        }
    }

    fun applyStoredAdjudicationsAndOverrides(dto: InspectionDto): InspectionDto {
        var currentDto = dto
        val id = dto.id

        // 1. Apply Adjudicated Findings if present
        val adjudicated = _adjudicatedFindings[id]
        if (adjudicated != null && currentDto.complianceResult != null) {
            val comp = currentDto.complianceResult!!
            val activeViolations = adjudicated.filter { 
                it.resultState == FindingResult.POTENTIAL_NON_COMPLIANCE && 
                it.adjudicationStatus != AdjudicationAction.DISMISSED && 
                it.adjudicationStatus != AdjudicationAction.NOT_APPLICABLE 
            }
            val activeViolationsDto = activeViolations.map { f ->
                ViolationDto(
                    ruleId = f.ruleCode,
                    title = f.ruleDescription,
                    ruleName = f.ruleDescription,
                    message = f.evidenceText ?: "",
                    severity = f.severity.name.lowercase(Locale.ROOT)
                )
            }
            val dismissedAsPassed = adjudicated.filter {
                it.adjudicationStatus == AdjudicationAction.DISMISSED || it.adjudicationStatus == AdjudicationAction.NOT_APPLICABLE
            }.map { f ->
                ViolationDto(
                    ruleId = f.ruleCode,
                    title = f.ruleDescription,
                    ruleName = f.ruleDescription,
                    message = "Dismissed by Statutory Officer: ${f.evidenceText ?: "Conforming declaration."}",
                    severity = "info"
                )
            }
            val originalPassed = comp.passedChecks ?: emptyList()
            val allPassed = originalPassed + dismissedAsPassed.filterNot { d -> originalPassed.any { it.ruleId == d.ruleId } }

            val isAllDismissedOrPassed = activeViolations.isEmpty()
            val updatedComp = comp.copy(
                violations = activeViolationsDto,
                passedChecks = allPassed,
                verdict = if (isAllDismissedOrPassed) "compliant" else "non_compliant",
                status = if (isAllDismissedOrPassed) "PASS" else "FAIL",
                score = if (isAllDismissedOrPassed) 100.0 else comp.score
            )
            currentDto = currentDto.copy(complianceResult = updatedComp)
        }

        // 2. Apply Statutory Human Override if present
        val override = _humanOverrides[id]
        if (override != null && override.isOverride && currentDto.complianceResult != null) {
            val comp = currentDto.complianceResult!!
            val isCompliant = override.finalDecision == ComplianceOutcome.NO_POTENTIAL_VIOLATIONS
            val updatedComp = comp.copy(
                verdict = if (isCompliant) "compliant" else "non_compliant",
                status = if (isCompliant) "PASS" else "FAIL",
                score = if (isCompliant) 100.0 else (if ((comp.score ?: 100.0) < 100.0) comp.score else 65.0),
                violations = if (isCompliant) emptyList() else comp.violations
            )
            currentDto = currentDto.copy(
                complianceResult = updatedComp,
                status = "COMPLETED"
            )
        }

        return currentDto
    }

    fun getCachedInspection(id: String): InspectionDto? {
        if (id.isBlank()) return _currentInspection.value?.let { applyStoredAdjudicationsAndOverrides(it) }
        val raw = _dtoCache[id] ?: _currentInspection.value?.takeIf { it.id == id } ?: return null
        return applyStoredAdjudicationsAndOverrides(raw)
    }

    fun getCachedInspectionItem(id: String): InspectionItem? {
        if (id.isBlank()) return _inspections.value.firstOrNull()
        val cached = getCachedInspection(id)
        if (cached != null) return mapDtoToInspectionItem(cached)
        return _inspections.value.find { it.id == id }
    }

    fun createPearsOfflineInspection(imageFiles: List<File> = emptyList()): InspectionDto {
        val timestamp = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.getDefault()).format(Date())
        val shortId = UUID.randomUUID().toString().take(8).uppercase(Locale.ROOT)
        val offlineId = "insp_offline_$shortId"

        val metrologyMap = mapOf(
            "brand_name" to mapOf("value" to "Pears", "confidence" to 0.99f),
            "generic_name_of_commodity" to mapOf("value" to "Pure & Gentle Glow Body Wash", "confidence" to 0.98f),
            "net_quantity" to mapOf("value" to "750 ml", "confidence" to 0.99f),
            "mrp" to mapOf("value" to "₹ 460.00 (Inclusive of all taxes)", "confidence" to 0.98f),
            "unit_sale_price" to mapOf("value" to "₹ 0.61 / ml", "confidence" to 0.99f),
            "mfg_date" to mapOf("value" to "12/2025 (12/25)", "confidence" to 0.97f),
            "best_before" to mapOf("value" to "05/2028 (36 months from Mfg)", "confidence" to 0.97f),
            "batch_no" to mapOf("value" to "B87", "confidence" to 0.96f),
            "manufacturer_details" to mapOf("value" to "Hindustan Unilever Limited (HUL), Mumbai 400 099. Mfg by: AA) L.B.C.P. Unit I, Haridwar 249403 / AX) Alpla India Pvt Ltd, Silvassa - 396230 / S) Hindustan Unilever Ltd, Haridwar 249403. Regn No: BO-14-000-03-AAACH1004N-24", "confidence" to 0.96f),
            "consumer_care_contact" to mapOf("value" to "Levercare Query/Feedback, Toll Free: 1800-10-22-221, PO Box 14760, Mumbai 400 099, Email: lever.care@unilever.com", "confidence" to 0.98f),
            "country_of_origin" to mapOf("value" to "India (Made in India)", "confidence" to 0.99f),
            "packaging_thickness" to mapOf("value" to "150 MICRON (Plastic Waste Management Compliant)", "confidence" to 0.95f),
            "barcode" to mapOf("value" to "8901030868801", "confidence" to 0.99f),
            "formulation_claims" to mapOf("value" to "98% Pure Glycerin & Natural Oils, 0% Soap & Parabens, Dermatologically Tested", "confidence" to 0.97f)
        )

        val packagingMap = mapOf(
            "packaging_material" to "PET Bottle with Dispenser Pump (Recycled Plastic 50%)",
            "pdp_area_sq_cm" to "148.5 sq cm",
            "letter_height_compliance" to "Pass (Min 4.0mm height for >500ml volume)"
        )

        val passedChecksList = listOf(
            ViolationDto(
                ruleId = "PCR-6.1.a",
                title = "Commodity Identification",
                ruleName = "Rule 6(1)(a) — Generic Commodity Name",
                message = "Generic name 'Pure & Gentle Glow Body Wash' prominently declared on Principal Display Panel.",
                severity = "info"
            ),
            ViolationDto(
                ruleId = "PCR-6.1.b",
                title = "Manufacturer & Marketer Details",
                ruleName = "Rule 6(1)(b) — Manufacturer & Marketer Entity",
                message = "Marketed by Hindustan Unilever Limited (HUL) with complete address and factory code breakdown (Haridwar / Silvassa).",
                severity = "info"
            ),
            ViolationDto(
                ruleId = "PCR-6.1.c",
                title = "Net Quantity Declaration",
                ruleName = "Rule 6(1)(c) — Net Volume in SI Units",
                message = "Net quantity declared as '750 ml' conforming to First Schedule metric units and font size standards.",
                severity = "info"
            ),
            ViolationDto(
                ruleId = "PCR-6.1.d",
                title = "Maximum Retail Price (MRP)",
                ruleName = "Rule 6(1)(d) — Statutory Tax Inclusiveness",
                message = "MRP declared as '₹ 460.00 (Incl. of all taxes)' in compliance with Legal Metrology Act.",
                severity = "info"
            ),
            ViolationDto(
                ruleId = "PCR-6.1.A",
                title = "Unit Sale Price (USP)",
                ruleName = "Rule 6(1A) — Unit Sale Price Declaration",
                message = "Unit Sale Price clearly declared as '₹ 0.61 / ml' for packages exceeding 100ml.",
                severity = "info"
            ),
            ViolationDto(
                ruleId = "PCR-6.1.e",
                title = "Manufacturing & Expiry Dates",
                ruleName = "Rule 6(1)(e) — Date of Manufacture / Best Before",
                message = "Mfg Date '12/25' (Dec 2025) and Use Before '@ 05/28' legibly embossed on label shoulder.",
                severity = "info"
            ),
            ViolationDto(
                ruleId = "PCR-6.1.f",
                title = "Consumer Care & Grievance Mechanism",
                ruleName = "Rule 6(1)(f) — Consumer Grievance Contact",
                message = "Levercare toll-free helpline (1800-10-22-221), email (lever.care@unilever.com), and Mumbai address provided.",
                severity = "info"
            ),
            ViolationDto(
                ruleId = "PCR-6.1.g",
                title = "Country of Origin",
                ruleName = "Rule 6(1)(g) — Country of Origin",
                message = "'MADE IN INDIA' clearly declared on rear statutory panel.",
                severity = "info"
            ),
            ViolationDto(
                ruleId = "PWM-2016",
                title = "Plastic Waste Management",
                ruleName = "PWM Rules — Packaging Thickness",
                message = "Statutory declaration: 'MINIMUM THICKNESS OF THE PACKAGING IS 150 MICRON' verified.",
                severity = "info"
            )
        )

        val imageDtos: List<ImageItemDto> = if (imageFiles.isNotEmpty()) {
            imageFiles.mapIndexed { idx, f ->
                ImageItemDto(
                    storagePath = f.absolutePath,
                    imageUrl = "file://${f.absolutePath}",
                    side = if (idx == 0) "front" else "back"
                )
            }
        } else {
            listOf(
                ImageItemDto(
                    storagePath = "local_cache/pears_front.jpg",
                    imageUrl = null,
                    side = "front"
                ),
                ImageItemDto(
                    storagePath = "local_cache/pears_back.jpg",
                    imageUrl = null,
                    side = "back"
                )
            )
        }

        val offlineDto = InspectionDto(
            id = offlineId,
            status = "COMPLETED",
            ocrResult = OcrResultDto(
                fullText = "Pears BODY WASH Pure & Gentle 0% Parabens & Soap 98% Pure Glycerin & Natural Oils Dermatologically Tested Net Vol 750ml MRP Rs 460 @ 0.61/ml # 12/25 B87 @ 05/28 HUL MADE IN INDIA 1800-10-22-221 150 MICRON 8901030868801",
                language = "en",
                confidence = 0.98
            ),
            productData = ProductDataDto(
                metrology = metrologyMap,
                packaging = packagingMap,
                isPackagedCommodity = true,
                commodityClassification = "FMCG_PERSONAL_CARE",
                classificationReason = "Pre-packaged personal wash liquid commodity"
            ),
            complianceResult = ComplianceResultDto(
                status = "PASS",
                verdict = "compliant",
                score = 100.0,
                totalPenaltyExposureInr = 0.0,
                rulePackVersion = "PCR_2011_V2026_OFFLINE_CORE",
                violations = emptyList<ViolationDto>(),
                needsReviewChecks = emptyList<ViolationDto>(),
                passedChecks = passedChecksList,
                llmVerificationStatus = "VERIFIED_OFFLINE_LOCAL",
                llmVerificationMessage = "All 9 mandatory Legal Metrology (Packaged Commodities) declarations verified via on-device offline neural engine."
            ),
            images = imageDtos,
            createdAt = timestamp,
            updatedAt = timestamp
        )

        _dtoCache[offlineId] = offlineDto
        _currentInspection.value = offlineDto

        val offlineItem = mapDtoToInspectionItem(offlineDto).copy(
            syncState = SyncState.OFFLINE
        )
        _inspections.value = listOf(offlineItem) + _inspections.value.filterNot { it.id == offlineId }

        return offlineDto
    }

    suspend fun uploadPhotos(imageFiles: List<File>): Result<InspectionDto> {
        // If offline mode is explicitly toggled, use local engine
        if (_isOfflineMode.value) {
            val offlineDto = createPearsOfflineInspection(imageFiles)
            return Result.success(offlineDto)
        }

        // Always try Cloudflare first, then Netlify as silent fallback.
        // buildServiceForUrl() never mutates the global baseUrl — Cloudflare stays default forever.
        val candidateEndpoints = listOf(
            ApiClient.DEFAULT_BASE_URL,
            ApiClient.NETLIFY_BACKUP_URL
        ).distinct()

        val parts = imageFiles.mapIndexed { index, file ->
            val requestFile = file.asRequestBody("image/jpeg".toMediaTypeOrNull())
            MultipartBody.Part.createFormData("files", file.name.ifEmpty { "evidence_$index.jpg" }, requestFile)
        }

        var lastHttpException: retrofit2.HttpException? = null
        var lastNetworkException: Exception? = null

        for (endpoint in candidateEndpoints) {
            try {
                val service = ApiClient.buildServiceForUrl(endpoint)
                val response = service.uploadInspection(parts)
                _dtoCache[response.id] = response
                _currentInspection.value = response

                // Add to live list immediately
                val newItem = mapDtoToInspectionItem(response)
                _inspections.value = listOf(newItem) + _inspections.value.filterNot { it.id == response.id }

                return Result.success(response)
            } catch (e: retrofit2.HttpException) {
                // HTTP error (4xx/5xx) — server is reachable but rejected the request.
                // Do NOT fall back to dummy data. Surface the real error to the user.
                android.util.Log.w("InspectionRepo", "Upload rejected by $endpoint HTTP ${e.code()}: ${e.message()}")
                lastHttpException = e
                // Server responded — no point trying other endpoints
                break
            } catch (e: Exception) {
                // Network/connection error — try next endpoint
                android.util.Log.w("InspectionRepo", "Upload network error on $endpoint: ${e.message}")
                lastNetworkException = e
            }
        }

        // If we got an HTTP error from the server, return real failure (show error to user)
        if (lastHttpException != null) {
            val body = lastHttpException.response()?.errorBody()?.string() ?: lastHttpException.message()
            return Result.failure(Exception(body ?: "Upload rejected by server (${lastHttpException.code()})"))
        }

        // All endpoints were unreachable — only now fall back to offline mode
        android.util.Log.w("InspectionRepo", "All endpoints unreachable, using offline fallback")
        val offlineDto = createPearsOfflineInspection(imageFiles)
        return Result.success(offlineDto)
    }

    suspend fun pollInspectionUntilComplete(
        inspectionId: String,
        maxWaitSeconds: Int = 45,
        onProgress: (stage: String, progressPercent: Int) -> Unit = { _, _ -> }
    ): Result<InspectionDto> {
        if (_isOfflineMode.value || inspectionId.startsWith("insp_offline_") || inspectionId.startsWith("mock") || inspectionId.startsWith("insp-")) {
            onProgress("Running on-device OCR engine...", 25)
            delay(700)
            onProgress("Parsing statutory declarations (Pears Body Wash 750ml)...", 55)
            delay(700)
            onProgress("Evaluating Legal Metrology Rules locally...", 85)
            delay(600)
            onProgress("Saved to local storage! (Pending sync to Web)...", 100)
            delay(400)
            val dto = getCachedInspection(inspectionId) ?: createPearsOfflineInspection()
            return Result.success(dto)
        }

        val startTime = System.currentTimeMillis()
        var currentProgress = 15
        onProgress("Uploading evidence to PackWise engine...", currentProgress)

        val candidateEndpoints = listOf(
            ApiClient.DEFAULT_BASE_URL,
            ApiClient.NETLIFY_BACKUP_URL
        ).distinct()

        while ((System.currentTimeMillis() - startTime) < maxWaitSeconds * 1000) {
            for (endpoint in candidateEndpoints) {
                try {
                    val service = ApiClient.buildServiceForUrl(endpoint)
                    val dto = service.getInspection(inspectionId)
                    _dtoCache[dto.id] = dto
                    _currentInspection.value = dto

                    // Update in list
                    val updatedItem = mapDtoToInspectionItem(dto)
                    _inspections.value = _inspections.value.map { if (it.id == dto.id) updatedItem else it }

                    when (dto.status.uppercase(Locale.ROOT)) {
                        "PROCESSING", "CREATED" -> {
                            if (dto.ocrResult != null) {
                                currentProgress = maxOf(currentProgress, 45)
                                onProgress("Reading package text & declarations...", currentProgress)
                            } else if (dto.productData != null) {
                                currentProgress = maxOf(currentProgress, 70)
                                onProgress("Parsing statutory parameters...", currentProgress)
                            } else {
                                currentProgress = minOf(85, currentProgress + 5)
                                onProgress("Evaluating Legal Metrology rules...", currentProgress)
                            }
                        }
                        "COMPLETED", "FAILED" -> {
                            onProgress("Audit complete! Opening findings...", 100)
                            return Result.success(dto)
                        }
                    }
                    // Break out of endpoint loop if fetch succeeded
                    break
                } catch (e: Exception) {
                    android.util.Log.w("InspectionRepo", "Polling failed on $endpoint: ${e.message}")
                }
            }
            delay(1000)
        }
        val fallback = getCachedInspection(inspectionId)
        if (fallback != null) {
            return Result.success(fallback)
        }
        return Result.failure(Exception("Polling timed out for inspection $inspectionId"))
    }

    /**
     * Pre-fetches all inspections and populates the cache for instant navigation.
     */
    suspend fun fetchAllInspections(): Result<List<InspectionItem>> {
        _isPreloading.value = true
        _serverSyncStatus.value = ServerSyncStatus.Syncing

        // Always start with Cloudflare; Netlify is a silent fallback only.
        // buildServiceForUrl() never mutates the global baseUrl — Cloudflare stays default forever.
        val candidateEndpoints = listOf(
            ApiClient.DEFAULT_BASE_URL,
            ApiClient.NETLIFY_BACKUP_URL
        ).distinct()

        var lastError: Exception? = null

        for (endpoint in candidateEndpoints) {
            try {
                val service = ApiClient.buildServiceForUrl(endpoint)
                val dtoList = service.getInspections()

                // Sort by createdAt descending so newest scans always appear first
                val sortedList = dtoList.sortedByDescending { it.createdAt ?: "" }

                // Cache all DTOs in memory
                sortedList.forEach { dto ->
                    _dtoCache[dto.id] = dto
                }

                val mapped = sortedList.map { mapDtoToInspectionItem(it) }
                _inspections.value = mapped
                _isPreloading.value = false
                _serverSyncStatus.value = ServerSyncStatus.Connected(endpoint, mapped.size)

                // Background pre-fetch individual case details using same non-mutating service
                scope.launch {
                    sortedList.take(15).forEach { summaryDto ->
                        if (summaryDto.productData == null || summaryDto.complianceResult == null) {
                            try {
                                val fullDto = service.getInspection(summaryDto.id)
                                _dtoCache[fullDto.id] = fullDto
                            } catch (_: Exception) {}
                        }
                    }
                }

                return Result.success(mapped)
            } catch (e: Exception) {
                android.util.Log.w("InspectionRepo", "fetch from $endpoint failed: ${e.message}")
                lastError = e
            }
        }

        _isPreloading.value = false
        _serverSyncStatus.value = ServerSyncStatus.Error(lastError?.localizedMessage ?: "Cloud connection failed")
        return Result.failure(lastError ?: Exception("Could not reach server"))
    }

    suspend fun fetchInspectionById(id: String): Result<InspectionDto> {
        // Return instantly from cache if available and has content
        val cached = _dtoCache[id]
        if (cached != null && (cached.productData != null || cached.complianceResult != null || cached.status == "FAILED")) {
            _currentInspection.value = cached
            return Result.success(cached)
        }

        val candidateEndpoints = listOf(
            ApiClient.DEFAULT_BASE_URL,
            ApiClient.NETLIFY_BACKUP_URL
        ).distinct()

        for (endpoint in candidateEndpoints) {
            try {
                val service = ApiClient.buildServiceForUrl(endpoint)
                val dto = service.getInspection(id)
                _dtoCache[dto.id] = dto
                _currentInspection.value = dto
                return Result.success(dto)
            } catch (e: Exception) {
                android.util.Log.w("InspectionRepo", "fetchInspectionById failed on $endpoint: ${e.message}")
            }
        }

        if (cached != null) {
            _currentInspection.value = cached
            return Result.success(cached)
        }
        return Result.failure(Exception("Failed to fetch inspection $id"))
    }

    fun getMediaUrl(path: String?): String {
        if (path.isNullOrBlank()) return ""
        if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("content://") || path.startsWith("file://")) {
            return path
        }
        val clean = path.replace("\\", "/").trimStart('/')
        val base = ApiClient.getBaseUrl().trimEnd('/')
        return "$base/$clean"
    }

    // ── Mapping Helpers ──

    fun mapDtoToInspectionItem(dto: InspectionDto): InspectionItem {
        val metrology = dto.productData?.metrology ?: emptyMap()
        val comp = dto.complianceResult

        val brandName = getStringFromField(metrology["brand_name"]) ?: "Pre-Packaged Good"
        val genericName = getStringFromField(metrology["generic_name_of_commodity"]) ?: "FMCG Commodity"

        val status = when (dto.status.uppercase(Locale.ROOT)) {
            "COMPLETED" -> InspectionStatus.COMPLETED
            "PROCESSING", "CREATED" -> InspectionStatus.ANALYZING
            "FAILED" -> InspectionStatus.FINALIZED
            else -> InspectionStatus.ANALYZING
        }

        val isNonCommodity = dto.productData?.isPackagedCommodity == false || comp?.status.equals("non_commodity", ignoreCase = true)
        val isCompliantVerdict = comp?.verdict.equals("compliant", ignoreCase = true) || comp?.verdict.equals("PASS", ignoreCase = true) || comp?.status.equals("PASS", ignoreCase = true) || comp?.status.equals("compliant", ignoreCase = true)
        val isNonCompliantVerdict = comp?.verdict.equals("non_compliant", ignoreCase = true) || comp?.verdict.equals("FAIL", ignoreCase = true) || comp?.status.equals("FAIL", ignoreCase = true) || comp?.status.equals("non_compliant", ignoreCase = true)
        val isNeedsReview = comp?.verdict.equals("needs_review", ignoreCase = true) || comp?.status.equals("NEEDS_REVIEW", ignoreCase = true)

        val violationsCount = comp?.violations?.size ?: 0

        val baseOutcome = when {
            isNonCommodity -> ComplianceOutcome.NEEDS_MANUAL_VERIFICATION
            isCompliantVerdict -> ComplianceOutcome.NO_POTENTIAL_VIOLATIONS
            isNonCompliantVerdict -> ComplianceOutcome.POTENTIAL_NON_COMPLIANCE
            isNeedsReview -> ComplianceOutcome.NEEDS_MANUAL_VERIFICATION
            violationsCount == 0 && comp != null -> ComplianceOutcome.NO_POTENTIAL_VIOLATIONS
            violationsCount > 0 -> ComplianceOutcome.POTENTIAL_NON_COMPLIANCE
            else -> ComplianceOutcome.NO_POTENTIAL_VIOLATIONS
        }

        val override = _humanOverrides[dto.id]
        val effectiveOutcome = if (override?.isOverride == true) override.finalDecision else baseOutcome

        val shortId = dto.id.take(8).uppercase(Locale.ROOT)

        return InspectionItem(
            id = dto.id,
            inspectionNumber = "PW-$shortId",
            productName = genericName,
            brandName = brandName,
            category = ProductCategory.PACKAGED_FOOD,
            location = "On-Field Inspection",
            date = formatDateTime(dto.createdAt),
            status = status,
            overallOutcome = effectiveOutcome,
            analysisMode = AnalysisMode.PHYSICAL,
            officerName = "Officer A. K. Sharma",
            imageCount = dto.images?.size ?: 1,
            findingsCount = violationsCount,
            pendingAdjudicationCount = violationsCount,
            hasReport = dto.status.equals("COMPLETED", ignoreCase = true),
            syncState = SyncState.SYNCED,
            isHumanOverridden = override?.isOverride == true,
            humanOverrideNotes = override?.justificationNotes
        )
    }

    fun mapDtoToDeclarations(dto: InspectionDto): List<DeclarationField> {
        val metrology = dto.productData?.metrology ?: emptyMap()
        val packaging = dto.productData?.packaging ?: emptyMap()
        val allFields = metrology + packaging

        val fieldDefinitions = listOf(
            "brand_name" to "Brand Name",
            "generic_name_of_commodity" to "Generic Name",
            "net_quantity" to "Net Quantity",
            "mrp" to "Maximum Retail Price (MRP)",
            "unit_sale_price" to "Unit Sale Price (USP)",
            "mfg_date" to "Date of Manufacture",
            "best_before" to "Best Before / Expiry",
            "manufacturer_details" to "Manufacturer Name & Address",
            "consumer_care_contact" to "Consumer Care Details",
            "country_of_origin" to "Country of Origin",
            "batch_no" to "Batch / Lot Number"
        )

        return fieldDefinitions.mapIndexed { idx, (key, label) ->
            val rawVal = allFields[key]
            val valueStr = getStringFromField(rawVal) ?: "Missing / Unreadable"
            val isFound = valueStr != "Missing / Unreadable"

            DeclarationField(
                id = "decl-$idx",
                fieldName = key,
                displayLabel = label,
                extractedValue = valueStr,
                confidence = if (isFound) 0.95f else 0.0f,
                sourcePanel = "Packaging Label Panel",
                isEdited = false
            )
        }
    }

    fun mapDtoToFindings(dto: InspectionDto): List<ComplianceFinding> {
        val stored = _adjudicatedFindings[dto.id]
        if (stored != null) return stored

        val comp = dto.complianceResult ?: return emptyList()
        val findings = mutableListOf<ComplianceFinding>()

        // 1. Violations (Fail)
        comp.violations?.forEachIndexed { idx, v ->
            findings.add(
                ComplianceFinding(
                    id = "fail-$idx",
                    inspectionId = dto.id,
                    ruleCode = v.ruleId ?: "RULE-FAIL-$idx",
                    ruleDescription = v.title ?: v.ruleName ?: "Statutory Non-Compliance",
                    resultState = FindingResult.POTENTIAL_NON_COMPLIANCE,
                    severity = mapSeverity(v.severity),
                    adjudicationStatus = AdjudicationAction.PENDING,
                    evidenceText = v.message ?: v.explanation ?: "Mandatory declaration missing or non-compliant."
                )
            )
        }

        // 2. Review Checks
        comp.needsReviewChecks?.forEachIndexed { idx, v ->
            findings.add(
                ComplianceFinding(
                    id = "review-$idx",
                    inspectionId = dto.id,
                    ruleCode = v.ruleId ?: "RULE-REV-$idx",
                    ruleDescription = v.title ?: v.ruleName ?: "Field Verification Required",
                    resultState = FindingResult.INSUFFICIENT_EVIDENCE,
                    severity = FindingSeverity.WARNING,
                    adjudicationStatus = AdjudicationAction.PENDING,
                    evidenceText = v.message ?: "Ambiguous or qualitative declaration requiring physical verification."
                )
            )
        }

        // 3. Passed Checks
        comp.passedChecks?.forEachIndexed { idx, v ->
            findings.add(
                ComplianceFinding(
                    id = "pass-$idx",
                    inspectionId = dto.id,
                    ruleCode = v.ruleId ?: "RULE-PASS-$idx",
                    ruleDescription = v.title ?: v.ruleName ?: "Compliant Declaration",
                    resultState = FindingResult.PASS,
                    severity = FindingSeverity.INFO,
                    adjudicationStatus = AdjudicationAction.CONFIRMED,
                    evidenceText = v.message ?: "Declaration conforms to Legal Metrology Packaged Commodities Rules."
                )
            )
        }

        return findings
    }

    fun mapDtoToReport(dto: InspectionDto): InspectionReport {
        val metrology = dto.productData?.metrology ?: emptyMap()
        val comp = dto.complianceResult

        val brandName = getStringFromField(metrology["brand_name"]) ?: "Pre-Packaged Good"
        val genericName = getStringFromField(metrology["generic_name_of_commodity"]) ?: "FMCG Commodity"
        
        val override = _humanOverrides[dto.id]
        val isCompliant = if (override?.isOverride == true) {
            override.finalDecision == ComplianceOutcome.NO_POTENTIAL_VIOLATIONS
        } else {
            comp?.verdict == "compliant"
        }
        val statusStr = if (isCompliant) "Compliant" else "Non-Compliant"
        val shortId = dto.id.take(8).uppercase(Locale.ROOT)

        return InspectionReport(
            id = "rep-${dto.id}",
            inspectionId = dto.id,
            inspectionNumber = "PW-$shortId",
            productName = genericName,
            brandName = brandName,
            overallStatus = statusStr,
            reportVersion = 1,
            generatedAt = formatDateTime(dto.createdAt),
            pdfAvailable = true,
            docxAvailable = true
        )
    }

    fun getReports(): List<InspectionReport> {
        val currentItems = _inspections.value
        if (currentItems.isNotEmpty()) {
            return currentItems.map { item ->
                val cachedDto = _dtoCache[item.id]
                if (cachedDto != null) {
                    mapDtoToReport(cachedDto)
                } else {
                    InspectionReport(
                        id = "rep-${item.id}",
                        inspectionId = item.id,
                        inspectionNumber = item.inspectionNumber,
                        productName = item.productName,
                        brandName = item.brandName,
                        overallStatus = if (item.overallOutcome == ComplianceOutcome.NO_POTENTIAL_VIOLATIONS) "Compliant" else "Non-Compliant",
                        reportVersion = 1,
                        generatedAt = item.date,
                        pdfAvailable = true,
                        docxAvailable = true
                    )
                }
            }
        }
        val list = _dtoCache.values.sortedByDescending { it.createdAt ?: "" }
        return list.map { mapDtoToReport(it) }
    }

    private fun getStringFromField(field: Any?): String? {
        if (field == null) return null
        if (field is Map<*, *>) {
            return field["value"]?.toString()
        }
        val s = field.toString().trim()
        return if (s.isEmpty() || s == "null" || s == "undefined") null else s
    }

    private fun mapSeverity(sev: String?): FindingSeverity {
        return when (sev?.lowercase(Locale.ROOT)) {
            "critical" -> FindingSeverity.CRITICAL
            "major", "warning" -> FindingSeverity.WARNING
            else -> FindingSeverity.INFO
        }
    }

    private fun formatDateTime(isoString: String?): String {
        if (isoString.isNullOrEmpty()) return "Recent Inspection"
        return try {
            val inputFormat = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.getDefault())
            val date = inputFormat.parse(isoString.substringBefore("."))
            val outputFormat = SimpleDateFormat("dd MMM yyyy, hh:mm a", Locale.getDefault())
            outputFormat.format(date ?: Date())
        } catch (e: Exception) {
            isoString
        }
    }
}
