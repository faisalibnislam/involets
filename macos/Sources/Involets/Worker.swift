import AppKit
import WebKit

/* The service worker, in a web view nobody sees.
 *
 * background.js is carried in unchanged. It owns the badge, the alarm that
 * keeps it honest, the idle question, and the queue of acts made with no
 * connection — all of which this app would otherwise have to write a second
 * time in Swift and keep in step for ever. What Swift supplies is the four
 * things a browser was supplying: a clock, an idle signal, a place to put
 * the badge text, and a way to reach the panel.
 */
final class Worker: NSObject, WKNavigationDelegate {
  private(set) var web: WKWebView!
  private let bridge: Bridge
  private let store: Store
  private var alarm: Timer?
  private var idleTimer: Timer?
  private var wasIdle = false
  private var ready = false
  private var pending: [(String, ([String: Any]?) -> Void)] = []

  var idleSeconds: Double = 600

  init(onBadge: @escaping (String) -> Void) {
    store = Store()
    bridge = Bridge(store: store)
    super.init()
    bridge.worker = self
    bridge.onBadge = onBadge
  }

  func start() {
    let config = WKWebViewConfiguration()
    config.userContentController = Shim.controller(bridge)
    web = WKWebView(frame: .zero, configuration: config)
    web.navigationDelegate = self
    /* The worker has no document of its own: the shim goes in as a user
       script and background.js is loaded beside it, from the same folder the
       panel loads. about:blank with a base URL keeps both on one origin. */
    let root = Assets.root
    let html = """
    <!doctype html><meta charset="utf-8"><title>worker</title>
    <body><script src="background.js"></script></body>
    """
    web.loadHTMLString(html, baseURL: root)
    startClock()
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    ready = true
    /* The two events Chrome fires at a worker, in the order it fires them. */
    web.evaluateJavaScript("window.__ivFire && window.__ivFire('installed'); window.__ivFire && window.__ivFire('startup');", completionHandler: nil)
    let waiting = pending
    pending = []
    for (json, done) in waiting { send(json: json, done: done) }
  }

  /* A message from the panel, handed to background.js's onMessage listeners
     and answered when they answer. */
  func deliver(_ message: [String: Any], done: @escaping ([String: Any]?) -> Void) {
    guard
      let data = try? JSONSerialization.data(withJSONObject: message, options: []),
      let json = String(data: data, encoding: .utf8)
    else { done(nil); return }
    if !ready { pending.append((json, done)); return }
    send(json: json, done: done)
  }

  private func send(json: String, done: @escaping ([String: Any]?) -> Void) {
    let js = "return await window.__ivDeliver(\(json), { id: 'involets.macos' });"
    DispatchQueue.main.async {
      self.web.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { result in
        switch result {
        case .success(let value): done(value as? [String: Any])
        case .failure: done(nil)
        }
      }
    }
  }

  /* The handoff from the site. connect.html sends the extension the same
     object through chrome.runtime; here it arrives as a URL and is handed to
     the very same onMessageExternal listener. */
  func adopt(url: URL) {
    guard
      let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems,
      let encoded = items.first(where: { $0.name == "session" })?.value,
      let data = Data(base64Encoded: padded(encoded)),
      let text = String(data: data, encoding: .utf8)
    else { return }
    /* The nonce is checked before the session is looked at: a handoff this
       app did not ask for is not a handoff. */
    guard
      let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
      let nonce = obj["nonce"] as? String,
      Site.matches(nonce: nonce)
    else {
      let alert = NSAlert()
      alert.messageText = "That connection was not the one this Mac asked for"
      alert.informativeText = "Open Involets from the menu bar and choose “Connect this Mac…” to start again."
      alert.alertStyle = .warning
      alert.runModal()
      return
    }
    /* Handed over with the shape background.js already reads -- the decoded
       payload IS the message, fields and all, exactly as connect.html sends
       it to the extension through chrome.runtime. */
    let js = "window.__ivExternal(\(text), { url: 'https://www.involets.com/connect' });"
    web.evaluateJavaScript(js, completionHandler: nil)
  }

  /* base64url, which is what survives a query string. */
  private func padded(_ s: String) -> String {
    var t = s.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
    while t.count % 4 != 0 { t += "=" }
    return t
  }

  func toggleTimer() {
    guard ready else { return }
    web.evaluateJavaScript("window.__ivCommand && window.__ivCommand('toggle-timer');", completionHandler: nil)
  }

  func schedule(name: String, minutes: Double) {
    alarm?.invalidate()
    alarm = Timer.scheduledTimer(withTimeInterval: max(15, minutes * 60), repeats: true) { [weak self] _ in
      self?.web.evaluateJavaScript("window.__ivAlarm && window.__ivAlarm(\(jsString(name)));", completionHandler: nil)
    }
  }

  func cancelAlarm() { alarm?.invalidate(); alarm = nil }

  /* The idle signal chrome.idle gives a worker, from the system's own answer
     to the same question. Reported once on each change, never repeatedly,
     because background.js records the moment rather than counting. */
  private func startClock() {
    idleTimer = Timer.scheduledTimer(withTimeInterval: 20, repeats: true) { [weak self] _ in
      guard let self = self, self.ready else { return }
      let idle = Idle.seconds() >= self.idleSeconds
      if idle == self.wasIdle { return }
      self.wasIdle = idle
      let state = idle ? "idle" : "active"
      self.web.evaluateJavaScript("window.__ivIdle && window.__ivIdle(\(jsString(state)));", completionHandler: nil)
    }
  }
}

private func jsString(_ s: String) -> String {
  guard
    let data = try? JSONSerialization.data(withJSONObject: [s], options: []),
    let text = String(data: data, encoding: .utf8)
  else { return "\"\"" }
  return String(text.dropFirst().dropLast())
}
