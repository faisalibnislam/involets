package com.airlystudio.involets

import android.content.Context
import io.sentry.Sentry
import io.sentry.android.core.SentryAndroid
import io.sentry.protocol.User
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/* Crashes and errors, to Sentry (December 2026), like the iPhone and Mac
 * apps' CrashReports.swift.
 *
 * Off until DSN is filled in: the DSN of the "involets-android" project in
 * Sentry, public by design (it can only send events). The SDK's own start
 * from the manifest is turned off (io.sentry.auto-init), so nothing runs
 * without it. What a report carries: the crash or error, its stack, the
 * Android version and the device model, the release, and the account's
 * opaque id from the sign-in token's `sub` (Convex Auth's "userId|sessionId";
 * the session half is dropped). Never the email, a name, an IP address, a
 * token, a screenshot or what was typed. */
object CrashReports {
  /* the "involets-android" project in Sentry; empty = off */
  const val DSN = "https://966b5eb15f367ee37d3b604fcecfeb22@o4512269877641216.ingest.us.sentry.io/4512523634016256"

  fun start(context: Context) {
    if (DSN.isEmpty()) return
    SentryAndroid.init(context) { o ->
      o.dsn = DSN
      o.release = "involets@" + BuildConfig.VERSION_NAME
      o.isSendDefaultPii = false
      o.tracesSampleRate = 0.0
      /* no release-health sessions: each asks Sentry to record the sender's IP */
      o.isEnableAutoSessionTracking = false
      o.isAttachScreenshot = false
      o.isAttachViewHierarchy = false
      o.setBeforeSend { event, _ ->
        event.user = event.user?.id?.let { id -> User().apply { this.id = id } }
        event.request = null
        event
      }
    }
  }

  /* who is signed in now: their opaque account id, or nobody */
  fun signedIn(accessToken: String?) {
    if (DSN.isEmpty()) return
    Sentry.setUser(accountId(accessToken)?.let { id -> User().apply { this.id = id } })
  }

  /* the account id inside a Convex Auth token, without asking the server */
  fun accountId(token: String?): String? {
    val parts = token?.split('.') ?: return null
    if (parts.size != 3) return null
    return runCatching {
      val json = String(java.util.Base64.getUrlDecoder().decode(parts[1].trimEnd('=')), Charsets.UTF_8)
      val sub = Json.parseToJsonElement(json).jsonObject["sub"]?.jsonPrimitive?.content ?: return null
      sub.substringBefore('|').ifEmpty { null }
    }.getOrNull()
  }
}
