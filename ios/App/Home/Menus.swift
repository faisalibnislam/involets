import SwiftUI

/* What each kind of thing offers, in the paper menu (Paper.swift): the same
 * list for a tap on its "⋯" and a press and hold on the thing itself, as the
 * desk offers the same items on its "⋯" and on a right-click. */
@MainActor
enum Menus {
  static func project(_ p: ProjectRow, _ desk: Desk, _ nav: Nav, _ model: AppModel) -> [MenuEntry] {
    var out: [MenuEntry] = []
    if p.tracksTime && !desk.isArchived(p) { out.append(MenuEntry(title: "Start a timer", icon: "play") { model.start(p.id) }) }
    if p.model != "recurring" { out.append(MenuEntry(title: "New invoice", icon: "receipt-text") { nav.sheet = .newInvoice(project: p.id) }) }
    out.append(MenuEntry(title: "Edit project", icon: "pencil") { nav.sheet = .editProject(p.id) })
    out.append(desk.isArchived(p)
      ? MenuEntry(title: "Unarchive", icon: "archive-restore") { desk.setArchived(p, false) }
      : MenuEntry(title: "Archive", icon: "archive") { desk.setArchived(p, true) })
    out.append(.line)
    out.append(MenuEntry(title: "Delete project", icon: "trash-2", destructive: true) {
      nav.confirm = Confirm(title: "Delete " + p.name + "?",
                            message: "It moves to the trash with its time entries and invoices, and leaves every figure until you put it back.",
                            action: "Delete project") {
        desk.deleteProject(p)
        if nav.path.last == .project(p.id) { nav.back() }
      }
    })
    return out
  }

  static func client(_ c: ClientRow, _ desk: Desk, _ nav: Nav) -> [MenuEntry] {
    [
      MenuEntry(title: "New project", icon: "folder-plus") { nav.sheet = .editProject(nil, client: c.id) },
      MenuEntry(title: "Edit client", icon: "pencil") { nav.sheet = .editClient(c.id) },
      c.isArchived
        ? MenuEntry(title: "Unarchive", icon: "archive-restore") { desk.setClientArchived(c.id, false) }
        : MenuEntry(title: "Archive", icon: "archive") { desk.setClientArchived(c.id, true) },
    ]
  }

  static func invoice(_ i: InvoiceRow, _ desk: Desk, _ nav: Nav) -> [MenuEntry] {
    var out: [MenuEntry] = []
    let st = desk.status(i)
    if i.status == "draft" { out.append(MenuEntry(title: "Mark as sent", icon: "send") { desk.markSent(i.id) }) }
    else if st != "paid" { out.append(MenuEntry(title: "Unmark sent", icon: "undo-2") { desk.unmarkSent(i.id) }) }
    out.append(i.status == "paid"
      ? MenuEntry(title: "Mark as unpaid", icon: "rotate-ccw") { desk.unmarkPaid(i.id) }
      : MenuEntry(title: "Mark as paid", icon: "circle-check") { desk.markPaid(i.id) })
    out.append(.line)
    out.append(MenuEntry(title: "Roll back invoice", icon: "undo-2") {
      nav.confirm = Confirm(title: "Roll back " + i.id + "?",
                            message: "The time it billed goes back to unbilled and the project gets its value back, so the work can be invoiced again. The invoice moves to the trash.",
                            action: "Roll back", danger: false) {
        desk.rollback(i.id)
        if nav.path.last == .invoice(i.id) { nav.back() }
      }
    })
    out.append(MenuEntry(title: "Delete invoice", icon: "trash-2", destructive: true) {
      nav.confirm = Confirm(title: "Delete " + i.id + "?",
                            message: "The document moves to the trash. The time it billed stays billed; roll it back instead to bill that time again.",
                            action: "Delete invoice") {
        desk.deleteInvoice(i.id)
        if nav.path.last == .invoice(i.id) { nav.back() }
      }
    })
    return out
  }

  /* An app on the home screen or in the dock (the desk's Keep in Dock). */
  static func app(_ app: AppKey, inDock: Bool, _ home: Home, _ nav: Nav) -> [MenuEntry] {
    var out: [MenuEntry] = [MenuEntry(title: "Open " + app.title, icon: "arrow-up-right") { nav.open(app) }]
    if home.layout.dock.contains(app) {
      out.append(MenuEntry(title: "Remove from Dock", icon: "circle-minus") { withAnimation { home.removeFromDock(app) } })
    } else {
      /* a full dock gives up its last app to the home screen */
      out.append(MenuEntry(title: "Keep in Dock", icon: "circle-plus") { withAnimation { home.keepInDock(app) } })
    }
    if !inDock {
      out.append(MenuEntry(title: "Remove from home screen", icon: "trash-2", destructive: true) { withAnimation { home.remove(.app(app)) } })
    }
    out.append(.line)
    out.append(MenuEntry(title: "Edit home screen", icon: "layout-grid") { withAnimation { home.editing = true } })
    return out
  }
}
