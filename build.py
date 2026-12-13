"""Build the static editions. Writes only into dist/. Nothing here touches the website.

dist/site/online/   the edition for n3wyorkers.com/online/. It shares the site's own Seaport scene, museum rigs and
                    room renders by absolute path, so it is a few hundred KB and only works on the site (or server.py).
dist/Play/City-Quiz.html   the quiz as one self contained file.
"""
from server import root, assets, port, bundle
import json, base64, mimetypes, hashlib

out = root / 'dist'; site = out / 'site' / 'online'; solo = out / 'Play'
for d in (site, solo): d.mkdir(exist_ok=True, parents=True)
def data(p): return 'data:' + (mimetypes.guess_type(p.name)[0] or 'application/octet-stream') + ';base64,' + base64.b64encode(p.read_bytes()).decode()
def js(x): return json.dumps(x, ensure_ascii=False).replace('</', '<\\/')
def read(name): return (root / name).read_text()
def inject(html, base, extra=''):
    # the base tag goes first; everything else waits for the end of the head so the charset stays in the first kilobyte
    return html.replace('<head>', f'<head><base href="{base}"><script>window.NYO_MODE="site"</script>', 1).replace('</head>', extra + '</head>', 1)

game = bundle()
ver = hashlib.sha1((game + read('src/game.css')).encode()).hexdigest()[:10]
(site / 'game.js').write_text(game)
(site / 'game.css').write_text(read('src/game.css'))
for f in ('levels.js', 'levels.css'): (site / f).write_text(read(f))
(site / 'fonts').mkdir(exist_ok=True)
for f in (root / 'fonts').iterdir(): (site / 'fonts' / f.name).write_bytes(f.read_bytes())

# the game page is the Seaport page itself with the game layer added; the base tag keeps the scene's own relative paths
URL = 'https://n3wyorkers.com/online/'
TITLE = 'N3W YORKERS ONLINE · South Street Seaport · a game by MLow'
DESC = ('Walk South Street Seaport as a New Yorker. Five jobs, a pocket of subway tokens, sixteen pieces of art and '
        'eleven City Pass stamps in the old port of New York. Free in your browser, by MLow.')
head = (f'<link rel="canonical" href="{URL}"><meta name="description" content="{DESC}">'
        f'<meta property="og:title" content="{TITLE}"><meta property="og:description" content="{DESC}">'
        f'<meta property="og:image" content="https://n3wyorkers.com/assets/seaport/poster.jpg"><meta property="og:url" content="{URL}">'
        '<meta name="twitter:card" content="summary_large_image">')
pier = (port / 'index.html').read_text()
import re
pier = re.sub(r'<title>.*?</title>', f'<title>{TITLE}</title>', pier, 1, flags=re.S)
pier = re.sub(r'<meta (?:name|property)="(?:description|og:[a-z:_]+|twitter:[a-z:_]+)"[^>]*>\s*', '', pier)
pier = re.sub(r'<link rel="canonical"[^>]*>\s*', '', pier)
extras = f'<link rel="stylesheet" href="/online/game.css?v={ver}"><script src="/online/game.js?v={ver}"></script>'
page = inject(pier, '/assets/seaport/', head).replace('</body>', extras + '</body>')
assert 'NYO_MODE' in page and '/online/game.js' in page
(site / 'index.html').write_text(page)

# City Pass: the room list, and the museum page with the hunt panel on top
level = (assets.parent / 'museum.html').read_text()
maphtml = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CITY PASS · N3W YORKERS ONLINE</title></head><body><script src="/assets/rooms.js"></script></body></html>'
for name, html in (('level', level), ('levels', maphtml)):
    page = inject(html, '/').replace('</body>', f'<link rel="stylesheet" href="/online/levels.css?v={ver}"><script src="/online/levels.js?v={ver}"></script></body>')
    assert 'NYO_MODE' in page
    (site / (name + '.html')).write_text(page)

rooms = json.JSONDecoder().raw_decode((assets / 'rooms.js').read_text().split('=', 1)[1].lstrip())[0]
catalog = [{k: r[k] for k in ('name', 'id', 'area', 'mood')} for r in rooms]
for r in catalog: r['img'] = '/assets/museum/rooms/' + r['id'] + '.jpg'
quiz = read('quiz.html')
(site / 'quiz.html').write_text(quiz.replace('Pier-16.html', '/online/').replace('ROOM_DATA', js(catalog)))
for r in catalog: r['img'] = data(assets.parent / r['img'][1:])
(solo / 'City-Quiz.html').write_text(quiz.replace('<a href="Pier-16.html">Play the Seaport</a>', '<a href="https://n3wyorkers.com/online/">Play the Seaport</a>').replace('ROOM_DATA', js(catalog)))
print(len(rooms), 'rooms, game', len(game) // 1024, 'KB, version', ver)
