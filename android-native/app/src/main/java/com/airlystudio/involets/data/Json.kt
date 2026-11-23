package com.airlystudio.involets.data

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull

/* Values from the account whose shape the account does not fix (an invoice's
 * lines and payment block, a trash item's payload, the brand, the desk's own
 * state) are kept as JsonElement, whole, and sent back whole, so the app never
 * drops a key it does not understand: the desk wrote it, the desk will read it.
 *
 * Every read is lenient for the reason ios/App/Data/Rows.swift gives: one
 * absent or oddly typed key must never mean an empty screen. */

val JsonCodec: Json = Json { ignoreUnknownKeys = true; isLenient = true }

fun parseJson(text: String): JsonElement? = runCatching { JsonCodec.parseToJsonElement(text) }.getOrNull()

val JsonElement?.obj: JsonObject? get() = this as? JsonObject
val JsonElement?.arr: JsonArray? get() = this as? JsonArray
val JsonElement?.isNull: Boolean get() = this == null || this is JsonNull

/* A string, or a number written as one (the account stores ids as strings). */
val JsonElement?.string: String?
  get() {
    val p = this as? JsonPrimitive ?: return null
    if (p is JsonNull) return null
    if (p.isString) return p.content
    val d = p.doubleOrNull ?: return p.contentOrNull?.takeIf { it != "true" && it != "false" }
    return if (d == Math.rint(d) && kotlin.math.abs(d) < 1e15) d.toLong().toString() else d.toString()
  }

val JsonElement?.double: Double?
  get() {
    val p = this as? JsonPrimitive ?: return null
    if (p is JsonNull) return null
    return p.doubleOrNull ?: (if (p.isString) p.content.toDoubleOrNull() else null)
  }

val JsonElement?.bool: Boolean?
  get() {
    val p = this as? JsonPrimitive ?: return null
    if (p is JsonNull || p.isString) return null
    return p.booleanOrNull
  }

operator fun JsonElement?.get(key: String): JsonElement? = (this as? JsonObject)?.get(key)

fun JsonObject.str(key: String, fallback: String = ""): String = this[key].string ?: fallback
fun JsonObject.strOrNull(key: String): String? = this[key].string
fun JsonObject.num(key: String, fallback: Double = 0.0): Double = this[key].double ?: fallback
fun JsonObject.numOrNull(key: String): Double? = this[key].double
fun JsonObject.flag(key: String, fallback: Boolean = false): Boolean = this[key].bool ?: fallback
fun JsonObject.flagOrNull(key: String): Boolean? = this[key].bool
fun JsonObject.list(key: String): List<JsonElement> = this[key].arr ?: emptyList()
fun JsonObject.objects(key: String): List<JsonObject> = list(key).mapNotNull { it as? JsonObject }
fun JsonObject.strings(key: String): List<String> = list(key).mapNotNull { it.string }
/* a field that may be null or absent: kept only when it is a real value */
fun JsonObject.value(key: String): JsonElement? = this[key]?.takeUnless { it is JsonNull }

/* "" is how the screens say nothing; the account says it by leaving the key out. */
fun present(s: String?): String? = s?.trim()?.takeIf { it.isNotEmpty() }

/* Numbers go across as whole numbers when they are whole, as the desk writes
   them, so a row that came down and goes back up reads the same. */
fun jnum(d: Double): JsonPrimitive =
  if (d == Math.rint(d) && kotlin.math.abs(d) < 1e15) JsonPrimitive(d.toLong()) else JsonPrimitive(d)

fun jstr(s: String): JsonPrimitive = JsonPrimitive(s)
fun jbool(b: Boolean): JsonPrimitive = JsonPrimitive(b)
fun jarr(items: List<JsonElement>): JsonArray = JsonArray(items)
fun jstrings(items: List<String>): JsonArray = JsonArray(items.map { JsonPrimitive(it) })
fun jobj(vararg pairs: Pair<String, JsonElement?>): JsonObject =
  JsonObject(linkedMapOf<String, JsonElement>().apply { for ((k, v) in pairs) if (v != null) put(k, v) })

/* A copy of an object with some keys changed; a null value removes the key. */
fun JsonObject.with(vararg pairs: Pair<String, JsonElement?>): JsonObject {
  val m = LinkedHashMap<String, JsonElement>(this)
  for ((k, v) in pairs) if (v == null) m.remove(k) else m[k] = v
  return JsonObject(m)
}

/* A row's identity for the sync: its JSON with every object's keys sorted,
   so two copies of the same row compare equal whatever order they were built
   in (Wire.fingerprint on the iPhone). */
fun canonical(e: JsonElement?): String = buildString { writeCanonical(e ?: JsonNull) }

private fun StringBuilder.writeCanonical(e: JsonElement) {
  when (e) {
    is JsonObject -> {
      append('{')
      e.keys.sorted().forEachIndexed { i, k ->
        if (i > 0) append(',')
        append(JsonPrimitive(k).toString()).append(':')
        writeCanonical(e.getValue(k))
      }
      append('}')
    }
    is JsonArray -> {
      append('[')
      e.forEachIndexed { i, v -> if (i > 0) append(','); writeCanonical(v) }
      append(']')
    }
    is JsonPrimitive -> {
      val d = if (!e.isString && e !is JsonNull) e.doubleOrNull else null
      if (d != null && e.booleanOrNull == null) append(jnum(d).toString()) else append(e.toString())
    }
  }
}
