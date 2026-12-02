package com.toontoday.android.data.model

import kotlinx.serialization.Serializable

@Serializable
data class TitleSummary(
    val id: String,
    val title: String,
    val altTitles: List<String> = emptyList(),
    val coverUrl: String? = null,
    val bannerUrl: String? = null,
    val format: String = "manhwa",
    val status: String = "ongoing",
    val year: Int? = null,
    val genres: List<String> = emptyList(),
    val score: Double? = null,
    val latestChapter: String? = null,
    val updatedAt: String? = null
)

@Serializable
data class TitleDetail(
    val id: String,
    val title: String,
    val altTitles: List<String> = emptyList(),
    val description: String? = null,
    val coverUrl: String? = null,
    val bannerUrl: String? = null,
    val format: String = "manhwa",
    val status: String = "ongoing",
    val year: Int? = null,
    val genres: List<String> = emptyList(),
    val authors: List<String> = emptyList(),
    val score: Double? = null,
    val latestChapter: String? = null,
    val updatedAt: String? = null
)

@Serializable
data class ChapterSummary(
    val id: String,
    val titleId: String,
    val chapter: String? = null,
    val title: String? = null,
    val language: String = "en",
    val pagesCount: Int = 0,
    val publishedAt: String? = null,
    val scanlationGroup: String? = null
)

@Serializable
data class ChapterPage(
    val index: Int,
    val url: String
)

@Serializable
data class ChapterTitleRef(
    val id: String,
    val title: String,
    val format: String = "manhwa"
)

@Serializable
data class ChapterPagesResponse(
    val chapter: ChapterSummary,
    val title: ChapterTitleRef,
    val pages: List<ChapterPage> = emptyList(),
    val prevChapterId: String? = null,
    val nextChapterId: String? = null
)

@Serializable
data class DiscoverResponse(
    val featured: List<TitleSummary> = emptyList(),
    val trendingManhwa: List<TitleSummary> = emptyList(),
    val popularManga: List<TitleSummary> = emptyList(),
    val recentlyUpdated: List<TitleSummary> = emptyList()
)

@Serializable
data class SearchResponse(
    val items: List<TitleSummary> = emptyList(),
    val total: Int = 0,
    val page: Int = 1,
    val limit: Int = 20,
    val hasMore: Boolean = false
)

@Serializable
data class ChaptersResponse(
    val chapters: List<ChapterSummary> = emptyList(),
    val total: Int = 0,
    val page: Int = 1,
    val limit: Int = 100
)

@Serializable
data class ReadingHistoryEntry(
    val titleId: String,
    val title: String,
    val coverUrl: String? = null,
    val chapterId: String,
    val chapterLabel: String,
    val updatedAtMs: Long = System.currentTimeMillis()
)
