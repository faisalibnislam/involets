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

    /* --upgrade <file with email= and password= lines>: a full sign-in
       over whatever this Mac holds, as the window's form does it */
    if let f = value(after: "--upgrade"), let text = try? String(contentsOfFile: f, encoding: .utf8) {
      var kv: [String: String] = [:]
      for line in text.split(separator: "\n") { let p = line.split(separator: "=", maxSplits: 1); if p.count == 2 { kv[String(p[0])] = String(p[1]) } }
      let wasTimerOnly = model.timerOnly
      let error = await model.signIn(email: kv["email"] ?? "", password: kv["password"] ?? "")
      await model.loadDesk()
      check(error == nil && !model.timerOnly && model.desk.loaded, "full sign-in", (wasTimerOnly ? "over a timer-only one: " : "") + (error ?? "\(model.desk.projects.count) projects readable"))
    }
    let dir = value(after: "--shot").map { URL(fileURLWithPath: $0, isDirectory: true) }
    if let dir { try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true) }
    if args.contains("--acts"), model.phase == .ready, !model.timerOnly { await acts(model, dir: dir, check: check) }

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

  /* Every kind of write, against whatever account the app is signed in to
     (use a throwaway one: README). Each is read back from the server. */
  static func acts(_ model: AppModel, dir: URL?, check: (Bool, String, String) -> Void) async {
    let desk = model.desk, timer = model.timer
    func settle() async { try? await Task.sleep(for: .seconds(2)); await model.refreshTimer(); await desk.load(force: true) }

    if model.away.question != nil {
      model.trimAway()
      await settle()
      check(!timer.isRunning && model.away.absence == nil, "trim", "the clock stopped where the absence began")
    } else if timer.isRunning {
      model.stop()
      await settle()
      check(!timer.isRunning, "stop", timer.isRunning ? "still running" : "stopped")
    }

    guard let hourly = desk.trackableProjects.first else { check(false, "acts", "no hourly project"); return }
    model.start(hourly.id, description: "Self test")
    await settle()
    check(timer.snapshot.running?.project == hourly.id, "start", "running on " + hourly.name)

    let before = timer.snapshot.entries.count
    var d = timer.newDraft()
    d.project = hourly.id; d.description = "Filed by the self test"; d.day = Clock.addDays(timer.today, -1)
    timer.save(d, minutes: 30)
    await settle()
    let week = try? await Client.shared.snapshot(week: Clock.monday(d.day))
    let filed = week?.entries.contains { $0.description == "Filed by the self test" && $0.minutes == 30 } ?? false
    check(filed, "add time", filed ? "30m on \(d.day)" : "not found (entries before \(before))")

    var c = desk.newClient(); c.name = "Self Test Client"; c.email = "selftest@example.com"
    desk.saveClient(c)
    var p = desk.newProject(client: c.id); p.name = "Self Test Project"; p.rate = 50
    desk.saveProject(p)
    await settle()
    check(desk.client(c.id) != nil && desk.project(p.id) != nil, "new client and project", desk.project(p.id) != nil ? "saved and read back" : "missing")

    if let billable = desk.activeProjects.first(where: { $0.model == "hourly" && !desk.unbilledEntries($0).isEmpty }) {
      let spec = DeskStore.NewInvoice(project: billable, number: desk.nextNumber(), issued: Clock.localDay, due: Clock.addDays(Clock.localDay, 14),
                                      entryIDs: desk.unbilledEntries(billable).map(\.id), amount: 0, currency: desk.business.code)
      let inv = desk.createInvoice(spec)
      try? await Task.sleep(for: .seconds(1))
      desk.markSent(inv.id)
      await settle()
      let back = desk.invoice(inv.id)
      check(back?.status == "sent", "invoice", back.map { $0.id + ", " + desk.money($0.total, $0.currency) + ", sent" } ?? "missing")
      if let back, let dir, let pdf = await InvoicePDF.file(back, desk: desk) {
        let dest = dir.appendingPathComponent("invoice.pdf")
        try? FileManager.default.removeItem(at: dest)
        try? FileManager.default.copyItem(at: pdf, to: dest)
        let size = (try? FileManager.default.attributesOfItem(atPath: dest.path)[.size] as? Int) ?? 0
        check(size > 2000, "PDF", "\(size) bytes")
      }
    }

    if let gone = desk.project(p.id) {
      desk.deleteProject(gone)
      await settle()
      let item = desk.trash.first { $0.rec["id"]?.string == p.id }
      check(item != nil && desk.deletedIDs.contains(p.id), "to the trash", item != nil ? "filed, and listed as deleted" : "no trash item")
      if let item {
        desk.restore(item)
        await settle()
        check(!desk.deletedIDs.contains(p.id) && desk.liveProjects.contains { $0.id == p.id }, "put back", "the project is live again")
      }
    }
    check(desk.trouble == nil, "saves", desk.trouble ?? "the server took every save")
    model.stop()
    await settle()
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
