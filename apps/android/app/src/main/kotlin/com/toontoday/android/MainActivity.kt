package com.toontoday.android

import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bookmarks
import androidx.compose.material.icons.rounded.Explore
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.toontoday.android.data.local.HistoryManager
import com.toontoday.android.data.local.LibraryManager
import com.toontoday.android.ui.screens.BrowseScreen
import com.toontoday.android.ui.screens.DiscoverScreen
import com.toontoday.android.ui.screens.LibraryScreen
import com.toontoday.android.ui.screens.ReaderScreen
import com.toontoday.android.ui.screens.TitleDetailScreen
import com.toontoday.android.ui.theme.ToonColors
import com.toontoday.android.ui.theme.ToonTodayTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT)
        )
        setContent {
            ToonTodayTheme {
                val libraryManager = remember { LibraryManager(applicationContext) }
                val historyManager = remember { HistoryManager(applicationContext) }
                ToonTodayApp(
                    libraryManager = libraryManager,
                    historyManager = historyManager
                )
            }
        }
    }
}

private sealed class BottomTab(val route: String, val label: String, val icon: ImageVector) {
    data object Discover : BottomTab("discover", "Discover", Icons.Rounded.Explore)
    data object Browse : BottomTab("browse", "Browse", Icons.Rounded.Search)
    data object Library : BottomTab("library", "Library", Icons.Rounded.Bookmarks)
}

@Composable
private fun ToonTodayApp(
    libraryManager: LibraryManager,
    historyManager: HistoryManager
) {
    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = backStackEntry?.destination?.route
    val tabs = listOf(BottomTab.Discover, BottomTab.Browse, BottomTab.Library)
    val showBottomBar = currentRoute in tabs.map { it.route }

    fun openTitle(titleId: String) {
        navController.navigate("title/${Uri.encode(titleId)}")
    }

    fun openReader(chapterId: String, replaceCurrent: Boolean = false) {
        val route = "reader/${Uri.encode(chapterId)}"
        if (replaceCurrent) {
            navController.navigate(route) {
                popUpTo("reader/{chapterId}") { inclusive = true }
            }
        } else {
            navController.navigate(route)
        }
    }

    Scaffold(
        containerColor = ToonColors.Background,
        bottomBar = {
            if (showBottomBar) {
                CompactBottomBar(
                    tabs = tabs,
                    currentRoute = currentRoute,
                    onSelect = { tab ->
                        navController.navigate(tab.route) {
                            popUpTo(navController.graph.findStartDestination().id) {
                                saveState = true
                            }
                            launchSingleTop = true
                            restoreState = true
                        }
                    }
                )
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(bottom = if (showBottomBar) innerPadding.calculateBottomPadding() else 0.dp)
        ) {
            NavHost(
                navController = navController,
                startDestination = BottomTab.Discover.route
            ) {
                composable(BottomTab.Discover.route) {
                    DiscoverScreen(
                        historyManager = historyManager,
                        onTitleClick = ::openTitle,
                        onContinueClick = { chapterId -> openReader(chapterId) },
                        onSearchClick = {
                            navController.navigate(BottomTab.Browse.route) {
                                popUpTo(navController.graph.findStartDestination().id) {
                                    saveState = true
                                }
                                launchSingleTop = true
                                restoreState = true
                            }
                        }
                    )
                }

                composable(BottomTab.Browse.route) {
                    BrowseScreen(onTitleClick = ::openTitle)
                }

                composable(BottomTab.Library.route) {
                    LibraryScreen(
                        libraryManager = libraryManager,
                        historyManager = historyManager,
                        onTitleClick = ::openTitle,
                        onChapterClick = { chapterId -> openReader(chapterId) }
                    )
                }

                composable(
                    route = "title/{titleId}",
                    arguments = listOf(navArgument("titleId") { type = NavType.StringType })
                ) { entry ->
                    val encoded = entry.arguments?.getString("titleId") ?: return@composable
                    val titleId = Uri.decode(encoded)
                    TitleDetailScreen(
                        titleId = titleId,
                        libraryManager = libraryManager,
                        historyManager = historyManager,
                        onBack = { navController.popBackStack() },
                        onChapterClick = { chapterId -> openReader(chapterId) }
                    )
                }

                composable(
                    route = "reader/{chapterId}",
                    arguments = listOf(navArgument("chapterId") { type = NavType.StringType })
                ) { entry ->
                    val encoded = entry.arguments?.getString("chapterId") ?: return@composable
                    val chapterId = Uri.decode(encoded)
                    ReaderScreen(
                        chapterId = chapterId,
                        historyManager = historyManager,
                        onBack = { navController.popBackStack() },
                        onNavigateChapter = { nextId -> openReader(nextId, replaceCurrent = true) }
                    )
                }
            }
        }
    }
}

@Composable
private fun CompactBottomBar(
    tabs: List<BottomTab>,
    currentRoute: String?,
    onSelect: (BottomTab) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(Color(0xF009090D))
            .border(width = 1.dp, color = ToonColors.Border)
            .navigationBarsPadding()
            .padding(horizontal = 12.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceEvenly,
        verticalAlignment = Alignment.CenterVertically
    ) {
        tabs.forEach { tab ->
            val selected = currentRoute == tab.route
            Column(
                modifier = Modifier
                    .clip(RoundedCornerShape(12.dp))
                    .background(if (selected) ToonColors.PrimarySoft else Color.Transparent)
                    .clickable { onSelect(tab) }
                    .padding(horizontal = 20.dp, vertical = 6.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Icon(
                    imageVector = tab.icon,
                    contentDescription = tab.label,
                    tint = if (selected) ToonColors.Primary else ToonColors.TextMuted,
                    modifier = Modifier.size(22.dp)
                )
                Text(
                    text = tab.label,
                    style = MaterialTheme.typography.labelSmall,
                    color = if (selected) ToonColors.TextPrimary else ToonColors.TextMuted
                )
            }
        }
    }
}
