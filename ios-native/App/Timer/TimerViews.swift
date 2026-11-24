import SwiftUI

/* The timer, wherever it shows: above the tab bar (the bottom accessory),
 * as the card on Today, and the entry form. Everything here goes through
 * TimerModel, which follows background.js through Shared/Client.swift. */

/* The running clock above the tab bar, like Music's mini player: the
   project and the time with Stop, or Start on the latest project. */
struct TimerAccessory: View {
  @Environment(TimerModel.self) private var timer
  @Environment(Navigator.self) private var nav
  @Environment(\.tabViewBottomAccessoryPlacement) private var placement

  var body: some View {
    HStack(spacing: 12) {
      Button { nav.tab = .timesheet } label: {
        HStack(spacing: 10) {
          Image(systemName: timer.isRunning ? "record.circle" : "clock")
            .symbolEffect(.pulse, options: .repeating, isActive: timer.isRunning)
            .foregroundStyle(timer.isRunning ? Brand.red : .secondary)
          if let clock = timer.clock {
            VStack(alignment: .leading, spacing: 0) {
              Text(clock.project).font(.subheadline.weight(.medium)).lineLimit(1)
              if placement != .inline, !clock.client.isEmpty {
                Text(clock.client).font(.caption).foregroundStyle(.secondary).lineLimit(1)
              }
            }
            Spacer(minLength: 4)
            RunningTime(anchor: clock.anchor).font(.subheadline.monospacedDigit().weight(.medium))
          } else {
            TimelineView(.periodic(from: .now, by: 60)) { ctx in
              Text("Today \(hm(timer.todayMinutes(at: ctx.date)))")
                .font(.subheadline).monospacedDigit()
            }
            Spacer(minLength: 4)
          }
        }
        .contentShape(.rect)
      }
      .buttonStyle(.plain)

      if timer.isRunning {
        Button("Stop", systemImage: "stop.fill") { timer.stop() }
          .labelStyle(.iconOnly)
          .accessibilityLabel("Stop the timer")
      } else {
        Button("Start", systemImage: "play.fill") { timer.startLatest() }
          .labelStyle(.iconOnly)
          .disabled(timer.snapshot.trackable.isEmpty)
          .accessibilityLabel("Start the timer")
      }
    }
    .padding(.horizontal, 16)
    .sensoryFeedback(.impact(weight: .light), trigger: timer.isRunning)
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

/* The timer on Today: a frosted glass card over the wallpaper. Its buttons
   are plain filled and tinted ones, not glass: glass inside glass muddies
   both. */
struct TimerCard: View {
  /* stretch to the height it is given (beside the figures on iPad) */
  var fill = false
  @Environment(TimerModel.self) private var timer
  @Environment(DeskStore.self) private var desk

  var body: some View {
    VStack(alignment: .leading, spacing: 14) {
      if let clock = timer.clock {
        HStack(alignment: .firstTextBaseline) {
          Label("Running", systemImage: "record.circle")
            .font(.subheadline.weight(.medium))
            .foregroundStyle(Brand.red)
            .symbolEffect(.pulse, options: .repeating)
          Spacer()
          if !clock.client.isEmpty { Text(clock.client).font(.subheadline).foregroundStyle(.secondary) }
        }
        Text(clock.project).font(.title3.weight(.semibold)).lineLimit(2)
        RunningTime(anchor: clock.anchor)
          .font(.system(size: 44, weight: .semibold, design: .rounded))
        HStack {
          Button { timer.stop() } label: {
            Label("Stop", systemImage: "stop.fill").frame(maxWidth: .infinity)
          }
          .buttonStyle(.borderedProminent)
          .tint(Brand.red)
          Button { timer.sheet = timer.newDraft() } label: {
            Label("Add time", systemImage: "plus").frame(maxWidth: .infinity)
          }
          .buttonStyle(.bordered)
          .tint(.primary)
        }
        .controlSize(.large)
      } else {
        TimelineView(.periodic(from: .now, by: 30)) { ctx in
          HStack(alignment: .firstTextBaseline) {
            VStack(alignment: .leading, spacing: 2) {
              Text("Today").font(.subheadline).foregroundStyle(.secondary)
              Text(hm(timer.todayMinutes(at: ctx.date)))
                .font(.system(size: 44, weight: .semibold, design: .rounded)).monospacedDigit()
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 2) {
              Text("This week").font(.subheadline).foregroundStyle(.secondary)
              Text(hm(timer.weekMinutes(at: ctx.date))).font(.title3.weight(.semibold)).monospacedDigit()
            }
          }
        }
        HStack {
          if let latest = latestProject {
            Button { timer.startLatest() } label: {
              Label("Start \(latest.name)", systemImage: "play.fill")
                .lineLimit(1).frame(maxWidth: .infinity)
                .foregroundStyle(Brand.inkReversed)
            }
            .buttonStyle(.borderedProminent)
            .tint(Brand.inkSolid)
          }
          Button { timer.sheet = timer.newDraft() } label: {
            Label(latestProject == nil ? "Start a timer" : "More", systemImage: latestProject == nil ? "play.fill" : "ellipsis")
              .frame(maxWidth: latestProject == nil ? .infinity : nil)
          }
          .buttonStyle(.bordered)
          .tint(.primary)
          .disabled(timer.snapshot.trackable.isEmpty || desk.readOnly)
        }
        .controlSize(.large)
        .disabled(desk.readOnly)
      }
      if timer.offline {
        Label("Offline. The timer keeps working and catches up when you are back.", systemImage: "icloud.slash")
          .font(.footnote).foregroundStyle(.secondary)
      }
    }
    .frame(maxHeight: fill ? .infinity : nil, alignment: .top)
    .padding(20)
    .paperGlass()
    .animation(.smooth, value: timer.isRunning)
    .sensoryFeedback(.impact(weight: .medium), trigger: timer.isRunning)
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
        Label(title, systemImage: Vault.space.isEmpty ? "person.crop.circle" : "building.2")
          .labelStyle(.titleAndIcon)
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
    .disabled(timer.snapshot.teams.isEmpty)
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
