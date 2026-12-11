/* floor.js: everything that moves on the trading floor.
   Every number on every screen comes from /api/nyse/quotes (market.js keeps NY.quotes): the same delayed feed as the
   street tape, each screen labelled with its mode (DELAYED 15 MIN, or LAST CLOSE with the date). Prices are never
   interpolated, jittered or invented between fetches. What moves is presentation only: the crawls scroll, the post halos
   page through their stocks, the charts draw on, the traders walk between posts.
   Charts are the feed's own intraday series: regular session one minute closes, at least 15 minutes old, every fifth.
   Post numbers, which stocks sit at which post, the post layout and the number of traders are illustrative. The real
   assignment of listings to posts is not published here and is not claimed. Traders are the street walkers (winter coats);
   floor jackets are not modelled. */
(function(){
  'use strict';
  var NY = window.NY, THREE = window.THREE, S = NY.SPEC, F = S.floor;
  if (!F) return;
  var G = NY.G.int, y0 = F.y, MOB = NY.mobile;
  var MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace', SANS = 'Archivo, "Helvetica Neue", Arial, sans-serif';
  var UP = '#41d67f', DN = '#ff5a4e', FLAT = '#e9e4d8', DIM = '#7f8d96', AMBER = '#ffb547';
  ['../assets/fonts/JetBrainsMono.ttf', '../assets/fonts/Archivo.ttf'].forEach(function(u, i){
    try { var ff = new FontFace(i ? 'Archivo' : 'JetBrains Mono', 'url(' + u.replace('../', '') + ')'); ff.load().then(function(f){ document.fonts.add(f); dirtyAll(); }); } catch (e) {}
  });

  /* ---------- data helpers ---------- */
  var Q = function(){ return NY.quotes || { list: [] }; };
  function stocks(){ return Q().list.filter(function(q){ return q.kind !== 'index'; }); }
  function indices(){ return Q().list.filter(function(q){ return q.kind === 'index'; }); }
  function chg(q){ return q.prevClose != null ? q.price - q.prevClose : null; }
  function pct(q){ var c = chg(q); return c == null ? null : c / q.prevClose * 100; }
  function col(q){ var c = chg(q); return c == null ? FLAT : c > 0 ? UP : c < 0 ? DN : FLAT; }
  function num(v){ return v >= 1000 ? v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : v.toFixed(2); }
  function sgn(v, d){ return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d); }
  var etT = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  var etS = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  var etD = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'short', day: 'numeric' });
  function modeTag(q){ return q.mode === 'LAST CLOSE' ? 'LAST CLOSE' + (q.date ? ' ' + q.date.slice(5).replace('-', '/') : '') : 'DELAYED 15M ' + etT.format(q.time); }
  function short(q){ return q.kind === 'index' ? ({ 'Dow Jones Industrial Average': 'DOW JONES', 'S&P 500': 'S&P 500', 'Nasdaq Composite': 'NASDAQ COMP', 'NYSE Composite': 'NYSE COMP' }[q.name] || q.symbol) : q.symbol; }

  /* a sparkline of the real series against the previous close; `k` (0..1) draws it on from the left */
  function spark(c, q, x, y, w, h, k, lw){
    var s = q.series; if (!s || s.length < 2) { c.fillStyle = DIM; c.font = '500 ' + Math.round(h * 0.22) + 'px ' + MONO; c.fillText('no intraday series', x, y + h / 2); return; }
    var lo = Infinity, hi = -Infinity; s.forEach(function(p){ lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); });
    if (q.prevClose != null){ lo = Math.min(lo, q.prevClose); hi = Math.max(hi, q.prevClose); }
    var pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
    var t0 = s[0][0], t1 = s[s.length - 1][0] || t0 + 1, n = Math.max(2, Math.ceil(s.length * (k == null ? 1 : k)));
    function X(t){ return x + (t - t0) / (t1 - t0 || 1) * w; } function Y(v){ return y + h - (v - lo) / (hi - lo) * h; }
    if (q.prevClose != null){ c.strokeStyle = 'rgba(200,210,220,.35)'; c.setLineDash([6, 6]); c.lineWidth = 2; c.beginPath(); c.moveTo(x, Y(q.prevClose)); c.lineTo(x + w, Y(q.prevClose)); c.stroke(); c.setLineDash([]); }
    var g = c.createLinearGradient(0, y, 0, y + h), cc = col(q); g.addColorStop(0, cc + '55'); g.addColorStop(1, cc + '00');
    c.beginPath(); c.moveTo(X(s[0][0]), y + h); for (var i = 0; i < n; i++) c.lineTo(X(s[i][0]), Y(s[i][1])); c.lineTo(X(s[n - 1][0]), y + h); c.closePath(); c.fillStyle = g; c.fill();
    c.beginPath(); for (i = 0; i < n; i++){ var px = X(s[i][0]), py = Y(s[i][1]); i ? c.lineTo(px, py) : c.moveTo(px, py); } c.strokeStyle = cc; c.lineWidth = lw || 3; c.stroke();
    if (n === s.length){ c.fillStyle = cc; c.beginPath(); c.arc(X(s[n - 1][0]), Y(s[n - 1][1]), (lw || 3) * 1.6, 0, 7); c.fill(); }
  }
  function screenTex(w, h){
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(MOB ? 4 : 16, NY.renderer.capabilities.getMaxAnisotropy());
    t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;   // redrawn often: no per upload mipmap rebuild
    return { cv: cv, c: cv.getContext('2d'), tex: t };
  }
  function glowMat(tex, k){ var m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }); m.color.setScalar(k || 1.15); return m; }
  var dirty = []; function dirtyAll(){ dirty.forEach(function(f){ f(); }); }

  /* ---------- trading posts: counter, workstation monitors, the screen halo, a crown with the post number ---------- */
  var wood = NY.plain(0x2b211a, 0.45, 0.1), steel = NY.plain(0x1b1e22, 0.35, 0.7), top = NY.plain(0x0e1013, 0.3, 0.2), glassM = NY.plain(0x0a0c0f, 0.15, 0.4);
  var PX = [-7.2, 7.2], PZ = [F.z0 + 12, F.z0 + 20.5, F.z0 + 29, F.z0 + 37.5];
  var posts = [];
  NY.target = G;
  PZ.forEach(function(z, j){ PX.forEach(function(x, i){
    var n = posts.length + 1, r = 2.7;
    NY.cyl(r, r, 1.05, wood, x, y0 + 0.525, z, 40);
    NY.add(new THREE.TorusGeometry(r, 0.12, 8, 40), top, x, y0 + 1.06, z, Math.PI / 2, 0, 0);
    NY.cyl(r - 0.35, r - 0.35, 0.06, top, x, y0 + 1.08, z, 40);
    NY.cyl(0.32, 0.32, 5.6, steel, x, y0 + 3.6, z, 14);
    NY.cyl(2.45, 2.45, 0.12, steel, x, y0 + 3.0, z, 24);
    NY.cyl(2.45, 2.45, 0.12, steel, x, y0 + 4.55, z, 24);
    posts.push({ n: n, x: x, z: z, r: r });
  }); });
  NY.flush();
  NY.posts = posts.map(function(p){ return [p.x, p.z]; });

  /* the halo: twelve outward panels on a ring, one canvas per post, twelve cells across it */
  var CELLS = 12, CW = MOB ? 192 : 256, CH = MOB ? 144 : 192;
  function haloGeometry(R, h){
    var pos = [], uv = [], idx = [];
    for (var i = 0; i < CELLS; i++){
      var a0 = (i + 0.04) / CELLS * Math.PI * 2, a1 = (i + 0.96) / CELLS * Math.PI * 2, b = pos.length / 3;
      [[a0, -h / 2, i / CELLS], [a1, -h / 2, (i + 1) / CELLS], [a1, h / 2, (i + 1) / CELLS], [a0, h / 2, i / CELLS]].forEach(function(v){
        pos.push(Math.sin(v[0]) * R, v[1], Math.cos(v[0]) * R); uv.push(v[2], v[1] > 0 ? 1 : 0);
      });
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  var haloG = haloGeometry(2.42, 1.42), backG = new THREE.CylinderGeometry(2.36, 2.36, 1.5, CELLS, 1, true);
  var monG = new THREE.PlaneGeometry(0.62, 0.4), nMon = 0;
  var bezI = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.68, 0.46), glassM, posts.length * 10), standI = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), steel, posts.length * 10);
  G.add(bezI, standI);
  /* screen spill: a soft additive glow on the floor round each counter (MeshBasic screens light nothing by themselves) */
  var spillT = (function(){ var c = document.createElement('canvas'); c.width = c.height = 128; var g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 20, 64, 64, 64); r.addColorStop(0, 'rgba(120,200,170,0.9)'); r.addColorStop(0.45, 'rgba(90,150,140,0.35)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  var spillM = new THREE.MeshBasicMaterial({ map: spillT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.35 });
  posts.forEach(function(p){ var s = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), spillM); s.rotation.x = -Math.PI / 2; s.position.set(p.x, y0 + 0.015, p.z); s.renderOrder = 1; G.add(s); });
  NY.floorSpill = spillM;
  posts.forEach(function(p){
    var s = screenTex(CW * CELLS, CH); p.halo = s;
    var m = new THREE.Mesh(haloG, glowMat(s.tex, 1.1)); m.position.set(p.x, y0 + 3.78, p.z); G.add(m); p.haloMesh = m;
    var back = new THREE.Mesh(backG, glassM); back.position.copy(m.position); G.add(back);
    /* crown: the post number, both sides */
    var cr = screenTex(1024, 64); cr.c.fillStyle = '#05070a'; cr.c.fillRect(0, 0, 1024, 64);
    for (var k = 0; k < 4; k++){ cr.c.fillStyle = AMBER; cr.c.font = '700 40px ' + MONO; cr.c.textAlign = 'center'; cr.c.fillText('POST ' + p.n, 128 + k * 256, 46); cr.c.fillStyle = '#5a4520'; cr.c.fillRect(k * 256, 14, 2, 36); }
    cr.tex.needsUpdate = true;
    var crown = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.42, 24, 1, true), glowMat(cr.tex, 1.0)); crown.position.set(p.x, y0 + 5.05, p.z); G.add(crown);
    /* workstation monitors round the counter, outward, sharing one chart canvas per post */
    var ws = screenTex(MOB ? 320 : 512, MOB ? 200 : 320); p.ws = ws;
    /* ten monitors round the counter: one instanced draw per post for the screens, two shared ones for bezels and stands */
    var monI = new THREE.InstancedMesh(monG, glowMat(ws.tex, 1.0), 10), o = new THREE.Object3D();
    for (var a = 0; a < 10; a++){
      var ang = (a + 0.5) / 10 * Math.PI * 2, sx = Math.sin(ang), sz = Math.cos(ang), mx = p.x + sx * 2.2, mz = p.z + sz * 2.2;
      o.position.set(mx, y0 + 1.52, mz); o.rotation.set(-0.18, ang, 0, 'YXZ'); o.updateMatrix(); monI.setMatrixAt(a, o.matrix);
      o.position.set(mx - sx * 0.01, y0 + 1.52, mz - sz * 0.01); o.updateMatrix(); bezI.setMatrixAt(nMon, o.matrix);
      o.position.set(mx - sx * 0.06, y0 + 1.2, mz - sz * 0.06); o.rotation.set(0, ang, 0); o.updateMatrix(); standI.setMatrixAt(nMon, o.matrix); nMon++;
    }
    G.add(monI);
    p.page = 0; p.cell = 0; p.wsK = 0; p.wsSym = 0;
  });

  /* which stocks show at which post: the feed's stocks dealt round the posts in order (illustrative, see header) */
  /* sixteen consecutive feed stocks per post, offset by post, so the twelve cells on a ring never repeat a symbol */
  function assigned(p){ var st = stocks(), out = []; if (!st.length) return out; var s0 = (p.n - 1) * 5; for (var i = 0; i < Math.min(st.length, 16); i++) out.push(st[(s0 + i) % st.length]); return out; }
  function drawCell(p, i){
    var c = p.halo.c, x = i * CW, list = assigned(p);
    c.fillStyle = '#04070b'; c.fillRect(x, 0, CW, CH);
    c.strokeStyle = '#18222c'; c.lineWidth = 3; c.strokeRect(x + 2, 2, CW - 4, CH - 4);
    if (!list.length){ c.fillStyle = DIM; c.font = '600 ' + Math.round(CH * 0.11) + 'px ' + MONO; c.fillText(Q().ok === false ? 'NO FEED' : 'LOADING', x + 14, CH / 2); return; }
    var q = list[(i + p.page) % list.length], u = CH / 192;
    c.textAlign = 'left'; c.fillStyle = '#f4efe4'; c.font = '700 ' + Math.round(34 * u) + 'px ' + SANS; c.fillText(q.symbol, x + 14 * u, 40 * u);
    c.fillStyle = DIM; c.font = '600 ' + Math.round(13 * u) + 'px ' + MONO; c.fillText(q.venue.toUpperCase(), x + 14 * u, 58 * u);
    c.textAlign = 'right'; c.fillStyle = col(q); c.font = '700 ' + Math.round(30 * u) + 'px ' + MONO; c.fillText(num(q.price), x + CW - 12 * u, 40 * u);
    var pc = pct(q); if (pc != null){ c.font = '600 ' + Math.round(16 * u) + 'px ' + MONO; c.fillText(sgn(chg(q), 2) + '  ' + sgn(pc, 2) + '%', x + CW - 12 * u, 60 * u); }
    c.textAlign = 'left';
    spark(c, q, x + 12 * u, 72 * u, CW - 24 * u, 88 * u, 1, 2.5 * u);
    c.fillStyle = '#9fb0bc'; c.font = '600 ' + Math.max(11, Math.round(13 * u)) + 'px ' + MONO; c.fillText(modeTag(q), x + 12 * u, CH - 9 * u);
    if (p.flash === i){ c.fillStyle = '#4f86b8'; c.fillRect(x + 4, 4, CW - 8, 4); }
  }
  function drawWS(p){
    var list = assigned(p), c = p.ws.c, W = p.ws.cv.width, H = p.ws.cv.height, u = W / 512;
    c.fillStyle = '#06090d'; c.fillRect(0, 0, W, H);
    if (!list.length) return;
    var q = list[p.wsSym % list.length];
    c.fillStyle = '#f4efe4'; c.font = '700 ' + Math.round(30 * u) + 'px ' + SANS; c.fillText(q.symbol + '  ' + q.name, 16 * u, 38 * u);
    c.fillStyle = col(q); c.font = '700 ' + Math.round(26 * u) + 'px ' + MONO; c.fillText(num(q.price) + (pct(q) != null ? '   ' + sgn(pct(q), 2) + '%' : ''), 16 * u, 72 * u);
    c.strokeStyle = '#16202a'; c.lineWidth = 1; for (var g = 0; g < 5; g++){ c.beginPath(); c.moveTo(16 * u, (96 + g * 48) * u); c.lineTo(W - 16 * u, (96 + g * 48) * u); c.stroke(); }
    spark(c, q, 16 * u, 92 * u, W - 32 * u, 196 * u, p.wsK, 3 * u);
    c.fillStyle = DIM; c.font = '500 ' + Math.round(14 * u) + 'px ' + MONO; c.fillText(modeTag(q) + ' · intraday, delayed', 16 * u, H - 12 * u);
  }
  dirty.push(function(){ posts.forEach(function(p){ for (var i = 0; i < CELLS; i++) drawCell(p, i); p.halo.tex.needsUpdate = true; drawWS(p); p.ws.tex.needsUpdate = true; }); });

  /* ---------- wall crawls: the whole feed scrolling round the room at two heights ----------
     The strip is drawn once per fetch into one ribbon canvas; every crawl shares its pixels (one upload) and scrolls
     by texture offset on the GPU, so nothing is redrawn per frame. */
  var RH = MOB ? 48 : 72, RW = Math.min(MOB ? 4096 : 8192, NY.renderer.capabilities.maxTextureSize), ROWS = 1;
  var ribbon = screenTex(RW, RH);
  var crawls = [];
  function crawl(len, h, x, y, z, ry, speed, row){
    var t = ribbon.tex.clone(); t.wrapS = THREE.RepeatWrapping;
    var m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), glowMat(t, 1.2)); m.position.set(x, y, z); m.rotation.y = ry; G.add(m);
    var frame = new THREE.Mesh(new THREE.BoxGeometry(len + 0.3, h + 0.2, 0.12), NY.plain(0x0b0d10, 0.4, 0.5)); frame.position.set(x - Math.sin(ry) * 0.07, y, z - Math.cos(ry) * 0.07); frame.rotation.y = ry; G.add(frame);
    crawls.push({ t: t, len: len, h: h, speed: speed, row: row });
  }
  var midZ = (F.z0 + F.z1) / 2, crawlLen = F.z1 - F.z0 - 2;
  crawl(crawlLen, 0.9, F.x0 + 0.5, y0 + 9.2, midZ, Math.PI / 2, 1.6, 0);
  crawl(crawlLen, 0.9, F.x1 - 0.5, y0 + 9.2, midZ, -Math.PI / 2, 1.6, 1);
  crawl(crawlLen, 0.6, F.x0 + 0.5, y0 + 3.4, midZ, Math.PI / 2, -1.1, 2);
  crawl(crawlLen, 0.6, F.x1 - 0.5, y0 + 3.4, midZ, -Math.PI / 2, -1.1, 3);
  crawl(F.x1 - F.x0 - 2, 0.9, 0, y0 + 19.2, F.z0 + 0.5, 0, 1.6, 4);
  /* The feed is laid once per fetch into rows of one atlas canvas, each row justified to exactly the canvas width so
     it loops without a seam. Each crawl shows one row (crawls share rows when there are fewer rows than crawls) and
     scrolls it by texture offset on the GPU: no per frame redraw, one upload per fetch. */
  function buildItems(){
    var list = Q().list, fs = Math.round(RH * 0.62), c = ribbon.c;
    c.font = '700 ' + fs + 'px ' + MONO;
    var f = list[0], note = f ? (f.mode === 'LAST CLOSE' ? 'LAST CLOSE ' + (f.date || '') : 'DELAYED 15 MIN') + ' \u00B7 ' + (Q().source || '') : (Q().ok === false ? 'MARKET DATA UNAVAILABLE' : 'LOADING DELAYED FEED');
    var parts = list.map(function(q){ var p = [short(q) + ' ', num(q.price) + ' ', pct(q) != null ? (chg(q) > 0 ? '\u25B2' : chg(q) < 0 ? '\u25BC' : '') + sgn(pct(q), 2) + '%' : '', q]; p.w = c.measureText(p[0] + p[1] + p[2]).width; return p; });
    var noteW = c.measureText(note).width, gap = fs * 1.4, rows = [[]], used = noteW + gap * 2;
    parts.forEach(function(p){ if (used + p.w + gap > RW && rows[rows.length - 1].length){ rows.push([]); used = noteW + gap * 2; } rows[rows.length - 1].push(p); used += p.w + gap; });
    ROWS = rows.length;
    ribbon.cv.width = RW; ribbon.cv.height = RH * ROWS;
    c.fillStyle = '#020305'; c.fillRect(0, 0, RW, RH * ROWS); c.textBaseline = 'middle'; c.font = '700 ' + fs + 'px ' + MONO;
    rows.forEach(function(row, r){
      var tw = noteW + row.reduce(function(a, p){ return a + p.w; }, 0), g = (RW - tw) / (row.length + 1), x = g / 2, y = r * RH + RH * 0.54;
      row.forEach(function(p){ c.fillStyle = '#f4efe4'; c.fillText(p[0], x, y); x += c.measureText(p[0]).width; c.fillStyle = col(p[3]); c.fillText(p[1], x, y); x += c.measureText(p[1]).width; c.fillText(p[2], x, y); x += c.measureText(p[2]).width + g; });
      c.fillStyle = AMBER; c.fillText(note, x, y);
    });
    crawls.forEach(function(cr){ var r = cr.row % ROWS; cr.t.dispose(); cr.t.repeat.set(cr.len / cr.h * RH / RW, 1 / ROWS); cr.t.offset.y = (ROWS - 1 - r) / ROWS; cr.t.needsUpdate = true; });
    ribbon.tex.dispose(); ribbon.tex.needsUpdate = true;
  }
  function scrollCrawls(dt){
    /* speed is metres of wall per second; offset is in loops of the row */
    crawls.forEach(function(cr){ cr.off = (((cr.off || 0) + cr.speed * dt / cr.h * RH / RW) % 1 + 1) % 1; cr.t.offset.x = cr.off; });
  }

  /* ---------- the big board over the podium: status, live clock, the four indices with their real intraday lines ---------- */
  var BW = MOB ? 1536 : 2048, BH = Math.round(BW * 0.375);
  var big = screenTex(BW, BH), bigM = new THREE.Mesh(new THREE.PlaneGeometry(20, 7.5), glowMat(big.tex, 1.1)); bigM.position.set(0, y0 + 13.6, F.z0 + 0.45); G.add(bigM);
  var bf = new THREE.Mesh(new THREE.BoxGeometry(20.6, 8.1, 0.3), NY.plain(0x0b0d10, 0.4, 0.5)); bf.position.set(0, y0 + 13.6, F.z0 + 0.25); G.add(bf);
  var bigK = 0;
  function drawBig(){
    var c = big.c, u = BW / 2048, now = Date.now(), st = NY.marketStatus ? NY.marketStatus(now) : null;
    c.fillStyle = '#03060a'; c.fillRect(0, 0, BW, BH);
    c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    c.fillStyle = '#f4efe4'; c.font = '800 ' + Math.round(64 * u) + 'px ' + SANS; c.fillText('NEW YORK STOCK EXCHANGE', 40 * u, 84 * u);
    if (st){
      var sc = st.code === 'OPEN' ? UP : st.code === 'CLOSED' || st.code === 'HOLIDAY' ? DN : AMBER;
      c.fillStyle = sc; c.font = '700 ' + Math.round(40 * u) + 'px ' + MONO; c.fillText(st.code, 40 * u, 140 * u);
      c.fillStyle = DIM; c.font = '500 ' + Math.round(26 * u) + 'px ' + MONO;
      c.fillText(st.next ? st.next.name + ' ' + etD.format(st.next.at) + ' ' + etT.format(st.next.at) + ' ET' : st.note, 40 * u + c.measureText(st.code).width * 1.55 + 30 * u, 140 * u);
    }
    c.textAlign = 'right'; c.fillStyle = '#f4efe4'; c.font = '700 ' + Math.round(64 * u) + 'px ' + MONO; c.fillText(etS.format(now), BW - 40 * u, 84 * u);
    c.fillStyle = DIM; c.font = '500 ' + Math.round(26 * u) + 'px ' + MONO; c.fillText(etD.format(now) + ' · ET · real time clock', BW - 40 * u, 140 * u);
    c.textAlign = 'left';
    var ix = indices(), pw = (BW - 80 * u - 3 * 24 * u) / 4;
    ix.slice(0, 4).forEach(function(q, i){
      var x = 40 * u + i * (pw + 24 * u), y = 180 * u;
      c.fillStyle = '#081019'; c.fillRect(x, y, pw, BH - y - 70 * u);
      c.fillStyle = '#f4efe4'; c.font = '700 ' + Math.round(30 * u) + 'px ' + SANS; c.fillText(short(q), x + 20 * u, y + 46 * u);
      c.fillStyle = col(q); c.font = '700 ' + Math.round(44 * u) + 'px ' + MONO; c.fillText(num(q.price), x + 20 * u, y + 100 * u);
      if (pct(q) != null){ c.font = '600 ' + Math.round(26 * u) + 'px ' + MONO; c.fillText(sgn(chg(q), 2) + '  ' + sgn(pct(q), 2) + '%', x + 20 * u, y + 136 * u); }
      spark(c, q, x + 20 * u, y + 160 * u, pw - 40 * u, BH - y - 70 * u - 190 * u, bigK, 4 * u);
    });
    if (!ix.length){ c.fillStyle = DIM; c.font = '600 ' + Math.round(40 * u) + 'px ' + MONO; c.fillText(Q().ok === false ? 'MARKET DATA UNAVAILABLE' : 'LOADING DELAYED FEED', 40 * u, BH / 2); }
    var f = Q().list[0]; c.fillStyle = DIM; c.font = '500 ' + Math.round(22 * u) + 'px ' + MONO;
    c.fillText(f ? (f.mode === 'LAST CLOSE' ? 'LAST CLOSE ' + (f.date || '') : 'DELAYED 15 MIN, ' + etT.format(f.time) + ' ET') + ' · ' + (Q().source || '') + ' · market breadth not in this feed' : '', 40 * u, BH - 28 * u);
    if (ringT > 0){ c.strokeStyle = AMBER; c.lineWidth = 14 * u; c.strokeRect(7 * u, 7 * u, BW - 14 * u, BH - 14 * u); c.fillStyle = AMBER; c.textAlign = 'right'; c.font = '800 ' + Math.round(40 * u) + 'px ' + SANS; c.fillText(((ringKind === 'close' ? 'CLOSING' : ringKind === 'open' ? 'OPENING' : '') + ' BELL').trim(), BW - 40 * u, 140 * u + 46 * u); c.textAlign = 'left'; }
    big.tex.needsUpdate = true;
  }

  /* ---------- side boards: leaders and laggards of the stocks on these screens (not the market's breadth) ---------- */
  var sides = [];
  [[F.x0 + 0.45, Math.PI / 2, 'up'], [F.x1 - 0.45, -Math.PI / 2, 'dn']].forEach(function(d){
    var s = screenTex(MOB ? 768 : 1024, MOB ? 576 : 768), m = new THREE.Mesh(new THREE.PlaneGeometry(9, 6.75), glowMat(s.tex, 1.1));
    m.position.set(d[0], y0 + 14.5, midZ); m.rotation.y = d[1]; G.add(m);
    var fr = new THREE.Mesh(new THREE.BoxGeometry(9.5, 7.2, 0.25), NY.plain(0x0b0d10, 0.4, 0.5)); fr.position.set(d[0] - Math.sin(d[1]) * 0.15, y0 + 14.5, midZ); fr.rotation.y = d[1]; G.add(fr);
    sides.push({ s: s, kind: d[2] });
  });
  function drawSide(sd){
    var c = sd.s.c, W = sd.s.cv.width, H = sd.s.cv.height, u = W / 1024;
    c.fillStyle = '#03060a'; c.fillRect(0, 0, W, H);
    var st = stocks().filter(function(q){ return pct(q) != null; }).sort(function(a, b){ return pct(b) - pct(a); });
    var list = sd.kind === 'up' ? st.slice(0, 8) : st.slice(-8).reverse();
    c.fillStyle = sd.kind === 'up' ? UP : DN; c.font = '800 ' + Math.round(44 * u) + 'px ' + SANS; c.fillText(sd.kind === 'up' ? 'LEADERS' : 'LAGGARDS', 36 * u, 70 * u);
    c.fillStyle = DIM; c.font = '500 ' + Math.round(20 * u) + 'px ' + MONO; c.fillText('of the ' + stocks().length + ' stocks on these screens, by % change', 36 * u, 104 * u);
    list.forEach(function(q, i){
      var y = 160 * u + i * 70 * u;
      c.fillStyle = i % 2 ? '#060b12' : '#09111a'; c.fillRect(24 * u, y - 46 * u, W - 48 * u, 64 * u);
      c.fillStyle = '#f4efe4'; c.font = '700 ' + Math.round(34 * u) + 'px ' + MONO; c.fillText(q.symbol, 40 * u, y);
      c.fillStyle = DIM; c.font = '500 ' + Math.round(18 * u) + 'px ' + SANS; c.fillText(q.name, 200 * u, y - 4 * u);
      c.textAlign = 'right'; c.fillStyle = col(q); c.font = '700 ' + Math.round(32 * u) + 'px ' + MONO; c.fillText(num(q.price), W - 230 * u, y); c.fillText(sgn(pct(q), 2) + '%', W - 40 * u, y); c.textAlign = 'left';
    });
    var f = Q().list[0]; c.fillStyle = DIM; c.font = '500 ' + Math.round(18 * u) + 'px ' + MONO; if (f) c.fillText(modeTag(f), 36 * u, H - 22 * u);
    sd.s.tex.needsUpdate = true;
  }
  dirty.push(function(){ buildItems(); drawBig(); sides.forEach(drawSide); });

  /* the podium fascia: the next bell, from the market clock */
  var pod = screenTex(1024, 96), podM = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.94), glowMat(pod.tex, 1.15)); podM.position.set(0, S.podium.y - 0.2, S.podium.z + 1.67); G.add(podM);
  function drawPod(){
    var c = pod.c, st = NY.marketStatus ? NY.marketStatus(Date.now()) : null;
    c.fillStyle = '#04070b'; c.fillRect(0, 0, 1024, 96); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = st && st.code === 'OPEN' ? UP : AMBER; c.font = '700 40px ' + MONO;
    if (ringT > 0){ c.fillStyle = AMBER; c.fillText(((ringKind === 'close' ? 'CLOSING' : ringKind === 'open' ? 'OPENING' : '') + ' BELL').trim(), 512, 50); pod.tex.needsUpdate = true; return; }
    c.fillText(st ? (st.next ? st.code + ' · ' + st.next.name.toUpperCase() + ' ' + etD.format(st.next.at).toUpperCase() + ' ' + etT.format(st.next.at) : st.code) : '', 512, 50);
    pod.tex.needsUpdate = true;
  }

  /* ---------- traders: the street walkers, walking post to post and standing at the counters ---------- */
  var traders = [], MAXT = MOB ? 18 : 44, kitReady = false;
  function makeTraders(){
    var kit = NY.walkerKit; if (!kit || !kit.length) return;
    for (var i = 0; i < MAXT; i++){
      var k = kit[i % kit.length], o = THREE.SkeletonUtils.clone(k.scene);
      o.traverse(function(m){ if (m.isMesh){ m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; } });   // no room light casts shadows; skinned bounds are unreliable, so no culling
      var mx = new THREE.AnimationMixer(o), act = mx.clipAction(k.clip); act.play();
      o.scale.setScalar(1.67 / (k.h || 1.8) * (0.94 + NY.rand() * 0.12)); G.add(o);
      var p = posts[i % posts.length];
      var t = { o: o, mx: mx, act: act, len: k.clip.duration, speed: k.speed, ph: NY.rand() * 10, rank: NY.rand(), state: 'stand', until: NY.rand() * 8, post: p, ang: NY.rand() * 6.28 };
      place(t); traders.push(t);
    }
    kitReady = true;
  }
  function spotAt(p, ang, r){ return [p.x + Math.sin(ang) * r, p.z + Math.cos(ang) * r]; }
  function place(t){ var s = spotAt(t.post, t.ang, t.post.r + 0.55); t.x = s[0]; t.z = s[1]; t.face = t.ang + Math.PI; }
  function pick(t){
    t.state = 'walk'; t.post = posts[Math.floor(NY.rand() * posts.length)]; t.ang = NY.rand() * 6.28;
    var s = spotAt(t.post, t.ang, t.post.r + 0.55); t.tx = s[0]; t.tz = s[1];
  }
  var bellLook = 0;
  function stepTraders(dt, time){
    if (!kitReady){ makeTraders(); if (!kitReady) return; }
    var sc = NY.marketStatus ? NY.marketStatus(NY.nyToUTC(2026, 12, 11, NY.lightTime || 720)) : { code: 'OPEN' };
    var want = sc.code === 'OPEN' || sc.code === 'EARLY CLOSE' || sc.code === 'CLOSING IMBALANCE' ? 1 : sc.code === 'PRE OPEN' ? 0.45 : 0.15;
    if (bellLook > 0) want = 1;
    traders.forEach(function(t){
      var cp = NY.camera.position;
      t.o.visible = t.rank < want && Math.hypot(t.x - cp.x, t.z - cp.z) > 1.6;   // nobody walks through the lens
      if (!t.o.visible) return;
      if (t.state === 'stand'){
        t.until -= dt;
        var face = bellLook > 0 ? Math.atan2(0 - t.x, F.z0 - t.z) : t.face;
        /* glances, not a turret sweep: a new look every 2.5 to 5 s (up at the halo, down at a monitor, to a neighbour) */
        t.gT = (t.gT || 0) - dt; if (t.gT <= 0){ t.gT = 2.5 + NY.rand() * 2.5; t.gA = (NY.rand() - 0.5) * 0.44; }
        t.g = (t.g || 0) + ((t.gA || 0) - (t.g || 0)) * Math.min(1, dt * 6);
        t.o.position.set(t.x, y0, t.z); t.o.rotation.y = face + t.g;
        if (!t.posed){ t.act.time = 0.02 * t.len; t.mx.update(0); t.posed = true; }   // the pose is fixed while standing
        if (t.until <= 0 && bellLook <= 0) pick(t);
      } else {
        var dx = t.tx - t.x, dz = t.tz - t.z, d = Math.hypot(dx, dz), v = t.speed * 1.1;
        if (d < 0.15){ t.state = 'stand'; t.until = 4 + NY.rand() * 14; t.face = t.ang + Math.PI; return; }
        /* steer round the post counters */
        var ax = dx / d, az = dz / d;
        posts.forEach(function(p){ var ox = t.x - p.x, oz = t.z - p.z, od = Math.hypot(ox, oz); if (od < p.r + 0.9 && p !== t.post){ ax += ox / od * 1.4; az += oz / od * 1.4; } });
        var al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
        t.x += ax * v * dt; t.z += az * v * dt;
        t.o.position.set(t.x, y0, t.z); t.o.rotation.y = Math.atan2(ax, az);
        t.act.time = ((time * 1.1 + t.ph) % t.len + t.len) % t.len; t.mx.update(0); t.posed = false;
      }
    });
  }
  NY.floorCount = function(){ return traders.filter(function(t){ return t.o.visible; }).length; };

  /* ---------- the bell: the brass bell shakes, the floor turns to the podium, the screens flash the bell ---------- */
  var ringT = 0, ringKind = '';
  (NY.bellHooks = NY.bellHooks || []).push(function(kind){ ringT = 10; bellLook = 12; ringKind = kind || ''; drawBig(); drawPod(); });

  /* ---------- the loop: only while the room is on screen ---------- */
  var acc = 0, accWs = 0, accBig = 0, lastN = -1, hTick = 0, wTick = 0;
  NY.updaters.push(function(dt, time){
    if (!G.visible) return;
    dt = Math.min(dt, 0.1);
    if (Q().at !== lastN){ lastN = Q().at; bigK = 0; posts.forEach(function(p){ p.wsK = 0; }); dirtyAll(); }
    scrollCrawls(dt);
    /* halos: one post per 45 ms tick pages one cell, so at most one halo upload a frame; the fresh cell carries a
       short blue rule so the eye catches the ripple (the price in it is the feed's, unchanged) */
    acc += dt;
    if (acc > 0.045){ acc = 0; var p = posts[hTick++ % posts.length]; p.flash = p.cell; drawCell(p, p.cell); if (p.prev != null && p.prev !== p.cell) drawCell(p, p.prev);
      p.prev = p.cell; p.flash = -1; p.cell = (p.cell + 1) % CELLS; if (p.cell === 0) p.page++; p.halo.tex.needsUpdate = true; }
    /* workstation charts: one post per 30 ms tick draws on, holds 5 s, then the next stock; idle charts are not redrawn */
    accWs += dt;
    if (accWs > 0.03){ accWs = 0; var q = posts[wTick++ % posts.length];
      if (q.wsK < 1){ q.wsK = Math.min(1, q.wsK + 0.06); drawWS(q); q.ws.tex.needsUpdate = true; }
      else { q.hold = (q.hold || 0) + 0.24; if (q.hold > 5){ q.hold = 0; q.wsK = 0; q.wsSym++; } } }
    accBig += dt; bigK = Math.min(1, bigK + dt * 0.4);
    if (accBig > (bigK < 1 ? 0.05 : 1)){ accBig = 0; drawBig(); drawPod(); }
    if (ringT > 0){ ringT -= dt; if (NY.intBell) NY.intBell.rotation.z = Math.sin(time * 38) * 0.06 * Math.min(1, ringT); } else if (NY.intBell) NY.intBell.rotation.z = 0;
    if (bellLook > 0) bellLook -= dt;
    stepTraders(dt, time);
  });

  NY.label('Trading posts', 'screens: delayed feed · post numbers and stock assignment illustrative', posts[0].x, y0 + 6.2, posts[0].z, 'interior');
  NY.target = NY.G.ext;
})();
