#!/bin/bash
# Involets for the menu bar — assembles Involets.app.
#
# The web half is not copied by hand: scripts/build-extension.mjs is run
# first, exactly as a deploy runs it, and its output folder is carried into
# the bundle whole. The app and the Chrome extension are therefore the same
# files, and cannot be a version apart.
set -euo pipefail
# Read before anything else touches the positional parameters -- the icon step
# sets them to the sizes it needs, which is how --install came to be compared
# against "512".
WANTED="${1:-}"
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

# The Mac's own panel frame -- the only web file in this app that is not the
# extension's. Transformed with the same options scripts/build-extension.mjs
# uses on the carried .jsx, because it is the same kind of file: a plain
# script filling a global, no bundler. It lands beside the extension's files
# and is pulled in by the document Scheme.swift makes up at /panel.html.
echo "→ the Mac panel"
( cd "$ROOT" && node --input-type=module -e '
  import { transform } from "esbuild";
  import { readFile, writeFile } from "node:fs/promises";
  const src = await readFile(process.argv[1], "utf8");
  const out = await transform(src, { loader: "jsx", jsx: "transform", jsxFactory: "React.createElement", jsxFragment: "React.Fragment", target: "safari16" });
  await writeFile(process.argv[2], out.code);
' "$ROOT/macos/Sources/Involets/Resources/mac-panel.jsx" "$ROOT/macos/$APP/Contents/Resources/web/mac-panel.js" )
cp Sources/Involets/Resources/mac-panel.css "$APP/Contents/Resources/web/mac-panel.css"
cp Sources/Involets/Resources/chrome-shim.js "$APP/Contents/Resources/Resources/"
cp Sources/Involets/Resources/menubar-icon.svg "$APP/Contents/Resources/Resources/"

# The app icon, from the same 512 the PWA and the extension use — one drawing
# for every place Involets has an icon. iconutil wants the whole ladder of
# sizes, and sips makes them from the one file rather than from five.
echo "→ icon"
ICONSET="build/Involets.iconset"
rm -rf "$ICONSET"; mkdir -p "$ICONSET"
SRC="$ROOT/public/icons/icon-512.png"
for spec in "16 16x16" "32 16x16@2x" "32 32x32" "64 32x32@2x" "128 128x128" \
            "256 128x128@2x" "256 256x256" "512 256x256@2x" "512 512x512"; do
  set -- $spec
  sips -z "$1" "$1" "$SRC" --out "$ICONSET/icon_$2.png" >/dev/null 2>&1
done
# 1024 for the @2x of the largest rung: upscaled from 512, which is what the
# Finder asks for at its biggest and nothing else ever does.
sips -z 1024 1024 "$SRC" --out "$ICONSET/icon_512x512@2x.png" >/dev/null 2>&1
iconutil -c icns "$ICONSET" -o "$APP/Contents/Resources/Involets.icns"
rm -rf "$ICONSET"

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
  <key>CFBundleIconFile</key><string>Involets</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <!-- Not LSUIElement: it keeps a Dock icon like anything else you
       installed, and the person can turn that off in Settings, which
       switches the activation policy live. -->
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

# ./build.sh --install puts it where macOS expects an app to live. That is not
# tidiness: SMAppService keeps a login item only for an app the system can find
# again, so "Open at login" is dimmed until the app is in /Applications.
if [ "$WANTED" = "--install" ]; then
  osascript -e 'tell application "Involets" to quit' >/dev/null 2>&1 || true
  sleep 1
  rm -rf "/Applications/Involets.app"
  cp -R "$APP" "/Applications/Involets.app"
  echo "→ /Applications/Involets.app"
fi
