import SwiftUI

/* The timer, on a phone: the extension's popup and the Mac panel, laid out
 * for a hand. The head (wordmark and whose desk this is), the day and its
 * week, the day's entries with Start and Stop on each, and Add time and Open
 * Timesheet at the foot. Nothing the extension does not do. */
struct PanelScreen: View {
  @EnvironmentObject var model: AppModel
  @Environment(\.openURL) private var openURL

  var body: some View {
    VStack(spacing: 0) {
      Head()
      if model.snapshot.offline {
        Strip(icon: "cloud-off", text: model.isRunning
              ? "The clock keeps running. It syncs when you are back."
              : ((model.snapshot.pending ?? 0) > 0
                 ? "\(model.snapshot.pending ?? 0) waiting, and sent the moment you are back."
                 : "Start and stop are kept here and sent when you are back."))
      }
      if let trouble = model.trouble {
        Strip(icon: "circle-alert", text: trouble) { model.trouble = nil }
      }
      if let elsewhere = model.snapshot.elsewhere {
        Strip(icon: "timer", text: "A timer is running in \(elsewhere.name). Stop it from there or here.")
      }
      ScrollView {
        TimelineView(.periodic(from: .now, by: 20)) { context in
          VStack(spacing: 0) {
            DayRow()
            WeekStrip(now: context.date)
            Rows(now: context.date)
          }
          .padding(.horizontal, 16)
          .padding(.top, 8)
          .frame(maxWidth: 640)
          .frame(maxWidth: .infinity)
        }
      }
      .refreshable { await model.refresh() }
      Footer()
    }
    .background(Paper.raised)
    .sheet(item: $model.sheet) { draft in
      AddTimeSheet(draft: draft).environmentObject(model)
    }
  }
}

/* The wordmark, and whose desk this is. Behind the account: the spaces there
   are, Open Involets, and Sign out. */
private struct Head: View {
  @EnvironmentObject var model: AppModel
  @Environment(\.openURL) private var openURL
  @State private var confirmDelete = false

  var body: some View {
    HStack(spacing: 10) {
      Wordmark(height: 20)
      Spacer(minLength: 0)
      if model.snapshot.offline {
        HStack(spacing: 4) {
          Glyph(name: "cloud-off", size: 12)
          Text("Offline").font(Face.sans(12, .medium))
        }
        .padding(.horizontal, 9).frame(height: 24)
        .background(Capsule().fill(Paper.butter))
        .overlay(Capsule().strokeBorder(Paper.butterEdge))
      }
      Menu {
        if !model.snapshot.teams.isEmpty {
          Section("Space") {
            Button { model.setSpace("") } label: { SpaceLabel(name: "Personal", on: model.snapshot.space.isEmpty) }
            ForEach(model.snapshot.teams) { team in
              Button { model.setSpace(team.id) } label: { SpaceLabel(name: team.name, on: model.snapshot.space == team.id) }
            }
          }
        }
        Button { openURL(model.siteURL) } label: { Label("Open Involets", systemImage: "safari") }
        Button(role: .destructive) { Task { await model.signOut() } } label: { Label("Sign out", systemImage: "rectangle.portrait.and.arrow.right") }
        Section {
          Button(role: .destructive) { confirmDelete = true } label: { Label("Delete account…", systemImage: "trash") }
          /* the one version every platform shares (version.json); a Text in
             a menu is a row nobody can press */
          Text("Version " + (Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""))
        }
      } label: {
        HStack(spacing: 9) {
          VStack(alignment: .trailing, spacing: 1) {
            Text(first).font(Face.sans(14, .medium)).foregroundStyle(Paper.title).lineLimit(1)
            Text(spaceName).font(Face.sans(12)).foregroundStyle(Paper.muted).lineLimit(1)
          }
          AvatarView(who: model.snapshot.who, size: 32)
        }
        .contentShape(Rectangle())
      }
      .accessibilityLabel("Account and spaces")
    }
    .padding(.horizontal, 16)
    .frame(minHeight: 56)
    .frame(maxWidth: 640)
    .frame(maxWidth: .infinity)
    .overlay(alignment: .bottom) { Paper.hairline.frame(height: 1) }
    .alert("Delete your account?", isPresented: $confirmDelete) {
      Button("Continue on the site") { openURL(model.deleteAccountURL) }
      Button("Cancel", role: .cancel) {}
    } message: {
      Text("Your account is deleted in Settings → Account on your desk, which opens next. It removes everything in it: projects, clients, time, invoices and settings.")
    }
  }

  private var first: String {
    let name = (model.snapshot.who?.name ?? "").trimmingCharacters(in: .whitespaces)
    if let word = name.split(separator: " ").first { return String(word) }
    if let email = model.snapshot.who?.email ?? model.snapshot.email, let user = email.split(separator: "@").first { return String(user) }
    return "Account"
  }

  private var spaceName: String {
    if model.snapshot.space.isEmpty { return "Personal" }
    return model.snapshot.teams.first { $0.id == model.snapshot.space }?.name ?? "Company"
  }
}

private struct SpaceLabel: View {
  var name: String
  var on: Bool
  var body: some View {
    if on { Label(name, systemImage: "checkmark") } else { Text(name) }
  }
}

/* "Today • 21 Sep", with the arrows either side. */
private struct DayRow: View {
  @EnvironmentObject var model: AppModel

  var body: some View {
    HStack(spacing: 4) {
      IconButton(icon: "chevron-left", label: "Previous day") { model.stepDay(-1) }
      Text(title.uppercased())
        .font(Face.sans(12, .medium)).tracking(0.7)
        .foregroundStyle(Paper.muted)
        .frame(maxWidth: .infinity)
      IconButton(icon: "chevron-right", label: "Next day", enabled: model.canStepForward) { model.stepDay(1) }
      if !model.isOnToday {
        PillButton(title: "Today", style: .ghost) { model.goToday() }
      }
    }
  }

  private var title: String {
    let date = Clock.text(model.day, "d MMM")
    if date.isEmpty { return "Today" }
    return model.isOnToday ? "Today \u{2022} " + date : Clock.text(model.day, "EEE") + " \u{2022} " + date
  }
}

/* The seven days and their totals. The chosen day is the one blue; today,
   when it is not chosen, is ringed in it. */
private struct WeekStrip: View {
  @EnvironmentObject var model: AppModel
  var now: Date

  var body: some View {
    HStack(spacing: 2) {
      ForEach(model.shown.week) { d in
        let on = d.day == model.day
        let isToday = d.day == model.today
        Button { model.select(d.day) } label: {
          VStack(spacing: 4) {
            Text(String(Clock.text(d.day, "EEEEE")))
              .font(Face.sans(13, .medium))
              .foregroundStyle(on || isToday ? Paper.title : Paper.muted)
              .frame(width: 30, height: 30)
              .background(Circle().fill(on ? Paper.accent : .clear))
              .overlay(Circle().strokeBorder(!on && isToday ? Paper.accent : .clear, lineWidth: 1.5))
            Text(hhmm(model.total(d, at: now)))
              .font(Face.sans(12)).monospacedDigit()
              .foregroundStyle(on ? Paper.title : (d.minutes > 0 ? Paper.secondary : Paper.muted))
          }
          .padding(.vertical, 6)
          .frame(maxWidth: .infinity)
          .contentShape(Rectangle())
        }
        .buttonStyle(Press())
        .disabled(d.day > model.today)
        .accessibilityLabel("\(Clock.text(d.day, "EEEE d MMMM")), \(hhmm(d.minutes))")
      }
    }
    .padding(.bottom, 12)
    .overlay(alignment: .bottom) { Paper.hairline.frame(height: 1) }
  }
}

private struct Rows: View {
  @EnvironmentObject var model: AppModel
  var now: Date

  var body: some View {
    let rows = model.rows
    if rows.isEmpty {
      Empty()
    } else {
      VStack(spacing: 4) {
        ForEach(rows) { entry in Row(entry: entry, now: now) }
      }
      .padding(.top, 10)
      .padding(.bottom, 16)
    }
  }
}

private struct Row: View {
  @EnvironmentObject var model: AppModel
  var entry: Snapshot.Entry
  var now: Date

  var body: some View {
    let project = model.shown.project(entry.project)
    let live = entry.running
    HStack(alignment: .top, spacing: 12) {
      VStack(alignment: .leading, spacing: 2) {
        if let client = project?.client, !client.isEmpty {
          Text(client.uppercased()).font(Face.sans(11, .medium)).tracking(0.66).foregroundStyle(Paper.muted).lineLimit(1)
        }
        Text(project?.name ?? "Untitled project").font(Face.sans(16, .medium)).foregroundStyle(Paper.title).lineLimit(2)
        Text(hhmm(model.minutes(of: entry, at: now))).font(Face.figure(18)).monospacedDigit().foregroundStyle(Paper.title)
        if !entry.description.isEmpty {
          Text(entry.description).font(Face.sans(14)).foregroundStyle(Paper.secondary).lineLimit(2)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)

      Button {
        if live { model.stop() } else { model.start(entry.project, description: entry.description, entry: entry.day == model.today ? entry.id : nil) }
      } label: {
        Glyph(name: live ? "square" : "play", size: 15, color: live ? Paper.title : Paper.secondary)
          .frame(width: 44, height: 44)
          .background(Circle().fill(Paper.raised))
          .overlay(Circle().strokeBorder(live ? Paper.accent : Paper.border, lineWidth: live ? 2 : 1))
          .contentShape(Circle())
      }
      .buttonStyle(Press())
      .disabled(project?.tracksTime == false)
      .accessibilityLabel(live ? "Stop the timer" : "Start " + (project?.name ?? "this entry") + " again")

      Menu {
        Button { edit() } label: { Label("Edit entry", systemImage: "pencil") }
        Button(role: .destructive) { model.delete(entry) } label: { Label("Delete entry", systemImage: "trash") }
      } label: {
        Glyph(name: "ellipsis", size: 18, color: Paper.secondary).frame(width: 36, height: 44).contentShape(Rectangle())
      }
      .accessibilityLabel("Actions for " + (project?.name ?? "this entry"))
    }
    .padding(.horizontal, 12).padding(.vertical, 10)
    .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(live ? Paper.accentSurface : Paper.raised))
    .contentShape(Rectangle())
    .onTapGesture { edit() }
  }

  private func edit() {
    model.sheet = AppModel.Draft(entryID: entry.id, project: entry.project, description: entry.description,
                                 minutes: entry.minutes, billable: entry.billable, day: entry.day)
  }
}

/* Nothing on the day: a small tilted tile, a line, and the next act. */
private struct Empty: View {
  @EnvironmentObject var model: AppModel
  @Environment(\.openURL) private var openURL

  var body: some View {
    let none = model.snapshot.trackable.isEmpty
    VStack(spacing: 10) {
      Glyph(name: none ? "folder-plus" : (model.isOnToday ? "timer" : "calendar"), size: 20)
        .frame(width: 44, height: 44)
        .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(none ? Paper.lavender : Paper.cream))
        .rotationEffect(.degrees(-4))
      Text(none ? "No projects yet" : (model.isOnToday ? "Nothing tracked today" : "Nothing tracked on " + Clock.text(model.day, "d MMM")))
        .font(Face.sans(16, .medium)).foregroundStyle(Paper.title)
      Text(none ? "Time is tracked against a project. Make one on your desk." : (model.isOnToday ? "Start a timer, or add the time you already worked." : "A quiet day. You can still add the time you worked."))
        .font(Face.sans(14)).foregroundStyle(Paper.muted).multilineTextAlignment(.center).frame(maxWidth: 280)
      if none {
        PillButton(title: "New project", icon: "plus", style: .secondary) { openURL(model.appURL("projects")) }
      } else if model.isOnToday {
        PillButton(title: "Start a timer", icon: "play", style: .secondary) { model.sheet = model.newDraft() }
      }
    }
    .frame(maxWidth: .infinity)
    .padding(.vertical, 36)
  }
}

private struct Footer: View {
  @EnvironmentObject var model: AppModel
  @Environment(\.openURL) private var openURL

  var body: some View {
    HStack(spacing: 8) {
      if !model.snapshot.trackable.isEmpty {
        PillButton(title: "Add time", icon: "plus", style: .ghost) { model.sheet = model.newDraft() }
      }
      Spacer(minLength: 0)
      PillButton(title: "Open Timesheet", icon: "clock", style: .ghost) { openURL(model.appURL("time")) }
    }
    .padding(.horizontal, 10)
    .padding(.vertical, 6)
    .frame(maxWidth: 640)
    .frame(maxWidth: .infinity)
    .background(Paper.raised)
    .overlay(alignment: .top) { Paper.hairline.frame(height: 1) }
  }
}
