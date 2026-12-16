import SwiftUI

/* New project and Edit project, the desk's dialog as a bottom sheet: the
 * name, the owner in a company, the client, the folder colour from the
 * twenty, and how it bills (hourly with a rate, a fixed value, or recurring
 * with its schedule). A recurring project's schedule is saved on the server
 * once the project itself has reached it (recurring:save). */
struct ProjectEditor: View {
  var projectID: String?
  var clientID: String?
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay
  @Environment(DeskNav.self) private var nav
  @Environment(\.phone) private var phone

  @State private var p = ProjectRow(id: "")
  @State private var rate = "75.00"
  @State private var price = ""
  @State private var rec = RecurringDraft()
  @State private var ready = false

  private static let newClient = "__new_client__"

  var body: some View {
    SheetLayout(title: projectID == nil ? "New project" : "Edit project",
                subtitle: projectID == nil ? "Pick how it bills. You can change this later." : "Changing how it bills doesn't change invoices you've already made.",
                primary: projectID == nil ? "Create project" : "Save changes",
                primaryDisabled: p.model == "recurring" && !rec.ready,
                onPrimary: save) {
      PillField("Project name", placeholder: "Manuscript edit", text: $p.name)
      if desk.inCompany, !desk.people.isEmpty {
        PickerField(label: "Owner", options: desk.people.map { ($0.id, $0.id == desk.me?.id ? $0.name + " (you)" : $0.name) },
                    selection: Binding(get: { p.owner ?? desk.me?.id ?? "" }, set: { p.owner = present($0) }))
      }
      PickerField(label: "Client", options: clientOptions,
                  selection: Binding(get: { p.clientId ?? "" }, set: { v in
                    if v == Self.newClient {
                      overlay.dismissSheet()
                      overlay.present { ClientEditor(clientID: nil) }
                    } else {
                      p.clientId = present(v)
                    }
                  }))
      VStack(alignment: .leading, spacing: 8) {
        Text("Folder color").font(Typo.supportingMedium).foregroundStyle(P.ink)
        LazyVGrid(columns: phone ? [GridItem(.adaptive(minimum: 40), spacing: 7)] : Array(repeating: GridItem(.flexible(), spacing: 7), count: 10),
                  spacing: 7) {
          ForEach(Tint.all) { t in FolderSwatch(tint: t, on: Tint.of(p.tint).id == t.id) { p.tint = t.id } }
        }
        .sensoryFeedback(.selection, trigger: p.tint)
      }
      VStack(alignment: .leading, spacing: 4) {
        RadioRow(title: "Hourly", text: "Bill tracked time at a rate", on: p.model == "hourly") { p.model = "hourly" }
        RadioRow(title: "Fixed price", text: "Bill against a total project value", on: p.model == "fixed") { p.model = "fixed" }
        RadioRow(title: "Recurring", text: "Draft an invoice for a set amount every week, month or few days", on: p.model == "recurring") { p.model = "recurring" }
      }
      switch p.model {
      case "hourly":
        MoneyField(label: "Hourly rate", placeholder: "75.00", text: $rate, suffix: "/hour")
      case "recurring":
        RecurringFields(draft: $rec)
      default:
        MoneyField(label: "Project value", placeholder: "3,000.00", text: $price, suffix: desk.business.code)
      }
    }
    .onAppear(perform: seed)
  }

  private var clientOptions: [(String, String)] {
    var out: [(String, String)] = [("", "No client")]
    for c in desk.activeClients {
      let n = desk.activeProjects.filter { $0.clientId == c.id }.count
      out.append((c.id, c.name + "  ·  \(n) " + (n == 1 ? "project" : "projects")))
    }
    if let id = p.clientId, !desk.activeClients.contains(where: { $0.id == id }), let c = desk.client(id) { out.append((c.id, c.name)) }
    if !desk.readOnly { out.append((Self.newClient, "New client…")) }
    return out
  }

  private func seed() {
    guard !ready else { return }
    ready = true
    if let id = projectID, let existing = desk.project(id) {
      p = existing
      rate = existing.rate > 0 ? String(format: "%.2f", existing.rate) : "75.00"
      price = existing.price > 0 ? String(format: "%.2f", existing.price) : ""
      if let s = desk.schedule(of: existing.id) { rec = RecurringDraft(s) }
    } else {
      p = desk.newProject(client: clientID)
    }
  }

  private func save() {
    let was = projectID.flatMap { desk.project($0) }
    var row = p
    row.rate = p.model == "hourly" ? Money.parse(rate) : was?.rate ?? 0
    row.price = p.model == "fixed" ? Money.parse(price) : (p.model == "recurring" ? 0 : was?.price ?? 0)
    if desk.inCompany && row.owner == nil { row.owner = desk.me?.id }
    let saved = desk.saveProject(row)
    overlay.dismissSheet()
    if saved.model == "recurring" {
      let existed = was != nil && desk.schedule(of: saved.id) != nil
      overlay.say(existed ? "Saving the schedule…" : "Setting up \(saved.name)…", icon: "repeat")
      let args = rec.args(zone: desk.business.timeZone)
      let start = rec.start
      Task {
        /* after the project itself has reached the account */
        try? await Task.sleep(for: .milliseconds(900))
        let out = await desk.recurring("save", project: saved.id, args)
        if let error = out.error {
          overlay.say(error, icon: "circle-x")
        } else if let drafted = out.answer?["drafted"]?.string {
          overlay.say("\(drafted) is drafted for this period. Review it, then send it.")
        } else {
          overlay.say(existed ? "Schedule saved" : "\(saved.name) created. Its first invoice is drafted on \(Clock.short(start)).")
        }
      }
    } else {
      if was?.model == "recurring" { Task { _ = await desk.recurring("remove", project: saved.id) } }
      overlay.say(was != nil ? "Project saved" : saved.name + " created")
      if was == nil { nav.push(.project(saved.id)) }
    }
  }
}

/* A folder colour as the card draws it: the body's paper with the tab's edge
   across the top left; a black ring when chosen. */
struct FolderSwatch: View {
  var tint: Tint
  var on: Bool
  var action: () -> Void

  var body: some View {
    Button(action: action) {
      RoundedRectangle(cornerRadius: Radius.sm, style: .continuous)
        .fill(tint.paper)
        .overlay(alignment: .topLeading) {
          GeometryReader { g in
            UnevenRoundedRectangle(bottomTrailingRadius: 3, style: .continuous)
              .fill(tint.edge)
              .frame(width: g.size.width * 0.62, height: g.size.height * 0.34)
          }
        }
        .clipShape(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous)
          .strokeBorder(on ? Color.black : Color.black.opacity(0.08), lineWidth: on ? 2 : 1))
        .aspectRatio(1, contentMode: .fit)
        .shadow(color: .black.opacity(on ? 0.08 : 0), radius: 3, y: 1)
        .contentShape(.rect)
    }
    .buttonStyle(PressScale())
    .accessibilityLabel(tint.label)
    .accessibilityAddTraits(on ? .isSelected : [])
  }
}

/* The design system's Radio: a 20 circle, a black dot when chosen, the label
   and a line under it. */
struct RadioRow: View {
  var title: String
  var text: String?
  var on: Bool
  var action: () -> Void

  var body: some View {
    Button(action: action) {
      HStack(alignment: .top, spacing: 12) {
        Circle()
          .strokeBorder(on ? Color.black : P.strong, lineWidth: on ? 6 : 1.5)
          .frame(width: 20, height: 20)
          .padding(.top, 1)
        VStack(alignment: .leading, spacing: 2) {
          Text(title).font(Typo.bodyMedium).foregroundStyle(P.ink)
          if let text { Text(text).font(Typo.supporting).foregroundStyle(P.muted).fixedSize(horizontal: false, vertical: true) }
        }
        Spacer(minLength: 0)
      }
      .padding(.vertical, 6)
      .frame(minHeight: Space.touch)
      .contentShape(.rect)
    }
    .buttonStyle(.plain)
    .accessibilityElement(children: .combine)
    .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
    .sensoryFeedback(.selection, trigger: on)
  }
}

/* The design system's MoneyInput: a pill for an amount with its suffix. */
struct MoneyField: View {
  var label: String
  var placeholder: String
  @Binding var text: String
  var suffix: String?
  var hint: String?

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      PillField(label, placeholder: placeholder, text: $text, keyboard: .decimalPad,
                trailing: suffix.map { AnyView(Text($0).font(Typo.body).foregroundStyle(P.muted)) })
      if let hint { Text(hint).font(Typo.supporting).foregroundStyle(P.muted).fixedSize(horizontal: false, vertical: true) }
    }
  }
}

/* A field's line of help under it. */
struct FieldHint: View {
  var text: String
  init(_ text: String) { self.text = text }
  var body: some View {
    Text(text).font(Typo.supporting).foregroundStyle(P.muted).fixedSize(horizontal: false, vertical: true)
  }
}
