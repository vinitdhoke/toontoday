package com.toontoday.android.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.toontoday.android.R

object ToonColors {
    val Background = Color(0xFF000000)
    val Surface = Color(0xFF0C0C10)
    val SurfaceVariant = Color(0xFF16161D)
    val Border = Color(0xFF262630)
    val Primary = Color(0xFFE50914)
    val PrimarySoft = Color(0x33E50914)
    val AccentAmber = Color(0xFFF59E0B)
    val TextPrimary = Color(0xFFFFFFFF)
    val TextSecondary = Color(0xFFA1A1AA)
    val TextMuted = Color(0xFF71717A)
}

val SoraFontFamily = FontFamily(
    Font(R.font.sora_regular, FontWeight.Normal),
    Font(R.font.sora_medium, FontWeight.Medium),
    Font(R.font.sora_semibold, FontWeight.SemiBold),
    Font(R.font.sora_bold, FontWeight.Bold)
)

private val ToonColorScheme = darkColorScheme(
    primary = ToonColors.Primary,
    onPrimary = Color.White,
    secondary = ToonColors.AccentAmber,
    background = ToonColors.Background,
    onBackground = ToonColors.TextPrimary,
    surface = ToonColors.Surface,
    onSurface = ToonColors.TextPrimary,
    surfaceVariant = ToonColors.SurfaceVariant,
    onSurfaceVariant = ToonColors.TextSecondary,
    outline = ToonColors.Border
)

private val ToonTypography = Typography(
    headlineMedium = TextStyle(
        fontFamily = SoraFontFamily,
        fontWeight = FontWeight.Bold,
        fontSize = 22.sp,
        lineHeight = 28.sp,
        color = ToonColors.TextPrimary
    ),
    titleLarge = TextStyle(
        fontFamily = SoraFontFamily,
        fontWeight = FontWeight.Bold,
        fontSize = 18.sp,
        lineHeight = 24.sp,
        color = ToonColors.TextPrimary
    ),
    titleMedium = TextStyle(
        fontFamily = SoraFontFamily,
        fontWeight = FontWeight.SemiBold,
        fontSize = 15.sp,
        lineHeight = 20.sp,
        color = ToonColors.TextPrimary
    ),
    bodyMedium = TextStyle(
        fontFamily = SoraFontFamily,
        fontWeight = FontWeight.Normal,
        fontSize = 13.sp,
        lineHeight = 19.sp,
        color = ToonColors.TextSecondary
    ),
    labelMedium = TextStyle(
        fontFamily = SoraFontFamily,
        fontWeight = FontWeight.Medium,
        fontSize = 11.sp,
        lineHeight = 14.sp,
        color = ToonColors.TextSecondary
    ),
    labelSmall = TextStyle(
        fontFamily = SoraFontFamily,
        fontWeight = FontWeight.Medium,
        fontSize = 10.sp,
        lineHeight = 12.sp,
        color = ToonColors.TextMuted
    )
)

@Composable
fun ToonTodayTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = ToonColorScheme,
        typography = ToonTypography,
        content = content
    )
}
