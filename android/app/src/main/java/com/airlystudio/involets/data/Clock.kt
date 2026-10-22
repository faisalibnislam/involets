package com.airlystudio.involets.data

import java.time.Instant
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale

/* Days as the account writes them (yyyy-MM-dd), in the phone's own zone:
   what "today" means to the account. */
object Clock {
  val localDay: String get() = LocalDate.now().toString()

  fun date(iso: String): LocalDate? = runCatching { LocalDate.parse(iso) }.getOrNull()

  /* Fixed English names, as the desk writes them ("Sep", not "Sept"). */
  fun text(iso: String, pattern: String): String =
    date(iso)?.format(DateTimeFormatter.ofPattern(pattern, Locale.ENGLISH)) ?: ""

  fun shift(iso: String, days: Long): String = date(iso)?.plusDays(days)?.toString() ?: iso

  /* An instant from the account: ISO 8601, with or without a fraction or a zone offset. */
  fun instant(iso: String?): Instant? {
    if (iso.isNullOrEmpty()) return null
    return runCatching { Instant.parse(iso) }.getOrNull()
      ?: runCatching { OffsetDateTime.parse(iso).toInstant() }.getOrNull()
  }
}

/* "45m" under the hour, "2:17" over it: the product's one way of writing a duration. */
fun hm(minutes: Int): String {
  val m = maxOf(0, minutes)
  return if (m < 60) "${m}m" else "${m / 60}:${"%02d".format(m % 60)}"
}

/* A day total, always hours and minutes, so a row of them compares. */
fun hhmm(minutes: Int): String {
  val m = maxOf(0, minutes)
  return "${m / 60}:${"%02d".format(m % 60)}"
}

/* What somebody types into Duration: "1:30", "1.5", "90", "1h 30m", "45m". */
fun parseMinutes(text: String): Int {
  val t = text.trim().lowercase()
  if (t.isEmpty()) return 0
  if (':' in t) {
    val (h, m) = t.split(':', limit = 2)
    return maxOf(0, (h.trim().toIntOrNull() ?: 0) * 60 + (m.trim().toIntOrNull() ?: 0))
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
    return maxOf(0, total)
  }
  if ('.' in t) t.toDoubleOrNull()?.let { return maxOf(0, Math.round(it * 60).toInt()) }
  return maxOf(0, t.toIntOrNull() ?: 0)
}
