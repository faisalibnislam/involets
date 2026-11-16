import AppKit
import WebKit

enum Site {
  static let url = URL(string: "https://www.involets.com/")!

  /* The nonce this Mac is currently asking with. Minted fresh every time the
     connect page is opened and checked when the answer comes back, so a page
     somebody else wrote cannot fire an involets:// link at a running app with
     a session of its choosing. */
  /* Every nonce asked with in the last ten minutes, not only the newest:
     pressing Connect twice and finishing in the first tab was refused as
     "not the one this Mac asked for". Spent ones are forgotten. */
  private static var nonces: [String: Date] = [:]
  private static let nonceLife: TimeInterval = 10 * 60

  /* The same page the extension is handed its session by. `target=mac` is
     what tells it to answer down the URL scheme instead of through
     chrome.runtime. */
  static var connectURL: URL {
    let now = Date()
    nonces = nonces.filter { now.timeIntervalSince($0.value) < nonceLife }
    let nonce = UUID().uuidString
    nonces[nonce] = now
    var c = URLComponents(string: "https://www.involets.com/connect")!
    c.queryItems = [.init(name: "target", value: "mac"), .init(name: "nonce", value: nonce)]
    return c.url!
  }

  /* The desk, or one of its apps -- involets-desktop.jsx reads ?app= and
     opens it, which is what Open Timesheet means. */
  static func app(_ which: String?) -> URL {
    /* Straight to the desk at /app; / is the brochure, which only forwards. */
    guard let which = which, !which.isEmpty else { return URL(string: "https://www.involets.com/app")! }
    return URL(string: "https://www.involets.com/app?app=" + which)!
  }

  /* Spends the nonce: one handoff per Connect. */
  static func matches(nonce candidate: String) -> Bool {
    guard !candidate.isEmpty, let at = nonces[candidate], Date().timeIntervalSince(at) < nonceLife else { return false }
    nonces[candidate] = nil
    return true
  }
}

/* chrome.storage.local, on disk.
 *
 * One file, rewritten whole, in Application Support. The extension's storage
 * is a handful of small keys — a session, the running entry, a cached
 * snapshot, the queue of acts made offline — and anything cleverer than this
 * would be a database for four objects. */
final class Store {
  private let url: URL
  private var values: [String: Any]
  private var stamp: Date?
  private let queue = DispatchQueue(label: "involets.store")

  init() {
    let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("Involets", isDirectory: true)
    try? FileManager.default.createDirectory(at: base, withIntermediateDirectories: true)
    url = base.appendingPathComponent("storage.json")
    if let data = try? Data(contentsOf: url),
       let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
      values = obj
    } else {
      values = [:]
    }
    stamp = (try? FileManager.default.attributesOfItem(atPath: url.path)[.modificationDate]) as? Date
  }

  func get(_ keys: [String]?) -> [String: Any] {
    queue.sync {
      reloadIfChanged()
      guard let keys = keys else { return values }
      var out: [String: Any] = [:]
      for k in keys where values[k] != nil { out[k] = values[k] }
      return out
    }
  }

  func set(_ patch: [String: Any]) {
    queue.sync {
      reloadIfChanged()
      for (k, v) in patch { values[k] = v }
      flush()
    }
  }

  func remove(_ keys: [String]) {
    queue.sync {
      reloadIfChanged()
      for k in keys { values.removeValue(forKey: k) }
      flush()
    }
  }

  func clear() { queue.sync { values = [:]; flush() } }

  /* A SECOND COPY OF THIS FILE IS A WAY TO LOSE THE SESSION.
   *
   * The whole file is rewritten on every write from an in-memory copy read
   * at launch, which is right for one process and dangerous for two: the
   * second one's copy goes stale the moment the first writes, and then
   * overwrites it wholesale -- including keys it has never heard of, and
   * including a session that had just been refreshed.
   *
   * That is not hypothetical. Convex Auth rotates refresh tokens, so two
   * workers on one session make the second refresh fail, and background.js
   * reads a failed refresh as a sign-in that has ended and clears it. Two
   * copies of this app running at once will sign you out between them.
   *
   * AppDelegate now makes sure there is only ever one. This is the second
   * line: read the file again when something else has touched it, so a
   * write merges rather than replaces. */
  private func reloadIfChanged() {
    let modified = (try? FileManager.default.attributesOfItem(atPath: url.path)[.modificationDate]) as? Date
    guard let modified = modified else { return }
    if let stamp = stamp, modified <= stamp { return }
    if let data = try? Data(contentsOf: url),
       let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
      values = obj
      stamp = modified
    }
  }

  /* Called on the queue. A write that fails is not worth a crash: the app
     keeps working from memory and the next write may succeed. */
  private func flush() {
    guard let data = try? JSONSerialization.data(withJSONObject: values, options: [.sortedKeys]) else { return }
    try? data.write(to: url, options: .atomic)
    stamp = (try? FileManager.default.attributesOfItem(atPath: url.path)[.modificationDate]) as? Date
  }
}

/* The switchboard.
 *
 * Every chrome.* call from either web view arrives here as one message with
 * an id, and every answer goes back by calling __ivReply with that id. The
 * two web views cannot see each other, so a sendMessage from the panel is
 * routed across by hand.
 */
final class Bridge: NSObject, WKScriptMessageHandler {
  let store: Store
  weak var worker: Worker?
  var onBadge: ((String) -> Void)?
  /* popup.js follows every tabs.create with window.close(), which is how a
     Chrome popup dismisses itself. A WKWebView has no window to close, so
     the panel has to be told. */
  var onOpenedTab: (() -> Void)?

  init(store: Store) { self.store = store }

  func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
    guard
      let body = message.body as? [String: Any],
      let id = body["id"] as? String,
      let kind = body["kind"] as? String
    else { return }
    let payload = body["payload"] as? [String: Any]
    guard let web = message.webView else { return }

    switch kind {
    case "storage.get":
      reply(web, id, store.get(payload?["keys"] as? [String]))
    case "storage.set":
      store.set(payload?["values"] as? [String: Any] ?? [:])
      reply(web, id, nil)
    case "storage.remove":
      store.remove(payload?["keys"] as? [String] ?? [])
      reply(web, id, nil)
    case "storage.clear":
      store.clear()
      reply(web, id, nil)

    case "message":
      /* The panel asking the worker something. The worker answers when it
         answers -- it may be making a request -- so this is the one case
         that does not reply on this turn of the loop. */
      guard let worker = worker else { reply(web, id, nil); return }
      worker.deliver(payload ?? [:]) { [weak self] value in
        self?.reply(web, id, value)
      }

    case "badge.text":
      let text = (payload?["text"] as? String) ?? ""
      DispatchQueue.main.async { self.onBadge?(text) }
      reply(web, id, nil)

    case "alarms.create":
      let period = (payload?["periodInMinutes"] as? Double) ?? 1
      let name = (payload?["name"] as? String) ?? "tick"
      DispatchQueue.main.async { self.worker?.schedule(name: name, minutes: period) }
      reply(web, id, nil)

    case "alarms.clear":
      DispatchQueue.main.async { self.worker?.cancelAlarm() }
      reply(web, id, nil)

    case "idle.interval":
      DispatchQueue.main.async { self.worker?.idleSeconds = (payload?["seconds"] as? Double) ?? 600 }
      reply(web, id, nil)

    case "http":
      /* The app's own request, because a file:// document cannot make one.
         A transport failure comes back as failed:true rather than as an
         error, so the shim can throw the way fetch throws and the offline
         queue can tell it from a server that answered. */
      guard
        let payload = payload,
        let urlString = payload["url"] as? String,
        let url = URL(string: urlString)
      else { reply(web, id, ["failed": true]); return }
      var request = URLRequest(url: url)
      request.httpMethod = (payload["method"] as? String) ?? "GET"
      if let headers = payload["headers"] as? [String: String] {
        for (k, v) in headers { request.setValue(v, forHTTPHeaderField: k) }
      }
      if let body = payload["body"] as? String { request.httpBody = body.data(using: .utf8) }
      request.timeoutInterval = 20
      URLSession.shared.dataTask(with: request) { data, response, _ in
        guard let http = response as? HTTPURLResponse else {
          self.reply(web, id, ["failed": true])
          return
        }
        self.reply(web, id, [
          "status": http.statusCode,
          "text": String(data: data ?? Data(), encoding: .utf8) ?? "",
        ])
      }.resume()

    case "tabs.query":
      reply(web, id, [])

    case "tabs.create":
      if let s = payload?["url"] as? String, let u = URL(string: s) {
        /* popup.js asks for /connect?ext=<chrome.runtime.id>, because in
           Chrome that id is how the page knows which extension to answer.
           Here it is 'involets.macos', which is not 32 lowercase letters and
           the page rightly refuses it. The Connect button in the panel is the
           same act as "Connect this Mac…" in the menu, so it is sent the same
           way: rewritten here rather than by editing popup.js, which is
           carried in unmodified on purpose. */
        let target = Bridge.connectTarget(for: u)
        DispatchQueue.main.async {
          NSWorkspace.shared.open(target)
          self.onOpenedTab?()
        }
      }
      reply(web, id, nil)

    default:
      reply(web, id, nil)
    }
  }

  /* Named, so the self-test can ask what a given URL becomes without a
     browser having to open to find out. */
  static func connectTarget(for u: URL) -> URL {
    u.path.hasPrefix("/connect") ? Site.connectURL : u
  }

  private func reply(_ web: WKWebView, _ id: String, _ value: Any?) {
    let json: String
    if let value = value,
       let data = try? JSONSerialization.data(withJSONObject: value, options: [.fragmentsAllowed]),
       let s = String(data: data, encoding: .utf8) {
      json = s
    } else {
      json = "null"
    }
    let js = "window.__ivReply(\(quoted(id)), \(json));"
    DispatchQueue.main.async { web.evaluateJavaScript(js, completionHandler: nil) }
  }

  private func quoted(_ s: String) -> String {
    let data = try? JSONSerialization.data(withJSONObject: [s], options: [])
    guard let data = data, let text = String(data: data, encoding: .utf8) else { return "\"\"" }
    return String(text.dropFirst().dropLast())
  }
}
