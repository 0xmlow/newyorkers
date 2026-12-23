"""smooth_stone.py [--write]: swaps three rough Poly Haven scans that had been copied into many rooms under many names
(white_sandstone_blocks_02, crumbling rubble; large_sandstone_blocks, a cornice that tiles as stripes; granite_wall, which
reads as logs) for the cut ashlar sandstone_blocks_08 (CC0, from the bethesda set), keeping each file's mean colour and size.
Round 7 audit, 2026-12-23. Originals are in git before that commit."""
import glob, os, sys
import numpy as np
from PIL import Image
T = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/museum/tex/')
REF = {'white': 'morgan/white_sandstone_blocks_02_c.webp', 'large': 'radiocity/large_sandstone_blocks_c.webp', 'logs': 'moma/granite_wall_c.webp'}
KEEP = {'castleclinton/seawall', 'highbridge/granite_wall', 'seaport/granite_wall', 'oceanlife/granite_wall', 'brooklyn/granite_wall', 'goldvault/lime', 'bronxmuseum/cast'}
def sig(p):
    a = np.asarray(Image.open(p).convert('L').resize((48, 48), Image.BOX), float); a -= a.mean(); return a / (np.linalg.norm(a) + 1e-6)
R = {k: sig(T + v) for k, v in REF.items()}
src = {c: Image.open(T + f'bethesda/sandstone_blocks_08_{c}.jpg').convert('RGB') for c in 'cnr'}
hit = []
for p in sorted(glob.glob(T + '*/*_c.*') + glob.glob(T + '*/*_c_s.*')):
    s = sig(p); k, v = max(((k, float((s * r).sum())) for k, r in R.items()), key=lambda t: t[1])
    if v > 0.9: hit.append((os.path.relpath(p, T), k, v))
for rel, k, v in hit:
    stem, ext = os.path.splitext(rel); low = stem.endswith('_c_s'); base = stem[:-4] if low else stem[:-2]
    if base in KEEP: print('keep', rel); continue
    print(k, rel, round(v, 2))
    if '--write' not in sys.argv: continue
    for c in 'cnr':
        f = T + base + '_' + c + ('_s' if low else '') + ext
        if not os.path.exists(f): print('  no', f[len(T):]); continue
        old = Image.open(f); im = src[c].resize(old.size, Image.LANCZOS)
        if c == 'c':
            a = np.asarray(im, float); m = np.asarray(old.convert('RGB'), float).reshape(-1, 3).mean(0)
            g = a.mean(2, keepdims=True) / a.mean(); tone = a / a.reshape(-1, 3).mean(0)
            im = Image.fromarray(np.clip((0.5 * g + 0.5 * tone) * m, 0, 255).astype('uint8'))
        im.save(f, quality=86)
