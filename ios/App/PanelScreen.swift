import SwiftUI

/* "Today • 21 Sep", with the arrows either side. */
struct DayRow: View {
  @EnvironmentObject var model: AppModel

  var body: some View {
    HStack(spacing: 4) {
      IconButton(icon: "chevron-left", label: "Previous day") { model.stepDay(-1) }
      Text(title.uppercased())
        .font(Face.sans(12, .medium)).tracking(0.7)
        .foregroundStyle(Paper.muted)
        .frame(maxWidth: .infinity)
      IconButton(icon: "chevron-right", label: "Next day", enabled: model.canStepForward) { model.stepDay(1) }
      if !model.isOnToday {
        PillButton(title: "Today", style: .ghost) { model.goToday() }
      }
    }
  }

  private var title: String {
    let date = Clock.text(model.day, "d MMM")
    if date.isEmpty { return "Today" }
    return model.isOnToday ? "Today \u{2022} " + date : Clock.text(model.day, "EEE") + " \u{2022} " + date
  }
}

/* The seven days and their totals. The chosen day is the one blue; today,
   when it is not chosen, is ringed in it. */
struct WeekStrip: View {
  @EnvironmentObject var model: AppModel
  var now: Date

  var body: some View {
    HStack(spacing: 2) {
      ForEach(model.shown.week) { d in
        let on = d.day == model.day
        let isToday = d.day == model.today
        Button { model.select(d.day) } label: {
          VStack(spacing: 4) {
            Text(String(Clock.text(d.day, "EEEEE")))
              .font(Face.sans(13, .medium))
              .foregroundStyle(on || isToday ? Paper.title : Paper.muted)
              .frame(width: 30, height: 30)
              .background(Circle().fill(on ? Paper.accent : .clear))
              .overlay(Circle().strokeBorder(!on && isToday ? Paper.accent : .clear, lineWidth: 1.5))
            Text(hhmm(model.total(d, at: now)))
              .font(Face.sans(12)).monospacedDigit()
              .foregroundStyle(on ? Paper.title : (d.minutes > 0 ? Paper.secondary : Paper.muted))
          }
          .padding(.vertical, 6)
          .frame(maxWidth: .infinity)
          .contentShape(Rectangle())
        }
        .buttonStyle(Press())
        .disabled(d.day > model.today)
        .accessibilityLabel("\(Clock.text(d.day, "EEEE d MMMM")), \(hhmm(d.minutes))")
      }
    }
    .padding(.bottom, 12)
    .overlay(alignment: .bottom) { Paper.hairline.frame(height: 1) }
  }
}

struct Rows: View {
  @EnvironmentObject var model: AppModel
  var now: Date

  var body: some View {
    let rows = model.rows
    if rows.isEmpty {
      Empty()
    } else {
      VStack(spacing: 4) {
        ForEach(rows) { entry in Row(entry: entry, now: now) }
      }
      .padding(.top, 10)
      .padding(.bottom, 16)
    }
  }
}

struct Row: View {
  @EnvironmentObject var model: AppModel
  var entry: Snapshot.Entry
  var now: Date

  var body: some View {
    let project = model.shown.project(entry.project)
    let live = entry.running
    HStack(alignment: .top, spacing: 12) {
      VStack(alignment: .leading, spacing: 2) {
        if let client = project?.client, !client.isEmpty {
          Text(client.uppercased()).font(Face.sans(11, .medium)).tracking(0.66).foregroundStyle(Paper.muted).lineLimit(1)
        }
        Text(project?.name ?? "Untitled project").font(Face.sans(16, .medium)).foregroundStyle(Paper.title).lineLimit(2)
        Text(hhmm(model.minutes(of: entry, at: now))).font(Face.figure(18)).monospacedDigit().foregroundStyle(Paper.title)
        if !entry.description.isEmpty {
          Text(entry.description).font(Face.sans(14)).foregroundStyle(Paper.secondary).lineLimit(2)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)

      Button {
        if live { model.stop() } else { model.start(entry.project, description: entry.description, entry: entry.day == model.today ? entry.id : nil) }
      } label: {
        Glyph(name: live ? "square" : "play", size: 15, color: live ? Paper.title : Paper.secondary)
          .frame(width: 44, height: 44)
          .background(Circle().fill(Paper.raised))
          .overlay(Circle().strokeBorder(live ? Paper.accent : Paper.border, lineWidth: live ? 2 : 1))
          .contentShape(Circle())
      }
      .buttonStyle(Press())
      .disabled(project?.tracksTime == false)
      .accessibilityLabel(live ? "Stop the timer" : "Start " + (project?.name ?? "this entry") + " again")

      PaperMenu(items: {
        [MenuEntry(title: "Edit entry", icon: "pencil") { edit() }, .line,
         MenuEntry(title: "Delete entry", icon: "trash-2", destructive: true) { model.delete(entry) }]
      }) {
        Glyph(name: "ellipsis", size: 18, color: Paper.secondary).frame(width: 36, height: 44).contentShape(Rectangle())
      }
      .accessibilityLabel("Actions for " + (project?.name ?? "this entry"))
    }
    .padding(.horizontal, 12).padding(.vertical, 10)
    .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(live ? Paper.accentSurface : Paper.raised))
    .contentShape(Rectangle())
    .onTapGesture { edit() }
  }

  private func edit() {
    model.sheet = AppModel.Draft(entryID: entry.id, project: entry.project, description: entry.description,
                                 minutes: entry.minutes, billable: entry.billable, day: entry.day)
  }
}

/* Nothing on the day: a small tilted tile, a line, and the next act. */
struct Empty: View {
  @EnvironmentObject var model: AppModel
  @Environment(\.openURL) private var openURL

  var body: some View {
    let none = model.snapshot.trackable.isEmpty
    VStack(spacing: 10) {
      Glyph(name: none ? "folder-plus" : (model.isOnToday ? "timer" : "calendar"), size: 20)
        .frame(width: 44, height: 44)
        .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(none ? Paper.lavender : Paper.cream))
        .rotationEffect(.degrees(-4))
      Text(none ? "No projects yet" : (model.isOnToday ? "Nothing tracked today" : "Nothing tracked on " + Clock.text(model.day, "d MMM")))
        .font(Face.sans(16, .medium)).foregroundStyle(Paper.title)
      Text(none ? "Time is tracked against a project. Make one on your desk." : (model.isOnToday ? "Start a timer, or add the time you already worked." : "A quiet day. You can still add the time you worked."))
        .font(Face.sans(14)).foregroundStyle(Paper.muted).multilineTextAlignment(.center).frame(maxWidth: 280)
      if none {
        PillButton(title: "New project", icon: "plus", style: .secondary) { openURL(model.appURL("projects")) }
      } else if model.isOnToday {
        PillButton(title: "Start a timer", icon: "play", style: .secondary) { model.sheet = model.newDraft() }
      }
    }
    .frame(maxWidth: .infinity)
    .padding(.vertical, 36)
  }
}
