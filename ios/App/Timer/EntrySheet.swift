import SwiftUI

/* The desk's one timer editor (IVC.TimerSheet): one button, and the duration
 * decides what it does. Empty starts the clock; a length files it; an entry
 * being edited is saved. */
struct EntrySheet: View {
  @Environment(TimerModel.self) private var timer
  @Environment(\.dismiss) private var dismiss
  @State private var draft: TimerModel.Draft
  @State private var duration: String
  @State private var date: Date
  @State private var confirm: Confirm?

  init(draft: TimerModel.Draft) {
    _draft = State(initialValue: draft)
    _duration = State(initialValue: draft.entryID != nil ? hhmm(draft.minutes) : "")
    _date = State(initialValue: Clock.localFormatter.date(from: draft.day) ?? Date())
  }

  private var intent: TimerModel.Intent {
    .of(entryID: draft.entryID, typedMinutes: parseMinutes(duration), day: draft.day, today: timer.today)
  }

  var body: some View {
    VStack(spacing: 0) {
      SheetHeader(title: intent.sheetTitle, onCancel: { dismiss() }, onDone: nil)
      ScrollView {
        VStack(alignment: .leading, spacing: 18) {
          FormPicker(label: "Project",
                     options: timer.snapshot.trackable.map { p in (Optional(p.id), p.client.isEmpty ? p.name : p.name + " · " + p.client) },
                     value: $draft.project)

          FormField(label: "What are you working on?", text: $draft.description, placeholder: "Homepage copy")

          VStack(alignment: .leading, spacing: 6) {
            FormField(label: "Duration", text: $duration,
                      placeholder: intent == .save ? "1:30" : "Leave empty to start a timer", keyboard: .numbersAndPunctuation)
            Text("Type 1:30, 90 or 1.5. Empty starts the clock now.").font(Face.sans(12)).foregroundStyle(Paper.muted)
          }

          HStack {
            Text("Day").font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
            Spacer()
            DateField(date: $date, latest: Date())
          }
          .onChange(of: date) { _, value in draft.day = Clock.localFormatter.string(from: value) }

          FormToggle(label: "Billable", on: $draft.billable)

          PillButton(title: intent.primaryTitle, icon: intent == .start ? "play" : "check", style: .primary, full: true) {
            timer.save(draft, minutes: parseMinutes(duration))
          }
          .disabled(draft.project == nil)
          .accessibilityIdentifier("entry-submit")

          if let id = draft.entryID {
            PillButton(title: "Delete entry", icon: "trash-2", style: .danger, full: true) {
              confirm = Confirm(title: "Delete this entry?", message: "Its time leaves the day and every figure.", action: "Delete entry") {
                if let entry = timer.shown.entries.first(where: { $0.id == id }) ?? timer.snapshot.entries.first(where: { $0.id == id }) {
                  timer.sheet = nil
                  timer.delete(entry)
                }
              }
            }
          }
        }
        .padding(20)
        .frame(maxWidth: 560)
        .frame(maxWidth: .infinity)
      }
    }
    .background(Paper.page)
    .confirmCard($confirm)
    .paperSheet()
  }
}
