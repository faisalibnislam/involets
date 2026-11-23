import SwiftUI

/* Timesheet: the timer's week, your own time. A day at a time, the arrows
 * and the week's circles to move, every entry with Start or Stop, Edit and
 * Delete; Add Time for what was spent away from the clock. In a company's
 * space it is still your own time, as /api/extension answers it. */
struct TimesheetView: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    let timer = model.timer
    VStack(spacing: 0) {
      VStack(spacing: 10) {
        HStack(alignment: .firstTextBaseline) {
          Text(timer.isOnToday ? "Today" : Clock.text(timer.day, "EEEE d MMMM")).font(Face.title(24))
          Spacer()
          TimelineView(.periodic(from: .now, by: 30)) { ctx in
            Text(hhmm(timer.dayMinutes(at: ctx.date)) + " on the day")
              .monospacedDigit().foregroundStyle(.secondary)
          }
        }
        DayRow()
        WeekStrip().frame(maxWidth: 520)
      }
      .padding(.horizontal, 20).padding(.vertical, 14)
      Divider()
      let rows = timer.rows
      if rows.isEmpty {
        ContentUnavailableView {
          Label(timer.isOnToday ? "Nothing tracked today" : "Nothing tracked on " + Clock.text(timer.day, "d MMM"), systemImage: "clock")
        } description: {
          Text("Start a timer, or add time you have already spent.")
        } actions: {
          Button("Add Time…") { timer.sheet = timer.newDraft() }.disabled(timer.snapshot.trackable.isEmpty)
        }
      } else {
        List {
          ForEach(rows) { e in
            EntryRowView(entry: e).padding(.vertical, 4)
          }
        }
        .listStyle(.inset)
      }
    }
    .toolbar {
      ToolbarItem(placement: .secondaryAction) {
        Button { timer.sheet = timer.newDraft() } label: { Label("Add Time", systemImage: "plus") }
          .disabled(timer.snapshot.trackable.isEmpty)
      }
    }
  }
}
