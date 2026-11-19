import SwiftUI
import PhotosUI

/* Account: the one part of Settings the app keeps. Your name and picture,
 * your email and whether two-factor is on, a new password, where you are
 * signed in, reminders on this device, and a way to the desk for every other
 * setting. Deleting the account is last on the page and quiet, behind your
 * email address typed back (account:deleteAccount); never in a menu. */
struct AccountApp: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @Environment(TimerModel.self) private var timer
  @Environment(Router.self) private var router
  @Environment(\.openURL) private var openURL

  @State private var name = ""
  @State private var photo: PhotosPickerItem?
  @State private var current = ""
  @State private var password = ""
  @State private var code = ""
  @State private var needsCode = false
  @State private var busy = false
  @State private var saved = false
  @State private var sessions: [[String: Any]] = []
  @State private var deleting = false
  @State private var choosingWall = false
  @State private var reminders = Reminders.shared

  private var me: Me? { desk.me }

  var body: some View {
    @Bindable var r = reminders
    AppScreen(title: "Account", refresh: { await desk.loadAccount(); await loadSessions() }) {
      profile
      CardBox {
        VStack(alignment: .leading, spacing: 6) {
          Text("Email").font(Face.sans(13)).foregroundStyle(Paper.muted)
          Text(me?.email ?? "").font(Face.sans(16))
          Text("Two-factor authentication is " + ((me?.twofaOn ?? false) ? "on." : "off.") + " Your email address and two-factor are changed on the desk.")
            .font(Face.sans(13)).foregroundStyle(Paper.muted).padding(.top, 4)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
      }

      SectionTitle(text: "Wallpaper")
      wallpaperRow

      SectionTitle(text: (me?.hasPassword ?? true) ? "Change your password" : "Set a password")
      passwordCard

      if !sessions.isEmpty {
        SectionTitle(text: "Where you are signed in")
        ListCard {
          ForEach(Array(sessions.enumerated()), id: \.offset) { i, s in
            if i > 0 { Hairline() }
            sessionRow(s)
          }
        }
      }

      SectionTitle(text: "Reminders on this " + (UIDeviceShim.isPad ? "iPad" : "phone"))
      CardBox {
        VStack(alignment: .leading, spacing: 4) {
          FormToggle(label: "Remind me to track my time", detail: "A notice on weekdays if nothing is tracked by then.", on: $r.daily)
          if r.daily {
            HStack { Text("At").font(Face.sans(15)); Spacer(); TimeField(date: $r.dailyAt) }.padding(.bottom, 8)
          }
          Hairline()
          FormToggle(label: "Tell me when a timer runs long", detail: "In case it was left on.", on: $r.longTimer)
          if r.longTimer {
            PaperStepper(label: "After \(r.longHours) \(r.longHours == 1 ? "hour" : "hours")", value: $r.longHours, range: 1...12).padding(.bottom, 8)
          }
          Hairline()
          FormToggle(label: "Remind me before an invoice is due", detail: "Two days before, for every invoice sent and not yet paid.", on: $r.dueSoon)
        }
      }
      if r.denied && r.anyOn {
        Text("Notifications are off for Involets in the Settings app, so these reminders cannot arrive.").font(Face.sans(13)).foregroundStyle(Paper.coral).padding(.horizontal, 4)
      }

      SectionTitle(text: "Everything else")
      ListCard {
        let links: [(String, String, String?)] = [
          ("Companies", "settings", "business"), ("Branding", "settings", "brand"), ("Invoicing and payment", "settings", "invoicing"),
          ("Plan", "settings", "plan"), ("Notifications by email", "settings", "notifications"), ("Support", "support", nil),
        ]
        ForEach(Array(links.enumerated()), id: \.offset) { i, l in
          if i > 0 { Hairline() }
          deskLink(l.0, l.1, tab: l.2)
        }
      }
      Text("These open on your desk in the browser.").font(Face.sans(13)).foregroundStyle(Paper.muted).padding(.horizontal, 4)

      PillButton(title: "Sign out of this " + (UIDeviceShim.isPad ? "iPad" : "phone"), icon: "log-out", full: true) {
        router.confirm = Confirm(title: "Sign out of Involets?", message: "The timer keeps running on your account; this " + (UIDeviceShim.isPad ? "iPad" : "phone") + " stops showing it.",
                                 action: "Sign out", danger: false, cancel: "Cancel") { Task { await session.signOut() } }
      }
      .padding(.top, 8)

      /* Last and quiet: found where people look for it, never in their way. */
      SectionTitle(text: "Delete your account").padding(.top, 28)
      CardBox {
        VStack(alignment: .leading, spacing: 12) {
          Text("This removes everything in your account: projects, clients, time, invoices and settings, on every device. It cannot be undone.")
            .font(Face.sans(14)).foregroundStyle(Paper.secondary)
          PillButton(title: "Delete your account…", style: .danger) { deleting = true }
        }
      }
    }
    .onAppear { name = me?.name ?? "" }
    .onChange(of: me?.name) { _, n in if let n { name = n } }
    .task { await loadSessions() }
    .onChange(of: photo) { _, item in
      Task {
        guard let data = try? await item?.loadTransferable(type: Data.self), let img = UIImage(data: data),
              let url = DataImage.square(img, side: 256) else { return }
        await update(["avatarPhoto": url])
      }
    }
    .onChange(of: r.daily) { _, _ in r.changed(desk, timer.clock) }
    .onChange(of: r.dailyAt) { _, _ in r.changed(desk, timer.clock) }
    .onChange(of: r.longTimer) { _, _ in r.changed(desk, timer.clock) }
    .onChange(of: r.longHours) { _, _ in r.changed(desk, timer.clock) }
    .onChange(of: r.dueSoon) { _, _ in r.changed(desk, timer.clock) }
    .sheet(isPresented: $deleting) { DeleteAccountSheet() }
    .sheet(isPresented: $choosingWall) { WallpaperSheet() }
  }

  /* The one on the home screen, and the way to the other four. The same
     choice as the desk's (Wallpapers.swift). */
  private var wallpaperRow: some View {
    let walls = Wallpapers.shared
    return Button { choosingWall = true } label: {
      HStack(spacing: 14) {
        WallpaperPreview(info: walls.current, image: walls.preview(walls.current), sketch: false)
          .frame(width: 44, height: 66)
          .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
        VStack(alignment: .leading, spacing: 2) {
          Text(walls.current.label).font(Face.sans(15)).foregroundStyle(Paper.title)
          Text("Shown here and on your desk").font(Face.sans(13)).foregroundStyle(Paper.muted)
        }
        Spacer()
        Glyph(name: "chevron-right", size: 18, color: Paper.secondary)
      }
      .padding(12)
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Paper.raised)
        .shadow(color: .black.opacity(0.05), radius: 5, y: 2))
      .contentShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
    }
    .buttonStyle(Press())
    .accessibilityLabel("Wallpaper, " + walls.current.label)
    .accessibilityHint("Opens the wallpapers")
    .accessibilityIdentifier("account-wallpaper")
    .onAppear { walls.loadPreviews() }
  }

  private var profile: some View {
    CardBox {
      VStack(alignment: .leading, spacing: 14) {
        HStack(spacing: 14) {
          AvatarView(who: session.who, size: 64)
          VStack(alignment: .leading, spacing: 8) {
            /* the pill is the label, so all of it answers a tap, not only the words */
            PhotosPicker(selection: $photo, matching: .images) {
              Text(me?.avatarPhoto == nil ? "Add a photo" : "Change the photo")
                .font(Face.sans(15)).foregroundStyle(Paper.title)
                .padding(.horizontal, 14).frame(height: 38).overlay(Capsule().strokeBorder(Paper.border))
                .contentShape(Capsule())
            }
            .buttonStyle(Press())
            if me?.avatarPhoto != nil {
              Button("Remove the photo") { Task { await update(["avatarPhoto": NSNull()]) } }
                .font(Face.sans(14)).foregroundStyle(Paper.coral).buttonStyle(Press())
            }
          }
        }
        FormField(label: "Your name", text: $name, placeholder: "Your name")
          .onSubmit { saveName() }
        if name.trimmingCharacters(in: .whitespaces) != (me?.name ?? "") && !name.trimmingCharacters(in: .whitespaces).isEmpty {
          PillButton(title: "Save the name", style: .primary) { saveName() }
        }
      }
    }
  }

  private var passwordCard: some View {
    CardBox {
      VStack(alignment: .leading, spacing: 12) {
        /* asked by the server on every account that has a password (account.ts) */
        if me?.hasPassword ?? true {
          FormField(label: "Current password", text: $current, placeholder: "Your password now", secure: true, content: .password)
        }
        FormField(label: "New password", text: $password, placeholder: "At least 8 characters", secure: true, content: .newPassword)
        if needsCode {
          FormField(label: "Code from your authenticator", text: $code, keyboard: .numberPad, content: .oneTimeCode)
        }
        Text("Saving it signs you out everywhere else.").font(Face.sans(13)).foregroundStyle(Paper.muted)
        PillButton(title: saved ? "Saved" : "Save the password", style: .primary, busy: busy) { changePassword() }
          .disabled(password.count < 8 || ((me?.hasPassword ?? true) && current.isEmpty))
      }
    }
  }

  private func sessionRow(_ s: [String: Any]) -> some View {
    HStack {
      VStack(alignment: .leading, spacing: 2) {
        Text(Self.label(s)).font(Face.sans(15)).lineLimit(1)
        let sub = ([(s["current"] as? Bool) == true ? "This device" : nil, [s["city"] as? String, s["country"] as? String].compactMap { $0 }.joined(separator: ", ")]
          .compactMap { $0 }.filter { !$0.isEmpty }).joined(separator: " · ")
        /* no second line when there is nothing to say, so the row stays centred on its button */
        if !sub.isEmpty { Text(sub).font(Face.sans(13)).foregroundStyle(Paper.muted) }
      }
      Spacer()
      if (s["current"] as? Bool) != true, let id = s["id"] as? String {
        PillButton(title: "Sign out", style: .ghost) {
          Task { _ = try? await Self.call("mutation", "sessions:end", ["sessionId": id]); await loadSessions() }
        }
      }
    }
    .padding(.vertical, 10)
  }

  private func deskLink(_ title: String, _ app: String, tab: String?) -> some View {
    Button {
      var path = "/app?app=" + app
      if let tab { path += "&tab=" + tab }
      openURL(Client.siteURL(path))
    } label: {
      HStack {
        Text(title).font(Face.sans(15)).foregroundStyle(Paper.title)
        Spacer()
        Glyph(name: "external-link", size: 15, color: Paper.secondary)
      }
      .frame(minHeight: 48).contentShape(Rectangle())
    }
    .buttonStyle(Press())
  }

  /* what the server calls the sign-in, else what kind of thing it is */
  static func label(_ s: [String: Any]) -> String {
    if let l = s["label"] as? String, !l.isEmpty { return l }
    switch s["kind"] as? String {
    case "phone": return "A phone"
    case "tablet": return "A tablet"
    case "mac": return "Involets for Mac"
    case "extension": return "The Chrome extension"
    default:
      let ua = (s["userAgent"] as? String) ?? ""
      if ua.contains("Chrome") { return "Chrome" }
      if ua.contains("Safari") { return "Safari" }
      if ua.contains("Firefox") { return "Firefox" }
      return "A browser"
    }
  }

  /* An account function; arguments cross into the client as JSON bytes. */
  static func call(_ kind: String, _ path: String, _ args: [String: Any] = [:]) async throws -> Any? {
    let body = try JSONSerialization.data(withJSONObject: args)
    let data = try await Client.shared.call(kind, path, json: body)
    return try JSONSerialization.jsonObject(with: data, options: .fragmentsAllowed)
  }

  private func loadSessions() async {
    sessions = ((try? await Self.call("query", "sessions:mine")) as? [[String: Any]]) ?? []
  }

  private func saveName() {
    let n = name.trimmingCharacters(in: .whitespaces)
    guard !n.isEmpty, n != me?.name else { return }
    UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
    Task { await update(["name": n]) }
  }

  private func update(_ args: [String: Any]) async {
    do {
      _ = try await Self.call("mutation", "users:update", args)
      await desk.loadAccount()
      await session.refresh()
    } catch {
      session.trouble = (error as? APIError)?.message ?? "That did not save. Try again."
    }
  }

  private func changePassword() {
    busy = true
    Task {
      defer { busy = false }
      if needsCode, !code.isEmpty {
        if let err = await Client.shared.verify2fa(code) { session.trouble = err; return }
      }
      do {
        var args: [String: Any] = ["password": password]
        if !current.isEmpty { args["current"] = current }
        let r = try await Self.call("mutation", "account:changePassword", args) as? [String: Any]
        /* a wrong current password is answered, not thrown, so the server can count it */
        if let err = r?["error"] as? String { session.trouble = err; return }
        current = ""; password = ""; code = ""; needsCode = false; saved = true
        await desk.loadAccount()
        await loadSessions()
      } catch let e as APIError where e.code == "stepup" {
        needsCode = true
        session.trouble = "Enter a code from your authenticator, then save again."
      } catch {
        session.trouble = (error as? APIError)?.message ?? "That did not work. Try again."
      }
    }
  }
}

/* Delete the account: the address typed back, and a code first on an
   account with two-factor. The server ends every sign-in at once and
   removes the rest in batches (account.ts). */
struct DeleteAccountSheet: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @Environment(Router.self) private var router
  @Environment(\.dismiss) private var dismiss
  @State private var typed = ""
  @State private var code = ""
  @State private var needsCode = false
  @State private var busy = false
  @State private var error: String?

  private var email: String { desk.me?.email ?? "" }
  private var matches: Bool { !email.isEmpty && typed.trimmingCharacters(in: .whitespaces).lowercased() == email.lowercased() }

  var body: some View {
    VStack(spacing: 0) {
      SheetHeader(title: "Delete your account", onCancel: { dismiss() }, onDone: nil)
      ScrollView {
        VStack(alignment: .leading, spacing: 16) {
          Text("Everything goes: your projects, clients, time, invoices and settings, and every sign-in, on every device. Companies you own pass to their longest-standing member; a company with nobody else in it goes too. This cannot be undone.")
            .font(Face.sans(15)).foregroundStyle(Paper.secondary)
          FormField(label: "Type " + email + " to confirm", text: $typed, placeholder: email, keyboard: .emailAddress)
          if needsCode || (desk.me?.twofaOn ?? false) {
            FormField(label: "Code from your authenticator", text: $code, keyboard: .numberPad, content: .oneTimeCode)
          }
          if let error { Text(error).font(Face.sans(14)).foregroundStyle(Paper.coral) }
          PillButton(title: "Delete my account", icon: "trash-2", style: .danger, full: true, busy: busy) { delete() }
            .disabled(!matches || busy || ((needsCode || (desk.me?.twofaOn ?? false)) && code.count < 6))
        }
        .padding(18)
      }
      .noEdgeGlass()
    }
    .background(Paper.page)
    .paperSheet()
  }

  private func delete() {
    busy = true
    error = nil
    Task {
      defer { busy = false }
      if !code.isEmpty, let err = await Client.shared.verify2fa(code) { error = err; return }
      do {
        _ = try await AccountApp.call("mutation", "account:deleteAccount", ["confirm": typed.trimmingCharacters(in: .whitespaces)])
        dismiss()
        router.home()
        await session.accountDeleted()
      } catch let e as APIError where e.code == "stepup" {
        needsCode = true
        error = "Enter a code from your authenticator first."
      } catch {
        self.error = (error as? APIError)?.message ?? "That did not work. Try again."
      }
    }
  }
}
