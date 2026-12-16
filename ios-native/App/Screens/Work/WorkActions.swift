import SwiftUI

/* What a project or a client offers, wherever it is drawn (the desk's
 * projectMenuItems and clientMenuItems, archiveProject, deleteProject,
 * purgeProject, archiveClient, deleteClient): one list, so the folder on
 * Projects, on a client's page and the project's own ⋯ never drift apart. */
@MainActor
struct WorkActions {
  var desk: DeskStore
  var overlay: Overlay
  var nav: DeskNav

  // MARK: - projects

  func projectMenu(_ p: ProjectRow, onPage: Bool = false) -> [Overlay.MenuItem] {
    if desk.readOnly {
      return [Overlay.MenuItem(title: "Open project", icon: "folder") { nav.push(.project(p.id)) }]
    }
    var items: [Overlay.MenuItem] = []
    if !onPage { items.append(Overlay.MenuItem(title: "Open project", icon: "folder") { nav.push(.project(p.id)) }); items.append(.divider()) }
    items.append(Overlay.MenuItem(title: "Edit project", icon: "pencil") { editProject(p) })
    if onPage {
      items.append(Overlay.MenuItem(title: "Duplicate", icon: "copy") { duplicate(p) })
    } else if p.model != "recurring" {
      items.append(Overlay.MenuItem(title: "Create invoice", icon: "file-text") { createInvoice(p) })
    }
    for t in desk.moveTargets(p) {
      items.append(Overlay.MenuItem(title: "Move to " + t.name, icon: "folder-input") { overlay.present { MoveProjectSheet(project: p, target: t) } })
    }
    items.append(.divider())
    if desk.isArchived(p) {
      items.append(Overlay.MenuItem(title: "Restore project", icon: "rotate-ccw") { restore(p) })
    } else {
      items.append(Overlay.MenuItem(title: "Archive project", icon: "archive") { archive(p) })
    }
    items.append(Overlay.MenuItem(title: "Delete project", icon: "trash-2", danger: true) { delete(p) })
    return items
  }

  func newProject(client: String? = nil) {
    overlay.present { ProjectEditor(projectID: nil, clientID: client) }
  }

  func editProject(_ p: ProjectRow) {
    overlay.present { ProjectEditor(projectID: p.id, clientID: nil) }
  }

  func duplicate(_ p: ProjectRow) {
    let copy = desk.duplicate(p)
    nav.push(.project(copy.id))
    overlay.say(copy.name + " created")
  }

  /* New invoice, the Money phase's sheet, started on this project. */
  func createInvoice(_ p: ProjectRow) {
    NewInvoiceSheet.present(project: p.id, overlay: overlay)
  }

  /* New invoice for a client: on its project with the most unbilled. */
  func newInvoice(client id: String) {
    let mine = desk.activeProjects.filter { $0.clientId == id }
    let best = mine.max { desk.unbilledValue($0) < desk.unbilledValue($1) }
    NewInvoiceSheet.present(project: best?.id, overlay: overlay)
  }

  func archive(_ p: ProjectRow) {
    desk.setArchived(p, true)
    overlay.say(p.name + " archived", icon: "archive")
  }

  func restore(_ p: ProjectRow) {
    if desk.deletedIDs.contains(p.id) { desk.restoreDeleted(p) } else { desk.setArchived(p, false) }
    overlay.say(p.name + " restored")
  }

  func delete(_ p: ProjectRow, then: (() -> Void)? = nil) {
    overlay.confirm("Delete \(p.name)?",
                    message: "It moves to the trash with its time entries and invoices, and drops out of every figure until you put it back.",
                    confirm: "Delete project") {
      desk.deleteProject(p)
      then?()
      overlay.say(p.name + " deleted", icon: "trash-2")
    }
  }

  func purge(_ p: ProjectRow) {
    overlay.confirm("Delete \(p.name) for good?", message: "Its time entries go with it. This cannot be undone.",
                    confirm: "Delete for good") {
      desk.purgeDeleted(p)
      overlay.say(p.name + " is gone", icon: "trash-2")
    }
  }

  // MARK: - clients

  func clientMenu(_ c: ClientRow) -> [Overlay.MenuItem] {
    if c.isArchived || desk.readOnly {
      var items = [Overlay.MenuItem(title: "Open", icon: "folder-open") { nav.push(.client(c.id)) }]
      if c.isArchived && !desk.readOnly {
        items.append(Overlay.MenuItem(title: "Unarchive client", icon: "archive-restore") { unarchive(c) })
      }
      return items
    }
    return [
      Overlay.MenuItem(title: "Open", icon: "folder-open") { nav.push(.client(c.id)) },
      .divider(),
      Overlay.MenuItem(title: "Edit client", icon: "pencil") { editClient(c) },
      Overlay.MenuItem(title: "New project", icon: "plus") { newProject(client: c.id) },
      Overlay.MenuItem(title: "New invoice", icon: "file-text") { newInvoice(client: c.id) },
      .divider(),
      Overlay.MenuItem(title: "Archive client", icon: "archive") { archiveClient(c) },
      Overlay.MenuItem(title: "Delete client", icon: "trash-2", danger: true) { deleteClient(c) },
    ]
  }

  func newClient() { overlay.present { ClientEditor(clientID: nil) } }
  func editClient(_ c: ClientRow) { overlay.present { ClientEditor(clientID: c.id) } }

  func archiveClient(_ c: ClientRow) {
    let own = desk.liveProjects.filter { $0.clientId == c.id }
    let bills = desk.liveInvoices.filter { $0.clientId == c.id }.count
    let parts = [own.isEmpty ? "" : "\(own.count) " + (own.count == 1 ? "project" : "projects"),
                 bills == 0 ? "" : "\(bills) " + (bills == 1 ? "invoice" : "invoices")].filter { !$0.isEmpty }
    overlay.confirm("Archive \(c.name)?",
                    message: (parts.isEmpty ? "" : "Its " + parts.joined(separator: " and ") + " are archived with it. ")
                      + "Its earnings still count in Reports, and you can unarchive it any time from Clients → Archived.",
                    confirm: "Archive client", danger: false) {
      desk.setClientArchived(c.id, true)
      overlay.say(c.name + " archived", icon: "archive")
    }
  }

  func unarchive(_ c: ClientRow) {
    desk.setClientArchived(c.id, false)
    overlay.say(c.name + " is back, with its projects and invoices")
  }

  func deleteClient(_ c: ClientRow, then: (() -> Void)? = nil) {
    let own = desk.liveProjects.filter { $0.clientId == c.id }.count
    overlay.confirm("Delete \(c.name)?",
                    message: own > 0
                      ? "Its \(own) " + (own == 1 ? "project goes" : "projects go") + " to the trash too. You can put all of it back."
                      : "It moves to the trash. You can put it back.",
                    confirm: "Delete client") {
      desk.deleteClient(c)
      then?()
      overlay.say(c.name + " moved to the trash", icon: "trash-2")
    }
  }
}
