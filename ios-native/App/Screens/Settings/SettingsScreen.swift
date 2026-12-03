import SwiftUI

/* Settings (SettingsScreen in involets-screens.jsx). On a phone the sections
 * are a list of their own, each a white card with its tinted icon, and each
 * opens full screen with Back to the list. In an iPad window the list is the
 * desk's 214-wide rail beside the chosen section. */
struct SettingsScreen: View {
  @Environment(\.phone) private var phone
  @Environment(DeskStore.self) private var desk
  @Environment(DeskNav.self) private var nav
  @Environment(Overlay.self) private var overlay
  @State private var picked: String?

  var body: some View {
    let sections = SettingsSection.list(company: desk.inCompany)
    if phone {
      ScrollView {
        VStack(spacing: 8) {
          ForEach(sections) { s in
            SettingsSectionRow(section: s, rail: false, on: false) { nav.push(.settings(s.id)) }
          }
        }
        .padding(.horizontal, 12).padding(.top, 12).padding(.bottom, 40)
      }
      .background(P.page)
      .task {
        #if DEBUG
        /* IV_SHEET=notifications opens the notification centre (screenshots) */
        if ProcessInfo.processInfo.environment["IV_SHEET"] == "notifications" { overlay.present { NotificationCenterSheet() } }
        #endif
        await desk.loadAccount()
      }
    } else {
      let current = SettingsSection.resolve(picked ?? sections[0].id, company: desk.inCompany)
      HStack(spacing: 0) {
        ScrollView {
          VStack(alignment: .leading, spacing: 3) {
            HStack(spacing: 10) {
              AppIcon(app: .settings, size: 34)
              Text("Settings").font(Typo.display(15)).foregroundStyle(P.ink)
            }
            .padding(.horizontal, 8).padding(.top, 4).padding(.bottom, 14)
            ForEach(sections) { s in
              SettingsSectionRow(section: s, rail: true, on: s.id == current) { picked = s.id }
            }
          }
          .padding(12)
        }
        .frame(width: 214)
        .background(P.surfaceTint)
        SettingsSectionScreen(section: current)
          .id(current)
          .frame(maxWidth: .infinity)
      }
      .environment(\.settingsGo, { picked = $0 })
      .task { await desk.loadAccount() }
    }
  }
}

/* A section in the list: on a phone a white card 52 tall with the icon, the
   label and a chevron; in the rail a 40-tall row, white only when chosen. */
struct SettingsSectionRow: View {
  var section: SettingsSection
  var rail: Bool
  var on: Bool
  var action: () -> Void

  var body: some View {
    Button(action: action) {
      HStack(spacing: 11) {
        TintTile(icon: section.icon, tint: section.tint)
        Text(section.label)
          .font(Typo.sans(14, medium: rail && on))
          .foregroundStyle(on || !rail ? P.ink : P.secondary)
          .frame(maxWidth: .infinity, alignment: .leading)
        if on || !rail { Icon("chevron-right", size: 13).foregroundStyle(P.faint) }
      }
      .padding(.horizontal, rail ? 10 : 14)
      .padding(.vertical, rail ? 7 : 10)
      .frame(minHeight: rail ? 40 : 52)
      .background {
        if on || !rail {
          RoundedRectangle(cornerRadius: Radius.md, style: .continuous).fill(P.paper).elevation(.xs)
        }
      }
      .contentShape(.rect)
    }
    .buttonStyle(PressScale(scale: 0.98))
    .accessibilityAddTraits(on ? .isSelected : [])
  }
}
