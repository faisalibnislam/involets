import SwiftUI

/* The window's Settings: the account's, for the space on screen, as the
 * desk's Settings has them — Company (the letterhead), Invoicing (numbering,
 * terms, currency, tax), Payment (how a client is told to pay),
 * Notifications and Wallpaper. In a company's space they are the
 * company's, changed by its owner and admins and read by everyone else.
 * Brand (logo, colours, type), Support and the App Store stay on the desk.
 * What this Mac decides (the Dock, login, the shortcut) is in Involets →
 * Settings… (⌘,) instead. */
struct DeskSettingsView: View {
  @Environment(AppModel.self) private var model
  @State private var tab = "company"

  var body: some View {
    VStack(spacing: 0) {
      Picker("Settings", selection: $tab) {
        Text("Company").tag("company")
        Text("Invoicing").tag("invoicing")
        Text("Payment").tag("payment")
        Text("Notifications").tag("notifications")
        Text("Wallpaper").tag("wallpaper")
      }
      .pickerStyle(.segmented).labelsHidden()
      .frame(maxWidth: 560)
      .padding(.top, 14)
      Group {
        switch tab {
        case "invoicing": InvoicingForm()
        case "payment": PaymentForm()
        case "notifications": NotificationsForm()
        case "wallpaper": WallpaperForm()
        default: CompanyForm()
        }
      }
      .frame(maxWidth: 720)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
    }
  }
}

/* One field of the business row, written as it is typed (the store sends
   a run of edits as one save). */
private struct BizField: View {
  @Environment(AppModel.self) private var model
  var label: String
  var key: WritableKeyPath<BusinessRow, String>
  var prompt = ""
  var axis: Axis = .horizontal

  var body: some View {
    let desk = model.desk
    TextField(label, text: Binding(get: { desk.business[keyPath: key] }, set: { v in
      var b = desk.business; b[keyPath: key] = v; desk.saveBusiness(b)
    }), prompt: Text(prompt), axis: axis)
    .lineLimit(axis == .vertical ? 2...4 : 1...1)
  }
}

private struct OptionalBizField: View {
  @Environment(AppModel.self) private var model
  var label: String
  var key: WritableKeyPath<BusinessRow, String?>
  var prompt = ""

  var body: some View {
    let desk = model.desk
    TextField(label, text: Binding(get: { desk.business[keyPath: key] ?? "" }, set: { v in
      var b = desk.business; b[keyPath: key] = present(v); desk.saveBusiness(b)
    }), prompt: Text(prompt))
  }
}

struct CompanyForm: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    let desk = model.desk
    Form {
      if !desk.canEditBusiness { readOnlyNote }
      Section {
        BizField(label: desk.inCompany ? "Company name" : "Business name", key: \.name, prompt: "Northgate Studio")
        if !desk.inCompany {
          BizField(label: "Contact person", key: \.contactName)
          BizField(label: "Designation", key: \.contactTitle, prompt: "Founder")
        }
        BizField(label: "Address", key: \.address, axis: .vertical)
        BizField(label: "Email", key: \.email)
        BizField(label: "Phone", key: \.phone)
        OptionalBizField(label: "Website", key: \.website)
        OptionalBizField(label: "Tax ID", key: \.taxId)
        OptionalBizField(label: "Registration number", key: \.regNumber)
      } header: {
        Text(desk.inCompany ? "The company" : "Your business")
      } footer: {
        Text("Printed at the top of every invoice.")
      }
      Section {
        Button("Edit the Logo, Colours and Type on the Desk…") { NSWorkspace.shared.open(Client.siteURL("/app?app=brand")) }.buttonStyle(.link)
        if desk.inCompany {
          Button("People and Invitations on the Desk…") { NSWorkspace.shared.open(Client.siteURL("/app?app=settings")) }.buttonStyle(.link)
        }
      }
    }
    .formStyle(.grouped)
    .disabled(!desk.canEditBusiness || desk.readOnly)
  }

  private var readOnlyNote: some View {
    Section { Label("Only the company's owner and admins change these.", systemImage: "lock").foregroundStyle(.secondary) }
  }
}

struct InvoicingForm: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    let desk = model.desk
    Form {
      if !desk.canEditBusiness {
        Section { Label("Only the company's owner and admins change these.", systemImage: "lock").foregroundStyle(.secondary) }
      }
      Section("Numbering") {
        BizField(label: "Prefix", key: \.invoicePrefix, prompt: "INV-")
        TextField("Next number", value: Binding(get: { Int(desk.business.invoiceNext) }, set: { v in
          var b = desk.business; b.invoiceNext = Double(max(1, v)); desk.saveBusiness(b)
        }), format: .number)
        LabeledContent("Next invoice", value: desk.nextNumber())
      }
      Section("Money") {
        Picker("Currency", selection: Binding(get: { desk.business.code }, set: { code in
          var b = desk.business; b.currencyCode = code; b.currency = Self.symbol(code); desk.saveBusiness(b)
        })) {
          ForEach(Array(Set(Currencies.common + [desk.business.code])).sorted(), id: \.self) { Text($0).tag($0) }
        }
        Picker("Payment terms", selection: Binding(get: { desk.business.paymentTerms }, set: { v in
          var b = desk.business; b.paymentTerms = v; desk.saveBusiness(b)
        })) {
          ForEach(Array(Set(["On receipt", "7 days", "14 days", "30 days", "60 days", desk.business.paymentTerms])).sorted { DeskStore.days(fromTerms: $0) < DeskStore.days(fromTerms: $1) }, id: \.self) {
            Text($0).tag($0)
          }
        }
        BizField(label: "Tax name", key: \.taxLabel, prompt: "VAT")
        TextField("Tax rate (%)", value: Binding(get: { desk.business.taxRate }, set: { v in
          var b = desk.business; b.taxRate = max(0, min(100, v)); desk.saveBusiness(b)
        }), format: .number)
      }
      Section {
        BizField(label: "Footer", key: \.footer, prompt: "Thank you for your business.", axis: .vertical)
      } footer: {
        Text("The last line of every invoice.")
      }
    }
    .formStyle(.grouped)
    .disabled(!desk.canEditBusiness || desk.readOnly)
  }

  static func symbol(_ code: String) -> String {
    let f = NumberFormatter()
    f.numberStyle = .currency
    f.locale = Locale(identifier: "en_US")
    f.currencyCode = code
    return f.currencySymbol ?? code
  }
}

/* How a client is told to pay: the saved methods, each printed on the
   invoice (IVPAY's shapes, so the desk reads what is written here). */
struct PaymentForm: View {
  @Environment(AppModel.self) private var model
  @State private var editing: MethodEdit?

  struct MethodEdit: Identifiable { var id = UUID(); var index: Int?; var method: JSON }

  var body: some View {
    let desk = model.desk
    let list = desk.payMethods
    Form {
      Section {
        if list.isEmpty {
          Text("No payment methods yet. Add one and every new invoice says how to pay you.").foregroundStyle(.secondary)
        }
        ForEach(Array(list.enumerated()), id: \.offset) { i, m in
          HStack {
            VStack(alignment: .leading, spacing: 2) {
              HStack {
                Text(PayMethod.title(m)).fontWeight(.medium)
                if m["default"]?.bool == true { Badge(text: "Default", fill: Ink.sentFill) }
              }
              Text(PayMethod.lines(m).prefix(2).joined(separator: " · ")).font(.callout).foregroundStyle(.secondary).lineLimit(1)
            }
            Spacer()
            Button("Edit…") { editing = MethodEdit(index: i, method: m) }.controlSize(.small)
          }
          .contextMenu {
            Button("Edit…") { editing = MethodEdit(index: i, method: m) }
            Button(m["default"]?.bool == true ? "Remove as Default" : "Make Default") {
              var all = list
              let on = m["default"]?.bool != true
              for j in all.indices { all[j]["default"] = (j == i && on) ? .bool(true) : nil }
              desk.setPayMethods(all)
            }
            Button("Delete", role: .destructive) { var all = list; all.remove(at: i); desk.setPayMethods(all) }
          }
        }
        Menu("Add a Method") {
          ForEach(PayMethod.types, id: \.0) { t in
            Button(t.1) { editing = MethodEdit(index: nil, method: .object(["type": .string(t.0)])) }
          }
        }
        .fixedSize()
      } header: { Text("Payment methods") } footer: {
        Text(desk.inCompany ? "The company's, on every invoice it sends." : "Yours, on every invoice you make in your own space.")
      }
    }
    .formStyle(.grouped)
    .disabled(!desk.canEditBusiness || desk.readOnly)
    .sheet(item: $editing) { e in
      MethodSheet(edit: e) { m in
        var all = desk.payMethods
        if let i = e.index { if let m { all[i] = m } else { all.remove(at: i) } } else if let m { all.append(m) }
        desk.setPayMethods(all)
      }
    }
  }
}

struct MethodSheet: View {
  @Environment(\.dismiss) private var dismiss
  var edit: PaymentForm.MethodEdit
  var done: (JSON?) -> Void
  @State private var m: JSON = .object([:])

  private var type: String { m["type"]?.string ?? "other" }

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      Text(PayMethod.title(m)).font(Face.figure(20, .medium)).padding([.horizontal, .top], 20)
      Form {
        if type == "other" {
          field("name", "Method name", "Cryptocurrency")
          field("note", "Instructions", "Please contact me before making payment.", vertical: true)
        }
        if ["payoneer", "stripe", "paypal", "wise"].contains(type) {
          field("link", "Payment link", type == "paypal" ? "paypal.me/mira" : "https://…")
        }
        if type == "paypal" { field("email", "PayPal email", "hello@example.com") }
        if type == "bank" || type == "wise" {
          ForEach(PayMethod.bankFields, id: \.0) { f in field(f.0, f.1, "") }
        }
        if type != "other" { field("extra", "Additional instructions", "Please use the invoice number as the payment reference.", vertical: true) }
      }
      .formStyle(.grouped)
      HStack {
        if edit.index != nil { Button("Delete", role: .destructive) { done(nil); dismiss() } }
        Spacer()
        Button("Cancel") { dismiss() }.keyboardShortcut(.cancelAction)
        Button("Save") {
          var out = m
          if out["id"]?.string == nil { out["id"] = .string("p" + String(UUID().uuidString.prefix(6)).lowercased()) }
          done(out); dismiss()
        }
        .buttonStyle(.pill).keyboardShortcut(.defaultAction)
      }
      .padding(20)
    }
    .frame(width: 480)
    .onAppear { m = edit.method }
  }

  private func field(_ key: String, _ label: String, _ prompt: String, vertical: Bool = false) -> some View {
    TextField(label, text: Binding(get: { m[key]?.string ?? "" }, set: { v in m[key] = v.isEmpty ? nil : .string(v) }),
              prompt: Text(prompt), axis: vertical ? .vertical : .horizontal)
      .lineLimit(vertical ? 2...4 : 1...1)
  }
}

struct NotificationsForm: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    let desk = model.desk
    Form {
      Section {
        Toggle("Email me when a recurring invoice is drafted", isOn: Binding(get: { desk.mailRecurring }, set: { desk.setMailRecurring($0) }))
      } header: { Text("By email") } footer: {
        Text("A recurring project drafts its invoice at the start of each period. The draft also waits on Overview.")
      }
      Section {
        Text("The away question asks, in the panel, about time the clock ran while your Mac was locked or you were away. It is never a notification.")
          .foregroundStyle(.secondary)
      } header: { Text("On this Mac") }
    }
    .formStyle(.grouped)
  }
}

/* The desk's five wallpapers; the pick changes the desk and the phone too. */
struct WallpaperForm: View {
  @Environment(AppModel.self) private var model
  private var walls = Wallpapers.shared

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 12) {
        Text("The picture behind your desk, your phone's home screen and this window's Overview. Involets Bliss is the default.")
          .foregroundStyle(.secondary)
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 200), spacing: 14)], spacing: 14) {
          ForEach(WallpaperInfo.all) { w in
            let on = w.id == walls.current.id
            Button { if !on { model.desk.pickWallpaper(w.id) } } label: {
              VStack(alignment: .leading, spacing: 6) {
                ZStack {
                  w.ground
                  if let img = walls.previews[w.id] { Image(nsImage: img).resizable().aspectRatio(contentMode: .fill) }
                }
                .aspectRatio(16.0 / 10.0, contentMode: .fit)
                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous).strokeBorder(on ? Color.primary : .clear, lineWidth: 2).padding(-3))
                HStack {
                  Text(w.label)
                  Spacer()
                  if on { Image(systemName: "checkmark.circle.fill") }
                }
              }
              .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(w.label)
            .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
          }
        }
      }
      .padding(20)
    }
    .onAppear { walls.loadPreviews() }
  }
}
