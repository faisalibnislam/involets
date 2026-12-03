import SwiftUI

/* Bindings that write one field of the space's business row and save it
   (desk:save takes it with the records, a moment later). A member of a
   company reads them: saveBusiness refuses their writes. */
extension DeskStore {
  func biz(_ key: WritableKeyPath<BusinessRow, String>) -> Binding<String> {
    Binding(get: { self.business[keyPath: key] }, set: { v in
      var b = self.business
      b[keyPath: key] = v
      self.saveBusiness(b)
    })
  }

  func biz(_ key: WritableKeyPath<BusinessRow, String?>) -> Binding<String> {
    Binding(get: { self.business[keyPath: key] ?? "" }, set: { v in
      var b = self.business
      b[keyPath: key] = v.trimmingCharacters(in: .whitespaces).isEmpty ? nil : v
      self.saveBusiness(b)
    })
  }
}

/* The letterhead's contact lines, as Company and Branding draw them. */
struct BusinessContactFields: View {
  var locked = false
  @Environment(DeskStore.self) private var desk

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text("Address").font(Typo.supportingMedium).foregroundStyle(P.secondary)
      PaperTextArea(placeholder: "", text: desk.biz(\.address)).disabled(locked)
    }
    FieldPair {
      HintField(label: "Email", text: desk.biz(\.email), keyboard: .emailAddress, content: .emailAddress, locked: locked)
    } b: {
      HintField(label: "Phone", text: desk.biz(\.phone), keyboard: .phonePad, content: .telephoneNumber, locked: locked)
    }
    HintField(label: "Website", placeholder: "Optional", text: desk.biz(\.website), keyboard: .URL, content: .URL, locked: locked)
    FieldPair {
      HintField(label: "Tax ID", placeholder: "Optional", text: desk.biz(\.taxId), hint: "VAT, GST, EIN or BIN number", locked: locked)
    } b: {
      HintField(label: "Registration number", placeholder: "Optional", text: desk.biz(\.regNumber), hint: "Both print on every invoice when set", locked: locked)
    }
  }
}

// MARK: - Branding

/* Settings → Branding. In the personal space it is your letterhead (who
 * you are, as printed on every invoice) and its look together; in a
 * company's space only the look. The look is edited in the Brand app. */
struct BrandingSection: View {
  @Environment(DeskStore.self) private var desk
  @Environment(DeskNav.self) private var nav

  var body: some View {
    if desk.inCompany {
      if !desk.canEditBusiness {
        Text("\(desk.team?.name ?? "The company")'s branding is on every invoice it sends. Only \(desk.team?.name ?? "the company")'s owner and admins can change them.")
          .font(Typo.body).foregroundStyle(P.secondary).fixedSize(horizontal: false, vertical: true)
      }
    } else {
      SettingsCard(title: "Who you are", text: "This appears at the top of every invoice you send.") {
        HintField(label: "Business name", text: desk.biz(\.name), hint: "What invoices are issued by (your own name is under Profile)")
        FieldPair {
          HintField(label: "Contact person", placeholder: "Optional", text: desk.biz(\.contactName))
        } b: {
          HintField(label: "Designation", placeholder: "Optional", text: desk.biz(\.contactTitle), hint: "Both print under the name on every invoice")
        }
        BusinessContactFields()
      }
    }
    SettingsCard(title: "Invoice branding", text: "The logo, colours and type on every invoice \(desk.inCompany ? (desk.team?.name ?? "the company") + " sends" : "you send"). They are set in the Brand app.") {
      PaperButton("Open Brand", icon: "palette", kind: .secondary) { nav.open(.brand) }
    }
  }
}

// MARK: - Invoicing

struct InvoicingSection: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay

  private static let terms = ["14 days", "30 days", "On receipt"]

  var body: some View {
    let locked = !desk.canEditBusiness
    if desk.inCompany && locked { LockNote(lead: "\(desk.team?.name ?? "The company")'s invoice defaults.") }
    SettingsCard(title: "Defaults") {
      FieldPair {
        HintField(label: "Number prefix", text: desk.biz(\.invoicePrefix), locked: locked)
          .textInputAutocapitalization(.characters)
      } b: {
        HintField(label: "Next number", text: Binding(
          get: { String(Int(desk.business.invoiceNext)) },
          set: { v in
            var b = desk.business
            b.invoiceNext = Double(max(1, Int(v.filter(\.isNumber)) ?? 1))
            desk.saveBusiness(b)
          }), hint: "Next invoice: " + desk.nextNumber(), keyboard: .numberPad, locked: locked)
      }
      FieldPair {
        VStack(alignment: .leading, spacing: 6) {
          CurrencyField(code: desk.business.code) { setCurrency($0) }.disabled(locked)
          Text("Held as an ISO code, so a shared symbol is never ambiguous").font(Typo.supporting).foregroundStyle(P.muted)
        }
      } b: {
        let options = (Self.terms.contains(desk.business.paymentTerms) ? Self.terms : Self.terms + [desk.business.paymentTerms]).map { ($0, $0) }
        PickerField(label: "Payment terms", options: options, selection: desk.biz(\.paymentTerms)).disabled(locked)
      }
      FieldPair {
        HintField(label: "Tax name", text: desk.biz(\.taxLabel), locked: locked)
      } b: {
        HintField(label: "Tax rate", text: Binding(
          get: { Money.plain(desk.business.taxRate) + "%" },
          set: { v in
            var b = desk.business
            b.taxRate = Double(v.filter { $0.isNumber || $0 == "." }) ?? 0
            desk.saveBusiness(b)
          }), keyboard: .decimalPad, locked: locked)
      }
    }
    SettingsCard(title: "Payment & footer") {
      VStack(alignment: .leading, spacing: 6) {
        PaperTextArea(label: "Payment instructions", placeholder: "", text: desk.biz(\.payment)).disabled(locked)
        Text("Shown in a tinted block near the bottom of every invoice").font(Typo.supporting).foregroundStyle(P.muted)
      }
      PaperTextArea(label: "Footer message", placeholder: "", text: desk.biz(\.footer)).disabled(locked)
    }
  }

  private func setCurrency(_ code: String) {
    var b = desk.business
    b.currencyCode = code
    let f = NumberFormatter(); f.numberStyle = .currency; f.currencyCode = code
    b.currency = f.currencySymbol ?? code
    desk.saveBusiness(b)
  }
}

/* The desk's CurrencyPicker: a pill with the code and its name; every ISO
   4217 code, searchable, in a sheet. */
struct CurrencyField: View {
  var code: String
  var onPick: (String) -> Void
  @Environment(Overlay.self) private var overlay

  static var all: [(String, String)] {
    Locale.commonISOCurrencyCodes.map { ($0, "\($0) · \(Locale.current.localizedString(forCurrencyCode: $0) ?? $0)") }
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text("Currency").font(Typo.supportingMedium).foregroundStyle(P.secondary)
      Button {
        overlay.present { SearchPickSheet(title: "Currency", placeholder: "Search currencies", options: Self.all, selected: code, onPick: onPick) }
      } label: {
        PillLabel(text: "\(code) · \(Locale.current.localizedString(forCurrencyCode: code) ?? code)")
      }
      .buttonStyle(.plain)
      .accessibilityLabel("Currency")
      .accessibilityValue(code)
    }
  }
}

/* A pill that looks like a select: the value and a chevron. */
struct PillLabel: View {
  var text: String

  var body: some View {
    HStack(spacing: 9) {
      Text(text).font(Typo.input).foregroundStyle(P.ink).lineLimit(1)
      Spacer(minLength: 6)
      Icon("chevron-down", size: 16).foregroundStyle(P.muted)
    }
    .padding(.horizontal, 14)
    .frame(height: 44)
    .background(Color.white, in: Capsule())
    .overlay(Capsule().strokeBorder(P.subtle, lineWidth: 1))
    .contentShape(Capsule())
  }
}

/* A long list to choose from (currencies, time zones): a search field over
   the rows, the chosen one ticked. */
struct SearchPickSheet: View {
  var title: String
  var placeholder: String
  var options: [(String, String)]
  var selected: String
  var onPick: (String) -> Void
  @Environment(Overlay.self) private var overlay
  @State private var query = ""

  var body: some View {
    let q = query.trimmingCharacters(in: .whitespaces).lowercased()
    let shown = q.isEmpty ? options : options.filter { $0.1.lowercased().contains(q) }
    SheetLayout(title: title, cancel: nil) {
      SearchField(placeholder: placeholder, text: $query)
      LazyVStack(spacing: 0) {
        ForEach(shown.prefix(400), id: \.0) { o in
          Button {
            onPick(o.0)
            overlay.dismissSheet()
          } label: {
            HStack {
              Text(o.1).font(Typo.body).foregroundStyle(P.ink).lineLimit(1)
              Spacer()
              if o.0 == selected { Icon("check", size: 16).foregroundStyle(P.ink) }
            }
            .padding(.horizontal, 6)
            .frame(minHeight: 46)
            .contentShape(.rect)
          }
          .buttonStyle(RowPress())
          Rule()
        }
      }
    }
  }
}

// MARK: - Time tracking

struct TimeTrackingSection: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay
  @Environment(\.openURL) private var openURL

  private static let chromeStore = URL(string: "https://chromewebstore.google.com/detail/involets/nfpnodnmfkdggjkoabhlpjnllkikemma")!

  var body: some View {
    SettingsCard(title: "Time tracking", gap: 18) {
      SettingToggle(label: "New entries are billable by default", detail: "You can still mark a single entry as non-billable.",
                    isOn: Binding(get: { desk.track("billable", default: true) }, set: { desk.setTrack("billable", $0) }))
      SettingToggle(label: "Round entries to 15 minutes", detail: "Applied when the timer stops, never to time you typed yourself.",
                    isOn: Binding(get: { desk.track("round", default: false) }, set: { desk.setTrack("round", $0) }))
      zone
    }
    promo(icon: "chrome", title: "Chrome extension",
          text: "Start and stop the timer without opening Involets. Pick a project, hit start, see today's total. A 380px popup and nothing more.",
          button: "Add to Chrome", buttonIcon: "chrome") { openURL(Self.chromeStore) }
    promo(icon: "laptop", title: "Mac app",
          text: "The same timer in your Mac's menu bar, with the running time beside your clock. For macOS 26 or later, Apple silicon and Intel; older Macs get the previous version from the Mac app page.",
          button: "Download for Mac", buttonIcon: "download") { openURL(Client.siteURL("/mac")) }
  }

  /* The zone every clock and every "today" reads, an IANA name. The
     personal space's; a company's space shows it. */
  private var zone: some View {
    let detected = TimeZone.current.identifier
    let set = desk.business.timeZone
    let options = [("", "Detect automatically (\(detected))")] + TimeZone.knownTimeZoneIdentifiers.map { ($0, $0.replacingOccurrences(of: "_", with: " ")) }
    return VStack(alignment: .leading, spacing: 6) {
      Text("Time zone").font(Typo.supportingMedium).foregroundStyle(P.ink)
      Button {
        overlay.present {
          SearchPickSheet(title: "Time zone", placeholder: "Search time zones", options: options, selected: set) { z in
            var b = desk.business; b.timeZone = z; desk.saveBusiness(b)
          }
        }
      } label: {
        PillLabel(text: set.isEmpty ? "Detect automatically (\(detected))" : set.replacingOccurrences(of: "_", with: " "))
      }
      .buttonStyle(.plain)
      .disabled(!desk.canEditBusiness)
      .accessibilityLabel("Time zone")
      Text(set.isEmpty ? "Following this \(UIDeviceShim.isPad ? "iPad" : "iPhone"), which says \(now(detected))." : "The desk reads \(now(set)) there now.")
        .font(Typo.supporting).foregroundStyle(P.muted)
    }
  }

  private func now(_ zone: String) -> String {
    let f = DateFormatter()
    f.timeZone = TimeZone(identifier: zone)
    f.dateFormat = "h:mm a"
    return f.string(from: Date())
  }

  private func promo(icon: String, title: String, text: String, button: String, buttonIcon: String, action: @escaping () -> Void) -> some View {
    Card(padding: 28, fill: P.sky) {
      HStack(alignment: .top, spacing: 18) {
        RoundedRectangle(cornerRadius: Radius.md, style: .continuous).fill(P.paper)
          .frame(width: 52, height: 52)
          .overlay(RoundedRectangle(cornerRadius: Radius.md, style: .continuous).strokeBorder(Color.black.opacity(0.10), lineWidth: 1))
          .elevation(.sm)
          .overlay { Icon(icon, size: 28).foregroundStyle(P.ink) }
          .accessibilityHidden(true)
        VStack(alignment: .leading, spacing: 6) {
          Text(title).font(Typo.display(17, medium: false)).foregroundStyle(P.ink)
          Text(text).font(Typo.body).foregroundStyle(P.secondary).lineSpacing(3).fixedSize(horizontal: false, vertical: true)
          PaperButton(button, icon: buttonIcon, action: action).padding(.top, 8)
        }
      }
    }
  }
}

// MARK: - Wallpaper

/* The five wallpapers (WallpaperScreen): each a card with its preview and
   the desk's shapes drawn over it; the desk's own choice, shared with it. */
struct WallpaperSection: View {
  @Environment(DeskStore.self) private var desk
  private var walls: Wallpapers { Wallpapers.shared }

  var body: some View {
    LazyVGrid(columns: [GridItem(.adaptive(minimum: 228), spacing: 18)], spacing: 18) {
      ForEach(WallpaperInfo.all) { w in
        let on = walls.current.id == w.id
        Button { withAnimation(.smooth) { desk.pickWallpaper(w.id) } } label: {
          VStack(alignment: .leading, spacing: 0) {
            Color.clear
              .frame(height: 128)
              .frame(maxWidth: .infinity)
              .background(w.ground)
              .overlay {
                if let img = walls.preview(w) { Image(uiImage: img).resizable().scaledToFill() }
              }
              .overlay(alignment: .topLeading) { shapes }
              .clipShape(.rect(cornerRadius: Radius.md, style: .continuous))
              .overlay(RoundedRectangle(cornerRadius: Radius.md, style: .continuous).strokeBorder(Color.black.opacity(0.1), lineWidth: 1))
            HStack(spacing: 8) {
              Text(w.label).font(Typo.bodyMedium).foregroundStyle(P.ink)
              Spacer(minLength: 4)
              if w.isDefault { Text("Default").eyebrow() }
              if on { Icon("check", size: 16).foregroundStyle(P.ink) }
            }
            .padding(.horizontal, 4).padding(.top, 10).padding(.bottom, 2)
          }
          .padding(10)
          .paper(Radius.lg, elevation: on ? .md : .sm, edge: on ? P.strong : P.hairline)
          .contentShape(.rect)
        }
        .buttonStyle(PressScale(scale: 0.98))
        .accessibilityLabel(w.label)
        .accessibilityAddTraits(on ? .isSelected : [])
      }
    }
    .sensoryFeedback(.selection, trigger: walls.current.id)
    .onAppear { walls.loadPreviews() }
  }

  /* a menu bar, a window and a dock, faintly */
  private var shapes: some View {
    GeometryReader { geo in
      ZStack(alignment: .topLeading) {
        RoundedRectangle(cornerRadius: 6).fill(.white.opacity(0.72))
          .frame(width: 52, height: 34).offset(x: 10, y: 10)
        RoundedRectangle(cornerRadius: 7).fill(.white)
          .overlay(RoundedRectangle(cornerRadius: 7).strokeBorder(P.hairline, lineWidth: 1))
          .frame(width: max(0, geo.size.width - 84), height: max(0, geo.size.height - 42)).offset(x: 72, y: 16)
          .elevation(.xs)
        Capsule().fill(.white.opacity(0.72))
          .frame(width: 68, height: 14).offset(x: geo.size.width / 2 - 34, y: geo.size.height - 22)
      }
    }
    .accessibilityHidden(true)
  }
}

// MARK: - Payment

/* Settings → Payment (PaymentMethodsScreen): the payment details put on
 * invoices, saved once. A company's on its business row (its owner and
 * admins change them), the personal space's in the desk's state. */
struct PaymentSection: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay

  var body: some View {
    let readOnly = desk.inCompany && !desk.canEditBusiness
    let methods = desk.payMethods
    SettingsCard {
      WrapRow {
        VStack(alignment: .leading, spacing: 4) {
          Text("Payment methods").font(Typo.display(17, medium: false)).foregroundStyle(P.ink)
          Text(readOnly
               ? "\(desk.team?.name ?? "The company")'s payment methods, printed on its invoices. Only \(desk.team?.name ?? "the company")'s owner and admins can change them."
               : "The payment details you commonly put on your invoices. Saved here so you don't type them twice.")
            .font(Typo.body).foregroundStyle(P.secondary).fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
      } trail: {
        if !readOnly { PaperButton("Add payment method", icon: "plus", size: .sm) { add() } }
      }
      if methods.isEmpty {
        VStack(spacing: 10) {
          Circle().fill(P.sky).frame(width: 62, height: 62).overlay { Icon("landmark", size: 26).foregroundStyle(P.ink) }
          Text("Nothing saved yet").font(Typo.display(20)).foregroundStyle(P.ink)
          Text(readOnly ? "Its owner or an admin adds them here." : "Add your bank details or a payment link and it will be one click on every invoice from now on.")
            .font(Typo.body).foregroundStyle(P.secondary).multilineTextAlignment(.center)
          if !readOnly { PaperButton("Add payment method", icon: "plus", kind: .secondary) { add() }.padding(.top, 6) }
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 24)
      } else {
        VStack(spacing: 0) {
          ForEach(Array(methods.enumerated()), id: \.offset) { i, m in
            if i > 0 { Rule() }
            row(m, readOnly: readOnly)
          }
        }
        .paper(Radius.lg, elevation: .xs, edge: P.hairline)
      }
    }
    Notice(tone: .info, title: "Involets doesn't process payments",
           text: "These are details Involets prints on your invoice. Your client pays you directly, the way they always have. Nothing is connected to a payment service, and no account is linked.")
  }

  private func row(_ m: JSON, readOnly: Bool) -> some View {
    let kind = PayKind.of(m["type"]?.string)
    return WrapRow {
      TintTile(icon: kind.icon, tint: kind.tint, size: 34, glyph: 16, edge: true)
      VStack(alignment: .leading, spacing: 1) {
        HStack(spacing: 7) {
          Text(PayKind.title(m)).font(Typo.bodyMedium).foregroundStyle(P.ink).lineLimit(1)
          if m["default"]?.bool == true { SettingsBadge("Default", tone: .outline) }
        }
        Text(PayKind.summary(m)).font(Typo.supporting).foregroundStyle(P.muted).lineLimit(1)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    } trail: {
      if !readOnly {
        PaperButton("Edit", icon: "pencil", kind: .ghost, size: .sm) { edit(m) }
        IconButton("ellipsis", label: "\(PayKind.title(m)) options", size: 32, kind: .ghost) {
          let isDefault = m["default"]?.bool == true
          overlay.showMenu([
            .init(title: isDefault ? "Remove as default" : "Make default", icon: "star") { setDefault(isDefault ? nil : m["id"]?.string) },
            .divider(),
            .init(title: "Delete", icon: "trash-2", danger: true) { delete(m) },
          ], title: PayKind.title(m))
        }
      }
    }
    .padding(.horizontal, 16).padding(.vertical, 13)
  }

  private func add() {
    overlay.present { PayKindSheet { kind in
      overlay.present { PayMethodSheet(draft: .object(["type": .string(kind)])) { save($0) } }
    } }
  }

  private func edit(_ m: JSON) {
    overlay.present { PayMethodSheet(draft: m) { save($0) } }
  }

  private func save(_ m: JSON) {
    var row = m
    let id = m["id"]?.string ?? "pay-" + String(Int.random(in: 0..<2_176_782_336), radix: 36)
    row["id"] = .string(id)
    var list = desk.payMethods
    if let i = list.firstIndex(where: { $0["id"]?.string == id }) { list[i] = row } else { list.append(row) }
    desk.savePayMethods(list)
    overlay.say("\(PayKind.title(row)) saved")
  }

  private func setDefault(_ id: String?) {
    desk.savePayMethods(desk.payMethods.map { var x = $0; x["default"] = .bool(x["id"]?.string == id); return x })
  }

  private func delete(_ m: JSON) {
    overlay.confirm("Delete \(PayKind.title(m))?", message: "Invoices you have already made keep the details they were made with. Only future invoices are affected.", confirm: "Delete") {
      desk.savePayMethods(desk.payMethods.filter { $0["id"]?.string != m["id"]?.string })
      overlay.say("\(PayKind.title(m)) deleted")
    }
  }
}

/* The six kinds of payment method (TYPES in involets-payments.jsx). */
struct PayKind {
  var id: String
  var label: String
  var blurb: String
  var icon: String
  var tint: String
  var link = false
  var email = false
  var bankToo = false
  var custom = false
  var fields: [(String, String, String)] = []

  static let bankFields: [(String, String, String)] = [
    ("bank", "Bank name", "HSBC"), ("holder", "Account holder", "Mira Alvarez"), ("number", "Account number", "12345678"),
    ("iban", "IBAN", "GB29 NWBK 6016 1331 9268 19"), ("swift", "SWIFT / BIC", "HBUKGB4B"), ("routing", "Routing number", "026009593"),
    ("sort", "Sort code", "40-47-84"), ("branch", "Branch", "London, Canary Wharf"),
  ]

  static let all: [PayKind] = [
    PayKind(id: "bank", label: "Bank transfer", blurb: "Bank account details", icon: "landmark", tint: "sky", fields: bankFields),
    PayKind(id: "payoneer", label: "Payoneer", blurb: "Payment link", icon: "link", tint: "peach", link: true),
    PayKind(id: "stripe", label: "Stripe", blurb: "Payment link", icon: "credit-card", tint: "lavender", link: true),
    PayKind(id: "paypal", label: "PayPal", blurb: "Payment link or email", icon: "mail", tint: "sky", link: true, email: true),
    PayKind(id: "wise", label: "Wise", blurb: "Payment link or bank details", icon: "send", tint: "sage", link: true, bankToo: true),
    PayKind(id: "other", label: "Other", blurb: "Custom instructions", icon: "circle-ellipsis", tint: "cream", custom: true),
  ]

  static func of(_ id: String?) -> PayKind { all.first { $0.id == id } ?? all[5] }

  var formFields: [(String, String, String)] { fields.isEmpty && bankToo ? Array(Self.bankFields.prefix(5)) : fields }

  static func title(_ m: JSON) -> String {
    m["type"]?.string == "other" ? (m["name"]?.string.flatMap { $0.isEmpty ? nil : $0 } ?? "Other") : of(m["type"]?.string).label
  }

  static func summary(_ m: JSON) -> String {
    let k = of(m["type"]?.string)
    func v(_ key: String) -> String { m[key]?.string ?? "" }
    if k.id == "bank" {
      let n = v("number")
      let s = [v("bank"), n.isEmpty ? v("iban") : "•••• " + String(n.suffix(4))].filter { !$0.isEmpty }.joined(separator: " · ")
      return s.isEmpty ? "Bank details" : s
    }
    if k.id == "other" { return v("name").isEmpty ? "Custom" : v("name") }
    let link = v("link").replacingOccurrences(of: "^https?://", with: "", options: [.regularExpression, .caseInsensitive])
      .replacingOccurrences(of: "/$", with: "", options: .regularExpression)
    if !link.isEmpty { return link }
    return v("email").isEmpty ? k.blurb : v("email")
  }
}

/* Add payment method: choose the kind first. */
struct PayKindSheet: View {
  var onPick: (String) -> Void
  @Environment(Overlay.self) private var overlay

  var body: some View {
    SheetLayout(title: "Add payment method", subtitle: "Choose how your client can pay. Involets doesn't process payments.") {
      VStack(spacing: 8) {
        ForEach(PayKind.all, id: \.id) { k in
          Button {
            overlay.dismissSheet()
            onPick(k.id)
          } label: {
            HStack(spacing: 12) {
              TintTile(icon: k.icon, tint: k.tint, size: 34, glyph: 16, edge: true)
              VStack(alignment: .leading, spacing: 1) {
                Text(k.label).font(Typo.bodyMedium).foregroundStyle(P.ink)
                Text(k.blurb).font(Typo.supporting).foregroundStyle(P.muted)
              }
              Spacer()
              Icon("chevron-right", size: 14).foregroundStyle(P.faint)
            }
            .padding(.horizontal, 14).padding(.vertical, 10)
            .paper(Radius.md, elevation: .xs, edge: P.hairline)
            .contentShape(.rect)
          }
          .buttonStyle(PressScale(scale: 0.98))
        }
      }
    }
  }
}

/* A payment method's details, by its kind. */
struct PayMethodSheet: View {
  var onSave: (JSON) -> Void
  @State private var draft: JSON
  @Environment(Overlay.self) private var overlay

  init(draft: JSON, onSave: @escaping (JSON) -> Void) {
    self._draft = State(initialValue: draft)
    self.onSave = onSave
  }

  private var kind: PayKind { PayKind.of(draft["type"]?.string) }

  private func field(_ key: String) -> Binding<String> {
    Binding(get: { draft[key]?.string ?? "" }, set: { draft[key] = .string($0) })
  }

  private var badLink: Bool {
    let t = (draft["link"]?.string ?? "").trimmingCharacters(in: .whitespaces)
    guard !t.isEmpty else { return false }
    return t.range(of: #"^(https?://)?[\w-]+(\.[\w-]+)+([/?#][^\s]*)?$"#, options: [.regularExpression, .caseInsensitive]) == nil
  }

  var body: some View {
    SheetLayout(title: kind.custom ? (draft["name"]?.string.flatMap { $0.isEmpty ? nil : $0 } ?? "Custom payment") : kind.label,
                subtitle: kind.link ? "Your own payment link. Involets does not connect to or manage this service." : "These details are printed on your invoice.",
                primary: draft["id"] == nil ? "Add payment method" : "Save changes", primaryDisabled: badLink,
                onPrimary: { overlay.dismissSheet(); onSave(draft) }) {
      if kind.custom {
        HintField(label: "Method name", placeholder: "Cryptocurrency", text: field("name"), hint: "Whatever your client will recognise")
        PaperTextArea(label: "Instructions", placeholder: "Please contact me before making payment.", text: field("note"))
      }
      if kind.link {
        VStack(alignment: .leading, spacing: 6) {
          PillField("Payment link", placeholder: kind.id == "paypal" ? "paypal.me/mira" : "https://…", text: field("link"), keyboard: .URL, content: .URL)
            .textInputAutocapitalization(.never).autocorrectionDisabled()
          Text(badLink ? "Please enter a valid payment link." : "Your own link, made in \(kind.label). Paste it as it is.")
            .font(Typo.supporting).foregroundStyle(badLink ? P.redInk : P.muted)
        }
      }
      if kind.email {
        HintField(label: "PayPal email", placeholder: "hello@example.com", text: field("email"), hint: "Optional. Some clients prefer an address to a link.", keyboard: .emailAddress)
      }
      ForEach(kind.formFields, id: \.0) { f in
        HintField(label: f.1, placeholder: f.2, text: field(f.0))
      }
      if !kind.custom {
        VStack(alignment: .leading, spacing: 6) {
          PaperTextArea(label: "Additional instructions", placeholder: "Please use the invoice number as the payment reference.", text: field("extra"))
          Text("Optional").font(Typo.supporting).foregroundStyle(P.muted)
        }
      }
    }
  }
}
