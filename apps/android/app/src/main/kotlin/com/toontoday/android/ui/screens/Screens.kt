package com.toontoday.android.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.BookmarkBorder
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import coil3.compose.SubcomposeAsyncImage
import com.toontoday.android.data.api.ToonTodayApi
import com.toontoday.android.data.local.HistoryManager
import com.toontoday.android.data.local.LibraryManager
import com.toontoday.android.data.model.ChapterPagesResponse
import com.toontoday.android.data.model.ChapterSummary
import com.toontoday.android.data.model.DiscoverResponse
import com.toontoday.android.data.model.ReadingHistoryEntry
import com.toontoday.android.data.model.TitleDetail
import com.toontoday.android.data.model.TitleSummary
import com.toontoday.android.ui.theme.ToonColors
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun DiscoverScreen(
    historyManager: HistoryManager,
    onTitleClick: (String) -> Unit,
    onContinueClick: (String) -> Unit,
    onSearchClick: () -> Unit
) {
    var data by remember { mutableStateOf<DiscoverResponse?>(null) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    val history by historyManager.items.collectAsState()
    val scope = rememberCoroutineScope()

    fun load() {
        scope.launch {
            loading = true
            error = null
            runCatching { ToonTodayApi.getDiscover() }
                .onSuccess { data = it }
                .onFailure { error = it.message ?: "Failed to load catalog" }
            loading = false
        }
    }

    LaunchedEffect(Unit) { load() }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(ToonColors.Background),
        contentPadding = PaddingValues(bottom = 96.dp)
    ) {
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "TOON",
                        style = MaterialTheme.typography.titleLarge,
                        color = ToonColors.Primary,
                        letterSpacing = 1.sp
                    )
                    Text(
                        text = "TODAY",
                        style = MaterialTheme.typography.titleLarge,
                        color = ToonColors.TextPrimary,
                        letterSpacing = 1.sp
                    )
                }
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(CircleShape)
                        .background(ToonColors.SurfaceVariant)
                        .clickable { onSearchClick() },
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Search,
                        contentDescription = "Search",
                        tint = ToonColors.TextPrimary,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
        }

        if (loading && data == null) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(360.dp),
                    contentAlignment = Alignment.Center
                ) {
                    CircularProgressIndicator(color = ToonColors.Primary)
                }
            }
        } else if (error != null && data == null) {
            item {
                ErrorRetryBlock(message = error ?: "Network error", onRetry = { load() })
            }
        } else {
            val discover = data ?: return@LazyColumn
            val hero = discover.featured.firstOrNull()
                ?: discover.trendingManhwa.firstOrNull()
                ?: discover.recentlyUpdated.firstOrNull()

            if (hero != null) {
                item {
                    HeroBanner(
                        title = hero,
                        onReadClick = { onTitleClick(hero.id) }
                    )
                }
            }

            if (history.isNotEmpty()) {
                item {
                    SectionHeader(title = "Continue Reading")
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        items(history, key = { it.titleId }) { entry ->
                            HistoryCard(entry = entry, onClick = { onContinueClick(entry.chapterId) })
                        }
                    }
                }
            }

            if (discover.featured.isNotEmpty()) {
                item {
                    TitleCarouselSection(
                        title = "Featured",
                        items = discover.featured,
                        onTitleClick = onTitleClick
                    )
                }
            }
            if (discover.trendingManhwa.isNotEmpty()) {
                item {
                    TitleCarouselSection(
                        title = "Trending Manhwa",
                        items = discover.trendingManhwa,
                        onTitleClick = onTitleClick
                    )
                }
            }
            if (discover.recentlyUpdated.isNotEmpty()) {
                item {
                    TitleCarouselSection(
                        title = "Recently Updated",
                        items = discover.recentlyUpdated,
                        onTitleClick = onTitleClick
                    )
                }
            }
            if (discover.popularManga.isNotEmpty()) {
                item {
                    TitleCarouselSection(
                        title = "Popular Manga",
                        items = discover.popularManga,
                        onTitleClick = onTitleClick
                    )
                }
            }
        }
    }
}

@Composable
private fun HeroBanner(title: TitleSummary, onReadClick: () -> Unit) {
    val imageUrl = ToonTodayApi.resolveImageUrl(title.bannerUrl ?: title.coverUrl)
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
            .height(250.dp)
            .clip(RoundedCornerShape(18.dp))
            .background(ToonColors.SurfaceVariant)
            .clickable { onReadClick() }
    ) {
        if (imageUrl != null) {
            AsyncImage(
                model = imageUrl,
                contentDescription = title.title,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )
        }
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            Color.Transparent,
                            Color(0x99000000),
                            Color(0xEE000000)
                        )
                    )
                )
        )
        Column(
            modifier = Modifier
                .align(Alignment.BottomStart)
                .padding(16.dp)
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                BadgeChip(text = title.format.uppercase(), color = ToonColors.Primary)
                if (!title.latestChapter.isNullOrBlank()) {
                    BadgeChip(text = "Ch. ${title.latestChapter}", color = ToonColors.SurfaceVariant)
                }
            }
            Spacer(Modifier.height(8.dp))
            Text(
                text = title.title,
                style = MaterialTheme.typography.titleLarge,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(Modifier.height(10.dp))
            Button(
                onClick = onReadClick,
                colors = ButtonDefaults.buttonColors(containerColor = ToonColors.Primary),
                shape = RoundedCornerShape(10.dp),
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp)
            ) {
                Icon(Icons.Rounded.PlayArrow, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text("Read Now", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
            }
        }
    }
}

@Composable
private fun TitleCarouselSection(
    title: String,
    items: List<TitleSummary>,
    onTitleClick: (String) -> Unit
) {
    Column {
        SectionHeader(title = title)
        LazyRow(
            contentPadding = PaddingValues(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            items(items, key = { it.id }) { item ->
                TitlePosterCard(item = item, modifier = Modifier.width(126.dp), onClick = { onTitleClick(item.id) })
            }
        }
    }
}

@Composable
private fun SectionHeader(title: String) {
    Text(
        text = title,
        style = MaterialTheme.typography.titleMedium,
        modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 22.dp, bottom = 10.dp)
    )
}

@Composable
fun TitlePosterCard(
    item: TitleSummary,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val cover = ToonTodayApi.resolveImageUrl(item.coverUrl)
    Column(
        modifier = modifier.clickable { onClick() }
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(0.68f)
                .clip(RoundedCornerShape(12.dp))
                .background(ToonColors.SurfaceVariant)
                .border(1.dp, ToonColors.Border, RoundedCornerShape(12.dp))
        ) {
            if (cover != null) {
                AsyncImage(
                    model = cover,
                    contentDescription = item.title,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
            }
            if (!item.latestChapter.isNullOrBlank()) {
                Box(
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(6.dp)
                        .clip(RoundedCornerShape(6.dp))
                        .background(Color(0xCC000000))
                        .padding(horizontal = 6.dp, vertical = 2.dp)
                ) {
                    Text(
                        text = "Ch.${item.latestChapter}",
                        style = MaterialTheme.typography.labelSmall,
                        color = ToonColors.TextPrimary
                    )
                }
            }
            if (item.score != null && item.score > 0.0) {
                Row(
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .padding(6.dp)
                        .clip(RoundedCornerShape(6.dp))
                        .background(Color(0xCC000000))
                        .padding(horizontal = 5.dp, vertical = 2.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Star,
                        contentDescription = null,
                        tint = ToonColors.AccentAmber,
                        modifier = Modifier.size(11.dp)
                    )
                    Spacer(Modifier.width(2.dp))
                    Text(
                        text = String.format("%.1f", item.score),
                        style = MaterialTheme.typography.labelSmall,
                        color = ToonColors.TextPrimary
                    )
                }
            }
        }
        Spacer(Modifier.height(6.dp))
        Text(
            text = item.title,
            style = MaterialTheme.typography.labelMedium,
            color = ToonColors.TextPrimary,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun HistoryCard(entry: ReadingHistoryEntry, onClick: () -> Unit) {
    val cover = ToonTodayApi.resolveImageUrl(entry.coverUrl)
    Row(
        modifier = Modifier
            .width(230.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(ToonColors.Surface)
            .border(1.dp, ToonColors.Border, RoundedCornerShape(12.dp))
            .clickable { onClick() }
            .padding(8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .width(52.dp)
                .height(72.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(ToonColors.SurfaceVariant)
        ) {
            if (cover != null) {
                AsyncImage(
                    model = cover,
                    contentDescription = entry.title,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
            }
        }
        Spacer(Modifier.width(10.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = entry.title,
                style = MaterialTheme.typography.labelMedium,
                color = ToonColors.TextPrimary,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = entry.chapterLabel,
                style = MaterialTheme.typography.labelSmall,
                color = ToonColors.Primary
            )
        }
    }
}

@Composable
fun BrowseScreen(onTitleClick: (String) -> Unit) {
    var query by remember { mutableStateOf("") }
    var results by remember { mutableStateOf<List<TitleSummary>>(emptyList()) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val keyboard = LocalSoftwareKeyboardController.current

    LaunchedEffect(query) {
        delay(350)
        loading = true
        error = null
        runCatching {
            if (query.isBlank()) {
                val discover = ToonTodayApi.getDiscover()
                (discover.trendingManhwa + discover.recentlyUpdated + discover.popularManga)
                    .distinctBy { it.id }
            } else {
                ToonTodayApi.search(query.trim(), limit = 30).items
            }
        }.onSuccess {
            results = it
        }.onFailure {
            error = it.message ?: "Search failed"
        }
        loading = false
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ToonColors.Background)
            .statusBarsPadding()
    ) {
        Text(
            text = "Browse",
            style = MaterialTheme.typography.headlineMedium,
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp)
        )

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(ToonColors.SurfaceVariant)
                .border(1.dp, ToonColors.Border, RoundedCornerShape(12.dp))
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(Icons.Rounded.Search, contentDescription = null, tint = ToonColors.TextMuted, modifier = Modifier.size(20.dp))
            Spacer(Modifier.width(8.dp))
            BasicTextField(
                value = query,
                onValueChange = { query = it },
                singleLine = true,
                textStyle = MaterialTheme.typography.bodyMedium.copy(color = ToonColors.TextPrimary),
                cursorBrush = SolidColor(ToonColors.Primary),
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                keyboardActions = KeyboardActions(onSearch = { keyboard?.hide() }),
                decorationBox = { inner ->
                    if (query.isEmpty()) {
                        Text("Search manhwa, manga, titles...", style = MaterialTheme.typography.bodyMedium, color = ToonColors.TextMuted)
                    }
                    inner()
                },
                modifier = Modifier.weight(1f)
            )
            if (query.isNotEmpty()) {
                Icon(
                    imageVector = Icons.Rounded.Close,
                    contentDescription = "Clear",
                    tint = ToonColors.TextMuted,
                    modifier = Modifier
                        .size(18.dp)
                        .clickable { query = "" }
                )
            }
        }

        Spacer(Modifier.height(12.dp))

        when {
            loading && results.isEmpty() -> {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = ToonColors.Primary)
                }
            }
            error != null && results.isEmpty() -> {
                ErrorRetryBlock(message = error ?: "Search failed", onRetry = { query = "$query " ; query = query.trim() })
            }
            results.isEmpty() -> {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("No titles found", style = MaterialTheme.typography.bodyMedium)
                }
            }
            else -> {
                LazyVerticalGrid(
                    columns = GridCells.Fixed(3),
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 96.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    items(results, key = { it.id }) { item ->
                        TitlePosterCard(item = item, onClick = { onTitleClick(item.id) })
                    }
                }
            }
        }
    }
}

@Composable
fun LibraryScreen(
    libraryManager: LibraryManager,
    historyManager: HistoryManager,
    onTitleClick: (String) -> Unit,
    onChapterClick: (String) -> Unit
) {
    val saved by libraryManager.items.collectAsState()
    val history by historyManager.items.collectAsState()
    var tabIndex by remember { mutableStateOf(0) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ToonColors.Background)
            .statusBarsPadding()
    ) {
        Text(
            text = "Library",
            style = MaterialTheme.typography.headlineMedium,
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp)
        )

        Row(
            modifier = Modifier.padding(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            SegmentTab(text = "Saved (${saved.size})", selected = tabIndex == 0, onClick = { tabIndex = 0 })
            SegmentTab(text = "History (${history.size})", selected = tabIndex == 1, onClick = { tabIndex = 1 })
        }

        Spacer(Modifier.height(14.dp))

        if (tabIndex == 0) {
            if (saved.isEmpty()) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("Bookmark a manhwa to save it here.", style = MaterialTheme.typography.bodyMedium)
                }
            } else {
                LazyVerticalGrid(
                    columns = GridCells.Fixed(3),
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 96.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    items(saved, key = { it.id }) { item ->
                        TitlePosterCard(item = item, onClick = { onTitleClick(item.id) })
                    }
                }
            }
        } else {
            if (history.isEmpty()) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("Your recently read chapters appear here.", style = MaterialTheme.typography.bodyMedium)
                }
            } else {
                LazyColumn(
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 96.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    items(history, key = { it.titleId }) { entry ->
                        HistoryCard(entry = entry, onClick = { onChapterClick(entry.chapterId) })
                    }
                }
            }
        }
    }
}

@Composable
fun TitleDetailScreen(
    titleId: String,
    libraryManager: LibraryManager,
    historyManager: HistoryManager,
    onBack: () -> Unit,
    onChapterClick: (String) -> Unit
) {
    var detail by remember { mutableStateOf<TitleDetail?>(null) }
    var chapters by remember { mutableStateOf<List<ChapterSummary>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    val savedList by libraryManager.items.collectAsState()
    val isSaved = savedList.any { it.id == titleId }
    val lastRead = historyManager.lastChapterFor(titleId)

    LaunchedEffect(titleId) {
        loading = true
        error = null
        runCatching {
            val d = ToonTodayApi.getTitle(titleId)
            val c = ToonTodayApi.getChapters(titleId, order = "desc", limit = 500)
            d to c.chapters
        }.onSuccess { (d, c) ->
            detail = d
            chapters = c
        }.onFailure {
            error = it.message ?: "Failed to load title"
        }
        loading = false
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(ToonColors.Background)
    ) {
        when {
            loading -> {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = ToonColors.Primary)
                }
            }
            error != null || detail == null -> {
                ErrorRetryBlock(message = error ?: "Not found", onRetry = onBack)
            }
            else -> {
                val item = detail!!
                val coverUrl = ToonTodayApi.resolveImageUrl(item.coverUrl)
                val firstChapter = chapters.lastOrNull()
                val primaryTarget = lastRead?.chapterId ?: firstChapter?.id

                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(bottom = 36.dp)
                ) {
                    item {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(290.dp)
                        ) {
                            if (coverUrl != null) {
                                AsyncImage(
                                    model = coverUrl,
                                    contentDescription = item.title,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier.fillMaxSize()
                                )
                            }
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(
                                        Brush.verticalGradient(
                                            colors = listOf(Color(0x88000000), Color(0xCC000000), ToonColors.Background)
                                        )
                                    )
                            )
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .statusBarsPadding()
                                    .padding(horizontal = 12.dp, vertical = 8.dp),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                IconButton(
                                    onClick = onBack,
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(Color(0x88000000))
                                ) {
                                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White)
                                }
                                IconButton(
                                    onClick = {
                                        libraryManager.toggle(
                                            TitleSummary(
                                                id = item.id,
                                                title = item.title,
                                                coverUrl = item.coverUrl,
                                                bannerUrl = item.bannerUrl,
                                                format = item.format,
                                                status = item.status,
                                                score = item.score,
                                                latestChapter = item.latestChapter
                                            )
                                        )
                                    },
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(Color(0x88000000))
                                ) {
                                    Icon(
                                        imageVector = if (isSaved) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder,
                                        contentDescription = "Save",
                                        tint = if (isSaved) ToonColors.Primary else Color.White
                                    )
                                }
                            }

                            Row(
                                modifier = Modifier
                                    .align(Alignment.BottomStart)
                                    .padding(16.dp),
                                verticalAlignment = Alignment.Bottom
                            ) {
                                Box(
                                    modifier = Modifier
                                        .width(96.dp)
                                        .height(140.dp)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(ToonColors.SurfaceVariant)
                                        .border(1.dp, ToonColors.Border, RoundedCornerShape(12.dp))
                                ) {
                                    if (coverUrl != null) {
                                        AsyncImage(
                                            model = coverUrl,
                                            contentDescription = item.title,
                                            contentScale = ContentScale.Crop,
                                            modifier = Modifier.fillMaxSize()
                                        )
                                    }
                                }
                                Spacer(Modifier.width(14.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        BadgeChip(item.format.uppercase(), ToonColors.Primary)
                                        BadgeChip(item.status.uppercase(), ToonColors.SurfaceVariant)
                                    }
                                    Spacer(Modifier.height(6.dp))
                                    Text(
                                        text = item.title,
                                        style = MaterialTheme.typography.titleLarge,
                                        maxLines = 3,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    if (item.authors.isNotEmpty()) {
                                        Spacer(Modifier.height(4.dp))
                                        Text(
                                            text = item.authors.joinToString(", "),
                                            style = MaterialTheme.typography.labelMedium,
                                            color = ToonColors.TextSecondary,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                            }
                        }
                    }

                    item {
                        Column(modifier = Modifier.padding(horizontal = 16.dp)) {
                            if (primaryTarget != null) {
                                Button(
                                    onClick = { onChapterClick(primaryTarget) },
                                    modifier = Modifier.fillMaxWidth(),
                                    colors = ButtonDefaults.buttonColors(containerColor = ToonColors.Primary),
                                    shape = RoundedCornerShape(12.dp)
                                ) {
                                    Icon(Icons.Rounded.PlayArrow, contentDescription = null)
                                    Spacer(Modifier.width(6.dp))
                                    Text(
                                        text = if (lastRead != null) "Continue (${lastRead.chapterLabel})" else "Start Reading",
                                        fontWeight = FontWeight.SemiBold
                                    )
                                }
                                Spacer(Modifier.height(14.dp))
                            }

                            if (!item.description.isNullOrBlank()) {
                                Text(
                                    text = item.description,
                                    style = MaterialTheme.typography.bodyMedium,
                                    maxLines = 5,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Spacer(Modifier.height(14.dp))
                            }

                            if (item.genres.isNotEmpty()) {
                                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    items(item.genres) { genre ->
                                        BadgeChip(genre, ToonColors.SurfaceVariant)
                                    }
                                }
                                Spacer(Modifier.height(18.dp))
                            }

                            Text(
                                text = "Chapters (${chapters.size})",
                                style = MaterialTheme.typography.titleMedium
                            )
                            Spacer(Modifier.height(10.dp))
                        }
                    }

                    items(chapters, key = { it.id }) { ch ->
                        val label = buildChapterLabel(ch)
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp, vertical = 4.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(ToonColors.Surface)
                                .border(1.dp, ToonColors.Border, RoundedCornerShape(10.dp))
                                .clickable { onChapterClick(ch.id) }
                                .padding(horizontal = 14.dp, vertical = 12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = label,
                                    style = MaterialTheme.typography.titleMedium,
                                    fontSize = 14.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                if (!ch.scanlationGroup.isNullOrBlank()) {
                                    Text(
                                        text = ch.scanlationGroup,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = ToonColors.TextMuted
                                    )
                                }
                            }
                            Icon(
                                imageVector = Icons.AutoMirrored.Rounded.ArrowForward,
                                contentDescription = "Read",
                                tint = ToonColors.TextSecondary,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ReaderScreen(
    chapterId: String,
    historyManager: HistoryManager,
    onBack: () -> Unit,
    onNavigateChapter: (String) -> Unit
) {
    var payload by remember { mutableStateOf<ChapterPagesResponse?>(null) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    var showOverlay by remember { mutableStateOf(true) }
    val listState = rememberLazyListState()

    LaunchedEffect(chapterId) {
        loading = true
        error = null
        runCatching { ToonTodayApi.getChapterPages(chapterId) }
            .onSuccess { res ->
                payload = res
                val label = buildChapterLabel(res.chapter)
                historyManager.record(
                    ReadingHistoryEntry(
                        titleId = res.title.id,
                        title = res.title.title,
                        coverUrl = null,
                        chapterId = res.chapter.id,
                        chapterLabel = label
                    )
                )
            }
            .onFailure { error = it.message ?: "Failed to load chapter pages" }
        loading = false
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null
            ) { showOverlay = !showOverlay }
    ) {
        when {
            loading -> {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = ToonColors.Primary)
                }
            }
            error != null || payload == null -> {
                ErrorRetryBlock(message = error ?: "Failed to load chapter", onRetry = onBack)
            }
            else -> {
                val data = payload!!
                LazyColumn(
                    state = listState,
                    modifier = Modifier.fillMaxSize()
                ) {
                    items(data.pages, key = { it.index }) { page ->
                        val imgUrl = ToonTodayApi.resolveImageUrl(page.url)
                        SubcomposeAsyncImage(
                            model = imgUrl,
                            contentDescription = "Page ${page.index + 1}",
                            contentScale = ContentScale.FillWidth,
                            modifier = Modifier.fillMaxWidth(),
                            loading = {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(340.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    CircularProgressIndicator(
                                        color = ToonColors.Primary,
                                        modifier = Modifier.size(26.dp)
                                    )
                                }
                            }
                        )
                    }

                    item {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp, vertical = 28.dp),
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            OutlinedButton(
                                onClick = { data.prevChapterId?.let(onNavigateChapter) },
                                enabled = data.prevChapterId != null,
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(10.dp)
                            ) {
                                Text("Previous")
                            }
                            Button(
                                onClick = { data.nextChapterId?.let(onNavigateChapter) },
                                enabled = data.nextChapterId != null,
                                modifier = Modifier.weight(1f),
                                colors = ButtonDefaults.buttonColors(containerColor = ToonColors.Primary),
                                shape = RoundedCornerShape(10.dp)
                            ) {
                                Text("Next Chapter")
                            }
                        }
                    }
                }

                AnimatedVisibility(
                    visible = showOverlay,
                    enter = fadeIn(),
                    exit = fadeOut(),
                    modifier = Modifier.align(Alignment.TopCenter)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(Color(0xCC000000))
                            .statusBarsPadding()
                            .padding(horizontal = 10.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        IconButton(onClick = onBack) {
                            Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White)
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = data.title.title,
                                style = MaterialTheme.typography.titleMedium,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "${buildChapterLabel(data.chapter)} • ${data.pages.size} pages",
                                style = MaterialTheme.typography.labelSmall,
                                color = ToonColors.TextSecondary
                            )
                        }
                    }
                }
            }
        }
    }
}

private fun buildChapterLabel(chapter: ChapterSummary): String {
    val num = chapter.chapter?.takeIf { it.isNotBlank() }
    val title = chapter.title?.takeIf { it.isNotBlank() }
    return when {
        num != null && title != null -> "Ch. $num - $title"
        num != null -> "Chapter $num"
        title != null -> title
        else -> "Chapter"
    }
}

@Composable
private fun BadgeChip(text: String, color: Color) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(6.dp))
            .background(color)
            .padding(horizontal = 8.dp, vertical = 3.dp)
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall,
            color = Color.White,
            fontWeight = FontWeight.SemiBold
        )
    }
}

@Composable
private fun SegmentTab(text: String, selected: Boolean, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(20.dp))
            .background(if (selected) ToonColors.Primary else ToonColors.SurfaceVariant)
            .clickable { onClick() }
            .padding(horizontal = 14.dp, vertical = 8.dp)
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelMedium,
            color = Color.White,
            fontWeight = FontWeight.SemiBold
        )
    }
}

@Composable
private fun ErrorRetryBlock(message: String, onRetry: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(text = message, style = MaterialTheme.typography.bodyMedium, color = ToonColors.TextSecondary)
        Spacer(Modifier.height(12.dp))
        Button(
            onClick = onRetry,
            colors = ButtonDefaults.buttonColors(containerColor = ToonColors.Primary),
            shape = RoundedCornerShape(10.dp)
        ) {
            Icon(Icons.Rounded.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(6.dp))
            Text("Retry")
        }
    }
}
