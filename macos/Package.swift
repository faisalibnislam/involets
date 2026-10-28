// swift-tools-version: 5.9

/* Involets for the menu bar.
 *
 * SwiftPM rather than an Xcode project: this repository is edited in a text
 * editor and built from a script, and a .pbxproj is neither. build.sh
 * assembles the .app around what this produces.
 */

import PackageDescription

let package = Package(
  name: "Involets",
  platforms: [.macOS(.v13)],
  /* Sparkle installs updates (Updater.swift). Exact, like every other
     dependency here; build.sh carries its framework into the bundle. */
  dependencies: [
    .package(url: "https://github.com/sparkle-project/Sparkle", exact: "2.10.0"),
  ],
  targets: [
    .executableTarget(
      name: "Involets",
      dependencies: [.product(name: "Sparkle", package: "Sparkle")],
      path: "Sources/Involets",
      resources: [.copy("Resources")],
      /* Sparkle.framework sits in Contents/Frameworks */
      linkerSettings: [.unsafeFlags(["-Xlinker", "-rpath", "-Xlinker", "@executable_path/../Frameworks"])]
    ),
  ]
)
