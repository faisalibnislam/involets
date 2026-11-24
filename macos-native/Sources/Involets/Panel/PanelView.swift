import SwiftUI
import AuthenticationServices

/* The menu bar panel: what you open a menu bar timer to find out — is it
 * running, on what, and for how long — in the largest type on the panel,
 * with the control that stops it. Idle, the same place says what today
 * comes to and offers the last thing you were on. Under it the week, the
 * day's rows (six, then the timesheet), and the two things you do from a
 * menu bar: add time, and open the window.
 *
 * The behaviours are the old panel's (macos/README.md, "What the panel is
 * for"): it paints from the last answer before the network is asked; every
 * press shows at once and is sent behind it; the week arrows move at once
 * and ask the account behind; Today is one press away; the away question
 * is a strip, never a notification. What changed is the look: the system's
 * own popover, controls and type, light and dark as the system is. */
struct PanelRoot: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    Group {
      switch model.phase {
      case .loading:
        VStack(spacing: 10) {
          ProgressView().controlSize(.small)
          Text("One moment…").foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, minHeight: 160)
      case .signedOut:
        PanelSignIn()
      case .needsCode:
        PanelCode()
      case .ready:
        if let draft = model.panelSheet {
          EntryForm(draft: draft, compact: true) { model.panelSheet = nil }
            .padding(16)
        } else {
          PanelReady()
        }
      }
    }
    .frame(width: 340)
  }
}

/* Signed out: Connect this Mac (the desk's connect page, where you are
   signed in already, hands this Mac a code of its own: nothing to type), or
   email and password here, Sign in with Apple (a build with its profile
   only), or Continue with Google. Creating an account and
   resetting a password stay on the site, where the confirmation email is. */
struct PanelSignIn: View {
  @Environment(AppModel.self) private var model
  @Environment(\.colorScheme) private var scheme
  @State private var appleNonce = ""
  @State private var withEmail = false
  @State private var email = ""
  @State private var password = ""
  @State private var error: String?
  @FocusState private var focus: Field?
  private enum Field { case email, password }

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      Image(nsImage: AppDelegate.mark ?? NSImage()).resizable().aspectRatio(contentMode: .fit).frame(height: 20)
      Text("Track time from the menu bar").font(Face.figure(20, .medium))
      Text("Against the projects on your desk. Connect this Mac from the desk, where you are already signed in, or sign in here.")
        .foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
      if withEmail {
        TextField("Email", text: $email).textContentType(.username).focused($focus, equals: .email)
          .onSubmit { focus = .password }
        SecureField("Password", text: $password).textContentType(.password).focused($focus, equals: .password)
          .onSubmit(signIn)
        HStack {
          Button("Forgot password?") { NSWorkspace.shared.open(Client.siteURL("/app#reset")) }.buttonStyle(.link)
          Spacer()
          Button(action: signIn) {
            if model.busy { ProgressView().controlSize(.small) } else { Text("Sign In") }
          }
          .buttonStyle(.pill).keyboardShortcut(.defaultAction)
          .disabled(model.busy || email.isEmpty || password.isEmpty)
        }
      } else {
        Button { model.connectFromDesk() } label: {
          Label("Connect This Mac", systemImage: "link").frame(maxWidth: .infinity)
        }
        .buttonStyle(.pill).controlSize(.large).keyboardShortcut(.defaultAction)
        .help("Opens your desk in the browser, which hands this Mac a sign-in of its own")
        Button { withEmail = true; focus = .email } label: {
          Label("Sign In with Email", systemImage: "envelope").frame(maxWidth: .infinity)
        }
        .controlSize(.large)
      }
      if AppModel.canSignInWithApple {
        SignInWithAppleButton(.continue) { request in
          let n = AppModel.appleNonce()
          appleNonce = n.raw
          request.requestedScopes = [.fullName, .email]
          request.nonce = n.hashed
        } onCompletion: { result in
          error = nil
          Task { error = await model.apple(result, nonce: appleNonce) }
        }
        .signInWithAppleButtonStyle(scheme == .dark ? .white : .black)
        .frame(height: 32)
        .clipShape(.capsule)
        .disabled(model.busy)
      }
      Button { Task { error = await model.google() } } label: {
        Label("Continue with Google", systemImage: "globe").frame(maxWidth: .infinity)
      }
      .controlSize(.large).disabled(model.busy)
      if let error = error ?? model.trouble {
        Label(error, systemImage: "exclamationmark.circle").font(.callout).foregroundStyle(Ink.red)
          .fixedSize(horizontal: false, vertical: true)
      }
      Divider()
      HStack {
        Button("Create an account") { NSWorkspace.shared.open(Client.siteURL("/app?signup")) }.buttonStyle(.link)
        Spacer()
        PanelMenu()
      }
      .font(.callout)
    }
    .textFieldStyle(.roundedBorder)
    .padding(18)
    .onAppear { email = Vault.session()?.email ?? "" }
  }

  private func signIn() {
    guard !email.isEmpty, !password.isEmpty else { return }
    error = nil
    Task {
      error = await model.signIn(email: email, password: password)
      password = ""
    }
  }
}

/* The six-digit code, when the account asks for one for this Mac. */
struct PanelCode: View {
  @Environment(AppModel.self) private var model
  @State private var code = ""
  @State private var error: String?
  @FocusState private var focused: Bool

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      Text("Enter your code").font(Face.figure(20, .medium))
      Text(model.codeReason ?? "Your account asks for a code from your authenticator app to sign in on this Mac.")
        .foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
      TextField("Six-digit code", text: $code)
        .textContentType(.oneTimeCode).textFieldStyle(.roundedBorder)
        .font(Face.figure(20, .medium)).monospacedDigit()
        .focused($focused).onSubmit(verify)
      if let error { Text(error).font(.callout).foregroundStyle(Ink.red) }
      HStack {
        Button("Sign Out") { Task { await model.signOut() } }.buttonStyle(.link)
        Spacer()
        Button("Continue", action: verify).buttonStyle(.pill).keyboardShortcut(.defaultAction)
          .disabled(model.busy || code.filter(\.isNumber).count < 6)
      }
    }
    .padding(18)
    .onAppear { focused = true }
  }

  private func verify() {
    error = nil
    Task { error = await model.verify(code) }
  }
}

struct PanelReady: View {
  @Environment(AppModel.self) private var model
  private var timer: TimerModel { model.timer }

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      PanelHead()
        .padding(.horizontal, 16).padding(.top, 14).padding(.bottom, 12)
      VStack(spacing: 8) {
        UpdateStrip()
        if let a = model.away.question { AwayStrip(absence: a) }
        if timer.offline { OfflineStrip() }
        if let t = timer.trouble ?? model.trouble { TroubleStrip(text: t) }
      }
      .padding(.horizontal, 12)
      SpaceRow().padding(.horizontal, 16).padding(.bottom, 6)
      Divider()
      DayRow().padding(.horizontal, 12).padding(.top, 8)
      WeekStrip().padding(.horizontal, 12).padding(.vertical, 6)
      Divider()
      DayList(limit: 6).padding(.vertical, 4)
      Divider()
      PanelFooter().padding(.horizontal, 12).padding(.vertical, 10)
    }
  }
}

/* The head: running, the project and the clock, and Stop; idle, today's
   total and Start on the last thing. */
struct PanelHead: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    let timer = model.timer
    TimelineView(.periodic(from: .now, by: 1)) { ctx in
      HStack(alignment: .center, spacing: 12) {
        VStack(alignment: .leading, spacing: 2) {
          if let clock = timer.clock {
            Text(clock.project).font(.headline).lineLimit(1)
            Text(clock.client.isEmpty ? "Tracking" : clock.client).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
            Text(elapsed(clock, ctx.date)).font(Face.figure(34, .medium, relativeTo: .largeTitle)).monospacedDigit()
              .contentTransition(.numericText())
              .accessibilityLabel("Elapsed, " + hm(clock.minutes(at: ctx.date)))
          } else {
            Text("Today").font(.headline)
            Text(hhmm(timer.todayMinutes(at: ctx.date))).font(Face.figure(34, .medium, relativeTo: .largeTitle)).monospacedDigit()
            if let p = timer.snapshot.project(timer.snapshot.latest?.project), p.tracksTime {
              Text("Last on " + p.name).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
            }
          }
        }
        Spacer(minLength: 8)
        if timer.isRunning {
          Button { model.stop() } label: {
            Label("Stop", systemImage: "stop.fill").labelStyle(.iconOnly).font(.system(size: 16, weight: .semibold))
              .frame(width: 44, height: 44)
          }
          .buttonStyle(RoundFill(fill: Ink.blue))
          .help("Stop the timer (⌘↩)")
          .accessibilityLabel("Stop the timer")
        } else {
          Button { model.toggle() } label: {
            Label("Start", systemImage: "play.fill").labelStyle(.iconOnly).font(.system(size: 16, weight: .semibold))
              .frame(width: 44, height: 44)
          }
          .buttonStyle(RoundFill(fill: Ink.blue))
          .help("Start the last thing you were on (⌘↩)")
          .accessibilityLabel("Start a timer")
          .disabled(timer.snapshot.trackable.isEmpty)
        }
      }
    }
  }

  /* "1:07:42": the head is the one place a running clock shows seconds */
  private func elapsed(_ clock: RunningClock, _ now: Date) -> String {
    let s = max(0, Int(now.timeIntervalSince(clock.anchor)))
    return String(format: "%d:%02d:%02d", s / 3600, (s / 60) % 60, s % 60)
  }
}

/* A round button filled with the one blue, black glyph on it in either
   appearance (the blue is too pale for a white one). */
struct RoundFill: ButtonStyle {
  var fill: Color
  @Environment(\.isEnabled) private var enabled
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .foregroundStyle(.black)
      .background(Circle().fill(fill))
      .overlay(Circle().strokeBorder(.black.opacity(0.08)))
      .scaleEffect(configuration.isPressed ? 0.94 : 1)
      .opacity(enabled ? 1 : 0.4)
      .contentShape(Circle())
  }
}

/* A strip at the top: a tint, a line, and what you can do about it. */
struct Strip<Actions: View>: View {
  var icon: String
  var text: String
  var fill: Color
  @ViewBuilder var actions: () -> Actions

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      HStack(alignment: .firstTextBaseline, spacing: 8) {
        Image(systemName: icon).foregroundStyle(.primary)
        Text(text).fixedSize(horizontal: false, vertical: true)
        Spacer(minLength: 0)
      }
      HStack(spacing: 8) { actions() }
    }
    .font(.callout)
    .padding(10)
    .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(fill))
  }
}

struct AwayStrip: View {
  @Environment(AppModel.self) private var model
  var absence: Absence

  var body: some View {
    let while_ = absence.kind == .locked ? "your Mac was locked" : "you were away"
    Strip(icon: "moon.zzz", text: "The clock kept going while \(while_) for about \(Self.long(absence.minutes())).", fill: Ink.butterFill) {
      Button("Keep it") { model.keepAway() }.controlSize(.small)
      Button("Stop it at " + absence.since.formatted(date: .omitted, time: .shortened)) { model.trimAway() }
        .controlSize(.small).buttonStyle(.pill)
    }
  }

  static func long(_ m: Int) -> String {
    if m < 60 { return m == 1 ? "a minute" : "\(m) minutes" }
    let h = m / 60, r = m % 60
    let hours = h == 1 ? "an hour" : "\(h) hours"
    return r == 0 ? hours : hours + " and " + (r == 1 ? "a minute" : "\(r) minutes")
  }
}

struct UpdateStrip: View {
  private var up = Updater.shared
  var body: some View {
    if up.required {
      Strip(icon: "exclamationmark.arrow.circlepath", text: "Update Involets to keep tracking.", fill: Ink.overdueFill) {
        Button("Update now") { up.install() }.buttonStyle(.pill).controlSize(.small)
      }
    } else if up.showsStrip, let v = up.latest {
      Strip(icon: "arrow.down.circle", text: "Involets \(v) is available.", fill: Ink.sentFill) {
        Button("Update") { up.install() }.buttonStyle(.pill).controlSize(.small)
        Button("Later") { up.snooze() }.controlSize(.small)
      }
    }
  }
}

struct OfflineStrip: View {
  @Environment(AppModel.self) private var model
  var body: some View {
    let timer = model.timer
    let waiting = Vault.pending.count
    let text = timer.isRunning ? "Offline. The clock keeps running, and it syncs when you are back."
      : (waiting > 0 ? "Offline. \(waiting) waiting, sent the moment you are back." : "Offline. Start and stop are kept here and sent when you are back.")
    Strip(icon: "icloud.slash", text: text, fill: Ink.draftFill) { EmptyView() }
  }
}

struct TroubleStrip: View {
  @Environment(AppModel.self) private var model
  var text: String
  var body: some View {
    Strip(icon: "exclamationmark.circle", text: text, fill: Ink.butterFill) {
      Button("OK") { model.timer.trouble = nil; model.trouble = nil }.controlSize(.small)
    }
  }
}

/* The spaces: your own and each company you are in, when there is more
   than one. A timer running in another space is named, since one person
   has one timer across them all. */
struct SpaceRow: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    let snap = model.timer.snapshot
    if !snap.teams.isEmpty {
      HStack(spacing: 8) {
        SpacePicker()
        Spacer(minLength: 0)
        if let e = snap.elsewhere, !e.name.isEmpty {
          Text("Timer running in " + e.name).font(.caption).foregroundStyle(.secondary).lineLimit(1)
        }
      }
    }
  }
}

struct SpacePicker: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    let snap = model.timer.snapshot
    Picker(selection: Binding(get: { Vault.space }, set: { model.setSpace($0) })) {
      Text("Personal").tag("")
      ForEach(snap.teams) { t in
        Text(t.active ? t.name : t.name + " (plan ended)").tag(t.id)
      }
    } label: {
      Label("Space", systemImage: "building.2")
    }
    .pickerStyle(.menu)
    .fixedSize()
    .help("Your own space, or a company's")
  }
}

/* The day being looked at, the arrows either side, and the way back. */
struct DayRow: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    let timer = model.timer
    HStack(spacing: 6) {
      Button { timer.stepDay(-1) } label: { Image(systemName: "chevron.left") }
        .buttonStyle(.borderless).help("The day before").accessibilityLabel("The day before")
      Text(label(timer)).font(.subheadline.weight(.medium)).textCase(nil)
      Button { timer.stepDay(1) } label: { Image(systemName: "chevron.right") }
        .buttonStyle(.borderless).disabled(!timer.canStepForward).help("The day after").accessibilityLabel("The day after")
      Spacer()
      if !timer.isOnToday {
        Button("Today") { timer.goToday() }.controlSize(.small)
      }
      Text(hhmm(timer.weekMinutes(at: Date())) + " this week").font(.caption).foregroundStyle(.secondary).monospacedDigit()
    }
  }

  private func label(_ t: TimerModel) -> String {
    let d = Clock.text(t.day, "EEEE d MMM")
    return t.isOnToday ? "Today, " + Clock.text(t.day, "d MMM") : d
  }
}

/* The week: a letter in a circle and the day's total under it. The one
   being looked at is filled with the one blue; today is ringed. */
struct WeekStrip: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    let timer = model.timer
    HStack(spacing: 0) {
      ForEach(timer.shown.week) { d in
        let on = d.day == timer.day, today = d.day == timer.today, future = d.day > timer.today
        Button { if !future { timer.select(d.day) } } label: {
          VStack(spacing: 3) {
            Text(Clock.text(d.day, "EEEEE"))
              .font(.system(size: 12, weight: .medium))
              .frame(width: 26, height: 26)
              .background(Circle().fill(on ? Ink.blue : Color.clear))
              .overlay(Circle().strokeBorder(today && !on ? Color.primary.opacity(0.6) : .clear, lineWidth: 1.2))
              .foregroundStyle(on ? Color.black : (future ? Color.secondary : Color.primary))
            Text(timer.total(d, at: Date()) > 0 ? hhmm(timer.total(d, at: Date())) : "·")
              .font(.system(size: 10)).monospacedDigit().foregroundStyle(.secondary)
          }
          .frame(maxWidth: .infinity)
          .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(future)
        .accessibilityLabel(Clock.text(d.day, "EEEE d MMMM") + ", " + hm(timer.total(d, at: Date())))
        .accessibilityAddTraits(on ? .isSelected : [])
      }
    }
  }
}

/* The day's rows: client, project, description, time, and Start or Stop;
   right-click or ⋯ to edit or delete. */
struct DayList: View {
  @Environment(AppModel.self) private var model
  var limit: Int

  var body: some View {
    let timer = model.timer
    let rows = timer.rows
    VStack(spacing: 0) {
      if timer.snapshot.trackable.isEmpty && rows.isEmpty {
        empty("No projects to track yet", "Make an hourly project on your desk, and it is here.", button: "Open Projects") {
          NSWorkspace.shared.open(Client.siteURL("/app?app=projects"))
        }
      } else if rows.isEmpty {
        if timer.isOnToday {
          empty("Nothing tracked today", "Start a timer, or add time you have already spent.", button: "Add Time") {
            model.panelSheet = timer.newDraft()
          }
        } else {
          Text("Nothing tracked on " + Clock.text(timer.day, "d MMM") + ".").foregroundStyle(.secondary)
            .frame(maxWidth: .infinity).padding(.vertical, 18)
        }
      } else {
        ForEach(rows.prefix(limit)) { e in
          EntryRowView(entry: e, compact: true)
            .padding(.horizontal, 12).padding(.vertical, 6)
        }
        if rows.count > limit {
          Button("\(rows.count - limit) more in the timesheet") { NSWorkspace.shared.open(Client.siteURL("/app?app=time")) }
            .buttonStyle(.link).font(.callout).padding(.vertical, 6)
        }
      }
    }
  }

  private func empty(_ title: String, _ text: String, button: String, action: @escaping () -> Void) -> some View {
    VStack(spacing: 6) {
      Text(title).font(.headline)
      Text(text).font(.callout).foregroundStyle(.secondary).multilineTextAlignment(.center)
      Button(button, action: action).controlSize(.small).padding(.top, 2)
    }
    .frame(maxWidth: .infinity).padding(.vertical, 16).padding(.horizontal, 20)
  }
}

/* One entry, as the panel and the window's Timesheet draw it. */
struct EntryRowView: View {
  @Environment(AppModel.self) private var model
  var entry: Snapshot.Entry
  var compact = false
  @State private var confirmDelete = false

  var body: some View {
    let timer = model.timer
    let p = timer.shown.project(entry.project)
    TimelineView(.periodic(from: .now, by: 30)) { ctx in
      HStack(spacing: 10) {
        TintDot(tint: p?.tint, size: 9)
        VStack(alignment: .leading, spacing: 1) {
          if let client = p?.client, !client.isEmpty {
            Text(client).font(.caption).foregroundStyle(.secondary).lineLimit(1)
          }
          Text(p?.name ?? "No project").font(.body.weight(.medium)).lineLimit(1)
          if !entry.description.isEmpty {
            Text(entry.description).font(.callout).foregroundStyle(.secondary).lineLimit(compact ? 1 : 2)
          }
        }
        Spacer(minLength: 6)
        Text(hhmm(timer.minutes(of: entry, at: ctx.date))).font(Face.figure(15, .medium)).monospacedDigit()
          .foregroundStyle(entry.running ? Color.primary : Color.secondary)
        if entry.running {
          Button { model.stop() } label: { Image(systemName: "stop.fill") }
            .buttonStyle(.borderless).help("Stop").accessibilityLabel("Stop " + (p?.name ?? "the timer"))
        } else if p?.tracksTime ?? false {
          Button {
            model.start(entry.project, description: entry.description, entry: entry.day == timer.today ? entry.id : nil)
          } label: { Image(systemName: "play.fill") }
            .buttonStyle(.borderless).help("Start again").accessibilityLabel("Start " + (p?.name ?? "this again"))
        }
        Menu {
          menuItems
        } label: { Image(systemName: "ellipsis") }
          .menuStyle(.borderlessButton).menuIndicator(.hidden).fixedSize()
          .accessibilityLabel("More for this entry")
      }
      .contentShape(Rectangle())
      .contextMenu { menuItems }
    }
    .confirmationDialog("Delete this entry?", isPresented: $confirmDelete) {
      Button("Delete", role: .destructive) { timer.delete(entry) }
    } message: {
      Text("Its time comes off the day. This cannot be undone here.")
    }
  }

  @ViewBuilder private var menuItems: some View {
    Button("Edit Entry…") {
      let d = model.timer.draft(for: entry)
      model.panelSheet = d
    }
    Button("Delete Entry…", role: .destructive) { confirmDelete = true }
      .disabled(entry.running)
  }
}

struct PanelFooter: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    let timer = model.timer
    HStack(spacing: 8) {
      Button { model.panelSheet = timer.newDraft() } label: { Label("Add Time", systemImage: "plus") }
        .disabled(timer.snapshot.trackable.isEmpty)
        .help("Start a timer or add time you have spent (⌘N)")
      Button { NSWorkspace.shared.open(Client.siteURL("/app?app=time")) } label: { Label("Timesheet", systemImage: "arrow.up.forward.app") }
        .help("Opens the timesheet on your desk")
      Spacer()
      PanelMenu()
    }
    .controlSize(.regular)
  }
}

/* The panel's ⋯: the desk, Settings, Quit. */
struct PanelMenu: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    Menu {
      Button("Open Your Desk") { NSWorkspace.shared.open(Client.siteURL("/app")) }
      Divider()
      Button("Settings…") { WindowOpener.openSettings() }
      if model.phase == .ready || model.phase == .needsCode {
        Button("Sign Out of This Mac…") { AppDelegate.shared?.confirmSignOut() }
      }
      Divider()
      Button("Quit Involets") { NSApp.terminate(nil) }
    } label: { Image(systemName: "ellipsis.circle") }
      .menuStyle(.borderlessButton).menuIndicator(.hidden).fixedSize()
      .accessibilityLabel("More")
  }
}
