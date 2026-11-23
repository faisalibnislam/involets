import SwiftUI
import AppKit

/* Checking a build without clicking it, as the old app could:
 *
 *   Involets --self-test [--shot <folder>] [--acts] [--signin <file>]
 *
 * Reads the session and the week, opens the panel the way a click does,
 * reads the right-click menu, opens Settings, and exits 0 or 1. --shot
 * captures the panel and Settings as the window server draws them;
 * --acts writes (use a throwaway account): stops or trims, starts, files
 * time, and reads each back; --signin <file> (lines email= and password=)
 * signs in through the panel's own path first. */
enum Diagnostics {
  static var args: [String] { CommandLine.arguments }
  static var active: Bool { args.contains("--self-test") }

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
    let dir = value(after: "--shot").map { URL(fileURLWithPath: $0, isDirectory: true) }
    if let dir { try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true) }

    try? await Task.sleep(for: .seconds(2))
    if model.phase == .signedOut, let dir {
      app.showPopover()
      try? await Task.sleep(for: .seconds(1.2))
      if let w = app.panelWindow { shoot(w, to: dir.appendingPathComponent("panel-signed-out.png")) }
      app.closePopover()
    }
    if let f = value(after: "--signin"), let text = try? String(contentsOfFile: f, encoding: .utf8) {
      var kv: [String: String] = [:]
      for line in text.split(separator: "\n") { let p = line.split(separator: "=", maxSplits: 1); if p.count == 2 { kv[String(p[0])] = String(p[1]) } }
      let error = await model.signIn(email: kv["email"] ?? "", password: kv["password"] ?? "")
      check(error == nil && model.phase == .ready, "sign in", error ?? "with email and password")
    }
    check(model.phase != .loading, "session", "\(model.phase)")
    let url = model.connectURL()
    let nonce = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "nonce" }?.value
    check(url.path == "/connect" && model.spendNonce(nonce) && !model.spendNonce(nonce), "connect", url.path + "?target=mac, the nonce honoured once")

    if model.phase == .ready {
      check(model.timer.snapshot.connected, "reaches the account", model.timer.snapshot.connected ? "the week came back" : "no answer")
      check(!model.timer.snapshot.week.isEmpty, "week", "\(model.timer.snapshot.week.count) days, today \(model.timer.today), \(model.timer.snapshot.trackable.count) projects to track")
      if args.contains("--acts") { await acts(model, check: check) }
      let before = model.timer.day
      model.timer.stepDay(-1)
      try? await Task.sleep(for: .seconds(1.5))
      let back = model.timer.day
      model.timer.goToday()
      check(back != before && model.timer.day == before, "day arrows", "\(before) → \(back) → today")
    }

    /* the panel, opened the way a click opens it */
    lines.append("  · status item — " + app.statusDescription)
    app.showPopover()
    try? await Task.sleep(for: .seconds(1.5))
    let panel = app.panelWindow
    check(panel != nil, "panel", panel.map { "\(Int($0.frame.width))×\(Int($0.frame.height)) points" } ?? "did not open")
    if let dir, let w = panel { shoot(w, to: dir.appendingPathComponent("panel.png")) }
    if model.phase == .ready {
      model.panelSheet = model.timer.newDraft()
      try? await Task.sleep(for: .seconds(1))
      if let dir, let w = app.panelWindow { shoot(w, to: dir.appendingPathComponent("panel-add-time.png")) }
      model.panelSheet = nil
    }
    app.closePopover()

    let menu = app.quickMenuTitles()
    check(!menu.isEmpty, "right-click menu", menu.joined(separator: " · "))

    WindowOpener.openSettings()
    try? await Task.sleep(for: .seconds(1.5))
    let settings = NSApp.windows.first { $0.isVisible && $0.styleMask.contains(.titled) && $0 !== app.panelWindow }
    check(settings != nil, "settings", settings.map { "\(Int($0.frame.width))×\(Int($0.frame.height))" } ?? "did not open")
    if let dir, let settings { shoot(settings, to: dir.appendingPathComponent("settings.png")) }

    lines.append(failed ? "Something failed." : "All good.")
    print(lines.joined(separator: "\n"))
    exit(failed ? 1 : 0)
  }

  /* Every timer act, against whatever account the app is signed in to
     (use a throwaway one: README). Each is read back from the server. */
  static func acts(_ model: AppModel, check: (Bool, String, String) -> Void) async {
    let timer = model.timer
    func settle() async { try? await Task.sleep(for: .seconds(2)); await model.refresh() }

    if model.away.question != nil {
      model.trimAway()
      await settle()
      check(!timer.isRunning && model.away.absence == nil, "trim", "the clock stopped where the absence began")
    } else if timer.isRunning {
      model.stop()
      await settle()
      check(!timer.isRunning, "stop", timer.isRunning ? "still running" : "stopped")
    }
    guard let p = timer.snapshot.trackable.first else { check(false, "acts", "no hourly project"); return }
    model.start(p.id, description: "Self test")
    await settle()
    check(timer.snapshot.running?.project == p.id, "start", "running on " + p.name)
    model.toggle()
    await settle()
    check(!timer.isRunning, "⌘↩ stops", timer.isRunning ? "still running" : "stopped")
    model.toggle()
    await settle()
    check(timer.snapshot.running?.project == p.id, "⌘↩ resumes", "the last thing: " + (timer.clock?.project ?? "nothing"))

    var d = timer.newDraft()
    d.project = p.id; d.description = "Filed by the self test"; d.day = Clock.addDays(timer.today, -1)
    timer.save(d, minutes: 30)
    await settle()
    let week = try? await Client.shared.snapshot(week: Clock.monday(d.day))
    let filed = week?.entries.first { $0.description == "Filed by the self test" && $0.minutes == 30 }
    check(filed != nil, "add time", filed != nil ? "30m on \(d.day)" : "not found")
    if let filed {
      timer.delete(filed)
      await settle()
      let again = try? await Client.shared.snapshot(week: Clock.monday(d.day))
      check(!(again?.entries.contains { $0.id == filed.id } ?? true), "delete entry", "gone from \(d.day)")
    }
    model.stop()
    await settle()
  }

  /* The window as the window server composites it, materials and glass
     included (screencapture -l). */
  static func shoot(_ window: NSWindow, to url: URL) {
    let p = Process()
    p.executableURL = URL(fileURLWithPath: "/usr/sbin/screencapture")
    p.arguments = ["-x", "-o", "-l", String(window.windowNumber), url.path]
    try? p.run()
    p.waitUntilExit()
  }
}
