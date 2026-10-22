package com.airlystudio.involets.ui

import android.graphics.BitmapFactory
import android.util.Base64
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.airlystudio.involets.R
import com.airlystudio.involets.data.Snapshot

/* The product's paper, on a phone: the values app/skin.css resolves the
 * design system's tokens to, the same short list the Mac panel and the iPhone
 * copy (ios/Shared/Theme.swift). Light only. A colour added here that is not
 * in skin.css is how an app starts looking almost like the product. */
object Paper {
  val raised = Color(0xFFFFFFFF)          // --surface-raised / --surface-paper
  val sunken = Color(0xFFEDF1F3)          // --surface-sunken / --p-grey-1
  val grey2 = Color(0xFFDDE1E3)           // --p-grey-2
  val title = Color(0xFF000000)           // --text-title / --text-body
  val secondary = Color(0xFF474747)       // --text-secondary
  val muted = Color(0xFF616161)           // --text-muted
  /* the one blue, #B0E1F5: a fill, never words */
  val accent = Color(0xFFB0E1F5)          // --accent
  val accentSurface = Color(0xFFD8F0FA)   // --accent-surface
  val butter = Color(0xFFFEF3D5)          // --paper-butter
  val butterEdge = Color(0xFFFEE5A0)      // --edge-butter
  val cream = Color(0xFFEDF1F3)           // --paper-cream
  val lavender = Color(0xFFF1F9FD)        // --paper-lavender
  val coral = Color(0xFFA0261E)           // --ink-coral: what ends something
  val hairline = Color(0x14000000)        // --border-hairline
  val border = Color(0x21000000)          // --border-subtle
}

/* Inter for words, Inter Tight for figures: the site's own faces
   (public/app/fonts), cut to Regular and Medium by scripts/fonts.py. */
val Inter = FontFamily(Font(R.font.inter_regular, FontWeight.Normal), Font(R.font.inter_medium, FontWeight.Medium))
val InterTight = FontFamily(Font(R.font.inter_tight_regular, FontWeight.Normal), Font(R.font.inter_tight_medium, FontWeight.Medium))

fun sans(size: Int, weight: FontWeight = FontWeight.Normal, color: Color = Paper.title, tracking: TextUnit = TextUnit.Unspecified) =
  TextStyle(fontFamily = Inter, fontSize = size.sp, fontWeight = weight, color = color, letterSpacing = tracking)

fun figure(size: Int, weight: FontWeight = FontWeight.Normal, color: Color = Paper.title) =
  TextStyle(fontFamily = InterTight, fontSize = size.sp, fontWeight = weight, color = color)

@Composable
fun InvoletsTheme(content: @Composable () -> Unit) {
  MaterialTheme(
    colorScheme = lightColorScheme(
      primary = Paper.title, onPrimary = Paper.raised,
      secondary = Paper.title, onSecondary = Paper.raised,
      background = Paper.raised, onBackground = Paper.title,
      surface = Paper.raised, onSurface = Paper.title, onSurfaceVariant = Paper.secondary,
      surfaceContainer = Paper.raised, surfaceContainerLow = Paper.raised, surfaceContainerHigh = Paper.raised,
      surfaceContainerHighest = Paper.sunken, surfaceVariant = Paper.sunken,
      primaryContainer = Paper.accent, onPrimaryContainer = Paper.title,
      secondaryContainer = Paper.accentSurface, onSecondaryContainer = Paper.title,
      outline = Paper.border, outlineVariant = Paper.hairline, error = Paper.coral,
    ),
    typography = MaterialTheme.typography.run {
      copy(
        bodyLarge = bodyLarge.copy(fontFamily = Inter), bodyMedium = bodyMedium.copy(fontFamily = Inter),
        bodySmall = bodySmall.copy(fontFamily = Inter), labelLarge = labelLarge.copy(fontFamily = Inter),
        labelMedium = labelMedium.copy(fontFamily = Inter), labelSmall = labelSmall.copy(fontFamily = Inter),
        titleLarge = titleLarge.copy(fontFamily = InterTight), titleMedium = titleMedium.copy(fontFamily = Inter),
        titleSmall = titleSmall.copy(fontFamily = Inter), headlineSmall = headlineSmall.copy(fontFamily = InterTight),
      )
    },
    content = content,
  )
}

/* Lucide, as the extension, the Mac and the iPhone draw: vector drawables
   written by scripts/assets.mjs, tinted with whatever ink they are given. */
@Composable
fun Glyph(id: Int, size: Dp = 16.dp, color: Color = Paper.title, modifier: Modifier = Modifier) {
  Icon(painterResource(id), contentDescription = null, modifier = modifier.size(size), tint = color)
}

@Composable
fun Wordmark(height: Dp = 18.dp) {
  Image(painterResource(R.drawable.wordmark), contentDescription = "Involets",
    modifier = Modifier.height(height).aspectRatio(1481f / 298f), colorFilter = ColorFilter.tint(Paper.title))
}

/* The account's picture: an uploaded photo wins, then one of the sixteen
   drawn avatars, then the first letter on the one blue. */
@Composable
fun AvatarView(who: Snapshot.Who?, size: Dp = 30.dp) {
  val context = LocalContext.current
  val image: ImageBitmap? = remember(who?.photo, who?.avatar) {
    val photo = who?.photo
    val fromPhoto = if (photo != null && photo.startsWith("data:") && ',' in photo) runCatching {
      val bytes = Base64.decode(photo.substringAfter(','), Base64.DEFAULT)
      BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
    }.getOrNull() else null
    fromPhoto ?: run {
      val id = who?.avatar?.takeIf { it.startsWith("av-") } ?: "av-01"
      val res = context.resources.getIdentifier("avatar_" + id.removePrefix("av-"), "drawable", context.packageName)
      if (res != 0) runCatching { BitmapFactory.decodeResource(context.resources, res)?.asImageBitmap() }.getOrNull() else null
    }
  }
  val shape = Modifier.size(size).clip(CircleShape).border(1.dp, Color(0x1A000000), CircleShape)
  if (image != null) {
    Image(image, contentDescription = null, modifier = shape, contentScale = ContentScale.Crop)
  } else {
    Box(shape.background(Paper.accent), contentAlignment = Alignment.Center) {
      Text((who?.name ?: who?.email ?: "?").take(1).uppercase(), style = sans((size.value * 0.42f).toInt(), FontWeight.Medium))
    }
  }
}
