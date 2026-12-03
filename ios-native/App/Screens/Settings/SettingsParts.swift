import SwiftUI

/* One of Settings' sections, as SETTINGS_SECTIONS lists them on the desk:
 * the business first, then how it bills, then the desk itself, then the
 * account. Company, Invoicing and Payment are the space's; Profile, Account
 * and Plan are the person's and show only in the personal space; People only
 * in a company's. */
struct SettingsSection: Identifiable, Hashable {
  var id: String
  var label: String
  var icon: String
  var tint: String

  static func list(company: Bool) -> [SettingsSection] {
    var out = [company
      ? SettingsSection(id: "company", label: "Company", icon: "building-2", tint: "peach")
      : SettingsSection(id: "companies", label: "Companies", icon: "building-2", tint: "peach")]
    if company { out.append(SettingsSection(id: "people", label: "People", icon: "users", tint: "sky")) }
    out += [
      SettingsSection(id: "brand", label: "Branding", icon: "palette", tint: "lavender"),
      SettingsSection(id: "invoicing", label: "Invoicing", icon: "file-text", tint: "sage"),
      SettingsSection(id: "time", label: "Time tracking", icon: "clock", tint: "sky"),
      SettingsSection(id: "wallpaper", label: "Wallpaper", icon: "image", tint: "sky"),
      SettingsSection(id: "payment", label: "Payment", icon: "landmark", tint: "sage"),
      SettingsSection(id: "notifications", label: "Notifications", icon: "bell", tint: "butter"),
    ]
    if !company {
      out += [
        SettingsSection(id: "profile", label: "Profile", icon: "user", tint: "lavender"),
        SettingsSection(id: "account", label: "Account", icon: "shield", tint: "cream"),
        SettingsSection(id: "plan", label: "Plan", icon: "credit-card", tint: "sage"),
      ]
    }
    return out
  }

  /* A section this space does not have opens Company (Companies), as the
     desk does; the web's own ids are taken too. */
  static func resolve(_ asked: String, company: Bool) -> String {
    let id: String
    switch asked {
    case "business", "team": id = company ? "company" : "companies"
    case "tracking": id = "time"
    case "payments": id = "payment"
    default: id = asked
    }
    if company && ["profile", "account", "plan", "companies"].contains(id) { return "company" }
    if !company && ["people", "company"].contains(id) { return "companies" }
    return list(company: company).contains { $0.id == id } ? id : (company ? "company" : "companies")
  }
}

/* How a section opens another (Plan from Companies): in the iPad's two
   columns it is picked beside the list; on a phone it is pushed. */
extension EnvironmentValues {
  @Entry var settingsGo: ((String) -> Void)? = nil
}

/* The desk's Card padding="lg" with an h2 (Inter Tight 17) and its line. */
struct SettingsCard<Content: View>: View {
  var title: String?
  var text: String?
  var fill: Color = P.paper
  var gap: CGFloat = 16
  @ViewBuilder var content: Content

  var body: some View {
    Card(padding: 28, fill: fill) {
      VStack(alignment: .leading, spacing: 0) {
        if let title {
          Text(title).font(Typo.display(17, medium: false)).tracking(-0.17).foregroundStyle(P.ink)
            .accessibilityAddTraits(.isHeader)
        }
        if let text {
          Text(text).font(Typo.body).foregroundStyle(P.secondary).fixedSize(horizontal: false, vertical: true)
            .padding(.top, title == nil ? 0 : 4)
        }
        VStack(alignment: .leading, spacing: gap) { content }
          .padding(.top, title == nil && text == nil ? 0 : 18)
      }
    }
  }
}

/* The desk's Toggle with a label and a line: the switch first, the words
   beside it. */
struct SettingToggle: View {
  var label: String
  var detail: String?
  @Binding var isOn: Bool
  var disabled = false

  var body: some View {
    Button { if !disabled { isOn.toggle() } } label: {
      HStack(alignment: detail == nil ? .center : .top, spacing: 12) {
        Capsule()
          .fill(isOn ? Color.black : P.grey1)
          .overlay { if !isOn { Capsule().strokeBorder(P.subtle, lineWidth: 1) } }
          .frame(width: 44, height: 26)
          .overlay(alignment: isOn ? .trailing : .leading) {
            Circle().fill(.white).frame(width: 20, height: 20).padding(3).elevation(.xs)
          }
          .animation(.spring(response: 0.22, dampingFraction: 0.8), value: isOn)
        VStack(alignment: .leading, spacing: 2) {
          Text(label).font(Typo.bodyMedium).foregroundStyle(P.ink)
          if let detail { Text(detail).font(Typo.supporting).foregroundStyle(P.secondary).fixedSize(horizontal: false, vertical: true) }
        }
        Spacer(minLength: 0)
      }
      .frame(minHeight: 30)
      .contentShape(.rect)
    }
    .buttonStyle(.plain)
    .opacity(disabled ? 0.45 : 1)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(label)
    .accessibilityHint(detail ?? "")
    .accessibilityValue(isOn ? "On" : "Off")
    .accessibilityAddTraits(.isButton)
    .sensoryFeedback(.selection, trigger: isOn)
  }
}

/* A PillField with the desk's hint under it. */
struct HintField: View {
  var label: String
  var placeholder = ""
  @Binding var text: String
  var hint: String?
  var keyboard: UIKeyboardType = .default
  var content: UITextContentType?
  var secure = false
  var locked = false

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      PillField(label, placeholder: placeholder, text: $text, secure: secure, keyboard: keyboard, content: content)
        .textInputAutocapitalization(keyboard == .emailAddress || keyboard == .URL ? .never : nil)
        .autocorrectionDisabled(keyboard == .emailAddress || keyboard == .URL)
        .disabled(locked)
        .opacity(locked ? 0.7 : 1)
      if let hint { Text(hint).font(Typo.supporting).foregroundStyle(P.muted).fixedSize(horizontal: false, vertical: true) }
    }
  }
}

/* Two fields side by side in a window, one above the other on a phone
   (the desk's 1fr 1fr grid wraps at 240). */
struct FieldPair<A: View, B: View>: View {
  @Environment(\.phone) private var phone
  @ViewBuilder var a: A
  @ViewBuilder var b: B

  var body: some View {
    if phone {
      VStack(alignment: .leading, spacing: 16) { a; b }
    } else {
      HStack(alignment: .top, spacing: 16) { a.frame(maxWidth: .infinity); b.frame(maxWidth: .infinity) }
    }
  }
}

/* The design system's Badge: 22 tall, a pill, 13 Medium. */
struct SettingsBadge: View {
  enum Tone { case neutral, success, warning, outline, danger }
  var text: String
  var tone: Tone = .neutral
  var icon: String?

  init(_ text: String, tone: Tone = .neutral, icon: String? = nil) { self.text = text; self.tone = tone; self.icon = icon }

  private var fill: Color {
    switch tone {
    case .neutral: P.grey1
    case .success: P.paidSurface
    case .warning: P.unbilledSurface
    case .outline: .white
    case .danger: P.overdueSurface
    }
  }

  var body: some View {
    HStack(spacing: 5) {
      if let icon { Icon(icon, size: 12) }
      Text(text).font(Typo.sans(13, medium: true)).lineLimit(1)
    }
    .foregroundStyle(tone == .danger ? P.redInk : P.ink)
    .padding(.horizontal, 9)
    .frame(height: 22)
    .background(fill, in: Capsule())
    .overlay(Capsule().strokeBorder(tone == .outline ? P.subtle : Color.black.opacity(0.06), lineWidth: 1))
    .fixedSize()
  }
}

/* A tinted square with a Lucide glyph: the desk's section and notice tiles. */
struct TintTile: View {
  var icon: String
  var tint: String
  var size: CGFloat = 26
  var glyph: CGFloat = 14
  var radius: CGFloat = Radius.sm
  var edge = false

  var body: some View {
    RoundedRectangle(cornerRadius: radius, style: .continuous)
      .fill(TintTile.paper(tint))
      .frame(width: size, height: size)
      .overlay { if edge { RoundedRectangle(cornerRadius: radius, style: .continuous).strokeBorder(Color.black.opacity(0.10), lineWidth: 1) } }
      .overlay { Icon(icon, size: glyph).foregroundStyle(P.ink) }
      .accessibilityHidden(true)
  }

  /* --paper-<tint> in skin.css (coral is the overdue paper) */
  static func paper(_ tint: String) -> Color {
    switch tint {
    case "coral": P.coral
    case "sky": P.sky
    case "cream": P.grey1
    default: Tint.of(tint).paper
    }
  }
}

/* "Open on the desk": what the phone cannot do yet, in the browser. */
struct DeskLinkButton: View {
  var title = "Open on the desk"
  var path: String
  @Environment(\.openURL) private var openURL

  var body: some View {
    PaperButton(title, icon: "external-link", kind: .secondary, size: .sm) { openURL(Client.siteURL(path)) }
  }
}

/* The six digits from an authenticator, for an act the server guards
   (StepUp in involets-2fa.jsx). */
struct StepUpSheet: View {
  var what: String
  var onPass: () -> Void
  @Environment(Overlay.self) private var overlay
  @State private var code = ""
  @State private var bad: String?
  @State private var busy = false

  var body: some View {
    SheetLayout(title: "Enter your code", subtitle: "\(what) asks for the six digits from your authenticator app.",
                primary: busy ? "Checking…" : "Confirm", primaryDisabled: code.count != 6 || busy, onPrimary: submit) {
      PillField(placeholder: "123456", text: $code, keyboard: .numberPad, content: .oneTimeCode)
        .onChange(of: code) { _, v in
          let digits = String(v.filter(\.isNumber).prefix(6))
          if digits != v { code = digits }
          bad = nil
        }
      if let bad { Text(bad).font(Typo.supporting).foregroundStyle(P.redInk) }
    }
  }

  private func submit() {
    busy = true
    Task {
      let err = await Client.shared.verify2fa(code)
      busy = false
      if let err { bad = err; code = ""; return }
      overlay.dismissSheet()
      onPass()
    }
  }
}

/* "Type leave to confirm": a word typed back before something that cannot
   be undone (LeaveCompany, DeleteCompany on the desk). */
struct TypeToConfirmSheet: View {
  var title: String
  var message: String
  var word: String
  var button: String
  var busyButton: String
  var icon: String
  var run: () async -> String?
  @Environment(Overlay.self) private var overlay
  @State private var typed = ""
  @State private var busy = false
  @State private var error: String?

  private var match: Bool { typed.trimmingCharacters(in: .whitespaces).lowercased() == word }

  var body: some View {
    SheetLayout(title: title, subtitle: message, cancel: nil) {
      PillField("Type \(word) to confirm", placeholder: word, text: $typed)
        .textInputAutocapitalization(.never).autocorrectionDisabled()
        .onSubmit(go)
      if let error { Text(error).font(Typo.supporting).foregroundStyle(P.redInk) }
      HStack(spacing: 10) {
        PaperButton("Cancel", kind: .ghost, fill: true) { if !busy { overlay.dismissSheet() } }
        PaperButton(busy ? busyButton : button, icon: icon, kind: .danger, fill: true, action: go)
          .disabled(!match || busy)
      }
      .padding(.top, 6)
    }
  }

  private func go() {
    guard match, !busy else { return }
    busy = true
    Task {
      let err = await run()
      busy = false
      if let err { error = err } else { overlay.dismissSheet() }
    }
  }
}

/* "3 Dec 2026" from the server's milliseconds */
func settingsDate(_ ms: Double?) -> String {
  guard let ms, ms > 0 else { return "" }
  return settingsDateFormat.string(from: Date(timeIntervalSince1970: ms / 1000))
}

private let settingsDateFormat: DateFormatter = {
  let f = DateFormatter()
  f.locale = Locale(identifier: "en_GB")
  f.dateFormat = "d MMM yyyy"
  return f
}()

/* someone to draw with AvatarView */
func settingsWho(name: String?, email: String?, avatar: String?, photo: String?) -> Snapshot.Who? {
  var o: [String: Any] = [:]
  if let name { o["name"] = name }
  if let email { o["email"] = email }
  if let avatar { o["avatar"] = avatar }
  if let photo { o["photo"] = photo }
  return Wire.decode(Snapshot.Who.self, from: o)
}
