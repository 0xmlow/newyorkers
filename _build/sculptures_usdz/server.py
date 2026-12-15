import http.server, os, sys, json, urllib.parse
SITE = sys.argv[1]; OUT = sys.argv[2]; os.makedirs(OUT, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__))
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        p = urllib.parse.urlparse(path).path
        if p.startswith('/conv/'): return os.path.join(HERE, p[6:])
        return os.path.join(SITE, p.lstrip('/'))
    def do_POST(self):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        n = int(self.headers['Content-Length']); b = self.rfile.read(n)
        if 'log' in q: open(os.path.join(OUT, '_log.txt'), 'a').write(b.decode() + '\n')
        else: open(os.path.join(OUT, q['id'][0] + '.usdz'), 'wb').write(b)
        self.send_response(200); self.end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', 4186), H).serve_forever()
