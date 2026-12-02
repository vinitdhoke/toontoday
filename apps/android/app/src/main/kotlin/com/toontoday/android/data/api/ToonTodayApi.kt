package com.toontoday.android.data.api

import com.toontoday.android.data.model.ChapterPagesResponse
import com.toontoday.android.data.model.ChaptersResponse
import com.toontoday.android.data.model.DiscoverResponse
import com.toontoday.android.data.model.SearchResponse
import com.toontoday.android.data.model.TitleDetail
import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.engine.okhttp.OkHttp
import io.ktor.client.plugins.HttpTimeout
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.request.get
import io.ktor.client.request.parameter
import io.ktor.serialization.kotlinx.json.json
import kotlinx.serialization.json.Json
import java.net.URLEncoder

object ToonTodayApi {
    const val BASE_URL = "https://toontoday-service.bintoonime.workers.dev/api/v1"

    private val client = HttpClient(OkHttp) {
        install(ContentNegotiation) {
            json(
                Json {
                    ignoreUnknownKeys = true
                    isLenient = true
                    coerceInputValues = true
                }
            )
        }
        install(HttpTimeout) {
            requestTimeoutMillis = 30_000
            connectTimeoutMillis = 15_000
            socketTimeoutMillis = 30_000
        }
    }

    private fun encodeSegment(value: String): String =
        URLEncoder.encode(value, "UTF-8").replace("+", "%20")

    suspend fun getDiscover(): DiscoverResponse =
        client.get("$BASE_URL/discover").body()

    suspend fun search(query: String, page: Int = 1, limit: Int = 20): SearchResponse =
        client.get("$BASE_URL/search") {
            parameter("q", query)
            parameter("page", page)
            parameter("limit", limit)
        }.body()

    suspend fun getTitle(id: String): TitleDetail =
        client.get("$BASE_URL/titles/${encodeSegment(id)}").body()

    suspend fun getChapters(id: String, order: String = "desc", limit: Int = 200): ChaptersResponse =
        client.get("$BASE_URL/titles/${encodeSegment(id)}/chapters") {
            parameter("order", order)
            parameter("limit", limit)
        }.body()

    suspend fun getChapterPages(chapterId: String): ChapterPagesResponse =
        client.get("$BASE_URL/chapters/${encodeSegment(chapterId)}/pages").body()

    fun resolveImageUrl(url: String?): String? {
        if (url.isNullOrBlank()) return null
        return if (url.startsWith("http://") || url.startsWith("https://")) {
            url
        } else if (url.startsWith("/")) {
            "https://toontoday-service.bintoonime.workers.dev$url"
        } else {
            "$BASE_URL/$url"
        }
    }
}
