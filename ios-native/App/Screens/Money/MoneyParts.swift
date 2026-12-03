import SwiftUI
import UIKit

/* What Invoices, an invoice and Reports share: the member picker, the client
 * filter's memory, an invoice's menu and the system share sheet for a PDF. */

/* The member picker (IVTEAM.MemberPicker, the phone's): a white pill 36 tall
   with the member's face, their name and a chevron. Shown only in a company
   of more than one person. One choice for Projects, Clients, Invoices and
   Reports (Members). */
struct MoneyMemberPicker: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay

  var body: some View {
    if desk.inCompany, desk.people.count > 1 {
      let cur = desk.member == "*" ? nil : desk.person(desk.member)
      Button {
        var items = [Overlay.MenuItem(title: "All members (\(desk.people.count))", icon: "users", checked: cur == nil) {
          Members.shared.set("*", for: desk.space)
        }]
        items += desk.people.map { p in
          Overlay.MenuItem(title: label(p), checked: cur?.id == p.id) { Members.shared.set(p.id, for: desk.space) }
        }
        overlay.showMenu(items, title: "Whose work to show")
      } label: {
        HStack(spacing: 8) {
          if let cur { InitialFace(name: cur.name, size: 20) } else {
            Circle().fill(P.accentSurface).frame(width: 20, height: 20).overlay { Icon("users", size: 12).foregroundStyle(P.ink) }
          }
          Text(cur.map(label) ?? "All members").font(Typo.body).foregroundStyle(P.ink).lineLimit(1)
          Icon("chevron-down", size: 16).foregroundStyle(P.muted)
        }
        .padding(.leading, 14).padding(.trailing, 12)
        .frame(height: 36)
        .background(Color.white, in: Capsule())
        .overlay(Capsule().strokeBorder(P.subtle, lineWidth: 1))
        .contentShape(Capsule())
      }
      .buttonStyle(.plain)
      .accessibilityLabel("Whose work to show")
      .accessibilityValue(cur.map(label) ?? "All members")
    }
  }

  private func label(_ p: Person) -> String { p.id == desk.me?.id ? p.name + " (you)" : p.name }
}

/* A person's round face with their initial, as the desk draws one with no
   photo. */
struct InitialFace: View {
  var name: String
  var size: CGFloat = 24

  var body: some View {
    Circle().fill(P.accentSurface)
      .frame(width: size, height: size)
      .overlay {
        Text(String(name.prefix(1)).uppercased())
          .font(Typo.sans(size * 0.46, medium: true)).foregroundStyle(P.ink)
      }
      .accessibilityHidden(true)
  }
}

/* The client filter on Invoices, remembered per space on this device, as the
   desk keeps it in involet.invclient.v1. */
enum InvoiceClientFilter {
  private static let key = "involet.invclient.v1"
  static func read(_ space: String) -> String {
    (UserDefaults.standard.dictionary(forKey: key)?[space.isEmpty ? "me" : space] as? String) ?? "all"
  }
  static func write(_ space: String, _ value: String) {
    var all = UserDefaults.standard.dictionary(forKey: key) ?? [:]
    all[space.isEmpty ? "me" : space] = value
    UserDefaults.standard.set(all, forKey: key)
  }
}

/* An invoice's ⋯ menu, the desk's own list: each act and the way back out of
   it, only the one that applies, then the PDF, then the two ways out. */
enum InvoiceMenu {
  @MainActor
  static func items(_ inv: InvoiceRow, desk: DeskStore, overlay: Overlay, onGone: @escaping () -> Void = {}) -> [Overlay.MenuItem] {
    let id = inv.id
    var items: [Overlay.MenuItem] = []
    if !desk.readOnly {
      if inv.status == "draft" {
        items.append(.init(title: "Mark as sent", icon: "send") { desk.markSent(id); overlay.say(id + " marked as sent") })
      } else if inv.status != "paid" {
        items.append(.init(title: "Unmark sent", icon: "undo-2") { desk.unmarkSent(id); overlay.say(id + " is a draft again") })
      }
      if inv.status == "paid" {
        items.append(.init(title: "Mark as unpaid", icon: "rotate-ccw") {
          desk.unmarkPaid(id)
          overlay.say(id + (desk.invoice(id)?.status == "draft" ? " is a draft again" : " is outstanding again"))
        })
      } else {
        items.append(.init(title: "Mark as paid", icon: "circle-check") { desk.markPaid(id); overlay.say(id + " marked as paid") })
      }
    }
    items.append(.init(title: "Download PDF", icon: "download") { sharePDF(inv, desk: desk, overlay: overlay) })
    if !desk.readOnly {
      items.append(.divider())
      items.append(.init(title: "Roll back invoice", icon: "undo-2") {
        let project = desk.project(inv.projectId)
        desk.rollback(id)
        overlay.say(project.map { id + " rolled back to " + $0.name } ?? id + " rolled back")
        onGone()
      })
      items.append(.init(title: "Delete invoice", icon: "trash-2", danger: true) {
        confirmDelete(inv, desk: desk, overlay: overlay, onGone: onGone)
      })
    }
    return items
  }

  @MainActor
  static func confirmDelete(_ inv: InvoiceRow, desk: DeskStore, overlay: Overlay, onGone: @escaping () -> Void = {}) {
    overlay.confirm("Delete " + inv.id + "?", message: "It moves to the trash, where you can restore it.", confirm: "Delete") {
      desk.deleteInvoice(inv.id)
      onGone()
    }
  }

  /* The PDF, drawn on the device, handed to the system share sheet (save to
     Files, mail it, print it). */
  @MainActor
  static func sharePDF(_ inv: InvoiceRow, desk: DeskStore, overlay: Overlay) {
    Task {
      if let url = await InvoicePDF.file(desk.invoice(inv.id) ?? inv, desk: desk) {
        ShareFile.present(url)
      } else {
        overlay.say("The PDF could not be built", icon: "circle-x")
      }
    }
  }
}

/* The system share sheet over whatever is in front (allowed: it is the
   system's own way to hand a file on). */
@MainActor
enum ShareFile {
  static func present(_ url: URL) {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    guard let scene = scenes.first(where: { $0.activationState == .foregroundActive }) ?? scenes.first,
          var top = scene.keyWindow?.rootViewController ?? scene.windows.first?.rootViewController else { return }
    while let next = top.presentedViewController { top = next }
    let vc = UIActivityViewController(activityItems: [url], applicationActivities: nil)
    if let pop = vc.popoverPresentationController {
      pop.sourceView = top.view
      pop.sourceRect = CGRect(x: top.view.bounds.midX, y: top.view.bounds.maxY - 80, width: 1, height: 1)
      pop.permittedArrowDirections = []
    }
    top.present(vc, animated: true)
  }
}

/* A card's title, the web's h2 in a Card: Inter Tight 17, regular. */
struct CardTitle: View {
  var text: String
  init(_ text: String) { self.text = text }
  var body: some View {
    Text(text).font(Typo.display(17, medium: false)).foregroundStyle(P.ink)
  }
}

/* The uppercase label the web puts over a card's body ("NOTES"). */
struct CardLabel: View {
  var text: String
  init(_ text: String) { self.text = text }
  var body: some View { Text(text).eyebrow() }
}
