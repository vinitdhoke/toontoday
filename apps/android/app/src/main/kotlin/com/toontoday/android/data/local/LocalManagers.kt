package com.toontoday.android.data.local

import android.content.Context
import android.content.SharedPreferences
import com.toontoday.android.data.model.ReadingHistoryEntry
import com.toontoday.android.data.model.TitleSummary
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

object LocalJson {
    val instance = Json {
        ignoreUnknownKeys = true
        isLenient = true
        encodeDefaults = true
    }
}

class LibraryManager(context: Context) {
    private val prefs: SharedPreferences =
        context.getSharedPreferences("toontoday_library", Context.MODE_PRIVATE)

    private val _items = MutableStateFlow(load())
    val items: StateFlow<List<TitleSummary>> = _items.asStateFlow()

    private fun load(): List<TitleSummary> {
        val raw = prefs.getString(KEY_ITEMS, null) ?: return emptyList()
        return runCatching { LocalJson.instance.decodeFromString<List<TitleSummary>>(raw) }
            .getOrDefault(emptyList())
    }

    private fun save(list: List<TitleSummary>) {
        _items.value = list
        prefs.edit().putString(KEY_ITEMS, LocalJson.instance.encodeToString(list)).apply()
    }

    fun isSaved(titleId: String): Boolean = _items.value.any { it.id == titleId }

    fun toggle(title: TitleSummary) {
        val current = _items.value
        val updated = if (current.any { it.id == title.id }) {
            current.filterNot { it.id == title.id }
        } else {
            listOf(title) + current
        }
        save(updated)
    }

    companion object {
        private const val KEY_ITEMS = "saved_titles"
    }
}

class HistoryManager(context: Context) {
    private val prefs: SharedPreferences =
        context.getSharedPreferences("toontoday_history", Context.MODE_PRIVATE)

    private val _items = MutableStateFlow(load())
    val items: StateFlow<List<ReadingHistoryEntry>> = _items.asStateFlow()

    private fun load(): List<ReadingHistoryEntry> {
        val raw = prefs.getString(KEY_ITEMS, null) ?: return emptyList()
        return runCatching { LocalJson.instance.decodeFromString<List<ReadingHistoryEntry>>(raw) }
            .getOrDefault(emptyList())
    }

    private fun save(list: List<ReadingHistoryEntry>) {
        _items.value = list
        prefs.edit().putString(KEY_ITEMS, LocalJson.instance.encodeToString(list)).apply()
    }

    fun record(entry: ReadingHistoryEntry) {
        val filtered = _items.value.filterNot { it.titleId == entry.titleId }
        val updated = (listOf(entry) + filtered).take(50)
        save(updated)
    }

    fun lastChapterFor(titleId: String): ReadingHistoryEntry? =
        _items.value.firstOrNull { it.titleId == titleId }

    fun clear() {
        save(emptyList())
    }

    companion object {
        private const val KEY_ITEMS = "reading_history"
    }
}
