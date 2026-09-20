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
  static var popup: URL { base.appendingPathComponent("popup.html") }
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
      let data = Data(Self.workerDocument.utf8)
      task.didReceive(URLResponse(url: url, mimeType: "text/html", expectedContentLength: data.count, textEncodingName: "utf-8"))
      task.didReceive(data)
      task.didFinish()
      return
    }

    guard let file = Self.file(for: url), let data = try? Data(contentsOf: file) else {
      task.didFailWithError(URLError(.fileDoesNotExist))
      return
    }
    let ext = file.pathExtension.lowercased()
    let mime = Self.types[ext] ?? "application/octet-stream"
    let text = mime.hasPrefix("text/") || mime.hasSuffix("+xml") || mime.hasSuffix("/json")
    task.didReceive(URLResponse(url: url, mimeType: mime, expectedContentLength: data.count, textEncodingName: text ? "utf-8" : nil))
    task.didReceive(data)
    task.didFinish()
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
