/* NEW YORKERS · SEARCH (2026-12-13)
   One search over the whole site: the places to go (galleries, games, tools, pages), the museum rooms, every New Yorker
   in the census, the honorees, the reading room stories and the films. Data from api/search.json and
   api/search-pieces.json, both written by _build/build_search.py. Loaded on first use by site.js (the SEARCH button,
   "/" or Cmd/Ctrl K), and by /explore for the inline version.
   NY.searchOpen(q) opens the palette; NY.searchInline(input, results) wires a field on a page. */
(function(){
  "use strict";
  const BASE = window.NY_BASE || "";
  const esc = s => String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/['’]/g,"").replace(/[^a-z0-9#@]+/g," ").trim();
  const href = u => /^https?:/.test(u) ? u : BASE + u;
  const img = u => !u ? "" : /^https?:/.test(u) ? u : BASE + u;

  /* ---------- data ---------- */
  let core = null, pieces = null, loading = null; const subs = [];
  const notify = () => subs.forEach(f => { try{ f(); }catch(e){} });
  function load(){
    if(loading) return loading;
    loading = fetch(BASE + "api/search.json").then(r => r.json()).then(d => {
      const prep = (arr, kind) => arr.map(x => Object.assign(x, {k: kind || x.k, _t: norm(x.t), _w: norm((x.g || "") + " " + (x.w || "") + " " + (x.s || ""))}));
      core = {pages: prep(d.pages), rooms: prep(d.rooms), honorees: prep(d.honorees), stories: prep(d.stories), films: prep(d.films), topics: prep(d.topics || []), groups: d.groups, blurb: d.groupBlurb};
      notify();
      /* the census rows come second, so the first results never wait on them */
      fetch(BASE + "api/search-pieces.json").then(r => r.json()).then(p => {
        const TN = {}; (core.topics || []).forEach(t => { TN[t.u.slice(7)] = t.t; });   /* topic id to its name */
        pieces = p.rows.map(r => ({k: "piece", id: r[0], n: r[1], t: r[2], fam: r[3], boro: r[4], place: r[5], th: r[6],
          _t: norm(r[2]), _w: norm(r[3] + " " + r[4] + " " + r[5] + " " + String(r[7] || "").split(" ").map(i => TN[i] || "").join(" "))}));
        notify();
      }).catch(() => {});
    }).catch(e => { loading = null; throw e; });
    return loading;
  }
  const whenData = f => { subs.push(f); if(core) f(); };

  /* ---------- scoring: every word must land somewhere; the title counts most, a word start more than a middle ---------- */
  function scoreOne(x, toks, raw){
    let s = 0;
    for(const t of toks){
      const digits = /^\d+$/.test(t);
      const ti = x._t.indexOf(t);
      if(digits){ const re = new RegExp("(^| )0*" + t + "( |$)"); if(re.test(x._t)){ s += 14; continue; } if(re.test(x._w)){ s += 4; continue; } return 0; }
      if(ti === 0) s += 14;
      else if(ti > 0 && x._t[ti - 1] === " ") s += 10;
      else if(ti > 0) s += 5;
      else {
        const wi = x._w.indexOf(t);
        if(wi < 0) return 0;
        s += (wi === 0 || x._w[wi - 1] === " ") ? 4 : 1.5;
      }
    }
    if(x._t === raw) s += 30;
    else if(x._t.startsWith(raw)) s += 12;
    return s - Math.min(x._t.length, 60) / 60;   /* a shorter title is the likelier one */
  }
  const BOOST = {page: 1.6, topic: 1.45, room: 1.25, film: 1.1, story: 1.05, hon: 1, piece: .9};
  const LIMIT = {page: 6, topic: 3, room: 5, piece: 8, hon: 5, story: 4, film: 4};
  const LABEL = {page: "Places to go", topic: "Subjects", room: "Museum rooms", piece: "New Yorkers", hon: "Honorees", story: "Stories", film: "Films"};

  function search(q){
    let raw = norm(q), toks = raw.split(" ").filter(Boolean);
    const num = raw.match(/^(?:no\s*|#)?0*(\d{1,5})$/);
    if(num){ raw = num[1]; toks = [num[1]]; }   /* "no 37" searches for 37, not for "no" */
    if(!toks.length || !core) return null;
    const out = {};
    const run = (arr, kind) => {
      if(!arr) return;
      const hits = [];
      for(const x of arr){ const s = scoreOne(x, toks, raw); if(s > 0) hits.push([s * BOOST[kind], x]); }
      hits.sort((a, b) => b[0] - a[0]);
      out[kind] = {total: hits.length, top: hits.slice(0, LIMIT[kind]), best: hits.length ? hits[0][0] : 0};
    };
    run(core.pages, "page"); run(core.rooms, "room"); run(core.honorees, "hon"); run(core.stories, "story"); run(core.films, "film"); run(core.topics, "topic");
    /* "37", "no 37", "no. 0037", "#37": the piece with that number first */
    if(pieces){
      run(pieces, "piece");
      if(num){
        const p = pieces.find(p => String(p.n) === num[1] || p.id === num[1]);
        if(p){ const r = out.piece || (out.piece = {total: 0, top: [], best: 0}); r.top = [[999, p]].concat(r.top.filter(h => h[1] !== p)).slice(0, LIMIT.piece); r.total = Math.max(r.total, 1); r.best = 999; }
      }
    }
    /* groups ordered by their best hit, places to go breaking ties */
    const order = Object.keys(out).filter(k => out[k].top.length).sort((a, b) => out[b].best - out[a].best);
    return {order, out, q, waitingPieces: !pieces};
  }

  /* ---------- rendering ---------- */
  function row(x){
    let u, th = "", sub = "", tag = "";
    if(x.k === "piece"){
      u = "n/" + x.id; th = x.th ? BASE + "assets/t/" + x.th + ".jpg" : "";
      tag = x.n != null ? "NO. " + String(x.n).padStart(4, "0") : "UNCOUNTED";
      sub = [x.fam, x.place || x.boro].filter(Boolean).join(" · ");
    } else {
      u = x.u; th = img(x.i); sub = x.s; tag = x.g || "";
    }
    const pic = th ? `<img src="${esc(th)}" alt="" loading="lazy" decoding="async">` : `<span class="nys-ph" aria-hidden="true"></span>`;
    return `<a class="nys-r" role="option" href="${esc(href(u))}"${/^https?:/.test(u) ? ' rel="noopener"' : ""}>${pic}<span class="nys-tx"><b>${esc(x.t)}</b><small>${tag ? `<em>${esc(tag)}</em>` : ""}${esc(sub)}</small></span></a>`;
  }
  function renderResults(res, q){
    if(!res) return "";
    if(!res.order.length) return `<div class="nys-empty"><p>Nothing on the line for <b>${esc(q)}</b>${res.waitingPieces ? " yet. Still loading the census" : ""}.</p><p>Try a neighborhood, a borough, a person, a piece number, or <a href="${BASE}explore">browse every stop</a>.</p></div>`;
    return res.order.map(k => {
      const g = res.out[k], more = g.total > g.top.length;
      const all = k === "piece" ? `${BASE}census` : k === "hon" ? `${BASE}honoraries` : k === "room" ? `${BASE}museum` : k === "story" ? `${BASE}learn` : k === "film" ? `${BASE}media` : `${BASE}explore`;
      return `<section class="nys-g"><h4>${LABEL[k]}<span>${g.total.toLocaleString("en-US")}</span>${more ? `<a href="${all}">See all</a>` : ""}</h4>${g.top.map(h => row(h[1])).join("")}</section>`;
    }).join("") + (res.waitingPieces ? `<p class="nys-note">Loading the ${"census"}...</p>` : "");
  }
  function renderStart(){
    if(!core) return `<p class="nys-note">Loading...</p>`;
    const pick = ks => ks.map(k => core.pages.find(p => p.u === k)).filter(Boolean);
    const start = pick(["museum", "census", "online/", "map", "arcade", "honoraries"]);
    const fresh = pick(["seaport", "nyse/", "bridge", "lost", "garden", "lightings"]);
    const chips = core.groups.filter(g => core.pages.some(p => p.g === g)).map(g => `<a class="nys-chip" href="${BASE}explore#${g.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "")}">${esc(g)}</a>`).join("");
    const rnd = a => a[Math.floor(Math.random() * a.length)];
    const lucky = [];
    if(core.rooms.length){ const r = rnd(core.rooms); lucky.push(`<a class="nys-chip lucky" href="${esc(href(r.u))}">A random room: ${esc(r.t)}</a>`); }
    if(pieces && pieces.length){ const p = rnd(pieces); lucky.push(`<a class="nys-chip lucky" href="${BASE}n/${esc(p.id)}">A random New Yorker: ${esc(p.t)}</a>`); }
    return `<section class="nys-g"><h4>Start here</h4>${start.map(row).join("")}</section>
      <section class="nys-g"><h4>Newest on the line</h4>${fresh.map(row).join("")}</section>
      <section class="nys-g"><h4>Browse by line</h4><div class="nys-chips">${chips}<a class="nys-chip" href="${BASE}explore">EVERY STOP</a></div>${lucky.length ? `<div class="nys-chips">${lucky.join("")}</div>` : ""}</section>`;
  }

  /* ---------- keyboard: arrows move through every result, Enter opens ---------- */
  function keys(input, list, onEsc){
    let i = -1;
    const items = () => Array.from(list.querySelectorAll(".nys-r"));
    const mark = () => { items().forEach((a, j) => { a.classList.toggle("on", j === i); a.setAttribute("aria-selected", j === i ? "true" : "false"); }); const a = items()[i]; if(a){ a.scrollIntoView({block: "nearest"}); input.setAttribute("aria-activedescendant", a.id = a.id || "nys-" + i); } };
    input.addEventListener("keydown", e => {
      const n = items().length;
      if(e.key === "ArrowDown"){ e.preventDefault(); i = Math.min(n - 1, i + 1); mark(); }
      else if(e.key === "ArrowUp"){ e.preventDefault(); i = Math.max(-1, i - 1); mark(); }
      else if(e.key === "Enter"){ const a = items()[Math.max(0, i)]; if(a){ e.preventDefault(); track(input.value, a); location.href = a.href; } }
      else if(e.key === "Escape" && onEsc){ e.preventDefault(); onEsc(); }
    });
    return () => { i = -1; };
  }
  /* which result was taken, never what was typed: a query can hold a name or an address */
  function track(q, a){ try{ window.NY && NY.hit && NY.hit("search", a.getAttribute("href")); }catch(e){} }

  function bind(input, list, opts){
    opts = opts || {};
    const reset = keys(input, list, opts.onEsc);
    let t = 0;
    const draw = () => {
      const q = input.value.trim();
      list.innerHTML = q ? renderResults(search(q), q) : (opts.start ? renderStart() : "");
      reset();
      if(opts.onDraw) opts.onDraw(q);
    };
    input.addEventListener("input", () => { clearTimeout(t); t = setTimeout(draw, 70); });
    list.addEventListener("click", e => { const a = e.target.closest(".nys-r"); if(a) track(input.value, a); });
    whenData(draw);
    load().catch(() => { list.innerHTML = `<p class="nys-note">Search could not load. <a href="${BASE}explore">Browse every stop</a> instead.</p>`; });
    return draw;
  }

  /* ---------- the palette ---------- */
  const CSS = `
#nys{position:fixed;inset:0;z-index:2147483000;display:none;align-items:flex-start;justify-content:center;padding:min(10vh,90px) 16px 16px;background:rgba(4,7,12,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
#nys.open{display:flex}
#nys .nys-box{width:min(720px,100%);max-height:min(78vh,760px);display:flex;flex-direction:column;background:linear-gradient(180deg,#141922,#0B0E13);border:1px solid rgba(236,232,221,.16);border-radius:14px;box-shadow:0 40px 90px -20px rgba(0,0,0,.9);overflow:hidden;font-family:var(--sans,system-ui)}
#nys .nys-in{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid rgba(236,232,221,.1)}
#nys .nys-in svg{flex:none;color:var(--slate,#8FA7AB)}
#nys input{flex:1;min-width:0;background:none;border:0;outline:none;color:var(--cloud,#ECE8DD);font:500 19px/1.2 var(--sans,system-ui)}
#nys input::placeholder{color:rgba(143,167,171,.75)}
#nys .nys-x{flex:none;font:600 10px var(--mono,monospace);letter-spacing:.16em;color:var(--slate,#8FA7AB);background:none;border:1px solid rgba(236,232,221,.18);border-radius:6px;padding:6px 8px;cursor:pointer}
#nys .nys-list{overflow-y:auto;overscroll-behavior:contain;padding:6px 8px 12px}
.nys-g h4{display:flex;align-items:baseline;gap:8px;margin:14px 8px 6px;font:600 10px var(--mono,monospace);letter-spacing:.24em;text-transform:uppercase;color:var(--acid,#ECC981)}
.nys-g h4 span{color:var(--slate,#8FA7AB);letter-spacing:.1em}
.nys-g h4 a{margin-left:auto;color:var(--cyan,#61C9E2);letter-spacing:.14em}
.nys-r{display:flex;align-items:center;gap:12px;padding:8px;border-radius:9px;color:var(--cloud,#ECE8DD);text-decoration:none;outline:none}
.nys-r:hover,.nys-r.on,.nys-r:focus-visible{background:rgba(97,201,226,.1);color:var(--cloud,#ECE8DD)}
.nys-r.on{box-shadow:inset 0 0 0 1px rgba(97,201,226,.5)}
.nys-r img,.nys-r .nys-ph{flex:none;width:58px;height:44px;border-radius:6px;object-fit:cover;background:linear-gradient(135deg,#152536,#0F1A26)}
.nys-tx{display:flex;flex-direction:column;gap:2px;min-width:0}
.nys-tx b{font-weight:600;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nys-tx small{font-size:12.5px;color:var(--slate,#8FA7AB);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nys-tx em{font-style:normal;font-family:var(--mono,monospace);font-size:10.5px;letter-spacing:.12em;color:var(--cyan,#61C9E2);margin-right:8px}
.nys-chips{display:flex;flex-wrap:wrap;gap:8px;padding:4px 8px 6px}
.nys-chip{font:600 10.5px var(--mono,monospace);letter-spacing:.16em;color:var(--cloud,#ECE8DD);border:1px solid rgba(236,232,221,.18);border-radius:999px;padding:8px 12px;text-decoration:none}
.nys-chip:hover{border-color:var(--cyan,#61C9E2);color:var(--cyan,#61C9E2)}
.nys-chip.lucky{letter-spacing:.06em;text-transform:none;font-family:var(--sans,system-ui);font-size:12.5px}
.nys-empty{padding:18px 10px;color:var(--slate,#8FA7AB);font-size:15px;line-height:1.55}
.nys-empty b{color:var(--cloud,#ECE8DD)}
.nys-note{margin:10px 8px;font:500 11px var(--mono,monospace);letter-spacing:.12em;color:var(--slate,#8FA7AB)}
.nys-foot{display:flex;gap:16px;justify-content:space-between;padding:10px 16px;border-top:1px solid rgba(236,232,221,.08);font:500 10.5px var(--mono,monospace);letter-spacing:.12em;color:var(--slate,#8FA7AB)}
.nys-foot a{color:var(--cyan,#61C9E2)}
.nys-foot kbd{border:1px solid rgba(236,232,221,.2);border-radius:4px;padding:1px 5px;font:inherit}
html.nys-lock{overflow:hidden}
@media (max-width:640px){#nys{padding:0}#nys .nys-box{max-height:100%;height:100%;border-radius:0;border:0}.nys-foot .k{display:none}}
#xres .nys-g{background:var(--card,#0F1A26);border:1px solid rgba(236,232,221,.08);border-radius:12px;padding:2px 8px 8px;margin-bottom:12px}
`;
  let box = null, input = null, last = null;
  function build(){
    const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    box = document.createElement("div"); box.id = "nys";
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Search NEW YORKERS");
    box.innerHTML = `<div class="nys-box"><div class="nys-in"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>
      <input type="search" role="combobox" aria-expanded="true" aria-controls="nys-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Search everything">
      <button type="button" class="nys-x" aria-label="Close search">ESC</button></div>
      <div class="nys-list" id="nys-list" role="listbox"></div>
      <div class="nys-foot"><span class="k"><kbd>↑</kbd> <kbd>↓</kbd> to move · <kbd>Enter</kbd> to open · <kbd>Esc</kbd> to close</span><a href="${BASE}explore">EVERY STOP ON ONE PAGE</a></div></div>`;
    document.body.appendChild(box);
    input = box.querySelector("input");
    bind(input, box.querySelector(".nys-list"), {start: true, onEsc: close});
    box.querySelector(".nys-x").onclick = close;
    box.addEventListener("click", e => { if(e.target === box) close(); });
    box.addEventListener("keydown", e => { if(e.key === "Tab"){ /* keep focus inside the dialog */
      const f = Array.from(box.querySelectorAll("input,button,a[href]")); const a = f[0], z = f[f.length - 1];
      if(e.shiftKey && document.activeElement === a){ e.preventDefault(); z.focus(); } else if(!e.shiftKey && document.activeElement === z){ e.preventDefault(); a.focus(); }
    } });
  }
  function open(q){
    if(!box) build();
    last = document.activeElement;
    box.classList.add("open"); document.documentElement.classList.add("nys-lock");
    if(q != null && q !== ""){ input.value = q; input.dispatchEvent(new Event("input")); }
    setTimeout(() => { input.focus(); input.select(); }, 0);
  }
  function close(){
    if(!box) return;
    box.classList.remove("open"); document.documentElement.classList.remove("nys-lock");
    if(last && last.focus) try{ last.focus(); }catch(e){}
  }

  /* ---------- /explore: the field on the page, with ?q= in the address so a search can be shared and indexed ---------- */
  function inline(inp, list){
    if(!inp || !list) return;
    if(!document.getElementById("nys-css")){ const st = document.createElement("style"); st.id = "nys-css"; st.textContent = CSS; document.head.appendChild(st); }
    const q0 = new URLSearchParams(location.search).get("q");
    if(q0) inp.value = q0;
    bind(inp, list, {onDraw: q => { try{ const u = new URL(location.href); if(q) u.searchParams.set("q", q); else u.searchParams.delete("q"); history.replaceState(null, "", u); }catch(e){} }});
  }

  window.NY = window.NY || {};
  NY.searchOpen = open; NY.searchClose = close; NY.searchInline = inline; NY.searchQuery = q => search(q);
})();
