from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
import json, time, threading, re
root=Path(__file__).resolve().parent
assets=root.parent/'NEW YORKERS SITE/assets'
port=assets/'seaport'
rig=assets/'museum/rig'
cast=sorted(p.stem[4:] for p in rig.glob('rig_*.glb'))
def bundle():
    return '\n'.join(f.read_text() for f in sorted((root/'src').glob('*.js')))
players={}
lock=threading.Lock()

class Game(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def reply(self,data,mime):
        buf=data.encode()
        self.send_response(200)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(buf)))
        self.end_headers()
        self.wfile.write(buf)
    def do_GET(self):
        u=urlsplit(self.path)
        if u.path=='/':
            html=(port/'index.html').read_text()
            extra='<link rel="stylesheet" href="/game.css"><script src="/game.js"></script>'
            return self.reply(html.replace('</body>',extra+'</body>'),'text/html;charset=utf-8')
        if u.path=='/wall':
            html=(assets.parent/'nyse/index.html').read_text()
            extra='<link rel="stylesheet" href="/game.css"><script src="/game.js"></script>'
            return self.reply(html.replace('<head>','<head><base href="/nyse/">',1).replace('</body>',extra+'</body>'),'text/html;charset=utf-8')
        if u.path in ('/levels','/level'):
            if u.path=='/levels':
                html='<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>City Pass</title></head><body><script src="/rooms.js"></script></body></html>'
            else:
                html=(assets.parent/'museum.html').read_text()
            extra='<link rel="stylesheet" href="/levels.css"><script src="/levels.js"></script>'
            return self.reply(html.replace('</body>',extra+'</body>'),'text/html;charset=utf-8')
        if u.path=='/game.js':
            return self.reply(bundle(),'text/javascript;charset=utf-8')
        if u.path=='/sync':
            q=parse_qs(u.query)
            try:
                key=q['id'][0]
                x,y,z,a=[float(q[k][0]) for k in 'xyza']
                c=q['c'][0]
                if not (re.fullmatch('[a-f0-9-]{36}',key) and -256<=x<=256 and -288<=z<=224 and -5<=y<=160 and abs(a)<10 and c in cast): raise ValueError
            except (KeyError,ValueError): return self.send_error(400)
            with lock:
                now=time.monotonic()
                for k in list(players):
                    if now-players[k][0]>3: del players[k]
                players[key]=(now,x,y,z,a,c)
                data=json.dumps({k:v[1:] for k,v in players.items() if k!=key})
            return self.reply(data,'application/json')
        super().do_GET()
    def translate_path(self,path):
        name=urlsplit(path).path.lstrip('/')
        if name=='game.css': return str(root/'src'/name)
        if name in ('levels.js','levels.css'): return str(root/name)
        if name.startswith('fonts/') and re.fullmatch(r'fonts/[\w.-]+',name): return str(root/name)
        if name.startswith('nyse/') and re.fullmatch(r'nyse/(js|data|materials|models|assets)/[\w./-]+',name) and '..' not in name: return str(assets.parent/name)
        if name.startswith('assets/'):
            p=(assets.parent/name).resolve()
            if (p.is_relative_to(assets) and p.is_file() and
                (name.split('/')[1] in ('museum','atlas','brand','gardens','honoraries','t','tlc') or
                 name in ('assets/config.js','assets/data.js','assets/rooms.js','assets/prints.js','assets/keystone_prints.js','assets/piece_prints.js','assets/eggs.js','assets/mint.js'))):
                return str(p)
            # The Seaport page asks for its own assets/ (models, eggs, firefly, fonts) by relative path.
            p=(port/name).resolve()
            return str(p if p.is_relative_to(port) and p.is_file() else root/'missing')
        if name=='rooms.js': return str(assets/name)
        if name in ['rig_'+c+'.glb' for c in cast]: return str(rig/name)
        p=(port/name).resolve()
        return str(p if p.is_relative_to(port) and p.is_file() else root/'missing')
if __name__=='__main__':
    ThreadingHTTPServer(('127.0.0.1',8765),Game).serve_forever()
