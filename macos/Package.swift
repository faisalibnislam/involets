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
  targets: [
    .executableTarget(
      name: "Involets",
      path: "Sources/Involets",
      resources: [.copy("Resources")]
    ),
  ]
)
