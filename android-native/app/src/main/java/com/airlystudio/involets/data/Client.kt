package com.airlystudio.involets.data

import com.airlystudio.involets.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.time.Instant
import java.util.Base64

/* The phone's way to the account: what extension/background.js does for the
 * Chrome extension and the Mac app, ios/Shared/Client.swift for the iPhone,
 * and android/…/Client.kt did for the old Android app. The rules are
 * background.js's, kept in step on purpose:
 *
 * - sign-ins are Convex Auth's, and always this device's own;
 * - a refresh token is spent by exactly one renewal at a time (the app, the
 *   widgets, the tile and the notification's Stop share one process, so one
 *   lock), and whoever waited reads the sign-in again before trying;
 * - only a REFUSED renewal ends a sign-in, never a network failure;
 * - a Start or Stop that cannot be sent is kept with its moment and sent, in
 *   order, when the connection is back;
 * - Start while something runs switches (stop at the same moment, then start);
 * - a company the person has left falls back to their personal space.
 *
 * Beside the timer it carries any of the account's own functions (`call`),
 * which is how the desk's records come and go (desk:load and desk:save). */
class ApiError(val status: Int?, override val message: String, val code: String? = null) : Exception(message)

sealed interface SignInResult {
  data object SignedIn : SignInResult
  data class NeedsCode(val reason: String?) : SignInResult
  data class Failed(val message: String) : SignInResult
}

object Client {
  /* the site, from the build: the dev server for debug, www.involets.com for release */
  val site: String = BuildConfig.INVOLETS_SITE
  const val DEVICE_LABEL = "Involets for Android"
  /* phone, tablet or desktop, as the device list shows it (set by the app) */
  @Volatile var deviceKind = "phone"

  const val UNREACHABLE = "Involets could not be reached. Check your connection and try again."

  // MARK: HTTP

  private class Reply(val status: Int, val text: String)

  /* An IOException is the network; anything with a status is the server.
     Debug builds log each request and its answer under the tag "Involets". */
  private suspend fun request(url: String, method: String, body: String?, token: String?): Reply = withContext(Dispatchers.IO) {
    val began = System.currentTimeMillis()
    val c = URL(url).openConnection() as HttpURLConnection
    try {
      c.requestMethod = method
      c.connectTimeout = 20_000
      c.readTimeout = 25_000
      c.useCaches = false
      c.setRequestProperty("Content-Type", "application/json")
      token?.let { c.setRequestProperty("Authorization", "Bearer $it") }
      if (body != null) {
        c.doOutput = true
        c.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
      }
      val status = c.responseCode
      val stream = if (status >= 400) c.errorStream else c.inputStream
      Reply(status, stream?.bufferedReader()?.use { it.readText() } ?: "").also {
        if (BuildConfig.DEBUG) android.util.Log.d("Involets", "$status $method ${url.substringBefore('?')} ${System.currentTimeMillis() - began}ms")
      }
    } finally {
      c.disconnect()
    }
  }

  private suspend fun convex(convexUrl: String, kind: String, path: String, args: JsonObject, token: String? = null): JsonElement? {
    val reply = try {
      request("$convexUrl/api/$kind", "POST", jobj("path" to jstr(path), "args" to args, "format" to jstr("json")).toString(), token)
    } catch (e: IOException) {
      throw ApiError(null, UNREACHABLE)
    }
    val o = parseJson(reply.text).obj ?: JsonObject(emptyMap())
    if (o.str("status") == "success") return o["value"]
    var message = o.strOrNull("errorMessage") ?: "convex ${reply.status}"
    var code: String? = null
    when (val d = o["errorData"]) {
      is kotlinx.serialization.json.JsonPrimitive -> d.string?.let { message = it; code = it }
      is JsonObject -> { d.strOrNull("message")?.let { message = it }; code = d.strOrNull("code") }
      else -> {}
    }
    throw ApiError(reply.status, message, code)
  }

  private fun expiresOf(jwt: String): Double {
    val parts = jwt.split(".")
    val fallback = Instant.now().epochSecond + 3600.0
    if (parts.size < 2) return fallback
    return runCatching {
      parseJson(String(Base64.getUrlDecoder().decode(parts[1].trimEnd('=')), Charsets.UTF_8)).obj?.numOrNull("exp")
    }.getOrNull() ?: fallback
  }

  private fun nowSeconds() = Instant.now().epochSecond.toDouble()

  // MARK: the sign-in

  private val renewing = Mutex()
  @Volatile private var refusedAt: Long? = null

  /* The sign-in, renewed a minute before it lapses. */
  suspend fun session(): Session? {
    val s = Vault.session() ?: return null
    val left = s.expiresAt - nowSeconds()
    if (left > 60) return s
    refusedAt?.let { if (System.currentTimeMillis() - it < 300_000 && left > 0) return s }
    return renew(s)
  }

  /* One renewal at a time: whoever waited reads the sign-in again first, and
     if the refresh token was spent meanwhile, uses what that renewal got. */
  private suspend fun renew(s: Session): Session? = renewing.withLock {
    val now = Vault.session() ?: return null
    if (now.refreshToken != s.refreshToken && now.expiresAt - nowSeconds() > 60) return now
    val value = try {
      convex(now.convexUrl, "action", "auth:signIn", jobj("refreshToken" to jstr(now.refreshToken)))
    } catch (e: ApiError) {
      /* no network, or a bad minute on the server: not an ended sign-in */
      return now
    }
    val tokens = value["tokens"].obj
    val token = tokens?.strOrNull("token")
    val refresh = tokens?.strOrNull("refreshToken")
    if (token != null && refresh != null) {
      val updated = now.copy(accessToken = token, refreshToken = refresh, expiresAt = expiresOf(token))
      Vault.setSession(updated)
      refusedAt = null
      return updated
    }
    /* refused: over, once the access token in hand is spent too */
    refusedAt = System.currentTimeMillis()
    if (now.expiresAt > nowSeconds()) return now
    Vault.forget()
    return null
  }

  /* What the site says about itself: where the account lives, and which
     sign-ins are open (Google, connecting a phone). */
  data class SiteConfig(val convexUrl: String, val google: Boolean, val phones: Boolean)

  suspend fun siteConfig(): SiteConfig {
    val reply = try { request("$site/api/config", "GET", null, null) } catch (e: IOException) { throw ApiError(null, UNREACHABLE) }
    val cfg = parseJson(reply.text).obj
    val convexUrl = cfg?.strOrNull("convexUrl")
    if (cfg?.flag("configured") != true || convexUrl == null) {
      throw ApiError(503, "Signing in is not available just now. Try again in a few minutes.")
    }
    return SiteConfig(convexUrl, cfg.flag("google"), cfg.flag("phones", true))
  }

  private fun adopt(value: JsonElement?, convexUrl: String, email: String?): Boolean {
    val tokens = value["tokens"].obj ?: return false
    val token = tokens.strOrNull("token") ?: return false
    val refresh = tokens.strOrNull("refreshToken") ?: return false
    Vault.forget()
    Vault.setSession(Session(token, refresh, expiresOf(token), email, site, convexUrl))
    refusedAt = null
    return true
  }

  /* The account's email and password, spent once and never kept. */
  suspend fun signIn(email: String, password: String): SignInResult {
    val convexUrl = try { siteConfig().convexUrl } catch (e: ApiError) { return SignInResult.Failed(e.message) }
    val address = email.trim().lowercase()
    val value = try {
      convex(convexUrl, "action", "auth:signIn", jobj("provider" to jstr("password"),
        "params" to jobj("email" to jstr(address), "password" to jstr(password), "flow" to jstr("signIn"))))
    } catch (e: ApiError) {
      return SignInResult.Failed(if (e.status == null) UNREACHABLE else "That email and password do not match an account.")
    }
    if (!adopt(value, convexUrl, address)) {
      return SignInResult.Failed("Confirm your email address first: we have sent you a code. Then sign in again.")
    }
    return gate()
  }

  /* Continue with Google in the browser, step one: where to send it. Google's
     answer comes back to involets://auth with a code (convex/auth.ts). */
  suspend fun googleStart(): String {
    val convexUrl = siteConfig().convexUrl
    val value = convex(convexUrl, "action", "auth:signIn",
      jobj("provider" to jstr("google"), "params" to jobj("redirectTo" to jstr("involets://auth"))))
    val redirect = value.obj?.strOrNull("redirect")
    val verifier = value.obj?.strOrNull("verifier")
    if (redirect == null || verifier == null) {
      throw ApiError(null, "Google sign-in is not available right now. Use your email and password instead.")
    }
    Vault.googleVerifier = verifier
    Vault.googleConvex = convexUrl
    return redirect
  }

  /* Step two: the code from involets://auth?code=…, spent with the verifier. */
  suspend fun googleFinish(code: String): SignInResult {
    val verifier = Vault.googleVerifier
    val convexUrl = Vault.googleConvex
    if (verifier == null || convexUrl == null) return SignInResult.Failed("Signing in with Google did not finish. Try again.")
    Vault.googleVerifier = null
    try {
      val value = convex(convexUrl, "action", "auth:signIn", jobj("params" to jobj("code" to jstr(code)), "verifier" to jstr(verifier)))
      if (!adopt(value, convexUrl, null)) return SignInResult.Failed("Signing in with Google did not finish. Try again.")
    } catch (e: ApiError) {
      return SignInResult.Failed(if (e.status == null) UNREACHABLE else "Signing in with Google did not work. Try again.")
    }
    return gate()
  }

  /* Continue with Google through Credential Manager: Google's own sheet on
     the phone hands back an ID token, signed for the web client, which the
     server checks against Google's keys (provider "google-id",
     convex/lib/googleid.ts). The nonce is this sign-in's own. */
  suspend fun googleIdToken(idToken: String, nonce: String): SignInResult {
    val convexUrl = try { siteConfig().convexUrl } catch (e: ApiError) { return SignInResult.Failed(e.message) }
    try {
      val value = convex(convexUrl, "action", "auth:signIn", jobj("provider" to jstr("google-id"),
        "params" to jobj("idToken" to jstr(idToken), "nonce" to jstr(nonce))))
      if (!adopt(value, convexUrl, null)) return SignInResult.Failed("Signing in with Google did not finish. Try again.")
    } catch (e: ApiError) {
      return SignInResult.Failed(if (e.status == null) UNREACHABLE else "Signing in with Google did not work. Try again.")
    }
    return gate()
  }

  /* Connect: a one-time code from the desk (Settings → Time tracking shows it
     as a QR, involets://connect?code=…), spent on a sign-in of this phone's
     own. No token ever travels. */
  suspend fun connect(code: String): SignInResult {
    val convexUrl = try { siteConfig().convexUrl } catch (e: ApiError) { return SignInResult.Failed(UNREACHABLE) }
    try {
      val value = convex(convexUrl, "action", "auth:signIn", jobj("provider" to jstr("device"),
        "params" to jobj("code" to jstr(code), "userAgent" to jstr(DEVICE_LABEL))))
      if (!adopt(value, convexUrl, null)) return SignInResult.Failed("That code has expired. Show a new one on your desk.")
    } catch (e: ApiError) {
      return SignInResult.Failed(if (e.status == null) UNREACHABLE else "That code has expired. Show a new one on your desk.")
    }
    return gate()
  }

  /* The server may want a code for this sign-in: a new device, or a country
     the account has not been seen in. */
  private suspend fun gate(): SignInResult {
    val g = register()
    return if (g != null && g.needs2fa) SignInResult.NeedsCode(g.reason) else SignInResult.SignedIn
  }

  class Gate(val needs2fa: Boolean, val reason: String?)

  /* This sign-in, as the server lists it: "Involets for Android". */
  suspend fun register(): Gate? {
    val s = session() ?: return null
    val body = jobj("device" to jstr(Vault.deviceId), "label" to jstr(DEVICE_LABEL), "kind" to jstr(deviceKind))
    val reply = try { request("${s.apiBase}/api/session?action=register", "POST", body.toString(), s.accessToken) } catch (e: IOException) { return null }
    if (reply.status != 200) return null
    val o = parseJson(reply.text).obj ?: return null
    return Gate(o.flag("needs2fa"), o.strOrNull("reason"))
  }

  suspend fun verify2fa(code: String): String? {
    val s = session() ?: return "Sign in again."
    try {
      val r = convex(s.convexUrl, "mutation", "twofa:verify", jobj("code" to jstr(code.replace(" ", ""))), s.accessToken)
      if (r is JsonObject && !r.flag("ok", true)) return r.strOrNull("error") ?: "That code is not right. Codes change every thirty seconds."
    } catch (e: ApiError) {
      return if (e.status == null) UNREACHABLE else e.message
    }
    val g = register()
    if (g != null && g.needs2fa) return "That did not go through. Try the next code."
    return null
  }

  /* This phone's sign-in ends on the server too; the desk and every other
     device keep their own. */
  suspend fun signOut() {
    Vault.session()?.let { s -> runCatching { convex(s.convexUrl, "action", "auth:signOut", JsonObject(emptyMap()), s.accessToken) } }
    Vault.forget()
  }

  val signedIn: Boolean get() = Vault.session() != null

  /* Any of the account's own functions, as this phone's sign-in: what the
     desk's ConvexClient does, over HTTP. A 401 is answered once with a
     renewal. */
  suspend fun call(kind: String, path: String, args: JsonObject = JsonObject(emptyMap())): JsonElement? {
    val s = session() ?: throw ApiError(401, "Signed out")
    return try {
      convex(s.convexUrl, kind, path, args, s.accessToken)
    } catch (e: ApiError) {
      if (e.status != 401) throw e
      val fresh = renew(s) ?: throw ApiError(401, "Signed out")
      convex(fresh.convexUrl, kind, path, args, fresh.accessToken)
    }
  }

  // MARK: the API

  private fun enc(s: String) = URLEncoder.encode(s, "UTF-8")

  private fun inSpace(path: String, team: String): String =
    if (team.isEmpty()) path else path + (if ('?' in path) "&" else "?") + "team=" + enc(team)

  private suspend fun api(path: String, method: String = "GET", body: JsonObject? = null, retried: Boolean = false): String {
    val s = session() ?: throw ApiError(401, "Signed out")
    val reply = try {
      request("${s.apiBase}/api$path", method, body?.toString(), s.accessToken)
    } catch (e: IOException) {
      throw ApiError(null, e.message ?: "offline")
    }
    if (reply.status == 401) {
      if (!retried) {
        val fresh = renew(s) ?: throw ApiError(401, "Signed out")
        if (fresh.accessToken != s.accessToken) return api(path, method, body, true)
      }
      throw ApiError(null, "$path → 401")
    }
    if (reply.status !in 200..299) {
      val msg = parseJson(reply.text).obj?.strOrNull("error")
      throw ApiError(reply.status, msg ?: "$path → ${reply.status}")
    }
    return reply.text
  }

  /* The last good week, at once, for the app's first frame and for a widget
     with no connection. Old enough, and it is not shown. */
  fun cached(): Snapshot? {
    val data = Vault.snapshotData ?: return null
    val at = Vault.snapshotAt
    if (System.currentTimeMillis() - at > 12 * 3600_000L) return null
    return Snapshot.parse(data, at)?.copy(pending = Vault.pending.size)
  }

  /* Everything the timer draws for a week (today's, unless `week` names
     another), in the space this phone is in. */
  suspend fun snapshot(week: String? = null): Snapshot {
    flush()
    var path = "/extension?today=" + Clock.localDay
    if (week != null) path += "&week=$week"
    val team = Vault.space
    val text = try {
      api(inSpace(path, team))
    } catch (e: ApiError) {
      /* a company this person has left: back to their own space */
      if (team.isEmpty() || e.status == null || e.status == 401) throw e
      Vault.space = ""
      api(path)
    }
    val now = System.currentTimeMillis()
    val snap = Snapshot.parse(text, now) ?: throw ApiError(500, "That answer would not read.")
    if (week == null) {
      Vault.snapshotData = text
      Vault.snapshotAt = now
    }
    return snap.copy(pending = Vault.pending.size)
  }

  fun setSpace(team: String) {
    Vault.space = team
    Vault.snapshotData = null
  }

  // MARK: the timer

  /* Acts made with no connection, sent in order; a refusal is dropped, the
     first network failure stops the run. */
  suspend fun flush(): Boolean {
    val queue = Vault.pending
    if (queue.isEmpty()) return false
    var sent = 0
    for (act in queue) {
      try {
        api(act.path, "POST", JsonObject(act.body.mapValues { jstr(it.value) }))
        sent++
      } catch (e: ApiError) {
        if (e.status != null) sent++ else break
      }
    }
    Vault.pending = queue.drop(sent)
    return sent > 0
  }

  /* Every timer act goes through here: the app, the widgets, the tile and the
     notification alike. Returns an error to show, or null. */
  suspend fun timer(type: String, project: String? = null, description: String? = null, entry: String? = null): String? {
    val at = Instant.now().toString()
    val payload = linkedMapOf("at" to at, "date" to Clock.localDay)
    project?.let { payload["project"] = it }
    description?.let { payload["description"] = it }
    entry?.let { payload["entry"] = it }
    if (type == "start" && Vault.space.isNotEmpty()) payload["team"] = Vault.space
    val body = JsonObject(payload.mapValues { jstr(it.value) })
    return try {
      flush()
      try {
        api("/timer/$type", "POST", body)
      } catch (e: ApiError) {
        if (type != "start" || e.status != 409) throw e
        api("/timer/stop", "POST", jobj("at" to jstr(at)))
        api("/timer/start", "POST", body)
      }
      Vault.snapshotData = null
      null
    } catch (e: ApiError) {
      if (e.status != null) {
        if (e.status == 401) "Sign in again." else e.message
      } else {
        Vault.pending = Vault.pending + PendingAct("/timer/$type", payload, at)
        null
      }
    }
  }

  suspend fun start(project: String?, description: String = "", entry: String? = null) = timer("start", project, description, entry)

  suspend fun stop() = timer("stop")

  /* An entry written or edited by hand. */
  suspend fun saveEntry(id: String?, project: String?, description: String, minutes: Int, billable: Boolean, day: String): String? {
    val body = jobj("description" to jstr(description), "minutes" to jnum(minutes.toDouble()), "billable" to jbool(billable),
      "day" to jstr(day), "id" to id?.let(::jstr), "project" to project?.let(::jstr),
      "team" to Vault.space.takeIf { it.isNotEmpty() }?.let(::jstr))
    return try { api("/entries", "POST", body); Vault.snapshotData = null; null }
    catch (e: ApiError) { if (e.status == null) UNREACHABLE else e.message }
  }

  suspend fun deleteEntry(id: String): String? {
    return try { api(inSpace("/entries?id=" + enc(id), Vault.space), "DELETE"); Vault.snapshotData = null; null }
    catch (e: ApiError) { if (e.status == null) UNREACHABLE else e.message }
  }
}
