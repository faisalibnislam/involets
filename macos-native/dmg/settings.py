# The disk image's window, for dmgbuild (build.sh --dmg).
#
# Two icons on the background dmg/background.swift draws: the app on the left,
# Applications on the right, in the frosted tray, the dotted hop between them. The positions are the
# icons' centres in points from the window's top left, and they are the same
# numbers the background was drawn to (appAt, appsAt there), so the arrow
# meets them. Nothing here asks the Finder to do anything: dmgbuild writes the
# window's .DS_Store itself, so the image builds the same on any Mac.
import os

app = defines.get("app", "build/Involets.app")
art = defines.get("art", ".build/dmg")

format = "UDZO"
filesystem = "HFS+"
files = [app]
symlinks = {"Applications": "/Applications"}
# Not hide_extensions: it sets a Finder flag on the app itself, which its
# signature then counts as tampering (codesign --strict, and notarising).
# Finder hides ".app" on its own unless every extension is shown.

background = os.path.join(art, "background.png")
# the mounted volume wears the app's own icon
icon = os.path.join(app, "Contents", "Resources", "Involets.icns")
show_status_bar = False
show_tab_view = False
show_toolbar = False
show_pathbar = False
show_sidebar = False
# Taller than the 420 points the background's content needs: a Finder that
# shows its toolbar and status bar (recent ones do, whatever is asked) takes
# about 95 of them, and the background runs on below for one that does not.
window_rect = ((200, 120), (640, 520))
default_view = "icon-view"
show_icon_preview = False
arrange_by = None
grid_offset = (0, 0)
label_pos = "bottom"
text_size = 13
icon_size = 128
icon_locations = {
    "Involets.app": (180, 222),
    "Applications": (460, 222),
}
