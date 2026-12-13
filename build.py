"""Generate portable solo and static site editions without writing to the website."""
from server import root,assets,port,rig,cast
import re,json,base64,mimetypes
out=root/'dist'
site=out/'site'/'online'
solo=out/'Play'
for d in (site,solo):d.mkdir(exist_ok=True,parents=True)
def data(p):
    return 'data:'+(mimetypes.guess_type(p.name)[0] or 'application/octet-stream')+';base64,'+base64.b64encode(p.read_bytes()).decode()
def js(x):return json.dumps(x,ensure_ascii=False).replace('</','<\\/')
def read(name):return (root/name).read_text()
def inject(html,base,mode):
    return html.replace('<head>',f'<head><base href="{base}"><script>window.NYO_MODE="{mode}"</script>',1)
rooms=json.JSONDecoder().raw_decode((assets/'rooms.js').read_text().split('=',1)[1].lstrip())[0]
catalog=[{k:r[k] for k in ('name','id','area','mood')} for r in rooms]
for r in catalog:r['img']='/assets/museum/rooms/'+r['id']+'.jpg'
quiz=read('quiz.html')
(site/'quiz.html').write_text(quiz.replace('Pier-16.html','/online/').replace('ROOM_DATA',js(catalog)))
for r in catalog:r['img']=data(assets.parent/r['img'][1:])
(solo/'City-Quiz.html').write_text(quiz.replace('ROOM_DATA',js(catalog)))
for f in ['game.js','game.css','levels.js','levels.css']:(site/f).write_text(read(f))
pier=(port/'index.html').read_text()
extras='<link rel="stylesheet" href="/online/game.css"><script src="/assets/rooms.js"></script><script>window.cast='+js(cast)+'</script><script src="/online/game.js"></script>'
(site/'index.html').write_text(inject(pier,'/assets/seaport/','site').replace('</body>',extras+'</body>'))
level=(assets.parent/'museum.html').read_text()
maphtml='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>City Pass</title></head><body><script src="/assets/rooms.js"></script></body></html>'
for name,html in [('level',level),('levels',maphtml)]:
    page=inject(html,'/','site').replace('</body>','<link rel="stylesheet" href="/online/levels.css"><script src="/online/levels.js"></script></body>')
    assert 'NYO_MODE' in page
    (site/(name+'.html')).write_text(page)
# Portable mode embeds small textures and character rigs. Skip optional street furniture.
files={}
for folder in ['tex/1k','assets/firefly','assets/eggs']:
    for p in (port/folder).iterdir():
        if p.suffix.lower() in ('.jpg','.png','.webp','.jpeg'):files[str(p.relative_to(port))]=data(p)
files['tex/water_normals.jpg']=data(port/'tex/water_normals.jpg')
for c in cast:files['/rig_'+c+'.glb']=data(rig/('rig_'+c+'.glb'))
def inline(m):
    name=m[1].split('?')[0]
    if name=='js/props.js':return ''
    code=(port/name).read_text()
    if name=='js/core.js':code=code.replace("tierQ = q.get('tier')","tierQ = 'lite'")
    if name=='js/mlow.js':code=code.replace('im.src = p.img','im.src = embedded[p.img]')
    if name=='js/three.bundle.js':code+='\nTHREE.DefaultLoadingManager.setURLModifier(u=>embedded[u]||u);'
    return '<script>'+code.replace('</script','<\\/script')+'\n</script>'
html=re.sub(r'<script src="([^"]+)"[^>]*></script>',inline,pier)
for p in (port/'assets/fonts').iterdir():
    if p.is_file() and p.name in html:html=html.replace('url(assets/fonts/'+p.name+')','url('+data(p)+')')
pre='<meta charset="utf-8"><script>window.NYO_MODE="offline";window.cast='+js(cast)+';window.NY_ROOMS='+js([dict(id=r['id'],name=r['name']) for r in rooms])+';const embedded='+js(files)+'</script>'
html=html.replace('<meta charset="utf-8" />','').replace('<head>','<head>'+pre,1).replace('</body>','<style>'+read('game.css')+'</style><script>'+read('game.js')+'</script></body>')
assert 'const embedded=' in html and '<script src=' not in html
(solo/'Pier-16.html').write_text(html)
print(len(rooms),'rooms,',len(files),'embedded assets')
