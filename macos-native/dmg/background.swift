/* The disk image's window, drawn: `swift dmg/background.swift <root> <out-dir>`.
 *
 * What a person sees when they open Involets.dmg is a window with two icons
 * in it, and the whole job of the window is to say "drag this onto that".
 * It is drawn the way the website draws its panels (site/site.css, PANELS):
 * the page's pale blue, one white panel with a hairline edge, the wordmark,
 * a title in Inter Tight, an arrow from the app to Applications, and one line
 * in Inter about what comes next. The Finder puts the two icons on top, at
 * the positions dmg/settings.py gives them, so the arrow here is drawn to
 * meet them.
 *
 * Written at 1x and 2x (background.png, background@2x.png); dmgbuild joins
 * them so a Retina screen gets the sharp one.
 */
import AppKit
import CoreText

let args = CommandLine.arguments
guard args.count >= 3 else { print("usage: background.swift <repo root> <out dir>"); exit(1) }
let root = URL(fileURLWithPath: args[1])
let out = URL(fileURLWithPath: args[2])

/* The window's content, in points. dmg/settings.py uses the same numbers.
   Taller than what it holds: recent Finders show their toolbar and status
   bar whatever the image asks, which takes about 95 points off the bottom,
   so everything that matters sits in the top 420 and the panel simply runs
   on below it. */
let W: CGFloat = 640, H: CGFloat = 520
let appAt = CGPoint(x: 180, y: 218), appsAt = CGPoint(x: 460, y: 218)   // icon centres, top-left origin

for f in ["inter-latin-wght-normal.woff2", "inter-tight-latin-wght-normal.woff2"] {
  CTFontManagerRegisterFontsForURL(root.appendingPathComponent("public/app/fonts/" + f) as CFURL, .process, nil)
}

func color(_ hex: UInt32, _ a: CGFloat = 1) -> NSColor {
  NSColor(srgbRed: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: a)
}

func draw(scale: CGFloat) -> Data {
  let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(W * scale), pixelsHigh: Int(H * scale),
                             bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
                             colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  rep.size = NSSize(width: W, height: H)
  NSGraphicsContext.saveGraphicsState()
  let ctx = NSGraphicsContext(bitmapImageRep: rep)!
  NSGraphicsContext.current = ctx
  let cg = ctx.cgContext
  /* Top-left origin, like the Finder's icon positions. */
  cg.translateBy(x: 0, y: H)
  cg.scaleBy(x: 1, y: -1)

  /* the page: the one blue, lightened, as on the site (#E9F5FB) */
  color(0xE9F5FB).setFill()
  NSRect(x: 0, y: 0, width: W, height: H).fill()

  /* the panel */
  let panel = NSBezierPath(roundedRect: NSRect(x: 16, y: 16, width: W - 32, height: H - 32), xRadius: 22, yRadius: 22)
  NSGraphicsContext.saveGraphicsState()
  let shadow = NSShadow()
  shadow.shadowColor = color(0x000000, 0.06)
  shadow.shadowBlurRadius = 18
  shadow.shadowOffset = NSSize(width: 0, height: -4)
  shadow.set()
  color(0xFFFFFF).setFill()
  panel.fill()
  NSGraphicsContext.restoreGraphicsState()
  color(0x000000, 0.06).setStroke()
  panel.lineWidth = 1
  panel.stroke()

  /* text is drawn flipped back, since NSString draws in an unflipped view */
  func text(_ s: String, font: NSFont, color c: NSColor, centreX: CGFloat, top: CGFloat) {
    let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: c, .kern: font.pointSize > 18 ? -0.3 : 0]
    let str = NSAttributedString(string: s, attributes: attrs)
    let size = str.size()
    NSGraphicsContext.saveGraphicsState()
    let t = NSAffineTransform()
    t.translateX(by: centreX - size.width / 2, yBy: top + size.height)
    t.scaleX(by: 1, yBy: -1)
    t.concat()
    str.draw(at: .zero)
    NSGraphicsContext.restoreGraphicsState()
  }

  /* the wordmark, from the same file the desk draws */
  if let mark = NSImage(contentsOf: root.appendingPathComponent("public/app/logo/involets-full.svg")) {
    let h: CGFloat = 24
    let w = mark.size.width * h / max(1, mark.size.height)
    NSGraphicsContext.saveGraphicsState()
    let t = NSAffineTransform()
    t.translateX(by: (W - w) / 2, yBy: 46 + h)
    t.scaleX(by: 1, yBy: -1)
    t.concat()
    mark.draw(in: NSRect(x: 0, y: 0, width: w, height: h))
    NSGraphicsContext.restoreGraphicsState()
  }

  let title = NSFont(name: "InterTight-Regular_Medium", size: 22) ?? .systemFont(ofSize: 22, weight: .medium)
  text("Drag Involets into Applications", font: title, color: color(0x000000), centreX: W / 2, top: 88)

  /* the arrow: a gentle curve between the two icons, black at 70% (the
     one blue is too pale to be a line), its head a pair of strokes */
  let from = CGPoint(x: appAt.x + 78, y: appAt.y - 4)
  let to = CGPoint(x: appsAt.x - 80, y: appsAt.y - 4)
  let arrow = NSBezierPath()
  arrow.move(to: from)
  arrow.curve(to: to, controlPoint1: CGPoint(x: from.x + 40, y: from.y - 26), controlPoint2: CGPoint(x: to.x - 40, y: to.y - 26))
  arrow.lineWidth = 2.5
  arrow.lineCapStyle = .round
  color(0x000000, 0.7).setStroke()
  arrow.stroke()
  /* the head follows the curve's last direction (from its second control
     point into the end), opened 30 degrees either side */
  let back = atan2(to.y - (to.y - 26), to.x - (to.x - 40)) + .pi
  let len: CGFloat = 13
  let head = NSBezierPath()
  head.move(to: CGPoint(x: to.x + len * cos(back - .pi / 6), y: to.y + len * sin(back - .pi / 6)))
  head.line(to: to)
  head.line(to: CGPoint(x: to.x + len * cos(back + .pi / 6), y: to.y + len * sin(back + .pi / 6)))
  head.lineWidth = 2.5
  head.lineCapStyle = .round
  head.lineJoinStyle = .round
  head.stroke()

  let body = NSFont(name: "Inter-Regular", size: 13) ?? .systemFont(ofSize: 13)
  text("Then open Involets from Applications and connect it to your desk.", font: body, color: color(0x616161), centreX: W / 2, top: 352)

  NSGraphicsContext.restoreGraphicsState()
  return rep.representation(using: .png, properties: [:])!
}

try! FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
try! draw(scale: 1).write(to: out.appendingPathComponent("background.png"))
try! draw(scale: 2).write(to: out.appendingPathComponent("background@2x.png"))
print("wrote " + out.path + "/background.png and background@2x.png")
