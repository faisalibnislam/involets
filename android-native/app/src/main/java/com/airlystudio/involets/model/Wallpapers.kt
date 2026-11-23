package com.airlystudio.involets.model

import com.airlystudio.involets.data.Vault

/* The desk's wallpapers, the same five as WALLPAPERS in
 * public/app/involets-desktop.jsx, each in its 4K cut (carried in from the
 * site at build time). ONE CHOICE, THE DESK'S: the pick is the desk's own
 * `paper` in desk:state, so a pick here changes the desk and the iPhone, and
 * theirs shows here. The device keeps the last one it knew
 * (involet.wallpaper.v1) for the sign-in screen and a start with no
 * connection. A wallpaper no longer offered, or none, gets the default. */
data class Wallpaper(val id: String, val label: String, val file: String, val top: Long, val foot: Long) {
  val path: String get() = "wallpapers/$file"
  val thumb: String get() = "wallpapers/$id-thumb.jpg"

  companion object {
    val all = listOf(
      Wallpaper("bliss-mls-1", "Involets Bliss", "bliss-mls-1-4k.jpg", 0xFF50BCF6, 0xFF73A539),
      Wallpaper("dreamy-hills", "Dreamy hills", "dreamy-hills-4k.webp", 0xFF3AB9FE, 0xFF1588BF),
      Wallpaper("misty-mountains", "Misty mountains", "misty-mountains-4k.webp", 0xFF49B3FE, 0xFFCAE1F7),
      Wallpaper("serene-hills", "Serene hills", "serene-hills-4k.webp", 0xFF37AEFD, 0xFF5F9613),
      Wallpaper("sunny-hills", "Sunny hills", "sunny-hills-4k.webp", 0xFF27A7FE, 0xFF82AF11),
    )
    val standard = all[0]
    fun named(id: String?): Wallpaper = all.firstOrNull { it.id == id } ?: standard
    val remembered: Wallpaper get() = named(Vault.wallpaper)
  }
}
