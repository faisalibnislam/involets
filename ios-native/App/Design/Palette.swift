import SwiftUI

/* The web app's colours (public/app/skin.css, the palette and the tokens built
 * from it), as the native app draws them. Brand colours are fills, never
 * words: words on yellow, green or blue are black. Red is only for overdue
 * money and destructive actions. Light only, like the desk. */
enum P {
  // the eight colours, and red
  static let yellow = Color(hex: 0xFDCA41)
  static let green = Color(hex: 0x1DCB78)
  static let grey1 = Color(hex: 0xEDF1F3)
  static let grey2 = Color(hex: 0xDDE1E3)
  static let white = Color.white
  static let black = Color.black
  static let blue = Color(hex: 0xB0E1F5)
  static let red = Color(hex: 0xE5372B)
  /* red mixed 70% into black: red words (skin.css --p-red-ink) */
  static let redInk = Color(hex: 0xA0261E)

  // words
  static let ink = Color.black
  static let secondary = Color(hex: 0x474747)
  static let muted = Color(hex: 0x616161)
  /* for marks only; words never use it */
  static let faint = Color(hex: 0x808080)

  // grounds and papers
  /* the ground every app screen stands on */
  static let page = grey1
  static let pageDeep = Color(hex: 0xD4EFFA)
  static let paper = Color.white
  static let sunken = grey1
  static let accentWash = Color(hex: 0xEFF9FD)
  static let accentSurface = Color(hex: 0xD8F0FA)
  static let surfaceTint = Color(hex: 0xEBF7FC)
  static let butter = Color(hex: 0xFEF3D5)
  static let sage = Color(hex: 0xD6F6E7)
  static let sky = Color(hex: 0xD4EFFA)
  static let coral = Color(hex: 0xFCE7E6)

  // status fills (badges) and their dots
  static let paidSurface = Color(hex: 0xCDF4E1)
  static let unbilledSurface = Color(hex: 0xFEF1CE)
  static let runningSurface = Color(hex: 0xDBF7E9)
  static let overdueSurface = Color(hex: 0xFCE7E6)
  static let draftDot = Color(hex: 0x808283)

  // lines
  static let hairline = Color.black.opacity(0.08)
  static let subtle = Color.black.opacity(0.13)
  static let strong = Color(hex: 0xB5B9BA)
  static let rule = Color.black.opacity(0.06)
  /* the field's focus ring: the one blue at 90% */
  static let ring = Color(hex: 0xB0E1F5).opacity(0.9)
}

/* Corner radii (skin.css): every control is a pill; 10 for menus and inner
   panels, 14 for cards and text areas, 18 for windows, sheets and the dock,
   22 for the phone home screen's cards. */
enum Radius {
  static let xs: CGFloat = 4
  static let sm: CGFloat = 8
  static let md: CGFloat = 10
  static let lg: CGFloat = 14
  static let xl: CGFloat = 18
  static let home: CGFloat = 22
}

/* The spacing scale and the phone's gutter. */
enum Space {
  static let s2: CGFloat = 2, s4: CGFloat = 4, s6: CGFloat = 6, s8: CGFloat = 8, s12: CGFloat = 12
  static let s16: CGFloat = 16, s20: CGFloat = 20, s24: CGFloat = 24, s32: CGFloat = 32, s40: CGFloat = 40
  static let gutter: CGFloat = 16
  static let touch: CGFloat = 44
}
