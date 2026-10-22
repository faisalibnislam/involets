package com.airlystudio.involets.data

import org.json.JSONArray
import org.json.JSONObject

/* What /api/extension answers with, read: the same contract the Chrome
 * extension's popup, the Mac panel and the iPhone app read (convex/timer.ts,
 * snapshot). Every field is optional for the reason written down in
 * macos/Sources/Involets/Model.swift: the answer has two shapes (the full week,
 * and a short one when the account could not be reached), and one absent key
 * must never mean no screen at all. */
data class Snapshot(
  /* when this answer was fetched, for counting the running clock on from it */
  val fetchedAt: Long = System.currentTimeMillis(),
  val offline: Boolean = false,
  val email: String? = null,
  val who: Who? = null,
  /* the spaces there are (the person's own, then each company they are in),
     which one this answer is about, and a timer running in another one */
  val teams: List<Team> = emptyList(),
  val space: String = "",
  val elsewhere: Elsewhere? = null,
  val today: String? = null,
  val running: Running? = null,
  val week: List<WeekDay> = emptyList(),
  val projects: List<Project> = emptyList(),
  val entries: List<Entry> = emptyList(),
  val pending: Int = 0,
) {
  data class Team(val id: String, val name: String, val active: Boolean)
  data class Elsewhere(val name: String, val minutes: Int)
  data class Who(val name: String?, val email: String?, val avatar: String?, val photo: String?)
  /* `banked`: minutes already on the entry before this run (api/timer.js) */
  data class Running(val id: String, val project: String?, val description: String, val minutes: Int, val startedAt: String?, val banked: Int?)
  data class WeekDay(val day: String, val minutes: Int)
  /* "hourly" or "fixed"/"recurring": only an hourly project has somewhere to
     put an hour, so only it is offered (IV.timeProjectOptions on the desk) */
  data class Project(val id: String, val name: String, val client: String, val model: String) {
    val tracksTime: Boolean get() = model == "hourly"
  }
  data class Entry(val id: String, val project: String?, val description: String, val minutes: Int, val day: String, val running: Boolean, val billable: Boolean)

  fun project(id: String?): Project? = id?.let { i -> projects.firstOrNull { it.id == i } }

  val trackable: List<Project> get() = projects.filter { it.tracksTime }

  val liveEntry: Entry? get() = entries.firstOrNull { it.running }

  /* the last thing you were on: what the widget offers to pick back up */
  val latest: Entry? get() = liveEntry ?: entries.lastOrNull { it.day == today } ?: entries.lastOrNull()

  companion object {
    fun parse(text: String, fetchedAt: Long): Snapshot? = runCatching {
      val o = JSONObject(text)
      val who = o.optJSONObject("who")?.let { Who(it.str("name"), it.str("email"), it.str("avatar"), it.str("photo")) }
      Snapshot(
        fetchedAt = fetchedAt,
        offline = o.optBoolean("offline", false),
        email = o.str("email") ?: who?.email,
        who = who,
        teams = o.optJSONArray("teams").objects().map { Team(it.optString("id"), it.str("name") ?: "Company", it.optBoolean("active", true)) },
        space = o.str("space") ?: "",
        elsewhere = o.optJSONObject("elsewhere")?.let { Elsewhere(it.str("name") ?: "", it.optInt("minutes")) },
        today = o.str("today"),
        running = o.optJSONObject("running")?.let {
          Running(it.str("id") ?: "", it.str("project"), it.str("description") ?: "", it.optInt("minutes"),
            it.str("startedAt"), if (it.has("banked") && !it.isNull("banked")) it.optInt("banked") else null)
        },
        week = o.optJSONArray("week").objects().map { WeekDay(it.str("day") ?: "", it.optInt("minutes")) },
        projects = o.optJSONArray("projects").objects().map {
          Project(it.str("id") ?: "", it.str("name") ?: "Untitled project", it.str("client") ?: "", it.str("model") ?: "hourly")
        },
        entries = o.optJSONArray("entries").objects().map {
          Entry(it.str("id") ?: "", it.str("project"), it.str("description") ?: "", it.optInt("minutes"),
            it.str("day") ?: "", it.optBoolean("running", false), it.optBoolean("billable", true))
        },
      )
    }.getOrNull()

    private fun JSONArray?.objects(): List<JSONObject> =
      if (this == null) emptyList() else (0 until length()).mapNotNull { optJSONObject(it) }
  }
}
