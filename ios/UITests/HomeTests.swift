import XCTest

/* The home screen as a person uses it: open an app and come back, press and
 * hold an icon and move it, put an app in the dock. Run against the dev
 * server; SHOTS (a folder) keeps a screenshot of each step. */
final class HomeTests: XCTestCase {
  private var app: XCUIApplication!
  private let env = ProcessInfo.processInfo.environment

  override func setUpWithError() throws {
    continueAfterFailure = false
    app = XCUIApplication()
    app.launch()
    if !app.buttons["Account"].waitForExistence(timeout: 8) {
      let code = try XCTUnwrap(env["CONNECT_CODE"], "signed out: set CONNECT_CODE")
      app.open(URL(string: "involets://connect?code=" + code)!)
      let open = XCUIApplication(bundleIdentifier: "com.apple.springboard").buttons["Open"]
      if open.waitForExistence(timeout: 3) { open.tap() }
      XCTAssertTrue(app.buttons["Account"].waitForExistence(timeout: 15))
    }
    sleep(1)
  }

  private func shot(_ name: String) {
    guard let dir = env["SHOTS"] else { return }
    try? app.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: dir).appendingPathComponent(name + ".png"))
  }

  private func point(_ e: XCUIElement) -> XCUICoordinate {
    e.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.3))
  }

  private func drag(_ e: XCUIElement, to to: XCUICoordinate, hold: TimeInterval = 0.7) {
    point(e).press(forDuration: hold, thenDragTo: to, withVelocity: 260, thenHoldForDuration: 0.6)
  }

  private var pad: Bool { UIDevice.current.userInterfaceIdiom == .pad }
  private func icon(_ key: String) -> XCUIElement { app.buttons["icon-" + key] }
  private func dock(_ key: String) -> XCUIElement { app.buttons["dock-" + key] }
  /* the page with the apps on it: the second on a phone, the only one on a tablet */
  private func toApps() { if !pad { app.swipeLeft(); sleep(1) } }

  private func done() {
    let d = app.buttons["Done"]
    if d.exists { d.tap(); sleep(1) }
  }

  func testOpenAndCloseFromIcon() throws {
    /* the first app in the dock */
    XCTAssertTrue(app.buttons["Account"].waitForExistence(timeout: 5))
    let first = try XCTUnwrap(app.buttons.allElementsBoundByIndex.filter { $0.identifier.hasPrefix("dock-") }.min { $0.frame.midX < $1.frame.midX })
    first.tap()
    usleep(150_000); shot("open-1")
    usleep(150_000); shot("open-2")
    sleep(1); shot("open-3")
    XCTAssertFalse(app.buttons["Account"].isHittable, "the app covers the home screen")
    /* the window's close light on a tablet; the edge swipe on a phone */
    if pad { app.buttons["Close"].firstMatch.tap() } else {
      app.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5))
        .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.8, dy: 0.5)))
    }
    usleep(120_000); shot("close-1")
    sleep(1); shot("close-2")
    XCTAssertTrue(app.buttons["Account"].isHittable)
  }

  /* Held without moving, an app shows its menu, as on the iPhone; a tap
     outside puts it away and nothing else changes. */
  func testHoldShowsTheMenu() throws {
    let first = try XCTUnwrap(app.buttons.allElementsBoundByIndex.filter { $0.identifier.hasPrefix("dock-") }.min { $0.frame.midX < $1.frame.midX })
    point(first).press(forDuration: 0.9)
    let open = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Open '")).firstMatch
    XCTAssertTrue(open.waitForExistence(timeout: 2), "the app's menu")
    shot("menu")
    XCTAssertFalse(app.buttons["Done"].exists, "a hold alone does not start rearranging")
    app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.15)).tap()
    sleep(1)
    XCTAssertFalse(open.exists)
  }

  func testRearrangeOnAPage() throws {
    toApps()
    /* the first app on the page onto the last */
    let screen = app.frame
    let onPage = app.buttons.allElementsBoundByIndex
      .filter { $0.identifier.hasPrefix("icon-") && screen.contains(CGPoint(x: $0.frame.midX, y: $0.frame.midY)) }
      .sorted { ($0.frame.minY, $0.frame.minX) < ($1.frame.minY, $1.frame.minX) }
    XCTAssertGreaterThanOrEqual(onPage.count, 3)
    let ka = String(onPage.first!.identifier.dropFirst(5)), kb = String(onPage.last!.identifier.dropFirst(5))
    let a = icon(ka), b = icon(kb)
    let before = (a.frame, b.frame)
    shot("reorder-0")
    drag(a, to: point(b))
    shot("reorder-1")
    sleep(1)
    shot("reorder-2")
    /* the first now stands where the last stood, and the rest moved up */
    XCTAssertEqual(icon(ka).frame.midY, before.1.midY, accuracy: 6)
    XCTAssertEqual(icon(ka).frame.midX, before.1.midX, accuracy: 6)
    XCTAssertFalse(icon(kb).frame.equalTo(before.1))
    done()
  }

  /* A phone's dock is full: the app dropped in takes a place and the last
     one goes to where it came from. A tablet's holds every app: one is
     taken out onto the page, then put back. */
  func testIntoTheDock() throws {
    toApps()
    if pad {
      let trash = dock("trash")
      XCTAssertTrue(trash.waitForExistence(timeout: 3))
      drag(trash, to: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.62)))
      sleep(1); shot("dock-out")
      XCTAssertFalse(dock("trash").exists, "Trash left the dock")
      done()
      let search = dock("search"), support = dock("support")
      let gap = app.coordinate(withNormalizedOffset: .zero)
        .withOffset(CGVector(dx: (search.frame.midX + support.frame.midX) / 2, dy: search.frame.midY))
      drag(icon("trash"), to: gap)
      sleep(1); shot("dock-back")
      XCTAssertTrue(dock("trash").exists, "Trash is back in the dock")
      XCTAssertLessThan(dock("trash").frame.midX, dock("support").frame.midX)
      done()
      return
    }
    /* whichever app on the page is not in the dock already */
    let key = try XCTUnwrap(["dashboard", "invoices", "reports", "search"].first { icon($0).exists })
    let docked = app.buttons.allElementsBoundByIndex.filter { $0.identifier.hasPrefix("dock-") }.sorted { $0.frame.midX < $1.frame.midX }
    XCTAssertGreaterThanOrEqual(docked.count, 2)
    let first = docked[0].identifier, second = docked[1].identifier
    let gap = app.coordinate(withNormalizedOffset: .zero)
      .withOffset(CGVector(dx: (docked[0].frame.midX + docked[1].frame.midX) / 2, dy: docked[0].frame.midY))
    drag(icon(key), to: gap)
    shot("dock-1")
    sleep(1)
    shot("dock-2")
    XCTAssertTrue(dock(key).exists, key + " is in the dock")
    XCTAssertLessThan(app.buttons[first].frame.midX, dock(key).frame.midX)
    XCTAssertLessThan(dock(key).frame.midX, app.buttons[second].frame.midX)
    done()
  }
}
