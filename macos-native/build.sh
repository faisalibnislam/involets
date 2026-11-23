#!/bin/bash
# Involets for the Mac, native — assembles Involets.app, and with --dmg the
# notarised download, into macos-native/build/. Nothing here writes to
# public/downloads/: publishing this app to every Mac is the owner's call
# (README, "Releasing").
#
#   ./build.sh            → build/Involets.app
#   ./build.sh --install  → /Applications/Involets.app (quits the running copy first)
#   ./build.sh --dmg      → build/downloads/Involets.dmg, mac.json, appcast.xml
#
# Environment: SIGN_IDENTITY (default: the Developer ID Application of team
# 7K32QQ2FX8), NOTARIZE=0 (an image for trying here only), NOTARY_PROFILE
# (default involets-notary), DOWNLOADS (where the image and the feed go;
# default build/downloads, never public/), UPDATE_BASE (a local server for testing an
# update; never publish a feed made with it), VERSION_OVERRIDE (a higher
# number for testing an update locally; never publish it), SITE (the site the
# app talks to; default www.involets.com), BUNDLE_ID (a separate identifier
# for trying a build beside the installed app; default com.involets.menubar).
set -euo pipefail
WANTED="${1:-}"
cd "$(dirname "$0")"
ROOT="$(cd .. && pwd)"

echo "→ compiling (Apple silicon and Intel)"
swift build -c release --arch arm64 --arch x86_64 --scratch-path .build >/dev/null
BIN="$(swift build -c release --arch arm64 --arch x86_64 --scratch-path .build --show-bin-path)/Involets"

APP="build/Involets.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" "$APP/Contents/Frameworks"
cp "$BIN" "$APP/Contents/MacOS/Involets"

# Sparkle: SwiftPM links it and leaves the framework in its artifacts; the
# binary's rpath (Package.swift) looks for it in Contents/Frameworks.
ditto .build/artifacts/sparkle/Sparkle/Sparkle.xcframework/macos-arm64_x86_64/Sparkle.framework "$APP/Contents/Frameworks/Sparkle.framework"

R="$APP/Contents/Resources"
# Inter and Inter Tight, the site's own variable files, with their licence.
# Not the latin-ext subset: it has the same PostScript names and only the
# accented letters, and can shadow the real file.
mkdir -p "$R/fonts"
for f in inter-latin-wght-normal inter-tight-latin-wght-normal; do cp "$ROOT/public/app/fonts/$f.woff2" "$R/fonts/"; done
cp "$ROOT/public/app/fonts/Inter-OFL.txt" "$ROOT/public/app/fonts/Inter-Tight-OFL.txt" "$R/fonts/"

# The desk's five wallpapers, each in its 4K cut and its 1280px preview,
# copied as they are (about 6 MB together).
mkdir -p "$R/wallpapers"
for w in bliss-mls-1-4k.jpg dreamy-hills-4k.webp misty-mountains-4k.webp serene-hills-4k.webp sunny-hills-4k.webp \
         bliss-mls-1-thumb.jpg dreamy-hills-thumb.jpg misty-mountains-thumb.jpg serene-hills-thumb.jpg sunny-hills-thumb.jpg; do
  cp "$ROOT/public/app/wallpapers/$w" "$R/wallpapers/"
done

# The sixteen avatars, cut to 128px.
mkdir -p "$R/avatars"
for f in "$ROOT"/public/app/avatars/av-*.png; do
  sips -Z 128 "$f" --out "$R/avatars/$(basename "$f")" >/dev/null 2>&1
done

# The menu bar's mark (a template: macOS tints it for the bar).
cp Sources/Involets/Resources/menubar-icon.svg "$R/"

# The app icon, from the same 512 the PWA, the extension and the old Mac app use.
echo "→ icon"
ICONSET="build/Involets.iconset"
rm -rf "$ICONSET"; mkdir -p "$ICONSET"
SRC="$ROOT/public/icons/icon-512.png"
for spec in "16 16x16" "32 16x16@2x" "32 32x32" "64 32x32@2x" "128 128x128" \
            "256 128x128@2x" "256 256x256" "512 256x256@2x" "512 512x512"; do
  set -- $spec
  sips -z "$1" "$1" "$SRC" --out "$ICONSET/icon_$2.png" >/dev/null 2>&1
done
sips -z 1024 1024 "$SRC" --out "$ICONSET/icon_512x512@2x.png" >/dev/null 2>&1
iconutil -c icns "$ICONSET" -o "$R/Involets.icns"
rm -rf "$ICONSET"

# The one version (version.json, written only by scripts/version.mjs when the
# owner calls a release). Sparkle compares CFBundleVersion, which the app
# before this one also set to the version, so the two read alike.
VERSION="${VERSION_OVERRIDE:-$(node -p "require('$ROOT/version.json').version")}"
SITE_KEY=""
if [ -n "${SITE:-}" ]; then SITE_KEY="<key>InvoletsSite</key><string>${SITE}</string>"; fi

cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>Involets</string>
  <key>CFBundleDisplayName</key><string>Involets</string>
  <!-- The same identifier as the app this replaces, so it arrives as an
       ordinary Sparkle update and keeps its settings and login item. -->
  <key>CFBundleIdentifier</key><string>${BUNDLE_ID:-com.involets.menubar}</string>
  <key>CFBundleVersion</key><string>${VERSION}</string>
  <key>CFBundleShortVersionString</key><string>${VERSION}</string>
  <key>NSHumanReadableCopyright</key><string>© 2026 Involets</string>
  <key>CFBundleExecutable</key><string>Involets</string>
  <key>CFBundleIconFile</key><string>Involets</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.productivity</string>
  <key>LSMinimumSystemVersion</key><string>26.0</string>
  <key>NSPrincipalClass</key><string>NSApplication</string>
  ${SITE_KEY}
  <!-- Sparkle: the same feed and the same EdDSA public key as before. -->
  <key>SUFeedURL</key><string>https://www.involets.com/downloads/appcast.xml</string>
  <key>SUPublicEDKey</key><string>siQA0W3IKhD3WklG98FrIW70E4sDGyDIOvMheE3fIkY=</string>
  <key>SUEnableAutomaticChecks</key><true/>
  <key>SUAutomaticallyUpdate</key><true/>
  <key>SUScheduledCheckInterval</key><integer>21600</integer>
  <!-- involets://connect (a desk's code) and involets://auth (Google). -->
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

# Developer ID of team 7K32QQ2FX8, hardened runtime, secure timestamp; inside
# out, never --deep: Sparkle's helpers first, then the framework, then the app.
identity() { security find-identity -v -p codesigning 2>/dev/null | sed -n "s/.*\"\($1: Abu Mohammad Faisal (7K32QQ2FX8)\)\".*/\1/p" | head -1; }
SIGN_IDENTITY="${SIGN_IDENTITY:-$(identity "Developer ID Application")}"
SPK="$APP/Contents/Frameworks/Sparkle.framework"
if [ -n "$SIGN_IDENTITY" ]; then
  SIGN=(codesign --force --options runtime --sign "$SIGN_IDENTITY")
  case "$SIGN_IDENTITY" in "Developer ID"*) SIGN+=(--timestamp) ;; esac
  {
    "${SIGN[@]}" "$SPK/Versions/B/XPCServices/Installer.xpc" &&
    "${SIGN[@]}" --preserve-metadata=entitlements "$SPK/Versions/B/XPCServices/Downloader.xpc" &&
    "${SIGN[@]}" "$SPK/Versions/B/Autoupdate" &&
    "${SIGN[@]}" "$SPK/Versions/B/Updater.app" &&
    "${SIGN[@]}" "$SPK" &&
    "${SIGN[@]}" "$APP"
  } >/dev/null 2>&1 || { echo "  signing with \"$SIGN_IDENTITY\" failed" >&2; exit 1; }
  codesign --verify --strict --deep "$APP" || { echo "  the signature does not verify" >&2; exit 1; }
  echo "→ signed: $SIGN_IDENTITY"
else
  echo "  (no Developer ID certificate for team 7K32QQ2FX8 — signing ad hoc)"
  codesign --force --deep --sign - "$APP" 2>/dev/null || true
fi

echo "→ $APP ($VERSION)"
du -sh "$APP" | sed 's/^/  /'

if [ "$WANTED" = "--dmg" ]; then
  echo "→ disk image"
  swift dmg/background.swift "$ROOT" .build/dmg >/dev/null 2>&1
  if [ ! -x .build/dmgenv/bin/dmgbuild ]; then
    python3 -m venv .build/dmgenv
    .build/dmgenv/bin/pip install -q dmgbuild
  fi
  OUT="${DOWNLOADS:-build/downloads}"
  case "$(cd "$(dirname "$OUT")" 2>/dev/null && pwd)/" in "$ROOT/public/"*) echo "  never into public/" >&2; exit 1 ;; esac
  mkdir -p "$OUT"
  DMG="$OUT/Involets.dmg"
  rm -f "$DMG"
  .build/dmgenv/bin/dmgbuild -s dmg/settings.py -D app="$APP" -D art=.build/dmg "Involets" "$DMG" >/dev/null
  MNT="$(mktemp -d)"
  hdiutil attach "$DMG" -nobrowse -readonly -noautoopen -mountpoint "$MNT" >/dev/null 2>&1
  codesign --verify --strict --deep "$MNT/Involets.app" 2>/dev/null; OK=$?
  hdiutil detach "$MNT" -force >/dev/null 2>&1; rmdir "$MNT" 2>/dev/null || true
  [ $OK = 0 ] || { echo "  the app in the image no longer verifies" >&2; exit 1; }
  case "$SIGN_IDENTITY" in "Developer ID"*) ;; *) [ "${NOTARIZE:-1}" = 0 ] || { echo "  a download needs the Developer ID certificate" >&2; exit 1; } ;; esac
  if [ "${NOTARIZE:-1}" != 0 ]; then
    codesign --force --timestamp --sign "$SIGN_IDENTITY" "$DMG"
    echo "→ notarising (a few minutes)"
    xcrun notarytool submit "$DMG" --keychain-profile "${NOTARY_PROFILE:-involets-notary}" --wait | sed -n 's/^ *status: /  status: /p'
    xcrun stapler staple "$DMG" >/dev/null || { echo "  Apple did not accept it: xcrun notarytool log <id> --keychain-profile involets-notary says why" >&2; exit 1; }
    spctl --assess --type open --context context:primary-signature "$DMG" 2>/dev/null && echo "  accepted by Gatekeeper"
  fi
  DOWNLOADS="$OUT" node release.mjs | sed 's/^/→ /'
  du -sh "$DMG" | sed 's/^/  /'
fi

if [ "$WANTED" = "--install" ]; then
  osascript -e 'tell application id "com.involets.menubar" to quit' >/dev/null 2>&1 || true
  for _ in $(seq 1 50); do
    pgrep -x Involets >/dev/null 2>&1 || break
    sleep 0.1
  done
  rm -rf "/Applications/Involets.app"
  cp -R "$APP" "/Applications/Involets.app"
  echo "→ /Applications/Involets.app"
fi
