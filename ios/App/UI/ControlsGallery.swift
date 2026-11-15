#if DEBUG
import SwiftUI

/* Every control in App/UI on one page, for checking the paper look in a
   simulator while the apps are rebuilt. Debug builds only; it stands in
   for the Account app until that comes back. */
struct ControlsGallery: View {
  @Environment(Router.self) private var router
  @State private var text = ""
  @State private var segment = 0
  @State private var chip = "all"
  @State private var on = true
  @State private var count = 2
  @State private var date = Date()
  @State private var choice = "usd"

  var body: some View {
    AppScreen(title: "Controls", trailing: {
      MoreButton { [MenuEntry(title: "Edit", icon: "pencil"), .line, MenuEntry(title: "Move to trash", icon: "trash-2", destructive: true)] }
    }) {
      SectionTitle(text: "Buttons")
      CardBox {
        VStack(alignment: .leading, spacing: 10) {
          PillButton(title: "New invoice", icon: "plus", style: .primary) {}
          PillButton(title: "Export", icon: "download") {}
          PillButton(title: "Delete", style: .danger) {
            router.confirm = Confirm(title: "Move this to the trash?", message: "You can restore it from Trash.", action: "Move to trash") {}
          }
        }
      }
      SectionTitle(text: "Fields")
      CardBox {
        VStack(alignment: .leading, spacing: 14) {
          FormField(label: "Client name", text: $text, placeholder: "Northgate")
          FormPicker(label: "Currency", options: [("usd", "US dollar"), ("eur", "Euro"), ("gbp", "Pound sterling")], value: $choice)
          HStack { DateField(date: $date); TimeField(date: $date) }
          FormToggle(label: "Billable", detail: "Counts toward the next invoice", on: $on)
          PaperStepper(label: "Every", value: $count, range: 1...12)
          SearchField(placeholder: "Search projects", text: $text)
        }
      }
      SectionTitle(text: "Choosing")
      Segments(options: [(0, "Day"), (1, "Week"), (2, "Month")], value: $segment)
      Chips(options: [("all", "All"), ("draft", "Draft"), ("sent", "Sent"), ("paid", "Paid")], value: $chip)
      SectionTitle(text: "Figures")
      HStack(spacing: 10) {
        Figure(label: "Unbilled", value: "$1,240.00", caption: "4 projects")
        Figure(label: "This week", value: "18:30", fill: Paper.accentSurface)
      }
      HStack(spacing: 6) {
        Badge.invoice("draft"); Badge.invoice("sent"); Badge.invoice("paid"); Badge.invoice("overdue")
      }
      Strip(icon: "cloud-off", text: "You're offline. What you see is from 2 minutes ago.") {}
      ListCard {
        ForEach(["Website refresh", "Brand guide", "Retainer"], id: \.self) { name in
          Button { router.go(.page(name)) } label: {
            HStack {
              Text(name).font(Face.sans(15)).foregroundStyle(Paper.title)
              Spacer()
              Glyph(name: "chevron-right", size: 16, color: Paper.muted)
            }
            .frame(minHeight: 48)
            .contentShape(Rectangle())
          }
          .buttonStyle(Press())
          .holdMenu { [MenuEntry(title: "Open", icon: "arrow-up-right")] }
          if name != "Retainer" { Hairline() }
        }
      }
    }
  }
}
#endif
