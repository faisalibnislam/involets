import SwiftUI

/* Whose work, in a company's space (IVTEAM.memberScope): one choice for
 * Projects, Clients, Invoices and Reports, kept per company on this phone.
 * Until somebody picks, it is you; "*" is everybody. */
@MainActor
final class Members: ObservableObject {
  static let shared = Members()
  @Published private(set) var picks: [String: String] = (Vault.defaults.dictionary(forKey: "members.v1") as? [String: String]) ?? [:]

  func pick(for team: String, me: String?) -> String { picks[team] ?? me ?? "*" }

  func set(_ member: String, for team: String) {
    picks[team] = member
    Vault.defaults.set(picks, forKey: "members.v1")
  }
}

extension Desk {
  var member: String {
    guard inCompany else { return "*" }
    return Members.shared.pick(for: space, me: me?.id)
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
    let time = entries.filter { $0.projectId == p.id }
    if p.owner == nil && time.isEmpty { return true }
    return time.contains { tracked(by: member, $0) }
  }

  func inScope(_ c: ClientRow) -> Bool {
    guard scoped else { return true }
    return liveProjects.contains { $0.clientId == c.id && inScope($0) }
  }

  func inScope(_ i: InvoiceRow) -> Bool {
    guard scoped else { return true }
    if let p = project(i.projectId), p.owner == member { return true }
    let mine = Set(entries.filter { tracked(by: member, $0) }.map(\.id))
    return i.entryIds.contains { mine.contains($0) }
  }
}

/* The picker, for the head of a screen in a company's space. */
struct MemberPicker: View {
  @EnvironmentObject var desk: Desk
  @ObservedObject private var members = Members.shared

  var body: some View {
    if desk.inCompany, desk.people.count > 1 {
      Menu {
        Button { members.set("*", for: desk.space) } label: { pickLabel("All members", desk.member == "*") }
        ForEach(desk.people) { p in
          Button { members.set(p.id, for: desk.space) } label: { pickLabel(p.id == desk.me?.id ? p.name + " (you)" : p.name, desk.member == p.id) }
        }
      } label: {
        HStack(spacing: 6) {
          Glyph(name: "users", size: 15)
          Text(title).font(Face.sans(14)).lineLimit(1)
          Glyph(name: "chevron-down", size: 13, color: Paper.secondary)
        }
        .foregroundStyle(Paper.title)
        .padding(.horizontal, 14).frame(height: 36)
        .background(Capsule().fill(Paper.raised))
        .overlay(Capsule().strokeBorder(Paper.border))
      }
    }
  }

  private var title: String {
    if desk.member == "*" { return "All members" }
    if desk.member == desk.me?.id { return "You" }
    return desk.person(desk.member)?.name ?? "A member"
  }

  @ViewBuilder private func pickLabel(_ t: String, _ on: Bool) -> some View {
    if on { Label(t, systemImage: "checkmark") } else { Text(t) }
  }
}

/* Nothing for the member picked: say so, and offer everybody's. */
struct MemberEmpty: View {
  @EnvironmentObject var desk: Desk
  var what: String
  var body: some View {
    VStack(spacing: 10) {
      Text("Nothing here for " + (desk.member == desk.me?.id ? "you" : (desk.person(desk.member)?.name ?? "this member")))
        .font(Face.sans(16, .medium))
      Text("These are the " + what + " they own or have tracked time on.").font(Face.sans(14)).foregroundStyle(Paper.muted).multilineTextAlignment(.center)
      PillButton(title: "Show all members", style: .secondary) { Members.shared.set("*", for: desk.space) }
    }
    .frame(maxWidth: .infinity).padding(.vertical, 30)
  }
}
