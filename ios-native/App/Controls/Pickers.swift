import SwiftUI

/* The web's select (a PickerField): a white pill with the chosen value and a
 * chevron; tapping opens the choices as the web's action sheet. Never the
 * system Picker or Menu, which iOS draws in glass. */
struct PickerField<Value: Hashable>: View {
  var label: String?
  var options: [(Value, String)]
  @Binding var selection: Value
  var icon: String?
  var height: CGFloat = 44
  var title: String?
  @Environment(Overlay.self) private var overlay

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      if let label { Text(label).font(Typo.supportingMedium).foregroundStyle(P.secondary) }
      Button {
        overlay.showMenu(options.map { o in
          Overlay.MenuItem(title: o.1, checked: o.0 == selection) { selection = o.0 }
        }, title: title ?? label)
      } label: {
        HStack(spacing: 9) {
          if let icon { Icon(icon, size: 16).foregroundStyle(P.muted) }
          Text(options.first { $0.0 == selection }?.1 ?? "Choose")
            .font(Typo.input).foregroundStyle(P.ink).lineLimit(1)
          Spacer(minLength: 6)
          Icon("chevron-down", size: 16).foregroundStyle(P.muted)
        }
        .padding(.horizontal, 14)
        .frame(height: height)
        .background(Color.white, in: Capsule())
        .overlay(Capsule().strokeBorder(P.subtle, lineWidth: 1))
        .contentShape(Capsule())
      }
      .buttonStyle(.plain)
      .accessibilityLabel(label ?? title ?? "Choose")
      .accessibilityValue(options.first { $0.0 == selection }?.1 ?? "")
    }
  }
}

/* A date field: a pill showing the date as the desk writes it ("3 Dec 2026");
   tapping opens a bottom sheet with the calendar. */
struct DateField: View {
  var label: String?
  @Binding var date: Date
  var range: ClosedRange<Date>? = nil
  @Environment(Overlay.self) private var overlay

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      if let label { Text(label).font(Typo.supportingMedium).foregroundStyle(P.secondary) }
      Button {
        overlay.present { DateSheet(date: $date, title: label ?? "Date", range: range) }
      } label: {
        HStack(spacing: 9) {
          Icon("calendar", size: 16).foregroundStyle(P.muted)
          Text(date, format: .dateTime.day().month(.abbreviated).year()).font(Typo.input).foregroundStyle(P.ink)
          Spacer(minLength: 6)
        }
        .padding(.horizontal, 14)
        .frame(height: 44)
        .background(Color.white, in: Capsule())
        .overlay(Capsule().strokeBorder(P.subtle, lineWidth: 1))
        .contentShape(Capsule())
      }
      .buttonStyle(.plain)
      .accessibilityLabel(label ?? "Date")
      .accessibilityValue(Text(date, format: .dateTime.day().month().year()))
    }
  }
}

private struct DateSheet: View {
  @Binding var date: Date
  var title: String
  var range: ClosedRange<Date>?
  @Environment(Overlay.self) private var overlay
  @State private var picked = Date()

  var body: some View {
    SheetLayout(title: title, primary: "Done", onPrimary: { date = picked; overlay.dismissSheet() }) {
      Group {
        if let range {
          DatePicker("", selection: $picked, in: range, displayedComponents: .date)
        } else {
          DatePicker("", selection: $picked, displayedComponents: .date)
        }
      }
      .datePickerStyle(.graphical)
      .tint(.black)
      .labelsHidden()
    }
    .onAppear { picked = date }
  }
}

/* The web's Modal laid out as a phone bottom sheet: a 26 title, the body, and
   the footer's Cancel (secondary) and primary, full width. */
struct SheetLayout<Content: View>: View {
  var title: String
  var subtitle: String?
  var primary: String?
  var primaryKind: PaperButtonStyle.Kind = .primary
  var primaryDisabled = false
  var onPrimary: (() -> Void)?
  var cancel: String? = "Cancel"
  @ViewBuilder var content: Content
  @Environment(Overlay.self) private var overlay

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      Text(title).font(Typo.display(26)).tracking(-0.52).foregroundStyle(P.ink)
        .padding(.top, 8)
      if let subtitle { Text(subtitle).font(Typo.body).foregroundStyle(P.secondary).padding(.top, 4) }
      VStack(alignment: .leading, spacing: 14) { content }
        .padding(.vertical, 20)
      if primary != nil || cancel != nil {
        HStack(spacing: 10) {
          if let cancel { PaperButton(cancel, kind: .secondary, fill: true) { overlay.dismissSheet() } }
          if let primary, let onPrimary {
            PaperButton(primary, kind: primaryKind, fill: true, action: onPrimary).disabled(primaryDisabled)
          }
        }
      }
    }
    .padding(.horizontal, 22)
    .padding(.bottom, 22)
  }
}
