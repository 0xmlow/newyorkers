"""Builds site/, the copy n3wyorkers.com ships at /seaport (NEW YORKERS SITE/_build/build_galleries.py syncs it).
Only what the page loads at run time: index.html, js/, assets/, tex/ (2k and the phone tier's 1k) and refs/ (side by side).
Stills for the site page go in site/shots/ from a shoot.mjs round (default v4)."""
import os, shutil, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROUND = sys.argv[1] if len(sys.argv) > 1 else "v4"
OUT = os.path.join(ROOT, "site")
if os.path.isdir(OUT): shutil.rmtree(OUT)
os.makedirs(os.path.join(OUT, "shots"))
shutil.copy2(os.path.join(ROOT, "index.html"), OUT)
ign = shutil.ignore_patterns(".*", "PROVENANCE.json", "flora_refs.json")   # working file of FLORA upload links, never public
for sub in ("js", "assets", "tex", "refs"):
    shutil.copytree(os.path.join(ROOT, sub), os.path.join(OUT, sub), ignore=ign)
for name in ("fulton_day", "fulton_dusk", "fulton_night", "pier16_day", "pier16_dusk", "pier16_night", "aerial_day", "aerial_night", "wall_day", "wall_night"):
    src = os.path.join(ROOT, "shots", ROUND, "desktop_" + name + ".png")
    if os.path.exists(src):
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", src, "-vf", "scale=1600:-2", "-q:v", "3", os.path.join(OUT, "shots", name + ".jpg")], check=True)
html = open(os.path.join(OUT, "index.html"), encoding="utf-8").read()
for bad in ("—", "–"):
    if bad in html: raise SystemExit("a dash character is in index.html")
print("site/ built:", sum(len(fs) for _, _, fs in os.walk(OUT)), "files,", round(sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(OUT) for f in fs) / 1e6, 1), "MB")
