package com.airlystudio.involets.live

import android.content.Context
import android.os.SystemClock
import android.widget.RemoteViews
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.action.actionStartActivity
import androidx.glance.action.clickable
import androidx.glance.appwidget.AndroidRemoteViews
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.action.actionSendBroadcast
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.appwidget.updateAll
import androidx.glance.background
import androidx.glance.color.ColorProvider
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.layout.width
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import com.airlystudio.involets.MainActivity
import com.airlystudio.involets.R
import com.airlystudio.involets.data.Client
import com.airlystudio.involets.data.DeskStore
import com.airlystudio.involets.data.Money
import com.airlystudio.involets.data.hhmm
import com.airlystudio.involets.data.jnum
import com.airlystudio.involets.data.jobj
import com.airlystudio.involets.data.jstr
import com.airlystudio.involets.data.parseJson
import com.airlystudio.involets.data.str
import com.airlystudio.involets.data.num

/* The home screen widgets, in Glance, on the product's paper:
 *
 * - Timer: today's total and Start, or the running clock (a Chronometer the
 *   launcher counts itself) with Stop. Also on the lock screen where a
 *   launcher allows it.
 * - Money: unbilled, outstanding and overdue, in the space this device is in,
 *   from the figures the app and the quarter-hourly refresh keep. */
private object Ink {
  val paper = ColorProvider(day = Color.White, night = Color(0xFF1C1F22))
  val ink = ColorProvider(day = Color.Black, night = Color.White)
  val muted = ColorProvider(day = Color(0xFF55606A), night = Color(0xFFB0B9C1))
  val pill = ColorProvider(day = Color.Black, night = Color.White)
  val pillInk = ColorProvider(day = Color.White, night = Color.Black)
  val red = ColorProvider(day = Color(0xFFA0261E), night = Color(0xFFFF8A80))
  val blue = ColorProvider(day = Color(0xFFB0E1F5), night = Color(0xFFB0E1F5))
}

object Widgets {
  suspend fun updateAll(context: Context) {
    runCatching { TimerWidget().updateAll(context) }
    runCatching { MoneyWidget().updateAll(context) }
  }

  /* The money widget's figures, kept whenever the desk's records are read. */
  fun keepFigures(context: Context, desk: DeskStore) {
    val o = jobj(
      "unbilled" to jnum(desk.unbilledTotal), "outstanding" to jnum(desk.outstanding),
      "overdue" to jnum(desk.overdue.sumOf { it.total }), "overdueCount" to jnum(desk.overdue.size.toDouble()),
      "code" to jstr(desk.business.code), "space" to jstr(desk.team?.name ?: "Personal"),
    )
    context.getSharedPreferences("involets", Context.MODE_PRIVATE).edit().putString("figures", o.toString()).apply()
  }

  fun figures(context: Context) = parseJson(context.getSharedPreferences("involets", Context.MODE_PRIVATE).getString("figures", null) ?: "")
}

class TimerWidget : GlanceAppWidget() {
  override suspend fun provideGlance(context: Context, id: GlanceId) {
    val snap = Client.cached()
    val clock = RunningClock.of(snap)
    val signedIn = Client.signedIn
    val today = snap?.todayMinutes ?: 0
    provideContent { TimerBody(context, signedIn, clock, today) }
  }

  @Composable
  private fun TimerBody(context: Context, signedIn: Boolean, clock: RunningClock?, today: Int) {
    Column(
      GlanceModifier.fillMaxSize().background(Ink.paper).cornerRadius(22.dp).padding(16.dp)
        .clickable(actionStartActivity<MainActivity>()),
      verticalAlignment = Alignment.Vertical.CenterVertically,
    ) {
      Row(verticalAlignment = Alignment.Vertical.CenterVertically) {
        Box(GlanceModifier.size(8.dp).cornerRadius(4.dp).background(if (clock != null) Ink.blue else Ink.muted)) {}
        Spacer(GlanceModifier.width(6.dp))
        Text(if (clock != null) clock.project else "Today", maxLines = 1,
          style = TextStyle(color = Ink.muted, fontSize = 13.sp, fontWeight = FontWeight.Medium))
      }
      Spacer(GlanceModifier.height(4.dp))
      if (!signedIn) {
        Text("Sign in to Involets", style = TextStyle(color = Ink.ink, fontSize = 18.sp))
        return@Column
      }
      if (clock != null) {
        val rv = RemoteViews(context.packageName, R.layout.widget_chronometer)
        rv.setChronometer(R.id.clock, SystemClock.elapsedRealtime() - (System.currentTimeMillis() - clock.anchor), null, true)
        AndroidRemoteViews(rv)
      } else {
        Text(hhmm(today), style = TextStyle(color = Ink.ink, fontSize = 30.sp, fontWeight = FontWeight.Medium))
      }
      Spacer(GlanceModifier.height(10.dp))
      Row(
        GlanceModifier.cornerRadius(20.dp).background(Ink.pill).padding(horizontal = 14.dp, vertical = 8.dp)
          .clickable(actionSendBroadcast(TimerReceiver.pendingIntentFor(context, if (clock != null) TimerReceiver.STOP else TimerReceiver.START_LATEST))),
        verticalAlignment = Alignment.Vertical.CenterVertically,
      ) {
        Image(ImageProvider(if (clock != null) R.drawable.ic_white_stop else R.drawable.ic_white_play), null, GlanceModifier.size(14.dp),
          colorFilter = androidx.glance.ColorFilter.tint(Ink.pillInk))
        Spacer(GlanceModifier.width(6.dp))
        Text(if (clock != null) "Stop" else "Start", style = TextStyle(color = Ink.pillInk, fontSize = 14.sp, fontWeight = FontWeight.Medium))
      }
    }
  }
}

class MoneyWidget : GlanceAppWidget() {
  override suspend fun provideGlance(context: Context, id: GlanceId) {
    val f = Widgets.figures(context) as? kotlinx.serialization.json.JsonObject
    val signedIn = Client.signedIn
    provideContent {
      Column(GlanceModifier.fillMaxSize().background(Ink.paper).cornerRadius(22.dp).padding(16.dp).clickable(actionStartActivity<MainActivity>())) {
        Text(f?.str("space") ?: "Involets", maxLines = 1, style = TextStyle(color = Ink.muted, fontSize = 13.sp, fontWeight = FontWeight.Medium))
        Spacer(GlanceModifier.height(6.dp))
        if (!signedIn || f == null) {
          Text(if (signedIn) "Open Involets once to fill this in." else "Sign in to Involets", style = TextStyle(color = Ink.ink, fontSize = 15.sp))
          return@Column
        }
        val code = f.str("code", "USD")
        Line("Unbilled", Money.text(f.num("unbilled"), code), Ink.ink)
        Line("Outstanding", Money.text(f.num("outstanding"), code), Ink.ink)
        val n = f.num("overdueCount").toInt()
        Line(if (n == 1) "1 overdue" else "$n overdue", Money.text(f.num("overdue"), code), if (n > 0) Ink.red else Ink.ink)
      }
    }
  }

  @Composable
  private fun Line(label: String, value: String, ink: androidx.glance.unit.ColorProvider) {
    Row(GlanceModifier.fillMaxWidth().padding(vertical = 3.dp), verticalAlignment = Alignment.Vertical.CenterVertically) {
      Text(label, style = TextStyle(color = Ink.muted, fontSize = 14.sp), modifier = GlanceModifier.defaultWeight())
      Text(value, style = TextStyle(color = ink, fontSize = 17.sp, fontWeight = FontWeight.Medium))
    }
  }
}

class TimerWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = TimerWidget() }
class MoneyWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = MoneyWidget() }
