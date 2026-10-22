"""The Android app's faces, from the site's own variable files.

    python3 -m venv /tmp/ft && /tmp/ft/bin/pip install fonttools brotli
    /tmp/ft/bin/python android/scripts/fonts.py

Android reads TrueType, not WOFF2, so Inter and Inter Tight
(public/app/fonts, Fontsource, SIL Open Font License) are decompressed and
cut to the two weights the product uses: Regular for words, Medium for
emphasis (nothing is bold by default; see "The look" in CLAUDE.md). Static
instances rather than the variable file, because the home screen widget is
drawn by the launcher from XML, and XML cannot ask a variable font for a
weight. The output is committed (app/src/main/res/font) with the licences
(app/src/main/assets/licenses); run this again if the site's files change.
"""
import os
import shutil
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'public', 'app', 'fonts')
RES = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res', 'font')
LIC = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'licenses')
os.makedirs(RES, exist_ok=True)
os.makedirs(LIC, exist_ok=True)

for family, source in (('inter', 'inter-latin-wght-normal.woff2'), ('inter_tight', 'inter-tight-latin-wght-normal.woff2')):
    for weight, name in ((400, 'regular'), (500, 'medium')):
        font = TTFont(os.path.join(SRC, source))
        font.flavor = None
        instantiateVariableFont(font, {'wght': weight}, inplace=True, updateFontNames=True)
        out = os.path.join(RES, f'{family}_{name}.ttf')
        font.save(out)
        print(out, os.path.getsize(out))

for lic in ('Inter-OFL.txt', 'Inter-Tight-OFL.txt'):
    shutil.copy(os.path.join(SRC, lic), os.path.join(LIC, lic))
