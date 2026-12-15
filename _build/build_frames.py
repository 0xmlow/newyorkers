#!/usr/bin/env python3
"""Printed frames for /wall and AR: bring what the print sizes work has made so far into the site.

Source: NEW YORKERS BY MLOW/PRINT SIZES 2026-12-14/ (its own git, still growing). A printed frame is printed on the
sheet with the art, so every shop size (4:5, 3:4, 2:3) shows the whole 16:9 painting with nothing cut. Four kinds:

  slice   u01..u12 illusions, n01..n14 NYC: one frame image around a magenta window, generated at 3:2. Any piece goes in.
          At another sheet shape it is stretched band by band (compose.fit: the borders keep their share, the window
          stays exactly 16:9), which is a nine slice, so the page and the AR function can both draw it from one PNG.
  elem    e<n>: the same, but made from things inside one piece; offered on that piece only.
  mould   m01..m20 premium mouldings: one length of moulding (premium/strips), mitred round a museum mat (frame.py).
  pop     k<n>: things climbing out of one piece over its frame, a finished 3:2 face, so 2:3 sheets only.

Writes assets/frames/: <id>.png (slice and elem, RGBA, the window and any keyed hole transparent, 1600 wide),
<id>.jpg (mould strips, outer edge on top; pop faces 2048 wide), t/<id>.webp thumbs, frames.json (the catalogue)
and pieces.json (three suggestions of each kind per piece, from creative_frames.json and premium_frames.json).
Rerun it whenever the print sizes folder grows; it skips nothing silently and says what it found.
"""
import json, os, sys
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.dirname(HERE)
SRC = os.path.join(os.path.dirname(SITE), "PRINT SIZES 2026-12-14")
OUT = os.path.join(SITE, "assets", "frames"); os.makedirs(os.path.join(OUT, "t"), exist_ok=True)
if not os.path.isdir(SRC):
    sys.exit("print sizes folder missing; the last assets/frames stands")
sys.path.insert(0, SRC); sys.path.insert(0, os.path.join(SRC, "premium"))
from compose import magenta_mask, window_rect, window_only   # noqa: E402
from frame import load_strip                                  # noqa: E402

cat = json.load(open(os.path.join(SRC, "creative", "catalog.json")))
mould = json.load(open(os.path.join(SRC, "premium", "mouldings.json")))["mouldings"]
RAW = os.path.join(SRC, "creative", "raw2x")
IRREGULAR = {"u04", "u05", "u12", "n12", "n02"}     # torn, holed or rounded windows (build.py)
W = 1600

def key_frame(fid):
    """RGBA frame: transparent where the art shows. Same key and despill as compose.compose."""
    from scipy.ndimage import grey_dilation, maximum_filter
    im = Image.open(os.path.join(RAW, fid + ".png")).convert("RGB")
    im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
    m = magenta_mask(im)
    if fid in IRREGULAR:
        m = np.clip(grey_dilation(m, size=(5, 5)) * 1.6, 0, 1)
        ys, xs = np.where(m > 0.3); rect = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    else:
        m = window_only(m); rect = window_rect(m)
        m[rect[1]:rect[3], rect[0]:rect[2]] = 1.0
    f = np.asarray(im).astype(np.float32)
    near = maximum_filter((m > 0.05).astype(np.float32), size=max(3, int(0.04 * W)))
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    spill = np.clip((np.minimum(r, b) - g - 25) / 50, 0, 1) * near
    lum = (0.3 * r + 0.55 * g + 0.15 * b)[..., None]
    f = f * (1 - spill[..., None]) + lum * spill[..., None]
    rgba = np.dstack([f, (1 - m) * 255]).clip(0, 255).astype(np.uint8)
    out = Image.fromarray(rgba)
    out.save(os.path.join(OUT, fid + ".png"), optimize=True)          # for the AR function (USDZ takes png or jpg)
    out.save(os.path.join(OUT, fid + ".webp"), quality=86)            # for the page, a tenth the size
    th = out.copy(); th.thumbnail((160, 160)); th.save(os.path.join(OUT, "t", fid + ".webp"), quality=80)
    x0, y0, x1, y1 = [int(v) for v in rect]
    return {"w": out.width, "h": out.height, "r": [round(x0 / out.width, 5), round(y0 / out.height, 5), round(x1 / out.width, 5), round(y1 / out.height, 5)], "irr": fid in IRREGULAR}

frames = {"slice": [], "elem": {}, "mould": [], "pop": {}}
for u in cat["universal"]:
    if os.path.exists(os.path.join(RAW, u["id"] + ".png")):
        frames["slice"].append(dict(id=u["id"], name=u["name"], fam=u["fam"], **key_frame(u["id"])))
for e in cat["elements"]:
    if os.path.exists(os.path.join(RAW, e["id"] + ".png")):
        frames["elem"].setdefault(str(e["n"]), []).append(dict(id=e["id"], name=e["name"], fam="piece", **key_frame(e["id"])))
for m in mould:
    p = os.path.join(SRC, "premium", "strips", m["id"] + ".png")
    if not os.path.exists(p): continue
    a = load_strip(m["id"])
    im = Image.fromarray(a.clip(0, 255).astype(np.uint8)); im = im.resize((round(im.width * 256 / im.height), 256), Image.LANCZOS)
    im.save(os.path.join(OUT, m["id"] + ".jpg"), quality=86)
    th = im.crop((0, 0, min(im.width, 512), 256)); th.thumbnail((160, 80)); th.save(os.path.join(OUT, "t", m["id"] + ".webp"), quality=80)
    frames["mould"].append({"id": m["id"], "name": m["name"], "tone": m["tone"], "len": round(im.width / im.height, 4)})
PRINT = os.path.join(SRC, "creative", "PRINT")
for k in cat["pops"]:
    p = os.path.join(PRINT, f"{k['id']}_{k['n']}_30x20.jpg")
    if not os.path.exists(p): continue
    im = Image.open(p).convert("RGB"); im.thumbnail((2048, 2048)); im.save(os.path.join(OUT, k["id"] + ".jpg"), quality=88)
    th = im.copy(); th.thumbnail((160, 160)); th.save(os.path.join(OUT, "t", k["id"] + ".webp"), quality=80)
    frames["pop"][str(k["n"])] = {"id": k["id"], "name": k["name"]}
json.dump(frames, open(os.path.join(OUT, "frames.json"), "w"), separators=(",", ":"))

# three of each per piece: "n05,u01,u07|m01w,m03w,m13w" (mat: w white, c cream, b black, k charcoal; f float)
MAT = {"white": "w", "cream": "c", "black": "b", "charcoal": "k"}
cf = json.load(open(os.path.join(SRC, "creative", "creative_frames.json")))
pf = json.load(open(os.path.join(SRC, "premium", "premium_frames.json")))["pieces"]
have = {f["id"] for f in frames["slice"]}
pieces = {}
for n in set(cf) | set(pf):
    a = ",".join(x for x in cf.get(n, []) if x in have)
    ms = list(dict.fromkeys(x[0] + MAT.get(x[1], "w") + ("f" if x[2] == "float" else "") for x in pf.get(n, [])))
    for fill in ("m01w", "m02w", "m04w"):          # premium_frames.json repeats a moulding for ~1,400 pieces: keep three
        if len(ms) >= 3: break
        if not any(m[:3] == fill[:3] for m in ms): ms.append(fill)
    b = ",".join(ms)
    pieces[n] = a + "|" + b
json.dump(pieces, open(os.path.join(OUT, "pieces.json"), "w"), separators=(",", ":"))
print(f"frames: {len(frames['slice'])} slice, {sum(len(v) for v in frames['elem'].values())} piece frames, "
      f"{len(frames['mould'])} mouldings, {len(frames['pop'])} pop outs; suggestions for {len(pieces)} pieces")
