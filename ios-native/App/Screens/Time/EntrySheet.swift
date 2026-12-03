import SwiftUI

/* The desk's timer sheet (involets-chrome.jsx, TimerSheet and its fields):
 * one sheet that starts a clock, files time already worked, or edits an
 * entry, decided by the duration field alone (TimerModel.Intent, the desk's
 * sheetIntent). Empty starts the clock today; a length files it; an entry
 * being edited is saved. On phone it is the web's bottom sheet.
 *
 * It clears `timer.sheet` whenever it goes, however it goes (Cancel, a drag,
 * the scrim, the primary), so the same draft can open it again. */
struct EntrySheet: View {
  @Environment(Overlay.self) private var overlay
  @Environment(TimerModel.self) private var timer
  @Environment(DeskStore.self) private var desk
  @State private var draft: TimerModel.Draft
  @State private var durText: String
  @FocusState private var durFocused: Bool

  init(draft: TimerModel.Draft) {
    _draft = State(initialValue: draft)
    /* empty is a value here, and it is the one that starts the clock */
    _durText = State(initialValue: draft.entryID == nil && draft.minutes == 0 ? "" : DeskStore.durationText(draft.minutes))
  }

  private var typed: Int { Self.parse(durText) }
  private var intent: TimerModel.Intent {
    .of(entryID: draft.entryID, typedMinutes: typed, day: draft.day, today: Clock.localDay)
  }
  private var options: [ProjectRow] {
    var list = desk.trackableProjects
    if let id = draft.project, !list.contains(where: { $0.id == id }), let p = desk.project(id) { list.insert(p, at: 0) }
    return list
  }
  /* nothing to track against, and nothing being edited */
  private var shut: Bool { options.isEmpty && draft.entryID == nil }
  private var ready: Bool { draft.project != nil && (intent != .add || draft.entryID != nil || typed > 0) }
  private var entry: EntryRow? { draft.entryID.flatMap { id in desk.entries.first { $0.id == id } } }

  private var title: String {
    if shut { return "Track time" }
    switch intent { case .save: return "Edit time entry"; case .start: return "Start a timer"; case .add: return "Add time" }
  }
  private var blurb: String? {
    if shut { return nil }
    switch intent {
    case .save: return "Change any of it. The entry keeps its place in the day."
    case .start: return "The clock starts now. Give it a length instead to log work already done."
    case .add: return "Work you have already done."
    }
  }

  var body: some View {
    SheetLayout(title: title, subtitle: blurb, cancel: nil) {
      if shut {
        NoHourlyProject(any: !desk.liveProjects.isEmpty)
      } else {
        fields
      }
      footer.padding(.top, 6)
    }
    .onDisappear { timer.sheet = nil }
  }

  // MARK: - the fields

  @ViewBuilder private var fields: some View {
    VStack(alignment: .leading, spacing: 7) {
      PickerField(label: "Project",
                  options: options.map { (Optional($0.id), $0.name) },
                  selection: $draft.project, title: "Project")
      if let p = desk.project(draft.project), let client = desk.client(p.clientId) {
        HStack(spacing: 7) {
          RoundedRectangle(cornerRadius: 2).fill(Tint.of(p.tint).edge).frame(width: 8, height: 8)
          Text(client.name).font(Typo.supporting).foregroundStyle(P.secondary)
        }
      }
    }

    VStack(alignment: .leading, spacing: 6) {
      PillField("What are you working on?", placeholder: "Hero section", text: $draft.description)
        .submitLabel(.next)
      Text("This is the line your client reads on the invoice.").font(Typo.supporting).foregroundStyle(P.muted)
    }

    HStack(alignment: .top, spacing: 14) {
      DateField(label: "Date", date: dayBinding, range: Date.distantPast...Date())
        .frame(maxWidth: .infinity)
      VStack(alignment: .leading, spacing: 6) {
        Text(entry?.running == true ? "Time so far" : "How long").font(Typo.supportingMedium).foregroundStyle(P.secondary)
        TextField("0h 00m", text: $durText)
          .font(Typo.input).foregroundStyle(P.ink).monospacedDigit()
          .keyboardType(.numbersAndPunctuation)
          .submitLabel(.done)
          .focused($durFocused)
          .onSubmit(commitDuration)
          .padding(.horizontal, 14)
          .frame(height: 44)
          .background(Color.white, in: Capsule())
          .overlay(Capsule().strokeBorder(durFocused ? Color.black : P.subtle, lineWidth: 1))
          .background(Capsule().stroke(P.ring, lineWidth: durFocused ? 6 : 0))
          .onChange(of: durFocused) { _, on in if !on { commitDuration() } }
          .accessibilityLabel(entry?.running == true ? "Time so far" : "How long")
        Text(intent == .start ? "Leave it empty to start the clock" : "1:30, 1h 30m or 1.5")
          .font(Typo.supporting).foregroundStyle(P.muted).fixedSize(horizontal: false, vertical: true)
      }
      .frame(maxWidth: .infinity)
    }

    HStack(alignment: .center, spacing: 12) {
      VStack(alignment: .leading, spacing: 2) {
        Text("Billable").font(Typo.bodyMedium).foregroundStyle(P.ink)
        Text("Counts towards this project's unbilled value").font(Typo.supporting).foregroundStyle(P.muted)
      }
      Spacer(minLength: 8)
      PaperToggle(isOn: $draft.billable).accessibilityLabel("Billable")
    }

    if let entry {
      Button { confirmDelete(entry) } label: {
        HStack(spacing: 6) { Icon("trash-2", size: 15); Text("Delete entry") }
          .font(Typo.supportingMedium).foregroundStyle(P.redInk)
          .frame(minHeight: Space.touch)
          .contentShape(.rect)
      }
      .buttonStyle(PressScale())
    }
  }

  private var footer: some View {
    HStack(spacing: 10) {
      PaperButton(shut ? "Close" : "Cancel", kind: .secondary, fill: true) { overlay.dismissSheet() }
      if !shut {
        PaperButton(intent.primaryTitle, icon: intent == .start ? "play" : nil, fill: true, action: submit)
          .disabled(!ready)
      }
    }
    .padding(.top, 16)
    .overlay(alignment: .top) { Rule() }
    .sensoryFeedback(.success, trigger: submitted)
  }

  @State private var submitted = false

  // MARK: - acts

  private var dayBinding: Binding<Date> {
    Binding(get: { Clock.localFormatter.date(from: draft.day) ?? Date() },
            set: { draft.day = Clock.localFormatter.string(from: $0) })
  }

  private func commitDuration() {
    let m = typed
    durText = draft.entryID == nil && m == 0 ? "" : DeskStore.durationText(m)
  }

  private func submit() {
    guard ready else { return }
    submitted.toggle()
    let wasStart = intent == .start
    timer.save(draft, minutes: typed)
    desk.reloadAfterTimer()
    overlay.dismissSheet()
    if !wasStart { overlay.say(draft.entryID == nil ? "Time added" : "Entry saved") }
  }

  private func confirmDelete(_ e: EntryRow) {
    let name = desk.project(e.projectId)?.name ?? "this project"
    overlay.confirm("Delete this time entry?",
                    message: "\(e.mins / 60)h \(e.mins % 60)m on \(name). This can\u{2019}t be undone.",
                    confirm: "Delete") {
      if let snap = timer.shown.entries.first(where: { $0.id == e.id }) {
        timer.delete(snap)
      } else {
        Task {
          if let error = await Client.shared.deleteEntry(e.id) { timer.trouble = error }
          _ = await timer.refresh()
        }
      }
      desk.reloadAfterTimer()
      overlay.dismissSheet()
      overlay.say("Time entry deleted")
    }
  }

  /* "1:30", "1h 30m", "1.5" are ninety minutes (the desk's parseSheetDur:
     a bare number is hours, and a day is the most it takes). */
  static func parse(_ text: String) -> Int {
    let t = text.trimmingCharacters(in: .whitespaces)
    if t.isEmpty { return 0 }
    var mins = 0
    if t.contains(":") {
      let bits = t.split(separator: ":", omittingEmptySubsequences: false)
      mins = (Int(bits[0].filter(\.isNumber)) ?? 0) * 60 + (bits.count > 1 ? Int(bits[1].prefix { $0.isNumber }) ?? 0 : 0)
    } else {
      let lower = t.lowercased()
      let h = lower.firstMatch(of: /(\d+(?:\.\d+)?)\s*h/).flatMap { Double($0.1) }
      let m = lower.firstMatch(of: /(\d+)\s*m/).flatMap { Int($0.1) }
      if h != nil || m != nil {
        mins = Int(((h ?? 0) * 60 + Double(m ?? 0)).rounded())
      } else if let n = Double(lower.prefix { $0.isNumber || $0 == "." }) {
        mins = Int((n * 60).rounded())
      }
    }
    return max(0, min(1439, mins))
  }
}

/* Said once, in the same words, wherever there is nothing to track against. */
struct NoHourlyProject: View {
  var any: Bool
  var compact = false

  var body: some View {
    VStack(spacing: compact ? 6 : 8) {
      Icon("timer", size: compact ? 18 : 22).foregroundStyle(P.faint)
      Text("No hourly project to track against")
        .font(compact ? Typo.bodyMedium : Typo.display(17)).foregroundStyle(P.ink)
      Text(any
           ? "Time is tracked by the hour, and every project you have is priced at a fixed value. Add an hourly project and the clock has somewhere to go."
           : "Time is tracked by the hour. Add an hourly project and the clock has somewhere to go.")
        .font(Typo.supporting).foregroundStyle(P.secondary).lineSpacing(3)
        .frame(maxWidth: 300)
    }
    .multilineTextAlignment(.center)
    .frame(maxWidth: .infinity)
    .padding(.vertical, compact ? 14 : 18).padding(.horizontal, 8)
  }
}
