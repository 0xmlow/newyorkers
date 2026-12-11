"""Write 1k copies of every texture in tex/ to tex/1k/ for the phone tier (core.js BB.LITE)."""
import os
from PIL import Image
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tex'); out = os.path.join(root, '1k'); os.makedirs(out, exist_ok=True)
for f in sorted(os.listdir(root)):
    if not f.endswith('.jpg'): continue
    im = Image.open(os.path.join(root, f)); im.load()
    if im.size[0] > 1024: im = im.resize((1024, 1024 * im.size[1] // im.size[0]), Image.LANCZOS)
    im.convert('RGB').save(os.path.join(out, f), quality=85)
print('ok')
