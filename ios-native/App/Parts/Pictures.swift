import SwiftUI
import UIKit

/* Data URLs (photos, logos), decoded once. */
enum Pictures {
  private static let cache: NSCache<NSString, UIImage> = {
    let c = NSCache<NSString, UIImage>()
    c.countLimit = 64
    return c
  }()

  static func image(_ dataURL: String?) -> UIImage? {
    guard let s = dataURL, s.hasPrefix("data:"), let comma = s.firstIndex(of: ",") else { return nil }
    if let hit = cache.object(forKey: s as NSString) { return hit }
    guard let data = Data(base64Encoded: String(s[s.index(after: comma)...])), let img = UIImage(data: data) else { return nil }
    cache.setObject(img, forKey: s as NSString)
    return img
  }

  /* A square picture cut to 128px as a JPEG data URL, as the desk keeps
     logos and photos (IVTEAM.squareImage). */
  static func square(_ data: Data, side: CGFloat = 128) -> String? {
    guard let img = UIImage(data: data) else { return nil }
    let s = min(img.size.width, img.size.height)
    let crop = CGRect(x: (img.size.width - s) / 2, y: (img.size.height - s) / 2, width: s, height: s)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    let out = UIGraphicsImageRenderer(size: CGSize(width: side, height: side), format: format).image { _ in
      img.draw(in: CGRect(x: -crop.minX * side / s, y: -crop.minY * side / s,
                          width: img.size.width * side / s, height: img.size.height * side / s))
    }
    guard let jpeg = out.jpegData(compressionQuality: 0.82) else { return nil }
    return "data:image/jpeg;base64," + jpeg.base64EncodedString()
  }
}
