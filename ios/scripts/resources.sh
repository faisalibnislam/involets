#!/bin/bash
# The site's own files, carried into the app and the widget at build time
# rather than copied into the repository a second time: the two faces the
# desk uses (public/app/fonts, read by CoreText as they are) and, for the
# app, the sixteen avatars (public/app/avatars, cut to 128px).
set -euo pipefail
ROOT="$SRCROOT/.."
OUT="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH"

mkdir -p "$OUT/fonts"
# With their licence, which asks to travel with them.
for f in inter-latin-wght-normal.woff2 inter-tight-latin-wght-normal.woff2 Inter-OFL.txt Inter-Tight-OFL.txt; do
  cp "$ROOT/public/app/fonts/$f" "$OUT/fonts/$f"
done

if [ "$PRODUCT_TYPE" = "com.apple.product-type.application" ]; then
  # The desk's wallpaper, Involets Bliss, in the 4K cut the desk gives
  # tablets and phones: the home screen stands on it.
  cp "$ROOT/public/app/wallpapers/bliss-mls-1-4k.jpg" "$OUT/wallpaper.jpg"
  mkdir -p "$OUT/avatars"
  for f in "$ROOT"/public/app/avatars/av-*.png; do
    sips -Z 128 "$f" --out "$OUT/avatars/$(basename "$f")" >/dev/null 2>&1
  done
fi
