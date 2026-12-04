#!/usr/bin/env python3
"""Fabrique la variante « artefact Claude » du site dans ../artifact : photos locales en WebP
(l'artefact bloque les images externes), boutons de téléchargement masqués.
Usage : python3 scripts/build_artifact.py <dossier des photos PNG téléchargées>"""
import glob, json, os, shutil, sys
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(os.path.dirname(ROOT), "artifact")
src_photos = sys.argv[1]
keep_photos = os.path.join(OUT, "photos")
for f in glob.glob(os.path.join(OUT, "*.html")): os.remove(f)
shutil.rmtree(os.path.join(OUT, "assets"), ignore_errors=True)
os.makedirs(os.path.join(OUT, "data"), exist_ok=True); os.makedirs(keep_photos, exist_ok=True)
for f in glob.glob(os.path.join(ROOT, "*.html")): shutil.copy(f, OUT)
shutil.copytree(os.path.join(ROOT, "assets"), os.path.join(OUT, "assets"))
s = open(os.path.join(ROOT, "data", "data.js"), encoding="utf-8").read()
d = json.loads(s[len("window.MS_DATA="):-2])
for p in d["players"]:
    if not p["photo"]: continue
    out = os.path.join(keep_photos, p["id"] + ".webp")
    if not os.path.exists(out):
        try:
            im = Image.open(os.path.join(src_photos, p["id"] + ".png")).convert("RGBA")
            im = im.resize((360, int(im.height * 360 / im.width)), Image.LANCZOS); im.save(out, "WEBP", quality=78, method=6)
        except Exception as e:
            print("photo manquante", p["id"], e); p["photo"] = None; continue
    p["photo"] = f"photos/{p['id']}.webp"
d["meta"]["artifact"] = True
open(os.path.join(OUT, "data", "data.js"), "w", encoding="utf-8").write("window.MS_DATA=" + json.dumps(d, ensure_ascii=False, separators=(",", ":")) + ";\n")
for f in glob.glob(os.path.join(OUT, "*.html")):
    h = open(f, encoding="utf-8").read()
    h = h.replace('<link rel="stylesheet" href="assets/css/style.css">', '<link rel="stylesheet" href="assets/css/style.css"><style>.btn.dl{display:none}</style>')
    for i in ("share", "csv", "ics"): h = h.replace(f'class="btn" id="{i}"', f'class="btn dl" id="{i}"')
    h = h.replace('<button class="btn" onclick="print()">', '<button class="btn dl" onclick="print()">')
    open(f, "w", encoding="utf-8").write(h)
a = os.path.join(OUT, "assets", "js", "app.js"); t = open(a, encoding="utf-8").read()
t = t.replace('referrerpolicy="no-referrer" onerror', 'onerror').replace("Statistiques et photos : © AS Monaco (asmonaco.com), affichées par lien direct depuis leur site.", "Statistiques et photos : © AS Monaco (asmonaco.com). Version privée, usage personnel.")
open(a, "w", encoding="utf-8").write(t)
print("artefact prêt :", OUT)
