#!/bin/bash
# Involets for Android (native), built on this Mac.
#
#   android-native/build.sh              debug build, installed and opened on every
#                                        connected emulator or phone
#   android-native/build.sh --check      lint and the unit tests as well
#   android-native/build.sh --release    the signed bundle for Play (needs the upload key)
#
# Debug builds talk to the dev server at http://localhost:4321 ON THE DEVICE.
# `adb reverse` carries that to the dev server on this Mac (DEV_PORT, default
# 4321) and the local Convex backend it names (/api/config's convexUrl), so
# run `node scripts/dev-server.mjs` and `npx convex dev` first. The bridge is
# lost when an emulator restarts: run this again.
set -euo pipefail
cd "$(dirname "$0")"

export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
ADB="$ANDROID_HOME/platform-tools/adb"
[ -f local.properties ] || echo "sdk.dir=$ANDROID_HOME" > local.properties

case "${1:-}" in
  --release)
    if [ -z "${INVOLETS_UPLOAD_PASSWORD:-}" ]; then
      INVOLETS_UPLOAD_PASSWORD="$(security find-generic-password -s involets-android-upload -w 2>/dev/null || true)"
      export INVOLETS_UPLOAD_PASSWORD
    fi
    ./gradlew --console=plain -q :app:bundleRelease -PversionCode="$(date +%y%m%d%H)"
    echo "app/build/outputs/bundle/release/app-release.aab"
    exit 0 ;;
  --check)
    ./gradlew --console=plain -q :app:lintDebug :app:testDebugUnitTest ;;
esac

./gradlew --console=plain -q :app:assembleDebug
APK=app/build/outputs/apk/debug/app-debug.apk

DEV_PORT="${DEV_PORT:-4321}"
CONVEX_PORT="$(curl -s -m 5 "http://localhost:$DEV_PORT/api/config" | sed -n 's/.*"convexUrl":"http:\/\/[^:]*:\([0-9]*\)".*/\1/p')"

for d in $("$ADB" devices | awk 'NR>1 && $2=="device" {print $1}'); do
  "$ADB" -s "$d" install -r -t "$APK" >/dev/null
  "$ADB" -s "$d" reverse tcp:4321 "tcp:$DEV_PORT" >/dev/null
  if [ -n "$CONVEX_PORT" ]; then
    "$ADB" -s "$d" reverse "tcp:$CONVEX_PORT" "tcp:$CONVEX_PORT" >/dev/null
    "$ADB" -s "$d" reverse "tcp:$((CONVEX_PORT + 1))" "tcp:$((CONVEX_PORT + 1))" >/dev/null
  fi
  "$ADB" -s "$d" shell am start -n com.airlystudio.involets/.MainActivity >/dev/null
  echo "installed on $d"
done
