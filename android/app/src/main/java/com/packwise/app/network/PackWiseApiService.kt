package com.packwise.app.network

import okhttp3.MultipartBody
import retrofit2.http.GET
import retrofit2.http.Multipart
import retrofit2.http.POST
import retrofit2.http.Part
import retrofit2.http.Path

interface PackWiseApiService {

    @Multipart
    @POST("api/v1/inspections")
    suspend fun uploadInspection(
        @Part files: List<MultipartBody.Part>
    ): InspectionDto

    @GET("api/v1/inspections")
    suspend fun getInspections(): List<InspectionDto>

    @GET("api/v1/inspections/{id}")
    suspend fun getInspection(
        @Path("id") id: String
    ): InspectionDto

    @GET("api/v1/inspections/{id}/status")
    suspend fun getInspectionStatus(
        @Path("id") id: String
    ): Map<String, Any>

    @GET("health")
    suspend fun checkHealth(): Map<String, Any>
}
