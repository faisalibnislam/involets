package com.airlystudio.involets.data

import java.text.NumberFormat
import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Currency
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.max
import kotlin.math.roundToInt

/* Days as the account writes them (yyyy-MM-dd), in the phone's own zone:
   what "today" means to the account. Fixed English names, as the desk writes
   them ("Sep", not "Sept"). */
object Clock {
  var zone: ZoneId = ZoneId.systemDefault()
  /* a moment held still, for the previews' screenshots; null (always, in
     the app) is now */
  var fixed: LocalDateTime? = null
  val localDay: String get() = (fixed?.toLocalDate() ?: LocalDate.now(zone)).toString()
  /* the hour on this device's clock, for the greeting */
  val hour: Int get() = fixed?.hour ?: LocalTime.now().hour

  fun date(iso: String?): LocalDate? = iso?.takeIf { it.length >= 10 }?.let { runCatching { LocalDate.parse(it.take(10)) }.getOrNull() }

  fun text(iso: String?, pattern: String): String =
    date(iso)?.format(DateTimeFormatter.ofPattern(pattern, Locale.ENGLISH)) ?: ""

  fun shift(iso: String, days: Long): String = date(iso)?.plusDays(days)?.toString() ?: iso

  /* "23 Oct", the store's shortDate */
  fun short(iso: String?): String = if (iso.isNullOrEmpty()) "" else text(iso, "d MMM")
  /* "23 Oct 2026" */
  fun long(iso: String?): String = if (iso.isNullOrEmpty()) "" else text(iso, "d MMM yyyy")
  /* "Monday 23 November" */
  fun day(iso: String?): String = text(iso, "EEEE d MMMM")

  /* Monday of the week a day is in. */
  fun monday(iso: String): String = date(iso)?.with(DayOfWeek.MONDAY)?.toString() ?: iso

  /* An instant from the account: ISO 8601, with or without a fraction or an offset. */
  fun instant(iso: String?): Instant? {
    if (iso.isNullOrEmpty()) return null
    return runCatching { Instant.parse(iso) }.getOrNull() ?: runCatching { OffsetDateTime.parse(iso).toInstant() }.getOrNull()
  }

  fun isoInstant(millis: Double): String = Instant.ofEpochMilli(millis.toLong()).toString()

  /* A moment the account wrote as milliseconds, or as an ISO string. */
  fun instantMillis(e: kotlinx.serialization.json.JsonElement?): Double? {
    if (e.isNull) return null
    val p = e as? kotlinx.serialization.json.JsonPrimitive ?: return null
    if (!p.isString) return e.double
    p.content.toDoubleOrNull()?.let { return it }
    return instant(p.content)?.toEpochMilli()?.toDouble()
  }

  fun localDay(millis: Double): String = Instant.ofEpochMilli(millis.toLong()).atZone(zone).toLocalDate().toString()

  fun nowMillis(): Double = System.currentTimeMillis().toDouble()
}

/* Money as the desk's Money component writes it: the currency's own symbol,
   grouped, two places. One formatter per code. */
object Money {
  private val cache = ConcurrentHashMap<String, NumberFormat>()

  fun text(amount: Double, code: String?): String {
    val key = code?.takeIf { it.length == 3 } ?: "USD"
    val f = cache.getOrPut(key) {
      NumberFormat.getCurrencyInstance(Locale.US).apply {
        runCatching { currency = Currency.getInstance(key) }
        minimumFractionDigits = 2
        maximumFractionDigits = 2
      }
    }
    return synchronized(f) { f.format(amount) }
  }

  /* Whole and grouped, for a figure in a sentence ("2,400"). */
  fun plain(amount: Double): String {
    val f = NumberFormat.getNumberInstance(Locale.US)
    f.maximumFractionDigits = if (amount == Math.rint(amount)) 0 else 2
    return f.format(amount)
  }

  /* What a person typed into an amount: "1,250.50", "$900". */
  fun parse(text: String): Double = text.filter { it.isDigit() || it == '.' }.toDoubleOrNull() ?: 0.0

  /* the symbol alone, for a field's prefix */
  fun symbol(code: String?): String = runCatching { Currency.getInstance(code ?: "USD").getSymbol(Locale.US) }.getOrDefault("$")
}

/* "5h 47m", the desk's Duration for a total. */
fun duration(minutes: Double): String {
  val m = max(0, minutes.roundToInt())
  if (m < 60) return "${m}m"
  return if (m % 60 == 0) "${m / 60}h" else "${m / 60}h ${m % 60}m"
}

/* "45m" under the hour, "2:17" over it: the timer's way of writing a run. */
fun hm(minutes: Int): String {
  val m = max(0, minutes)
  return if (m < 60) "${m}m" else "${m / 60}:${"%02d".format(m % 60)}"
}

/* A day total, always hours and minutes, so a row of them compares. */
fun hhmm(minutes: Int): String {
  val m = max(0, minutes)
  return "${m / 60}:${"%02d".format(m % 60)}"
}

/* What somebody types into Duration: "1:30", "1.5", "90", "1h 30m", "45m". */
fun parseMinutes(text: String): Int {
  val t = text.trim().lowercase()
  if (t.isEmpty()) return 0
  if (':' in t) {
    val (h, m) = t.split(':', limit = 2)
    return max(0, (h.trim().toIntOrNull() ?: 0) * 60 + (m.trim().toIntOrNull() ?: 0))
  }
  if ('h' in t || t.endsWith("m")) {
    var total = 0
    val h = t.indexOf('h')
    if (h >= 0) {
      total += ((t.substring(0, h).trim().toDoubleOrNull() ?: 0.0) * 60).toInt()
      total += t.substring(h + 1).replace("m", "").trim().toIntOrNull() ?: 0
    } else {
      total += t.dropLast(1).trim().toIntOrNull() ?: 0
    }
    return max(0, total)
  }
  if ('.' in t) t.toDoubleOrNull()?.let { return max(0, Math.round(it * 60).toInt()) }
  return max(0, t.toIntOrNull() ?: 0)
}

/* The twenty project colours (IVC.FOLDER_COLOURS, October 2026), and the old
   ids that resolve to them (FOLDER_ALIAS). Each is painted only as its light
   paper and edge, mixed toward white exactly as skin.css mixes its --paper-*
   and --edge-* tokens, so black words on them clear 11:1; the full-strength
   colour is never a fill. */
data class Tint(val id: String, val label: String, val base: Long, val paperShare: Double, val edgeShare: Double) {
  /* ARGB, for Compose's Color(Long) */
  val paper: Long get() = if (id == "cream") 0xFFEDF1F3 else mix(base, paperShare)
  val edge: Long get() = if (id == "cream") 0xFFDDE1E3 else mix(base, edgeShare)

  companion object {
    val all = listOf(
      Tint("sky", "Sky", 0xB0E1F5, 0.55, 1.0),
      Tint("lavender", "Blue", 0xB0E1F5, 0.18, 0.40),
      Tint("lagoon", "Teal", 0x4FC9BE, 0.18, 0.40),
      Tint("mint", "Light green", 0x1DCB78, 0.35 * 0.45, 0.35),
      Tint("sage", "Green", 0x1DCB78, 0.18, 0.40),
      Tint("moss", "Deep green", 0x1DCB78, 0.30, 0.62),
      Tint("butter", "Yellow", 0xFDCA41, 0.22, 0.50),
      Tint("amber", "Deep yellow", 0xFDCA41, 0.40, 0.78),
      Tint("apricot", "Peach", 0xFFCBA4, 0.45, 1.0),
      Tint("tangerine", "Orange", 0xFF9A3C, 0.18, 0.40),
      Tint("tomato", "Red", 0xFF6F61, 0.18, 0.40),
      Tint("blush", "Light pink", 0xFFC6D9, 0.45, 1.0),
      Tint("pink", "Pink", 0xFF7AB2, 0.18, 0.40),
      Tint("berry", "Berry", 0xC2407F, 0.18, 0.40),
      Tint("lilac", "Lilac", 0xD8CBF5, 0.45, 1.0),
      Tint("violet", "Purple", 0x9D7CEB, 0.18, 0.40),
      Tint("grape", "Deep purple", 0x6C4CB8, 0.18, 0.40),
      Tint("cocoa", "Brown", 0xA47551, 0.18, 0.40),
      Tint("cream", "Grey", 0xDDE1E3, 0.4, 1.0),
      Tint("ink", "Dark grey", 0x000000, 0.09, 0.26),
    )

    private val alias = mapOf(
      "peach" to "amber", "coral" to "amber", "clay" to "amber", "rose" to "butter", "teal" to "mint", "indigo" to "lavender",
      "plum" to "lavender", "olive" to "moss", "ocean" to "lavender", "slate" to "cream", "wine" to "ink",
    )

    fun of(id: String?): Tint {
      val key = alias[id ?: ""] ?: id ?: "sky"
      return all.firstOrNull { it.id == key } ?: all[0]
    }

    private fun mix(hex: Long, share: Double): Long {
      fun part(shift: Int): Long {
        val c = ((hex shr shift) and 0xFF) / 255.0
        return ((c * share + (1 - share)) * 255).roundToInt().toLong().coerceIn(0, 255)
      }
      return (0xFFL shl 24) or (part(16) shl 16) or (part(8) shl 8) or part(0)
    }
  }
}

/* Every ISO 4217 code (IVCUR on the desk), the common ones first. */
object CurrencyCodes {
  private val first = listOf("USD", "EUR", "GBP", "CAD", "AUD", "NZD", "CHF", "JPY", "INR", "SGD", "BDT", "AED", "ZAR", "SEK", "NOK", "DKK")
  val common: List<String> by lazy { first + Currency.getAvailableCurrencies().map { it.currencyCode }.filter { it !in first }.sorted() }
}
