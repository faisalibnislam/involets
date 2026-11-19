import SwiftUI

/* The Timesheet: a week of days and their totals, and the chosen day's
 * entries, each with Start again, Edit and Delete. On a phone the week is a
 * strip over the day; with room (an iPad), the week is a column beside it.
 * In a company's space these are your own entries there, as the extension
 * shows them. */
struct TimesheetApp: View {
  @Environment(TimerModel.self) private var timer
  @Environment(SessionModel.self) private var session
  @Environment(\.horizontalSizeClass) private var width

  var body: some View {
    AppScreen(title: "Timesheet", refresh: { await session.refresh() }, trailing: {
      IconButton(icon: "plus", label: "Add time", enabled: !timer.snapshot.trackable.isEmpty) { timer.sheet = timer.newDraft() }
    }) {
      OfflineStrip()
      TimelineView(.periodic(from: .now, by: 30)) { ctx in
        if width == .regular {
          HStack(alignment: .top, spacing: 16) {
            WeekColumn(now: ctx.date).frame(width: 300)
            DayCard(now: ctx.date)
          }
        } else {
          VStack(spacing: 14) {
            CardBox(padding: 12) { WeekStrip(now: ctx.date) }
            DayCard(now: ctx.date)
          }
        }
      }
    }
  }
}

/* "Today • 21 Sep", with the arrows either side. */
private struct DayRow: View {
  @Environment(TimerModel.self) private var timer

  var body: some View {
    HStack(spacing: 4) {
      IconButton(icon: "chevron-left", label: "Previous day") { timer.stepDay(-1) }
      Text(title).font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
        .frame(maxWidth: .infinity)
      IconButton(icon: "chevron-right", label: "Next day", enabled: timer.canStepForward) { timer.stepDay(1) }
      if !timer.isOnToday {
        PillButton(title: "Today", style: .ghost) { timer.goToday() }
      }
    }
  }

  private var title: String {
    let date = Clock.text(timer.day, "d MMM")
    if date.isEmpty { return "Today" }
    return timer.isOnToday ? "Today, " + date : Clock.text(timer.day, "EEEE") + ", " + date
  }
}

/* The seven days and their totals in a row. The chosen day is the one
   blue; today, when it is not chosen, is ringed in it. */
private struct WeekStrip: View {
  @Environment(TimerModel.self) private var timer
  var now: Date

  var body: some View {
    VStack(spacing: 8) {
      HStack {
        Text("This week").font(Face.sans(13)).foregroundStyle(Paper.muted)
        Spacer()
        Text(hhmm(timer.weekMinutes(at: now))).font(Face.figure(15, .medium)).foregroundStyle(Paper.title)
      }
      .padding(.horizontal, 6)
      HStack(spacing: 2) {
        ForEach(timer.shown.week) { d in
          let on = d.day == timer.day
          let isToday = d.day == timer.today
          Button { timer.select(d.day) } label: {
            VStack(spacing: 4) {
              Text(Clock.text(d.day, "EEEEE"))
                .font(Face.sans(13, .medium))
                .foregroundStyle(on || isToday ? Paper.title : Paper.muted)
                .frame(width: 30, height: 30)
                .background(Circle().fill(on ? Paper.accent : .clear))
                .overlay(Circle().strokeBorder(!on && isToday ? Paper.accent : .clear, lineWidth: 1.5))
              Text(hhmm(timer.total(d, at: now)))
                .font(Face.figure(12))
                .foregroundStyle(on ? Paper.title : (d.minutes > 0 ? Paper.secondary : Paper.muted))
            }
            .padding(.vertical, 4)
            .frame(maxWidth: .infinity)
            .contentShape(Rectangle())
          }
          .buttonStyle(Press())
          .disabled(d.day > timer.today)
          .accessibilityLabel("\(Clock.text(d.day, "EEEE d MMMM")), \(hhmm(timer.total(d, at: now)))")
          .accessibilityAddTraits(on ? .isSelected : [])
        }
      }
    }
  }
}

/* The week as a column, with room for the date beside each total (iPad). */
private struct WeekColumn: View {
  @Environment(TimerModel.self) private var timer
  var now: Date

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      Figure(label: "This week", value: hhmm(timer.weekMinutes(at: now)))
      ListCard {
        ForEach(Array(timer.shown.week.enumerated()), id: \.element.id) { i, d in
          let on = d.day == timer.day
          Button { timer.select(d.day) } label: {
            HStack {
              Text(Clock.text(d.day, "EEEE d MMM")).font(Face.sans(15, on ? .medium : .regular)).foregroundStyle(Paper.title)
              Spacer()
              Text(hhmm(timer.total(d, at: now))).font(Face.figure(15))
                .foregroundStyle(d.minutes > 0 || on ? Paper.title : Paper.muted)
            }
            .padding(.horizontal, 10)
            .frame(minHeight: 46)
            .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(on ? Paper.accentSurface : .clear))
            .contentShape(Rectangle())
          }
          .buttonStyle(Press())
          .disabled(d.day > timer.today)
          .accessibilityAddTraits(on ? .isSelected : [])
          if i < timer.shown.week.count - 1 { Hairline() }
        }
      }
    }
  }
}

/* The chosen day: its arrows, its entries, or a word about there being none. */
private struct DayCard: View {
  @Environment(TimerModel.self) private var timer
  var now: Date

  var body: some View {
    VStack(spacing: 10) {
      DayRow()
      let rows = timer.rows
      if rows.isEmpty {
        DayEmpty()
      } else {
        VStack(spacing: 8) {
          ForEach(rows) { entry in EntryCard(entry: entry, now: now) }
        }
      }
    }
    .frame(maxWidth: .infinity, alignment: .top)
  }
}

private struct EntryCard: View {
  @Environment(TimerModel.self) private var timer
  var entry: Snapshot.Entry
  var now: Date

  var body: some View {
    let project = timer.shown.project(entry.project)
    let live = entry.running
    HStack(alignment: .top, spacing: 10) {
      Button { edit() } label: {
        VStack(alignment: .leading, spacing: 2) {
          if let client = project?.client, !client.isEmpty {
            Text(client).font(Face.sans(13)).foregroundStyle(Paper.muted).lineLimit(1)
          }
          Text(project?.name ?? "Untitled project").font(Face.sans(15, .medium)).foregroundStyle(Paper.title).lineLimit(2)
          if !entry.description.isEmpty {
            Text(entry.description).font(Face.sans(14)).foregroundStyle(Paper.secondary).lineLimit(2)
          }
          /* natural digits, as everywhere; equal-width only while this one runs */
          Text(hhmm(timer.minutes(of: entry, at: now))).font(live ? Face.figure(20).monospacedDigit() : Face.figure(20)).foregroundStyle(Paper.title)
            .padding(.top, 2)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .contentShape(Rectangle())
      }
      .buttonStyle(Press())
      .accessibilityHint("Edit")

      Button {
        if live { timer.stop() } else { timer.start(entry.project, description: entry.description, entry: entry.day == timer.today ? entry.id : nil) }
      } label: {
        Glyph(name: live ? "square" : "play", size: 15, color: live ? .white : Paper.title)
          .offset(x: live ? 0 : 1)
          .frame(width: 44, height: 44)
          .background(Circle().fill(live ? Paper.title : Paper.raised))
          .overlay(Circle().strokeBorder(live ? .clear : Paper.border, lineWidth: 1))
          .contentShape(Circle())
      }
      .buttonStyle(Press())
      .disabled(project?.tracksTime == false)
      .accessibilityLabel(live ? "Stop the timer" : "Start " + (project?.name ?? "this entry") + " again")

      MoreButton(label: "Actions for " + (project?.name ?? "this entry")) {
        [MenuEntry(title: "Edit entry", icon: "pencil") { edit() }, .line,
         MenuEntry(title: "Delete entry", icon: "trash-2", destructive: true) { timer.delete(entry) }]
      }
    }
    .padding(.leading, 14).padding(.trailing, 4).padding(.vertical, 10)
    .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(live ? Paper.accentSurface : Paper.raised)
      .shadow(color: .black.opacity(0.05), radius: 5, y: 2))
    .holdMenu {
      [MenuEntry(title: "Edit entry", icon: "pencil") { edit() }, .line,
       MenuEntry(title: "Delete entry", icon: "trash-2", destructive: true) { timer.delete(entry) }]
    }
  }

  private func edit() { timer.sheet = timer.draft(for: entry) }
}

/* Nothing on the day: a tilted tile, a line, and the next act. */
private struct DayEmpty: View {
  @Environment(TimerModel.self) private var timer
  @Environment(\.openURL) private var openURL

  var body: some View {
    let none = timer.snapshot.trackable.isEmpty
    CardBox {
      if none {
        EmptyNote(icon: "folder-plus", title: "No projects yet",
                  text: "Time is tracked against a project. Make one in Projects or on your desk.")
      } else if timer.isOnToday {
        EmptyNote(icon: "timer", title: "Nothing tracked today", text: "Start a timer, or add the time you already worked.",
                  action: ("Add time", { timer.sheet = timer.newDraft() }))
      } else {
        EmptyNote(icon: "calendar", title: "Nothing tracked on " + Clock.text(timer.day, "d MMM"),
                  text: "A quiet day. You can still add the time you worked.",
                  action: ("Add time", { timer.sheet = timer.newDraft() }))
      }
    }
  }
}
