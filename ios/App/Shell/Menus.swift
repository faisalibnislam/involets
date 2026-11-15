import SwiftUI

/* What each kind of thing offers, in our own menu: the same list for a tap
 * on its "⋯" and a press and hold on the thing itself, as the desk offers
 * the same items on its "⋯" and on a right-click. */
enum Menus {
  static func project(_ p: ProjectRow, desk: DeskStore, router: Router, timer: TimerModel) -> [MenuEntry] {
    var out: [MenuEntry] = []
    if p.tracksTime && !desk.isArchived(p) && !desk.readOnly {
      out.append(MenuEntry(title: "Start a timer", icon: "play") { timer.start(p.id) })
    }
    if p.model != "recurring" {
      out.append(MenuEntry(title: "New invoice", icon: "receipt-text") { router.sheet = .newInvoice(project: p.id) })
    }
    out.append(MenuEntry(title: "Edit project", icon: "pencil") { router.sheet = .editProject(p.id) })
    out.append(desk.isArchived(p)
      ? MenuEntry(title: "Unarchive", icon: "archive-restore") { desk.setArchived(p, false) }
      : MenuEntry(title: "Archive", icon: "archive") { desk.setArchived(p, true) })
    out.append(.line)
    out.append(MenuEntry(title: "Move to trash", icon: "trash-2", destructive: true) {
      router.confirm = Confirm(title: "Move " + p.name + " to the trash?",
                               message: "Its time and invoices leave every figure until you put it back from Trash.",
                               action: "Move to trash") {
        desk.deleteProject(p)
        router.leave(.project(p.id))
      }
    })
    return out
  }

  static func client(_ c: ClientRow, desk: DeskStore, router: Router) -> [MenuEntry] {
    [
      MenuEntry(title: "New project", icon: "folder-plus") { router.sheet = .editProject(nil, client: c.id) },
      MenuEntry(title: "Edit client", icon: "pencil") { router.sheet = .editClient(c.id) },
      c.isArchived
        ? MenuEntry(title: "Unarchive", icon: "archive-restore") { desk.setClientArchived(c.id, false) }
        : MenuEntry(title: "Archive", icon: "archive") { desk.setClientArchived(c.id, true) },
    ]
  }
}
