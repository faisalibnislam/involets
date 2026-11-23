import SwiftUI
import AppKit

/* Checking a build without clicking it, as the old app could:
 *
 *   Involets --self-test           opens and reads its own surfaces, exits 0 or 1
 *   Involets --shot <dir>          writes a picture of the panel and of each
 *                                  section of the window, then exits
 *
 * Pictures come from the windows themselves (cacheDisplay of the real
 * views, after they have drawn), so they show what is on screen. */
enum Diagnostics {
  static var args: [String] { CommandLine.arguments }
  static var active: Bool { args.contains("--self-test") || args.contains("--shot") }

  static func value(after flag: String) -> String? {
    guard let i = args.firstIndex(of: flag), i + 1 < args.count else { return nil }
    return args[i + 1]
  }

  static func run(_ app: AppDelegate) async {
    let model = app.model
    var lines: [String] = ["Involets — self test"]
    var failed = false
    func check(_ ok: Bool, _ what: String, _ detail: String) {
      lines.append("  " + (ok ? "✓" : "✗") + " " + what + " — " + detail)
      if !ok { failed = true }
    }
    try? await Task.sleep(for: .seconds(2))
    check(model.phase != .loading, "session", "\(model.phase)" + (model.timerOnly ? ", timer only" : ""))
    if model.phase == .ready {
      check(model.timer.snapshot.connected, "reaches the account", model.timer.snapshot.connected ? "the week came back" : "no answer")
      check(!model.timer.snapshot.week.isEmpty, "week", "\(model.timer.snapshot.week.count) days, today \(model.timer.today)")
      if !model.timerOnly {
        await model.loadDesk()
        check(model.desk.loaded, "desk", "\(model.desk.projects.count) projects, \(model.desk.clients.count) clients, \(model.desk.invoices.count) invoices")
      }
    }

    let dir = value(after: "--shot").map { URL(fileURLWithPath: $0, isDirectory: true) }
    if let dir { try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true) }

    /* the panel, opened the way a click opens it */
    app.showPopover()
    try? await Task.sleep(for: .seconds(1.5))
    let panelWindow = app.panelWindow
    lines.append("  · status item — " + app.statusDescription)
    check(panelWindow != nil, "panel", panelWindow.map { "\(Int($0.frame.width))×\(Int($0.frame.height)) points" } ?? "did not open")
    if let dir, let w = panelWindow { shoot(w, to: dir.appendingPathComponent("panel.png")) }
    app.closePopover()

    /* the window, every section */
    WindowOpener.openMain()
    try? await Task.sleep(for: .seconds(2))
    let main = NSApp.windows.first { $0.identifier?.rawValue.hasPrefix("main") == true && $0.isVisible }
    check(main != nil, "window", main.map { "\(Int($0.frame.width))×\(Int($0.frame.height))" } ?? "did not open")
    if let main {
      main.setContentSize(NSSize(width: 1240, height: 800))
      main.center()
      if model.phase == .ready && !model.timerOnly {
        for s in Pane.allCases {
          model.section = s
          NSApp.activate()
          main.makeKeyAndOrderFront(nil)
          try? await Task.sleep(for: .seconds(s == .overview ? 2.5 : 1.2))
          if let dir { shoot(main, to: dir.appendingPathComponent("window-\(s.rawValue).png")) }
          if let dir, args.contains("--slow") {
            try? await Task.sleep(for: .seconds(3))
            shoot(main, to: dir.appendingPathComponent("window-\(s.rawValue)-later.png"))
          }
          let lr = main.contentLayoutRect
          lines.append("  · " + s.title + " — layout top \(Int(main.frame.height - lr.maxY)), toolbar \(main.toolbar?.isVisible ?? false), items \(main.toolbar?.items.count ?? 0), frame \(Int(main.frame.width))×\(Int(main.frame.height)), content \(Int(main.contentView?.frame.height ?? 0)), fitting \(Int(main.contentView?.fittingSize.height ?? 0))")
        }
        if let first = model.desk.liveInvoices.first, let dir {
          model.openInvoice(first.id)
          try? await Task.sleep(for: .seconds(1.2))
          shoot(main, to: dir.appendingPathComponent("window-invoice.png"))
        }
        if let p = model.desk.activeProjects.first, let dir {
          model.openProject(p.id)
          try? await Task.sleep(for: .seconds(1.2))
          shoot(main, to: dir.appendingPathComponent("window-project.png"))
          model.projectID = nil
        }
        model.section = .overview
      } else if let dir {
        shoot(main, to: dir.appendingPathComponent("window-signin.png"))
      }
    }
    lines.append(failed ? "Something failed." : "All good.")
    print(lines.joined(separator: "\n"))
    exit(failed ? 1 : 0)
  }

  /* The window as the window server composites it, materials and glass
     included (screencapture -l); a view's own cacheDisplay leaves the
     sidebar's material out. Falls back to that when capture is refused. */
  static func shoot(_ window: NSWindow, to url: URL) {
    let p = Process()
    p.executableURL = URL(fileURLWithPath: "/usr/sbin/screencapture")
    p.arguments = ["-x", "-o", "-l", String(window.windowNumber), url.path]
    try? p.run()
    p.waitUntilExit()
    if FileManager.default.fileExists(atPath: url.path) { return }
    guard let view = window.contentView?.superview ?? window.contentView else { return }
    let rect = view.bounds
    guard let rep = view.bitmapImageRepForCachingDisplay(in: rect) else { return }
    view.cacheDisplay(in: rect, to: rep)
    try? rep.representation(using: .png, properties: [:])?.write(to: url)
  }
}
