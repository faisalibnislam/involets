import Foundation
import WebKit

/* An origin of its own, which is what an extension has.
 *
 * These files used to load from file://, and in WebKit every file:// document
 * is an opaque origin: it can be shown things, but it may not READ anything
 * through a path that is origin-checked -- not even the file lying next to it
 * in the same folder. An <img src> is not origin-checked and drew perfectly.
 * A CSS mask is. And the design system draws every single icon as a
 * mask-image filled with currentColor, so every icon in the panel came out as
 * a blank shape: an empty circle where the play triangle belongs, another
 * where your picture belongs, nothing on any button.
 *
 * In Chrome the question never comes up, because the popup runs on
 * chrome-extension://<id>/ -- a real origin, with the icons beside it
 * same-origin by construction. So the panel is given a real origin here too,
 * served straight out of the app bundle and shared by both web views, which
 * is as close to what Chrome does as a Mac app can stand.
 */
enum AppScheme {
  static let scheme = "involets-ext"
  static let host = "panel"

  static var base: URL { URL(string: scheme + "://" + host + "/")! }
  /* The panel's document. It is popup.html with two lines added -- see
     AssetHandler.panelDocument. */
  static var popup: URL { base.appendingPathComponent("panel.html") }
  /* The worker has no document of its own: Chrome hands a service worker a
     script and no page. It needs one here, so it is made up at this address
     rather than written into the extension folder -- that folder is carried
     in exactly as it ships, and a file that exists only for the Mac would be
     the first crack in that. */
  static var worker: URL { base.appendingPathComponent("worker.html") }
}

/* The bundle's web folder, served. */
final class AssetHandler: NSObject, WKURLSchemeHandler {
  private static let workerDocument = """
  <!doctype html><meta charset="utf-8"><title>worker</title>
  <body><script src="background.js"></script></body>
  """

  private static let types: [String: String] = [
    "html": "text/html", "js": "text/javascript", "css": "text/css",
    "svg": "image/svg+xml", "png": "image/png", "jpg": "image/jpeg",
    "json": "application/json", "woff2": "font/woff2", "woff": "font/woff",
    "map": "application/json", "txt": "text/plain", "md": "text/plain",
  ]

  /* Answered on the spot, from disk. Everything here is a few kilobytes off
     an SSD inside the app's own bundle, and a task answered synchronously is
     a task that cannot be answered after the web view has stopped it -- which
     is the one way a scheme handler crashes. */
  func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
    guard let url = task.request.url else {
      task.didFailWithError(URLError(.badURL))
      return
    }

    if url.path == "/worker.html" {
      reply(task, url, Data(Self.workerDocument.utf8), "text/html")
      return
    }

    if url.path == "/panel.html", let document = Self.panelDocument() {
      reply(task, url, Data(document.utf8), "text/html")
      return
    }

    guard let file = Self.file(for: url), let data = try? Data(contentsOf: file) else {
      task.didFailWithError(URLError(.fileDoesNotExist))
      return
    }
    reply(task, url, data, Self.types[file.pathExtension.lowercased()] ?? "application/octet-stream")
  }

  private func reply(_ task: WKURLSchemeTask, _ url: URL, _ data: Data, _ mime: String) {
    let text = mime.hasPrefix("text/") || mime.hasSuffix("+xml") || mime.hasSuffix("/json")
    task.didReceive(URLResponse(url: url, mimeType: mime, expectedContentLength: data.count, textEncodingName: text ? "utf-8" : nil))
    task.didReceive(data)
    task.didFinish()
  }

  /* THE PANEL IS POPUP.HTML, PLUS TWO LINES.
   *
   * The Mac draws its own frame around the panel (mac-panel.jsx), and that
   * frame needs to be loaded before popup.js renders and after the design
   * system exists. The obvious way to arrange that is a second document --
   * and a second document is a second list of script tags to keep in step
   * with the first, which would be wrong within a month of the next file
   * being added to popup.html.
   *
   * So the document IS popup.html, read at request time, with a stylesheet
   * and a script inserted at the two points that matter. Add a script to
   * popup.html and the Mac gets it, in order, without anybody remembering
   * to. extension/ stays exactly as it ships. */
  private static func panelDocument() -> String? {
    guard var html = try? String(contentsOf: Assets.root.appendingPathComponent("popup.html"), encoding: .utf8) else { return nil }
    guard
      let styles = html.range(of: "<link rel=\"stylesheet\" href=\"popup.css\">"),
      let script = html.range(of: "<script src=\"popup.js\"></script>")
    else { return html }
    html.replaceSubrange(script, with: "<script src=\"mac-panel.js\"></script>\n<script src=\"popup.js\"></script>")
    html.replaceSubrange(styles, with: "<link rel=\"stylesheet\" href=\"popup.css\">\n<link rel=\"stylesheet\" href=\"mac-panel.css\">")
    return html
  }

  func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}

  /* Inside the bundle or nowhere. A path is only a string until it is
     resolved, and "../.." is a perfectly ordinary string. */
  private static func file(for url: URL) -> URL? {
    let root = Assets.root.standardizedFileURL
    let path = url.path.removingPercentEncoding ?? url.path
    let target = root.appendingPathComponent(path).standardizedFileURL
    guard target.path.hasPrefix(root.path + "/") else { return nil }
    var isDirectory: ObjCBool = false
    guard FileManager.default.fileExists(atPath: target.path, isDirectory: &isDirectory), !isDirectory.boolValue else { return nil }
    return target
  }
}
