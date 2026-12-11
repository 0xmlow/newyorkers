"""Download Poly Haven CC0 texture sets as <id>_diff.jpg, <id>_nor.jpg (OpenGL), <id>_arm.jpg into tex/.
usage: python3 tools/get_textures.py 2k id [id ...]   (overwrites the 1k files of the same id)"""
import json, os, sys, urllib.request
UA = {'User-Agent': 'seaport-scene-build/1.0'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers=UA))
res, ids = sys.argv[1], sys.argv[2:]
root = os.path.join(os.path.dirname(__file__), '..', 'tex')
prov_f = os.path.join(root, 'PROVENANCE.json')
prov = json.load(open(prov_f)) if os.path.exists(prov_f) else {}
for tid in ids:
    f = json.load(get('https://api.polyhaven.com/files/' + tid))
    info = json.load(get('https://api.polyhaven.com/info/' + tid))
    for key, out in (('Diffuse', 'diff'), ('nor_gl', 'nor'), ('arm', 'arm')):
        u = f[key][res]['jpg']['url']
        open(os.path.join(root, '%s_%s.jpg' % (tid, out)), 'wb').write(get(u).read())
    prov[tid] = {'res': res, 'authors': list(info.get('authors', {}).keys()), 'size_m': [d / 1000 for d in info.get('dimensions', [])], 'licence': 'CC0', 'source': 'https://polyhaven.com/a/' + tid}
    print(tid, res, prov[tid]['authors'], prov[tid]['size_m'])
json.dump(prov, open(prov_f, 'w'), indent=1)
