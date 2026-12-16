package com.airlystudio.involets.screens

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import com.airlystudio.involets.shell.rememberWorkScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.airlystudio.involets.BuildConfig
import com.airlystudio.involets.R
import com.airlystudio.involets.data.ApiError
import com.airlystudio.involets.data.Client
import com.airlystudio.involets.data.Clock
import com.airlystudio.involets.data.flag
import com.airlystudio.involets.data.jobj
import com.airlystudio.involets.data.jstr
import com.airlystudio.involets.data.num
import com.airlystudio.involets.data.obj
import com.airlystudio.involets.data.str
import com.airlystudio.involets.data.strOrNull
import com.airlystudio.involets.model.Wallpaper
import com.airlystudio.involets.shell.LocalApp
import com.airlystudio.involets.shell.LocalWide
import com.airlystudio.involets.shell.Page
import com.airlystudio.involets.ui.AssetImage
import com.airlystudio.involets.ui.Avatar
import com.airlystudio.involets.ui.CardBox
import com.airlystudio.involets.ui.Corner
import com.airlystudio.involets.ui.Glyph
import com.airlystudio.involets.ui.ListRow
import com.airlystudio.involets.ui.Note
import com.airlystudio.involets.ui.PaperField
import com.airlystudio.involets.ui.PillButton
import com.airlystudio.involets.ui.PillStyle
import com.airlystudio.involets.ui.Pictures
import com.airlystudio.involets.ui.Tag
import com.airlystudio.involets.ui.Type
import com.airlystudio.involets.ui.paper
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/* Account: you (name, picture), how you sign in, where you are signed in,
 * the wallpaper, the version, sign out; and, last on the page, behind a
 * question, deleting the account. Never in a menu (CLAUDE.md). The person's,
 * so shown in every space. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AccountScreen() {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  val context = LocalContext.current
  val scope = rememberWorkScope()
  val me = desk.me
  var name by rememberSaveable(me?.name) { mutableStateOf(me?.name ?: "") }
  var choosingAvatar by rememberSaveable { mutableStateOf(false) }
  var sessions by remember { mutableStateOf<List<kotlinx.serialization.json.JsonObject>>(emptyList()) }
  var password by rememberSaveable { mutableStateOf(false) }
  var deleting by rememberSaveable { mutableStateOf(false) }
  var error by rememberSaveable { mutableStateOf<String?>(null) }
  suspend fun loadSessions() { sessions = runCatching { (desk.call("query", "sessions:mine") as? kotlinx.serialization.json.JsonArray)?.mapNotNull { it.obj } }.getOrNull() ?: emptyList() }
  LaunchedEffect(Unit) { loadSessions() }
  val photo = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
    uri ?: return@rememberLauncherForActivityResult
    scope.launch {
      val url = Pictures.square(context, uri, side = 256) ?: run { error = "We couldn't open that picture. Choose another."; return@launch }
      error = try { desk.call("mutation", "users:update", jobj("avatarPhoto" to jstr(url))); desk.loadAccount(); null } catch (e: ApiError) { e.message }
    }
  }

  Page("Account", subtitle = me?.email) {
    item {
      CardBox {
        Row(verticalAlignment = Alignment.CenterVertically) {
          Box(Modifier.clip(CircleShape).clickable { choosingAvatar = true }) { Avatar(me?.avatar, me?.avatarPhoto, me?.name ?: "", 64.dp) }
          Spacer(Modifier.width(16.dp))
          Column(Modifier.weight(1f)) {
            Text(me?.name?.ifEmpty { null } ?: "Your name", style = Type.section, color = p.ink)
            Text(me?.email ?: "", style = Type.body, color = p.muted)
          }
        }
        Spacer(Modifier.height(12.dp))
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
          PillButton("Choose a picture", { choosingAvatar = true }, icon = R.drawable.ic_user)
          PillButton("Use a photo", { photo.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }, icon = R.drawable.ic_image)
        }
        Spacer(Modifier.height(12.dp))
        PaperField(name, { name = it }, "Name")
        if (name.trim() != (me?.name ?: "") && name.isNotBlank()) PillButton("Save name", {
          scope.launch { error = try { desk.call("mutation", "users:update", jobj("name" to jstr(name.trim()))); desk.loadAccount(); app.say("Saved"); null } catch (e: ApiError) { e.message } }
        }, style = PillStyle.Primary, modifier = Modifier.padding(top = 8.dp))
        Note(error)
      }
    }
    item {
      CardBox(padding = PaddingValues(8.dp)) {
        Text("Signing in", style = Type.section, color = p.ink, modifier = Modifier.padding(8.dp))
        ListRow("Email and password", sub = if (me?.hasPassword != false) "You sign in with ${me?.email ?: "your email"} and a password." else "No password yet. You sign in with Google.",
          leading = { Glyph(R.drawable.ic_key_round, tint = p.muted) },
          trailing = { PillButton(if (me?.hasPassword != false) "Change" else "Set one", { password = true }, style = PillStyle.Quiet) })
        HorizontalDivider(color = p.line)
        ListRow("Google", sub = if (me?.google == true) "Continue with Google signs you in." else "Not connected. Use Continue with Google on any sign-in screen to connect it.",
          leading = { androidx.compose.foundation.Image(androidx.compose.ui.res.painterResource(R.drawable.google_g), null, Modifier.padding(3.dp)) },
          trailing = { if (me?.google == true) Tag("On", p.greenSoft) })
        HorizontalDivider(color = p.line)
        ListRow("Two-factor", sub = if (me?.twofaOn == true) "We ask for a code from your authenticator app when a sign-in looks unusual." else "Off. You can turn it on from the desk, in Settings → Account.",
          leading = { Glyph(R.drawable.ic_shield_check, tint = p.muted) },
          trailing = { if (me?.twofaOn == true) Tag("On", p.greenSoft) else PillButton("On the desk", { app.openDesk("/app?app=settings&tab=account") }, style = PillStyle.Quiet) })
      }
    }
    item {
      CardBox(padding = PaddingValues(8.dp)) {
        Row(Modifier.padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
          Text("Where you are signed in", style = Type.section, color = p.ink, modifier = Modifier.weight(1f))
          if (sessions.size > 1) PillButton("Sign out the others", {
            scope.launch { runCatching { desk.call("mutation", "sessions:endOthers") }; loadSessions(); app.say("Signed out everywhere else") }
          }, style = PillStyle.Quiet)
        }
        sessions.forEachIndexed { i, s ->
          if (i > 0) HorizontalDivider(color = p.line)
          val current = s.flag("current")
          val kind = s.strOrNull("kind")
          ListRow(s.strOrNull("label") ?: "A browser", sub = (if (current) "This device · " else "") + "active " + whenText(s.num("lastActive")),
            leading = { Glyph(when (kind) { "phone" -> R.drawable.ic_smartphone; "tablet" -> R.drawable.ic_tablet; "desktop", "mac" -> R.drawable.ic_laptop; else -> R.drawable.ic_monitor }, tint = p.muted) },
            trailing = {
              if (!current) PillButton("Sign out", {
                scope.launch { runCatching { desk.call("mutation", "sessions:end", jobj("sessionId" to jstr(s.str("id")))) }; loadSessions() }
              }, style = PillStyle.Quiet)
            })
        }
      }
    }
    item { WallpaperCard() }
    item {
      CardBox(padding = PaddingValues(8.dp)) {
        Text("On the desk", style = Type.section, color = p.ink, modifier = Modifier.padding(8.dp))
        for ((label, path) in listOf("Brand and invoice design" to "/app?app=brand", "Support" to "/app?app=support",
          "Companies and people" to "/app?app=settings&tab=companies", "The App Store" to "/app?store")) {
          ListRow(label, leading = { Glyph(R.drawable.ic_external_link, tint = p.muted) }, onClick = { app.openDesk(path) })
        }
      }
    }
    item {
      CardBox {
        Row(verticalAlignment = Alignment.CenterVertically) {
          Column(Modifier.weight(1f)) {
            Text("Involets for Android", style = Type.item, color = p.ink)
            Text("Version " + BuildConfig.VERSION_NAME, style = Type.support, color = p.muted)
          }
          PillButton("Sign out", { scope.launch { app.signOut() } }, icon = R.drawable.ic_log_out)
        }
      }
    }
    /* last on the page, on purpose */
    item {
      CardBox(border = p.redSoft) {
        Text("Delete your account", style = Type.item, color = p.ink)
        Text("We delete your account and everything in your own space for good: projects, clients, time and invoices. Companies you own pass to their longest-standing member.",
          style = Type.support, color = p.muted, modifier = Modifier.padding(vertical = 6.dp))
        PillButton("Delete account…", { deleting = true }, style = PillStyle.Quiet, icon = R.drawable.ic_trash_2)
      }
    }
  }

  if (choosingAvatar) AvatarPicker(me?.avatar) { picked ->
    choosingAvatar = false
    if (picked != null) scope.launch {
      error = try { desk.call("mutation", "users:update", jobj("avatar" to jstr(picked), "avatarPhoto" to kotlinx.serialization.json.JsonNull)); desk.loadAccount(); null }
      catch (e: ApiError) { e.message }
    }
  }
  if (password) PasswordDialog(me?.hasPassword != false) { password = false }
  if (deleting) DeleteAccountDialog(me?.email ?: "") { deleting = false }
}

private fun whenText(ms: Double): String {
  if (ms <= 0) return "a while ago"
  val at = Instant.ofEpochMilli(ms.toLong()).atZone(ZoneId.systemDefault())
  val day = at.toLocalDate().toString()
  return if (day == Clock.localDay) "today at " + at.format(DateTimeFormatter.ofPattern("HH:mm", Locale.ENGLISH)) else Clock.long(day)
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun AvatarPicker(current: String?, done: (String?) -> Unit) {
  val p = paper
  AlertDialog(onDismissRequest = { done(null) }, shape = Corner.sheet, containerColor = p.card,
    title = { Text("Choose a picture", style = Type.section, color = p.ink) },
    text = {
      FlowRow(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        for (n in 1..16) {
          val id = "av-%02d".format(n)
          Box(Modifier.clip(CircleShape).border(if (id == current) 3.dp else 0.dp, p.ink, CircleShape).clickable { done(id) }
            .semantics { contentDescription = "Picture $n" }) { Avatar(id, null, id, 52.dp) }
        }
      }
    },
    confirmButton = { PillButton("Cancel", { done(null) }, style = PillStyle.Quiet) })
}

/* Account → Wallpaper: the desk's five. The pick is the desk's own, so the
   desk and the iPhone change with it. */
@Composable
fun WallpaperCard() {
  val app = LocalApp.current
  val p = paper
  val wide = LocalWide.current
  CardBox {
    Text("Wallpaper", style = Type.section, color = p.ink)
    Text("Shows behind Overview here, on your desk and on your iPhone.", style = Type.support, color = p.muted)
    Spacer(Modifier.height(12.dp))
    val per = if (wide) 5 else 3
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
      for (row in Wallpaper.all.chunked(per)) Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        for (w in row) {
          val on = w.id == app.wallpaper.id
          Column(Modifier.weight(1f).clip(Corner.inner).clickable { app.pickWallpaper(w) }.semantics { contentDescription = w.label + if (on) ", chosen" else "" }) {
            Box(Modifier.fillMaxWidth().aspectRatio(1.4f).clip(Corner.inner).border(if (on) 3.dp else 1.dp, if (on) p.ink else p.line, Corner.inner)) {
              AssetImage(w.thumb, Modifier.fillMaxWidth().aspectRatio(1.4f), width = 400)
            }
            Text(w.label, style = Type.micro, color = p.ink, maxLines = 1, modifier = Modifier.padding(top = 4.dp))
          }
        }
        repeat(per - row.size) { Spacer(Modifier.weight(1f)) }
      }
    }
  }
}

/* A step-up code, when the account asks for one before an act that cannot
   be undone: a new password, deleting the account. */
@Composable
private fun CodeField(code: String, onCode: (String) -> Unit) {
  PaperField(code, { onCode(it.filter(Char::isDigit).take(6)) }, "Code from your authenticator app", keyboard = KeyboardType.NumberPassword)
}

@Composable
private fun PasswordDialog(has: Boolean, close: () -> Unit) {
  val app = LocalApp.current
  val p = paper
  val scope = rememberWorkScope()
  var current by remember { mutableStateOf("") }
  var next by remember { mutableStateOf("") }
  var code by remember { mutableStateOf("") }  /* a one-time code: never into saved state */
  var needsCode by rememberSaveable { mutableStateOf(false) }
  var busy by remember { mutableStateOf(false) }
  var error by rememberSaveable { mutableStateOf<String?>(null) }
  AlertDialog(onDismissRequest = close, shape = Corner.sheet, containerColor = p.card,
    title = { Text(if (has) "A new password" else "Set a password", style = Type.section, color = p.ink) },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        if (has) PasswordField(current, { current = it }, "Current password")
        PasswordField(next, { next = it }, "New password, at least 8 characters")
        if (needsCode) CodeField(code) { code = it }
        Text("We end every other sign-in and email you about the change.", style = Type.support, color = p.muted)
        Note(error)
      }
    },
    confirmButton = {
      PillButton("Save", {
        scope.launch {
          busy = true; error = null
          if (needsCode) Client.verify2fa(code)?.let { error = it; busy = false; return@launch }
          try {
            val r = app.desk.call("mutation", "account:changePassword", jobj("password" to jstr(next), "current" to current.takeIf { has }?.let(::jstr)))
            if (r.obj?.flag("ok", true) == false) error = r.obj?.strOrNull("error") ?: "That didn't work."
            else { app.desk.loadAccount(); app.say("Password saved"); close() }
          } catch (e: ApiError) {
            if (e.code == "stepup") { needsCode = true; error = "Enter a code from your authenticator app first." } else error = e.message
          }
          busy = false
        }
      }, style = PillStyle.Primary, busy = busy, enabled = next.length >= 8 && (!has || current.isNotEmpty()) && (!needsCode || code.length == 6))
    },
    dismissButton = { PillButton("Cancel", close, style = PillStyle.Quiet) })
}

@Composable
private fun PasswordField(value: String, onChange: (String) -> Unit, label: String) {
  val p = paper
  androidx.compose.material3.OutlinedTextField(value, onChange, label = { Text(label) }, singleLine = true, shape = Corner.pill,
    visualTransformation = PasswordVisualTransformation(), modifier = Modifier.fillMaxWidth(),
    colors = androidx.compose.material3.OutlinedTextFieldDefaults.colors(focusedBorderColor = p.ink, unfocusedBorderColor = p.line, focusedLabelColor = p.ink, cursorColor = p.ink))
}

/* The address typed back, a code first on a two-factor account; then the
   account goes, and this device signs out. */
@Composable
private fun DeleteAccountDialog(email: String, close: () -> Unit) {
  val app = LocalApp.current
  val p = paper
  val scope = rememberWorkScope()
  var typed by rememberSaveable { mutableStateOf("") }
  var code by remember { mutableStateOf("") }  /* a one-time code: never into saved state */
  var needsCode by rememberSaveable { mutableStateOf(false) }
  var busy by remember { mutableStateOf(false) }
  var error by rememberSaveable { mutableStateOf<String?>(null) }
  AlertDialog(onDismissRequest = close, shape = Corner.sheet, containerColor = p.card,
    title = { Text("Delete your account?", style = Type.section, color = p.ink) },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("You can't undo this. Type your email address, $email, to confirm.", style = Type.body, color = p.muted)
        PaperField(typed, { typed = it }, "Email address", keyboard = KeyboardType.Email)
        if (needsCode) CodeField(code) { code = it }
        Note(error)
      }
    },
    confirmButton = {
      PillButton("Delete my account", {
        scope.launch {
          busy = true; error = null
          if (needsCode) Client.verify2fa(code)?.let { error = it; busy = false; return@launch }
          try {
            app.desk.call("mutation", "account:deleteAccount", jobj("confirm" to jstr(typed.trim())))
            close()
            app.signOut()
          } catch (e: ApiError) {
            if (e.code == "stepup") { needsCode = true; error = "Enter a code from your authenticator app first." } else error = e.message
          }
          busy = false
        }
      }, style = PillStyle.Danger, busy = busy, enabled = typed.trim().equals(email, ignoreCase = true) && (!needsCode || code.length == 6))
    },
    dismissButton = { PillButton("Cancel", close, style = PillStyle.Quiet) })
}

