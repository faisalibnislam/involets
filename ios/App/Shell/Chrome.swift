import SwiftUI

/* The pieces the shell is built from: the wallpaper, the card that stands
 * on it when signed out, an app's tile, and an app's screen under its own
 * white bar. */

/* The desk's wallpaper, Involets Bliss, in its 4K cut (scripts/resources.sh). */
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
        /* Bliss's own sky and grass, until the picture is there */
        LinearGradient(colors: [Color(hex: 0x50BCF6), Color(hex: 0x73A539)], startPoint: .top, endPoint: .bottom)
      }
    }
    .ignoresSafeArea()
    .accessibilityHidden(true)
  }
}

/* Signed out: one white card on the wallpaper, the wordmark at its top left.
 * It comes in as the web's power-on screen does: the field soft and a
 * little near, settling sharp, and the card zooming in over it. */
struct WallCard<Content: View>: View {
  @ViewBuilder var content: () -> Content
  @State private var shown = false

  var body: some View {
    ZStack {
      Wallpaper()
        .scaleEffect(shown ? 1 : 1.14)
        .blur(radius: shown ? 0 : 18)
        .animation(.easeOut(duration: 1.3), value: shown)
      GeometryReader { geo in
        ScrollView(showsIndicators: false) {
          VStack(alignment: .leading, spacing: 22) {
            Wordmark(height: 22)
            content()
          }
          .padding(.horizontal, UIDeviceShim.isPad ? 32 : 24)
          .padding(.top, 28).padding(.bottom, 26)
          .frame(maxWidth: 440)
          .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Paper.raised)
            .shadow(color: .black.opacity(0.06), radius: 2, y: 1)
            .shadow(color: .black.opacity(0.16), radius: 30, y: 16))
          .scaleEffect(shown ? 1 : 0.86)
          .opacity(shown ? 1 : 0)
          .animation(.spring(response: 0.62, dampingFraction: 0.82).delay(0.35), value: shown)
          .padding(.horizontal, 16)
          .frame(maxWidth: .infinity, minHeight: geo.size.height)
        }
        .scrollDismissesKeyboard(.interactively)
      }
    }
    .onAppear { shown = true }
  }
}

/* An app's icon: the round tile and the glyph, as AppIcon draws it on the desk. */
struct AppTile: View {
  var app: AppID
  var size: CGFloat = 60

  var body: some View {
    ZStack {
      Circle().fill(app.tile)
      Image(app.glyph)
        .renderingMode(.template)
        .resizable()
        .interpolation(.high)
        .frame(width: size * 34 / 64, height: size * 34 / 64)
        .foregroundStyle(app.darkGlyph ? Color(hex: 0x111216) : .white)
    }
    .frame(width: size, height: size)
    .accessibilityHidden(true)
  }
}

/* An app's bar: one white pill floating at the top, Back on the left, the
   title, the page's own acts, and Home once a page has been opened inside
   the app. */
struct AppBar<Trailing: View>: View {
  @Environment(Router.self) private var router
  var title: String
  @ViewBuilder var trailing: () -> Trailing

  var body: some View {
    HStack(spacing: 2) {
      Button { router.back() } label: {
        Glyph(name: "chevron-left", size: 22).frame(width: 44, height: 44).contentShape(Rectangle())
      }
      .buttonStyle(Press())
      .accessibilityLabel(router.path.isEmpty ? "Home" : "Back")
      .accessibilityIdentifier("bar-back")
      Text(title).font(Face.sans(17, .medium)).foregroundStyle(Paper.title).lineLimit(1)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.leading, 2)
        .accessibilityAddTraits(.isHeader)
      HStack(spacing: 2) {
        trailing()
        if !router.path.isEmpty {
          IconButton(icon: "house", label: "Home") { router.home() }
        }
      }
    }
    .padding(.horizontal, 6)
    .frame(height: 56)
    .background(Capsule().fill(Paper.raised).shadow(color: .black.opacity(0.08), radius: 9, y: 6))
  }
}

/* A screen of an app: the bar, then what scrolls under it. The page fades
   in behind the floating bar, so what passes under it softens away rather
   than being cut. On a tablet the column widens; the screens themselves
   decide where to put two columns side by side. */
struct AppScreen<Content: View, Trailing: View>: View {
  var title: String
  var refresh: (() async -> Void)? = nil
  @ViewBuilder var trailing: () -> Trailing
  @ViewBuilder var content: () -> Content

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 14) { ReadOnlyStrip(); content() }
        .padding(.horizontal, UIDeviceShim.isPad ? 24 : 16)
        .padding(.top, 6)
        .padding(.bottom, 28)
        .frame(maxWidth: UIDeviceShim.isPad ? 1100 : 680, alignment: .leading)
        .frame(maxWidth: .infinity)
    }
    .scrollDismissesKeyboard(.interactively)
    .refreshable { if let refresh { await refresh() } }
    .safeAreaInset(edge: .top, spacing: 0) {
      AppBar(title: title, trailing: trailing)
        .frame(maxWidth: UIDeviceShim.isPad ? 1100 : .infinity)
        .padding(.horizontal, 12)
        .padding(.top, 6)
        .padding(.bottom, 14)
        .background(Fade())
    }
    .background(Paper.page)
    .toolbar(.hidden, for: .navigationBar)
  }
}

extension AppScreen where Trailing == EmptyView {
  init(title: String, refresh: (() async -> Void)? = nil, @ViewBuilder content: @escaping () -> Content) {
    self.init(title: title, refresh: refresh, trailing: { EmptyView() }, content: content)
  }
}

/* The page's colour behind the bar, solid at the top and gone at the foot. */
struct Fade: View {
  var body: some View {
    LinearGradient(stops: [.init(color: Paper.page, location: 0), .init(color: Paper.page, location: 0.62),
                           .init(color: Paper.page.opacity(0), location: 1)],
                   startPoint: .top, endPoint: .bottom)
      .ignoresSafeArea(edges: .top)
      .allowsHitTesting(false)
  }
}

/* Sliding in from the left edge goes back, as everywhere on iOS: a page
   back inside an app, home from an app's first page. The stack's own swipe
   goes with its hidden bar, so this does both: it follows the finger and
   lets go past a third of the way, or on a flick. */
private struct EdgeBack: ViewModifier {
  @Environment(Router.self) private var router
  @State private var dx: CGFloat = 0

  func body(content: Content) -> some View {
    content
      .offset(x: dx * 0.5)
      .overlay(alignment: .leading) {
        Color.white.opacity(0.001)
          .frame(width: 20)
          .contentShape(Rectangle())
          .gesture(
            DragGesture(minimumDistance: 6, coordinateSpace: .global)
              .onChanged { g in dx = max(0, g.translation.width) }
              .onEnded { g in
                let go = g.translation.width > 110 || g.predictedEndTranslation.width > 240
                withAnimation(.spring(response: 0.3, dampingFraction: 0.9)) { dx = 0 }
                if go { router.back() }
              }
          )
          .accessibilityHidden(true)
      }
  }
}

extension View {
  func edgeBack() -> some View { modifier(EdgeBack()) }
}
