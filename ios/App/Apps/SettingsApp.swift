import SwiftUI
import PhotosUI

/* Settings, as the desk's phone layout draws them: a list that opens one
 * section at a time. Everything but Plan, which the App Store's rules keep
 * on the web. Company, Invoicing and Payment follow the space: in a
 * company's they are the company's, changed by its owner and admins. */
enum SettingsSection: String, Hashable, CaseIterable {
  case companies, company, people, brand, invoicing, time, payment, notifications, profile, account, export

  var title: String {
    switch self {
    case .companies: return "Companies"
    case .company: return "Company"
    case .people: return "People"
    case .brand: return "Branding"
    case .invoicing: return "Invoicing"
    case .time: return "Time tracking and reminders"
    case .payment: return "Payment methods"
    case .notifications: return "Notifications"
    case .profile: return "Profile"
    case .account: return "Account and security"
    case .export: return "Export your data"
    }
  }
  var icon: AppKey {
    switch self {
    case .companies, .company: return .clients
    case .people: return .clients
    case .brand: return .brand
    case .invoicing: return .invoices
    case .time: return .time
    case .payment: return .reports
    case .notifications: return .support
    case .profile: return .dashboard
    case .account: return .settings
    case .export: return .search
    }
  }
}

struct SettingsApp: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var model: AppModel
  @EnvironmentObject var nav: Nav

  private var groups: [[SettingsSection]] {
    desk.inCompany
      ? [[.company, .people, .brand, .invoicing, .payment], [.time, .notifications, .export]]
      : [[.companies, .brand, .invoicing, .time, .payment], [.notifications, .profile, .account, .export]]
  }

  var body: some View {
    AppScreen(title: "Settings", refresh: { await desk.refresh() }) {
      Button { if !desk.inCompany { nav.go(.settings(.profile)) } } label: {
        HStack(spacing: 14) {
          AvatarView(who: model.snapshot.who, size: 52)
          VStack(alignment: .leading, spacing: 2) {
            Text(desk.me?.name.isEmpty == false ? desk.me!.name : (desk.me?.email ?? "")).font(Face.sans(17, .medium)).foregroundStyle(Paper.title)
            Text((desk.me?.email ?? "") + " · " + (desk.inCompany ? (desk.team?.name ?? "Company") : "Personal")).font(Face.sans(14)).foregroundStyle(Paper.secondary).lineLimit(1)
          }
          Spacer()
          if !desk.inCompany { Glyph(name: "chevron-right", size: 15, color: Paper.muted) }
        }
        .padding(14)
        .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Paper.raised).shadow(color: .black.opacity(0.05), radius: 5, y: 2))
      }
      .buttonStyle(Press())
      ForEach(Array(groups.enumerated()), id: \.offset) { _, group in
        ListCard {
          ForEach(Array(group.enumerated()), id: \.element) { i, s in
            if i > 0 { Hairline() }
            Button { nav.go(.settings(s)) } label: {
              HStack(spacing: 12) {
                AppTile(app: s.icon, size: 30)
                Text(s.title).font(Face.sans(16)).foregroundStyle(Paper.title)
                Spacer()
                if s == .companies, let n = desk.companies?.teams.count, n > 0 { Text("\(n)").font(Face.sans(14)).foregroundStyle(Paper.muted) }
                Glyph(name: "chevron-right", size: 14, color: Paper.muted)
              }
              .frame(minHeight: 52).contentShape(Rectangle())
            }
            .buttonStyle(.plain)
          }
        }
      }
      Text("Plan and billing are on the web, at involets.com.").font(Face.sans(13)).foregroundStyle(Paper.muted)
        .multilineTextAlignment(.center).frame(maxWidth: .infinity)
      Text("Version " + (Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""))
        .font(Face.sans(13)).foregroundStyle(Paper.muted).frame(maxWidth: .infinity)
    }
  }
}

struct SettingsSectionView: View {
  @EnvironmentObject var desk: Desk
  var section: SettingsSection
  var title: String?

  var body: some View {
    AppScreen(title: title ?? section.title, refresh: { await desk.refresh() }) {
      if desk.inCompany, !desk.canEditBusiness, [.company, .brand, .invoicing, .payment].contains(section) {
        Text("These are the company's. Its owner and admins change them.").font(Face.sans(13)).foregroundStyle(Paper.muted).padding(.horizontal, 4)
      }
      switch section {
      case .companies: CompaniesSection()
      case .company: CompanySection()
      case .people: PeopleSection()
      case .brand: BrandSection()
      case .invoicing: InvoicingSection()
      case .time: TimeSection()
      case .payment: PaymentSection()
      case .notifications: NotificationsSection()
      case .profile: ProfileSection()
      case .account: AccountSection()
      case .export: ExportSection()
      }
    }
  }
}

// MARK: - Companies (personal space)

private struct CompaniesSection: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var model: AppModel
  @State private var leaving: Companies.Company?
  @State private var typed = ""
  @State private var newName = ""
  @State private var creating = false

  var body: some View {
    let all = desk.companies?.teams ?? []
    let owned = all.filter { $0.role == "owner" }, joined = all.filter { $0.role != "owner" }
    if let invites = desk.companies?.invites, !invites.isEmpty {
      SectionTitle(text: "Invitations")
      ListCard {
        ForEach(Array(invites.enumerated()), id: \.element.id) { i, inv in
          if i > 0 { Hairline() }
          HStack {
            VStack(alignment: .leading, spacing: 2) {
              Text(inv.team).font(Face.sans(15, .medium))
              Text("From " + inv.by).font(Face.sans(13)).foregroundStyle(Paper.muted)
            }
            Spacer()
            PillButton(title: "Decline", style: .ghost) { respond(inv.id, false) }
            PillButton(title: "Join", style: .primary) { respond(inv.id, true) }
          }
          .padding(.vertical, 10)
        }
      }
    }
    group("Yours", owned, leave: false)
    group("Joined", joined, leave: true)
    if all.isEmpty && (desk.companies?.invites.isEmpty ?? true) {
      CardBox { Text("You are not in a company. A company shares projects, clients and invoices with up to 30 people.").font(Face.sans(14)).foregroundStyle(Paper.muted) }
    }
    if desk.companies?.canCreate == true {
      SectionTitle(text: "Create a company")
      CardBox {
        VStack(alignment: .leading, spacing: 12) {
          FormField(label: "Name", text: $newName, placeholder: "Studio North")
          PillButton(title: "Create the company", icon: "plus", style: .primary, busy: creating) {
            creating = true
            Task {
              do {
                let id = try await Client.shared.call("mutation", "teams:create", ["name": newName]) as? String
                newName = ""
                await desk.loadAccount()
                await model.refresh()
                if let id = id { switchTo(id) }
              } catch { desk.trouble = (error as? APIError)?.message }
              creating = false
            }
          }
        }
      }
    } else {
      Text("Creating a company needs the Company plan, which is on the web.").font(Face.sans(13)).foregroundStyle(Paper.muted).padding(.horizontal, 4)
    }
  }

  @ViewBuilder private func group(_ title: String, _ list: [Companies.Company], leave: Bool) -> some View {
    if !list.isEmpty {
      SectionTitle(text: title)
      ListCard {
        ForEach(Array(list.enumerated()), id: \.element.id) { i, c in
          if i > 0 { Hairline() }
          HStack(spacing: 12) {
            Mark(name: c.name, logo: c.mark, size: 36, fill: Paper.accent)
            VStack(alignment: .leading, spacing: 2) {
              Text(c.name).font(Face.sans(15, .medium))
              Text("\(c.members) \(c.members == 1 ? "person" : "people")" + (c.active ? "" : " · read-only") + (leave ? " · " + c.role : "")).font(Face.sans(13)).foregroundStyle(Paper.muted)
            }
            Spacer()
            if leave { PillButton(title: "Leave", style: .ghost) { leaving = c; typed = "" } }
            PillButton(title: "Switch", style: .secondary) { switchTo(c.id) }
          }
          .padding(.vertical, 10)
        }
      }
    }
  }

  private func switchTo(_ id: String) {
    Vault.space = id
    model.setSpace(id)
    Task { await desk.load(force: true); _ = try? await Client.shared.call("mutation", "users:setLastSpace", ["space": id]) }
  }

  private func respond(_ id: String, _ accept: Bool) {
    Task {
      do { _ = try await Client.shared.call("mutation", "teams:respond", ["invite": id, "accept": accept]) }
      catch { desk.trouble = (error as? APIError)?.message }
      await desk.loadAccount(); await model.refresh()
    }
  }
}

// MARK: - Company (a company's space)

private struct CompanySection: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var model: AppModel
  @State private var photo: PhotosPickerItem?

  var body: some View {
    let edit = desk.canEditBusiness
    CardBox {
      HStack(spacing: 14) {
        Mark(name: desk.team?.name ?? "C", logo: desk.team?.mark, size: 60, fill: Paper.accent)
        VStack(alignment: .leading, spacing: 4) {
          Text(desk.team?.name ?? "Company").font(Face.sans(17, .medium))
          Text("\(desk.people.count) \(desk.people.count == 1 ? "person" : "people")").font(Face.sans(13)).foregroundStyle(Paper.muted)
          if edit {
            PhotosPicker(selection: $photo, matching: .images) { Text("Change the picture").font(Face.sans(14)).foregroundStyle(Paper.title).underline() }
          }
        }
      }
    }
    .onChange(of: photo) { _, item in
      Task {
        guard let data = try? await item?.loadTransferable(type: Data.self), let img = UIImage(data: data), let url = DataImage.square(img) else { return }
        do { _ = try await Client.shared.call("mutation", "teams:setMark", ["team": desk.space, "mark": url]) } catch { desk.trouble = (error as? APIError)?.message }
        await desk.load(force: true); await model.refresh()
      }
    }
    CardBox {
      VStack(alignment: .leading, spacing: 14) {
        BizField(label: "Name", key: \.name, disabled: !edit)
        BizField(label: "Address", key: \.address, disabled: !edit, area: true)
        BizField(label: "Email", key: \.email, disabled: !edit, keyboard: .emailAddress)
        BizField(label: "Phone", key: \.phone, disabled: !edit, keyboard: .phonePad)
        BizOptField(label: "Website", key: \.website, disabled: !edit)
        BizOptField(label: "Tax ID", key: \.taxId, disabled: !edit)
        BizOptField(label: "Registration number", key: \.regNumber, disabled: !edit)
      }
    }
    if desk.team?.role != "owner" {
      PillButton(title: "Leave this company", icon: "log-out", style: .danger) {
        Task {
          do {
            _ = try await Client.shared.call("mutation", "teams:leave", ["team": desk.space])
            Vault.space = ""; model.setSpace(""); await desk.load(force: true); await desk.loadAccount()
          } catch { desk.trouble = (error as? APIError)?.message }
        }
      }
    }
  }
}

/* A business field, written as it is typed. */
struct BizField: View {
  @EnvironmentObject var desk: Desk
  var label: String
  var key: WritableKeyPath<BusinessRow, String>
  var disabled = false
  var keyboard: UIKeyboardType = .default
  var area = false

  var body: some View {
    let binding = Binding(get: { desk.business[keyPath: key] }, set: { v in desk.updateBusiness { $0[keyPath: key] = v } })
    if area { FormArea(label: label, text: binding, disabled: disabled) }
    else { FormField(label: label, text: binding, keyboard: keyboard, disabled: disabled) }
  }
}

struct BizOptField: View {
  @EnvironmentObject var desk: Desk
  var label: String
  var key: WritableKeyPath<BusinessRow, String?>
  var disabled = false

  var body: some View {
    FormField(label: label, text: Binding(get: { desk.business[keyPath: key] ?? "" }, set: { v in desk.updateBusiness { $0[keyPath: key] = present(v) } }),
              disabled: disabled)
  }
}

// MARK: - People

private struct PeopleSection: View {
  @EnvironmentObject var desk: Desk
  @State private var invites: [(id: String, email: String)] = []
  @State private var email = ""
  @State private var busy = false

  var body: some View {
    let admin = desk.canEditBusiness
    ListCard {
      ForEach(Array(desk.people.enumerated()), id: \.element.id) { i, p in
        if i > 0 { Hairline() }
        HStack(spacing: 12) {
          Mark(name: p.name, logo: p.avatarPhoto, size: 36, fill: Paper.accent)
          VStack(alignment: .leading, spacing: 2) {
            Text(p.name + (p.id == desk.me?.id ? " (you)" : "")).font(Face.sans(15, .medium))
            Text(p.role.capitalized + (p.email.isEmpty ? "" : " · " + p.email)).font(Face.sans(13)).foregroundStyle(Paper.muted).lineLimit(1)
          }
          Spacer()
          if admin, p.role != "owner", p.id != desk.me?.id {
            MoreButton(label: "Actions for " + p.name) {
              var items: [MenuEntry] = []
              if desk.team?.role == "owner" {
                items.append(MenuEntry(title: p.role == "admin" ? "Make a member" : "Make an admin", icon: "users") {
                  act("teams:setRole", ["user": p.id, "role": p.role == "admin" ? "member" : "admin"])
                })
              }
              items.append(MenuEntry(title: "Remove from the company", icon: "circle-minus", destructive: true) { act("teams:removeMember", ["user": p.id]) })
              return items
            }
          }
        }
        .padding(.vertical, 10)
      }
    }
    if admin {
      SectionTitle(text: "Invite someone")
      CardBox {
        VStack(alignment: .leading, spacing: 12) {
          FormField(label: "Email", text: $email, placeholder: "name@example.com", keyboard: .emailAddress)
          PillButton(title: "Send the invitation", icon: "send", style: .primary, busy: busy) {
            busy = true
            act("teams:invite", ["email": email]) { email = "" ; busy = false }
          }
          Text("They join free. A company holds up to 30 people.").font(Face.sans(13)).foregroundStyle(Paper.muted)
        }
      }
      if !invites.isEmpty {
        SectionTitle(text: "Waiting to join")
        ListCard {
          ForEach(Array(invites.enumerated()), id: \.element.id) { i, inv in
            if i > 0 { Hairline() }
            HStack {
              Text(inv.email).font(Face.sans(15))
              Spacer()
              PillButton(title: "Withdraw", style: .ghost) { act("teams:revokeInvite", ["invite": inv.id], team: false) }
            }
            .padding(.vertical, 8)
          }
        }
      }
    }
    Color.clear.frame(height: 0).task { await loadInvites() }
  }

  private func loadInvites() async {
    guard let v = try? await Client.shared.call("query", "teams:members", ["team": desk.space]) as? [String: Any] else { return }
    invites = ((v["invites"] as? [[String: Any]]) ?? []).map { (id: $0["id"] as? String ?? "", email: $0["email"] as? String ?? "") }
  }

  private func act(_ path: String, _ args: [String: Any], team: Bool = true, then: (() -> Void)? = nil) {
    var a = args
    if team { a["team"] = desk.space }
    Task {
      do { _ = try await Client.shared.call("mutation", path, a) } catch { desk.trouble = (error as? APIError)?.message }
      await desk.load(force: true)
      await loadInvites()
      then?()
    }
  }
}

// MARK: - Branding

private struct BrandSection: View {
  @EnvironmentObject var desk: Desk
  @State private var photo: PhotosPickerItem?
  private let families = ["Inter", "Recoleta", "Public Sans", "Bricolage Grotesque", "Fraunces", "IBM Plex Sans", "DM Serif Display", "Space Grotesk"]

  var body: some View {
    let b = desk.brand
    let custom = b["mode"]?.string == "custom"
    let edit = desk.canEditBusiness
    CardBox {
      VStack(alignment: .leading, spacing: 16) {
        Text("What your invoices look like: your logo, your colour and your type.").font(Face.sans(14)).foregroundStyle(Paper.secondary)
        HStack(spacing: 14) {
          Group {
            if b["logo"]?.string == "uploaded", let img = DataImage.image(b["logoFile"]?.string) {
              Image(uiImage: img).resizable().aspectRatio(contentMode: .fit)
            } else {
              Glyph(name: "image", size: 22, color: Paper.muted)
            }
          }
          .frame(width: 64, height: 64)
          .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Paper.sunken))
          VStack(alignment: .leading, spacing: 8) {
            PhotosPicker(selection: $photo, matching: .images) {
              Text("Upload a logo").font(Face.sans(15)).foregroundStyle(Paper.title).padding(.horizontal, 14).frame(height: 38).overlay(Capsule().strokeBorder(Paper.border))
            }
            .disabled(!edit)
            if b["logo"]?.string == "uploaded" {
              Button("Remove the logo") { set { $0["logo"] = .string("none"); $0["logoFile"] = .string(""); $0["logoName"] = .string("") } }
                .font(Face.sans(14)).foregroundStyle(Paper.coral).disabled(!edit)
            }
          }
        }
        /* swatches, not the system colour well (which iOS draws in glass) */
        VStack(alignment: .leading, spacing: 10) {
          Text("Colour").font(Face.sans(13, .medium))
          let current = ((custom ? b["primary"]?.string : nil) ?? desk.business.accent).uppercased()
          LazyVGrid(columns: Array(repeating: GridItem(.fixed(38), spacing: 10), count: UIDeviceShim.isPad ? 12 : 6), alignment: .leading, spacing: 10) {
            ForEach(BrandSwatch.all, id: \.self) { hex in
              Button { set { $0["primary"] = .string(hex) } } label: {
                Circle().fill(Color(UIColor(hexString: hex) ?? .black)).frame(width: 34, height: 34)
                  .overlay(Circle().strokeBorder(Paper.hairline))
                  .overlay(Circle().strokeBorder(Paper.title, lineWidth: current == hex ? 2 : 0).padding(-4))
              }
              .buttonStyle(Press()).disabled(!edit).accessibilityLabel("Colour " + hex)
            }
          }
          HStack(spacing: 10) {
            Text("Hex").font(Face.sans(14)).foregroundStyle(Paper.secondary)
            TextField("#4F5CB2", text: Binding(get: { current }, set: { v in
              let t = v.trimmingCharacters(in: .whitespaces)
              if UIColor(hexString: t) != nil { set { $0["primary"] = .string(t.hasPrefix("#") ? t.uppercased() : "#" + t.uppercased()) } }
            }))
            .font(Face.sans(15)).textInputAutocapitalization(.characters).autocorrectionDisabled()
            .padding(.horizontal, 14).frame(width: 140, height: 40).background(Capsule().fill(Paper.sunken))
            .disabled(!edit)
          }
        }
        FormPicker(label: "Headings", options: families.map { ($0, $0) }, value: Binding(get: { b["heading"]?.string ?? "Recoleta" }, set: { v in set { $0["heading"] = .string(v) } }), disabled: !edit)
        FormPicker(label: "Body text", options: families.map { ($0, $0) }, value: Binding(get: { b["body"]?.string ?? "Public Sans" }, set: { v in set { $0["body"] = .string(v) } }), disabled: !edit)
        if custom {
          Button("Back to the Involets branding") { desk.setBrand(Desk.brandDefault) }.font(Face.sans(14)).foregroundStyle(Paper.title).underline().disabled(!edit)
        }
      }
    }
    .onChange(of: photo) { _, item in
      Task {
        guard let data = try? await item?.loadTransferable(type: Data.self), let img = UIImage(data: data) else { return }
        let side = min(512, max(img.size.width, img.size.height))
        let format = UIGraphicsImageRendererFormat(); format.scale = 1
        let scale = side / max(img.size.width, img.size.height)
        let out = UIGraphicsImageRenderer(size: CGSize(width: img.size.width * scale, height: img.size.height * scale), format: format).image { _ in
          img.draw(in: CGRect(origin: .zero, size: CGSize(width: img.size.width * scale, height: img.size.height * scale)))
        }
        guard let png = out.pngData() else { return }
        set { $0["logo"] = .string("uploaded"); $0["logoFile"] = .string("data:image/png;base64," + png.base64EncodedString()); $0["logoName"] = .string("logo.png") }
      }
    }
  }

  private func set(_ change: (inout JSON) -> Void) {
    var b = desk.brand
    change(&b)
    b["mode"] = .string("custom")
    desk.setBrand(b)
  }
}

extension Color {
  var hex: String {
    let c = UIColor(self)
    var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
    c.getRed(&r, green: &g, blue: &b, alpha: &a)
    return String(format: "#%02X%02X%02X", Int(round(r * 255)), Int(round(g * 255)), Int(round(b * 255)))
  }
}

// MARK: - Invoicing

private struct InvoicingSection: View {
  @EnvironmentObject var desk: Desk

  var body: some View {
    let edit = desk.canEditBusiness
    CardBox {
      VStack(alignment: .leading, spacing: 14) {
        HStack(spacing: 12) {
          BizField(label: "Prefix", key: \.invoicePrefix, disabled: !edit)
          FormField(label: "Next number", text: Binding(get: { String(Int(desk.business.invoiceNext)) },
                                                        set: { v in if let n = Double(v.filter(\.isNumber)), n >= 1 { desk.updateBusiness { $0.invoiceNext = n } } }),
                    keyboard: .numberPad)
        }
        Text("Next invoice: " + desk.nextNumber()).font(Face.sans(13)).foregroundStyle(Paper.muted)
        FormPicker(label: "Payment terms", options: ["On receipt", "7 days", "14 days", "30 days", "60 days"].map { ($0, $0) },
                   value: Binding(get: { desk.business.paymentTerms }, set: { v in desk.updateBusiness { $0.paymentTerms = v } }), disabled: !edit)
        FormPicker(label: "Currency", options: Locale.commonISOCurrencyCodes.sorted().map { ($0, $0) },
                   value: Binding(get: { desk.business.code }, set: { v in desk.updateBusiness { b in b.currencyCode = v; b.currency = Locale(identifier: "en_US").localizedString(forCurrencyCode: v) == nil ? v : Money.symbol(v) } }), disabled: !edit)
        HStack(spacing: 12) {
          BizField(label: "Tax name", key: \.taxLabel, disabled: !edit)
          FormField(label: "Tax rate (%)", text: Binding(get: { Money.plain(desk.business.taxRate) },
                                                         set: { v in desk.updateBusiness { $0.taxRate = Double(v.replacingOccurrences(of: ",", with: ".")) ?? 0 } }),
                    keyboard: .decimalPad, disabled: !edit)
        }
        BizField(label: "How to pay (printed on every invoice)", key: \.payment, disabled: !edit, area: true)
        BizField(label: "Footer", key: \.footer, disabled: !edit, area: true)
      }
    }
  }
}

extension Money {
  static func symbol(_ code: String) -> String {
    let f = NumberFormatter(); f.numberStyle = .currency; f.locale = Locale(identifier: "en_US"); f.currencyCode = code
    return f.currencySymbol ?? code
  }
}

// MARK: - Time tracking and reminders

private struct TimeSection: View {
  @EnvironmentObject var desk: Desk
  @ObservedObject private var r = Reminders.shared

  var body: some View {
    CardBox {
      VStack(alignment: .leading, spacing: 4) {
        FormToggle(label: "Remind me to track my time", detail: "A notice on weekdays if nothing is tracked by then.", on: $r.daily)
        if r.daily {
          HStack {
            Text("At").font(Face.sans(15))
            Spacer()
            TimeField(date: $r.dailyAt)
          }
          .padding(.bottom, 8)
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
    .onChange(of: r.daily) { _, _ in r.changed(desk) }
    .onChange(of: r.dailyAt) { _, _ in r.changed(desk) }
    .onChange(of: r.longTimer) { _, _ in r.changed(desk) }
    .onChange(of: r.longHours) { _, _ in r.changed(desk) }
    .onChange(of: r.dueSoon) { _, _ in r.changed(desk) }
    Text("Reminders are kept on this device. The timer, the lock screen and the home screen widget all show the same clock as your desk.")
      .font(Face.sans(13)).foregroundStyle(Paper.muted).padding(.horizontal, 4)
  }
}

// MARK: - Payment methods

private struct PaymentSection: View {
  @EnvironmentObject var desk: Desk
  @State private var editing: Int?
  @State private var adding = false

  var body: some View {
    let list = desk.payMethods
    let edit = desk.canEditBusiness
    Text("How a client is told to pay. Involets never touches the money: it prints your own details on the invoice.").font(Face.sans(14)).foregroundStyle(Paper.secondary).padding(.horizontal, 4)
    if list.isEmpty {
      CardBox { Text("No payment methods yet.").font(Face.sans(14)).foregroundStyle(Paper.muted) }
    } else {
      ListCard {
        ForEach(Array(list.enumerated()), id: \.offset) { i, m in
          if i > 0 { Hairline() }
          Button { if edit { editing = i } } label: {
            HStack {
              VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 8) {
                  Text(PayMethod.title(m)).font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
                  if m["default"]?.bool == true { Badge(text: "Default") }
                }
                Text(PayMethod.summary(m)).font(Face.sans(13)).foregroundStyle(Paper.muted).lineLimit(1)
              }
              Spacer()
              Glyph(name: "chevron-right", size: 14, color: Paper.muted)
            }
            .padding(.vertical, 12).contentShape(Rectangle())
          }
          .buttonStyle(.plain)
        }
      }
    }
    if edit { PillButton(title: "Add a payment method", icon: "plus", style: .secondary) { adding = true } }
    Color.clear.frame(height: 0)
      .sheet(isPresented: $adding) {
        PayMethodSheet(method: .object(["id": .string("p" + String(Int.random(in: 100000...999999), radix: 36)), "type": .string("bank")]), isNew: true) { m in
          guard let m = m else { return }
          var l = desk.payMethods
          var m2 = m
          if l.isEmpty { m2["default"] = .bool(true) }
          l.append(m2); desk.setPayMethods(l)
        }
      }
      .sheet(item: Binding(get: { editing.map { IndexBox(i: $0) } }, set: { editing = $0?.i })) { box in
        PayMethodSheet(method: desk.payMethods[box.i], isNew: false) { m in
          var l = desk.payMethods
          guard box.i < l.count else { return }
          if let m = m {
            if m["default"]?.bool == true { for j in l.indices { l[j]["default"] = .bool(false) } }
            l[box.i] = m
          } else { l.remove(at: box.i) }
          desk.setPayMethods(l)
        }
      }
  }
}

private struct IndexBox: Identifiable { var i: Int; var id: Int { i } }

private struct PayMethodSheet: View {
  @Environment(\.dismiss) private var dismiss
  @State var method: JSON
  var isNew: Bool
  var done: (JSON?) -> Void

  var body: some View {
    let type = method["type"]?.string ?? "other"
    VStack(spacing: 0) {
      SheetHeader(title: isNew ? "Add payment method" : PayMethod.title(method), onCancel: { dismiss() }) { done(method); dismiss() }
      ScrollView {
        VStack(alignment: .leading, spacing: 14) {
          FormPicker(label: "Kind", options: PayMethod.types, value: binding("type", fallback: "bank"))
          if type == "bank" || type == "wise" {
            ForEach(PayMethod.bankFields, id: \.0) { f in FormField(label: f.1, text: binding(f.0)) }
          }
          if ["payoneer", "stripe", "paypal", "wise"].contains(type) { FormField(label: "Payment link", text: binding("link"), keyboard: .URL) }
          if type == "paypal" { FormField(label: "PayPal email", text: binding("email"), keyboard: .emailAddress) }
          if type == "other" {
            FormField(label: "Name", text: binding("name"), placeholder: "Cheque")
            FormArea(label: "Instructions", text: binding("details"))
          }
          FormToggle(label: "Use on new invoices by default", on: Binding(get: { method["default"]?.bool ?? false }, set: { method["default"] = .bool($0) }))
          if !isNew { PillButton(title: "Delete this method", icon: "trash-2", style: .danger) { done(nil); dismiss() } }
        }
        .padding(18)
      }
    }
    .background(Paper.page)
    .paperSheet()
  }

  private func binding(_ key: String, fallback: String = "") -> Binding<String> {
    Binding(get: { method[key]?.string ?? fallback }, set: { method[key] = .string($0) })
  }
}

// MARK: - Notifications

private struct NotificationsSection: View {
  @EnvironmentObject var desk: Desk
  @State private var mail = true

  var body: some View {
    CardBox {
      FormToggle(label: "Email me when a recurring invoice is drafted", detail: "Sent to " + (desk.me?.email ?? "your address") + ".", on: $mail)
    }
    .onAppear { mail = desk.mailRecurring }
    .onChange(of: mail) { _, on in
      guard on != desk.mailRecurring else { return }
      Task {
        _ = try? await Client.shared.call("mutation", "recurring:setMail", ["on": on])
        await desk.load()
      }
    }
    Text("Overdue invoices, recurring drafts and replies from us also show under the bell on your home screen. Reminders are in Time tracking and reminders.")
      .font(Face.sans(13)).foregroundStyle(Paper.muted).padding(.horizontal, 4)
  }
}

// MARK: - Profile

private struct ProfileSection: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var model: AppModel
  @State private var name = ""
  @State private var photo: PhotosPickerItem?

  var body: some View {
    CardBox {
      VStack(alignment: .leading, spacing: 14) {
        HStack(spacing: 14) {
          AvatarView(who: model.snapshot.who, size: 64)
          VStack(alignment: .leading, spacing: 8) {
            PhotosPicker(selection: $photo, matching: .images) {
              Text("Change your picture").font(Face.sans(15)).foregroundStyle(Paper.title).padding(.horizontal, 14).frame(height: 38).overlay(Capsule().strokeBorder(Paper.border))
            }
            if desk.me?.avatarPhoto != nil {
              Button("Use a drawn picture") { update(["avatarPhoto": NSNull()]) }.font(Face.sans(14)).foregroundStyle(Paper.title).underline()
            }
          }
        }
        FormField(label: "Your name", text: $name)
          .onSubmit { update(["name": name]) }
        PillButton(title: "Save your name", style: .secondary) { update(["name": name]) }
        BizField(label: "What you do", key: \.occupation)
        BizField(label: "Business name on your invoices", key: \.name)
        BizField(label: "Address", key: \.address, area: true)
        BizField(label: "Email on your invoices", key: \.email, keyboard: .emailAddress)
        BizField(label: "Phone", key: \.phone, keyboard: .phonePad)
        BizField(label: "Contact person", key: \.contactName)
        BizField(label: "Their title", key: \.contactTitle)
      }
    }
    .onAppear { name = desk.me?.name ?? "" }
    .onChange(of: photo) { _, item in
      Task {
        guard let data = try? await item?.loadTransferable(type: Data.self), let img = UIImage(data: data), let url = DataImage.square(img, side: 256) else { return }
        update(["avatarPhoto": url])
      }
    }
  }

  private func update(_ args: [String: Any]) {
    Task {
      do { _ = try await Client.shared.call("mutation", "users:update", args) } catch { desk.trouble = (error as? APIError)?.message }
      await desk.loadAccount(); await model.refresh()
    }
  }
}

// MARK: - Account and security

private struct AccountSection: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var model: AppModel
  @Environment(\.openURL) private var openURL
  @State private var current = ""
  @State private var password = ""
  @State private var code = ""
  @State private var needsCode = false
  @State private var busy = false
  @State private var done = false
  @State private var sessions: [[String: Any]] = []
  @EnvironmentObject var nav: Nav

  var body: some View {
    CardBox {
      VStack(alignment: .leading, spacing: 12) {
        Text("Email").font(Face.sans(13)).foregroundStyle(Paper.muted)
        Text(desk.me?.email ?? "").font(Face.sans(16))
        Text("Two-factor authentication is " + ((desk.me?.twofaOn ?? false) ? "on." : "off.") + " Changing it and your email address is on the web.")
          .font(Face.sans(13)).foregroundStyle(Paper.muted)
      }
    }
    SectionTitle(text: (desk.me?.hasPassword ?? true) ? "Change your password" : "Set a password")
    CardBox {
      VStack(alignment: .leading, spacing: 12) {
        /* asked by the server on every account that has a password (account.ts) */
        if desk.me?.hasPassword ?? true {
          VStack(alignment: .leading, spacing: 6) {
            Text("Current password").font(Face.sans(13, .medium))
            SecureField("Your password now", text: $current).textContentType(.password).font(Face.sans(16))
              .padding(.horizontal, 16).frame(minHeight: 46).background(Capsule().fill(Paper.sunken))
          }
        }
        VStack(alignment: .leading, spacing: 6) {
          Text("New password").font(Face.sans(13, .medium))
          SecureField("At least 8 characters", text: $password).textContentType(.newPassword).font(Face.sans(16))
            .padding(.horizontal, 16).frame(minHeight: 46).background(Capsule().fill(Paper.sunken))
        }
        if needsCode {
          FormField(label: "Code from your authenticator", text: $code, keyboard: .numberPad)
        }
        PillButton(title: done ? "Saved" : "Save the password", style: .primary, busy: busy) { change() }
          .disabled(password.count < 8 || ((desk.me?.hasPassword ?? true) && current.isEmpty))
      }
    }
    if !sessions.isEmpty {
      SectionTitle(text: "Where you are signed in")
      ListCard {
        ForEach(Array(sessions.enumerated()), id: \.offset) { i, s in
          if i > 0 { Hairline() }
          HStack {
            VStack(alignment: .leading, spacing: 2) {
              Text(Self.label(s)).font(Face.sans(15)).lineLimit(1)
              Text(([(s["current"] as? Bool) == true ? "This device" : nil, [s["city"] as? String, s["country"] as? String].compactMap { $0 }.joined(separator: ", ")]
                .compactMap { $0 }.filter { !$0.isEmpty }).joined(separator: " · "))
                .font(Face.sans(13)).foregroundStyle(Paper.muted)
            }
            Spacer()
            if (s["current"] as? Bool) != true, let id = s["id"] as? String {
              PillButton(title: "Sign out", style: .ghost) {
                Task { _ = try? await Client.shared.call("mutation", "sessions:end", ["sessionId": id]); await loadSessions() }
              }
            }
          }
          .padding(.vertical, 10)
        }
      }
    }
    PillButton(title: "Sign out of this device", icon: "log-out", style: .secondary) { Task { await model.signOut() } }
    /* Last and quiet: deleting the account is found where people look for it,
       never put in their way. */
    SectionTitle(text: "Delete your account").padding(.top, 24)
    CardBox {
      VStack(alignment: .leading, spacing: 10) {
        Text("This removes everything in your account: projects, clients, time, invoices and settings. It is done in Settings → Account on your desk, which opens on the web.")
          .font(Face.sans(14)).foregroundStyle(Paper.secondary)
        PillButton(title: "Delete your account…", style: .danger) {
          nav.confirm = Confirm(title: "Delete your account?", message: "Your account is deleted in Settings → Account on your desk, which opens next.",
                                action: "Continue on the site") { openURL(model.deleteAccountURL) }
        }
      }
    }
    Color.clear.frame(height: 0).task { await loadSessions() }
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
    sessions = ((try? await Client.shared.call("query", "sessions:mine")) as? [[String: Any]]) ?? []
  }

  private func change() {
    busy = true
    Task {
      defer { busy = false }
      if needsCode, !code.isEmpty {
        if let err = await Client.shared.verify2fa(code) { desk.trouble = err; return }
      }
      do {
        var args: [String: Any] = ["password": password]
        if !current.isEmpty { args["current"] = current }
        let r = try await Client.shared.call("mutation", "account:changePassword", args) as? [String: Any]
        /* a wrong current password is answered, not thrown, so the server can count it */
        if let err = r?["error"] as? String { desk.trouble = err; return }
        current = ""; password = ""; code = ""; needsCode = false; done = true
        await desk.loadAccount()
      } catch let e as APIError where e.code == "stepup" {
        needsCode = true
        desk.trouble = "Enter a code from your authenticator, then save again."
      } catch {
        desk.trouble = (error as? APIError)?.message ?? "That did not work. Try again."
      }
    }
  }
}

// MARK: - Export

private struct ExportSection: View {
  @EnvironmentObject var desk: Desk
  @State private var file: URL?

  var body: some View {
    Text("Everything in this space, as spreadsheets (CSV) you can open in Numbers or Excel.").font(Face.sans(14)).foregroundStyle(Paper.secondary).padding(.horizontal, 4)
    ListCard {
      ForEach(Array(Export.kinds.enumerated()), id: \.offset) { i, k in
        if i > 0 { Hairline() }
        Button { file = Export.file(k.0, desk) } label: {
          HStack {
            Text(k.1).font(Face.sans(16)).foregroundStyle(Paper.title)
            Spacer()
            Glyph(name: "download", size: 16)
          }
          .frame(minHeight: 52).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
      }
    }
    Color.clear.frame(height: 0).sheet(item: Binding(get: { file.map(ShareItem.init) }, set: { if $0 == nil { file = nil } })) { item in ShareSheet(items: [item.url]) }
  }
}

/* The colours a brand can pick from without a system colour well: the desk's
   default ink, deep and quiet tones that hold up on an invoice, and the
   palette's own fills. Any other is typed as hex. */
enum BrandSwatch {
  static let all = ["#4F5CB2", "#000000", "#2A2E35", "#1A2F5E", "#2F6BFF", "#15B3A4", "#148E54", "#1DBF73",
                    "#CAA234", "#FF8740", "#C2362B", "#EE6AA7", "#7C63F2", "#7D8996", "#B0E1F5", "#FDCA41"]
}
