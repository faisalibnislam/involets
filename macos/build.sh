#!/bin/bash
# Involets for the menu bar — assembles Involets.app.
#
# The web half is not copied by hand: scripts/build-extension.mjs is run
# first, exactly as a deploy runs it, and its output folder is carried into
# the bundle whole. The app and the Chrome extension are therefore the same
# files, and cannot be a version apart.
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd .. && pwd)"

echo "→ building the extension's web files"
( cd "$ROOT" && node scripts/build-extension.mjs >/dev/null )

echo "→ compiling"
swift build -c release --scratch-path .build >/dev/null

APP="build/Involets.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources/web" "$APP/Contents/Resources/Resources"

cp .build/release/Involets "$APP/Contents/MacOS/Involets"
cp -R "$ROOT/extension/." "$APP/Contents/Resources/web/"
cp Sources/Involets/Resources/chrome-shim.js "$APP/Contents/Resources/Resources/"

VERSION="$(node -p "require('$ROOT/extension/manifest.json').version")"

cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>Involets</string>
  <key>CFBundleDisplayName</key><string>Involets</string>
  <key>CFBundleIdentifier</key><string>com.involets.menubar</string>
  <key>CFBundleVersion</key><string>${VERSION}</string>
  <key>CFBundleShortVersionString</key><string>${VERSION}</string>
  <key>CFBundleExecutable</key><string>Involets</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <!-- No Dock icon and no app menu: it lives in the menu bar. -->
  <key>LSUIElement</key><true/>
  <!-- The site hands this Mac its session down involets://, which is this
       app's half of what externally_connectable does for the extension. -->
  <key>CFBundleURLTypes</key>
  <array>
    <dict>
      <key>CFBundleURLName</key><string>com.involets.menubar</string>
      <key>CFBundleURLSchemes</key><array><string>involets</string></array>
    </dict>
  </array>
</dict>
</plist>
PLIST

# Ad-hoc signature. Enough for this Mac to run it and for WKWebView to load
# local files; a build for anybody else needs a Developer ID and notarising.
codesign --force --deep --sign - "$APP" 2>/dev/null || echo "  (unsigned — fine for running it here)"

echo "→ $APP"
du -sh "$APP" | sed 's/^/  /'
