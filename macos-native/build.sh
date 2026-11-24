#!/bin/bash
# Involets for the Mac, native: the menu bar app — assembles Involets.app, and with --dmg the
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
  <!-- A menu bar app: no Dock icon and no menu bar of its own until asked
       for (Settings → Show in the Dock switches the activation policy). -->
  <key>LSUIElement</key><true/>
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

# Sign in with Apple is a restricted entitlement: outside the App Store it
# needs a Developer ID provisioning profile for com.involets.menubar with the
# capability (made by the account holder in Certificates, Identifiers &
# Profiles; README, "Sign in with Apple"), embedded in the app, and the app
# signed with entitlements that match it. A Mac refuses to open an app that
# claims the entitlement without the profile, so without one the app is
# signed exactly as before and simply does not offer Apple (AppModel checks
# its own entitlement).
PROFILE="${PROFILE:-signing/Involets_Developer_ID.provisionprofile}"
APP_ID="${BUNDLE_ID:-com.involets.menubar}"
APP_ENTITLEMENTS=()
if [ -f "$PROFILE" ] && [[ "$SIGN_IDENTITY" == "Developer ID"* || "$SIGN_IDENTITY" == "Apple Development"* ]]; then
  PLIST="$(security cms -D -i "$PROFILE" 2>/dev/null)"
  APPID="$(printf '%s' "$PLIST" | plutil -extract 'Entitlements.com\.apple\.application-identifier' raw - -o - 2>/dev/null || true)"
  EXPIRES="$(printf '%s' "$PLIST" | plutil -extract ExpirationDate raw - -o - 2>/dev/null || true)"
  if [ "$APPID" != "7K32QQ2FX8.$APP_ID" ] || ! printf '%s' "$PLIST" | grep -q "com.apple.developer.applesignin"; then
    echo "  $PROFILE is not a Sign in with Apple profile for $APP_ID: left out" >&2
  elif [ "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \> "$EXPIRES" ]; then
    echo "  $PROFILE expired on $EXPIRES: renew it in the developer portal" >&2; exit 1
  else
    cp "$PROFILE" "$APP/Contents/embedded.provisionprofile"
    cat > build/Involets.entitlements <<ENT
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>com.apple.application-identifier</key><string>7K32QQ2FX8.$APP_ID</string>
  <key>com.apple.developer.team-identifier</key><string>7K32QQ2FX8</string>
  <key>com.apple.developer.applesignin</key><array><string>Default</string></array>
</dict></plist>
ENT
    APP_ENTITLEMENTS=(--entitlements build/Involets.entitlements)
    echo "→ Sign in with Apple: profile embedded (until $EXPIRES)"
  fi
elif [[ "$SIGN_IDENTITY" == "Developer ID"* ]]; then
  echo "  (no Sign in with Apple profile at $PROFILE: the app will not offer Apple)"
fi
if [ -n "$SIGN_IDENTITY" ]; then
  SIGN=(codesign --force --options runtime --sign "$SIGN_IDENTITY")
  case "$SIGN_IDENTITY" in "Developer ID"*) SIGN+=(--timestamp) ;; esac
  {
    "${SIGN[@]}" "$SPK/Versions/B/XPCServices/Installer.xpc" &&
    "${SIGN[@]}" --preserve-metadata=entitlements "$SPK/Versions/B/XPCServices/Downloader.xpc" &&
    "${SIGN[@]}" "$SPK/Versions/B/Autoupdate" &&
    "${SIGN[@]}" "$SPK/Versions/B/Updater.app" &&
    "${SIGN[@]}" "$SPK" &&
    "${SIGN[@]}" ${APP_ENTITLEMENTS[@]+"${APP_ENTITLEMENTS[@]}"} "$APP"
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
