package __PACKAGE__.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

class Fonts(val display: FontFamily, val body: FontFamily)

val LocalTokens = staticCompositionLocalOf { LightTokens }

@Composable
fun AppTheme(language: String, fonts: Fonts, dark: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    val t = if (dark) DarkTokens else LightTokens
    val colors = (if (dark) darkColorScheme() else lightColorScheme()).copy(
        primary = t.primary, onPrimary = t.onPrimary, primaryContainer = t.primarySoft, onPrimaryContainer = t.onPrimarySoft,
        secondary = t.accent, secondaryContainer = t.primarySoft, onSecondaryContainer = t.onPrimarySoft,
        background = t.background, onBackground = t.text, surface = t.background, onSurface = t.text,
        surfaceVariant = t.sunken, onSurfaceVariant = t.muted, surfaceContainer = t.card, surfaceContainerLow = t.card,
        surfaceContainerHigh = t.card, surfaceContainerHighest = t.sunken, outline = t.line, outlineVariant = t.line, error = t.danger,
    )
    fun display(size: Int, weight: Int = 700) = TextStyle(fontFamily = fonts.display, fontWeight = FontWeight(weight), fontSize = size.sp, lineHeight = (size * 1.2).sp, letterSpacing = (-0.4).sp)
    fun body(size: Int, weight: Int = 400) = TextStyle(fontFamily = fonts.body, fontWeight = FontWeight(weight), fontSize = size.sp, lineHeight = (size * 1.4).sp)
    val type = Typography(
        displaySmall = display(32, 700), headlineMedium = display(25), titleLarge = display(19, 600), titleMedium = body(17, 700),
        bodyLarge = body(17), bodyMedium = body(15), bodySmall = body(13), labelLarge = body(16, 700), labelMedium = body(13, 600), labelSmall = body(12, 600),
    )
    CompositionLocalProvider(LocalTokens provides t, LocalStrings provides Strings(language)) {
        MaterialTheme(colors, Shapes(small = RoundedCornerShape(14.dp), medium = RoundedCornerShape(20.dp), large = RoundedCornerShape(28.dp)), type, content)
    }
}

/** The brand gradient, the same as on the site. */
@Composable
fun heroBrush(): Brush = LocalTokens.current.let { Brush.linearGradient(listOf(it.heroTop, it.heroMid, it.heroBottom)) }

val OnHero = Color.White
