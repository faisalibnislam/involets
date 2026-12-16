import SwiftUI

/* One form for starting a timer and for filing time already spent, as the
 * old panel had it ("one plus, two things"): pick a project, and either
 * leave the length empty and press Start, or type one and press Add entry.
 * An entry being edited is saved. Return does the button's job, Escape
 * cancels. In the panel it replaces the panel's content; in the window it
 * is a sheet. */
struct EntryForm: View {
  @Environment(AppModel.self) private var model
  @State private var draft: TimerModel.Draft
  private var compact: Bool
  private var onClose: () -> Void

  init(draft: TimerModel.Draft, compact: Bool = false, onClose: @escaping () -> Void) {
    _draft = State(initialValue: draft)
    self.compact = compact
    self.onClose = onClose
  }

  @State private var length = ""
  @State private var date = Date()
  @FocusState private var focus: Field?
  enum Field { case length, description }

  var body: some View {
    let timer = model.timer
    let projects = timer.snapshot.trackable
    let intent = TimerModel.Intent.of(entryID: draft.entryID, typedMinutes: parseMinutes(length), day: Clock.localFormatter.string(from: date), today: timer.today)

    VStack(alignment: .leading, spacing: 14) {
      Text(intent.sheetTitle).font(Face.figure(compact ? 18 : 20, .medium))
      if projects.isEmpty {
        Text("You don't have an hourly project yet. Make one in Projects first.").foregroundStyle(.secondary)
      }
      Form {
        Picker("Project", selection: $draft.project) {
          ForEach(projects) { p in
            Text(p.client.isEmpty ? p.name : p.name + " · " + p.client).tag(Optional(p.id))
          }
        }
        TextField("Time", text: $length, prompt: Text(intent == .save ? "1:30" : "Empty to start a timer"))
          .focused($focus, equals: .length)
          .help("1:30, 1.5, 90 or 1h 30m")
        DatePicker("Date", selection: $date, in: ...Date(), displayedComponents: .date)
        TextField("What were you doing?", text: $draft.description, axis: .vertical)
          .lineLimit(1...3)
          .focused($focus, equals: .description)
        Toggle("Billable", isOn: $draft.billable)
      }
      .formStyle(.grouped)
      .scrollDisabled(true)
      .frame(minHeight: compact ? 250 : 270)

      HStack {
        Spacer()
        Button("Cancel", action: onClose).keyboardShortcut(.cancelAction)
        Button(intent.primaryTitle) { save(intent) }
          .keyboardShortcut(.defaultAction)
          .buttonStyle(.pill)
          .disabled(draft.project == nil || (intent != .start && parseMinutes(length) <= 0))
      }
    }
    .onAppear {
      if draft.minutes > 0 { length = hhmm(draft.minutes) }
      date = Clock.date(draft.day).map { Clock.localDateFrom(utcDay: $0) } ?? Date()
      if draft.project == nil { draft.project = projects.first?.id }
      focus = .length
    }
  }

  private func save(_ intent: TimerModel.Intent) {
    var d = draft
    d.day = Clock.localFormatter.string(from: date)
    if intent == .start { model.away.clear() }
    model.timer.save(d, minutes: parseMinutes(length))
    onClose()
  }
}

extension Clock {
  /* An ISO day (read as UTC midnight) as the same calendar day here, for a
     DatePicker that works in this Mac's zone. */
  static func localDateFrom(utcDay: Date) -> Date {
    var utc = Calendar(identifier: .gregorian)
    utc.timeZone = TimeZone(identifier: "UTC")!
    let c = utc.dateComponents([.year, .month, .day], from: utcDay)
    return Calendar.current.date(from: c) ?? utcDay
  }
}
