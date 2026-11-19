import SwiftUI

/* A picture kept as a data URL on the account (a client's logo, a company's
   mark), drawn, and cut back to a square to store. */
enum DataImage {
  /* Bounded, and emptied under memory pressure: the key is the whole data
     URL, up to 120 KB a logo. */
  private static let cache: NSCache<NSString, UIImage> = {
    let c = NSCache<NSString, UIImage>()
    c.countLimit = 64
    return c
  }()

  static func image(_ url: String?) -> UIImage? {
    guard let url, url.hasPrefix("data:"), let comma = url.firstIndex(of: ",") else { return nil }
    if let hit = cache.object(forKey: url as NSString) { return hit }
    guard let data = Data(base64Encoded: String(url[url.index(after: comma)...])), let img = UIImage(data: data) else { return nil }
    cache.setObject(img, forKey: url as NSString)
    return img
  }

  /* A picture cut to a square of `side` pixels, as a JPEG data URL (the
     desk's squareImage). */
  static func square(_ image: UIImage, side: CGFloat = 128) -> String? {
    let s = min(image.size.width, image.size.height)
    guard s > 0 else { return nil }
    let crop = CGRect(x: (image.size.width - s) / 2, y: (image.size.height - s) / 2, width: s, height: s)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    let out = UIGraphicsImageRenderer(size: CGSize(width: side, height: side), format: format).image { _ in
      image.draw(in: CGRect(x: -crop.minX * side / s, y: -crop.minY * side / s,
                            width: image.size.width * side / s, height: image.size.height * side / s))
    }
    guard let data = out.jpegData(compressionQuality: 0.85) else { return nil }
    return "data:image/jpeg;base64," + data.base64EncodedString()
  }
}

/* A client's or company's mark: the logo, else the first letter. */
struct Mark: View {
  var name: String
  var logo: String?
  var size: CGFloat = 36
  var fill: Color = Paper.sunken

  var body: some View {
    Group {
      if let img = DataImage.image(logo) {
        Image(uiImage: img).resizable().aspectRatio(contentMode: .fill)
      } else {
        ZStack {
          fill
          Text(String(name.prefix(1)).uppercased()).font(Face.sans(size * 0.42, .medium)).foregroundStyle(Paper.title)
        }
      }
    }
    .frame(width: size, height: size)
    .clipShape(Circle())
    .overlay(Circle().strokeBorder(Color.black.opacity(0.1), lineWidth: 1))
    .accessibilityHidden(true)
  }
}
