/* Involets, in the macOS menu bar.
 *
 * THE SAME PANEL, NOT A SECOND ONE.
 *
 * The Chrome extension's popup is a folder of ordinary files — popup.html, a
 * stylesheet, React, the design system, and the desk's own modules — that
 * happens to be loaded by a browser. Nothing in it is Chrome. So this app
 * loads exactly those files in a WKWebView and the panel that appears in the
 * menu bar IS the popup, down to the pixel, because it is the same code.
 *
 * The alternative was to draw it again in SwiftUI. That would have been a
 * second implementation of a thing this project has spent a long time
 * reducing to one — the desk's timer panel is already shared by the menu bar,
 * the phone and the extension — and it would have begun drifting the day
 * after it was written.
 *
 * WHAT IS ACTUALLY NATIVE, then, is the part that has to be: an NSStatusItem
 * that carries the running time the way the toolbar badge does, a popover,
 * a login item, a global shortcut, and the small shim that stands where
 * chrome.* used to. Everything above that line is the web app.
 */

import AppKit

let app = NSApplication.shared
let controller = AppDelegate()
app.delegate = controller
/* .accessory, not .regular: a menu bar app has no Dock icon and no menu of
   its own. LSUIElement in Info.plist says the same thing to the launcher;
   this says it to a process started any other way. */
app.setActivationPolicy(.accessory)
app.run()
