package com.airlystudio.involets.ui

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.LruCache
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.util.Base64

/* Pictures kept as data URLs on the account (a client's logo, a company's
 * mark, a person's photo), the sixteen drawn avatars and the wallpapers, both
 * carried in from the site at build time (assets/avatars, assets/wallpapers). */
object Pictures {
  /* bounded: the key is the whole data URL, up to 200 KB a photo */
  private val data = object : LruCache<String, ImageBitmap>(48) {}
  private val assets = object : LruCache<String, ImageBitmap>(24) {}

  fun fromDataUrl(url: String?): ImageBitmap? {
    if (url == null || !url.startsWith("data:")) return null
    data.get(url)?.let { return it }
    val comma = url.indexOf(',').takeIf { it > 0 } ?: return null
    val bytes = runCatching { Base64.getMimeDecoder().decode(url.substring(comma + 1)) }.getOrNull() ?: return null
    val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap() ?: return null
    data.put(url, bmp)
    return bmp
  }

  /* An asset decoded to about `width` pixels wide: a 4K wallpaper is far more
     than a phone's screen needs, and the memory is the phone's. */
  suspend fun asset(context: Context, path: String, width: Int = 0): ImageBitmap? {
    val key = "$path@$width"
    assets.get(key)?.let { return it }
    return withContext(Dispatchers.IO) { assetNow(context, path, width) }
  }

  /* The same, on the calling thread: for a preview, which draws one frame and
     cannot wait for a coroutine. */
  fun assetNow(context: Context, path: String, width: Int = 0): ImageBitmap? {
    val key = "$path@$width"
    assets.get(key)?.let { return it }
    return runCatching {
      val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      context.assets.open(path).use { BitmapFactory.decodeStream(it, null, bounds) }
      var sample = 1
      if (width > 0) while (bounds.outWidth / (sample * 2) >= width) sample *= 2
      val opts = BitmapFactory.Options().apply { inSampleSize = sample }
      context.assets.open(path).use { BitmapFactory.decodeStream(it, null, opts) }?.asImageBitmap()
    }.getOrNull()?.also { assets.put(key, it) }
  }

  /* A picture the person chose, cut to a square of `side` pixels, as a JPEG
     data URL (the desk's squareImage). */
  suspend fun square(context: Context, uri: Uri, side: Int = 128, quality: Int = 85): String? = withContext(Dispatchers.IO) {
    runCatching {
      val src = context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it) } ?: return@runCatching null
      val s = minOf(src.width, src.height)
      val cropped = Bitmap.createBitmap(src, (src.width - s) / 2, (src.height - s) / 2, s, s)
      val scaled = Bitmap.createScaledBitmap(cropped, side, side, true)
      val out = ByteArrayOutputStream()
      scaled.compress(Bitmap.CompressFormat.JPEG, quality, out)
      "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(out.toByteArray())
    }.getOrNull()
  }
}

@Composable
fun AssetImage(path: String, modifier: Modifier = Modifier, width: Int = 0, scale: ContentScale = ContentScale.Crop, description: String? = null) {
  val context = LocalContext.current
  val inspecting = LocalInspectionMode.current
  var img by remember(path, width) { mutableStateOf(if (inspecting) Pictures.assetNow(context, path, width) else null) }
  LaunchedEffect(path, width) { if (!inspecting) img = Pictures.asset(context, path, width) }
  img?.let { Image(it, description, modifier, contentScale = scale) } ?: Box(modifier)
}

/* A client's or company's mark: the logo, else the first letter. */
@Composable
fun Mark(name: String, logo: String?, size: Dp = 36.dp, shape: Shape = CircleShape, fill: Color = paper.sunk) {
  val img = remember(logo) { Pictures.fromDataUrl(logo) }
  Box(Modifier.size(size).clip(shape).background(fill), contentAlignment = Alignment.Center) {
    if (img != null) Image(img, null, Modifier.size(size), contentScale = ContentScale.Crop)
    else Text(name.trim().take(1).uppercase(), style = Type.item.copy(fontSize = (size.value * 0.42f).sp), color = paper.ink)
  }
}

/* A person: their photo, else their drawn avatar (av-01 … av-16). */
@Composable
fun Avatar(avatar: String?, photo: String?, name: String, size: Dp = 36.dp) {
  val img = remember(photo) { Pictures.fromDataUrl(photo) }
  if (img != null) {
    Image(img, name, Modifier.size(size).clip(CircleShape), contentScale = ContentScale.Crop)
    return
  }
  val id = avatar?.takeIf { it.matches(Regex("av-\\d+")) } ?: "av-01"
  Box(Modifier.size(size).clip(CircleShape).background(paper.blue)) {
    AssetImage("avatars/$id.png", Modifier.size(size), width = 192, description = name)
  }
}
