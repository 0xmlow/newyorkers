"""Builds site/, the copy n3wyorkers.com ships at /bridge (NEW YORKERS SITE/_build/build_galleries.py syncs it).
Only what the page loads at run time: index.html and js/. Stills for the site page go in site/shots/ from the latest round."""
import os, shutil, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROUND = sys.argv[1] if len(sys.argv) > 1 else "r5c"
OUT = os.path.join(ROOT, "site")
if os.path.isdir(OUT): shutil.rmtree(OUT)
os.makedirs(os.path.join(OUT, "js")); os.makedirs(os.path.join(OUT, "shots"))
shutil.copy2(os.path.join(ROOT, "index.html"), OUT)
for f in sorted(os.listdir(os.path.join(ROOT, "js"))):
    if f.endswith(".js"): shutil.copy2(os.path.join(ROOT, "js", f), os.path.join(OUT, "js", f))
for name in ("river_day", "tower_day", "promenade_day", "dumbo_day", "profile_dusk", "river_dusk", "river_night", "promenade_night", "tower_night"):
    src = os.path.join(ROOT, "shots", ROUND, name + ".png")
    if os.path.exists(src):
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", src, "-vf", "scale=1600:-2", "-q:v", "3", os.path.join(OUT, "shots", name + ".jpg")], check=True)
html = open(os.path.join(OUT, "index.html"), encoding="utf-8").read()
for bad in ("—", "–"):
    if bad in html: raise SystemExit("a dash character is in index.html")
print("site/ built:", sum(len(fs) for _, _, fs in os.walk(OUT)), "files,", round(sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(OUT) for f in fs) / 1e6, 1), "MB")
