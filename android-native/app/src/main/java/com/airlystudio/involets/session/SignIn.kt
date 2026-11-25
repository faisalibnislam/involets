package com.airlystudio.involets.session

import android.content.Context
import android.net.Uri
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.rememberCoroutineScope
import com.airlystudio.involets.shell.rememberWorkScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentType
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import com.airlystudio.involets.BuildConfig
import com.airlystudio.involets.R
import com.airlystudio.involets.data.ApiError
import com.airlystudio.involets.data.Client
import com.airlystudio.involets.shell.LocalApp
import com.airlystudio.involets.ui.AssetImage
import com.airlystudio.involets.ui.ConfirmDialog
import com.airlystudio.involets.ui.Corner
import com.airlystudio.involets.ui.Note
import com.airlystudio.involets.ui.PaperField
import com.airlystudio.involets.ui.PillButton
import com.airlystudio.involets.ui.PillStyle
import com.airlystudio.involets.ui.Type
import com.airlystudio.involets.ui.paper
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import kotlinx.coroutines.launch
import java.security.SecureRandom
import java.util.Base64

/* The way in: the wallpaper, and a card on it.
 *
 * - Email and password, then the six-digit code when the account asks.
 * - Continue with Google: Google's own sheet through Credential Manager when
 *   this build knows the web client (GOOGLE_WEB_CLIENT_ID, README "Google"),
 *   else Google in a Custom Tab, back to involets://auth?code=….
 * - Connect from your desk: Settings → Time tracking shows
 *   involets://connect?code=… as a QR, scanned here with Google's code
 *   scanner (Play services' own camera screen, so no camera permission).
 *
 * Creating an account and resetting a password stay on the site, where the
 * confirmation email is. */
@Composable
fun SignInScreen() {
  val app = LocalApp.current
  val session = app.session
  val p = paper
  val context = LocalContext.current
  val scope = rememberWorkScope()
  /* Google's sheet belongs to this activity: it ends with it */
  val sheetScope = rememberCoroutineScope()
  var email by rememberSaveable { mutableStateOf("") }
  var password by remember { mutableStateOf("") }
  var google by remember { mutableStateOf(false) }
  LaunchedEffect(Unit) { if (app.live) google = runCatching { Client.siteConfig().google }.getOrDefault(false) }

  Box(Modifier.fillMaxSize()) {
    AssetImage(app.wallpaper.path, Modifier.fillMaxSize(), width = 1600)
    Column(
      Modifier.fillMaxSize().safeDrawingPadding().imePadding().verticalScroll(rememberScrollState()).padding(20.dp),
      horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
    ) {
      Column(
        Modifier.widthIn(max = 420.dp).fillMaxWidth().clip(Corner.sheet).background(p.card).border(1.dp, p.line, Corner.sheet).padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
      ) {
        Image(painterResource(R.drawable.wordmark), "Involets", Modifier.height(26.dp), colorFilter = androidx.compose.ui.graphics.ColorFilter.tint(p.ink))
        Text("Sign in to your desk", style = Type.section, color = p.ink)
        Text("Your time, projects, clients and invoices, the same as on your desk.", style = Type.body, color = p.muted)
        Spacer(Modifier.height(4.dp))
        PaperField(email, { email = it }, "Email", keyboard = KeyboardType.Email,
          modifier = Modifier.semantics { contentType = ContentType.EmailAddress + ContentType.Username })
        androidx.compose.material3.OutlinedTextField(
          value = password, onValueChange = { password = it }, label = { Text("Password") }, singleLine = true,
          visualTransformation = PasswordVisualTransformation(), shape = Corner.pill, textStyle = Type.body.copy(color = p.ink),
          keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
          modifier = Modifier.fillMaxWidth().semantics { contentType = ContentType.Password },
          colors = androidx.compose.material3.OutlinedTextFieldDefaults.colors(focusedBorderColor = p.ink, unfocusedBorderColor = p.line,
            focusedLabelColor = p.ink, cursorColor = p.ink, focusedContainerColor = p.card, unfocusedContainerColor = p.card),
        )
        Note(session.error)
        PillButton("Sign in", { scope.launch { session.signIn(email, password) } }, Modifier.fillMaxWidth(), style = PillStyle.Primary,
          busy = session.busy, enabled = email.contains("@") && password.isNotEmpty())
        Row(verticalAlignment = Alignment.CenterVertically) {
          HorizontalDivider(Modifier.weight(1f), color = p.line)
          Text("or", style = Type.support, color = p.muted, modifier = Modifier.padding(horizontal = 12.dp))
          HorizontalDivider(Modifier.weight(1f), color = p.line)
        }
        if (google) {
          GoogleButton { sheetScope.launch { continueWithGoogle(context, app) } }
        }
        PillButton("Connect from your desk", { scanConnect(context) { app.session.connectCode = it } }, Modifier.fillMaxWidth(),
          icon = R.drawable.ic_scan_qr_code)
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
          PillButton("Create an account", { app.openDesk("/app?signup") }, style = PillStyle.Quiet)
          PillButton("Forgot password", { app.openDesk("/app#reset") }, style = PillStyle.Quiet)
        }
      }
    }
  }
}

@Composable
private fun GoogleButton(onClick: () -> Unit) {
  val p = paper
  androidx.compose.material3.OutlinedButton(onClick, Modifier.fillMaxWidth().height(44.dp), shape = Corner.pill,
    border = androidx.compose.foundation.BorderStroke(1.dp, p.line),
    colors = androidx.compose.material3.ButtonDefaults.outlinedButtonColors(containerColor = p.card, contentColor = p.ink)) {
    Image(painterResource(R.drawable.google_g), null, Modifier.size(18.dp))
    Spacer(Modifier.size(10.dp))
    Text("Continue with Google", style = Type.item)
  }
}

/* Google's sheet first, when this build can ask for it; the browser otherwise,
   or when the sheet is not available on this device. */
private suspend fun continueWithGoogle(context: Context, app: com.airlystudio.involets.shell.AppState) {
  val web = BuildConfig.GOOGLE_WEB_CLIENT_ID
  if (web.isNotEmpty()) {
    val nonce = ByteArray(24).also { SecureRandom().nextBytes(it) }.let { Base64.getUrlEncoder().withoutPadding().encodeToString(it) }
    val option = GetSignInWithGoogleOption.Builder(web).setNonce(nonce).build()
    val got = runCatching {
      CredentialManager.create(context).getCredential(context, GetCredentialRequest.Builder().addCredentialOption(option).build())
    }
    val cred = got.getOrNull()?.credential
    if (cred != null && cred.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
      val token = GoogleIdTokenCredential.createFrom(cred.data).idToken
      app.session.googleIdToken(token, nonce)
      return
    }
    /* cancelled by the person: nothing to say */
    if (got.exceptionOrNull() is androidx.credentials.exceptions.GetCredentialCancellationException) return
  }
  try {
    val url = Client.googleStart()
    CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(context, Uri.parse(url))
  } catch (e: ApiError) {
    app.session.failed(e.message)
  }
}

/* The desk's QR, read with Google's scanner. */
fun scanConnect(context: Context, got: (String) -> Unit) {
  val options = GmsBarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).build()
  GmsBarcodeScanning.getClient(context, options).startScan().addOnSuccessListener { b ->
    val uri = runCatching { Uri.parse(b.rawValue ?: "") }.getOrNull()
    val code = if (uri?.scheme == "involets" && uri.host == "connect") uri.getQueryParameter("code") else null
    code?.let(got)
  }
}

/* A connect link that arrived (scanned, or opened by the camera): asked about
   first, because it signs this device in to whichever account showed it. */
@Composable
fun ConnectQuestion() {
  val app = LocalApp.current
  val code = app.session.connectCode ?: return
  val signedIn = app.session.phase == com.airlystudio.involets.model.SessionModel.Phase.Ready
  ConfirmDialog(
    title = "Connect this device?",
    text = if (signedIn) "This signs this device in to the account on the desk that showed the code, in place of the one it is signed in to now."
      else "This signs this device in to the account on the desk that showed the code.",
    confirm = "Connect",
    danger = false,
    onConfirm = { app.launch { if (signedIn) app.signOut(); app.session.connect(code) } },
    onDismiss = { app.session.connectCode = null },
  )
}

/* The six digits, when the account asks for them: a new device, or a country
   the account has not been seen in. */
@Composable
fun CodeScreen() {
  val app = LocalApp.current
  val session = app.session
  val p = paper
  val scope = rememberWorkScope()
  var code by remember { mutableStateOf("") }  /* a one-time code: never into saved state */
  Box(Modifier.fillMaxSize()) {
    AssetImage(app.wallpaper.path, Modifier.fillMaxSize(), width = 1600)
    Column(Modifier.fillMaxSize().safeDrawingPadding().imePadding().padding(20.dp), horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.Center) {
      Column(Modifier.widthIn(max = 420.dp).fillMaxWidth().clip(Corner.sheet).background(p.card).border(1.dp, p.line, Corner.sheet).padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Enter your code", style = Type.section, color = p.ink)
        Text(when (session.reason) {
          "country" -> "This sign-in is from somewhere new for your account. Enter the six-digit code from your authenticator app."
          else -> "Enter the six-digit code from your authenticator app to finish signing in on this device."
        }, style = Type.body, color = p.muted)
        PaperField(code, { code = it.filter(Char::isDigit).take(6) }, "Code", keyboard = KeyboardType.NumberPassword,
          modifier = Modifier.semantics { contentType = ContentType.SmsOtpCode })
        Note(session.error)
        PillButton("Continue", { scope.launch { session.verify(code) } }, Modifier.fillMaxWidth(), style = PillStyle.Primary,
          busy = session.busy, enabled = code.length == 6)
        PillButton("Sign out", { scope.launch { app.signOut() } }, Modifier.fillMaxWidth(), style = PillStyle.Quiet)
      }
    }
  }
}
