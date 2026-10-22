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
  @State private var confirmDelete = false

  init(draft: AppModel.Draft) {
    _draft = State(initialValue: draft)
    _duration = State(initialValue: draft.entryID != nil ? hhmm(draft.minutes) : "")
    _date = State(initialValue: Clock.localFormatter.date(from: draft.day) ?? Date())
  }

  private var intent: AppModel.Intent {
    AppModel.Intent.of(entryID: draft.entryID, typedMinutes: parseMinutes(duration), day: draft.day, today: model.today)
  }

  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 18) {
          VStack(alignment: .leading, spacing: 6) {
            Text("Project").font(Face.sans(13, .medium))
            Menu {
              ForEach(model.snapshot.trackable) { p in
                Button { draft.project = p.id } label: {
                  Text(p.client.isEmpty ? p.name : p.name + " · " + p.client)
                }
              }
            } label: {
              HStack {
                Text(projectTitle).font(Face.sans(16)).foregroundStyle(draft.project == nil ? Paper.muted : Paper.title).lineLimit(1)
                Spacer()
                Glyph(name: "chevron-down", size: 16, color: Paper.secondary)
              }
              .padding(.horizontal, 16).frame(minHeight: 46)
              .background(Capsule().fill(Paper.sunken))
            }
          }

          Field(label: "What are you working on?", text: $draft.description, placeholder: "Homepage copy")

          VStack(alignment: .leading, spacing: 6) {
            Field(label: "Duration", text: $duration, placeholder: intent == .save ? "1:30" : "Leave empty to start a timer", keyboard: .numbersAndPunctuation)
            Text("Type 1:30, 90 or 1.5. Empty starts the clock now.").font(Face.sans(12)).foregroundStyle(Paper.muted)
          }

          DatePicker("Day", selection: $date, in: ...Date(), displayedComponents: .date)
            .font(Face.sans(15, .medium))
            .onChange(of: date) { _, value in draft.day = Clock.localFormatter.string(from: value) }

          Toggle("Billable", isOn: $draft.billable).font(Face.sans(15, .medium)).tint(Paper.title)

          PillButton(title: intent.primaryTitle, icon: intent == .start ? "play" : "check", style: .primary, full: true) {
            model.save(draft, minutes: parseMinutes(duration))
          }
          .disabled(draft.project == nil)

          if draft.entryID != nil {
            PillButton(title: "Delete entry", icon: "trash-2", style: .danger, full: true) { confirmDelete = true }
          }
        }
        .padding(20)
      }
      .navigationTitle(intent.sheetTitle)
      .navigationBarTitleDisplayMode(.inline)
      .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
      .confirmationDialog("Delete this entry?", isPresented: $confirmDelete, titleVisibility: .visible) {
        Button("Delete entry", role: .destructive) {
          if let id = draft.entryID, let entry = model.snapshot.entries.first(where: { $0.id == id }) ?? model.shown.entries.first(where: { $0.id == id }) {
            model.sheet = nil
            model.delete(entry)
          }
        }
      }
    }
    .presentationDetents([.large])
  }

  private var projectTitle: String {
    guard let p = model.snapshot.project(draft.project) else { return "Choose a project" }
    return p.client.isEmpty ? p.name : p.name + " · " + p.client
  }
}
