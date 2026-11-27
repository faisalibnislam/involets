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

echo "→ compiling (Apple silicon and Intel)"
# Universal, because the download on the site is one file for every Mac.
swift build -c release --arch arm64 --arch x86_64 --scratch-path .build >/dev/null
BIN="$(swift build -c release --arch arm64 --arch x86_64 --scratch-path .build --show-bin-path)/Involets"

APP="build/Involets.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources/web" "$APP/Contents/Resources/Resources"

cp "$BIN" "$APP/Contents/MacOS/Involets"

# Sparkle, which installs updates (Updater.swift): SwiftPM links against it but
# leaves the framework in its artifacts, so it is carried into the bundle here,
# where the binary's rpath (Package.swift) looks for it.
mkdir -p "$APP/Contents/Frameworks"
ditto .build/artifacts/sparkle/Sparkle/Sparkle.xcframework/macos-arm64_x86_64/Sparkle.framework "$APP/Contents/Frameworks/Sparkle.framework"

# ONE web file, and it is the worker's.
#
# The panel is drawn by the app now, so React, the design system's bundle and
# the popup's own three files are not carried at all -- the bundle went from
# four megabytes to a few hundred kilobytes with it. What IS carried is
# background.js, unmodified, because it is the one description of what
# running means and the app and the extension must not be a version apart.
mkdir -p "$APP/Contents/Resources/web/fonts"
cp "$ROOT/extension/background.js" "$APP/Contents/Resources/web/background.js"

# Inter and Inter Tight, the same variable files the website serves (with
# their licence). CoreText reads woff2, so there is no second copy in another
# format to keep in step.
# Not the latin-ext subset: it carries the same PostScript names with only the
# accented letters in it, and registered beside the latin file it can answer
# for "Inter-Regular" and leave every ordinary letter to the system font.
for f in inter-latin-wght-normal inter-tight-latin-wght-normal; do
  cp "$ROOT/public/app/fonts/$f.woff2" "$APP/Contents/Resources/web/fonts/"
done
cp "$ROOT/public/app/fonts/Inter-OFL.txt" "$ROOT/public/app/fonts/Inter-Tight-OFL.txt" "$APP/Contents/Resources/web/fonts/"

# The extension's icons are Lucide, so the panel's are: the same SVGs, with
# currentColor made black so NSImage can draw them (it has no CSS to resolve
# currentColor against); the panel draws them as templates in its own ink.
mkdir -p "$APP/Contents/Resources/Resources/icons"
for i in chevron-left chevron-right chevron-down chevrons-up-down play square ellipsis plus clock timer calendar download refresh-cw users check \
         folder-plus pin pin-off settings cloud-off lock triangle-alert user link; do
  sed 's/currentColor/#000000/g' "$ROOT/node_modules/lucide-static/icons/$i.svg" > "$APP/Contents/Resources/Resources/icons/$i.svg"
done

# The sixteen avatars, so the account in the panel's head wears the picture
# it wears on the desk.
mkdir -p "$APP/Contents/Resources/Resources/avatars"
# Cut to 128px: the head draws them at 26pt, and the desk's originals are
# five megabytes between them.
for f in "$ROOT"/public/app/avatars/av-*.png; do
  sips -Z 128 "$f" --out "$APP/Contents/Resources/Resources/avatars/$(basename "$f")" >/dev/null 2>&1
done

cp Sources/Involets/Resources/chrome-shim.js "$APP/Contents/Resources/Resources/"
cp Sources/Involets/Resources/menubar-icon.svg "$APP/Contents/Resources/Resources/"
# The wordmark on the Connect screen: the desk's own file, not a copy kept
# here, so the Mac cannot be drawing last year's logo.
cp "$ROOT/public/app/logo/involets-full.svg" "$APP/Contents/Resources/Resources/"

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

# The one version (version.json, written by scripts/version.mjs): the manifest's
# version_name is it as people see it, 1.14.07; its version is Chrome's copy.
node "$ROOT/scripts/version.mjs" --check >/dev/null
VERSION="$(node -p "const m = require('$ROOT/extension/manifest.json'); m.version_name || m.version")"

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
  <!-- The same line About Involets shows on the desk (APP_COPYRIGHT in
       involets-chrome.jsx); Settings reads it from here. -->
  <key>NSHumanReadableCopyright</key><string>© 2026 Space Cherries LLC</string>
  <key>CFBundleExecutable</key><string>Involets</string>
  <key>CFBundleIconFile</key><string>Involets</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <!-- Sparkle (Updater.swift). The feed is the website's; an update is
       installed only if its EdDSA signature matches this public key, whose
       private half is in the releasing Mac's Keychain (account "involets").
       Checks every six hours; installs on its own unless switched off. -->
  <key>SUFeedURL</key><string>https://www.involets.com/downloads/appcast.xml</string>
  <key>SUPublicEDKey</key><string>siQA0W3IKhD3WklG98FrIW70E4sDGyDIOvMheE3fIkY=</string>
  <key>SUEnableAutomaticChecks</key><true/>
  <key>SUAutomaticallyUpdate</key><true/>
  <key>SUScheduledCheckInterval</key><integer>21600</integer>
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

# Signed with the Developer ID of team 7K32QQ2FX8, with the hardened runtime
# and a secure timestamp, which is what notarising asks for and what lets the
# app open on any Mac without a warning. Without that certificate it falls back
# to Apple Development (this Mac and registered ones only) and then to an ad-hoc
# signature. SIGN_IDENTITY overrides the choice.
#
# Inside out, never --deep: Sparkle's helpers each get their own signature
# first, as Sparkle's documentation sets out, then the framework, then the app.
identity() { security find-identity -v -p codesigning 2>/dev/null | sed -n "s/.*\"\($1: Abu Mohammad Faisal ([^\"]*)\)\".*/\1/p" | head -1; }
SIGN_IDENTITY="${SIGN_IDENTITY:-$(identity "Developer ID Application")}"
SIGN_IDENTITY="${SIGN_IDENTITY:-$(identity "Apple Development")}"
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
  echo "  (no Developer ID or Apple Development certificate for team 7K32QQ2FX8 — signing ad hoc)"
  codesign --force --deep --sign - "$APP" 2>/dev/null || echo "  (unsigned — fine for running it here)"
fi

echo "→ $APP"
du -sh "$APP" | sed 's/^/  /'

# ./build.sh --dmg makes the download: Involets.dmg, the app beside a link to
# Applications on a drawn background (dmg/), written to public/downloads so
# the site serves it from /downloads/Involets.dmg. Vercel cannot build a Mac
# app, so this file is committed; rebuild it whenever the app changes.
if [ "$WANTED" = "--dmg" ]; then
  echo "→ disk image"
  swift dmg/background.swift "$ROOT" .build/dmg >/dev/null 2>&1
  if [ ! -x .build/dmgenv/bin/dmgbuild ]; then
    python3 -m venv .build/dmgenv
    .build/dmgenv/bin/pip install -q dmgbuild
  fi
  mkdir -p "$ROOT/public/downloads"
  rm -f "$ROOT/public/downloads/Involets.dmg"
  DMG="$ROOT/public/downloads/Involets.dmg"
  .build/dmgenv/bin/dmgbuild -s dmg/settings.py -D app="$APP" -D art=.build/dmg "Involets" "$DMG" >/dev/null
  # The app as it is in the image, which is what Sparkle and a drag install:
  # its signature must still be whole there.
  MNT="$(mktemp -d)"
  hdiutil attach "$DMG" -nobrowse -readonly -noautoopen -mountpoint "$MNT" >/dev/null 2>&1
  codesign --verify --strict --deep "$MNT/Involets.app" 2>/dev/null; OK=$?
  hdiutil detach "$MNT" -force >/dev/null 2>&1; rmdir "$MNT" 2>/dev/null || true
  [ $OK = 0 ] || { echo "  the app in the image no longer verifies (codesign --verify --strict)" >&2; exit 1; }
  # Notarised, so it opens on any Mac without a warning: signed, sent to
  # Apple, and the ticket stapled to the image so it is checked offline too.
  # The Apple ID and its app-specific password are in this Mac's Keychain
  # under "involets-notary" (xcrun notarytool store-credentials, once; see the
  # README). NOTARIZE=0 makes an image for trying here without it, which must
  # never be committed.
  case "$SIGN_IDENTITY" in "Developer ID"*) ;; *) [ "${NOTARIZE:-1}" = 0 ] || { echo "  a download needs the Developer ID certificate" >&2; exit 1; } ;; esac
  if [ "${NOTARIZE:-1}" != 0 ]; then
    codesign --force --timestamp --sign "$SIGN_IDENTITY" "$DMG"
    echo "→ notarising (a few minutes)"
    xcrun notarytool submit "$DMG" --keychain-profile "${NOTARY_PROFILE:-involets-notary}" --wait | sed -n 's/^ *status: /  status: /p'
    xcrun stapler staple "$DMG" >/dev/null || { echo "  Apple did not accept it: xcrun notarytool log <id> --keychain-profile involets-notary says why" >&2; exit 1; }
    spctl --assess --type open --context context:primary-signature "$DMG" 2>/dev/null && echo "  accepted by Gatekeeper"
  fi
  echo "→ public/downloads/Involets.dmg"
  # and the files the app checks for updates (Updater.swift): mac.json, and
  # Sparkle's appcast with the image's signature
  node release.mjs | sed 's/^/→ /'
  du -sh "$ROOT/public/downloads/Involets.dmg" | sed 's/^/  /'
fi

# ./build.sh --install puts it where macOS expects an app to live. That is not
# tidiness: SMAppService keeps a login item only for an app the system can find
# again, so "Open at login" is dimmed until the app is in /Applications.
if [ "$WANTED" = "--install" ]; then
  osascript -e 'tell application "Involets" to quit' >/dev/null 2>&1 || true
  # WAITED FOR, not slept through. A quit takes as long as it takes, and a
  # fixed second was sometimes not it: the old instance was still up when the
  # next one created its status item, and the dying app's deactivation shut
  # the new one's popover before it had finished opening. That is the
  # intermittent ✗ popover that took three runs to catch.
  for _ in $(seq 1 50); do
    pgrep -x Involets >/dev/null 2>&1 || break
    sleep 0.1
  done
  rm -rf "/Applications/Involets.app"
  cp -R "$APP" "/Applications/Involets.app"
  echo "→ /Applications/Involets.app"
fi
