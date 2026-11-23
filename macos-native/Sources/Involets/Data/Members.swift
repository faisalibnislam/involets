import Foundation
import Observation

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
  private(set) var picks: [String: String] = (UserDefaults.standard.dictionary(forKey: key) as? [String: String]) ?? [:]

  func pick(for team: String, me: String?) -> String { picks[team] ?? me ?? "*" }

  func set(_ member: String, for team: String) {
    picks[team] = member
    UserDefaults.standard.set(picks, forKey: Self.key)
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
