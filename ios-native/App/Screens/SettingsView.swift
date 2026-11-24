import SwiftUI
import PhotosUI

/* Settings, laid out like the iPhone's own: you at the top, then the
 * space's settings (company or your details, invoicing, payment), then this
 * device's (wallpaper, notifications), the desk's other settings as links,
 * Sign out, and Delete your account last on the page, behind a question.
 *
 * Company, Invoicing and Payment are the space's: in a company's space they
 * are the company's, edited by its owner and admins and read-only for
 * members. Profile and the account are the person's. */
struct SettingsView: View {
  var asSheet = false
  @Environment(SessionModel.self) private var session
  @Environment(DeskStore.self) private var desk
  @Environment(\.dismiss) private var dismiss
  @Environment(\.openURL) private var openURL
  @State private var confirmSignOut = false
  @State private var deleting = false

  private var device: String { UIDeviceShim.isPad ? "iPad" : "iPhone" }

  var body: some View {
    List {
      Section {
        NavigationLink { ProfileSettings() } label: {
          HStack(spacing: 14) {
            AvatarView(who: session.who, size: 56)
            VStack(alignment: .leading, spacing: 2) {
              Text(desk.me?.name ?? session.who?.name ?? "Your account").font(.title3.weight(.semibold))
              Text(desk.me?.email ?? session.who?.email ?? "").font(.subheadline).foregroundStyle(.secondary)
            }
          }
          .padding(.vertical, 4)
        }
        NavigationLink { SecuritySettings() } label: {
          SettingsLabel("Sign-in and security", symbol: "lock.shield.fill", color: .gray)
        }
      }

      Section(desk.inCompany ? (desk.team?.name ?? "Company") : "Your business") {
        NavigationLink { BusinessSettings() } label: {
          SettingsLabel(desk.inCompany ? "Company" : "Your details", symbol: "building.2.fill", color: .indigo)
        }
        NavigationLink { InvoicingSettings() } label: {
          SettingsLabel("Invoicing", symbol: "doc.text.fill", color: Color(hex: 0x15B3A4))
        }
        NavigationLink { PaymentSettings() } label: {
          SettingsLabel("Payment", symbol: "creditcard.fill", color: .green)
        }
      }

      Section("This \(device)") {
        NavigationLink { WallpaperSettings() } label: {
          SettingsLabel("Wallpaper", symbol: "photo.fill", color: Color(hex: 0x27A7FE), value: Wallpapers.shared.current.label)
        }
        NavigationLink { NotificationSettings() } label: {
          SettingsLabel("Notifications", symbol: "bell.badge.fill", color: .red)
        }
      }

      Section {
        deskLink("Branding", symbol: "paintbrush.fill", color: .pink, app: "settings", tab: "brand")
        if !desk.inCompany {
          deskLink("Companies", symbol: "person.3.fill", color: .purple, app: "settings", tab: "business")
          deskLink("Plan", symbol: "star.fill", color: .orange, app: "settings", tab: "plan")
        } else {
          deskLink("People", symbol: "person.3.fill", color: .purple, app: "settings", tab: "people")
        }
        deskLink("Support", symbol: "lifepreserver.fill", color: .red, app: "support", tab: nil)
      } header: {
        Text("On your desk")
      } footer: {
        Text("These open on your desk in the browser.")
      }

      Section {
        Button("Sign out of this \(device)", role: .destructive) { confirmSignOut = true }
      } footer: {
        Text("Involets \(Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "")")
          .frame(maxWidth: .infinity).padding(.top, 8)
      }

      /* Last and quiet: found where people look for it, never in their way. */
      if !desk.inCompany {
        Section {
          Button("Delete your account…", role: .destructive) { deleting = true }
        } footer: {
          Text("Removes your projects, clients, time, invoices and settings, and signs you out everywhere.")
        }
      }
    }
    .navigationTitle("Settings")
    .toolbar {
      if asSheet {
        ToolbarItem(placement: .confirmationAction) {
          Button("Done", systemImage: "checkmark") { dismiss() }
        }
      }
    }
    .task { await desk.loadAccount() }
    .confirmationDialog("Sign out of Involets?", isPresented: $confirmSignOut, titleVisibility: .visible) {
      Button("Sign out", role: .destructive) {
        dismiss()
        Task { await session.signOut() }
      }
    } message: {
      Text("The timer keeps running on your account; this \(device) stops showing it.")
    }
    .sheet(isPresented: $deleting) { DeleteAccountSheet() }
  }

  private func deskLink(_ title: String, symbol: String, color: Color, app: String, tab: String?) -> some View {
    Button {
      var path = "/app?app=" + app
      if let tab { path += "&tab=" + tab }
      openURL(Client.siteURL(path))
    } label: {
      HStack {
        SettingsLabel(title, symbol: symbol, color: color)
        Spacer()
        Image(systemName: "arrow.up.right").font(.footnote.weight(.semibold)).foregroundStyle(.tertiary)
      }
    }
    .tint(.primary)
  }
}

/* A Settings row: a white symbol on a coloured tile, as iOS draws its own. */
struct SettingsLabel: View {
  var title: String
  var symbol: String
  var color: Color
  var value: String?

  init(_ title: String, symbol: String, color: Color, value: String? = nil) {
    self.title = title; self.symbol = symbol; self.color = color; self.value = value
  }

  var body: some View {
    HStack(spacing: 14) {
      RoundedRectangle(cornerRadius: 7, style: .continuous)
        .fill(color.gradient)
        .frame(width: 29, height: 29)
        .overlay { Image(systemName: symbol).font(.system(size: 15, weight: .medium)).foregroundStyle(.white) }
        .accessibilityHidden(true)
      Text(title)
      if let value {
        Spacer()
        Text(value).foregroundStyle(.secondary)
      }
    }
  }
}

// MARK: - you

private struct ProfileSettings: View {
  @Environment(SessionModel.self) private var session
  @Environment(DeskStore.self) private var desk
  @State private var name = ""
  @State private var photo: PhotosPickerItem?

  var body: some View {
    Form {
      Section {
        HStack {
          Spacer()
          VStack(spacing: 12) {
            AvatarView(who: session.who, size: 96)
            PhotosPicker(desk.me?.avatarPhoto == nil ? "Add a photo" : "Change the photo", selection: $photo, matching: .images)
            if desk.me?.avatarPhoto != nil {
              Button("Remove the photo", role: .destructive) { Task { await update(["avatarPhoto": NSNull()]) } }
            }
          }
          Spacer()
        }
        .buttonStyle(.borderless)
        .listRowBackground(Color.clear)
      }
      Section("Name") {
        TextField("Your name", text: $name)
          .textContentType(.name)
          .submitLabel(.done)
          .onSubmit(saveName)
      }
      Section("Email") {
        Text(desk.me?.email ?? "").foregroundStyle(.secondary)
      }
    }
    .navigationTitle("Profile")
    .onAppear { name = desk.me?.name ?? "" }
    .onDisappear(perform: saveName)
    .onChange(of: photo) { _, item in
      Task {
        guard let data = try? await item?.loadTransferable(type: Data.self), let url = Pictures.square(data, side: 256) else { return }
        await update(["avatarPhoto": url])
      }
    }
  }

  private func saveName() {
    let n = name.trimmingCharacters(in: .whitespaces)
    guard !n.isEmpty, n != desk.me?.name else { return }
    Task { await update(["name": n]) }
  }

  private func update(_ args: [String: Any]) async {
    do {
      _ = try await desk.account("mutation", "users:update", args)
      await desk.loadAccount()
      await session.refresh()
    } catch {
      session.trouble = (error as? APIError)?.message ?? "That did not save. Try again."
    }
  }
}

private struct SecuritySettings: View {
  @Environment(SessionModel.self) private var session
  @Environment(DeskStore.self) private var desk
  @Environment(\.openURL) private var openURL
  @State private var current = ""
  @State private var password = ""
  @State private var code = ""
  @State private var needsCode = false
  @State private var busy = false
  @State private var saved = false
  @State private var sessions: [[String: Any]] = []

  private var hasPassword: Bool { desk.me?.hasPassword ?? true }

  var body: some View {
    Form {
      Section {
        LabeledContent("Email", value: desk.me?.email ?? "")
        LabeledContent("Two-factor") {
          Text(desk.me?.twofaOn == true ? "On" : "Off").foregroundStyle(.secondary)
        }
        if desk.me?.google == true { LabeledContent("Google", value: "Connected") }
        Button("Manage on your desk") { openURL(Client.siteURL("/app?app=settings&tab=account")) }
      } footer: {
        Text("A new email address and two-factor are set on your desk.")
      }

      Section {
        if hasPassword {
          SecureField("Current password", text: $current).textContentType(.password)
        }
        SecureField("New password", text: $password).textContentType(.newPassword)
        if needsCode {
          TextField("Code from your authenticator", text: $code).keyboardType(.numberPad).textContentType(.oneTimeCode)
        }
        Button(saved ? "Saved" : "Save the password") { changePassword() }
          .disabled(busy || password.count < 8 || (hasPassword && current.isEmpty))
      } header: {
        Text(hasPassword ? "Change your password" : "Set a password")
      } footer: {
        Text("At least 8 characters. Saving it signs you out everywhere else.")
      }

      if !sessions.isEmpty {
        Section("Where you are signed in") {
          ForEach(Array(sessions.enumerated()), id: \.offset) { _, s in
            HStack {
              VStack(alignment: .leading, spacing: 2) {
                Text(Self.label(s))
                let sub = [(s["current"] as? Bool) == true ? "This device" : nil,
                           [s["city"] as? String, s["country"] as? String].compactMap { $0 }.joined(separator: ", ")]
                  .compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · ")
                if !sub.isEmpty { Text(sub).font(.subheadline).foregroundStyle(.secondary) }
              }
              Spacer()
            }
            .swipeActions {
              if (s["current"] as? Bool) != true, let id = s["id"] as? String {
                Button("Sign out", role: .destructive) {
                  Task { _ = try? await desk.account("mutation", "sessions:end", ["sessionId": id]); await loadSessions() }
                }
              }
            }
          }
        }
      }
    }
    .navigationTitle("Sign-in and security")
    .task { await loadSessions() }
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

  private func loadSessions() async {
    sessions = ((try? await desk.account("query", "sessions:mine")) as? [[String: Any]]) ?? []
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
        let r = try await desk.account("mutation", "account:changePassword", args) as? [String: Any]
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

// MARK: - the space's settings

/* A binding that writes one field of the business row and saves it. */
@MainActor private func biz<T>(_ desk: DeskStore, _ key: WritableKeyPath<BusinessRow, T>) -> Binding<T> {
  Binding(get: { desk.business[keyPath: key] }, set: { v in
    var b = desk.business
    b[keyPath: key] = v
    desk.saveBusiness(b)
  })
}

@MainActor private func bizText(_ desk: DeskStore, _ key: WritableKeyPath<BusinessRow, String?>) -> Binding<String> {
  Binding(get: { desk.business[keyPath: key] ?? "" }, set: { v in
    var b = desk.business
    b[keyPath: key] = present(v)
    desk.saveBusiness(b)
  })
}

private struct ReadOnlyFooter: View {
  @Environment(DeskStore.self) private var desk
  var body: some View {
    if !desk.canEditBusiness {
      Text("Only the company's owner and admins can change these.")
    }
  }
}

private struct BusinessSettings: View {
  @Environment(DeskStore.self) private var desk

  var body: some View {
    Form {
      if desk.inCompany {
        Section {
          LabeledContent("Name", value: desk.team?.name ?? desk.business.name)
        } footer: {
          Text("The company's name and picture are changed on your desk.")
        }
      } else {
        Section {
          TextField("Your name", text: biz(desk, \.ownerName))
          TextField("What you do", text: biz(desk, \.occupation), prompt: Text("Designer"))
          TextField("Business name", text: biz(desk, \.name), prompt: Text("Optional"))
        } header: {
          Text("You")
        } footer: {
          Text("Printed at the top of your invoices.")
        }
      }
      Section {
        TextField("Address", text: biz(desk, \.address), axis: .vertical).lineLimit(2...5)
        TextField("Email", text: biz(desk, \.email)).keyboardType(.emailAddress)
          .textInputAutocapitalization(.never).autocorrectionDisabled()
        TextField("Phone", text: biz(desk, \.phone)).keyboardType(.phonePad)
        TextField("Website", text: bizText(desk, \.website)).keyboardType(.URL)
          .textInputAutocapitalization(.never).autocorrectionDisabled()
      } header: {
        Text("Contact")
      } footer: {
        ReadOnlyFooter()
      }
      Section("Registration") {
        TextField("Tax ID", text: bizText(desk, \.taxId))
        TextField("Registration number", text: bizText(desk, \.regNumber))
      }
    }
    .disabled(!desk.canEditBusiness)
    .navigationTitle(desk.inCompany ? "Company" : "Your details")
  }
}

private struct InvoicingSettings: View {
  @Environment(DeskStore.self) private var desk

  var body: some View {
    Form {
      Section {
        LabeledContent("Prefix") {
          TextField("INV-", text: biz(desk, \.invoicePrefix)).multilineTextAlignment(.trailing)
            .textInputAutocapitalization(.characters).autocorrectionDisabled()
        }
        Stepper(value: Binding(get: { Int(desk.business.invoiceNext) }, set: { v in
          var b = desk.business; b.invoiceNext = Double(max(1, v)); desk.saveBusiness(b)
        }), in: 1...999_999) {
          LabeledContent("Next number", value: desk.nextNumber())
        }
      } header: {
        Text("Numbering")
      } footer: {
        Text("The next invoice in this space takes this number.")
      }
      Section("Terms") {
        Picker("Payment terms", selection: biz(desk, \.paymentTerms)) {
          ForEach(["On receipt", "7 days", "14 days", "30 days", "60 days"], id: \.self) { Text($0).tag($0) }
          if !["On receipt", "7 days", "14 days", "30 days", "60 days"].contains(desk.business.paymentTerms) {
            Text(desk.business.paymentTerms).tag(desk.business.paymentTerms)
          }
        }
        Picker("Currency", selection: Binding(get: { desk.business.code }, set: { code in
          var b = desk.business
          b.currencyCode = code
          let f = NumberFormatter(); f.numberStyle = .currency; f.currencyCode = code
          b.currency = f.currencySymbol ?? code
          desk.saveBusiness(b)
        })) {
          ForEach(ClientEditor.currencies, id: \.self) { code in
            Text("\(code) · \(Locale.current.localizedString(forCurrencyCode: code) ?? code)").tag(code)
          }
        }
        .pickerStyle(.navigationLink)
      }
      Section {
        LabeledContent("Name") {
          TextField("VAT", text: biz(desk, \.taxLabel)).multilineTextAlignment(.trailing)
        }
        LabeledContent("Rate") {
          HStack(spacing: 2) {
            TextField("0", value: biz(desk, \.taxRate), format: .number.precision(.fractionLength(0...2)))
              .keyboardType(.decimalPad).multilineTextAlignment(.trailing)
            Text("%").foregroundStyle(.secondary)
          }
        }
      } header: {
        Text("Tax")
      } footer: {
        Text("Added to new invoices; you can leave it off one when you make it.")
      }
      Section {
        TextField("Thank you for your business.", text: biz(desk, \.footer), axis: .vertical).lineLimit(2...5)
      } header: {
        Text("Footer")
      } footer: {
        ReadOnlyFooter()
      }
    }
    .disabled(!desk.canEditBusiness)
    .navigationTitle("Invoicing")
  }
}

private struct PaymentSettings: View {
  @Environment(DeskStore.self) private var desk
  @Environment(\.openURL) private var openURL

  var body: some View {
    Form {
      Section {
        TextField("Bank transfer to …", text: biz(desk, \.payment), axis: .vertical).lineLimit(3...8)
      } header: {
        Text("How to pay")
      } footer: {
        Text("Printed on every invoice in this space.")
      }
      Section {
        if desk.payMethods.isEmpty {
          Text("No payment methods yet.").foregroundStyle(.secondary)
        }
        ForEach(Array(desk.payMethods.enumerated()), id: \.offset) { _, m in
          LabeledContent(label(m)) {
            Text(m["handle"]?.string ?? m["account"]?.string ?? m["email"]?.string ?? m["url"]?.string ?? "")
              .foregroundStyle(.secondary).lineLimit(1)
          }
        }
        Button("Edit payment methods on your desk") { openURL(Client.siteURL("/app?app=settings&tab=invoicing")) }
      } header: {
        Text("Payment methods")
      } footer: {
        ReadOnlyFooter()
      }
    }
    .disabled(!desk.canEditBusiness)
    .navigationTitle("Payment")
  }

  private func label(_ m: JSON) -> String {
    if let n = m["name"]?.string, !n.isEmpty { return n }
    if let l = m["label"]?.string, !l.isEmpty { return l }
    return (m["type"]?.string ?? m["kind"]?.string ?? "Method").capitalized
  }
}

// MARK: - this device

private struct WallpaperSettings: View {
  @Environment(DeskStore.self) private var desk
  private var walls: Wallpapers { Wallpapers.shared }

  var body: some View {
    ScrollView {
      LazyVGrid(columns: [GridItem(.adaptive(minimum: 150), spacing: 14)], spacing: 18) {
        ForEach(WallpaperInfo.all) { w in
          let on = walls.current.id == w.id
          Button { withAnimation(.smooth) { desk.pickWallpaper(w.id) } } label: {
            VStack(spacing: 8) {
              /* a screen-shaped preview: the picture fills it from its
                 overlay, so its own size never widens the cell */
              Color.clear
                .aspectRatio(0.62, contentMode: .fit)
                .frame(maxWidth: .infinity)
                .background(w.ground)
                .overlay {
                  if let img = walls.preview(w) {
                    Image(uiImage: img).resizable().scaledToFill()
                  }
                }
                .clipShape(.rect(cornerRadius: 18, style: .continuous))
                .shadow(color: .black.opacity(0.12), radius: 6, y: 3)
              .overlay {
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                  .strokeBorder(on ? Color.primary : .clear, lineWidth: 3)
              }
              .overlay(alignment: .bottomTrailing) {
                if on {
                  Image(systemName: "checkmark.circle.fill")
                    .font(.title2).symbolRenderingMode(.palette).foregroundStyle(.white, .black)
                    .padding(10)
                }
              }
              Text(w.label).font(.subheadline.weight(on ? .semibold : .regular)).foregroundStyle(.primary)
            }
          }
          .buttonStyle(.plain)
          .accessibilityLabel(w.label)
          .accessibilityAddTraits(on ? .isSelected : [])
        }
      }
      .padding()
      .sensoryFeedback(.selection, trigger: walls.current.id)
      Text("Shown on Today and on your desk.").font(.footnote).foregroundStyle(.secondary).padding(.bottom)
    }
    .background(Color(.systemGroupedBackground))
    .navigationTitle("Wallpaper")
    .onAppear { walls.loadPreviews() }
  }
}

private struct NotificationSettings: View {
  @Environment(DeskStore.self) private var desk
  @Environment(TimerModel.self) private var timer
  @State private var r = Reminders.shared

  var body: some View {
    Form {
      Section {
        Toggle(isOn: $r.daily) {
          Text("Remind me to track my time")
          Text("On weekdays, if nothing is tracked by then.")
        }
        if r.daily { DatePicker("At", selection: $r.dailyAt, displayedComponents: .hourAndMinute) }
        Toggle(isOn: $r.longTimer) {
          Text("Tell me when a timer runs long")
          Text("In case it was left on.")
        }
        if r.longTimer {
          Stepper("After \(r.longHours) \(r.longHours == 1 ? "hour" : "hours")", value: $r.longHours, in: 1...12)
        }
        Toggle(isOn: $r.dueSoon) {
          Text("Remind me before an invoice is due")
          Text("Two days before, for every invoice sent and not yet paid.")
        }
      } header: {
        Text("On this \(UIDeviceShim.isPad ? "iPad" : "iPhone")")
      } footer: {
        if r.denied && r.anyOn {
          Text("Notifications are off for Involets in the Settings app, so these reminders cannot arrive.")
            .foregroundStyle(Brand.red)
        }
      }
      Section {
        Toggle(isOn: Binding(get: { desk.mailRecurring }, set: { desk.setMailRecurring($0) })) {
          Text("When a recurring draft is ready")
          Text("An email, as well as the notice on your desk.")
        }
      } header: {
        Text("By email")
      }
    }
    .navigationTitle("Notifications")
    .animation(.smooth, value: r.daily)
    .animation(.smooth, value: r.longTimer)
    .onChange(of: r.daily) { _, _ in r.changed(desk, timer.clock) }
    .onChange(of: r.dailyAt) { _, _ in r.changed(desk, timer.clock) }
    .onChange(of: r.longTimer) { _, _ in r.changed(desk, timer.clock) }
    .onChange(of: r.longHours) { _, _ in r.changed(desk, timer.clock) }
    .onChange(of: r.dueSoon) { _, _ in r.changed(desk, timer.clock) }
  }
}

// MARK: - deleting the account

/* The address typed back, and a code first on an account with two-factor.
   The server ends every sign-in at once and removes the rest in batches. */
struct DeleteAccountSheet: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @Environment(\.dismiss) private var dismiss
  @State private var typed = ""
  @State private var code = ""
  @State private var needsCode = false
  @State private var busy = false
  @State private var error: String?

  private var email: String { desk.me?.email ?? "" }
  private var matches: Bool { !email.isEmpty && typed.trimmingCharacters(in: .whitespaces).lowercased() == email.lowercased() }
  private var wantsCode: Bool { needsCode || (desk.me?.twofaOn ?? false) }

  var body: some View {
    NavigationStack {
      Form {
        Section {
          Text("Everything goes: your projects, clients, time, invoices and settings, and every sign-in, on every device. Companies you own pass to their longest-standing member; a company with nobody else in it goes too. This cannot be undone.")
        }
        Section {
          TextField(email, text: $typed).keyboardType(.emailAddress)
            .textInputAutocapitalization(.never).autocorrectionDisabled()
          if wantsCode {
            TextField("Code from your authenticator", text: $code).keyboardType(.numberPad).textContentType(.oneTimeCode)
          }
        } header: {
          Text("Type \(email) to confirm")
        } footer: {
          if let error { Text(error).foregroundStyle(Brand.red) }
        }
        Section {
          Button(role: .destructive) { delete() } label: {
            HStack {
              Text("Delete my account")
              if busy { Spacer(); ProgressView() }
            }
          }
          .disabled(!matches || busy || (wantsCode && code.count < 6))
        }
      }
      .navigationTitle("Delete your account")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .cancellationAction) {
          Button("Cancel", systemImage: "xmark", role: .cancel) { dismiss() }
        }
      }
    }
  }

  private func delete() {
    busy = true
    error = nil
    Task {
      defer { busy = false }
      if !code.isEmpty, let err = await Client.shared.verify2fa(code) { error = err; return }
      do {
        _ = try await desk.account("mutation", "account:deleteAccount", ["confirm": typed.trimmingCharacters(in: .whitespaces)])
        dismiss()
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
