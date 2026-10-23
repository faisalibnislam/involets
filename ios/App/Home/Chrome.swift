import SwiftUI

/* The pieces every screen is built from, as the desk's phone layout draws
 * them (phoneShell in involets-desktop.jsx): the wallpaper, the floating
 * white pill bar, white cards on pale paper, pill buttons, status badges. */

struct Wallpaper: View {
  private static let image: UIImage? = {
    guard let url = Bundle.main.url(forResource: "wallpaper", withExtension: "jpg") else { return nil }
    return UIImage(contentsOfFile: url.path)
  }()

  /* Cover, with the picture's focus 62% across on a phone (where the desk's
     phone home puts it) and centred on a tablet. */
  var body: some View {
    GeometryReader { geo in
      if let img = Self.image, img.size.width > 0, img.size.height > 0 {
        let scale = max(geo.size.width / img.size.width, geo.size.height / img.size.height)
        let w = img.size.width * scale, h = img.size.height * scale
        let fx: CGFloat = UIDeviceShim.isPad ? 0.5 : 0.62
        Image(uiImage: img).resizable()
          .frame(width: w, height: h)
          .offset(x: -(w - geo.size.width) * fx, y: -(h - geo.size.height) / 2)
          .frame(width: geo.size.width, height: geo.size.height, alignment: .topLeading)
          .clipped()
      } else {
        LinearGradient(colors: [Color(hex: 0x50BCF6), Color(hex: 0x73A539)], startPoint: .top, endPoint: .bottom)
      }
    }
    .ignoresSafeArea()
  }
}

/* The app screens' header: one white pill, Back on the left, the title,
   and the screen's own actions on the right. On iPad it sits inside the
   window, so Back closes to the home screen only when there is nowhere to
   go back to. */
struct AppHeader<Trailing: View>: View {
  @EnvironmentObject var nav: Nav
  var title: String
  var showHome = UIDeviceShim.isPad
  @ViewBuilder var trailing: () -> Trailing

  var body: some View {
    HStack(spacing: 6) {
      if showHome {
        /* the desk window's close light: coral, a small x, top left */
        Button { nav.home() } label: {
          Glyph(name: "x", size: 11, color: Color.black.opacity(0.55))
            .frame(width: 30, height: 21)
            .background(RoundedRectangle(cornerRadius: 5, style: .continuous).fill(Color(hex: 0xED736B)))
            .overlay(RoundedRectangle(cornerRadius: 5, style: .continuous).strokeBorder(Color.black.opacity(0.16)))
            .frame(width: 44, height: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(Press()).accessibilityLabel("Close")
        if !nav.path.isEmpty {
          Button { nav.back() } label: { Glyph(name: "chevron-left", size: 21).frame(width: 36, height: 44).contentShape(Rectangle()) }
            .buttonStyle(Press()).accessibilityLabel("Back")
        }
      } else {
        Button { nav.back() } label: { Glyph(name: "chevron-left", size: 22).frame(width: 44, height: 44).contentShape(Rectangle()) }
          .buttonStyle(Press()).accessibilityLabel(nav.path.isEmpty ? "Home" : "Back")
      }
      Text(title).font(Face.sans(17, .medium)).foregroundStyle(Paper.title).lineLimit(1)
        .frame(maxWidth: .infinity, alignment: showHome ? .leading : .center)
      HStack(spacing: 2) { trailing() }.frame(minWidth: showHome ? 0 : 44, alignment: .trailing)
    }
    .padding(.horizontal, 6)
    .frame(height: 56)
    .background(Capsule().fill(Paper.raised).shadow(color: .black.opacity(0.08), radius: 9, y: 6))
  }
}

extension AppHeader where Trailing == EmptyView {
  init(title: String) { self.title = title; self.trailing = { EmptyView() } }
}

/* The iPad window's own top, as the desk draws a window: a bar along the
   top edge with the close light and Back, and under it the six core apps as
   tabs, the open one a white pill. The page's title is in the page. */
struct WindowBar: View {
  @EnvironmentObject var nav: Nav
  static let tabs: [AppKey] = [.dashboard, .clients, .projects, .time, .invoices, .reports]

  var body: some View {
    VStack(spacing: 0) {
      HStack(spacing: 8) {
        Button { nav.home() } label: {
          Glyph(name: "x", size: 10, color: Color.black.opacity(0.55))
            .frame(width: 28, height: 19)
            .background(RoundedRectangle(cornerRadius: 5, style: .continuous).fill(Color(hex: 0xED736B)))
            .overlay(RoundedRectangle(cornerRadius: 5, style: .continuous).strokeBorder(Color.black.opacity(0.16)))
            .frame(width: 40, height: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(Press()).accessibilityLabel("Close")
        if !nav.path.isEmpty {
          Button { nav.back() } label: { Glyph(name: "chevron-left", size: 19).frame(width: 34, height: 44).contentShape(Rectangle()) }
            .buttonStyle(Press()).accessibilityLabel("Back")
        }
        Spacer()
      }
      .padding(.horizontal, 10)
      .frame(height: 50)
      HStack(spacing: 4) {
        ForEach(Self.tabs) { app in
          let on = nav.app == app
          Button { if !on || !nav.path.isEmpty { nav.app = nil; nav.open(app) } } label: {
            HStack(spacing: 8) {
              Circle().fill(app.tile).frame(width: 10, height: 10)
              Text(app.title).font(Face.sans(15, on ? .medium : .regular)).foregroundStyle(on ? Paper.title : Paper.secondary)
            }
            .frame(maxWidth: .infinity, minHeight: 38)
            .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(on ? Paper.raised : .clear)
              .shadow(color: .black.opacity(on ? 0.06 : 0), radius: 3, y: 1))
            .contentShape(Rectangle())
          }
          .buttonStyle(Press())
          .accessibilityLabel(app.title)
          .accessibilityAddTraits(on ? .isSelected : [])
        }
      }
      .padding(.horizontal, 10).padding(.vertical, 6)
      .background(Paper.sunken)
      Hairline()
    }
    .background(Paper.raised)
  }
}

/* The page's title, big, with the page's own acts beside it (the desk's
   ScreenHeader inside a window). */
struct PageTitle<Trailing: View>: View {
  var title: String
  @ViewBuilder var trailing: () -> Trailing

  var body: some View {
    HStack(alignment: .center, spacing: 12) {
      Text(title).font(Face.figure(28)).foregroundStyle(Paper.title).lineLimit(1)
      Spacer(minLength: 8)
      HStack(spacing: 8) { trailing() }
    }
    .padding(.top, 4)
  }
}

/* A screen of an app: the header, then whatever scrolls under it. */
struct AppScreen<Content: View, Trailing: View>: View {
  var title: String
  var refresh: (() async -> Void)? = nil
  @ViewBuilder var trailing: () -> Trailing
  @ViewBuilder var content: () -> Content

  var body: some View {
    VStack(spacing: 0) {
      if UIDeviceShim.isPad {
        WindowBar()
      } else {
        AppHeader(title: title, trailing: trailing)
          /* room on every side for the pill's shadow: the navigation
             container clips whatever is drawn past its edges */
          .padding(.horizontal, 12)
          .padding(.top, 6)
          .padding(.bottom, 8)
      }
      ScrollView {
        VStack(alignment: .leading, spacing: 14) {
          if UIDeviceShim.isPad { PageTitle(title: title, trailing: trailing).padding(.top, 14) }
          content()
        }
          .padding(.horizontal, UIDeviceShim.isPad ? 28 : 16)
          .padding(.top, 6)
          .padding(.bottom, 28)
          .frame(maxWidth: UIDeviceShim.isPad ? .infinity : 680, alignment: .leading)
          .frame(maxWidth: .infinity)
      }
      .scrollDismissesKeyboard(.interactively)
      .refreshable { if let refresh = refresh { await refresh() } }
    }
    .background(Paper.page)
    .toolbar(.hidden, for: .navigationBar)
  }
}

extension AppScreen where Trailing == EmptyView {
  init(title: String, refresh: (() async -> Void)? = nil, @ViewBuilder content: @escaping () -> Content) {
    self.title = title; self.refresh = refresh; self.trailing = { EmptyView() }; self.content = content
  }
}

/* A white card on the page. */
struct CardBox<Content: View>: View {
  var padding: CGFloat = 16
  var fill: Color = Paper.raised
  @ViewBuilder var content: () -> Content
  var body: some View {
    VStack(alignment: .leading, spacing: 0) { content() }
      .padding(padding)
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(fill)
        .shadow(color: .black.opacity(fill == Paper.raised ? 0.05 : 0), radius: 5, y: 2))
  }
}

/* A list in a card: rows divided by hairlines. */
struct ListCard<Content: View>: View {
  @ViewBuilder var content: () -> Content
  var body: some View {
    VStack(spacing: 0) { content() }
      .padding(.horizontal, 16)
      .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Paper.raised).shadow(color: .black.opacity(0.05), radius: 5, y: 2))
  }
}

struct Hairline: View {
  var body: some View { Paper.hairline.frame(height: 1) }
}

/* A figure with its label: the KPI card. */
struct Figure: View {
  var label: String
  var value: String
  var caption: String? = nil
  var fill: Color = Paper.raised
  var ink: Color = Paper.title

  var body: some View {
    VStack(alignment: .leading, spacing: 3) {
      Text(label).font(Face.sans(13)).foregroundStyle(fill == Paper.raised ? Paper.muted : Paper.secondary)
      Text(value).font(Face.figure(22)).foregroundStyle(ink).lineLimit(1).minimumScaleFactor(0.6)
      if let caption = caption { Text(caption).font(Face.sans(12)).foregroundStyle(Paper.muted).lineLimit(1) }
    }
    .padding(14)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(fill).shadow(color: .black.opacity(fill == Paper.raised ? 0.05 : 0), radius: 5, y: 2))
  }
}

/* A status badge: capitals, the one place they belong. */
struct Badge: View {
  var text: String
  var fill: Color = Paper.sunken
  var ink: Color = Paper.title
  var body: some View {
    Text(text.uppercased())
      .font(Face.sans(11, .medium)).tracking(0.5)
      .foregroundStyle(ink)
      .padding(.horizontal, 7).padding(.vertical, 3)
      .background(RoundedRectangle(cornerRadius: 6, style: .continuous).fill(fill))
  }

  static func invoice(_ status: String) -> Badge {
    switch status {
    case "draft": return Badge(text: "Draft")
    case "sent": return Badge(text: "Sent", fill: Paper.accentSurface)
    case "paid": return Badge(text: "Paid", fill: Color(hex: 0xE5F8EE))
    case "overdue": return Badge(text: "Overdue", fill: Color(hex: 0xFDECEB), ink: Paper.coral)
    case "void": return Badge(text: "Void")
    default: return Badge(text: status)
    }
  }

  static func billing(_ b: Desk.Billing) -> Badge {
    switch b {
    case .unbilled, .partial: return Badge(text: b.label, fill: Paper.butter)
    case .billed: return Badge(text: b.label, fill: Color(hex: 0xE5F8EE))
    case .recurring: return Badge(text: b.label, fill: Paper.accentSurface)
    }
  }
}

/* A row of pill choices: the segmented control. */
struct Segments<T: Hashable>: View {
  var options: [(T, String)]
  @Binding var value: T

  var body: some View {
    HStack(spacing: 0) {
      ForEach(options, id: \.0) { opt in
        Button { value = opt.0 } label: {
          Text(opt.1).font(Face.sans(14, value == opt.0 ? .medium : .regular))
            .foregroundStyle(value == opt.0 ? Paper.title : Paper.secondary)
            .frame(maxWidth: .infinity, minHeight: 36)
            .background(Capsule().fill(value == opt.0 ? Paper.raised : .clear).shadow(color: .black.opacity(value == opt.0 ? 0.08 : 0), radius: 2, y: 1))
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
      }
    }
    .padding(3)
    .background(Capsule().fill(Paper.sunken))
  }
}

/* Chips that filter a list. */
struct Chips<T: Hashable>: View {
  var options: [(T, String)]
  @Binding var value: T

  var body: some View {
    ScrollView(.horizontal, showsIndicators: false) {
      HStack(spacing: 6) {
        ForEach(options, id: \.0) { opt in
          let on = value == opt.0
          Button { value = opt.0 } label: {
            Text(opt.1).font(Face.sans(14, on ? .medium : .regular))
              .foregroundStyle(on ? .white : Paper.title)
              .padding(.horizontal, 14).frame(height: 36)
              .background(Capsule().fill(on ? Paper.title : Paper.raised))
              .overlay(Capsule().strokeBorder(on ? .clear : Paper.border))
          }
          .buttonStyle(.plain)
        }
      }
    }
  }
}

/* The search field. */
struct SearchField: View {
  var placeholder: String
  @Binding var text: String
  var body: some View {
    HStack(spacing: 8) {
      Glyph(name: "search", size: 16, color: Paper.muted)
      TextField(placeholder, text: $text).font(Face.sans(15)).textInputAutocapitalization(.never).autocorrectionDisabled()
      if !text.isEmpty {
        Button { text = "" } label: { Glyph(name: "x", size: 14, color: Paper.muted) }.buttonStyle(Press())
      }
    }
    .padding(.horizontal, 16).frame(height: 44)
    .background(Capsule().fill(Paper.sunken))
  }
}

/* Nothing here: a tilted tile, a line and the next act. */
struct EmptyNote: View {
  var icon: String
  var title: String
  var text: String
  var action: (String, () -> Void)? = nil
  var body: some View {
    VStack(spacing: 10) {
      Glyph(name: icon, size: 20)
        .frame(width: 44, height: 44)
        .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Paper.lavender))
        .rotationEffect(.degrees(-4))
      Text(title).font(Face.sans(16, .medium)).foregroundStyle(Paper.title)
      Text(text).font(Face.sans(14)).foregroundStyle(Paper.muted).multilineTextAlignment(.center).frame(maxWidth: 300)
      if let action = action {
        PillButton(title: action.0, icon: "plus", style: .secondary, action: action.1)
      }
    }
    .frame(maxWidth: .infinity)
    .padding(.vertical, 36)
  }
}

/* The section heading over a card. */
struct SectionTitle: View {
  var text: String
  var trailing: String? = nil
  var action: (() -> Void)? = nil
  var body: some View {
    HStack {
      Text(text).font(Face.sans(17, .medium)).foregroundStyle(Paper.title)
      Spacer()
      if let trailing = trailing, let action = action {
        Button(trailing, action: action).font(Face.sans(14)).foregroundStyle(Paper.title).underline()
      }
    }
    .padding(.horizontal, 4).padding(.top, 6)
  }
}

/* A line in a form: a label and a field, pill-shaped. */
struct FormField: View {
  var label: String
  @Binding var text: String
  var placeholder = ""
  var keyboard: UIKeyboardType = .default
  var disabled = false
  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(label).font(Face.sans(13, .medium)).foregroundStyle(Paper.title)
      TextField(placeholder, text: $text)
        .keyboardType(keyboard)
        .textInputAutocapitalization(keyboard == .default ? .sentences : .never)
        .autocorrectionDisabled(keyboard != .default)
        .font(Face.sans(16))
        .padding(.horizontal, 16).frame(minHeight: 46)
        .background(Capsule().fill(Paper.sunken))
        .disabled(disabled)
        .opacity(disabled ? 0.6 : 1)
    }
  }
}

struct FormArea: View {
  var label: String
  @Binding var text: String
  var placeholder = ""
  var disabled = false
  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(label).font(Face.sans(13, .medium)).foregroundStyle(Paper.title)
      TextField(placeholder, text: $text, axis: .vertical)
        .lineLimit(3...8)
        .font(Face.sans(16))
        .padding(14)
        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Paper.sunken))
        .disabled(disabled)
        .opacity(disabled ? 0.6 : 1)
    }
  }
}

/* A choice in a form, opened as a menu. */
struct FormPicker<T: Hashable>: View {
  var label: String
  var options: [(T, String)]
  @Binding var value: T
  var disabled = false
  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(label).font(Face.sans(13, .medium)).foregroundStyle(Paper.title)
      Menu {
        ForEach(options, id: \.0) { opt in
          Button { value = opt.0 } label: { if value == opt.0 { Label(opt.1, systemImage: "checkmark") } else { Text(opt.1) } }
        }
      } label: {
        HStack {
          Text(options.first { $0.0 == value }?.1 ?? "Choose").font(Face.sans(16)).foregroundStyle(Paper.title).lineLimit(1)
          Spacer()
          Glyph(name: "chevron-down", size: 15, color: Paper.secondary)
        }
        .padding(.horizontal, 16).frame(minHeight: 46)
        .background(Capsule().fill(Paper.sunken))
      }
      .disabled(disabled)
      .opacity(disabled ? 0.6 : 1)
    }
  }
}

struct FormToggle: View {
  var label: String
  var detail: String? = nil
  @Binding var on: Bool
  var body: some View {
    Toggle(isOn: $on) {
      VStack(alignment: .leading, spacing: 2) {
        Text(label).font(Face.sans(15)).foregroundStyle(Paper.title)
        if let detail = detail { Text(detail).font(Face.sans(13)).foregroundStyle(Paper.muted) }
      }
    }
    .tint(Paper.title)
    .padding(.vertical, 10)
  }
}

/* A sheet's own header: Cancel, the title, and the main act. */
struct SheetHeader: View {
  var title: String
  var done: String = "Save"
  var canDone = true
  var onCancel: () -> Void
  var onDone: (() -> Void)?

  var body: some View {
    HStack {
      /* a sheet with nothing to save is closed, not cancelled */
      Button(onDone == nil ? "Close" : "Cancel", action: onCancel).font(Face.sans(15)).foregroundStyle(Paper.title)
        .padding(.horizontal, 14).frame(height: 38).overlay(Capsule().strokeBorder(Paper.border))
      Spacer()
      Text(title).font(Face.sans(17, .medium))
      Spacer()
      if let onDone = onDone {
        Button(done, action: onDone).font(Face.sans(15, .medium)).foregroundStyle(.white)
          .padding(.horizontal, 16).frame(height: 38).background(Capsule().fill(canDone ? Paper.title : Paper.muted))
          .disabled(!canDone)
      } else {
        Color.clear.frame(width: 76, height: 38)
      }
    }
    .padding(.horizontal, 18).padding(.top, 16).padding(.bottom, 8)
  }
}
