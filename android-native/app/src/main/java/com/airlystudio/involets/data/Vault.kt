package com.airlystudio.involets.data

import android.content.Context
import android.content.SharedPreferences
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import java.security.KeyStore
import java.util.Base64
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/* Where the phone keeps what background.js keeps in chrome.storage.local:
 *
 * - the sign-in (tokens, and where the account lives), sealed with a key that
 *   never leaves the Android Keystore, so a copy of the app's files is not a
 *   copy of the account;
 * - everything else (the space, the last week fetched, acts made with no
 *   connection, this device's id, the member and wallpaper picks) in plain
 *   preferences.
 *
 * The app, the widgets, the notification's Stop, the tile and the background
 * refresh all run in the one process, so this is the one place they read. */
data class Session(
  val accessToken: String,
  val refreshToken: String,
  /* seconds since 1970, from the access token's own exp */
  val expiresAt: Double,
  val email: String?,
  val apiBase: String,
  val convexUrl: String,
) {
  fun toJson(): String = jobj(
    "accessToken" to jstr(accessToken), "refreshToken" to jstr(refreshToken), "expiresAt" to jnum(expiresAt),
    "email" to email?.let(::jstr), "apiBase" to jstr(apiBase), "convexUrl" to jstr(convexUrl),
  ).toString()

  companion object {
    fun fromJson(text: String): Session? {
      val o = parseJson(text).obj ?: return null
      return Session(o.strOrNull("accessToken") ?: return null, o.strOrNull("refreshToken") ?: return null,
        o.num("expiresAt"), o.strOrNull("email"), o.strOrNull("apiBase") ?: return null, o.strOrNull("convexUrl") ?: return null)
    }
  }
}

/* An act made with no connection, kept with the moment it happened. */
data class PendingAct(val path: String, val body: Map<String, String>, val at: String)

object Vault {
  private lateinit var app: Context
  private val prefs: SharedPreferences by lazy { app.getSharedPreferences("involets", Context.MODE_PRIVATE) }

  fun init(context: Context) { app = context.applicationContext }

  private const val KEY_ALIAS = "involets.session"
  private val b64e = Base64.getEncoder()
  private val b64d = Base64.getDecoder()

  private fun key(): SecretKey {
    val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    (store.getEntry(KEY_ALIAS, null) as? KeyStore.SecretKeyEntry)?.let { return it.secretKey }
    val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
    gen.init(KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .setKeySize(256)
      .build())
    return gen.generateKey()
  }

  /* read on every request, so a cheap copy is kept until it changes */
  @Volatile private var held: Session? = null
  @Volatile private var heldRead = false

  fun session(): Session? {
    if (heldRead) return held
    val sealed = prefs.getString("session", null)
    val s = sealed?.let {
      runCatching {
        val (iv, body) = it.split(":").map { part -> b64d.decode(part) }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, iv))
        Session.fromJson(String(cipher.doFinal(body), Charsets.UTF_8))
      }.getOrElse {
        /* a key that is gone (a restored phone) opens nothing: start again */
        prefs.edit().remove("session").apply()
        null
      }
    }
    held = s; heldRead = true
    return s
  }

  fun setSession(session: Session?) {
    held = session; heldRead = true
    com.airlystudio.involets.CrashReports.signedIn(session?.accessToken)
    if (session == null) { prefs.edit().remove("session").commit(); return }
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.ENCRYPT_MODE, key())
    val body = cipher.doFinal(session.toJson().toByteArray(Charsets.UTF_8))
    prefs.edit().putString("session", b64e.encodeToString(cipher.iv) + ":" + b64e.encodeToString(body)).commit()
  }

  var space: String
    get() = prefs.getString("space", "") ?: ""
    set(value) { prefs.edit().putString("space", value).apply() }

  val deviceId: String
    get() = prefs.getString("deviceId", null) ?: UUID.randomUUID().toString().also { prefs.edit().putString("deviceId", it).apply() }

  var snapshotData: String?
    get() = prefs.getString("snapshot", null)
    set(value) { prefs.edit().putString("snapshot", value).apply() }

  var snapshotAt: Long
    get() = prefs.getLong("snapshotAt", 0)
    set(value) { prefs.edit().putLong("snapshotAt", value).apply() }

  var pending: List<PendingAct>
    get() = parseJson(prefs.getString("pending", "[]") ?: "[]").arr.orEmpty().mapNotNull { it.obj }.mapNotNull { o ->
      val body = o["body"].obj ?: return@mapNotNull null
      PendingAct(o.str("path"), body.keys.associateWith { k -> body.str(k) }, o.str("at"))
    }
    set(value) {
      val a = JsonArray(value.map { jobj("path" to jstr(it.path), "body" to JsonObject(it.body.mapValues { (_, v) -> jstr(v) }), "at" to jstr(it.at)) })
      prefs.edit().putString("pending", a.toString()).apply()
    }

  /* Continue with Google in the browser, between leaving and coming back. */
  var googleVerifier: String?
    get() = prefs.getString("googleVerifier", null)
    set(value) { prefs.edit().putString("googleVerifier", value).apply() }

  var googleConvex: String?
    get() = prefs.getString("googleConvex", null)
    set(value) { prefs.edit().putString("googleConvex", value).apply() }

  /* Whose work, per company (involet.member.v1, as the desk keeps it). */
  var memberPicks: Map<String, String>
    get() = parseJson(prefs.getString("involet.member.v1", "{}") ?: "{}").obj?.let { o -> o.keys.associateWith { o.str(it) } } ?: emptyMap()
    set(value) { prefs.edit().putString("involet.member.v1", JsonObject(value.mapValues { jstr(it.value) }).toString()).apply() }

  /* The last wallpaper this device knew (involet.wallpaper.v1), for the
     sign-in screen and a start with no connection. */
  var wallpaper: String?
    get() = prefs.getString("involet.wallpaper.v1", null)
    set(value) { prefs.edit().putString("involet.wallpaper.v1", value).apply() }

  /* The client filter on Invoices, per space (involet.invclient.v1). */
  var invoiceClient: Map<String, String>
    get() = parseJson(prefs.getString("involet.invclient.v1", "{}") ?: "{}").obj?.let { o -> o.keys.associateWith { o.str(it) } } ?: emptyMap()
    set(value) { prefs.edit().putString("involet.invclient.v1", JsonObject(value.mapValues { jstr(it.value) }).toString()).apply() }

  /* Recurring drafts already told about in a notification, so each is told once. */
  var toldDrafts: Set<String>
    get() = prefs.getStringSet("toldDrafts", emptySet()) ?: emptySet()
    set(value) { prefs.edit().putStringSet("toldDrafts", value).apply() }

  var toldOnce: Boolean
    get() = prefs.getBoolean("toldOnce", false)
    set(value) { prefs.edit().putBoolean("toldOnce", value).apply() }

  /* Signed out: the sign-in and everything read with it. The device id stays,
     so the next sign-in is the same phone to the account. */
  fun forget() {
    held = null; heldRead = true
    prefs.edit().remove("session").remove("snapshot").remove("snapshotAt").remove("pending").remove("space").remove("toldDrafts").remove("toldOnce").commit()
  }
}
