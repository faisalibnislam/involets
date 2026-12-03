import SwiftUI

/* One Settings section, full screen on a phone (the bar shows its name and
 * Back) or beside the rail in an iPad window. Each section is drawn as the
 * desk draws it: Cards with their headings, fields, toggles and buttons. */
struct SettingsSectionScreen: View {
  var section: String
  @Environment(DeskStore.self) private var desk

  var body: some View {
    let id = SettingsSection.resolve(section, company: desk.inCompany)
    ScreenScroll {
      VStack(alignment: .leading, spacing: 20) {
        switch id {
        case "companies": CompaniesSection()
        case "company": CompanySection()
        case "people": PeopleSection()
        case "brand": BrandingSection()
        case "invoicing": InvoicingSection()
        case "time": TimeTrackingSection()
        case "wallpaper": WallpaperSection()
        case "payment": PaymentSection()
        case "notifications": NotificationSettingsSection()
        case "profile": ProfileSection()
        case "account": AccountSection()
        case "plan": PlanSection()
        default: CompaniesSection()
        }
      }
      .frame(maxWidth: id == "wallpaper" ? 860 : 720, alignment: .leading)
    }
  }
}

/* "Only Northgate Studio's owner and admins can change them." */
struct LockNote: View {
  var lead: String
  @Environment(DeskStore.self) private var desk

  var body: some View {
    Text("\(lead) Only \(desk.team?.name ?? "the company")'s owner and admins can change them.")
      .font(Typo.body).foregroundStyle(P.secondary).fixedSize(horizontal: false, vertical: true)
  }
}
