/* The disk image's window, drawn: `swift dmg/background.swift <root> <out-dir>`.
 *
 * What a person sees when they open Involets.dmg is a little of the desk: the
 * default wallpaper (Involets Bliss), the menu bar hanging from the top edge
 * with the wordmark in it, and one window of frosted paper holding the app and
 * Applications, with a dotted hop from one to the other. The title is in Inter
 * Tight and the words in Inter, the faces the desk uses (public/app/fonts);
 * the words are black, because the one blue is too pale to be words (CLAUDE.md,
 * "The look"). It stays light whatever the Mac's appearance.
 *
 * The Finder puts the two icons on top, at the positions dmg/settings.py gives
 * them (appAt, appsAt here), so the tray and the hop are drawn to meet them.
 * Written at 1x and 2x (background.png, background@2x.png); dmgbuild joins
 * them so a Retina screen gets the sharp one.
 */
import AppKit
import CoreImage
import CoreText

let args = CommandLine.arguments
guard args.count >= 3 else { print("usage: background.swift <repo root> <out dir>"); exit(1) }
let root = URL(fileURLWithPath: args[1])
let out = URL(fileURLWithPath: args[2])

/* The window's content, in points. dmg/settings.py uses the same numbers.
   Taller than what it holds: a Finder that shows its tab bar and status bar
   takes about 95 points off the bottom, so everything that matters sits in
   the top 400 and the wallpaper simply runs on below it. */
let W: CGFloat = 640, H: CGFloat = 520
let appAt = CGPoint(x: 180, y: 222), appsAt = CGPoint(x: 460, y: 222)   // icon centres, top-left origin
let tray = CGRect(x: 56, y: 138, width: W - 112, height: 190)

for f in ["inter-latin-wght-normal.woff2", "inter-tight-latin-wght-normal.woff2"] {
  CTFontManagerRegisterFontsForURL(root.appendingPathComponent("public/app/fonts/" + f) as CFURL, .process, nil)
}

func color(_ hex: UInt32, _ a: CGFloat = 1) -> NSColor {
  NSColor(srgbRed: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: a)
}

/* a variable face at a given weight (the files carry every weight) */
func face(_ family: String, _ size: CGFloat, weight: CGFloat) -> NSFont {
  let base = NSFont(name: family, size: size) ?? .systemFont(ofSize: size)
  let axis = NSFontDescriptor.AttributeName(rawValue: kCTFontVariationAttribute as String)
  let wght = 0x77676874 as NSNumber   // 'wght'
  let d = base.fontDescriptor.addingAttributes([axis: [wght: weight]])
  return NSFont(descriptor: d, size: size) ?? base
}
func family(_ file: String) -> String {
  let url = root.appendingPathComponent("public/app/fonts/" + file) as CFURL
  guard let ds = CTFontManagerCreateFontDescriptorsFromURL(url) as? [CTFontDescriptor], let d = ds.first,
        let name = CTFontDescriptorCopyAttribute(d, kCTFontNameAttribute) as? String else { return "Helvetica" }
  return name
}
let interName = family("inter-latin-wght-normal.woff2")
let tightName = family("inter-tight-latin-wght-normal.woff2")

/* The wallpaper: the 4K cut, filling the window, cropped about the desk's own
   focus (62% across), and the same picture blurred for the frosted tray. */
let wallURL = root.appendingPathComponent("public/app/wallpapers/bliss-mls-1-4k.jpg")
guard let wallSrc = NSImage(contentsOf: wallURL),
      let wallCG = wallSrc.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
  print("no wallpaper at " + wallURL.path); exit(1)
}
func fillRect(_ img: CGImage, focusX: CGFloat, focusY: CGFloat) -> CGRect {
  let iw = CGFloat(img.width), ih = CGFloat(img.height)
  let s = max(W / iw, H / ih)
  let w = iw * s, h = ih * s
  let x = min(0, max(W - w, W / 2 - w * focusX))
  let y = min(0, max(H - h, H / 2 - h * focusY))
  return CGRect(x: x, y: y, width: w, height: h)
}
let wallRect = fillRect(wallCG, focusX: 0.62, focusY: 0.5)
let blurred: CGImage = {
  let ci = CIImage(cgImage: wallCG).clampedToExtent()
    .applyingGaussianBlur(sigma: Double(wallCG.width) / 90)
    .cropped(to: CGRect(x: 0, y: 0, width: wallCG.width, height: wallCG.height))
  return CIContext().createCGImage(ci, from: ci.extent)!
}()

func draw(scale: CGFloat) -> Data {
  let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(W * scale), pixelsHigh: Int(H * scale),
                             bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
                             colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  rep.size = NSSize(width: W, height: H)
  NSGraphicsContext.saveGraphicsState()
  let ctx = NSGraphicsContext(bitmapImageRep: rep)!
  NSGraphicsContext.current = ctx
  let cg = ctx.cgContext
  cg.interpolationQuality = .high

  /* The wallpaper is drawn in the context's own (bottom-left) frame, so the
     picture is not upside down; everything after is top-left, like the
     Finder's icon positions. */
  func wall(_ img: CGImage) {
    let r = wallRect
    cg.draw(img, in: CGRect(x: r.minX, y: H - r.maxY, width: r.width, height: r.height))
  }
  wall(wallCG)
  cg.translateBy(x: 0, y: H)
  cg.scaleBy(x: 1, y: -1)

  /* a veil of paper over the sky, strongest at the top where the title is,
     gone by the grass (the desk lays the same over its wallpaper) */
  let veil = NSGradient(colorsAndLocations:
    (color(0xFFFFFF, 0.62), 0), (color(0xFFFFFF, 0.38), 0.42), (color(0xFFFFFF, 0.0), 0.78))!
  veil.draw(in: NSRect(x: 0, y: 0, width: W, height: H), angle: 90)

  func flippedDraw(_ body: () -> Void) {
    NSGraphicsContext.saveGraphicsState(); body(); NSGraphicsContext.restoreGraphicsState()
  }
  func text(_ s: NSAttributedString, x: CGFloat? = nil, centreX: CGFloat? = nil, top: CGFloat) {
    let size = s.size()
    let left = x ?? ((centreX ?? W / 2) - size.width / 2)
    flippedDraw {
      let t = NSAffineTransform()
      t.translateX(by: left, yBy: top + size.height)
      t.scaleX(by: 1, yBy: -1)
      t.concat()
      s.draw(at: .zero)
    }
  }
  func plain(_ s: String, _ font: NSFont, _ c: NSColor, kern: CGFloat = 0) -> NSAttributedString {
    NSAttributedString(string: s, attributes: [.font: font, .foregroundColor: c, .kern: kern])
  }
  func shadowed(_ c: NSColor, blur: CGFloat, y: CGFloat, _ body: () -> Void) {
    flippedDraw {
      let sh = NSShadow()
      sh.shadowColor = c
      sh.shadowBlurRadius = blur
      sh.shadowOffset = NSSize(width: 0, height: -y)   // flipped: positive y is down
      sh.set()
      body()
    }
  }

  /* The menu bar, as the desk hangs it: from the top edge, 20 points in from
     the sides, only its bottom corners rounded, white with a hairline. */
  let barRect = NSRect(x: 20, y: -1, width: W - 40, height: 41)
  let bar = NSBezierPath()
  let r: CGFloat = 14
  bar.move(to: NSPoint(x: barRect.minX, y: barRect.minY))
  bar.line(to: NSPoint(x: barRect.maxX, y: barRect.minY))
  bar.line(to: NSPoint(x: barRect.maxX, y: barRect.maxY - r))
  bar.appendArc(withCenter: NSPoint(x: barRect.maxX - r, y: barRect.maxY - r), radius: r, startAngle: 0, endAngle: 90)
  bar.line(to: NSPoint(x: barRect.minX + r, y: barRect.maxY))
  bar.appendArc(withCenter: NSPoint(x: barRect.minX + r, y: barRect.maxY - r), radius: r, startAngle: 90, endAngle: 180)
  bar.close()
  shadowed(color(0x0B2A3A, 0.10), blur: 14, y: 4) { color(0xFFFFFF, 0.94).setFill(); bar.fill() }
  color(0x000000, 0.06).setStroke(); bar.lineWidth = 1; bar.stroke()

  if let mark = NSImage(contentsOf: root.appendingPathComponent("public/app/logo/involets-full.svg")) {
    let h: CGFloat = 17
    let w = mark.size.width * h / max(1, mark.size.height)
    flippedDraw {
      let t = NSAffineTransform()
      t.translateX(by: 40, yBy: 11 + h)
      t.scaleX(by: 1, yBy: -1)
      t.concat()
      mark.draw(in: NSRect(x: 0, y: 0, width: w, height: h))
    }
  }
  let barWords = plain("for Mac", face(interName, 12.5, weight: 500), color(0x111111, 0.72))
  text(barWords, x: barRect.maxX - 20 - barWords.size().width, top: 12)

  /* the title and the line under it, with a soft paper halo so a cloud
     under a letter cannot take it away */
  let title = NSMutableAttributedString(attributedString:
    plain("Drag Involets to Applications", face(tightName, 27, weight: 560), color(0x111111), kern: -0.55))
  shadowed(color(0xFFFFFF, 0.9), blur: 10, y: 0) { text(title, top: 62) }
  let lede = plain("Then start the clock from your menu bar.", face(interName, 13.5, weight: 400), color(0x111111, 0.74))
  shadowed(color(0xFFFFFF, 0.9), blur: 8, y: 0) { text(lede, top: 101) }

  /* The tray: a desk window of frosted paper, the wallpaper blurred behind
     it, 18-point corners like the desk's windows, a hairline and a soft lift. */
  let trayPath = NSBezierPath(roundedRect: tray, xRadius: 18, yRadius: 18)
  shadowed(color(0x0B2A3A, 0.16), blur: 28, y: 10) { color(0xFFFFFF, 1).setFill(); trayPath.fill() }
  flippedDraw {
    trayPath.addClip()
    /* the blurred picture, drawn unflipped inside the clip */
    cg.saveGState()
    cg.translateBy(x: 0, y: H); cg.scaleBy(x: 1, y: -1)
    let rr = wallRect
    cg.draw(blurred, in: CGRect(x: rr.minX, y: H - rr.maxY, width: rr.width, height: rr.height))
    cg.restoreGState()
    color(0xFFFFFF, 0.66).setFill()
    NSBezierPath(rect: tray).fill()
    /* lighter toward the top, as light catches glass */
    NSGradient(colors: [color(0xFFFFFF, 0.4), color(0xFFFFFF, 0)])!
      .draw(in: NSRect(x: tray.minX, y: tray.minY, width: tray.width, height: tray.height * 0.6), angle: 90)
  }
  color(0xFFFFFF, 0.9).setStroke(); trayPath.lineWidth = 1.2; trayPath.stroke()
  let edge = NSBezierPath(roundedRect: tray.insetBy(dx: -0.5, dy: -0.5), xRadius: 18.5, yRadius: 18.5)
  color(0x0B2A3A, 0.08).setStroke(); edge.lineWidth = 1; edge.stroke()

  /* A soft pool of the one blue under each icon, so the two read as places. */
  for c in [appAt, appsAt] {
    let well = NSRect(x: c.x - 70, y: c.y - 70, width: 140, height: 140)
    NSGradient(colors: [color(0xB0E1F5, 0.55), color(0xB0E1F5, 0)])!
      .draw(in: NSBezierPath(ovalIn: well), relativeCenterPosition: .zero)
  }

  /* The hop: dots that grow and darken from the app toward Applications,
     on a shallow arc, ending in a rounded chevron. */
  let from = CGPoint(x: appAt.x + 78, y: appAt.y - 6)
  let to = CGPoint(x: appsAt.x - 82, y: appsAt.y - 6)
  let lift: CGFloat = 13
  func arc(_ t: CGFloat) -> CGPoint {
    let mx = (from.x + to.x) / 2, my = min(from.y, to.y) - lift * 2
    let u = 1 - t
    return CGPoint(x: u * u * from.x + 2 * u * t * mx + t * t * to.x,
                   y: u * u * from.y + 2 * u * t * my + t * t * to.y)
  }
  let dots = 11
  for i in 0..<dots {
    let t = CGFloat(i) / CGFloat(dots - 1) * 0.9
    let p = arc(t)
    let d = 2.6 + 2.6 * t
    color(0x111111, 0.28 + 0.6 * t).setFill()
    NSBezierPath(ovalIn: NSRect(x: p.x - d / 2, y: p.y - d / 2, width: d, height: d)).fill()
  }
  let tip = arc(1), pre = arc(0.97)
  let ang = atan2(tip.y - pre.y, tip.x - pre.x)
  let len: CGFloat = 12
  let chevron = NSBezierPath()
  chevron.move(to: CGPoint(x: tip.x - len * cos(ang - .pi / 6), y: tip.y - len * sin(ang - .pi / 6)))
  chevron.line(to: tip)
  chevron.line(to: CGPoint(x: tip.x - len * cos(ang + .pi / 6), y: tip.y - len * sin(ang + .pi / 6)))
  chevron.lineWidth = 3; chevron.lineCapStyle = .round; chevron.lineJoinStyle = .round
  color(0x111111, 0.88).setStroke(); chevron.stroke()

  /* The footer: a small white pill on the grass, as the site's footer
     stands on the bottom edge. */
  let year = Calendar(identifier: .gregorian).component(.year, from: Date())
  let foot = plain("© \(year) Space Cherries LLC  ·  involets.com", face(interName, 11.5, weight: 450), color(0x111111, 0.78))
  let fs = foot.size()
  let pill = NSRect(x: W / 2 - fs.width / 2 - 14, y: 356, width: fs.width + 28, height: fs.height + 12)
  shadowed(color(0x0B2A3A, 0.10), blur: 10, y: 2) {
    color(0xFFFFFF, 0.86).setFill()
    NSBezierPath(roundedRect: pill, xRadius: pill.height / 2, yRadius: pill.height / 2).fill()
  }
  text(foot, top: pill.minY + 6)

  NSGraphicsContext.restoreGraphicsState()
  return rep.representation(using: .png, properties: [:])!
}

try! FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
try! draw(scale: 1).write(to: out.appendingPathComponent("background.png"))
try! draw(scale: 2).write(to: out.appendingPathComponent("background@2x.png"))
print("wrote " + out.path + "/background.png and background@2x.png")
