import SwiftUI

/* The desk's one timer editor (IVC.TimerSheet): one button, and the duration
 * decides what it does. Empty starts the clock; a length files it; an entry
 * being edited is saved. */
struct AddTimeSheet: View {
  @EnvironmentObject var model: AppModel
  @Environment(\.dismiss) private var dismiss
  @State var draft: AppModel.Draft
  @State private var duration = ""
  @State private var date = Date()
  @State private var confirm: Confirm?

  init(draft: AppModel.Draft) {
    _draft = State(initialValue: draft)
    _duration = State(initialValue: draft.entryID != nil ? hhmm(draft.minutes) : "")
    _date = State(initialValue: Clock.localFormatter.date(from: draft.day) ?? Date())
  }

  private var intent: AppModel.Intent {
    AppModel.Intent.of(entryID: draft.entryID, typedMinutes: parseMinutes(duration), day: draft.day, today: model.today)
  }

  var body: some View {
    VStack(spacing: 0) {
      SheetHeader(title: intent.sheetTitle, onCancel: { dismiss() }, onDone: nil)
      ScrollView {
        VStack(alignment: .leading, spacing: 18) {
          VStack(alignment: .leading, spacing: 6) {
            Text("Project").font(Face.sans(13, .medium))
            ChoiceField(options: model.snapshot.trackable.map { p in (Optional(p.id), p.client.isEmpty ? p.name : p.name + " · " + p.client) },
                        value: $draft.project, placeholder: "Choose a project")
          }

          Field(label: "What are you working on?", text: $draft.description, placeholder: "Homepage copy")

          VStack(alignment: .leading, spacing: 6) {
            Field(label: "Duration", text: $duration, placeholder: intent == .save ? "1:30" : "Leave empty to start a timer", keyboard: .numbersAndPunctuation)
            Text("Type 1:30, 90 or 1.5. Empty starts the clock now.").font(Face.sans(12)).foregroundStyle(Paper.muted)
          }

          HStack {
            Text("Day").font(Face.sans(15, .medium))
            Spacer()
            DateField(date: $date, latest: Date())
          }
          .onChange(of: date) { _, value in draft.day = Clock.localFormatter.string(from: value) }

          HStack {
            Text("Billable").font(Face.sans(15, .medium))
            Spacer()
            PaperSwitch(on: $draft.billable)
          }

          PillButton(title: intent.primaryTitle, icon: intent == .start ? "play" : "check", style: .primary, full: true) {
            model.save(draft, minutes: parseMinutes(duration))
          }
          .disabled(draft.project == nil)

          if draft.entryID != nil {
            PillButton(title: "Delete entry", icon: "trash-2", style: .danger, full: true) {
              confirm = Confirm(title: "Delete this entry?", message: "Its time leaves the day and every figure.", action: "Delete entry") {
                if let id = draft.entryID, let entry = model.snapshot.entries.first(where: { $0.id == id }) ?? model.shown.entries.first(where: { $0.id == id }) {
                  model.sheet = nil
                  model.delete(entry)
                }
              }
            }
          }
        }
        .padding(20)
      }
    }
    .background(Paper.page)
    .confirmCard($confirm)
    .presentationDetents([.large])
    .paperSheet()
  }

  private var projectTitle: String {
    guard let p = model.snapshot.project(draft.project) else { return "Choose a project" }
    return p.client.isEmpty ? p.name : p.name + " · " + p.client
  }
}
