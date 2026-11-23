package com.airlystudio.involets.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.airlystudio.involets.R

/* The product's paper, on Android (public/app/skin.css):
 *
 * - Eight colours and tints of them: yellow, green, two greys, white, black
 *   and the one blue, #B0E1F5, which is a fill and never words. Red is the one
 *   exception, kept for overdue money and destructive actions.
 * - The brand colours are fills, not inks: where a colour would be words, the
 *   words are black (white in the dark) and the colour moves to the dot, the
 *   pill or the tile beside them.
 * - Inter for words, Inter Tight for titles and figures; most text Regular,
 *   emphasis Medium, nothing bold.
 * - Every control a pill; cards 14, sheets and dialogs 18.
 *
 * Not dynamic colour: Involets keeps its own identity on every device. Dark
 * follows the system, with the same fills on a dark paper. */
@Immutable
data class Paper(
  val page: Color,
  val card: Color,
  val raised: Color,
  val sunk: Color,
  val line: Color,
  val ink: Color,
  val muted: Color,
  val faint: Color,
  val blue: Color,
  val blueSoft: Color,
  val yellow: Color,
  val yellowSoft: Color,
  val green: Color,
  val greenSoft: Color,
  val red: Color,
  val redInk: Color,
  val redSoft: Color,
  /* the black pill and the words on it */
  val primary: Color,
  val onPrimary: Color,
  val dark: Boolean,
)

val LightPaper = Paper(
  page = Color(0xFFF7F9FA), card = Color.White, raised = Color.White, sunk = Color(0xFFEDF1F3), line = Color(0xFFDDE1E3),
  ink = Color.Black, muted = Color(0xFF55606A), faint = Color(0xFF8A949C),
  blue = Color(0xFFB0E1F5), blueSoft = Color(0xFFDDF1FA), yellow = Color(0xFFFDCA41), yellowSoft = Color(0xFFFFF2CC),
  green = Color(0xFF1DCB78), greenSoft = Color(0xFFD2F5E4), red = Color(0xFFE5372B), redInk = Color(0xFFA0261E),
  redSoft = Color(0xFFFBE1DF), primary = Color.Black, onPrimary = Color.White, dark = false,
)

val DarkPaper = Paper(
  page = Color(0xFF111315), card = Color(0xFF1B1E21), raised = Color(0xFF23272B), sunk = Color(0xFF2A2F33), line = Color(0xFF353B40),
  ink = Color.White, muted = Color(0xFFB0B9C1), faint = Color(0xFF7F8A93),
  blue = Color(0xFFB0E1F5), blueSoft = Color(0xFF2B3B43), yellow = Color(0xFFFDCA41), yellowSoft = Color(0xFF3D3420),
  green = Color(0xFF1DCB78), greenSoft = Color(0xFF1C3A2C), red = Color(0xFFFF6B5F), redInk = Color(0xFFFF8A80),
  redSoft = Color(0xFF3E2220), primary = Color.White, onPrimary = Color.Black, dark = true,
)

val LocalPaper = staticCompositionLocalOf { LightPaper }

object Face {
  val sans = FontFamily(Font(R.font.inter_regular, FontWeight.Normal), Font(R.font.inter_medium, FontWeight.Medium))
  val tight = FontFamily(Font(R.font.inter_tight_regular, FontWeight.Normal), Font(R.font.inter_tight_medium, FontWeight.Medium))
}

/* The six levels of THE TYPE SYSTEM in skin.css, and the figures. */
object Type {
  val pageTitle = TextStyle(fontFamily = Face.tight, fontWeight = FontWeight.Medium, fontSize = 26.sp, lineHeight = 32.sp, letterSpacing = (-0.3).sp)
  val section = TextStyle(fontFamily = Face.tight, fontWeight = FontWeight.Medium, fontSize = 17.sp, lineHeight = 22.sp)
  val item = TextStyle(fontFamily = Face.sans, fontWeight = FontWeight.Medium, fontSize = 15.sp, lineHeight = 20.sp)
  val body = TextStyle(fontFamily = Face.sans, fontWeight = FontWeight.Normal, fontSize = 14.sp, lineHeight = 20.sp)
  val support = TextStyle(fontFamily = Face.sans, fontWeight = FontWeight.Normal, fontSize = 13.sp, lineHeight = 18.sp)
  val micro = TextStyle(fontFamily = Face.sans, fontWeight = FontWeight.Medium, fontSize = 12.sp, lineHeight = 16.sp)
  val eyebrow = TextStyle(fontFamily = Face.sans, fontWeight = FontWeight.Medium, fontSize = 11.sp, lineHeight = 14.sp, letterSpacing = 0.6.sp)
  val figureS = TextStyle(fontFamily = Face.tight, fontWeight = FontWeight.Medium, fontSize = 20.sp, lineHeight = 24.sp)
  val figureM = TextStyle(fontFamily = Face.tight, fontWeight = FontWeight.Medium, fontSize = 24.sp, lineHeight = 30.sp)
  val figureL = TextStyle(fontFamily = Face.tight, fontWeight = FontWeight.Medium, fontSize = 32.sp, lineHeight = 38.sp, letterSpacing = (-0.4).sp)
  val timer = TextStyle(fontFamily = Face.tight, fontWeight = FontWeight.Medium, fontSize = 34.sp, lineHeight = 40.sp, letterSpacing = (-0.4).sp)
}

object Corner {
  val small = RoundedCornerShape(8.dp)
  val inner = RoundedCornerShape(10.dp)
  val card = RoundedCornerShape(14.dp)
  val sheet = RoundedCornerShape(18.dp)
  val pill = RoundedCornerShape(percent = 50)
}

private fun scheme(p: Paper): ColorScheme {
  val base = if (p.dark) darkColorScheme() else lightColorScheme()
  return base.copy(
    primary = p.primary, onPrimary = p.onPrimary,
    primaryContainer = p.blue, onPrimaryContainer = Color.Black,
    secondary = p.ink, onSecondary = p.page,
    secondaryContainer = p.blue, onSecondaryContainer = Color.Black,
    tertiary = p.green, onTertiary = Color.Black,
    tertiaryContainer = p.yellow, onTertiaryContainer = Color.Black,
    background = p.page, onBackground = p.ink,
    surface = p.card, onSurface = p.ink, surfaceVariant = p.sunk, onSurfaceVariant = p.muted,
    surfaceContainerLowest = p.card, surfaceContainerLow = p.page, surfaceContainer = p.card,
    surfaceContainerHigh = p.raised, surfaceContainerHighest = p.sunk, surfaceBright = p.card, surfaceDim = p.sunk,
    inverseSurface = p.ink, inverseOnSurface = p.page, inversePrimary = p.blue,
    outline = p.line, outlineVariant = p.line,
    error = p.red, onError = Color.White, errorContainer = p.redSoft, onErrorContainer = p.redInk,
    scrim = Color.Black,
  )
}

private val typography = Typography().let { t ->
  t.copy(
    displayLarge = Type.figureL, displayMedium = Type.figureL, displaySmall = Type.figureM,
    headlineLarge = Type.pageTitle, headlineMedium = Type.pageTitle, headlineSmall = Type.section,
    titleLarge = Type.pageTitle.copy(fontSize = 22.sp, lineHeight = 28.sp), titleMedium = Type.section, titleSmall = Type.item,
    bodyLarge = Type.body.copy(fontSize = 15.sp), bodyMedium = Type.body, bodySmall = Type.support,
    labelLarge = Type.item.copy(fontSize = 14.sp), labelMedium = Type.micro, labelSmall = Type.eyebrow,
  )
}

private val shapes = Shapes(
  extraSmall = Corner.small, small = Corner.inner, medium = Corner.card, large = Corner.sheet, extraLarge = Corner.sheet,
)

@Composable
fun InvoletsTheme(dark: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
  val p = if (dark) DarkPaper else LightPaper
  CompositionLocalProvider(LocalPaper provides p) {
    MaterialTheme(colorScheme = scheme(p), typography = typography, shapes = shapes, content = content)
  }
}

val paper: Paper @Composable get() = LocalPaper.current

/* The desk's app tiles (FC in public/app/involets-icons.jsx) and which take a
   black glyph (FC_LIGHT): yellow and the blues. */
enum class AppTint(val hex: Long, val light: Boolean) {
  Blue(0xFFB0E1F5, true), Sky(0xFFCDECF9, true), Teal(0xFF15B3A4, false), Green(0xFF1DBF73, false),
  Yellow(0xFFFDCA41, true), Orange(0xFFFF8740, false), Red(0xFFF05454, false), Pink(0xFFEE6AA7, false),
  Violet(0xFF7C63F2, false), Graphite(0xFF2A2E35, false), Slate(0xFF7D8996, false), Royal(0xFF2F6BFF, false),
  Navy(0xFF1A2F5E, false),
}
