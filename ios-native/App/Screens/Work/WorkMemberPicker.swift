import SwiftUI

/* In a company's space: whose work Projects and Clients show (the desk's
 * IVTEAM.MemberPicker). One choice for every list, kept per company on this
 * device (Members.swift); a pill with the member's face and name, opening
 * the choices as the web's action sheet. Nothing outside a company. */
struct WorkMemberPicker: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay

  var body: some View {
    if desk.inCompany {
      Button {
        var items = [Overlay.MenuItem(title: "All members", icon: "users", checked: desk.member == "*") {
          Members.shared.set("*", for: desk.space)
        }]
        for p in desk.people {
          items.append(Overlay.MenuItem(title: p.id == desk.me?.id ? p.name + " (you)" : p.name, checked: desk.member == p.id) {
            Members.shared.set(p.id, for: desk.space)
          })
        }
        overlay.showMenu(items, title: "Whose work")
      } label: {
        HStack(spacing: 8) {
          if desk.member == "*" {
            Circle().fill(P.grey1).frame(width: 20, height: 20).overlay { Icon("users", size: 12).foregroundStyle(P.ink) }
          } else if let p = desk.person(desk.member) {
            PersonFace(person: p, size: 20)
          }
          Text(desk.memberName).font(Typo.supportingMedium).foregroundStyle(P.ink).lineLimit(1)
          Icon("chevron-down", size: 14).foregroundStyle(P.muted)
        }
        .padding(.leading, 8).padding(.trailing, 12)
        .frame(height: 36)
        .background(Color.white, in: Capsule())
        .overlay(Capsule().strokeBorder(P.subtle, lineWidth: 1))
        .contentShape(Capsule())
      }
      .buttonStyle(PressScale())
      .frame(minHeight: Space.touch)
      .accessibilityLabel("Whose work")
      .accessibilityValue(desk.memberName)
    }
  }
}

/* A member's lists with nothing in them (IVTEAM.MemberEmpty). */
struct WorkMemberEmpty: View {
  var what: String
  var icon: String
  @Environment(DeskStore.self) private var desk

  var body: some View {
    EmptyState(icon: icon, title: "No \(what) for \(desk.memberName)",
               text: "Their \(what) show here once they own one or track time on it.",
               action: "Show all members") { Members.shared.set("*", for: desk.space) }
  }
}

/* The company's plan has ended: its space is read-only. */
struct ReadOnlyNotice: View {
  @Environment(DeskStore.self) private var desk
  var body: some View {
    if desk.readOnly {
      Notice(tone: .warning, title: "This company is read-only",
             text: "Its plan has ended, so its space is read-only until its owner renews it.")
    }
  }
}
