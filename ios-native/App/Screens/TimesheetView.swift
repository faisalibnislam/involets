import SwiftUI

/* The Timesheet: the week as a strip of days with their totals, and the
 * chosen day's entries in a list. Swipe to delete, press and hold for the
 * entry's menu, tap to edit. Always your own time: it is the timer's view
 * (/api/extension), which in a company shows the caller's own entries. */
struct TimesheetView: View {
  @Environment(TimerModel.self) private var timer
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session

  var body: some View {
    List {
      Section {
        WeekStrip()
          .listRowInsets(EdgeInsets(top: 8, leading: 12, bottom: 8, trailing: 12))
      }
      Section {
        if timer.rows.isEmpty {
          ContentUnavailableView {
            Label("No time on this day", systemImage: "clock")
          } description: {
            Text(timer.isOnToday ? "Start the timer, or add time you have already worked." : "Add time you worked on this day.")
          } actions: {
            Button("Add time") { addTime() }
              .buttonStyle(.borderedProminent)
              .disabled(timer.snapshot.trackable.isEmpty || desk.readOnly)
          }
          .listRowBackground(Color.clear)
        } else {
          ForEach(timer.rows) { entry in
            EntryLine(entry: entry)
              .contentShape(.rect)
              .onTapGesture { timer.sheet = timer.draft(for: entry) }
              .swipeActions(edge: .trailing) {
                Button("Delete", systemImage: "trash", role: .destructive) { timer.delete(entry) }
              }
              .swipeActions(edge: .leading) { startStop(entry).tint(entry.running ? Brand.red : .green) }
              .contextMenu {
                startStop(entry)
                Button("Edit", systemImage: "pencil") { timer.sheet = timer.draft(for: entry) }
                Divider()
                Button("Delete", systemImage: "trash", role: .destructive) { timer.delete(entry) }
              }
          }
        }
      } header: {
        HStack {
          Text(dayTitle)
          Spacer()
          TimelineView(.periodic(from: .now, by: 30)) { ctx in
            Text(hm(dayTotal(at: ctx.date))).monospacedDigit()
          }
        }
      }
    }
    .listStyle(.insetGrouped)
    .navigationTitle("Timesheet")
    .toolbar {
      ToolbarItemGroup(placement: .topBarLeading) {
        Button("Previous day", systemImage: "chevron.left") { withAnimation(.smooth) { timer.stepDay(-1) } }
        Button("Next day", systemImage: "chevron.right") { withAnimation(.smooth) { timer.stepDay(1) } }
          .disabled(!timer.canStepForward)
      }
      ToolbarItem(placement: .topBarTrailing) {
        if !timer.isOnToday {
          Button("Today") { withAnimation(.smooth) { timer.goToday() } }
        }
      }
      ToolbarSpacer(.fixed, placement: .topBarTrailing)
      ToolbarItem(placement: .topBarTrailing) {
        Button("Add time", systemImage: "plus") { addTime() }
          .disabled(timer.snapshot.trackable.isEmpty || desk.readOnly)
      }
    }
    .refreshable { await session.refresh() }
  }

  private func addTime() {
    var d = timer.newDraft()
    d.day = timer.day
    timer.sheet = d
  }

  @ViewBuilder private func startStop(_ entry: Snapshot.Entry) -> some View {
    if entry.running {
      Button("Stop", systemImage: "stop.fill") { timer.stop() }
    } else {
      Button("Start", systemImage: "play.fill") {
        timer.start(entry.project, description: entry.description, entry: entry.day == timer.today ? entry.id : nil)
      }
      .disabled(desk.readOnly)
    }
  }

  private var dayTitle: String {
    if timer.isOnToday { return "Today" }
    if timer.day == Clock.shift(timer.today, days: -1) { return "Yesterday" }
    return Clock.text(timer.day, "EEEE d MMM")
  }

  private func dayTotal(at now: Date) -> Int {
    timer.rows.reduce(0) { $0 + timer.minutes(of: $1, at: now) }
  }
}

/* The seven days of the shown week, each with its total; the chosen one
   filled with the one blue. */
private struct WeekStrip: View {
  @Environment(TimerModel.self) private var timer

  var body: some View {
    TimelineView(.periodic(from: .now, by: 60)) { ctx in
      HStack(spacing: 4) {
        ForEach(timer.shown.week) { d in
          let on = d.day == timer.day
          Button { withAnimation(.smooth) { timer.select(d.day) } } label: {
            VStack(spacing: 4) {
              Text(Clock.text(d.day, "EEEEE")).font(.caption.weight(.medium)).foregroundStyle(.secondary)
              Text(Clock.text(d.day, "d")).font(.headline)
                .foregroundStyle(d.day == timer.today ? Brand.red : .primary)
              Text(hhmm(timer.total(d, at: ctx.date))).font(.caption2).monospacedDigit().foregroundStyle(.secondary)
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 8)
            .background(on ? Brand.blue : .clear, in: .rect(cornerRadius: 12, style: .continuous))
            .contentShape(.rect)
          }
          .buttonStyle(.plain)
          .disabled(d.day > timer.today)
          .accessibilityLabel("\(Clock.text(d.day, "EEEE d MMMM")), \(hm(timer.total(d, at: ctx.date)))")
          .accessibilityAddTraits(on ? .isSelected : [])
        }
      }
      .sensoryFeedback(.selection, trigger: timer.day)
    }
    .safeAreaInset(edge: .bottom, spacing: 6) {
      TimelineView(.periodic(from: .now, by: 60)) { ctx in
        HStack {
          Text("Week").foregroundStyle(.secondary)
          Spacer()
          Text(hm(timer.weekMinutes(at: ctx.date))).monospacedDigit()
        }
        .font(.footnote)
        .padding(.horizontal, 6)
      }
    }
  }
}
