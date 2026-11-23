import SwiftUI
import UniformTypeIdentifiers

/* Account: your name and photo, your address and two-factor (changed on the
 * desk, where the confirmation emails are), a new password, where you are
 * signed in, signing out of this Mac, and — last on the page, behind a
 * question, never in a menu — deleting the account. */
struct AccountView: View {
  @Environment(AppModel.self) private var model
  @State private var name = ""
  @State private var current = ""
  @State private var password = ""
  @State private var code = ""
  @State private var needsCode = false
  @State private var savedPassword = false
  @State private var busy = false
  @State private var sessions: [[String: Any]] = []
  @State private var picking = false
  @State private var deleting = false

  var body: some View {
    let me = model.desk.me
    Form {
      Section {
        HStack(spacing: 14) {
          AvatarView(photo: me?.avatarPhoto, avatar: me?.avatar, name: me?.name ?? model.who?.name, size: 56)
          VStack(alignment: .leading, spacing: 6) {
            Button(me?.avatarPhoto == nil ? "Add a Photo…" : "Change the Photo…") { picking = true }
            if me?.avatarPhoto != nil {
              Button("Remove the Photo", role: .destructive) { Task { await update(["avatarPhoto": NSNull()]) } }.buttonStyle(.link)
            }
          }
        }
        TextField("Your name", text: $name)
          .onSubmit(saveName)
        if name.trimmingCharacters(in: .whitespaces) != (me?.name ?? "") && !name.trimmingCharacters(in: .whitespaces).isEmpty {
          Button("Save the Name", action: saveName)
        }
      } header: { Text("Profile") }

      Section {
        LabeledContent("Email", value: me?.email ?? model.who?.email ?? "")
        LabeledContent("Two-factor", value: (me?.twofaOn ?? false) ? "On" : "Off")
        Button("Change These on the Desk…") { NSWorkspace.shared.open(Client.siteURL("/app?app=settings")) }.buttonStyle(.link)
      } header: { Text("Sign-in") } footer: {
        Text("A new address and two-factor are set on the desk, where the confirmation email and the code are.")
      }

      Section {
        if me?.hasPassword ?? true {
          SecureField("Current password", text: $current).textContentType(.password)
        }
        SecureField("New password", text: $password, prompt: Text("At least 8 characters")).textContentType(.newPassword)
        if needsCode { TextField("Code from your authenticator", text: $code).textContentType(.oneTimeCode) }
        HStack {
          Text("Saving it signs you out everywhere else.").font(.callout).foregroundStyle(.secondary)
          Spacer()
          Button(savedPassword ? "Saved" : "Save the Password", action: changePassword)
            .disabled(busy || password.count < 8 || ((me?.hasPassword ?? true) && current.isEmpty))
        }
      } header: { Text(me?.hasPassword ?? true ? "Password" : "Set a password") }

      Section {
        if sessions.isEmpty {
          Text("Loading…").foregroundStyle(.secondary)
        }
        ForEach(Array(sessions.enumerated()), id: \.offset) { _, s in
          HStack {
            VStack(alignment: .leading, spacing: 2) {
              Text(Self.label(s))
              let sub = [(s["current"] as? Bool) == true ? "This Mac" : nil,
                         [s["city"] as? String, s["country"] as? String].compactMap { $0 }.joined(separator: ", ")]
                .compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · ")
              if !sub.isEmpty { Text(sub).font(.caption).foregroundStyle(.secondary) }
            }
            Spacer()
            if (s["current"] as? Bool) != true, let id = s["id"] as? String {
              Button("Sign Out") { Task { _ = try? await Client.shared.call("mutation", "sessions:end", ["sessionId": id]); await loadSessions() } }
                .controlSize(.small)
            }
          }
        }
      } header: { Text("Where you are signed in") }

      Section {
        Button("Sign Out of This Mac") { Task { await model.signOut() } }
      } footer: {
        Text("The desk and your other devices stay signed in.")
      }

      Section {
        Button("Delete Your Account…", role: .destructive) { deleting = true }
      } header: { Text("Delete your account") } footer: {
        Text("Everything you keep in Involets is removed for good. A company you own passes to its longest-standing admin or member.")
      }
    }
    .formStyle(.grouped)
    .frame(maxWidth: 720)
    .frame(maxWidth: .infinity)
    .onAppear { name = me?.name ?? "" }
    .task { await loadSessions() }
    .fileImporter(isPresented: $picking, allowedContentTypes: [.png, .jpeg, .webP, .heic]) { result in
      guard case .success(let url) = result else { return }
      let ok = url.startAccessingSecurityScopedResource()
      defer { if ok { url.stopAccessingSecurityScopedResource() } }
      if let data = Pictures.square(url, side: 256, limit: 200_000) { Task { await update(["avatarPhoto": data]) } }
    }
    .sheet(isPresented: $deleting) { DeleteAccountSheet().environment(model) }
  }

  static func label(_ s: [String: Any]) -> String {
    (s["label"] as? String) ?? (s["userAgent"] as? String) ?? "A browser"
  }

  private func loadSessions() async {
    guard let data = try? await Client.shared.call("query", "sessions:mine"),
          let list = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else { return }
    sessions = list
  }

  private func saveName() {
    let n = name.trimmingCharacters(in: .whitespaces)
    guard !n.isEmpty, n != model.desk.me?.name else { return }
    Task { await update(["name": n]) }
  }

  private func update(_ args: [String: Any]) async {
    do {
      let body = try JSONSerialization.data(withJSONObject: args)
      _ = try await Client.shared.call("mutation", "users:update", json: body)
      await model.desk.loadAccount()
      await model.refreshTimer()
    } catch {
      model.trouble = (error as? APIError)?.message ?? "That did not save. Try again."
    }
  }

  private func changePassword() {
    busy = true
    Task {
      defer { busy = false }
      if needsCode, let err = await Client.shared.verify2fa(code) { model.trouble = err; return }
      do {
        var args: [String: any Sendable] = ["password": password]
        if !current.isEmpty { args["current"] = current }
        let data = try await Client.shared.call("mutation", "account:changePassword", args)
        if let r = try? JSONSerialization.jsonObject(with: data) as? [String: Any], let err = r["error"] as? String {
          model.trouble = err; return
        }
        current = ""; password = ""; code = ""; needsCode = false; savedPassword = true
        await model.desk.loadAccount()
        await loadSessions()
      } catch let e as APIError where e.code == "stepup" {
        needsCode = true
        model.trouble = "Enter a code from your authenticator first."
      } catch let e as APIError where e.code == "connected" {
        model.trouble = e.message
      } catch {
        model.trouble = (error as? APIError)?.message ?? "That did not save. Try again."
      }
    }
  }
}

/* The account's photo, or one of the sixteen avatars, or the initial. */
struct AvatarView: View {
  var photo: String?
  var avatar: String?
  var name: String?
  var size: CGFloat = 28

  var body: some View {
    Group {
      if let img = DataImage.image(photo) {
        Image(nsImage: img).resizable().aspectRatio(contentMode: .fill)
      } else if let url = Bundle.main.resourceURL?.appendingPathComponent("avatars/\(avatar ?? "av-01").png"), let img = NSImage(contentsOf: url), avatar != nil {
        Image(nsImage: img).resizable().aspectRatio(contentMode: .fill)
      } else {
        Ink.blue.overlay(Text(String((name ?? "?").prefix(1)).uppercased()).font(.system(size: size * 0.42, weight: .medium)).foregroundStyle(.black))
      }
    }
    .frame(width: size, height: size)
    .clipShape(Circle())
    .overlay(Circle().strokeBorder(.primary.opacity(0.1)))
    .accessibilityHidden(true)
  }
}

/* The address typed back, and a code first on a two-factor account. */
struct DeleteAccountSheet: View {
  @Environment(AppModel.self) private var model
  @Environment(\.dismiss) private var dismiss
  @State private var typed = ""
  @State private var code = ""
  @State private var needsCode = false
  @State private var error: String?
  @State private var busy = false

  var body: some View {
    let email = model.desk.me?.email ?? ""
    VStack(alignment: .leading, spacing: 14) {
      Text("Delete your account").font(Face.figure(20, .medium))
      Text("This removes your projects, clients, invoices and time for good. It cannot be undone. Type your email address to confirm.")
        .fixedSize(horizontal: false, vertical: true)
      TextField(email, text: $typed).textFieldStyle(.roundedBorder)
      if needsCode || (model.desk.me?.twofaOn ?? false) {
        TextField("Code from your authenticator", text: $code).textFieldStyle(.roundedBorder).textContentType(.oneTimeCode)
      }
      if let error { Text(error).foregroundStyle(Ink.red).font(.callout) }
      HStack {
        Spacer()
        Button("Cancel") { dismiss() }.keyboardShortcut(.cancelAction)
        Button("Delete My Account", action: delete).buttonStyle(.dangerPill)
          .disabled(busy || typed.trimmingCharacters(in: .whitespaces).lowercased() != email.lowercased() || email.isEmpty)
      }
    }
    .padding(22)
    .frame(width: 440)
  }

  private func delete() {
    busy = true
    Task {
      defer { busy = false }
      if !code.isEmpty, let err = await Client.shared.verify2fa(code) { error = err; return }
      do {
        _ = try await Client.shared.call("mutation", "account:deleteAccount", ["confirm": typed.trimmingCharacters(in: .whitespaces)])
        dismiss()
        await model.accountDeleted()
      } catch let e as APIError where e.code == "stepup" {
        needsCode = true
        error = "Enter a code from your authenticator first."
      } catch {
        self.error = (error as? APIError)?.message ?? "That did not work. Try again."
      }
    }
  }
}
