package com.airlystudio.involets.data

import android.content.Context
import android.content.SharedPreferences
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.security.KeyStore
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
 *   connection, this device's id) in plain preferences.
 *
 * The app, the widget, the notification's Stop and the background refresh all
 * run in the one process, so this is the one place they read. */
data class Session(
  val accessToken: String,
  val refreshToken: String,
  /* seconds since 1970, from the access token's own exp */
  val expiresAt: Double,
  val email: String?,
  val apiBase: String,
  val convexUrl: String,
) {
  fun toJson(): String = JSONObject()
    .put("accessToken", accessToken).put("refreshToken", refreshToken).put("expiresAt", expiresAt)
    .put("email", email ?: JSONObject.NULL).put("apiBase", apiBase).put("convexUrl", convexUrl).toString()

  companion object {
    fun fromJson(text: String): Session? = runCatching {
      val o = JSONObject(text)
      Session(o.getString("accessToken"), o.getString("refreshToken"), o.getDouble("expiresAt"),
        o.str("email"), o.getString("apiBase"), o.getString("convexUrl"))
    }.getOrNull()
  }
}

/* An act made with no connection, kept with the moment it happened. */
data class PendingAct(val path: String, val body: Map<String, String>, val at: String)

object Vault {
  private lateinit var app: Context
  private val prefs: SharedPreferences by lazy { app.getSharedPreferences("involets", Context.MODE_PRIVATE) }

  fun init(context: Context) { app = context.applicationContext }

  // MARK: the sign-in, sealed

  private const val KEY_ALIAS = "involets.session"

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

  fun session(): Session? {
    val sealed = prefs.getString("session", null) ?: return null
    return runCatching {
      val (iv, body) = sealed.split(":").map { Base64.decode(it, Base64.NO_WRAP) }
      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, iv))
      Session.fromJson(String(cipher.doFinal(body), Charsets.UTF_8))
    }.getOrElse {
      /* a key that is gone (a restored phone) opens nothing: start again */
      prefs.edit().remove("session").apply()
      null
    }
  }

  fun setSession(session: Session?) {
    if (session == null) { prefs.edit().remove("session").apply(); return }
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.ENCRYPT_MODE, key())
    val body = cipher.doFinal(session.toJson().toByteArray(Charsets.UTF_8))
    prefs.edit().putString("session",
      Base64.encodeToString(cipher.iv, Base64.NO_WRAP) + ":" + Base64.encodeToString(body, Base64.NO_WRAP)).commit()
  }

  // MARK: the rest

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
    get() = runCatching {
      val a = JSONArray(prefs.getString("pending", "[]"))
      (0 until a.length()).map { i ->
        val o = a.getJSONObject(i)
        val b = o.getJSONObject("body")
        PendingAct(o.getString("path"), b.keys().asSequence().associateWith { b.getString(it) }, o.getString("at"))
      }
    }.getOrDefault(emptyList())
    set(value) {
      val a = JSONArray()
      value.forEach { a.put(JSONObject().put("path", it.path).put("body", JSONObject(it.body)).put("at", it.at)) }
      prefs.edit().putString("pending", a.toString()).apply()
    }

  /* Continue with Google, between leaving for Google and coming back. */
  var googleVerifier: String?
    get() = prefs.getString("googleVerifier", null)
    set(value) { prefs.edit().putString("googleVerifier", value).apply() }

  var googleConvex: String?
    get() = prefs.getString("googleConvex", null)
    set(value) { prefs.edit().putString("googleConvex", value).apply() }

  /* Signed out: the sign-in and everything read with it. The device id stays,
     so the next sign-in is the same phone to the account. */
  fun forget() {
    prefs.edit().remove("session").remove("snapshot").remove("snapshotAt").remove("pending").remove("space").commit()
  }
}

/* A string field that may be absent or null: org.json's optString answers a
   JSON null with the four letters "null". */
fun JSONObject.str(key: String): String? = if (isNull(key)) null else optString(key)
