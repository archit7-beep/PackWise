# Android App (`android/` — Niyamak)

**Niyamak** is the native Kotlin / Jetpack Compose Android field application for Legal Metrology officers (`com.packwise.app`).

## Package layout

Source files live under `android/app/src/main/java/com/packwise/app/`:

* `network/`
  * `ApiClient.kt` — Singleton OkHttp + Retrofit + Gson client, plus custom deserializers (`FlexibleViolationDeserializer`, `FlexibleImageDeserializer`, `FlexibleAuditTrailDeserializer`) that normalize mixed string/object JSON payloads returned across backend versions.
  * `PackWiseApiService.kt` — Retrofit endpoints (`POST api/v1/inspections`, `GET api/v1/inspections`, `GET api/v1/inspections/{id}`, `GET health`).
  * `NetworkModels.kt` — Kotlin DTOs matching FastAPI schemas.
* `data/`
  * `InspectionRepository.kt` — Central data repository managing API calls, `_dtoCache`, `StateFlow` UI state (`inspections`, `serverSyncStatus`, `isOfflineMode`), and DTO-to-UI mapping.
  * `MockData.kt` — Demo/offline inspection generators (including `createPearsOfflineInspection`) and UI domain models.
  * `SyncState.kt` — Sync indicator state (`Syncing`, `Connected`, `Error`).
* `ui/`
  * `navigation/NavGraph.kt`, `BottomNavBar.kt` — Compose Navigation routes (`splash`, `login`, `dashboard`, `inspections`, `new_inspection`, `camera`, `review_submit`, `analyzing`, `inspection_detail/{id}`, `reports_list`, `report_preview/{id}`, `profile`).
  * `screens/` — Screen implementations (`HomeScreen`, `CameraScreen`, `ReviewAndSubmitScreen`, `AnalyzingScreen`, `InspectionDetailScreen`, `FindingsScreen`, `ExtractedDeclarationsScreen`, `ReportPreviewScreen`, etc.).

## Endpoint routing and failover invariant

The Android client treats **Cloudflare (`https://api.packwise.dpdns.org/`) as the permanent default**, with **Netlify (`https://packwise5.netlify.app/`) as a silent per-request fallback** when mobile ISPs or DNS resolvers block `dpdns.org`.

* **Do not call `ApiClient.updateBaseUrl()` during failover.** `ApiClient.buildServiceForUrl(endpoint)` constructs a temporary Retrofit service instance for a single request without mutating `ApiClient.baseUrl`. Calling `updateBaseUrl()` inside a failover loop permanently pins the global singleton to Netlify for the rest of the app session; reserve `updateBaseUrl()` strictly for explicit user overrides.
* `uploadPhotos()`, `pollInspectionUntilComplete()`, `fetchAllInspections()`, and `fetchInspectionById()` in `InspectionRepository.kt` all iterate through `[ApiClient.DEFAULT_BASE_URL, ApiClient.NETLIFY_BACKUP_URL]` using `buildServiceForUrl()`.

## Error handling and offline fallback

* **HTTP 4xx/5xx upload errors:** If a server responds with an HTTP error (e.g., 400 `IMAGE_QUALITY_POOR`), `uploadPhotos` breaks out of the endpoint loop and returns `Result.failure(...)` so the UI displays the server error instead of masking it with mock data.
* **Network unreachability / offline toggle:** Only when `_isOfflineMode` is explicitly enabled, or when all candidate endpoints fail with network/connection exceptions during `uploadPhotos`, does the repository fall back to `createPearsOfflineInspection()`.
* **Active polling:** `pollInspectionUntilComplete()` polls every 1 second for up to `maxWaitSeconds` (default 45s) across Cloudflare and Netlify, returning cached data or an explicit timeout failure rather than overwriting an active server upload with dummy data.
