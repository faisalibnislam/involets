#!/bin/bash
# The site's own files, carried into the app and the widget at build time
# rather than copied into the repository a second time: the two faces the
# desk uses (public/app/fonts, read by CoreText as they are) and, for the
# app, the wallpapers and the sixteen avatars (public/app/avatars, cut to
# 128px).
set -euo pipefail
ROOT="$SRCROOT/.."
OUT="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH"

mkdir -p "$OUT/fonts"
# With their licence, which asks to travel with them.
for f in inter-latin-wght-normal.woff2 inter-tight-latin-wght-normal.woff2 Inter-OFL.txt Inter-Tight-OFL.txt; do
  cp "$ROOT/public/app/fonts/$f" "$OUT/fonts/$f"
done

if [ "$PRODUCT_TYPE" = "com.apple.product-type.application" ]; then
  # The desk's five wallpapers (WALLPAPERS in involets-desktop.jsx), each in
  # the 4K cut the desk gives tablets and phones, under its desk id
  # (App/Shell/Wallpapers.swift): about 5 MB together. The 4K cuts are
  # copied as they are, never re-encoded.
  mkdir -p "$OUT/wallpapers"
  rm -f "$OUT/wallpaper.jpg"
  cp "$ROOT/public/app/wallpapers/bliss-mls-1-4k.jpg" "$OUT/wallpapers/bliss-mls-1.jpg"
  for id in dreamy-hills misty-mountains serene-hills sunny-hills; do
    cp "$ROOT/public/app/wallpapers/$id-4k.webp" "$OUT/wallpapers/$id.webp"
  done
  mkdir -p "$OUT/avatars"
  for f in "$ROOT"/public/app/avatars/av-*.png; do
    sips -Z 128 "$f" --out "$OUT/avatars/$(basename "$f")" >/dev/null 2>&1
  done
fi
