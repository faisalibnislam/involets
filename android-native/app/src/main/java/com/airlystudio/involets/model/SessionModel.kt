package com.airlystudio.involets.model

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.airlystudio.involets.data.Client
import com.airlystudio.involets.data.SignInResult

/* Signed out, waiting for a code, or ready: the one question the app asks
   before it draws anything else. */
class SessionModel(phase: Phase = remembered()) {
  enum class Phase { SignedOut, Code, Ready }

  var phase by mutableStateOf(phase); private set
  var reason by mutableStateOf<String?>(null); private set
  var busy by mutableStateOf(false); private set
  var error by mutableStateOf<String?>(null)
  /* a connect link that arrived (involets://connect?code=…), asked about first */
  var connectCode by mutableStateOf<String?>(null)

  private suspend fun run(block: suspend () -> SignInResult) {
    busy = true; error = null
    try {
      when (val r = block()) {
        SignInResult.SignedIn -> { phase = Phase.Ready; reason = null }
        is SignInResult.NeedsCode -> { phase = Phase.Code; reason = r.reason }
        is SignInResult.Failed -> error = r.message
      }
    } finally { busy = false }
  }

  suspend fun signIn(email: String, password: String) = run { Client.signIn(email, password) }
  suspend fun connect(code: String) = run { connectCode = null; Client.connect(code) }
  suspend fun googleFinish(code: String) = run { Client.googleFinish(code) }
  suspend fun googleIdToken(token: String, nonce: String) = run { Client.googleIdToken(token, nonce) }

  suspend fun verify(code: String) {
    busy = true; error = null
    try {
      val e = Client.verify2fa(code)
      if (e == null) { phase = Phase.Ready; reason = null } else error = e
    } finally { busy = false }
  }

  fun failed(message: String) { error = message }

  suspend fun signOut() {
    Client.signOut()
    phase = Phase.SignedOut
  }

  companion object {
    /* where this device left off: signed in if the Vault holds a sign-in */
    fun remembered(): Phase = if (Client.signedIn) Phase.Ready else Phase.SignedOut
  }

  /* the sign-in ended elsewhere (a refused renewal) */
  fun lost() { if (!Client.signedIn) phase = Phase.SignedOut }
}
