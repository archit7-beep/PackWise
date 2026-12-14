package com.packwise.app.network

import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit

object ApiClient {
    // Default Direct Cloud API endpoint
    const val DEFAULT_BASE_URL = "https://api.packwise.dpdns.org/"
    const val NETLIFY_BACKUP_URL = "https://packwise5.netlify.app/"
    
    // Local development endpoints:
    // Android Emulator host loopback: "http://10.0.2.2:8000/"
    // Physical device via LAN: "http://192.168.x.x:8000/"
    
    @Volatile
    private var baseUrl: String = DEFAULT_BASE_URL

    @Volatile
    private var apiService: PackWiseApiService? = null

    private val loggingInterceptor = HttpLoggingInterceptor().apply {
        level = HttpLoggingInterceptor.Level.BODY
    }

    private val headerInterceptor = okhttp3.Interceptor { chain ->
        val request = chain.request().newBuilder()
            .header("User-Agent", "PackWise-Android/2.0 (Officer A.K. Sharma)")
            .header("Accept", "application/json")
            .build()
        chain.proceed(request)
    }

    private val okHttpClient = OkHttpClient.Builder()
        .addInterceptor(headerInterceptor)
        .addInterceptor(loggingInterceptor)
        .connectTimeout(30, TimeUnit.SECONDS)
        .readTimeout(60, TimeUnit.SECONDS)
        .writeTimeout(60, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()

    fun getService(): PackWiseApiService {
        return apiService ?: synchronized(this) {
            apiService ?: buildRetrofit(baseUrl).also { apiService = it }
        }
    }

    /**
     * Builds a one-off service for [url] WITHOUT mutating the global baseUrl or apiService.
     * Use this for failover probing — Cloudflare always stays the permanent default.
     */
    fun buildServiceForUrl(url: String): PackWiseApiService {
        val formatted = if (url.endsWith("/")) url else "$url/"
        return buildRetrofit(formatted)
    }

    /** Only call this when the user explicitly changes the server in Settings. */
    fun updateBaseUrl(newUrl: String) {
        synchronized(this) {
            val formatted = if (newUrl.endsWith("/")) newUrl else "$newUrl/"
            baseUrl = formatted
            apiService = buildRetrofit(formatted)
        }
    }

    fun getBaseUrl(): String = baseUrl

    private fun buildRetrofit(url: String): PackWiseApiService {
        val gson = com.google.gson.GsonBuilder()
            .setLenient()
            .registerTypeAdapter(ViolationDto::class.java, FlexibleViolationDeserializer())
            .registerTypeAdapter(ImageItemDto::class.java, FlexibleImageDeserializer())
            .registerTypeAdapter(AuditTrailDto::class.java, FlexibleAuditTrailDeserializer())
            .create()

        return Retrofit.Builder()
            .baseUrl(url)
            .client(okHttpClient)
            .addConverterFactory(GsonConverterFactory.create(gson))
            .build()
            .create(PackWiseApiService::class.java)
    }
}

class FlexibleViolationDeserializer : com.google.gson.JsonDeserializer<ViolationDto> {
    override fun deserialize(
        json: com.google.gson.JsonElement?,
        typeOfT: java.lang.reflect.Type?,
        context: com.google.gson.JsonDeserializationContext?
    ): ViolationDto {
        if (json == null || json.isJsonNull) return ViolationDto()
        if (json.isJsonPrimitive) {
            val str = json.asString
            return ViolationDto(
                ruleId = str,
                title = str,
                ruleName = str,
                severity = "info"
            )
        }
        if (json.isJsonObject) {
            val obj = json.asJsonObject
            val ruleId = obj.get("rule_id")?.takeIf { !it.isJsonNull }?.asString
            val title = obj.get("title")?.takeIf { !it.isJsonNull }?.asString ?: ruleId
            val ruleName = obj.get("rule_name")?.takeIf { !it.isJsonNull }?.asString ?: title
            val message = obj.get("message")?.takeIf { !it.isJsonNull }?.asString
            val explanation = obj.get("explanation")?.takeIf { !it.isJsonNull }?.asString
            val severity = obj.get("severity")?.takeIf { !it.isJsonNull }?.asString
            val legalBasis = obj.get("legal_basis")?.takeIf { !it.isJsonNull }?.asString
            val suggestedFix = obj.get("suggested_fix")?.takeIf { !it.isJsonNull }?.asString
            val ruleVersion = obj.get("rule_version")?.takeIf { !it.isJsonNull }?.asString
            
            val peObj = if (obj.has("penalty_exposure") && obj.get("penalty_exposure").isJsonObject) {
                obj.getAsJsonObject("penalty_exposure")
            } else null
            val pe = if (peObj != null && !peObj.isJsonNull) {
                PenaltyExposureDto(
                    fineMinInr = peObj.get("fine_min_inr")?.takeIf { !it.isJsonNull }?.asDouble,
                    fineMaxInr = peObj.get("fine_max_inr")?.takeIf { !it.isJsonNull }?.asDouble,
                    basis = peObj.get("basis")?.takeIf { !it.isJsonNull }?.asString
                )
            } else null

            return ViolationDto(
                ruleId = ruleId,
                title = title,
                ruleName = ruleName,
                message = message,
                explanation = explanation,
                severity = severity,
                legalBasis = legalBasis,
                suggestedFix = suggestedFix,
                penaltyExposure = pe,
                ruleVersion = ruleVersion
            )
        }
        return ViolationDto()
    }
}

class FlexibleImageDeserializer : com.google.gson.JsonDeserializer<ImageItemDto> {
    override fun deserialize(
        json: com.google.gson.JsonElement?,
        typeOfT: java.lang.reflect.Type?,
        context: com.google.gson.JsonDeserializationContext?
    ): ImageItemDto {
        if (json == null || json.isJsonNull) return ImageItemDto()
        if (json.isJsonPrimitive) {
            val url = json.asString
            return ImageItemDto(
                storagePath = url,
                imageUrl = url
            )
        }
        if (json.isJsonObject) {
            val obj = json.asJsonObject
            val sp = obj.get("storage_path")?.takeIf { !it.isJsonNull }?.asString
            val iu = obj.get("image_url")?.takeIf { !it.isJsonNull }?.asString ?: sp
            val side = obj.get("side")?.takeIf { !it.isJsonNull }?.asString
            return ImageItemDto(
                storagePath = sp,
                imageUrl = iu,
                side = side
            )
        }
        return ImageItemDto()
    }
}

class FlexibleAuditTrailDeserializer : com.google.gson.JsonDeserializer<AuditTrailDto> {
    override fun deserialize(
        json: com.google.gson.JsonElement?,
        typeOfT: java.lang.reflect.Type?,
        context: com.google.gson.JsonDeserializationContext?
    ): AuditTrailDto {
        if (json == null || json.isJsonNull) return AuditTrailDto()
        if (json.isJsonPrimitive) {
            val text = json.asString
            return AuditTrailDto(
                findingId = text,
                reasoning = text
            )
        }
        if (json.isJsonObject) {
            val obj = json.asJsonObject
            return AuditTrailDto(
                findingId = obj.get("finding_id")?.takeIf { !it.isJsonNull }?.asString,
                legalProvision = obj.get("legal_provision")?.takeIf { !it.isJsonNull }?.asString,
                outcome = obj.get("outcome")?.takeIf { !it.isJsonNull }?.asString,
                reasoning = obj.get("reasoning")?.takeIf { !it.isJsonNull }?.asString,
                evaluatedAsOfDate = obj.get("evaluated_as_of_date")?.takeIf { !it.isJsonNull }?.asString
            )
        }
        return AuditTrailDto()
    }
}
