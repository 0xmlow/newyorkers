"""Download Poly Haven CC0 glTF models at 1k into assets/models/<id>/ and record provenance."""
import json, os, sys, urllib.request
UA = {'User-Agent': 'seaport-scene-build/1.0'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers=UA))
def save(u, p):
    open(p, 'wb').write(get(u).read())
IDS = sys.argv[1:]
root = os.path.join(os.path.dirname(__file__), '..', 'assets', 'models')
prov = {}
pf = os.path.join(root, 'PROVENANCE.json')
if os.path.exists(pf): prov = json.load(open(pf))
for mid in IDS:
    info = json.load(get('https://api.polyhaven.com/info/' + mid))
    files = json.load(get('https://api.polyhaven.com/files/' + mid))
    g = files['gltf']['1k']['gltf']
    d = os.path.join(root, mid); os.makedirs(d, exist_ok=True)
    save(g['url'], os.path.join(d, mid + '.gltf'))
    n = 0
    for rel, f in g['include'].items():
        p = os.path.join(d, rel); os.makedirs(os.path.dirname(p), exist_ok=True)
        if not os.path.exists(p): save(f['url'], p)
        n += f['size']
    prov[mid] = {'name': info.get('name'), 'authors': list(info.get('authors', {}).keys()), 'licence': 'CC0', 'source': 'https://polyhaven.com/a/' + mid, 'bytes': n}
    print(mid, round(n / 1e6, 2), 'MB', prov[mid]['authors'])
json.dump(prov, open(pf, 'w'), indent=1)
