import XCTest

/* The shell, driven as a person would: every app on the home screen opens
 * under its own bar and Back brings the home screen back; New invoice opens
 * and cancels without writing anything; Delete account is found at the foot
 * of Account and closes without deleting; the wallpaper picker opens from
 * Account and closes without picking.
 *
 * They run against whatever the simulator is signed in to (the dev server in
 * a debug build) and change nothing on the account. Signed out, they check
 * the sign-in screen and skip the rest. */
final class ShellTests: XCTestCase {
  @MainActor private var app: XCUIApplication { Self.shared }
  @MainActor private static let shared = XCUIApplication()

  /* the app launched on the home screen, or a skip when nobody is signed in */
  @MainActor private func home() throws {
    continueAfterFailure = false
    app.launch()
    if app.buttons["icon-overview"].waitForExistence(timeout: 15) { return }
    XCTAssertTrue(app.buttons["Log in"].exists || app.staticTexts["Sign in"].exists, "neither the home screen nor sign-in appeared")
    throw XCTSkip("Signed out: sign the simulator in to run the rest.")
  }

  @MainActor private func open(_ id: String, _ title: String) {
    let icon = app.buttons["icon-" + id]
    XCTAssertTrue(icon.waitForExistence(timeout: 5), "no icon for \(title)")
    icon.tap()
    XCTAssertTrue(app.staticTexts[title].waitForExistence(timeout: 5), "\(title) did not open")
  }

  @MainActor private func back() {
    app.buttons["bar-back"].firstMatch.tap()
  }

  @MainActor func testEveryAppOpensAndComesBackHome() throws {
    try home()
    let apps = [("overview", "Overview"), ("timesheet", "Timesheet"), ("projects", "Projects"), ("clients", "Clients"),
                ("invoices", "Invoices"), ("reports", "Reports"), ("trash", "Trash"), ("account", "Account")]
    for (id, title) in apps {
      open(id, title)
      back()
      XCTAssertTrue(app.buttons["icon-overview"].waitForExistence(timeout: 5), "Back from \(title) did not reach home")
    }
  }

  @MainActor func testNewInvoiceOpensAndCancels() throws {
    try home()
    open("invoices", "Invoices")
    let new = app.buttons["New invoice"].firstMatch
    XCTAssertTrue(new.waitForExistence(timeout: 5))
    guard new.isEnabled else { throw XCTSkip("This space is read-only.") }
    new.tap()
    XCTAssertTrue(app.staticTexts["New invoice"].waitForExistence(timeout: 5))
    app.buttons["Cancel"].firstMatch.tap()
    XCTAssertTrue(app.staticTexts["Invoices"].waitForExistence(timeout: 5))
  }

  @MainActor func testDeleteAccountIsLastAndCloses() throws {
    try home()
    open("account", "Account")
    let delete = app.buttons["Delete your account…"]
    var tries = 0
    while !delete.isHittable && tries < 8 { app.swipeUp(); tries += 1 }
    XCTAssertTrue(delete.isHittable, "Delete your account is not on the page")
    delete.tap()
    XCTAssertTrue(app.staticTexts["Delete your account"].waitForExistence(timeout: 5))
    /* nothing typed: the delete button cannot be pressed */
    XCTAssertFalse(app.buttons["Delete my account"].isEnabled)
    app.buttons["Close"].tap()
    XCTAssertTrue(delete.waitForExistence(timeout: 5))
  }

  /* The wallpaper picker opens from Account with the desk's five, the one in
     use marked, and closes without picking (a pick would change the desk). */
  @MainActor func testWallpaperPickerOpensAndCloses() throws {
    try home()
    open("account", "Account")
    let row = app.buttons["account-wallpaper"]
    XCTAssertTrue(row.waitForExistence(timeout: 5), "no Wallpaper row in Account")
    row.tap()
    XCTAssertTrue(app.staticTexts["Wallpaper"].waitForExistence(timeout: 5))
    let ids = ["bliss-mls-1", "dreamy-hills", "misty-mountains", "serene-hills", "sunny-hills"]
    for id in ids {
      XCTAssertTrue(app.buttons["wallpaper-" + id].waitForExistence(timeout: 5), "\(id) is not offered")
    }
    XCTAssertEqual(ids.filter { app.buttons["wallpaper-" + $0].isSelected }.count, 1, "exactly one wallpaper is marked")
    app.buttons["Close"].tap()
    XCTAssertTrue(row.waitForExistence(timeout: 5))
  }
}
