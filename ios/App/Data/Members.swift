import SwiftUI

/* Whose work, in a company's space (IVTEAM.memberScope on the desk): one
 * choice for Projects, Clients, Invoices and Reports, kept per company on
 * this device (involet.member.v1, as the desk keeps it). Until somebody
 * picks, it is you; "*" is All members. Overview and the home screen stay
 * the whole company's, deliberately, as on the desk. The Timesheet is
 * always your own time: it is the timer's view (/api/extension), which in a
 * company shows the caller's own entries. */
@Observable
final class Members {
  static let shared = Members()
  private static let key = "involet.member.v1"
  private(set) var picks: [String: String] = (Vault.defaults.dictionary(forKey: key) as? [String: String]) ?? [:]

  func pick(for team: String, me: String?) -> String { picks[team] ?? me ?? "*" }

  func set(_ member: String, for team: String) {
    picks[team] = member
    Vault.defaults.set(picks, forKey: Self.key)
  }
}

extension DeskStore {
  /* the member whose work the lists show: "*" outside a company */
  var member: String {
    guard inCompany else { return "*" }
    let m = Members.shared.pick(for: space, me: me?.id)
    /* someone who has left the company: everybody's */
    return m == "*" || people.isEmpty || person(m) != nil ? m : "*"
  }
  var scoped: Bool { member != "*" }

  /* an entry not back from the server has no `by` yet, and is yours */
  func tracked(by member: String, _ e: EntryRow) -> Bool { (e.by ?? me?.id) == member }

  func scopedEntries() -> [EntryRow] {
    guard scoped else { return liveEntries }
    return liveEntries.filter { tracked(by: member, $0) }
  }

  /* a member's projects: theirs, or ones they have tracked time on; an
     unowned project with no time yet is everybody's */
  func inScope(_ p: ProjectRow) -> Bool {
    guard scoped else { return true }
    if p.owner == member { return true }
    let time = liveEntries.filter { $0.projectId == p.id }
    if p.owner == nil && time.isEmpty { return true }
    return time.contains { tracked(by: member, $0) }
  }

  /* the clients of those projects */
  func inScope(_ c: ClientRow) -> Bool {
    guard scoped else { return true }
    return liveProjects.contains { $0.clientId == c.id && inScope($0) }
  }

  /* invoices billing any of their entries, or on a project they own */
  func inScope(_ i: InvoiceRow) -> Bool {
    guard scoped else { return true }
    if let p = project(i.projectId), p.owner == member { return true }
    let mine = Set(liveEntries.filter { tracked(by: member, $0) }.map(\.id))
    return i.entryIds.contains { mine.contains($0) }
  }

  var memberName: String {
    if member == "*" { return "All members" }
    if member == me?.id { return "You" }
    return person(member)?.name ?? "A member"
  }
}

/* The picker, at the head of a screen in a company's space. */
struct MemberPicker: View {
  @Environment(DeskStore.self) private var desk

  var body: some View {
    if desk.inCompany, desk.people.count > 1 {
      PaperMenu(items: {
        [MenuEntry(title: "All members", icon: "users", checked: desk.member == "*") { Members.shared.set("*", for: desk.space) }, .line]
          + desk.people.map { p in
            MenuEntry(title: p.id == desk.me?.id ? p.name + " (you)" : p.name, checked: desk.member == p.id) { Members.shared.set(p.id, for: desk.space) }
          }
      }) {
        HStack(spacing: 6) {
          Glyph(name: "users", size: 15)
          Text(desk.memberName).font(Face.sans(14)).lineLimit(1)
          Glyph(name: "chevron-down", size: 13, color: Paper.secondary)
        }
        .foregroundStyle(Paper.title)
        .padding(.horizontal, 14).frame(height: 36)
        .background(Capsule().fill(Paper.raised))
        .overlay(Capsule().strokeBorder(Paper.border))
        .reach(36)
      }
      .accessibilityLabel("Whose work: " + desk.memberName)
    }
  }
}

/* Nothing for the member picked: say so, and offer everybody's
   (IVTEAM.MemberEmpty), instead of the first-run empty state. */
struct MemberEmpty: View {
  @Environment(DeskStore.self) private var desk
  var what: String

  var body: some View {
    CardBox {
      VStack(spacing: 10) {
        Text("Nothing here for " + (desk.member == desk.me?.id ? "you" : (desk.person(desk.member)?.name ?? "this member")))
          .font(Face.sans(16, .medium))
        Text("These are the " + what + (desk.member == desk.me?.id ? " you own" : " they own") + " or have tracked time on.").font(Face.sans(14)).foregroundStyle(Paper.muted).multilineTextAlignment(.center)
        PillButton(title: "Show all members") { Members.shared.set("*", for: desk.space) }
      }
      .frame(maxWidth: .infinity).padding(.vertical, 14)
    }
  }
}

/* A company whose owner's plan has ended: everything reads, nothing saves. */
struct ReadOnlyStrip: View {
  @Environment(DeskStore.self) private var desk
  var body: some View {
    if desk.readOnly {
      HStack(alignment: .top, spacing: 10) {
        Glyph(name: "lock", size: 16)
        Text("This company's plan has ended, so its space is read-only until its owner renews it.")
          .font(Face.sans(14)).foregroundStyle(Paper.title).fixedSize(horizontal: false, vertical: true)
        Spacer(minLength: 0)
      }
      .padding(14)
      .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Paper.butter))
    }
  }
}
