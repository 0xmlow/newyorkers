"""build.py: assemble THE LOST AND FOUND into site/.
  python3 _build/build.py        # everything (images, models, census art, bundle)
  python3 _build/build.py --js   # only rebundle the code and rewrite index.html
Walls are crossfaded at the seam (as ONLY IN NEW YORK's walls.py) because the model does not always tile."""
import json, os, re, shutil, subprocess, sys, time
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DESK = os.path.dirname(ROOT)
SITE_REPO = os.path.join(DESK, "NEW YORKERS SITE"); MUSEUM = os.path.join(SITE_REPO, "_build", "museum")
ONLOC = os.path.join(DESK, "ON LOCATION 2026-10-10", "work"); MARKS = os.path.join(DESK, "THE MARKS GALLERY 2026-10-09", "work", "glb_pass")
OUT = os.path.join(ROOT, "site"); A = os.path.join(OUT, "assets"); RAW = os.path.join(ROOT, "work", "raw")
HOODS = {"token": ["Midtown", "Flatiron", "Gramercy", "Harlem"], "departures": ["Financial District", "Tribeca", "Chinatown", "Coney Island", "East Village", "Lower East Side"]}
N_PER = 12
GLB_ONLOC = ["checker", "nyb_payphone", "nyb_batteries_piecase", "ph_carved_wooden_elephant", "nyb_llewyn_records", "ph_Television_01", "hotdog", "ph_Chandelier_03", "ph_sofa_02",
             "ph_vintage_grandfather_clock_01", "ph_painted_wooden_bench", "ph_vintage_suitcase", "ph_fire_hydrant", "clerk", "writer", "editor", "gown", "maitre", "cabbie", "workgirl", "wiseguy"]
GLB_MARKS = ["turnstile", "cat"]; GLB_MUSEUM = ["lamppost", "h_subway_car"]

def clone(src, dst):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if os.path.exists(dst) and os.path.getsize(dst) == os.path.getsize(src): return
    if os.path.exists(dst): os.remove(dst)
    if subprocess.call(["cp", "-c", src, dst]) != 0: shutil.copy2(src, dst)

def tile(a, both=False):
    w = a.shape[1]; b = int(w * 0.06); k = np.linspace(0, 1, b)[None, :, None]
    a[:, :b] = a[:, :b] * k + a[:, w - b:] * (1 - k); a = a[:, : w - b]
    if both:
        h = a.shape[0]; b = int(h * 0.06); k = np.linspace(0, 1, b)[:, None, None]
        a[:b] = a[:b] * k + a[h - b:] * (1 - k); a = a[: h - b]
    return a

def images():
    for d in ("tex", "pano"): os.makedirs(os.path.join(A, d), exist_ok=True)
    for f in sorted(os.listdir(RAW)):
        n = f[:-4]; src = os.path.join(RAW, f)
        if not f.endswith(".png"): continue
        im = Image.open(src).convert("RGB")
        if n.startswith("w_") or n == "rye":
            a = tile(np.asarray(im).astype(np.float32), both=True); im = Image.fromarray(a.clip(0, 255).astype(np.uint8))
            im = im.resize((2048, 1024) if n.startswith("w_") else (1024, 1024), Image.LANCZOS); im.save(os.path.join(A, "tex", n + ".jpg"), quality=86, optimize=True, progressive=True)
        elif n.startswith("p_"):
            im.resize((2560, round(2560 * im.height / im.width)), Image.LANCZOS).save(os.path.join(A, "pano", n[2:] + ".jpg"), quality=86, optimize=True, progressive=True)
        elif n == "token_face": im.resize((1024, 1024), Image.LANCZOS).save(os.path.join(A, "tex", n + ".jpg"), quality=88)
        elif n == "key":
            im.resize((1920, 1080), Image.LANCZOS).save(os.path.join(A, "poster.jpg"), quality=86, optimize=True, progressive=True)
    # the hub door looks into the automat, the checker avenue and so on; chambers without a vista of their own use these
    print("images:", len(os.listdir(os.path.join(A, "tex"))), "tex", len(os.listdir(os.path.join(A, "pano"))), "pano")

def assets():
    images()
    P = json.load(open(os.path.join(SITE_REPO, "api", "pieces.json"))); used, cast = set(), {}
    for room, hoods in HOODS.items():
        pick = []
        for h in hoods:
            k = 0
            for p in sorted((p for p in P if p.get("neighborhood") == h and p.get("image")), key=lambda p: p["n"]):
                f = p["image"].split("/assets/")[-1]
                if p["n"] in used or not os.path.exists(os.path.join(SITE_REPO, "assets", f)): continue
                if len(pick) >= N_PER or k >= 3: break
                used.add(p["n"]); k += 1; pick.append({"n": p["n"], "t": p["title"], "h": p["neighborhood"], "f": os.path.basename(f)})
                clone(os.path.join(SITE_REPO, "assets", f), os.path.join(A, "art", os.path.basename(f)))
        cast[room] = pick
    open(os.path.join(A, "data.js"), "w").write("window.EGG_N=30;\nwindow.CAST=" + json.dumps(cast, ensure_ascii=False, separators=(",", ":")) + ";\n")
    S = os.path.join(SITE_REPO, "assets", "museum")
    for s in ["asphalt", "terrazzo", "concrete", "marble", "planks"]:
        for k in "cnr": clone(os.path.join(S, "surfaces", f"{s}_{k}.jpg"), os.path.join(A, "surf", f"{s}_{k}.jpg"))
    for k in ("day", "golden"): clone(os.path.join(S, "hdri", k + ".hdr"), os.path.join(A, "env", k + ".hdr"))
    for n in GLB_ONLOC:
        src = os.path.join(ONLOC, "glb_pass", n + ".glb"); dz = os.path.join(ONLOC, "glb_draco", n + ".glb")
        if not os.path.exists(src): print("MISSING model", n); continue
        clone(dz if os.path.exists(dz) and os.path.getmtime(dz) >= os.path.getmtime(src) else src, os.path.join(A, "glb", n + ".glb"))
    HERO = os.path.join(ROOT, 'work', 'glb_pass')   # the Tripo heroes, through _build/cast_pass.py
    for f in (os.listdir(HERO) if os.path.isdir(HERO) else []):
        if f.endswith('.glb'): clone(os.path.join(HERO, f), os.path.join(A, 'glb', f))
    for n in GLB_MARKS: clone(os.path.join(MARKS, n + ".glb"), os.path.join(A, "glb", n + ".glb"))
    for n in GLB_MUSEUM: clone(os.path.join(S, "props", n + ".glb"), os.path.join(A, "glb", n + ".glb"))
    for f in ("draco_decoder.wasm", "draco_wasm_wrapper.js", "draco_decoder.js"):
        clone(os.path.join(MUSEUM, "node_modules", "three", "examples", "jsm", "libs", "draco", "gltf", f), os.path.join(A, "draco", f))
    clone(os.path.join(SITE_REPO, "assets", "brand", "logos", "n3w-10.png"), os.path.join(A, "logo.png"))
    for f in os.listdir(os.path.join(HERE, "fonts")): clone(os.path.join(HERE, "fonts", f), os.path.join(A, "fonts", f))   # his faces travel with the page
    print("art:", {k: len(v) for k, v in cast.items()})

def bundle():
    # the stills the n3wyorkers.com page shows under the walk (build_galleries.py reads them from site/shots)
    os.makedirs(os.path.join(OUT, "shots"), exist_ok=True)
    for n in ("token_a", "automat_a", "penn_a", "club_a", "checker_a", "payphone_a", "elephant_a", "mail_a", "sandwich_a", "departures_c"):
        clone(os.path.join(ROOT, "shots", n + ".jpg"), os.path.join(OUT, "shots", n + ".jpg"))
    env = dict(os.environ, NODE_PATH=os.path.join(MUSEUM, "node_modules"))
    r = subprocess.run([os.path.join(MUSEUM, "node_modules", ".bin", "esbuild"), os.path.join(HERE, "src", "main.js"), "--bundle", "--format=esm", "--minify", "--target=es2022",
                        f"--outfile={os.path.join(A, 'gallery.js')}", "--log-level=warning"], env=env)
    if r.returncode: sys.exit("esbuild failed")
    html = open(os.path.join(HERE, "shell.html")).read().replace("@@V@@", time.strftime("%Y%m%d%H%M%S"))
    bad = re.findall(r"[–—→]", html + open(os.path.join(HERE, "src", "chambers.js")).read())
    if bad: sys.exit(f"house rule: dashes or arrows in the page: {bad}")
    open(os.path.join(OUT, "index.html"), "w").write(html)
    print("bundle:", os.path.getsize(os.path.join(A, "gallery.js")) // 1024, "KB")

if __name__ == "__main__":
    if "--js" not in sys.argv: assets()
    bundle()
