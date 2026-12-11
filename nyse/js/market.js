/* market.js: the market clock, the delayed ticker tape, the bell, the crowd, banners and the flag.
   OWNER: Opus (clock rules), Neon (tape, board, sound).

   Clock (handoff section 6): NYSE core session 09:30 to 16:00 ET; closing imbalance period 15:50 to 16:00; early close
   13:00 on 27 Nov and 24 Dec 2026; holidays per the NYSE 2026 calendar. Pre market 04:00 to 09:30 and after hours 16:00 to
   20:00 are broker and ATS hours, not NYSE core hours, and are labelled that way. From 6 Dec 2026 NYSE Arca runs an
   overnight session 21:00 to 04:00 ET (pause 20:00 to 21:00); the NYSE floor does not trade then, and the scene never
   shows it trading. Two clocks are shown: the market NOW (real time) and the SCENE time (the lighting preset on Friday
   11 Dec 2026), which drives the crowd and the bells you see.
   Prices: /api/nyse/quotes, delayed 15 minutes or more by the server, every price labelled with its mode (DELAYED 15 MIN
   or LAST CLOSE with its date) and its ET timestamp. Nothing is animated between fetches; the tape scroll is only motion. */
(function(){
  'use strict';
  var NY = window.NY, THREE = window.THREE;
  var HOL = { '2026-01-01': 'New Year’s Day', '2026-01-19': 'Martin Luther King Jr. Day', '2026-02-16': 'Washington’s Birthday', '2026-04-03': 'Good Friday',
    '2026-05-25': 'Memorial Day', '2026-06-19': 'Juneteenth', '2026-07-03': 'Independence Day (observed)', '2026-09-07': 'Labor Day', '2026-11-26': 'Thanksgiving Day',
    '2026-12-25': 'Christmas Day', '2027-01-01': 'New Year’s Day' };
  var EARLY = { '2026-11-27': 1, '2026-12-24': 1 };
  var ARCA_OVERNIGHT_FROM = '2026-12-06';
  function key(p){ return p.y + '-' + String(p.m).padStart(2, '0') + '-' + String(p.d).padStart(2, '0'); }
  function dow(p){ return new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay(); }
  function tradingDay(p){ var w = dow(p); return w > 0 && w < 6 && !HOL[key(p)]; }
  function closeMin(p){ return EARLY[key(p)] ? 13 * 60 : 16 * 60; }
  function addDay(p, n){ var t = new Date(Date.UTC(p.y, p.m - 1, p.d + n)); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), min: 0 }; }
  /* status at a moment */
  function status(ms){
    var p = NY.nyParts(ms), k = key(p), m = p.min, out = { day: k, min: m };
    if (!tradingDay(p)){
      out.code = HOL[k] ? 'HOLIDAY' : 'CLOSED'; out.note = HOL[k] ? HOL[k] + ', NYSE closed' : 'Weekend, NYSE closed';
    } else {
      var c = closeMin(p), early = !!EARLY[k];
      if (m < 570){ out.code = 'PRE OPEN'; out.note = m >= 240 ? 'Pre market 04:00 to 09:30 is broker and ATS hours' : 'Before the open'; }
      else if (m < c - 10){ out.code = early ? 'EARLY CLOSE' : 'OPEN'; out.note = early ? 'Early close at 13:00 ET today' : 'Core session'; }
      else if (m < c){ out.code = 'CLOSING IMBALANCE'; out.note = 'Closing imbalance period, ' + (early ? '12:50' : '15:50') + ' to ' + (early ? '13:00' : '16:00'); }
      else { out.code = 'CLOSED'; out.note = m < 20 * 60 ? 'After hours to 20:00 is broker and ATS hours' : 'Closed'; }
    }
    if (k >= ARCA_OVERNIGHT_FROM && (m >= 21 * 60 || m < 4 * 60)) out.arca = 'NYSE Arca overnight session (not the NYSE floor)';
    /* next bell */
    var q = p;
    for (var i = 0; i < 12; i++){
      if (tradingDay(q)){
        var o = NY.nyToUTC(q.y, q.m, q.d, 570), cl = NY.nyToUTC(q.y, q.m, q.d, closeMin(q));
        if (o > ms){ out.next = { name: 'Opening bell', at: o }; break; }
        if (cl > ms){ out.next = { name: 'Closing bell', at: cl }; break; }
      }
      q = addDay(q, 1);
    }
    return out;
  }
  NY.marketStatus = status;

  /* the scene's own clock: the lighting preset time on Friday 11 Dec 2026 */
  function sceneMs(){ return NY.nyToUTC(2026, 12, 11, NY.lightTime || 720); }
  /* crowd by scene time: bells and lunch peak, tourists midday, thin at night and weekends */
  function crowdFor(ms){
    var s = status(ms), m = s.min, base;
    if (s.code === 'CLOSED' && m >= 20 * 60 || m < 6 * 60) base = 0.1;
    else if (m < 8 * 60) base = 0.25;
    else if (m < 9 * 60 + 45) base = 0.75;
    else if (m < 11.5 * 60) base = 0.45;
    else if (m < 14 * 60) base = 0.7;
    else if (m < 15.75 * 60) base = 0.45;
    else if (m < 17.5 * 60) base = 0.85;
    else if (m < 20 * 60) base = 0.35;
    else base = 0.15;
    var w = dow(NY.nyParts(ms)); if (w === 0 || w === 6 || s.code === 'HOLIDAY') base *= 0.45;
    return base;
  }

  /* ---------- quotes ---------- */
  var Q = NY.quotes = { list: [], source: null, ok: false, at: 0 };
  function fetchQuotes(){
    fetch('/api/nyse/quotes', { cache: 'no-store' }).then(function(r){ return r.json().then(function(j){ return { ok: r.ok, j: j }; }); })
      .then(function(o){ Q.ok = o.ok && o.j.quotes && o.j.quotes.length > 0; Q.list = o.j.quotes || []; Q.source = o.j.source; Q.at = Date.now(); render(); })
      .catch(function(){ Q.ok = false; Q.at = Date.now(); render(); });
  }
  var etFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  function fmtNum(v){ return v >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 }) : v.toFixed(2); }
  function item(q){
    var ch = q.prevClose != null ? q.price - q.prevClose : null, pc = ch != null ? ch / q.prevClose * 100 : null;
    var cls = ch == null ? '' : ch > 0 ? 'up' : ch < 0 ? 'dn' : '';
    var tag = q.kind === 'index' ? '<i>INDEX</i>' : q.venue !== 'NYSE' ? '<i>' + q.venue.toUpperCase() + '</i>' : '';
    return '<span class="q ' + cls + '"><b>' + q.symbol + '</b>' + tag + ' ' + fmtNum(q.price) +
      (ch != null ? ' <em>' + (ch > 0 ? '+' : '') + ch.toFixed(2) + ' ' + (pc > 0 ? '+' : '') + pc.toFixed(2) + '%</em>' : '') + '</span>';
  }
  function render(){
    var tape = document.getElementById('tapeIn'), meta = document.getElementById('tapeMeta');
    if (!tape) return;
    if (!Q.ok){ tape.innerHTML = '<span class="q">Market data unavailable: no feed answered. No prices shown.</span>'; meta.textContent = 'NO FEED'; drawBoard(); return; }
    var stocks = Q.list.filter(function(q){ return q.kind !== 'index'; }), idx = Q.list.filter(function(q){ return q.kind === 'index'; });
    var html = stocks.concat(idx).map(item).join('');
    tape.innerHTML = html + html;
    var first = Q.list[0], mode = Q.list.every(function(q){ return q.mode === 'LAST CLOSE'; }) ? 'LAST CLOSE' : 'DELAYED 15 MIN';
    meta.innerHTML = '<b>' + mode + '</b> ' + (mode === 'LAST CLOSE' && first.date ? first.date + ' ' : '') + etFmt.format(first.time) + ' ET' + '<span class="src"> · ' + Q.source + ' · breadth: not in this feed</span>';
    drawBoard();
  }

  /* ---------- the big board inside (canvas used only for live text on a screen, not for any material) ---------- */
  var board = null, bctx = null, btex = null;
  function makeBoard(){
    if (!NY.board) return;
    board = document.createElement('canvas'); board.width = 2048; board.height = 256; bctx = board.getContext('2d');
    btex = new THREE.CanvasTexture(board); btex.colorSpace = THREE.SRGBColorSpace;
    var m = new THREE.Mesh(new THREE.PlaneGeometry(NY.board.w, NY.board.h), new THREE.MeshBasicMaterial({ map: btex, toneMapped: false }));
    m.position.set(0, NY.board.y, NY.board.z + 0.02); NY.G.int.add(m);
  }
  function drawBoard(){
    if (!bctx) return;
    bctx.fillStyle = '#05070a'; bctx.fillRect(0, 0, 2048, 256);
    bctx.font = '600 44px "JetBrains Mono", monospace'; bctx.textBaseline = 'middle';
    if (!Q.ok){ bctx.fillStyle = '#ece8dd'; bctx.fillText('MARKET DATA UNAVAILABLE', 40, 128); btex.needsUpdate = true; return; }
    var x = 30, row = 0;
    Q.list.forEach(function(q){
      var ch = q.prevClose != null ? q.price - q.prevClose : 0, s = q.symbol.replace('Dow Jones Industrial Average', 'DOW').replace('Nasdaq Composite', 'NASDAQ') + ' ' + fmtNum(q.price);
      var w = bctx.measureText(s).width + 40; if (x + w > 2040){ x = 30; row++; }
      if (row > 2) return;
      bctx.fillStyle = ch > 0 ? '#5fd38a' : ch < 0 ? '#ff6b5c' : '#ece8dd'; bctx.fillText(s, x, 46 + row * 80); x += w;
    });
    bctx.font = '500 26px "JetBrains Mono", monospace'; bctx.fillStyle = '#8fa7ab';
    var f = Q.list[0]; bctx.fillText((f.mode === 'LAST CLOSE' ? 'LAST CLOSE ' + (f.date || '') : 'DELAYED 15 MIN') + ' · ' + etFmt.format(f.time) + ' ET', 30, 236);
    btex.needsUpdate = true;
  }

  /* ---------- bell: a synthesized brass strike, sound off by default ---------- */
  var actx = null; NY.sound = false;
  function strike(){
    if (!NY.sound) return;
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    var t0 = actx.currentTime, end = t0 + 10;
    for (var n = 0; n < 10; n++){   /* an electric bell rings: ten strikes over ten seconds */
      [[523, 1], [1316, 0.45], [2193, 0.25], [3150, 0.12]].forEach(function(h){
        var o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = h[0]; o.type = 'sine';
        var s = t0 + n * 0.98; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.16 * h[1], s + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, Math.min(end + 1.5, s + 2.2));
        o.connect(g).connect(actx.destination); o.start(s); o.stop(s + 2.3);
      });
    }
  }
  var bellUntil = 0, swell = 0;
  NY.ringBell = function(kind){
    /* kind: 'Opening bell', 'Closing bell' or 'DEMO BELL' (the button). Never rung without one of those labels. */
    bellUntil = performance.now() + 10000; swell = 1;
    strike();
    var b = document.getElementById('bellTag'); if (b){ b.textContent = kind; b.classList.add('on'); clearTimeout(b._t); b._t = setTimeout(function(){ b.classList.remove('on'); }, 10000); }
    var tape = document.getElementById('tape'); if (tape){ tape.classList.add('burst'); setTimeout(function(){ tape.classList.remove('burst'); }, 2400); }
    fetchQuotes();
    (NY.bellHooks || []).forEach(function(f){ f(kind); });
    if (NY.flag){ NY.flag.visible = true; }
  };

  /* ---------- banners: only from banners.json, each with its date; none is invented ---------- */
  NY.banners = [];
  fetch('banners.json').then(function(r){ return r.json(); }).then(function(list){ NY.banners = Array.isArray(list) ? list : []; banner(); }).catch(function(){ banner(); });
  function banner(){
    var el = document.getElementById('bannerTag'); if (!el) return;
    var today = NY.nyParts(Date.now()), k = key(today), cur = NY.banners.filter(function(b){ return b.from <= k && (!b.to || b.to >= k); });
    el.textContent = cur.length ? cur.map(function(b){ return b.text + ' (' + b.from + ')'; }).join(' · ') : 'Facade banners: none verified for ' + k;
  }

  /* ---------- clock HUD ---------- */
  var dFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  function dur(ms){ var s = Math.max(0, Math.round(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return (d ? d + 'd ' : '') + (d || h ? h + 'h ' : '') + m + 'm' + (d ? '' : ' ' + (s % 60) + 's'); }
  var last = 0, lastCode = null;
  NY.updaters.push(function(dt, t){
    var now = Date.now(), sc = status(sceneMs());
    NY.crowdTarget = Math.min(1, crowdFor(sceneMs()) + swell * 0.35);
    swell = Math.max(0, swell - dt / 12);
    if (NY.flagU) NY.flagU.uWind.value = 0.3 + swell * 1.4;
    if (NY.flag) NY.flag.visible = NY.lightState === 'Night' || performance.now() < bellUntil || NY.Q.get('flag') === '1';
    if (now - last < 500) return; last = now;
    var s = status(now);
    var el = document.getElementById('mkt'); if (!el) return;
    el.innerHTML = '<span class="code c-' + s.code.replace(/ /g, '') + '">' + s.code + '</span>' +
      '<span class="lbl">NOW</span><span>' + dFmt.format(now) + ' ET</span>' +
      (s.next ? '<span class="lbl">NEXT</span><span>' + s.next.name + ' · ' + dFmt.format(s.next.at) + ' · in ' + dur(s.next.at - now) + '</span>' : '') +
      '<span class="lbl">NOTE</span><span>' + s.note + (s.arca ? ' · ' + s.arca : '') + '</span>' +
      '<span class="lbl">SCENE</span><span>Fri 11 Dec 2026 ' + String(Math.floor(sc.min / 60)).padStart(2, '0') + ':' + String(Math.round(sc.min % 60)).padStart(2, '0') + ' ET · ' + sc.code + ' · crowd ' + (NY.peopleCount ? NY.peopleCount() : 0) + '</span>';
    /* a live run rings the real bells, labelled */
    if (lastCode && lastCode !== s.code){
      if ((s.code === 'OPEN' || s.code === 'EARLY CLOSE') && lastCode === 'PRE OPEN') NY.ringBell('Opening bell');
      if (s.code === 'CLOSED' && (lastCode === 'CLOSING IMBALANCE')) NY.ringBell('Closing bell');
    }
    lastCode = s.code;
  });

  makeBoard();
  fetchQuotes();
  setInterval(fetchQuotes, 60000);
})();
