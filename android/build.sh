#!/bin/bash
# Involets for Android.
#
#   android/build.sh            a debug build, installed on the running emulator
#                               or phone, with the dev server bridged to it
#   android/build.sh --release  the signed bundle for Play (app/build/outputs/
#                               bundle/release/app-release.aab)
#
# The upload key is ~/.android-keys/involets-upload.jks and its password is in
# the macOS login Keychain (item "involets-android-upload"); it is read here
# and handed to Gradle in the environment, never written down. Play App
# Signing holds the key the app is finally signed with. Uploading the bundle
# to Play is done on purpose, in the Play Console, never by this script.
set -euo pipefail
WANTED="${1:-}"
cd "$(dirname "$0")"

export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
[ -f local.properties ] || echo "sdk.dir=$ANDROID_HOME" > local.properties
ADB="$ANDROID_HOME/platform-tools/adb"

if [ "$WANTED" = "--release" ]; then
  INVOLETS_UPLOAD_PASSWORD="$(security find-generic-password -s involets-android-upload -w)" || {
    echo "The upload key's password is not in the Keychain (involets-android-upload)."; exit 1; }
  export INVOLETS_UPLOAD_PASSWORD
  echo "→ the release bundle, signed with the upload key"
  ./gradlew -q bundleRelease -PversionCode="$(date -u +%y%m%d%H)"
  echo "✓ app/build/outputs/bundle/release/app-release.aab"
  exit 0
fi

echo "→ a debug build (it talks to the dev server on localhost:4321)"
./gradlew -q assembleDebug -PversionCode="$(date -u +%y%m%d%H)"
if "$ADB" get-state >/dev/null 2>&1; then
  # The app asks for localhost:4321; on the device that is this Mac.
  "$ADB" reverse tcp:4321 tcp:4321 >/dev/null
  "$ADB" install -r app/build/outputs/apk/debug/app-debug.apk >/dev/null
  "$ADB" shell am start -n com.airlystudio.involets/.MainActivity >/dev/null
  echo "✓ installed and opened"
else
  echo "✓ app/build/outputs/apk/debug/app-debug.apk (no emulator or phone connected to install it on)"
fi
