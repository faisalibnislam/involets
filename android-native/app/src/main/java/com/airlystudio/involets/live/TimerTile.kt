package com.airlystudio.involets.live

import android.graphics.drawable.Icon
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import com.airlystudio.involets.InvoletsApp
import com.airlystudio.involets.R
import com.airlystudio.involets.data.Client
import kotlinx.coroutines.launch

/* The Quick Settings tile: on while a timer runs (its project under the name),
   off when nothing does; a tap stops it, or starts again on what you were
   last doing. Signed out, it is unavailable. */
class TimerTile : TileService() {
  override fun onStartListening() {
    super.onStartListening()
    draw()
  }

  private fun draw() {
    val tile = qsTile ?: return
    val clock = RunningClock.of(Client.cached())
    tile.icon = Icon.createWithResource(this, R.drawable.ic_stat_involets)
    tile.label = getString(R.string.tile_label)
    when {
      !Client.signedIn -> { tile.state = Tile.STATE_UNAVAILABLE; tile.subtitle = "Signed out" }
      clock != null -> { tile.state = Tile.STATE_ACTIVE; tile.subtitle = clock.project }
      else -> { tile.state = Tile.STATE_INACTIVE; tile.subtitle = "Not running" }
    }
    tile.updateTile()
  }

  override fun onClick() {
    super.onClick()
    if (!Client.signedIn) return
    val running = RunningClock.of(Client.cached()) != null
    qsTile?.let { it.state = if (running) Tile.STATE_INACTIVE else Tile.STATE_ACTIVE; it.updateTile() }
    InvoletsApp.scope.launch {
      if (running) { Live.sync(applicationContext, null); Client.stop() } else TimerReceiver.startLatest()
      Live.refresh(applicationContext)
      draw()
    }
  }
}
