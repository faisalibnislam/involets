package com.airlystudio.involets.ui

import android.content.Context
import android.net.Uri
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.airlystudio.involets.InvoletsApp
import com.airlystudio.involets.R
import com.airlystudio.involets.data.ApiError
import com.airlystudio.involets.data.Client
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import kotlinx.coroutines.launch

/* Signing in, three ways, as the desk and the extension offer them: email and
 * password, Continue with Google (Google's own page in a Custom Tab, back to
 * involets://auth), and Connect from the desk (scan the code in Settings →
 * Time tracking). Creating an account and resetting a password stay on the
 * site, where the confirmation mail is. */
@Composable
fun SignInScreen(model: AppModel) {
  val context = LocalContext.current
  val scope = rememberCoroutineScope()
  var email by rememberSaveable { mutableStateOf("") }
  var password by rememberSaveable { mutableStateOf("") }
  var error by remember { mutableStateOf<String?>(null) }
  var googleBusy by remember { mutableStateOf(false) }
  /* a link that failed (a spent code, Google refused) lands here too */
  val shown = error ?: model.trouble

  fun logIn() {
    if (email.isBlank() || password.isEmpty()) return
    model.trouble = null
    scope.launch { error = model.signIn(email, password) }
  }

  Box(Modifier.fillMaxSize().background(Paper.raised).safeDrawingPadding().imePadding(), contentAlignment = Alignment.TopCenter) {
    Column(
      Modifier.widthIn(max = 460.dp).fillMaxWidth().verticalScroll(rememberScrollState())
        .padding(horizontal = 24.dp, vertical = 24.dp)
        .padding(top = if (InvoletsApp.isTablet) 96.dp else 0.dp),
      verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
      Box(Modifier.padding(bottom = 10.dp)) { Wordmark(24.dp) }
      Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text("Sign in to track time", style = figure(26, FontWeight.Medium))
        Text("The same timer as your desk, in your pocket.", style = sans(15, color = Paper.secondary))
      }

      Row(
        Modifier.fillMaxWidth().heightIn(min = 46.dp).border(BorderStroke(1.dp, Paper.border), CircleShape)
          .clip(CircleShape)
          .clickable(enabled = !googleBusy, role = Role.Button) {
            error = null; model.trouble = null; googleBusy = true
            scope.launch {
              try {
                openTab(context, Client.googleStart())
              } catch (e: ApiError) {
                error = e.message
              } catch (e: Exception) {
                error = "Signing in with Google did not work. Try again."
              } finally {
                googleBusy = false
              }
            }
          },
        horizontalArrangement = Arrangement.spacedBy(10.dp, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically,
      ) {
        if (googleBusy) CircularProgressIndicator(Modifier.size(16.dp), color = Paper.title, strokeWidth = 2.dp)
        else Image(painterResource(R.drawable.google_g), contentDescription = null, modifier = Modifier.size(18.dp))
        Text(if (googleBusy) "Opening Google…" else "Continue with Google", style = sans(15, FontWeight.Medium))
      }

      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(Modifier.weight(1f).height(1.dp).background(Paper.hairline))
        Text("or", style = sans(13, color = Paper.muted))
        Box(Modifier.weight(1f).height(1.dp).background(Paper.hairline))
      }

      Field("Email address", email, { email = it }, placeholder = "you@studio.com", keyboard = KeyboardType.Email)
      Field("Password", password, { password = it }, keyboard = KeyboardType.Password, secure = true, imeAction = ImeAction.Go, onSubmit = { logIn() })

      if (shown != null) Text(shown, style = sans(14, color = Paper.coral))

      PillButton(if (model.busy) "Opening your desk…" else "Log in", full = true, busy = model.busy,
        enabled = email.isNotBlank() && password.isNotEmpty()) { logIn() }

      PillButton("Connect from your desk", icon = R.drawable.ic_scan_qr_code, style = PillStyle.Secondary, full = true) {
        error = null; model.trouble = null
        scan(context, onCode = { code -> scope.launch { error = model.connect(code) } }, onError = { error = it })
      }

      Row(Modifier.fillMaxWidth().padding(top = 4.dp)) {
        Text("Forgot password?", style = sans(14, FontWeight.Medium),
          modifier = Modifier.clickable(role = Role.Button) { openTab(context, Client.site + "/app") })
        Spacer(Modifier.weight(1f))
        Text("Create an account", style = sans(14, FontWeight.Medium),
          modifier = Modifier.clickable(role = Role.Button) { openTab(context, Client.site + "/app?signup") })
      }
    }
  }
}

/* The six-digit code, when the account asks for one. */
@Composable
fun CodeScreen(model: AppModel) {
  val scope = rememberCoroutineScope()
  var code by rememberSaveable { mutableStateOf("") }
  var error by remember { mutableStateOf<String?>(null) }
  val ready = code.count { it.isDigit() } >= 6

  Box(Modifier.fillMaxSize().background(Paper.raised).safeDrawingPadding().imePadding(), contentAlignment = Alignment.TopCenter) {
    Column(
      Modifier.widthIn(max = 460.dp).fillMaxWidth().verticalScroll(rememberScrollState()).padding(24.dp)
        .padding(top = if (InvoletsApp.isTablet) 96.dp else 0.dp),
      verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
      Box(Modifier.padding(bottom = 10.dp)) { Wordmark(24.dp) }
      Box(Modifier.size(48.dp).background(Paper.lavender, RoundedCornerShape(14.dp)), contentAlignment = Alignment.Center) {
        Glyph(R.drawable.ic_key_round, 22.dp)
      }
      Text("Enter the code from your authenticator app", style = figure(24, FontWeight.Medium))
      Text(model.codeReason ?: ("This sign-in looks new, so your account asks for a code. This " +
        (if (InvoletsApp.isTablet) "tablet" else "phone") + " is then trusted for thirty days."),
        style = sans(15, color = Paper.secondary))
      Field("Code", code, { code = it }, placeholder = "123 456", keyboard = KeyboardType.NumberPassword, imeAction = ImeAction.Done,
        onSubmit = { if (ready) scope.launch { error = model.verify(code) } })
      if (error != null) Text(error!!, style = sans(14, color = Paper.coral))
      PillButton("Continue", full = true, busy = model.busy, enabled = ready) {
        scope.launch { error = model.verify(code) }
      }
      PillButton("Sign out", style = PillStyle.Ghost, full = true) { model.signOut() }
    }
  }
}

fun openTab(context: Context, url: String) {
  runCatching { CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(context, Uri.parse(url)) }
}

/* Google's code scanner: a camera screen of Play services' own, so the app
   needs no camera permission. It hands back what the square says. */
private fun scan(context: Context, onCode: (String) -> Unit, onError: (String) -> Unit) {
  val options = GmsBarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).build()
  GmsBarcodeScanning.getClient(context, options).startScan()
    .addOnSuccessListener { barcode ->
      val uri = runCatching { Uri.parse(barcode.rawValue ?: "") }.getOrNull()
      val code = if (uri?.scheme == "involets" && uri.host == "connect") uri.getQueryParameter("code") else null
      if (code.isNullOrEmpty()) onError("That is not a code from Involets. On your desk, open Settings → Time tracking and press Connect a phone.")
      else onCode(code)
    }
    .addOnFailureListener {
      onError("The camera could not be opened. Open your phone's camera and point it at the code instead.")
    }
}
