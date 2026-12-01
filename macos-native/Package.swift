// swift-tools-version: 6.2

/* Involets for the Mac, native: a menu bar timer and a window with the
 * desk's records, all Swift (README.md).
 *
 * SwiftPM rather than an Xcode project, like macos/: this repository is
 * edited in a text editor and built from a script, and a .pbxproj is
 * neither. build.sh assembles the .app around what this produces.
 */

import PackageDescription

/* The iPhone app's settings (ios/project.yml): Swift 6, the main actor by
   default, approachable concurrency. Its data layer is shared with this one
   rule for rule, so it compiles under the same rules. */
let swift: [SwiftSetting] = [
  .defaultIsolation(MainActor.self),
  .enableUpcomingFeature("NonisolatedNonsendingByDefault"),
  .enableUpcomingFeature("InferIsolatedConformances"),
]

let package = Package(
  name: "Involets",
  platforms: [.macOS(.v26)],
  /* Sparkle installs updates (Updater.swift), the same version and the same
     feed as the app this one replaces. Exact, like every other dependency. */
  dependencies: [
    .package(url: "https://github.com/sparkle-project/Sparkle", exact: "2.10.0"),
    /* Sentry reports crashes and errors (Shell/CrashReports.swift), off until
       its DSN is filled in */
    .package(url: "https://github.com/getsentry/sentry-cocoa", exact: "9.36.0"),
  ],
  targets: [
    .executableTarget(
      name: "Involets",
      dependencies: [
        .product(name: "Sparkle", package: "Sparkle"),
        .product(name: "Sentry", package: "sentry-cocoa"),
      ],
      path: "Sources/Involets",
      exclude: ["Resources"],
      swiftSettings: swift,
      /* Sparkle.framework sits in Contents/Frameworks */
      linkerSettings: [.unsafeFlags(["-Xlinker", "-rpath", "-Xlinker", "@executable_path/../Frameworks"])]
    ),
    .testTarget(
      name: "InvoletsTests",
      dependencies: ["Involets"],
      path: "Tests/InvoletsTests",
      swiftSettings: swift
    ),
  ]
)
