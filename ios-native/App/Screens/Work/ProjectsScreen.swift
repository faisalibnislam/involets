import SwiftUI

/* Projects (the web's ProjectsScreen): the eyebrow, New project, the search,
 * the billing and type filters, Grid or Table, and the tabs Active, Archived
 * and Recently deleted with their counts. Active shows the folders grouped
 * by client, the clients in name order and No client last; Archived and
 * Recently deleted are lists with Restore and Delete in place, as on the
 * web's phone. */
struct ProjectsScreen: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay
  @Environment(DeskNav.self) private var nav
  @Environment(\.phone) private var phone

  enum Status: Hashable { case active, archived, deleted }

  @State private var query = ""
  @State private var layout = "Grid"
  @State private var status: Status = .active
  @State private var billing = "Any billing"
  @State private var model = "All projects"

  private var actions: WorkActions { WorkActions(desk: desk, overlay: overlay, nav: nav) }

  /* every project of the space (in a company, the member's), deleted ones too */
  private var all: [ProjectRow] { desk.projects.filter { desk.inScope($0) } }
  private func isDeleted(_ p: ProjectRow) -> Bool { desk.deletedIDs.contains(p.id) }

  private var shown: [ProjectRow] {
    all.filter { p in
      switch status {
      case .deleted: return isDeleted(p)
      case .archived: return desk.isArchived(p) && !isDeleted(p)
      case .active: return !desk.isArchived(p) && !isDeleted(p)
      }
    }
    .filter { p in
      let q = query.trimmingCharacters(in: .whitespaces).lowercased()
      return q.isEmpty || (p.name + " " + desk.clientName(p.clientId)).lowercased().contains(q)
    }
    .filter { p in
      guard status == .active else { return true }
      switch model {
      case "Fixed price": return p.model == "fixed"
      case "Hourly": return p.model == "hourly"
      case "Recurring": return p.model == "recurring"
      default: return true
      }
    }
    .filter { p in
      guard status == .active, billing != "Any billing" else { return true }
      let open = desk.unbilledValue(p)
      let done = p.model == "hourly" ? p.billedMinutes / 60 * p.rate : p.billed
      switch billing {
      case "Fully billed": return done > 0 && open <= 0
      case "Unbilled": return done <= 0 && open > 0
      case "Partly billed": return done > 0 && open > 0
      default: return true
      }
    }
  }

  /* a client, then its work; No client last */
  private var groups: [(key: String, name: String, items: [ProjectRow])] {
    var keys: [String] = []
    for p in shown where !keys.contains(p.clientId ?? "") { keys.append(p.clientId ?? "") }
    keys.sort { a, b in
      if a.isEmpty { return false }
      if b.isEmpty { return true }
      return desk.clientName(a).localizedCaseInsensitiveCompare(desk.clientName(b)) == .orderedAscending
    }
    return keys.map { k in (k, k.isEmpty ? "No client" : desk.clientName(k), shown.filter { ($0.clientId ?? "") == k }) }
  }

  var body: some View {
    let counts = (active: all.filter { !desk.isArchived($0) && !isDeleted($0) }.count,
                  archived: all.filter { desk.isArchived($0) && !isDeleted($0) }.count,
                  deleted: all.filter(isDeleted).count)
    ScreenScroll {
      VStack(alignment: .leading, spacing: 6) {
        ScreenHeader(title: "Projects",
                     eyebrow: "\(all.count) projects · \(desk.clients.count) " + (desk.clients.count == 1 ? "client" : "clients")) {
          WorkMemberPicker()
          PaperButton("New project", icon: "plus", size: .sm) { actions.newProject() }.disabled(desk.readOnly)
          SearchField(placeholder: "Find a project", text: $query).frame(width: 210)
          if status == .active {
            PickerField(options: ["Any billing", "Fully billed", "Partly billed", "Unbilled"].map { ($0, $0) },
                        selection: $billing, height: 36, title: "Billing").frame(width: 158)
            PickerField(options: ["All projects", "Fixed price", "Hourly", "Recurring"].map { ($0, $0) },
                        selection: $model, height: 36, title: "Type").frame(width: 148)
            Segmented(options: [("Grid", "Grid"), ("Table", "Table")], selection: $layout, small: true)
          }
        }
        TextTabs(options: [(Status.active, "Active", counts.active), (.archived, "Archived", counts.archived),
                           (.deleted, "Recently deleted", counts.deleted)], selection: $status)
          .padding(.top, 10)
      }
      ReadOnlyNotice()
      content
    }
    .refreshable { await desk.refresh() }
    .sensoryFeedback(.selection, trigger: status)
  }

  @ViewBuilder private var content: some View {
    if shown.isEmpty {
      empty
    } else if status != .active {
      if status == .deleted {
        Notice(tone: .warning, title: "Deleted projects",
               text: "We keep their time entries for 30 days, then delete everything. Restore a project to put it back as it was.")
      }
      RowCard(items: shown) { p in shelfRow(p) }
    } else if layout == "Table" {
      VStack(alignment: .leading, spacing: 30) {
        ForEach(groups, id: \.key) { g in
          VStack(alignment: .leading, spacing: 14) {
            groupHead(g)
            RowCard(items: g.items) { p in ProjectTableRow(project: p) { nav.push(.project(p.id)) } }
          }
        }
      }
    } else {
      VStack(alignment: .leading, spacing: 30) {
        ForEach(groups, id: \.key) { g in
          VStack(alignment: .leading, spacing: 14) {
            groupHead(g)
            CardGrid(min: 286, spacing: 22) {
              ForEach(g.items) { p in
                ProjectFolderCard(project: p, onOpen: { nav.push(.project(p.id)) },
                                  onMenu: { overlay.showMenu(actions.projectMenu(p), title: p.name) })
                  .onLongPressGesture(minimumDuration: 0.45) { overlay.showMenu(actions.projectMenu(p), title: p.name) }
              }
            }
          }
        }
      }
    }
  }

  private func groupHead(_ g: (key: String, name: String, items: [ProjectRow])) -> some View {
    HStack(spacing: 10) {
      Text(g.name).font(Typo.display(19.5)).foregroundStyle(P.ink).lineLimit(1)
      Text("\(g.items.count) " + (g.items.count == 1 ? "project" : "projects")).font(Typo.supporting).foregroundStyle(P.muted)
      Spacer(minLength: 8)
      if !desk.readOnly {
        PaperButton("Add project", icon: "plus", kind: .ghost, size: .sm) { actions.newProject(client: g.key.isEmpty ? nil : g.key) }
      }
    }
    .padding(.bottom, 8)
    .overlay(alignment: .bottom) { Rectangle().fill(P.hairline).frame(height: 1) }
    .padding(.top, 16)
  }

  /* an archived or deleted project: grey mark, name, how it billed, and the acts */
  private func shelfRow(_ p: ProjectRow) -> some View {
    VStack(alignment: .leading, spacing: 10) {
      HStack(spacing: 14) {
        RoundedRectangle(cornerRadius: Radius.sm, style: .continuous)
          .fill(P.sunken)
          .overlay(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous).strokeBorder(P.hairline, lineWidth: 1))
          .frame(width: 34, height: 34)
          .overlay { Icon(status == .deleted ? "trash-2" : "archive", size: 17).foregroundStyle(P.muted) }
        VStack(alignment: .leading, spacing: 2) {
          Text(p.name).font(Typo.bodyMedium).foregroundStyle(P.secondary).lineLimit(1)
          Text(shelfLine(p)).font(Typo.supporting).foregroundStyle(P.muted).lineLimit(2)
        }
        Spacer(minLength: 6)
        StatusDot(status: status == .deleted ? .draft : .archived)
      }
      if !desk.readOnly {
        HStack(spacing: 8) {
          PaperButton("Restore", icon: "rotate-ccw", kind: .secondary, size: .sm) { actions.restore(p) }
          if status == .archived {
            PaperButton("Delete", icon: "trash-2", kind: .ghost, size: .sm) { actions.delete(p) }
          } else {
            PaperButton("Delete for good", icon: "trash-2", kind: .ghost, size: .sm) { actions.purge(p) }
          }
        }
        .padding(.leading, phone ? 48 : 48)
      }
    }
    .padding(.horizontal, 16).padding(.vertical, 14)
    .accessibilityElement(children: .contain)
  }

  private func shelfLine(_ p: ProjectRow) -> String {
    let client = desk.clientName(p.clientId).isEmpty ? "No client" : desk.clientName(p.clientId)
    let how = p.model == "hourly" ? desk.wholeMoney(p.rate) + "/hour"
      : (p.model == "recurring" ? "recurring" : "fixed " + desk.wholeMoney(p.price))
    return client + " · " + how + " · " + duration(desk.trackedMinutes(p)) + " tracked"
  }

  @ViewBuilder private var empty: some View {
    if status == .active && (billing != "Any billing" || model != "All projects") {
      EmptyState(icon: "folder", title: "No projects match those filters", text: "Loosen the billing or type filter to see more.",
                 action: "Clear filters") { billing = "Any billing"; model = "All projects" }
    } else if status == .archived {
      EmptyState(icon: "archive", title: "Nothing archived",
                 text: "Archiving keeps a finished project\u{2019}s time and invoices without it cluttering the list.")
    } else if status == .deleted {
      EmptyState(icon: "trash-2", title: "Nothing deleted", text: "We keep deleted projects here for 30 days, then delete them for good.")
    } else if all.isEmpty && desk.scoped && !desk.projects.isEmpty {
      WorkMemberEmpty(what: "projects", icon: "folder")
    } else if all.isEmpty {
      EmptyState(icon: "folder-plus", title: "No projects yet",
                 text: "Time is tracked against a project, and a project is what an invoice bills.",
                 action: desk.readOnly ? nil : "New project") { actions.newProject() }
    } else {
      EmptyState(icon: "folder", title: "No projects match that", text: "Try a different word, or start a new project.",
                 action: "Clear search") { query = "" }
    }
  }
}

/* A project in the Table view: the colour's rule, the name and client, how
   it bills, Tracked and Unbilled. On a phone it wraps into two lines, as the
   web's tables do there. */
struct ProjectTableRow: View {
  var project: ProjectRow
  var onOpen: () -> Void
  @Environment(DeskStore.self) private var desk
  @Environment(\.phone) private var phone

  var body: some View {
    let p = project
    Button(action: onOpen) {
      Group {
        if phone {
          VStack(alignment: .leading, spacing: 8) {
            title(p)
            HStack(spacing: 12) {
              if p.model == "recurring" { RecurringChip(text: desk.recurringCard(p).chip) } else { ProjectStatusView(project: p) }
              Spacer(minLength: 4)
              figures(p)
            }
          }
        } else {
          HStack(spacing: 16) {
            title(p).frame(maxWidth: .infinity, alignment: .leading)
            Text(desk.clientName(p.clientId)).font(Typo.body).foregroundStyle(P.muted).frame(width: 150, alignment: .leading).lineLimit(1)
            Group {
              if p.model == "recurring" { RecurringChip(text: desk.recurringCard(p).chip) } else { ProjectStatusView(project: p) }
            }
            .frame(width: 230, alignment: .leading)
            figures(p)
          }
        }
      }
      .padding(.horizontal, 14).padding(.vertical, 12)
      .contentShape(.rect)
    }
    .buttonStyle(RowPress())
    .accessibilityElement(children: .combine)
  }

  private func title(_ p: ProjectRow) -> some View {
    HStack(spacing: 9) {
      RoundedRectangle(cornerRadius: 2).fill(Tint.of(p.tint).edge).frame(width: 3, height: 20)
      VStack(alignment: .leading, spacing: 1) {
        Text(p.name).font(Typo.bodyMedium).foregroundStyle(P.ink).lineLimit(1)
        if phone, !desk.clientName(p.clientId).isEmpty {
          Text(desk.clientName(p.clientId)).font(Typo.supporting).foregroundStyle(P.muted).lineLimit(1)
        }
      }
    }
  }

  private func figures(_ p: ProjectRow) -> some View {
    HStack(spacing: 16) {
      Text(duration(desk.trackedMinutes(p))).font(Typo.body).monospacedDigit().foregroundStyle(P.ink).frame(minWidth: 56, alignment: .trailing)
      let left = desk.unbilledValue(p)
      Text(desk.money(left)).font(Typo.body).monospacedDigit().foregroundStyle(left > 0 ? P.ink : P.muted).frame(minWidth: 80, alignment: .trailing)
    }
  }
}
