import SwiftUI

/* The timer, wherever it shows: the card on Home, the white pill above the
 * dock inside every other app while it runs, and the entry form. Everything
 * here goes through TimerModel, which follows background.js through
 * Shared/Client.swift. */

/* Inside an app, while the timer runs: a white pill above the dock with the
   dot, the project, the time and Stop. Tapping it opens Timesheet. */
struct TimerPill: View {
  @Environment(TimerModel.self) private var timer
  @Environment(Navigator.self) private var nav

  var body: some View {
    if let clock = timer.clock {
      HStack(spacing: 12) {
        Button { nav.tab = .timesheet } label: {
          HStack(spacing: 10) {
            Circle().fill(Brand.green).frame(width: 8, height: 8)
            Text(clock.project).font(.subheadline.weight(.medium)).lineLimit(1)
            Spacer(minLength: 4)
            RunningTime(anchor: clock.anchor).font(.subheadline.monospacedDigit().weight(.medium))
          }
          .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityHint("Opens Timesheet")

        Button { timer.stop() } label: {
          Image(systemName: "stop.fill")
            .font(.footnote.weight(.semibold))
            .frame(width: 32, height: 32)
            .overlay(Circle().strokeBorder(Color.black.opacity(0.12), lineWidth: 1))
            .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Stop the timer")
      }
      .padding(.leading, 16).padding(.trailing, 8).padding(.vertical, 8)
      .paperCard(24)
      .sensoryFeedback(.impact(weight: .light), trigger: timer.isRunning)
    }
  }
}

/* A clock counting up from `anchor`, H:MM:SS, redrawn each second. */
struct RunningTime: View {
  var anchor: Date

  var body: some View {
    TimelineView(.periodic(from: anchor, by: 1)) { ctx in
      let s = max(0, Int(ctx.date.timeIntervalSince(anchor)))
      Text(String(format: "%d:%02d:%02d", s / 3600, (s % 3600) / 60, s % 60))
        .monospacedDigit()
        .contentTransition(.numericText(countsDown: false))
    }
  }
}

/* The timer on Home, as the desk's home screen draws it: white paper with
   a green dot and Running, the time large, the project under it and a round
   Stop beside it; idle, today's time with Start on the latest project. Under
   a hairline, Add time and Timesheet. */
struct TimerCard: View {
  @Environment(TimerModel.self) private var timer
  @Environment(DeskStore.self) private var desk
  @Environment(Navigator.self) private var nav

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      HStack(alignment: .center, spacing: 16) {
        VStack(alignment: .leading, spacing: 6) {
          if let clock = timer.clock {
            HStack(spacing: 8) {
              Circle().fill(Brand.green).frame(width: 8, height: 8)
              Text("Running").font(.subheadline.weight(.medium))
            }
            RunningTime(anchor: clock.anchor)
              .font(.system(size: 46, weight: .regular))
              .lineLimit(1).minimumScaleFactor(0.6)
            Text(clock.client.isEmpty ? clock.project : "\(clock.project) · \(clock.client)")
              .font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
          } else {
            TimelineView(.periodic(from: .now, by: 30)) { ctx in
              VStack(alignment: .leading, spacing: 6) {
                Text("Today").font(.subheadline.weight(.medium))
                Text(hm(timer.todayMinutes(at: ctx.date)))
                  .font(.system(size: 46, weight: .regular)).monospacedDigit()
                  .lineLimit(1).minimumScaleFactor(0.6)
                Text(latestProject.map { "Start \($0.name)" } ?? "This week \(hm(timer.weekMinutes(at: ctx.date)))")
                  .font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
              }
            }
          }
        }
        Spacer(minLength: 0)
        roundButton
      }
      .padding(.bottom, 16)

      Divider()

      HStack {
        Button { timer.sheet = timer.newDraft() } label: {
          Label("Add time", systemImage: "plus")
        }
        .disabled(timer.snapshot.trackable.isEmpty || desk.readOnly)
        Spacer()
        Button { nav.tab = .timesheet } label: {
          Label("Timesheet", systemImage: "clock")
        }
      }
      .font(.body)
      .foregroundStyle(.primary)
      .buttonStyle(.plain)
      .padding(.top, 14)

      if timer.offline {
        Label("Offline. The timer keeps working and catches up when you are back.", systemImage: "icloud.slash")
          .font(.footnote).foregroundStyle(.secondary)
          .padding(.top, 12)
      }
    }
    .padding(22)
    .paperCard()
    .animation(.smooth, value: timer.isRunning)
    .sensoryFeedback(.impact(weight: .medium), trigger: timer.isRunning)
  }

  /* Stop while running; Start on the latest project when not */
  @ViewBuilder private var roundButton: some View {
    let running = timer.isRunning
    Button {
      if running { timer.stop() } else { timer.startLatest() }
    } label: {
      Image(systemName: running ? "stop.fill" : "play.fill")
        .font(.title3.weight(.medium))
        .frame(width: 64, height: 64)
        .overlay(Circle().strokeBorder(Color.black.opacity(0.12), lineWidth: 1))
        .contentShape(Circle())
    }
    .buttonStyle(.plain)
    .disabled(!running && (latestProject == nil || desk.readOnly))
    .accessibilityLabel(running ? "Stop the timer" : "Start the timer")
  }

  private var latestProject: Snapshot.Project? {
    let s = timer.snapshot
    let recent = s.project(s.latest?.project)
    return recent?.tracksTime == true ? recent : s.trackable.first
  }
}

/* The spaces there are, as a menu: your own, then each company. */
struct SpaceMenu: View {
  enum Style { case toolbar, sidebar }
  var style: Style = .toolbar
  @Environment(SessionModel.self) private var session
  @Environment(TimerModel.self) private var timer
  @Environment(DeskStore.self) private var desk

  private var current: Snapshot.Team? { timer.snapshot.teams.first { $0.id == Vault.space } }
  private var title: String { Vault.space.isEmpty ? "Personal" : (current?.name ?? desk.team?.name ?? "Company") }

  var body: some View {
    Menu {
      Picker("Space", selection: Binding(get: { Vault.space }, set: { session.setSpace($0) })) {
        Label("Personal", systemImage: "person.crop.circle").tag("")
        ForEach(timer.snapshot.teams) { team in
          Label(team.name, systemImage: team.active ? "building.2" : "lock").tag(team.id)
        }
      }
      .pickerStyle(.inline)
    } label: {
      switch style {
      case .toolbar:
        /* Home's white pill bar: the space's icon, its name and the chevrons */
        HStack(spacing: 8) {
          Image(systemName: Vault.space.isEmpty ? "person" : "building.2")
            .foregroundStyle(.secondary)
          Text(title).lineLimit(1)
          Image(systemName: "chevron.up.chevron.down")
            .font(.caption.weight(.semibold)).foregroundStyle(.secondary)
        }
        .font(.body)
        .foregroundStyle(.primary)
      case .sidebar:
        HStack(spacing: 10) {
          SpaceMark(team: current, size: 32)
          VStack(alignment: .leading, spacing: 1) {
            Text(title).font(.headline).lineLimit(1)
            Text(Vault.space.isEmpty ? "Your own space" : "Company").font(.caption).foregroundStyle(.secondary)
          }
          Image(systemName: "chevron.up.chevron.down").font(.caption).foregroundStyle(.secondary)
        }
        .padding(.vertical, 6)
      }
    }
    /* with no company there is nothing to switch to: the menu shows only
       Personal, but the label keeps full ink (a disabled menu greys it) */
    .accessibilityLabel("Space: \(title)")
  }
}

/* A company's picture or its first letter; your own avatar for Personal. */
struct SpaceMark: View {
  var team: Snapshot.Team?
  var size: CGFloat = 28
  @Environment(SessionModel.self) private var session

  var body: some View {
    if let team {
      Group {
        if let img = Pictures.image(team.mark) {
          Image(uiImage: img).resizable().aspectRatio(contentMode: .fill)
        } else {
          ZStack {
            Brand.blue
            Text(String(team.name.prefix(1)).uppercased()).font(.system(size: size * 0.45, weight: .semibold))
          }
        }
      }
      .frame(width: size, height: size)
      .clipShape(.rect(cornerRadius: size * 0.26, style: .continuous))
    } else {
      AvatarView(who: session.who, size: size)
    }
  }
}

/* Adding, starting or editing an entry: the system's form. An empty
   duration starts a clock today; a length files time; an entry being edited
   is saved (TimerModel.Intent, the desk's sheetIntent). */
struct EntryEditor: View {
  @Environment(TimerModel.self) private var timer
  @Environment(\.dismiss) private var dismiss
  @State private var draft: TimerModel.Draft
  @State private var duration = ""

  init(draft: TimerModel.Draft) { _draft = State(initialValue: draft) }
  @State private var confirmDelete = false
  @FocusState private var focus: Bool

  private var intent: TimerModel.Intent {
    .of(entryID: draft.entryID, typedMinutes: parseMinutes(duration), day: draft.day, today: timer.today)
  }

  var body: some View {
    NavigationStack {
      Form {
        Section {
          Picker("Project", selection: $draft.project) {
            if draft.project == nil { Text("Choose a project").tag(String?.none) }
            ForEach(groupedProjects, id: \.client) { group in
              Section(group.client.isEmpty ? "No client" : group.client) {
                ForEach(group.projects) { p in
                  Label { Text(p.name) } icon: { ProjectMark(tint: p.tint ?? "sky", size: 18) }
                    .tag(Optional(p.id))
                }
              }
            }
          }
          .pickerStyle(.navigationLink)
          TextField("What are you working on?", text: $draft.description, axis: .vertical)
            .lineLimit(1...4)
        }
        Section {
          LabeledContent("Duration") {
            TextField(draft.entryID == nil ? "Leave empty to start" : "1:30", text: $duration)
              .multilineTextAlignment(.trailing)
              .keyboardType(.numbersAndPunctuation)
              .focused($focus)
          }
          DatePicker("Date", selection: dayBinding, in: ...Date(), displayedComponents: .date)
          Toggle("Billable", isOn: $draft.billable)
        } footer: {
          Text("Type 1:30, 1.5 or 90m.")
        }
        if draft.entryID != nil {
          Section {
            Button("Delete entry", role: .destructive) { confirmDelete = true }
          }
        }
      }
      .navigationTitle(intent.sheetTitle)
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .cancellationAction) {
          Button("Cancel", systemImage: "xmark", role: .cancel) { dismiss() }
        }
        ToolbarItem(placement: .confirmationAction) {
          Button(intent.primaryTitle, systemImage: intent == .start ? "play.fill" : "checkmark") {
            timer.save(draft, minutes: parseMinutes(duration))
            dismiss()
          }
          .disabled(draft.project == nil)
        }
      }
      .confirmationDialog("Delete this entry?", isPresented: $confirmDelete, titleVisibility: .visible) {
        Button("Delete entry", role: .destructive) {
          if let id = draft.entryID, let e = timer.shown.entries.first(where: { $0.id == id }) { timer.delete(e) }
          dismiss()
        }
      }
      .onAppear { if draft.minutes > 0 { duration = hhmm(draft.minutes) } }
    }
    .presentationDetents([.medium, .large])
  }

  private var dayBinding: Binding<Date> {
    Binding(get: { Clock.date(draft.day) ?? Date() }, set: { draft.day = Clock.localFormatter.string(from: $0) })
  }

  private var groupedProjects: [(client: String, projects: [Snapshot.Project])] {
    let all = timer.snapshot.trackable
    let keys = all.map(\.client).reduce(into: [String]()) { if !$0.contains($1) { $0.append($1) } }
    return keys.map { k in (k, all.filter { $0.client == k }) }
  }
}
