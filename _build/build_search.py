#!/usr/bin/env python3
"""SEARCH AND EXPLORE (2026-12-13): the site's discoverability layer.

Writes three things:
  api/search.json         every place to go (pages, galleries, games, tools), the 183 museum rooms, the honorees,
                          the reading room stories and the films. Small; the search box loads it on first open.
  api/search-pieces.json  every New Yorker in the census as a compact row [id, n, title, family, borough, place, thumb].
                          Loaded alongside, after the core file, so typing never waits on it.
  explore.html            /explore, every stop on one page grouped the way the nav MORE board is, plus the full search.
                          Static HTML, so crawlers get one page that links every destination, room, story and film.

The groups come from `const GROUPS=` in assets/site.js, so the nav board, the search and /explore never disagree.
A page the groups do not name still gets indexed (under MORE) from its own <title> and meta description.
Run after build_honoraries.py and the room and article builders, before build_seo.py (which lists /explore).
"""
import json, os, re, html, glob
from page_shell import shell, cfg, esc, no_dash

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
C = cfg()
URL = C["siteUrl"]
API = os.path.join(SITE, "api")

def rel(u):
    """Absolute site url to a root relative path (the search box prefixes BASE)."""
    if not isinstance(u, str): return ""
    u = u.split("?")[0]
    if u.startswith(URL + "/"): return u[len(URL) + 1:]
    if u.startswith("/"): return u[1:]
    return u

# ---------- the groups and labels, read from site.js ----------
SJ = open(os.path.join(SITE, "assets", "site.js"), encoding="utf-8").read()
GROUPS = json.loads(re.search(r"const GROUPS=(\{.*?\});", SJ).group(1))
NAVLBL = {h: t for h, t in re.findall(r'\["([^"]+)","([^"]+)"', re.search(r"const NAV = \[(.*?)\];", SJ).group(1))}
GROUP_OF = {k: g for g, ks in GROUPS.items() for k in ks}
GROUP_BLURB = {
    "WALK IN": "Walkable 3D galleries and museums of New York, free in the browser.",
    "PLAY": "Games, a quiz and toys made from the census.",
    "THE ART": "The New Yorkers themselves: every record, the atlas, the 1/1s and the honorees.",
    "MAKE": "MLow's art tools, free in the browser. Files never leave your machine.",
    "COLLECT": "Who holds the city, and every print.",
    "READ AND WATCH": "Sourced New York history, the films and the press room.",
    "MORE": "Everything else on the line.",
}
ORDER = ["WALK IN", "PLAY", "THE ART", "MAKE", "COLLECT", "READ AND WATCH", "MORE"]

# pages that are variants, utilities or eggs: never a search result
SKIP = re.compile(r"^(museum\.[a-z0-9]+|garyvee-v1|shift-walk|tv|wall|profile|whitelist|roll|pigeon|survey|links|404|index|explore|live|new-rooms|vault|shipping)$")

def meta(path):
    s = open(path, encoding="utf-8", errors="ignore").read(60000)
    g = lambda pat: (re.search(pat, s, re.S) or [None, ""])[1]
    t = html.unescape(g(r"<title>(.*?)</title>")).strip()
    d = html.unescape(g(r'<meta name="description" content="([^"]*)"')).strip()
    im = html.unescape(g(r'<meta property="og:image" content="([^"]*)"')).strip()
    kw = html.unescape(g(r'<meta name="keywords" content="([^"]*)"')).strip()
    return t, d, im, kw

def short(t):
    """'SOUTH STREET SEAPORT · the old port ... · by MLow' to its name; 'NEW YORKERS · The Atlas' to 'The Atlas'."""
    parts = [x.strip() for x in re.split(r"\s+[·|]\s+", t) if x.strip()]
    if len(parts) > 1 and parts[0] in ("NEW YORKERS", "NEW YORKERS by MLow"): parts = parts[1:]
    return re.sub(r"\s*,?\s*(by MLow|NEW YORKERS by MLow)$", "", parts[0]).split(", ")[0] if parts else t

pages = []
cands = [(os.path.basename(p)[:-5], p) for p in glob.glob(os.path.join(SITE, "*.html"))]
cands += [(d + "/", os.path.join(SITE, d, "index.html")) for d in ("online", "ar", "nyse") if os.path.exists(os.path.join(SITE, d, "index.html"))]
EXTRA_KW = {  # words people type that the page's own copy does not use
    "museum": "3d museum virtual gallery rooms walk", "census": "art gallery all pieces records collection", "map": "atlas map neighborhoods boroughs where",
    "online/": "game play third person seaport skate jetpack", "arcade": "games play pinball", "honoraries": "honorary portraits people hall of fame",
    "printlab": "prints buy shop order", "collectors": "leaderboard holders board rank", "learn": "history articles reading room stories",
    "media": "films videos trailers screening room", "faq": "questions help what is", "counted": "quiz which new yorker are you resident card nominate",
    "stop": "subway station near me", "markup": "draw annotate paint", "moshlab": "glitch effects gif", "my": "wallet my collection gallery",
    "ar/": "augmented reality phone camera", "nyse/": "stock exchange wall street trading floor", "bridge": "brooklyn bridge dumbo",
}
NAME = {"census": "THE CENSUS", "map": "THE ATLAS", "counted": "GET COUNTED", "count": "THE COUNT", "faq": "THE FAQ", "press": "THE PRESS ROOM",
        "nyse/": "NEW YORK STOCK EXCHANGE", "mlowtar": "MLOWTAR SPEAKS", "light": "N3W YORK LIGHT", "shift": "THE UNSUPERVISED SHIFT", "learn": "THE READING ROOM",
        "media": "MEDIA, THE SCREENING ROOM", "arcade": "THE MLOW ARCADE", "keystone": "KEYSTONE 111", "honoraries": "THE HONORARIES", "brand": "BRAND", "night": "THE MARKS: ONE NIGHT IN THE CITY", "posters": "POSTERS, CARDS AND MEMES", "museum": "THE MUSEUM", "collectors": "THE COLLECTORS BOARD", "tools": "THE TOOLBOX", "stop": "YOUR STOP"}
DESC = {"nyse/": "The New York Stock Exchange trading floor, walkable in the browser: the posts, the big board and the bell, with a delayed real market feed, and ten giant sculptures of MLow art on the plaza. By MLow."}
for key, path in sorted(cands):
    k = key[:-1] if key.endswith("/") else key
    if SKIP.match(k): continue
    t, d, im, kw = meta(path)
    d = d or DESC.get(key, "")
    if not t or not d: continue
    if re.search(r'name="robots" content="noindex', open(path, encoding="utf-8", errors="ignore").read(8000)): continue
    name = NAVLBL.get(key) or NAVLBL.get(k) or ""
    full = NAME.get(key) or short(t)
    pages.append({"k": "page", "t": full, "s": no_dash(d)[:220], "u": key, "i": rel(im),
                  "g": GROUP_OF.get(key, "MORE"), "w": " ".join(x for x in (name, kw.replace(",", " "), EXTRA_KW.get(key, "")) if x)[:400]})
# the shop lives on its own domain
pages.append({"k": "page", "t": "PRINTS", "s": "Prints and originals by MLow, at the print shop.", "u": C["printsUrl"], "i": "", "g": "COLLECT", "w": "buy shop store print order"})
pg_order = {k: i for i, k in enumerate(k for g in ORDER for k in GROUPS.get(g, []))}
pages.sort(key=lambda p: (ORDER.index(p["g"]), pg_order.get(p["u"], 999), p["t"]))

rooms = json.load(open(os.path.join(API, "rooms.json"), encoding="utf-8"))
rooms_ix = [{"k": "room", "t": r["name"], "s": no_dash(r.get("description", ""))[:180], "u": "museum#room=" + r["id"], "p": rel(r.get("url")),
             "i": rel(r.get("image")), "g": r.get("area", ""), "w": " ".join([r.get("place") or "", r.get("mood") or "", " ".join(r.get("keywords") or [])])[:300]} for r in rooms]

H = json.load(open(os.path.join(HERE, "honoraries", "honoraries.json"), encoding="utf-8"))
cats = {c["code"]: c["name"] for c in H["cats"]}
hon_ix = [{"k": "hon", "t": h["name"], "s": no_dash((h.get("bio") or "").split(". ")[0])[:110], "u": "h/" + h["id"], "i": ("assets/honoraries/" + h["works"][0]["s"]) if h.get("works") else "",
           "g": cats.get(h.get("cat"), ""), "w": " ".join(x for x in [h.get("handle") or "", " ".join(w.get("title", "") for w in h.get("works", [])[:3])] if x)[:140]} for h in H["people"]]

arts = json.load(open(os.path.join(API, "articles.json"), encoding="utf-8"))
art_ix = [{"k": "story", "t": a["title"], "s": no_dash(a.get("summary", ""))[:200], "u": rel(a["url"]), "i": "", "g": a.get("kicker", ""), "w": " ".join(a.get("keywords") or [])[:300]} for a in arts]

films = json.load(open(os.path.join(HERE, "media.json"), encoding="utf-8"))["films"]
film_ix = [{"k": "film", "t": f["title"], "s": no_dash(f.get("blurb", ""))[:200], "u": "media#" + f["slug"], "i": f"assets/film/{f['slug']}/poster.jpg" if os.path.exists(os.path.join(SITE, "assets", "film", f["slug"], "poster.jpg")) else "",
            "g": f.get("kick", ""), "w": (f.get("label") or "")[:200]} for f in films]

# ---------- TOPICS (2026-12-13): what each piece, room and page is about, from _build/topics.py ----------
from topics import TOPICS, NAMES as TNAMES, topics_for
P = json.load(open(os.path.join(API, "pieces.json"), encoding="utf-8"))
ptop = {p["id"]: topics_for(p.get("title"), p.get("story"), p.get("location"), p.get("neighborhood"), p.get("set"), family=p.get("family")) for p in P}
for r in rooms_ix:
    ts = topics_for(r["t"], r["s"], r["w"]); r["w"] = (r["w"] + " " + " ".join(TNAMES[t] for t in ts)).strip()[:360]
for pg in pages:
    ts = topics_for(pg["t"], pg["s"], pg.get("w", "")); pg["w"] = (pg.get("w", "") + " " + " ".join(TNAMES[t] for t in ts)).strip()
def _thumb_of(p): return re.sub(r"^https?://[^/]+/", "", p.get("image") or "")
TP = {tid: [p for p in P if tid in ptop[p["id"]] and p.get("n") is not None and p.get("era") != 1] for tid, _, _ in TOPICS}
for tid in TP: TP[tid].sort(key=lambda p: (ptop[p["id"]].index(tid), p["n"]))   # strongest first, then by number
topic_ix = [{"k": "topic", "t": name, "s": f"{len(TP[tid]):,} New Yorkers about {name.lower()}", "u": "topics/" + tid, "i": _thumb_of(TP[tid][0]) if TP[tid] else "",
             "g": "SUBJECT", "w": " ".join(w.rstrip("*") for w in words)[:400]} for tid, name, words in TOPICS if TP[tid]]

core = {"built": __import__("datetime").date.today().isoformat(), "groups": ORDER, "groupBlurb": GROUP_BLURB,
        "pages": pages, "rooms": rooms_ix, "honorees": hon_ix, "stories": art_ix, "films": film_ix, "topics": topic_ix}
json.dump(core, open(os.path.join(API, "search.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

P = json.load(open(os.path.join(API, "pieces.json"), encoding="utf-8"))
def thumb(u):
    m = re.search(r"/assets/t/(h[0-9a-f]+)\.jpg", u or ""); return m.group(1) if m else ""
rows = [[p["id"], p["n"], p["title"], p.get("family") or "", p.get("borough") or "", p.get("neighborhood") or p.get("location") or "", thumb(p.get("image")), " ".join(ptop[p["id"]])] for p in P]
json.dump({"cols": ["id", "n", "title", "family", "borough", "place", "thumb", "topics"], "rows": rows}, open(os.path.join(API, "search-pieces.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

# ---------- /explore ----------
def card(p):
    href = p["u"] if p["u"].startswith("http") else p["u"]
    img = f'<img src="{esc(p["i"])}" alt="" loading="lazy" decoding="async">' if p["i"] else '<span class="ph" aria-hidden="true"></span>'
    return f'<a class="xc" href="{esc(href)}">{img}<span class="xt"><b>{esc(p["t"])}</b><small>{esc(p["s"])}</small></span></a>'

areas = {}
for r in rooms_ix: areas.setdefault(r["g"] or "NEW YORK", []).append(r)
sections = []
for g in ORDER:
    ps = [p for p in pages if p["g"] == g]
    if not ps: continue
    gid = re.sub(r"[^a-z]+", "-", g.lower()).strip("-")
    sections.append(f'<section class="xg" id="{gid}"><header><h2>{esc(g.title() if g != "MORE" else "More on the line")}</h2><p>{esc(GROUP_BLURB[g])}</p></header><div class="xgrid">{"".join(card(p) for p in ps)}</div></section>')
def room_link(r): return '<a href="' + esc(r["p"] or r["u"]) + '">' + esc(r["t"]) + "</a>"
room_html = "".join('<div class="xa"><h3>' + esc(a.title()) + "</h3>" + "".join(room_link(r) for r in rs) + "</div>" for a, rs in areas.items())
story_html = "".join(f'<a href="{esc(a["u"])}"><small>{esc(a["g"])}</small><b>{esc(a["t"])}</b></a>' for a in art_ix)
film_html = "".join(f'<a href="{esc(f["u"])}"><small>{esc(f["g"])}</small><b>{esc(f["t"])}</b></a>' for f in film_ix)
def gid(g): return re.sub(r"[^a-z]+", "-", g.lower()).strip("-")
jump = "".join('<a href="#' + gid(g) + '">' + esc(g) + "</a>" for g in ORDER if any(p["g"] == g for p in pages))

topic_html = "".join('<a href="' + esc(t["u"]) + '">' + ('<img src="' + esc(t["i"]) + '" alt="" loading="lazy" decoding="async">' if t["i"] else "") + "<b>" + esc(t["t"]) + "</b><small>" + f'{len(TP[t["u"][7:]]):,}' + "</small></a>" for t in topic_ix)
n_pieces, n_rooms, n_hon = len(rows), len(rooms_ix), len(hon_ix)
body = f"""<main class="explore-pg">
<section class="xhero">
  <p class="kicker">EXPLORE · EVERY STOP ON THE LINE</p>
  <h1>Find anything in NEW YORKERS</h1>
  <p class="lede">{len(pages)} places to go, {n_rooms} museum rooms, {n_pieces:,} New Yorkers, {n_hon:,} honorees, {len(art_ix)} stories and {len(film_ix)} films. Search them all, or browse by line.</p>
  <form class="xsearch" role="search" action="explore" method="get" onsubmit="return false">
    <label for="xq" class="sr">Search NEW YORKERS</label>
    <input id="xq" name="q" type="search" autocomplete="off" spellcheck="false" placeholder="Try: seaport, pizza rat, Harlem, No. 37, a person's name">
  </form>
  <div id="xres" aria-live="polite"></div>
  <nav class="xjump" aria-label="Jump to a line">{jump}<a href="#subjects">SUBJECTS</a><a href="#rooms">ROOMS</a><a href="#stories">STORIES</a><a href="#films">FILMS</a></nav>
</section>
{"".join(sections)}
<section class="xg" id="subjects"><header><h2>Browse by subject</h2><p>What the work is about, across every era: food, the subway, music, the harbor and more. Each subject is its own page.</p></header><div class="xsub">{topic_html}</div></section>
<section class="xg" id="rooms"><header><h2>The museum, room by room</h2><p>{n_rooms} walkable rooms of New York, by area. Each opens straight into the museum.</p></header><div class="xareas">{room_html}</div></section>
<section class="xg" id="stories"><header><h2>Stories from the reading room</h2><p>Sourced New York history behind the rooms.</p></header><div class="xlist">{story_html}</div></section>
<section class="xg" id="films"><header><h2>Films</h2><p>Every film and highlight, newest first, in the screening room.</p></header><div class="xlist">{film_html}</div></section>
<section class="xg"><header><h2>Every New Yorker</h2><p>{n_pieces:,} characters, each with a story and a place. Search above by name, number, family or neighborhood, or browse them whole.</p></header>
<p class="xbtns"><a class="btn" href="census">THE CENSUS</a> <a class="btn ghost" href="map">THE ATLAS</a> <a class="btn ghost" href="stop">YOUR STOP</a> <a class="btn ghost" href="honoraries">THE HONORARIES</a></p></section>
</main>"""

CSS = """
.explore-pg{max-width:1240px;margin:0 auto;padding:clamp(28px,5vw,64px) clamp(16px,4vw,40px) 40px;font-family:var(--sans)}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.xhero h1{font-family:var(--serif);font-weight:600;font-size:clamp(34px,5.4vw,68px);line-height:1.02;margin:14px 0 14px;letter-spacing:-.01em}
.xhero .lede{color:var(--slate);font-size:clamp(15px,1.3vw,18px);max-width:62ch;line-height:1.6;margin:0 0 22px}
.xsearch input{width:100%;font:500 clamp(17px,1.6vw,20px)/1.2 var(--sans);color:var(--cloud);background:#0B1119 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='22' height='22' fill='none' stroke='%238FA7AB' stroke-width='2'%3E%3Ccircle cx='9.5' cy='9.5' r='6.5'/%3E%3Cpath d='M14.5 14.5 20 20'/%3E%3C/svg%3E") no-repeat 18px 50%;border:1px solid rgba(236,232,221,.22);border-radius:12px;padding:18px 18px 18px 52px;outline:none;transition:border-color .2s,box-shadow .2s}
.xsearch input:focus{border-color:var(--cyan);box-shadow:0 0 0 4px rgba(97,201,226,.15)}
#xres:not(:empty){margin-top:14px}
.xjump{display:flex;flex-wrap:wrap;gap:8px;margin:22px 0 8px}
.xjump a{font:600 11px var(--mono);letter-spacing:.2em;color:var(--slate);border:1px solid rgba(236,232,221,.16);border-radius:999px;padding:8px 12px}
.xjump a:hover{color:var(--cloud);border-color:var(--cyan)}
.xg{margin-top:clamp(40px,6vw,72px);scroll-margin-top:90px}
.xg header{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:6px 24px;border-top:1px solid rgba(236,232,221,.14);padding-top:16px;margin-bottom:18px}
.xg h2{font-family:var(--serif);font-weight:600;font-size:clamp(24px,2.6vw,34px);margin:0}
.xg header p{color:var(--slate);margin:0;max-width:60ch;font-size:15px}
.xgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}
.xc{display:flex;flex-direction:column;background:var(--card);border:1px solid rgba(236,232,221,.08);border-radius:12px;overflow:hidden;color:var(--cloud);transition:transform .25s var(--ease),border-color .2s}
.xc:hover{transform:translateY(-3px);border-color:rgba(97,201,226,.45);color:var(--cloud)}
.xc img,.xc .ph{display:block;width:100%;aspect-ratio:1.91/1;object-fit:cover;background:linear-gradient(135deg,#152536,#0F1A26)}
.xt{padding:12px 14px 14px;display:flex;flex-direction:column;gap:6px}
.xt b{font:700 14px/1.2 var(--sans);letter-spacing:.06em;text-transform:uppercase}
.xt small{color:var(--slate);font-size:13px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.xareas{columns:4 220px;column-gap:28px}
.xa{break-inside:avoid;margin-bottom:22px}
.xa h3{font:600 11px var(--mono);letter-spacing:.24em;color:var(--acid);margin:0 0 8px}
.xa a{display:block;color:var(--cloud);font-size:14px;padding:3px 0;opacity:.85}
.xa a:hover{color:var(--cyan);opacity:1}
.xlist{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}
.xlist a{display:flex;flex-direction:column;gap:4px;padding:12px 14px;border:1px solid rgba(236,232,221,.1);border-radius:10px;color:var(--cloud)}
.xlist a:hover{border-color:var(--cyan);color:var(--cloud)}
.xlist small{font:600 10px var(--mono);letter-spacing:.2em;color:var(--slate);text-transform:uppercase}
.xlist b{font-size:15px;font-weight:600}
.xbtns{display:flex;flex-wrap:wrap;gap:10px}
.xsub{display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:10px}
.xsub a{position:relative;display:flex;flex-direction:column;justify-content:flex-end;min-height:120px;padding:12px;border-radius:10px;overflow:hidden;color:var(--cloud);border:1px solid rgba(236,232,221,.1);background:#0F1A26}
.xsub img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.5;transition:opacity .25s,transform .4s var(--ease)}
.xsub a:hover img{opacity:.75;transform:scale(1.04)}
.xsub a::after{content:"";position:absolute;inset:0;background:linear-gradient(transparent 30%,rgba(8,13,22,.92))}
.xsub b,.xsub small{position:relative;z-index:1}
.xsub b{font:700 13px/1.2 var(--sans);letter-spacing:.06em;text-transform:uppercase}
.xsub small{font:600 10px var(--mono);letter-spacing:.2em;color:var(--acid);margin-top:4px}
"""

ld = [{"@context": "https://schema.org", "@type": "CollectionPage", "@id": URL + "/explore", "name": "Explore NEW YORKERS", "url": URL + "/explore",
       "isPartOf": {"@id": URL + "/#site"}, "description": f"Every place to go on NEW YORKERS by MLow: {len(pages)} galleries, games and tools, {n_rooms} museum rooms, stories and films, with a search over {n_pieces:,} New Yorkers.",
       "mainEntity": {"@type": "ItemList", "numberOfItems": len(pages), "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": p["t"], "url": p["u"] if p["u"].startswith("http") else URL + "/" + p["u"]} for i, p in enumerate(pages)]}},
      {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "NEW YORKERS", "item": URL + "/"}, {"@type": "ListItem", "position": 2, "name": "Explore", "item": URL + "/explore"}]}]

page = shell(title="Explore NEW YORKERS · search every gallery, room, New Yorker and film · by MLow",
             description=f"Search and browse everything on NEW YORKERS by MLow: {len(pages)} walkable galleries, games and tools, {n_rooms} museum rooms, {n_pieces:,} New Yorkers, {n_hon:,} honorees, stories and films, grouped by line.",
             body=body, path="explore.html", active="EXPLORE", extra_css=CSS, jsonld=ld,
             scripts_after='<script src="assets/search.js" defer></script><script>addEventListener("DOMContentLoaded",function(){NY.searchInline&&NY.searchInline(document.getElementById("xq"),document.getElementById("xres"))});</script>')
open(os.path.join(SITE, "explore.html"), "w", encoding="utf-8").write(page)

# ---------- topics/<id>: one landing page per subject (2026-12-13) ----------
TDIR = os.path.join(SITE, "topics"); os.makedirs(TDIR, exist_ok=True)
for f in glob.glob(os.path.join(TDIR, "*.html")): os.remove(f)
TCSS = CSS + """
.tgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
.tp{display:flex;flex-direction:column;color:var(--cloud);border-radius:10px;overflow:hidden;background:var(--card);border:1px solid rgba(236,232,221,.08)}
.tp:hover{border-color:rgba(97,201,226,.45);color:var(--cloud)}
.tp img{display:block;width:100%;aspect-ratio:1;object-fit:cover;background:#0F1A26}
.tp span{padding:8px 10px 10px;display:flex;flex-direction:column;gap:3px}
.tp em{font:600 10px var(--mono);letter-spacing:.18em;color:var(--acid);font-style:normal}
.tp b{font-size:13px;line-height:1.3;font-weight:600}
.tother{display:flex;flex-wrap:wrap;gap:8px}
.tother a{font:600 11px var(--mono);letter-spacing:.16em;color:var(--slate);border:1px solid rgba(236,232,221,.16);border-radius:999px;padding:8px 12px;text-transform:uppercase}
.tother a:hover,.tother a[aria-current]{color:var(--cloud);border-color:var(--cyan)}
"""
for tid, name, words in TOPICS:
    ps = TP[tid]
    if not ps: continue
    base = "../"
    trooms = [r for r in rooms_ix if name in r["w"]][:24]
    tcards = "".join(f'<a class="tp" href="{base}n/{esc(p["id"])}"><img src="{base}{esc(_thumb_of(p))}" alt="{esc(p["title"])}" loading="lazy" decoding="async"><span><em>NO. {p["n"]:04d}</em><b>{esc(p["title"])}</b></span></a>' for p in ps)
    rlinks = "".join('<a href="' + base + esc(r["p"] or r["u"]) + '">' + esc(r["t"]) + "</a>" for r in trooms)
    others = "".join(f'<a href="{t["u"][7:]}"' + (' aria-current="page"' if t["u"] == "topics/" + tid else "") + f'>{esc(t["t"])}</a>' for t in topic_ix)
    fams = sorted({p.get("family") for p in ps if p.get("family")})
    boros = [b for b, _ in __import__("collections").Counter(p.get("borough") for p in ps if p.get("borough")).most_common(3)]
    lede = f"{len(ps):,} New Yorkers by MLow are about {name.lower()}, from the {', '.join(fams[:3])} families and more, mostly in {', '.join(boros)}. Strongest matches first."
    body = f"""<main class="explore-pg">
<section class="xhero">
  <p class="kicker"><a href="{base}explore#subjects" style="color:inherit">EXPLORE</a> · SUBJECT</p>
  <h1>{esc(name)}</h1>
  <p class="lede">{esc(lede)}</p>
  <nav class="tother" aria-label="Other subjects">{others}</nav>
</section>
<section class="xg"><header><h2>{len(ps):,} New Yorkers</h2><p>Each one opens its record: the story, the place and the states.</p></header><div class="tgrid">{tcards}</div></section>
{f'<section class="xg"><header><h2>Museum rooms</h2><p>Walk into the rooms about {esc(name.lower())}.</p></header><div class="xareas"><div class="xa">{rlinks}</div></div></section>' if trooms else ""}
<section class="xg"><header><h2>Keep looking</h2><p>Search everything, or open the census and filter by family, borough and era.</p></header><p class="xbtns"><a class="btn" href="{base}explore">SEARCH EVERYTHING</a> <a class="btn ghost" href="{base}census">THE CENSUS</a> <a class="btn ghost" href="{base}map">THE ATLAS</a></p></section>
</main>"""
    tld = [{"@context": "https://schema.org", "@type": "CollectionPage", "@id": f"{URL}/topics/{tid}", "name": f"{name} · NEW YORKERS by MLow", "url": f"{URL}/topics/{tid}",
            "isPartOf": {"@id": URL + "/#site"}, "about": {"@type": "Thing", "name": name}, "keywords": ", ".join([name] + [w.rstrip("*") for w in words[:12]]),
            "mainEntity": {"@type": "ItemList", "numberOfItems": len(ps), "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": f"{URL}/n/{p['id']}", "name": p["title"]} for i, p in enumerate(ps[:100])]}},
           {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "NEW YORKERS", "item": URL + "/"}, {"@type": "ListItem", "position": 2, "name": "Explore", "item": URL + "/explore"}, {"@type": "ListItem", "position": 3, "name": name, "item": f"{URL}/topics/{tid}"}]}]
    page = shell(title=f"{name} · {len(ps):,} New Yorkers about {name.lower()} · NEW YORKERS by MLow", description=lede[:158], body=body, base=base, path=f"topics/{tid}.html", active="EXPLORE",
                 extra_css=TCSS, jsonld=tld, image=URL + "/" + _thumb_of(ps[0]), keywords=[name] + [w.rstrip("*") for w in words[:10]] + ["NEW YORKERS by MLow", "MLow"])
    open(os.path.join(TDIR, tid + ".html"), "w", encoding="utf-8").write(page)
json.dump([{"id": t["u"][7:], "name": t["t"], "count": len(TP[t["u"][7:]])} for t in topic_ix], open(os.path.join(API, "topics.json"), "w", encoding="utf-8"), separators=(",", ":"))

ungrouped = sorted(p["u"] for p in pages if p["g"] == "MORE")
print(f"search: {len(pages)} pages, {n_rooms} rooms, {n_hon} honorees, {len(art_ix)} stories, {len(film_ix)} films, {n_pieces} pieces, {len(topic_ix)} subjects ({sum(1 for v in ptop.values() if v)} pieces tagged)"
      f" · api/search.json {os.path.getsize(os.path.join(API, 'search.json'))//1024} KB · api/search-pieces.json {os.path.getsize(os.path.join(API, 'search-pieces.json'))//1024} KB · explore.html"
      + (f" · not in a GROUP: {', '.join(ungrouped)}" if ungrouped else ""))
