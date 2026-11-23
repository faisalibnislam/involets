package com.airlystudio.involets.data

/* What /api/extension answers with, read: the same contract the Chrome
 * extension's popup, the Mac panel and the iPhone app read (convex/timer.ts,
 * snapshot). Every field is optional: the answer has two shapes (the full
 * week, and a short one when the account could not be reached), and one
 * absent key must never mean no screen at all. */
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
  /* only an hourly project has somewhere to put an hour (IV.timeProjectOptions) */
  data class Project(val id: String, val name: String, val client: String, val model: String) {
    val tracksTime: Boolean get() = model == "hourly"
  }
  data class Entry(val id: String, val project: String?, val description: String, val minutes: Int, val day: String, val running: Boolean, val billable: Boolean)

  fun project(id: String?): Project? = id?.let { i -> projects.firstOrNull { it.id == i } }
  val trackable: List<Project> get() = projects.filter { it.tracksTime }
  val liveEntry: Entry? get() = entries.firstOrNull { it.running }
  /* the last thing you were on: what the widget offers to pick back up */
  val latest: Entry? get() = liveEntry ?: entries.lastOrNull { it.day == today } ?: entries.lastOrNull()
  val todayMinutes: Int get() = week.firstOrNull { it.day == today }?.minutes ?: entries.filter { it.day == today }.sumOf { it.minutes }

  companion object {
    fun parse(text: String, fetchedAt: Long): Snapshot? {
      val o = parseJson(text).obj ?: return null
      val who = o["who"].obj?.let { Who(it.strOrNull("name"), it.strOrNull("email"), it.strOrNull("avatar"), it.strOrNull("photo")) }
      return Snapshot(
        fetchedAt = fetchedAt,
        offline = o.flag("offline"),
        email = o.strOrNull("email") ?: who?.email,
        who = who,
        teams = o.objects("teams").map { Team(it.str("id"), it.str("name", "Company"), it.flag("active", true)) },
        space = o.str("space"),
        elsewhere = o["elsewhere"].obj?.let { Elsewhere(it.str("name"), it.num("minutes").toInt()) },
        today = o.strOrNull("today"),
        running = o["running"].obj?.let {
          Running(it.str("id"), it.strOrNull("project"), it.str("description"), it.num("minutes").toInt(), it.strOrNull("startedAt"), it.numOrNull("banked")?.toInt())
        },
        week = o.objects("week").map { WeekDay(it.str("day"), it.num("minutes").toInt()) },
        projects = o.objects("projects").map { Project(it.str("id"), it.str("name", "Untitled project"), it.str("client"), it.str("model", "hourly")) },
        entries = o.objects("entries").map {
          Entry(it.str("id"), it.strOrNull("project"), it.str("description"), it.num("minutes").toInt(), it.str("day"), it.flag("running"), it.flag("billable", true))
        },
      )
    }
  }
}
