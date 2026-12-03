import SwiftUI
import PhotosUI

/* New client and Edit client, the desk's dialog as a bottom sheet: the logo
 * (cut square to 128px), the name, the contact person and email, the phone
 * and website, the billing address and the billing currency. Delete client
 * is here, at the foot, behind a question, as on the desk. */
struct ClientEditor: View {
  var clientID: String?
  /* made from a project's "Add client": the new client lands on it */
  var forProject: String?
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay
  @Environment(DeskNav.self) private var nav

  @State private var c = ClientRow(id: "")
  @State private var ready = false
  @State private var photo: PhotosPickerItem?

  private var editing: Bool { clientID != nil }

  var body: some View {
    SheetLayout(title: editing ? "Edit client" : "New client",
                subtitle: editing ? "Changes apply to future invoices." : "Only the name is required. The rest can wait.",
                primary: editing ? "Save client" : "Add client",
                primaryDisabled: c.name.trimmingCharacters(in: .whitespaces).isEmpty,
                onPrimary: save) {
      HStack(spacing: 14) {
        ClientLogo(client: c.name.isEmpty && c.logo == nil ? ClientRow(id: "") : c, size: 56)
        PhotosPicker(selection: $photo, matching: .images) {
          Label { Text(c.logo == nil ? "Add a logo" : "Change logo") } icon: { Icon("image", size: 14) }
        }
        .buttonStyle(.paper(.secondary, .sm))
        if c.logo != nil {
          PaperButton("Remove", kind: .ghost, size: .sm) { c.logo = nil }
        }
        Spacer(minLength: 0)
      }
      FieldHint("Square works best")
      PillField("Client name", placeholder: "Northgate Clinic", text: $c.name)
      PillField("Contact person", placeholder: "Ivy Chen", text: $c.contact, content: .name)
      PillField("Email", placeholder: "ivy@northgate.co", text: $c.email, keyboard: .emailAddress, content: .emailAddress)
      PillField("Phone", placeholder: "Optional", text: optional(\.phone), keyboard: .phonePad, content: .telephoneNumber)
      PillField("Website", placeholder: "Optional", text: optional(\.website), keyboard: .URL, content: .URL)
      PaperTextArea(label: "Billing address", placeholder: "", text: $c.address)
      VStack(alignment: .leading, spacing: 6) {
        Text("Billing currency").font(Typo.supportingMedium).foregroundStyle(P.secondary)
        Button {
          overlay.present { CurrencySheet(selection: Binding(get: { c.currency ?? desk.business.code }, set: { c.currency = $0 })) }
        } label: {
          HStack(spacing: 9) {
            Text(CurrencySheet.label(c.currency ?? desk.business.code)).font(Typo.input).foregroundStyle(P.ink).lineLimit(1)
            Spacer(minLength: 6)
            Icon("chevron-down", size: 16).foregroundStyle(P.muted)
          }
          .padding(.horizontal, 14)
          .frame(height: 44)
          .background(Color.white, in: Capsule())
          .overlay(Capsule().strokeBorder(P.subtle, lineWidth: 1))
          .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Billing currency")
        .accessibilityValue(c.currency ?? desk.business.code)
        FieldHint("Every invoice for this client is issued in it")
      }
      if editing && !desk.readOnly {
        PaperButton("Delete client", icon: "trash-2", kind: .ghost, size: .sm) {
          let row = c
          overlay.dismissSheet()
          WorkActions(desk: desk, overlay: overlay, nav: nav).deleteClient(row) {
            if nav.paths[nav.app ?? .clients]?.last == .client(row.id) { nav.back() }
          }
        }
        .padding(.top, 4)
      }
    }
    .onAppear {
      guard !ready else { return }
      ready = true
      if let id = clientID, let existing = desk.client(id) { c = existing } else { c = desk.newClient() }
    }
    .onChange(of: photo) { _, item in
      Task {
        if let data = try? await item?.loadTransferable(type: Data.self), let url = Pictures.square(data) { c.logo = url }
      }
    }
  }

  private func optional(_ key: WritableKeyPath<ClientRow, String?>) -> Binding<String> {
    Binding(get: { c[keyPath: key] ?? "" }, set: { c[keyPath: key] = $0.isEmpty ? nil : $0 })
  }

  private func save() {
    let saved = desk.saveClient(c)
    overlay.dismissSheet()
    if let pid = forProject, var p = desk.project(pid) {
      p.clientId = saved.id
      desk.saveProject(p)
      overlay.say(saved.name + " added to " + p.name)
    } else {
      overlay.say(editing ? "Client saved" : saved.name + " added")
    }
  }
}

/* The billing currency: every ISO 4217 code, searchable (the desk's
   searchable PickerField). */
struct CurrencySheet: View {
  @Binding var selection: String
  @Environment(Overlay.self) private var overlay
  @State private var query = ""

  static let codes: [String] = Locale.commonISOCurrencyCodes

  static func label(_ code: String) -> String {
    code + " · " + (Locale(identifier: "en_US").localizedString(forCurrencyCode: code) ?? code)
  }

  var body: some View {
    let q = query.trimmingCharacters(in: .whitespaces).lowercased()
    let list = Self.codes.filter { q.isEmpty || Self.label($0).lowercased().contains(q) }
    SheetLayout(title: "Billing currency", primary: nil, onPrimary: nil, cancel: "Done") {
      SearchField(placeholder: "Find a currency", text: $query)
      LazyVStack(spacing: 0) {
        ForEach(list, id: \.self) { code in
          Button {
            selection = code
            overlay.dismissSheet()
          } label: {
            HStack {
              Text(Self.label(code)).font(Typo.sans(15)).foregroundStyle(P.ink)
              Spacer()
              if code == selection { Icon("check", size: 16).foregroundStyle(P.ink) }
            }
            .padding(.horizontal, 6)
            .frame(minHeight: 46)
            .contentShape(.rect)
          }
          .buttonStyle(RowPress())
          .accessibilityAddTraits(code == selection ? .isSelected : [])
        }
      }
    }
  }
}
