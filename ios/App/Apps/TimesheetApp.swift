import SwiftUI

/* Timesheet: the day and its week, the entries with Start and Stop on
 * each, as the panel always drew them. On a tablet the week is laid out
 * as seven columns, as on the desk. Time goes through the timer's own
 * endpoints, which is what keeps the lock screen, the widget and the desk
 * agreeing about what is running. */
struct TimesheetApp: View {
  @EnvironmentObject var model: AppModel

  var body: some View {
    AppScreen(title: "Timesheet", refresh: { await model.refresh() }) {
      if !model.snapshot.trackable.isEmpty {
        Button { model.sheet = model.newDraft() } label: { Glyph(name: "plus", size: 21).frame(width: 44, height: 44).contentShape(Rectangle()) }
          .buttonStyle(Press()).accessibilityLabel("Add time")
      }
    } content: {
      TimelineView(.periodic(from: .now, by: 20)) { ctx in
        VStack(alignment: .leading, spacing: 14) {
          if let elsewhere = model.snapshot.elsewhere {
            Strip(icon: "timer", text: "A timer is running in \(elsewhere.name). Stop it from there or here.")
              .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
          }
          if UIDeviceShim.isPad {
            WeekSummary(now: ctx.date)
            WeekGrid(now: ctx.date)
          } else {
            CardBox(padding: 12) {
              DayRow()
              WeekStrip(now: ctx.date)
              Rows(now: ctx.date)
            }
          }
        }
      }
    }
  }
}

/* The week's figures, over the grid. */
private struct WeekSummary: View {
  @EnvironmentObject var model: AppModel
  @EnvironmentObject var desk: Desk
  var now: Date

  var body: some View {
    let week = model.shown.week
    let total = week.reduce(0) { $0 + model.total($1, at: now) }
    let billable = model.shown.entries.filter(\.billable).reduce(0) { $0 + model.minutes(of: $1, at: now) }
    HStack(spacing: 12) {
      Figure(label: "This week", value: duration(Double(total)))
      Figure(label: "Billable", value: duration(Double(billable)))
      Figure(label: "Earned this week", value: desk.money(earned), fill: Paper.butter)
      HStack(spacing: 6) {
        IconButton(icon: "chevron-left", label: "Previous week") { model.stepDay(-7) }
        Text(range).font(Face.sans(15)).frame(maxWidth: .infinity)
        IconButton(icon: "chevron-right", label: "Next week", enabled: model.canStepForward) { model.stepDay(7) }
      }
      .padding(.horizontal, 6)
      .frame(maxWidth: .infinity, minHeight: 76)
      .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Paper.raised).shadow(color: .black.opacity(0.05), radius: 5, y: 2))
    }
  }

  private var range: String {
    guard let a = model.shown.week.first?.day, let b = model.shown.week.last?.day else { return "" }
    return Clock.text(a, "d") + "–" + Clock.text(b, "d MMMM")
  }

  private var earned: Double {
    model.shown.entries.filter(\.billable).reduce(0) { sum, e in
      guard let p = desk.project(e.project), p.model == "hourly" else { return sum }
      return sum + Double(e.minutes) / 60 * p.rate
    }
  }
}

/* Seven columns, a block per entry in the project's colour. */
private struct WeekGrid: View {
  @EnvironmentObject var model: AppModel
  @EnvironmentObject var desk: Desk
  var now: Date

  var body: some View {
    HStack(alignment: .top, spacing: 10) {
      ForEach(model.shown.week) { d in
        let on = d.day == model.day
        VStack(alignment: .leading, spacing: 8) {
          Button { model.select(d.day) } label: {
            HStack {
              Text(Clock.text(d.day, "EEE d")).font(Face.sans(14, .medium))
              Spacer(minLength: 2)
              Text(d.minutes > 0 ? duration(Double(model.total(d, at: now))) : "").font(Face.sans(13)).foregroundStyle(Paper.secondary)
            }
            .padding(.horizontal, 10).frame(height: 34)
            .background(Capsule().fill(on ? Paper.accent : .clear))
            .foregroundStyle(Paper.title)
          }
          .buttonStyle(Press())
          let rows = model.shown.entries.filter { $0.day == d.day }
          if rows.isEmpty {
            Text(d.day > model.today ? "" : "Nothing tracked").font(Face.sans(13)).foregroundStyle(Paper.muted).padding(.horizontal, 4).padding(.vertical, 8)
          }
          ForEach(rows) { e in
            let p = model.shown.project(e.project)
            Button {
              guard !Hold.recent else { return }
              model.sheet = AppModel.Draft(entryID: e.id, project: e.project, description: e.description, minutes: e.minutes, billable: e.billable, day: e.day)
            } label: {
              VStack(alignment: .leading, spacing: 2) {
                Text(p?.name ?? "Untitled project").font(Face.sans(14, .medium)).foregroundStyle(Paper.title).lineLimit(2)
                Text(duration(Double(model.minutes(of: e, at: now))) + (e.running ? " · running" : "")).font(Face.sans(12)).foregroundStyle(Paper.secondary)
                if !e.description.isEmpty { Text(e.description).font(Face.sans(12)).foregroundStyle(Paper.muted).lineLimit(2) }
              }
              .padding(10)
              .frame(maxWidth: .infinity, alignment: .leading)
              .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(e.running ? Paper.accentSurface : Paper.raised))
              .overlay(alignment: .leading) { Tint.of(p?.tint ?? desk.project(e.project)?.tint).color.frame(width: 4).clipShape(Capsule()).padding(.vertical, 6) }
              .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(Paper.hairline))
            }
            .buttonStyle(Press())
            .holdMenu {
              var items: [MenuEntry] = []
              if e.running { items.append(MenuEntry(title: "Stop", icon: "square") { model.stop() }) }
              else if p?.tracksTime != false {
                items.append(MenuEntry(title: "Start again", icon: "play") { model.start(e.project, description: e.description, entry: e.day == model.today ? e.id : nil) })
              }
              items.append(MenuEntry(title: "Edit entry", icon: "pencil") {
                model.sheet = AppModel.Draft(entryID: e.id, project: e.project, description: e.description, minutes: e.minutes, billable: e.billable, day: e.day)
              })
              items.append(.line)
              items.append(MenuEntry(title: "Delete entry", icon: "trash-2", destructive: true) { model.delete(e) })
              return items
            }
          }
        }
        .frame(maxWidth: .infinity, alignment: .top)
      }
    }
    .padding(12)
    .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Paper.raised).shadow(color: .black.opacity(0.05), radius: 5, y: 2))
  }
}
