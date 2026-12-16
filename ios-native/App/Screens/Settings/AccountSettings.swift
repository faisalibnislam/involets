import SwiftUI
import PhotosUI

// MARK: - Profile

/* Settings → Profile: your picture (a photo or one of the sixteen), your
 * name and what you do. Only you see this; invoices carry the business. */
struct ProfileSection: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @Environment(Overlay.self) private var overlay
  @State private var photo: PhotosPickerItem?

  private var avatar: String? { desk.me?.avatar ?? session.who?.avatar }
  private var picture: String? { desk.me?.avatarPhoto ?? session.who?.photo }

  var body: some View {
    SettingsCard(title: "Profile", text: "Only you see this. Invoices carry your business details instead.", gap: 0) {
      HStack(alignment: .center, spacing: 16) {
        AvatarView(who: settingsWho(name: desk.me?.name ?? session.who?.name, email: nil, avatar: avatar, photo: picture), size: 64)
        VStack(alignment: .leading, spacing: 6) {
          HStack(spacing: 8) {
            PhotosPicker(selection: $photo, matching: .images) {
              Label { Text(picture == nil ? "Upload a photo" : "Choose another") } icon: { Icon("upload", size: 15) }
            }
            .buttonStyle(.paper(.secondary, .sm))
            if picture != nil {
              PaperButton("Remove", kind: .ghost, size: .sm) { update(["avatarPhoto": NSNull()]) }
            }
          }
          Text("Square JPG or PNG, at least 240px").font(Typo.supporting).foregroundStyle(P.muted)
        }
      }
      .padding(.bottom, 18)
      Rule()
      HStack(alignment: .firstTextBaseline, spacing: 9) {
        Text("Or choose one").eyebrow()
        Text("Sixteen to pick from").font(Typo.supporting).foregroundStyle(P.muted)
      }
      .padding(.top, 18).padding(.bottom, 10)
      LazyVGrid(columns: [GridItem(.adaptive(minimum: 70), spacing: 11)], spacing: 11) {
        ForEach(1...16, id: \.self) { n in
          let id = String(format: "av-%02d", n)
          let on = picture == nil && id == (avatar ?? "av-01")
          Button { update(["avatar": id, "avatarPhoto": NSNull()]) } label: {
            AvatarView(who: settingsWho(name: nil, email: nil, avatar: id, photo: nil), size: 52)
              .padding(4)
              .frame(maxWidth: .infinity)
              .background(on ? P.sunken : .clear, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
              .overlay(RoundedRectangle(cornerRadius: Radius.md, style: .continuous).strokeBorder(on ? Color.black : .clear, lineWidth: 2))
          }
          .buttonStyle(PressScale())
          .accessibilityLabel("Use picture \(n)")
          .accessibilityAddTraits(on ? .isSelected : [])
        }
      }
      .padding(.bottom, 20)
      Rule().padding(.bottom, 20)
      FieldPair {
        HintField(label: "Your name", text: desk.biz(\.ownerName), hint: "Shown in the menu bar and the greeting", content: .name)
      } b: {
        HintField(label: "What you do", text: desk.biz(\.occupation), hint: "Shown on the dashboard greeting", content: .jobTitle)
      }
    }
    .onChange(of: photo) { _, item in
      Task {
        guard let data = try? await item?.loadTransferable(type: Data.self), let url = Pictures.square(data, side: 256) else { return }
        update(["avatarPhoto": url])
      }
    }
  }

  private func update(_ args: [String: Any]) {
    Task {
      do {
        _ = try await desk.account("mutation", "users:update", args)
        await desk.loadAccount()
        await session.refresh()
      } catch {
        overlay.say((error as? APIError)?.message ?? "We couldn't save that. Try again.", icon: "circle-x")
      }
    }
  }
}

// MARK: - Account

/* What the Account section reads that the store does not keep: when the
   address was confirmed, two-factor's state, and every sign-in. */
@Observable
final class AccountFacts {
  struct Session: Identifiable {
    var id: String
    var current: Bool
    var label: String
    var kind: String?
    var agent: String
    var city: String?
    var country: String?
    var lastActive: Double?
    var verified: Bool
  }
  var confirmedAt: Double?
  var twofaOn = false
  var twofaSince: Double?
  var codesLeft = 10
  var resetNeeded = false
  var sessions: [Session]?
  var loaded = false

  @MainActor func load(_ desk: DeskStore) async {
    #if DEBUG
    if SessionModel.sample { SampleSettings.fill(self); return }
    #endif
    if let me = (try? await desk.account("query", "users:me")) as? [String: Any] {
      confirmedAt = me["emailConfirmedAt"] as? Double
    }
    if let st = (try? await desk.account("query", "twofa:status")) as? [String: Any] {
      twofaOn = st["on"] as? Bool ?? false
      twofaSince = st["since"] as? Double
      codesLeft = (st["codesLeft"] as? Double).map(Int.init) ?? (st["codesLeft"] as? Int ?? 10)
      resetNeeded = st["resetNeeded"] as? Bool ?? false
    }
    await loadSessions(desk)
    loaded = true
  }

  @MainActor func loadSessions(_ desk: DeskStore) async {
    #if DEBUG
    if SessionModel.sample { return }
    #endif
    guard let rows = (try? await desk.account("query", "sessions:mine")) as? [[String: Any]] else { sessions = []; return }
    sessions = rows.map {
      Session(id: $0["id"] as? String ?? "", current: $0["current"] as? Bool ?? false, label: $0["label"] as? String ?? "",
              kind: $0["kind"] as? String, agent: $0["userAgent"] as? String ?? "", city: $0["city"] as? String,
              country: $0["country"] as? String, lastActive: $0["lastActive"] as? Double, verified: $0["verified"] as? Bool ?? true)
    }
  }
}

/* Settings → Account: sign-in (the address and the password), security
 * (two-factor and where you are signed in), signing out here, the export,
 * and deleting the account, last on the page, behind its own question. */
struct AccountSection: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @Environment(Overlay.self) private var overlay
  @State private var facts = AccountFacts()
  @State private var email = ""
  @State private var emailCurrent = ""
  @State private var emailCode: String?
  @State private var emailSent = ""
  @State private var busy: String?

  private var signInEmail: String { desk.me?.email ?? session.who?.email ?? "" }
  private var device: String { UIDeviceShim.isPad ? "iPad" : "iPhone" }

  var body: some View {
    SettingsCard(title: "Sign-in", gap: 0) {
      VStack(alignment: .leading, spacing: 12) {
        PillField("Email address", placeholder: "", text: $email, keyboard: .emailAddress, content: .emailAddress)
          .textInputAutocapitalization(.never).autocorrectionDisabled()
        if desk.me?.hasPassword ?? true {
          PillField("Current password", placeholder: "", text: $emailCurrent, secure: true, content: .password)
        }
        PaperButton(busy == "email" ? "Sending…" : "Change email", kind: .secondary) { changeEmail() }
          .disabled(busy != nil)
        if let code = emailCode {
          VStack(alignment: .leading, spacing: 6) {
            PillField("Code sent to \(emailSent)", placeholder: "12345678",
                      text: Binding(get: { code }, set: { emailCode = String($0.filter(\.isNumber).prefix(8)) }),
                      keyboard: .numberPad, content: .oneTimeCode)
            Text("Your sign-in moves to the new address once this is confirmed").font(Typo.supporting).foregroundStyle(P.muted)
            HStack(spacing: 8) {
              PaperButton(busy == "confirm" ? "Confirming…" : "Confirm") { confirmEmail() }
                .disabled(busy != nil || code.count < 8)
              PaperButton("Cancel", kind: .ghost) { emailCode = nil }
            }
          }
        }
      }
      HStack(spacing: 8) {
        if facts.confirmedAt != nil { SettingsBadge("Verified", tone: .success) }
        Text(facts.confirmedAt != nil ? "Confirmed \(settingsDate(facts.confirmedAt))" : (facts.loaded ? "Not confirmed yet" : ""))
          .font(Typo.supporting).foregroundStyle(P.muted)
      }
      .padding(.top, 12)
      if desk.me?.google == true {
        HStack(spacing: 8) {
          Icon("globe", size: 14).foregroundStyle(P.muted)
          Text("You can also sign in with Google.").font(Typo.supporting).foregroundStyle(P.muted)
        }
        .padding(.top, 8)
      }
      Rule().padding(.top, 20)
      Text("Password").font(Typo.bodyMedium).foregroundStyle(P.ink).padding(.top, 18).padding(.bottom, 14)
      PasswordForm()
    }
    .onAppear { if email.isEmpty { email = signInEmail } }
    .task { await facts.load(desk) }

    SettingsCard(title: "Security", gap: 0) {
      twoFactor
      Rule().padding(.vertical, 20)
      Text("Where you are signed in").eyebrow().padding(.bottom, 10)
      sessions
    }

    SettingsCard(title: "This \(device)", text: "Signing out here leaves the timer running on your account, and your other devices signed in.") {
      PaperButton("Sign out of this \(device)", icon: "log-out", kind: .secondary) {
        overlay.confirm("Sign out of Involets?", message: "The timer keeps running on your account; this \(device) stops showing it.", confirm: "Sign out") {
          Task { await session.signOut() }
        }
      }
    }

    ExportCard()

    /* last, and quiet: where people look for it, never in their way */
    Notice(tone: .danger, title: "Delete account",
           text: "Your projects, clients, time, invoices and settings are removed for good. Export them first if you want a copy.",
           action: "Delete") { overlay.present { DeleteAccountSheet() } }
  }

  // two-factor

  @ViewBuilder private var twoFactor: some View {
    if !facts.loaded {
      Text("One moment…").font(Typo.supporting).foregroundStyle(P.muted)
    } else {
      if facts.resetNeeded {
        Notice(tone: .warning, title: "Set up your authenticator again",
               text: "Two-factor now runs on our server, so the code you added before no longer works. Scanning a new one takes about 30 seconds.")
          .padding(.bottom, 16)
      }
      WrapRow {
        VStack(alignment: .leading, spacing: 4) {
          HStack(spacing: 9) {
            Text("Authenticator app").font(Typo.sans(15, medium: true)).foregroundStyle(P.ink)
            if facts.twofaOn { SettingsBadge("On", tone: .success, icon: "shield-check") } else { SettingsBadge("Off") }
          }
          Text(facts.twofaOn
               ? (settingsDate(facts.twofaSince).isEmpty ? "" : "Added \(settingsDate(facts.twofaSince)). ") + "We ask for a code when you sign in on a new device or from somewhere new, and before your password or two-factor settings change."
               : "We ask for a six-digit code from an app on your phone when a sign-in looks unusual. We remember your own devices for 30 days.")
            .font(Typo.supporting).foregroundStyle(P.secondary).lineSpacing(2).fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
      } trail: {
        if facts.twofaOn {
          PaperButton("Turn it off", kind: .secondary, size: .sm) { turnOff() }
        } else {
          DeskLinkButton(title: "Set it up on the desk", path: "/app?app=settings&tab=account")
        }
      }
      if facts.twofaOn {
        HStack(spacing: 12) {
          Icon("key-round", size: 16).foregroundStyle(P.ink)
          Text(facts.codesLeft == 0
               ? "You've used every recovery code. Make a new set now: without one, losing your phone means losing your account."
               : "\(facts.codesLeft) of 10 recovery codes unspent.")
            .font(Typo.supporting).foregroundStyle(P.secondary).frame(maxWidth: .infinity, alignment: .leading)
          PaperButton("New codes", kind: facts.codesLeft <= 2 ? .primary : .secondary, size: .sm) { newCodes() }
        }
        .padding(.horizontal, 13).padding(.vertical, 11)
        .background(facts.codesLeft <= 2 ? P.coral : P.sunken, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: Radius.md, style: .continuous).strokeBorder(P.hairline, lineWidth: 1))
        .padding(.top, 14)
      }
    }
  }

  /* Ask the server; on "stepup" ask for a code, then ask again. */
  private func guarded<T>(_ what: String, _ attempt: @escaping () async throws -> T, then: @escaping (T) async -> Void) {
    Task {
      do {
        let v = try await attempt()
        busy = nil
        await then(v)
      } catch let e as APIError where e.code == "stepup" {
        busy = nil
        overlay.present {
          StepUpSheet(what: what) {
            Task {
              do { let v = try await attempt(); await then(v) }
              catch { fail(error) }
            }
          }
        }
      } catch {
        busy = nil
        fail(error)
      }
    }
  }

  private func fail(_ error: Error) {
    overlay.say((error as? APIError)?.message ?? "That didn't work. Try again.", icon: "circle-x")
  }

  private func turnOff() {
    overlay.confirm("Turn off two-factor authentication?",
                    message: "Only your password would protect the account, and we'd never ask for a code at sign-in. Your recovery codes stop working too. You get a new set if you turn it on again.",
                    confirm: "Turn it off") {
      guarded("Turning off two-factor", { _ = try await desk.account("mutation", "twofa:disable") }) { _ in
        overlay.say("Two-factor authentication is off")
        await facts.load(desk)
        await desk.loadAccount()
      }
    }
  }

  private func newCodes() {
    guarded("Making new recovery codes", {
      let r = try await desk.account("mutation", "twofa:newRecoveryCodes") as? [String: Any]
      return r?["codes"] as? [String] ?? []
    }) { codes in
      await facts.load(desk)
      overlay.present { RecoveryCodesSheet(codes: codes) }
    }
  }

  // sessions

  @ViewBuilder private var sessions: some View {
    if let rows = facts.sessions {
      VStack(spacing: 0) {
        ForEach(Array(rows.enumerated()), id: \.element.id) { i, d in
          if i > 0 { Rule() }
          sessionRow(d)
        }
      }
      if rows.contains(where: { !$0.current }) {
        PaperButton(busy == "all" ? "Signing out…" : "Sign out everywhere else", icon: "log-out", kind: .secondary, size: .sm) { endOthers() }
          .disabled(busy == "all")
          .padding(.top, 16)
      } else {
        Text("This is the only place you are signed in.").font(Typo.supporting).foregroundStyle(P.muted).padding(.top, 10)
      }
    } else {
      Text("One moment…").font(Typo.supporting).foregroundStyle(P.muted)
    }
  }

  private func sessionRow(_ d: AccountFacts.Session) -> some View {
    let name = d.label.isEmpty ? Self.labelFromAgent(d.agent) : d.label
    let place = d.city != nil && d.country != nil ? "\(d.city!), \(d.country!)" : (d.country ?? "Place not recorded")
    return HStack(spacing: 12) {
      Icon(Self.kindIcon(d), size: 17).foregroundStyle(P.muted)
      VStack(alignment: .leading, spacing: 2) {
        HStack(spacing: 8) {
          Text(name).font(Typo.body).foregroundStyle(P.ink).lineLimit(1)
          if d.current { SettingsBadge("This device", tone: .outline) }
          if !d.verified && !d.current { SettingsBadge("Waiting for a code", tone: .warning) }
        }
        Text("\(place) · \(d.current ? "Active now" : Self.when(d.lastActive))").font(Typo.supporting).foregroundStyle(P.muted)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      if !d.current {
        PaperButton(busy == d.id ? "Signing out…" : "Sign out", kind: .ghost, size: .sm) { end(d, name) }
          .disabled(busy == d.id)
      }
    }
    .padding(.vertical, 11)
  }

  private func end(_ d: AccountFacts.Session, _ name: String) {
    busy = d.id
    Task {
      defer { busy = nil }
      do {
        _ = try await desk.account("mutation", "sessions:end", ["sessionId": d.id])
        overlay.say("\(name) signed out")
        await facts.loadSessions(desk)
      } catch { overlay.say((error as? APIError)?.message ?? "That didn't work.", icon: "circle-x") }
    }
  }

  private func endOthers() {
    busy = "all"
    Task {
      defer { busy = nil }
      do {
        _ = try await desk.account("mutation", "sessions:endOthers")
        overlay.say("Signed out everywhere else")
        await facts.loadSessions(desk)
      } catch { overlay.say((error as? APIError)?.message ?? "That didn't work.", icon: "circle-x") }
    }
  }

  static func kindIcon(_ d: AccountFacts.Session) -> String {
    switch d.kind {
    case "desktop": "monitor"
    case "phone": "smartphone"
    case "tablet": "tablet"
    case "extension": "puzzle"
    case "mac": "laptop"
    default: d.agent.range(of: "iPhone|Android.*Mobile", options: .regularExpression) != nil ? "smartphone" : "monitor"
    }
  }

  static func labelFromAgent(_ ua: String) -> String {
    if ua.isEmpty { return "Unknown device" }
    func has(_ p: String) -> Bool { ua.range(of: p, options: .regularExpression) != nil }
    let os = has("iPad") ? "iPadOS" : has("iPhone") ? "iOS" : has("Android") ? "Android"
      : has("Mac OS X|Macintosh") ? "macOS" : has("Windows") ? "Windows" : has("Linux") ? "Linux" : ""
    let br = has("Edg/") ? "Edge" : has("Firefox/") ? "Firefox" : has("Chrome/") ? "Chrome"
      : has("Safari/") ? "Safari" : (ua.range(of: "node|undici|curl", options: [.regularExpression, .caseInsensitive]) != nil ? "A script" : "A browser")
    return os.isEmpty ? br : "\(br) on \(os)"
  }

  /* "5 minutes ago", "yesterday", "3 Dec 2026" */
  static func when(_ ms: Double?) -> String {
    guard let ms else { return "Not recorded" }
    let d = Date(timeIntervalSince1970: ms / 1000)
    let mins = Int(Date().timeIntervalSince(d) / 60)
    if mins < 2 { return "Active now" }
    if mins < 60 { return "\(mins) minutes ago" }
    if mins < 60 * 24 { let h = mins / 60; return "\(h) hour\(h == 1 ? "" : "s") ago" }
    if mins < 60 * 48 { return "Yesterday" }
    return settingsDate(ms)
  }

  // the address

  private func changeEmail() {
    let want = email.trimmingCharacters(in: .whitespaces).lowercased()
    guard want.range(of: #"^[^@\s]+@[^@\s]+\.[^@\s]+$"#, options: .regularExpression) != nil else {
      overlay.say("That doesn't look like an email address.", icon: "circle-x"); return
    }
    guard want != signInEmail.lowercased() else { overlay.say("That's already your address.", icon: "circle-x"); return }
    if (desk.me?.hasPassword ?? true) && emailCurrent.isEmpty {
      overlay.say("Enter your current password to change your address", icon: "circle-x"); return
    }
    busy = "email"
    let current = emailCurrent
    guarded("A new sign-in address", {
      var args: [String: Any] = ["newEmail": want]
      if !current.isEmpty { args["current"] = current }
      let r = try await desk.account("action", "account:requestEmailChange", args) as? [String: Any]
      return r?["sent"] as? String ?? want
    }) { sent in
      emailSent = sent
      emailCode = ""
    }
  }

  private func confirmEmail() {
    guard let code = emailCode else { return }
    busy = "confirm"
    Task {
      defer { busy = nil }
      do {
        let r = try await desk.account("mutation", "account:confirmEmailChange", ["code": code]) as? [String: Any]
        if let e = r?["error"] as? String { overlay.say(e, icon: "circle-x"); return }
        let now = r?["email"] as? String ?? email
        email = now; emailCurrent = ""; emailCode = nil
        overlay.say("You sign in as \(now) now. Your other devices are signed out.")
        await desk.loadAccount()
        await session.refresh()
        await facts.load(desk)
      } catch {
        overlay.say((error as? APIError)?.message ?? "That code is wrong. Check the message, or ask for a new one.", icon: "circle-x")
      }
    }
  }
}

/* A new password, or a first one for an account that came in with Google
   (PasswordForm). Saving it signs every other device out. */
struct PasswordForm: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay
  @State private var current = ""
  @State private var password = ""
  @State private var again = ""
  @State private var error: String?
  @State private var busy = false

  private var none: Bool { !(desk.me?.hasPassword ?? true) }

  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      if none {
        Text("You sign in with Google. Set a password to sign in with your email address too.")
          .font(Typo.body).foregroundStyle(P.secondary).fixedSize(horizontal: false, vertical: true)
      } else {
        PillField("Current password", placeholder: "", text: $current, secure: true, content: .password)
          .frame(maxWidth: 320)
      }
      FieldPair {
        VStack(alignment: .leading, spacing: 6) {
          PillField(none ? "Password" : "New password", placeholder: "", text: $password, secure: true, content: .newPassword)
          Text(error ?? "At least 8 characters").font(Typo.supporting).foregroundStyle(error == nil ? P.muted : P.redInk)
        }
      } b: {
        PillField(none ? "Repeat password" : "Repeat new password", placeholder: "", text: $again, secure: true, content: .newPassword)
          .onSubmit(save)
      }
      PaperButton(busy ? "Saving…" : (none ? "Set password" : "Update password"), size: .sm, action: save)
        .disabled(busy || password.isEmpty)
    }
    .onChange(of: current) { error = nil }
    .onChange(of: password) { error = nil }
    .onChange(of: again) { error = nil }
  }

  private func save() {
    if !none && current.isEmpty { error = "Enter your current password"; return }
    if password.count < 8 { error = "Use at least 8 characters"; return }
    if password != again { error = "The passwords don't match"; return }
    busy = true
    Task { await attempt(stepped: false) }
  }

  private func attempt(stepped: Bool) async {
    do {
      var args: [String: Any] = ["password": password]
      if !none { args["current"] = current }
      let r = try await desk.account("mutation", "account:changePassword", args) as? [String: Any]
      busy = false
      /* a wrong current password is answered, not thrown, so the server can count it */
      if let e = r?["error"] as? String { error = e; return }
      let created = r?["created"] as? Bool ?? false
      current = ""; password = ""; again = ""; error = nil
      overlay.say(created ? "Password set. You can sign in with your email too." : "Password updated. Your other devices are signed out.")
      await desk.loadAccount()
    } catch let e as APIError where e.code == "stepup" && !stepped {
      overlay.present {
        StepUpSheet(what: none ? "A password" : "A new password") { Task { await attempt(stepped: true) } }
      }
    } catch {
      busy = false
      self.error = (error as? APIError)?.message ?? "That didn't work. Try again."
    }
  }
}

/* New recovery codes, shown once. */
struct RecoveryCodesSheet: View {
  var codes: [String]
  @Environment(Overlay.self) private var overlay

  var body: some View {
    SheetLayout(title: "Your new codes", subtitle: "You'll only see these once, so keep them somewhere safe. If you lose your phone, each one signs you in once.",
                primary: "Done", onPrimary: { overlay.dismissSheet() }, cancel: nil) {
      LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 8) {
        ForEach(codes, id: \.self) { c in
          Text(c).font(.system(size: 15, design: .monospaced)).foregroundStyle(P.ink)
            .frame(maxWidth: .infinity).padding(.vertical, 8)
            .background(P.sunken, in: RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
        }
      }
      HStack(spacing: 8) {
        PaperButton("Copy", icon: "copy", kind: .secondary, size: .sm) {
          UIPasteboard.general.string = codes.joined(separator: "\n")
          overlay.say("Copied")
        }
        ShareLink(item: codes.joined(separator: "\n") + "\n") {
          Label { Text("Share") } icon: { Icon("share", size: 15) }
        }
        .buttonStyle(.paper(.secondary, .sm))
      }
    }
  }
}

/* Deleting the account: the address typed back, a code first on an account
   with two-factor. The server ends every sign-in at once and removes the
   rest in batches. */
struct DeleteAccountSheet: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @Environment(Overlay.self) private var overlay
  @State private var typed = ""
  @State private var busy = false
  @State private var error: String?

  private var email: String { desk.me?.email ?? session.who?.email ?? "" }
  private var match: Bool { !email.isEmpty && typed.trimmingCharacters(in: .whitespaces).lowercased() == email.lowercased() }

  var body: some View {
    SheetLayout(title: "Delete your account?",
                subtitle: "This removes your account and everything in it, and signs out every device, the extension and the Mac app included. It cannot be undone.",
                cancel: nil) {
      VStack(alignment: .leading, spacing: 4) {
        ForEach(["Projects, clients, time entries and invoices", "The trash, your settings, brand and installed apps", "Your support tickets and emails"], id: \.self) { line in
          HStack(alignment: .firstTextBaseline, spacing: 8) {
            Text("•").font(Typo.body).foregroundStyle(P.secondary)
            Text(line).font(Typo.body).foregroundStyle(P.secondary)
          }
        }
      }
      PillField("Type your email address to confirm", placeholder: email, text: $typed, keyboard: .emailAddress)
        .textInputAutocapitalization(.never).autocorrectionDisabled()
        .onSubmit(go)
        .onChange(of: typed) { error = nil }
      if let error { Text(error).font(Typo.supporting).foregroundStyle(P.redInk) }
      HStack(spacing: 10) {
        PaperButton("Cancel", kind: .ghost, fill: true) { if !busy { overlay.dismissSheet() } }
        PaperButton(busy ? "Deleting…" : "Delete my account", icon: "trash-2", kind: .danger, fill: true, action: go)
          .disabled(!match || busy)
      }
      .padding(.top, 6)
    }
  }

  private func go() {
    guard match, !busy else { return }
    busy = true
    Task { await attempt(stepped: false) }
  }

  private func attempt(stepped: Bool) async {
    do {
      _ = try await desk.account("mutation", "account:deleteAccount", ["confirm": typed.trimmingCharacters(in: .whitespaces)])
      busy = false
      overlay.dismissSheet()
      await session.accountDeleted()
    } catch let e as APIError where e.code == "stepup" && !stepped {
      overlay.present {
        StepUpSheet(what: "Deleting your account") { Task { await attempt(stepped: true) } }
      }
    } catch let e as APIError where e.code == "stepup" {
      busy = false
      error = "Enter a code from your authenticator app first."
    } catch {
      busy = false
      self.error = (error as? APIError)?.message ?? "We couldn't delete your account. Try again."
    }
  }
}

// MARK: - Plan

/* Settings → Plan (PlanCard): Personal, free, or the Company plan; its
 * billing on Stripe's own pages, opened in Safari as the desk opens them. */
struct PlanSection: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay
  @Environment(\.openURL) private var openURL
  @State private var busy: String?

  private static let features = ["Company spaces with their own letterhead", "Up to 30 people each, one price", "Branding and payment details per company",
                                 "Projects with an owner", "Roles: owner, admin, member", "Your personal space stays your own"]

  var body: some View {
    let plan = desk.planInfo
    if desk.me == nil {
      SettingsCard { Text("Loading your plan…").font(Typo.supporting).foregroundStyle(P.muted) }
        .task { await desk.loadAccount() }
    } else {
      SettingsCard(gap: 0) {
        WrapRow {
          VStack(alignment: .leading, spacing: 0) {
            Text("Your plan").font(Typo.supporting).foregroundStyle(P.muted).padding(.bottom, 6)
            HStack(spacing: 10) {
              Text(plan.paid ? "Company" : "Personal").font(Typo.display(20, medium: false)).foregroundStyle(P.ink)
              if plan.paid {
                if plan.source == "stripe", let i = plan.interval { SettingsBadge(i == "year" ? "$60 a year" : "$6 a month", tone: .success) }
              } else {
                SettingsBadge("Free")
              }
            }
            Text(plan.paid
                 ? "Shared company spaces, each for up to 30 people, on top of everything in Personal. You pay one price however many companies you run."
                 : "Everything Involets does, free, for you on your own. The Company plan adds shared company spaces, each with its own details, branding and people, for up to 30 people each.")
              .font(Typo.body).foregroundStyle(P.secondary).fixedSize(horizontal: false, vertical: true).padding(.top, 8)
            if plan.paid, plan.source == "stripe", let s = plan.status, s != "active" {
              Text("Stripe reports this subscription as \(s.replacingOccurrences(of: "_", with: " ")). Update your card in billing to keep your companies open.")
                .font(Typo.supporting).foregroundStyle(P.redInk).padding(.top, 8)
            }
            if plan.paid, plan.source == "stripe", let at = plan.renewsAt {
              Text("Renews on \(settingsDate(at))").font(Typo.supporting).foregroundStyle(P.muted).padding(.top, 8)
            }
          }
          .frame(maxWidth: .infinity, alignment: .leading)
        } trail: {
          VStack(alignment: .leading, spacing: 8) {
            if plan.paid {
              if plan.canManageBilling {
                PaperButton(busy == "portal" ? "Opening…" : "Manage billing", icon: "credit-card", kind: .secondary) { open("portal", nil) }
                  .disabled(busy != nil)
              }
            } else {
              PaperButton(busy == "month" ? "Opening checkout…" : "Upgrade: $6 a month", icon: "building-2") { open("checkout", "month") }
                .disabled(busy != nil)
              PaperButton(busy == "year" ? "Opening checkout…" : "$60 a year (2 months free)", kind: .secondary) { open("checkout", "year") }
                .disabled(busy != nil)
            }
          }
          .padding(.top, 4)
        }
        if !plan.paid {
          LazyVGrid(columns: [GridItem(.adaptive(minimum: 220), spacing: 18, alignment: .leading)], alignment: .leading, spacing: 8) {
            ForEach(Self.features, id: \.self) { t in
              HStack(alignment: .firstTextBaseline, spacing: 8) {
                Icon("check", size: 15).foregroundStyle(P.green)
                Text(t).font(Typo.body).foregroundStyle(P.ink).fixedSize(horizontal: false, vertical: true)
              }
              .frame(maxWidth: .infinity, alignment: .leading)
            }
          }
          .padding(.top, 18)
        }
      }
    }
  }

  private func open(_ action: String, _ interval: String?) {
    busy = interval ?? action
    Task {
      let r = await Client.shared.billing(action, interval: interval)
      busy = nil
      if let url = r.url { openURL(url); return }
      overlay.say(r.code == "billing-off"
                  ? "Card payments aren't open yet. Write to support and we'll set up your company."
                  : (r.error ?? "Billing isn't available right now."), icon: "circle-x")
    }
  }
}
