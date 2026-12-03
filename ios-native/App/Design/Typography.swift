import SwiftUI

/* The web app's type (skin.css, THE TYPE SYSTEM): Inter for words and Inter
 * Tight for titles and figures, weights 400 and 500 only, nothing bold.
 * Every size scales with the iPhone's text-size setting from the text style
 * nearest it. Natural-width digits, except a running clock. */
enum Typo {
  /* the variable files' named instances (Shared/Theme.swift registers them) */
  private static func inter(_ medium: Bool) -> String { medium ? "Inter-Regular_Medium" : "Inter-Regular" }
  private static func tight(_ medium: Bool) -> String { medium ? "InterTight-Regular_Medium" : "InterTight-Regular" }

  static func sans(_ size: CGFloat, medium: Bool = false, relativeTo style: Font.TextStyle = .body) -> Font {
    Face.register()
    return .custom(inter(medium), size: size, relativeTo: style)
  }

  static func display(_ size: CGFloat, medium: Bool = true, relativeTo style: Font.TextStyle = .title) -> Font {
    Face.register()
    return .custom(tight(medium), size: size, relativeTo: style)
  }

  // the levels
  static var pageTitle: Font { display(26, relativeTo: .title) }        // tracking -0.02em
  static var phoneTitle: Font { sans(16, medium: true, relativeTo: .headline) }
  static var greeting: Font { display(28, relativeTo: .title) }
  static var section: Font { display(17, relativeTo: .headline) }       // -0.01em
  static var item: Font { sans(15, medium: true, relativeTo: .body) }
  static var body: Font { sans(14, relativeTo: .body) }
  static var bodyMedium: Font { sans(14, medium: true, relativeTo: .body) }
  static var supporting: Font { sans(13, relativeTo: .subheadline) }
  static var supportingMedium: Font { sans(13, medium: true, relativeTo: .subheadline) }
  static var label: Font { sans(12, medium: true, relativeTo: .caption) }
  static var micro: Font { sans(11, medium: true, relativeTo: .caption2) }   // uppercase +0.06em where it is an eyebrow
  static var input: Font { sans(16, relativeTo: .body) }                     // 16 on phone: iOS does not zoom

  // figures
  static var moneyMd: Font { display(20, relativeTo: .title3) }
  static var moneyLg: Font { display(24, relativeTo: .title2) }
  static var moneyXl: Font { display(32, relativeTo: .largeTitle) }
  static var timer: Font { display(34, medium: false, relativeTo: .largeTitle) }
  static var displaySm: Font { display(30, relativeTo: .largeTitle) }
}

/* Letter spacing as the web sets it, in ems of the size. */
extension View {
  func tracking(em: CGFloat, size: CGFloat) -> some View { tracking(em * size) }

  /* the eyebrow: 11, uppercase, +0.06em, muted */
  func eyebrow() -> some View {
    self.font(Typo.micro).textCase(.uppercase).tracking(0.66).foregroundStyle(P.muted)
  }
}
