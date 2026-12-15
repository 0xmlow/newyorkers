# usdz (usda text, png) from three's exporter -> usdz holding one binary sculpt.usdc and jpeg textures
import sys, os, zipfile, tempfile, shutil, re
from PIL import Image
from pxr import Usd, UsdUtils, Sdf
src, dst = sys.argv[1], sys.argv[2]
t = tempfile.mkdtemp()
try:
    zipfile.ZipFile(src).extractall(t)
    usda = ''.join(open(os.path.join(r, f)).read() for r, _, fs in os.walk(t) for f in fs if f.endswith('.usda'))
    alpha = set(re.findall(r'/(Texture_\d+)_\w+\.outputs:a>', usda))   # textures whose alpha is wired to opacity
    for root, _, fs in os.walk(t):
        for f in fs:
            if f.endswith('.png'):
                if f.rsplit('_', 1)[0] in alpha: continue
                p = os.path.join(root, f); im = Image.open(p).convert('RGBA')
                im.convert('RGB').save(p[:-4] + '.jpg', quality=86); os.remove(p)
    jp = {os.path.relpath(os.path.join(r, f), t) for r, _, fs in os.walk(t) for f in fs if f.endswith('.jpg')}
    for root, _, fs in os.walk(t):
        for f in fs:
            if f.endswith('.usda'):
                p = os.path.join(root, f); s = open(p).read()
                s = re.sub(r'textures/([^@]+?)\.png', lambda m: 'textures/' + m.group(1) + ('.jpg' if 'textures/' + m.group(1) + '.jpg' in jp else '.png'), s)
                open(p, 'w').write(s)
    stage = Usd.Stage.Open(os.path.join(t, 'model.usda'))
    flat = stage.Flatten(); out = os.path.join(t, 'sculpt.usdc'); flat.Export(out)
    lay = Sdf.Layer.FindOrOpen(out)
    if not lay.defaultPrim: lay.defaultPrim = 'Root'; lay.Save()
    if os.path.exists(dst): os.remove(dst)
    ok = UsdUtils.CreateNewUsdzPackage(Sdf.AssetPath(out), dst)
    print(os.path.basename(dst), ok, os.path.getsize(dst))
finally:
    shutil.rmtree(t)

os.remove(src)
