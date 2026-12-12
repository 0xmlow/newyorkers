/* ships.js: the 2026 fleet. OWNER: Opus (hull math, rig), Neon (paint).
   Permanent: Wavertree (1885, iron full rigged ship) on the west side of Pier 16 and the lightship Ambrose (1907) on the
   east side, both on their OSM hull outlines, bows to the shore. Seasonal from 29 May 2026: the schooner Pioneer and the
   tug W.O. Decker. The scene date is 11 December 2026, so they are built but hidden unless the season control shows
   them (BB.showSeasonal); their berths are estimated and flagged.

   Hulls are lofted: stations along the length, each a half section (round bilge, a fullness curve that fines to the
   stem), mirrored, with the paint bands cut exactly at their heights so the waterline and the boot top are sharp.
   Dimensions are the handoff's (section 4). */
(function(){
  "use strict";
  var BB = window.BB, THREE = window.THREE, G = BB.G, M = BB.MAT, S = BB.SPEC, WL = BB.WL;
  var V = function(x, y, z){ return new THREE.Vector3(x, y, z); };
  BB.ships = {};

  /* ---------- hull loft ----------
     o: L length on deck, B beam, draft, free (freeboard amidships), sheer (rise at the ends), bands [[yTop, colour]...]
     from the keel up (y relative to the waterline), fineBow, fineStern, transom (half width fraction at the stern) */
  function hullGeo(o){
    var NS = 56, pos = [], col = [], uv = [], idx = [];
    var c = new THREE.Color();
    function fl(t){   /* t: 0 stern .. 1 bow */
      var bow = Math.max(0, (t - o.fineBow) / (1 - o.fineBow)), st = Math.max(0, (o.fineStern - t) / o.fineStern);
      return Math.max(0.0, (1 - Math.pow(bow, 1.7)) * (1 - (1 - o.transom) * Math.pow(st, 1.6)));
    }
    function deckY(t){ var u = 2 * t - 1; return o.free + o.sheer * (u > 0 ? Math.pow(u, 2) * (o.sheerBow || 1) : u * u); }
    function sec(f){ return Math.pow(Math.min(1, f / 0.42), 0.38); }   /* f: fraction of keel to deck; round bilge, wall sided above */
    var rows = [];
    for (var i = 0; i <= NS; i++){
      var t = i / NS, x = (t - 0.5) * o.L, yd = deckY(t), yk = -o.draft * (t > 0.93 ? 1 - (t - 0.93) / 0.07 * 0.85 : 1);
      if (t < 0.04) yk = -o.draft * (0.4 + t / 0.04 * 0.6);
      var ys = [];
      for (var k = 0; k <= 10; k++) ys.push(yk + (yd - yk) * (k / 10));
      o.bands.forEach(function(b){ if (b[0] > yk && b[0] < yd){ ys.push(b[0] - 0.001); ys.push(b[0] + 0.001); } });
      ys.sort(function(a, b){ return a - b; });
      var hb = o.B / 2 * fl(t), ring = [];
      ys.forEach(function(y){
        var f = (y - yk) / (yd - yk), w = hb * sec(f) * (1 - 0.03 * Math.max(0, f - 0.85) / 0.15);
        ring.push([x, y, w]);
      });
      rows.push(ring);
    }
    /* starboard (+z) and port (-z), each a grid of rows; rows can differ in sample count, so resample to a fixed count */
    var NR = 24;
    function sampleRow(ring, j){ var f = j / (NR - 1) * (ring.length - 1), a = Math.floor(f), b = Math.min(ring.length - 1, a + 1), u = f - a; return [ring[a][0], ring[a][1] + (ring[b][1] - ring[a][1]) * u, ring[a][2] + (ring[b][2] - ring[a][2]) * u, ring[u < 0.5 ? a : b][1]]; }
    [1, -1].forEach(function(sd){
      var base = pos.length / 3;
      rows.forEach(function(ring){
        for (var j = 0; j < NR; j++){
          var p = sampleRow(ring, j);
          pos.push(p[0], p[1], p[2] * sd); uv.push(p[0], p[1]);
          var cy = p[1], cc = o.bands[o.bands.length - 1][1];
          for (var b = 0; b < o.bands.length; b++){ if (cy < o.bands[b][0]){ cc = o.bands[b][1]; break; } }
          c.set(cc); col.push(c.r, c.g, c.b);
        }
      });
      for (var i = 0; i < rows.length - 1; i++) for (var j = 0; j < NR - 1; j++){
        var a = base + i * NR + j, b2 = a + NR, c1 = a + 1, d = b2 + 1;
        if (sd > 0) idx.push(a, b2, c1, c1, b2, d); else idx.push(a, c1, b2, c1, d, b2);
      }
    });
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    /* deck outline: for the deck plating and bulwarks */
    var edge = rows.map(function(r, i){ return [r[r.length - 1][0], r[r.length - 1][1], r[r.length - 1][2]]; });
    /* transom: a fan at the stern station */
    var r0 = rows[0], tp = [], tc = [];
    for (var k2 = 0; k2 < r0.length - 1; k2++){
      var A = r0[k2], B2 = r0[k2 + 1];
      tp.push(A[0], A[1], A[2], A[0], A[1], -A[2], B2[0], B2[1], B2[2], B2[0], B2[1], B2[2], A[0], A[1], -A[2], B2[0], B2[1], -B2[2]);
      for (var q = 0; q < 6; q++){ var yy = q < 2 || q === 4 ? A[1] : B2[1]; var cc2 = o.bands[o.bands.length - 1][1]; for (var bb = 0; bb < o.bands.length; bb++) if (yy < o.bands[bb][0]){ cc2 = o.bands[bb][1]; break; } c.set(cc2); tc.push(c.r, c.g, c.b); }
    }
    var tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3));
    var tuv = []; for (var z = 0; z < tp.length; z += 3) tuv.push(tp[z + 2], tp[z + 1]); tg.setAttribute('uv', new THREE.Float32BufferAttribute(tuv, 2)); tg.computeVertexNormals();
    return { hull: g, transom: tg, edge: edge, deckY: deckY, fl: fl };
  }
  function hullMat(){
    var m = BB.pbr('blue_metal_plate', { noDiff: true, metal: 0, normalScale: 0.5, ao: 0.8 });   /* smooth plated steel with seams, not corrugated (audit fix 1) */
    m.vertexColors = true; m.roughness = 0.55; m.side = THREE.DoubleSide; return m;
  }
  /* deck plating between the two sheer lines, planks along the ship */
  function deckGeo(edge, inset){
    var pos = [], uv = [];
    for (var i = 0; i < edge.length - 1; i++){
      var a = edge[i], b = edge[i + 1], wa = Math.max(0, a[2] - inset), wb = Math.max(0, b[2] - inset), ya = a[1] - 0.05, yb = b[1] - 0.05;
      pos.push(a[0], ya, -wa, b[0], yb, -wb, b[0], yb, wb, a[0], ya, -wa, b[0], yb, wb, a[0], ya, wa);
      uv.push(-wa, a[0], -wb, b[0], wb, b[0], -wa, a[0], wb, b[0], wa, a[0]);
    }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    return g;
  }
  /* bulwark: a wall following the sheer line, h tall, plus a timber cap rail */
  function bulwark(grp, edge, h, matOut, capMat, from, to){
    from = from || 0; to = to == null ? edge.length - 1 : to;
    [1, -1].forEach(function(sd){
      var pos = [], uv = [];
      for (var i = from; i < to; i++){
        var a = edge[i], b = edge[i + 1];
        var A0 = [a[0], a[1], a[2] * sd], B0 = [b[0], b[1], b[2] * sd];
        pos.push(A0[0], A0[1], A0[2], B0[0], B0[1], B0[2], B0[0], B0[1] + h, B0[2], A0[0], A0[1], A0[2], B0[0], B0[1] + h, B0[2], A0[0], A0[1] + h, A0[2]);
        uv.push(a[0], a[1], b[0], b[1], b[0], b[1] + h, a[0], a[1], b[0], b[1] + h, a[0], a[1] + h);
      }
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
      var m = new THREE.Mesh(g, matOut); m.castShadow = true; m.receiveShadow = true; grp.add(m);
      var pts = []; for (var j = from; j <= to; j += 2) pts.push(V(edge[j][0], edge[j][1] + h, edge[j][2] * sd));
      if (pts.length > 1){ var cm = new THREE.Mesh(BB.tubeGeo(pts, 0.09, pts.length * 3, 5), capMat); cm.castShadow = true; grp.add(cm); }
    });
  }
  function add(grp, geo, mat, opt){ var m = new THREE.Mesh(geo, mat); m.castShadow = !(opt && opt.noShadow); m.receiveShadow = true; grp.add(m); return m; }
  function box(grp, mat, w, h, d, x, y, z, ry){ var m = add(grp, BB.boxGeo(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry || 0; return m; }
  function cyl(grp, mat, r0, r1, h, x, y, z, seg){ var m = add(grp, new THREE.CylinderGeometry(r0, r1, h, seg || 10), mat); m.position.set(x, y, z); return m; }
  function rope(grp, a, b, r, mat, sag){
    var g;
    if (sag){ var mid = a.clone().lerp(b, 0.5); mid.y -= sag; g = BB.tubeGeo([a, a.clone().lerp(mid, 0.5).setY((a.y + mid.y) / 2 - sag * 0.25), mid, mid.clone().lerp(b, 0.5).setY((mid.y + b.y) / 2 - sag * 0.25), b], r, 16, 4); }
    else g = BB.lineTube(a, b, r, 4);
    var m = new THREE.Mesh(g, mat || M.tar); m.castShadow = true; grp.add(m); return m;
  }
  /* place a ship: local +x is the bow; the bow points to the shore (-z in the scene) */
  function place(grp, cx, cz){ grp.position.set(cx, WL, cz); grp.rotation.y = Math.PI / 2; G.ships.add(grp); grp.updateMatrixWorld(true); }

  /* ======================= WAVERTREE ======================= */
  (function(){
    var W = S.WAVERTREE, L = W.deck, B = W.beam, grp = new THREE.Group(); grp.name = 'Wavertree';
    var paintBlack = '#17191b', paintWhite = '#e6e3dc', boot = '#7a2219', bottom = '#5a1e16';
    /* from the Commons reference (refs/Wavertree_VZ_jeh.JPG): white topsides, a black sheer strake, red boot top */
    var H = hullGeo({ L: L, B: B, draft: 5.6, free: 4.6, sheer: 1.1, sheerBow: 1.4, fineBow: 0.62, fineStern: 0.22, transom: 0.55,
      bands: [[-0.05, bottom], [0.55, boot], [3.3, paintWhite], [99, paintBlack]] });
    var hm = hullMat();
    add(grp, H.hull, hm); add(grp, H.transom, hm);
    add(grp, deckGeo(H.edge, 0.35), M.shipDeck, { noShadow: true });
    bulwark(grp, H.edge, 1.15, M.hullBlack, M.spar);
    /* painted ports: a row of white squares along the black sheer strake, as in the reference photographs */
    for (var pp = 0.12; pp < 0.9; pp += 0.024){
      var px = (pp - 0.5) * L, py = H.deckY(pp) - 0.65, pw = B / 2 * H.fl(pp);
      [1, -1].forEach(function(sd){ var q = box(grp, M.hullWhite, 0.75, 0.6, 0.04, px, py, sd * (pw + 0.03)); });
    }
    /* raised poop aft and a forecastle forward */
    var poopEnd = Math.round(H.edge.length * 0.16), fcStart = Math.round(H.edge.length * 0.88);
    var poopY = H.deckY(0.08) + 1.6;
    box(grp, M.shipDeck, L * 0.16, 0.2, B * 0.8, -L / 2 + L * 0.09, poopY, 0);
    box(grp, M.hullWhite, 0.25, 1.6, B * 0.8, -L / 2 + L * 0.17, poopY - 0.8, 0);
    box(grp, M.shipDeck, L * 0.1, 0.2, B * 0.62, L / 2 - L * 0.08, H.deckY(0.93) + 1.5, 0);
    box(grp, M.hullWhite, 0.25, 1.5, B * 0.62, L / 2 - L * 0.13, H.deckY(0.87) + 0.75, 0);
    /* midship deckhouse, galley house, hatches, capstan, wheel */
    var dY = H.deckY(0.5);
    box(grp, M.hullWhite, 11, 2.4, 4.6, 2, dY + 1.2, 0);
    box(grp, M.shipDeck, 11.4, 0.15, 5.0, 2, dY + 2.45, 0);
    [[-1, 1], [4, 1], [6.5, -1]].forEach(function(d){ box(grp, M.trimDark, 0.9, 1.9, 0.06, 2 + d[0], dY + 0.95, d[1] * 2.31); });
    for (var w = -3; w <= 6; w += 2.2) [1, -1].forEach(function(sd){ box(grp, M.glass, 0.6, 0.6, 0.05, 2 + w, dY + 1.6, sd * 2.31); });
    [[-12, 3.6], [16, 3.2], [24, 2.6]].forEach(function(h){ box(grp, M.shipDeck, h[1], 0.7, 3.2, h[0], dY + 0.35, 0); box(grp, M.tar, h[1] - 0.3, 0.06, 2.9, h[0], dY + 0.72, 0); });
    cyl(grp, M.blackIron, 0.5, 0.6, 1.0, L / 2 - 12, H.deckY(0.85) + 0.5, 0, 14);
    var whx = -L / 2 + 3.2; cyl(grp, M.spar, 0.08, 0.08, 1.2, whx, poopY + 0.7, 0, 8);
    var wheel = add(grp, new THREE.TorusGeometry(0.75, 0.05, 6, 24), M.spar); wheel.position.set(whx, poopY + 1.25, 0); wheel.rotation.y = Math.PI / 2;
    for (var sp = 0; sp < 10; sp++){ var a = sp / 10 * Math.PI * 2; rope(grp, V(whx, poopY + 1.25, 0), V(whx, poopY + 1.25 + Math.sin(a) * 0.95, Math.cos(a) * 0.95), 0.025, M.spar); }
    /* ---- the rig: fore, main, mizzen; masts in three sections; five yards on fore and main, four on the mizzen ---- */
    var RIG = W.rig - 0.0;   /* 167 ft, truck above the waterline */
    var masts = [{ name: 'fore', x: L * 0.215, h: RIG * 0.95, yard: 22.5 }, { name: 'main', x: -L * 0.02, h: RIG, yard: 24.4 }, { name: 'mizzen', x: -L * 0.255, h: RIG * 0.82, yard: 18.5 }];
    var tops = [];
    masts.forEach(function(m, mi){
      var base = H.deckY(0.5 + m.x / L), h = m.h, lowH = h * 0.42, topH = h * 0.72;
      cyl(grp, M.hullWhite, 0.42, 0.5, lowH - base + 2, m.x, (lowH + base - 2) / 2, 0, 16);       /* iron lower mast, painted */
      cyl(grp, M.spar, 0.26, 0.34, topH - lowH + 3, m.x + 0.6, (topH + lowH) / 2 + 1.5 - 1.5, 0, 12); /* topmast */
      cyl(grp, M.spar, 0.12, 0.2, h - topH + 2, m.x + 1.0, (h + topH) / 2, 0, 10);                  /* topgallant and royal pole */
      box(grp, M.shipDeck, 4.2, 0.25, 5.2, m.x, lowH, 0);                                         /* the top */
      box(grp, M.spar, 2.4, 0.2, 3.2, m.x + 0.6, topH, 0);                                         /* crosstrees */
      box(grp, M.hullBlack, 1.0, 0.5, 0.9, m.x, lowH + 0.4, 0);                                     /* cap */
      cyl(grp, M.spar, 0.22, 0.22, 0.3, m.x + 1.0, h + 1.15, 0, 10);                                /* truck */
      var yards = mi === 2 ? [0.36, 0.5, 0.63, 0.78] : [0.36, 0.48, 0.6, 0.74, 0.86];
      yards.forEach(function(f, k){
        var yy = h * f, len = m.yard * (1 - k * 0.15), r = 0.28 - k * 0.04, xm = m.x + (f > 0.42 ? (f > 0.72 ? 1.0 : 0.6) : 0) + 0.5;
        var yd = add(grp, new THREE.CylinderGeometry(r * 0.55, r, len / 2, 10), M.hullWhite); yd.rotation.x = Math.PI / 2; yd.position.set(xm, yy, len / 4);
        var yd2 = add(grp, new THREE.CylinderGeometry(r * 0.55, r, len / 2, 10), M.hullWhite); yd2.rotation.x = -Math.PI / 2; yd2.position.set(xm, yy, -len / 4);
        /* the sail furled along the top of the yard */
        var furl = add(grp, new THREE.CapsuleGeometry(r * 1.25, len * 0.86, 4, 10), M.sail); furl.rotation.x = Math.PI / 2; furl.position.set(xm + 0.15, yy + r * 1.1, 0); furl.scale.set(1, 1, 0.85);
        /* lifts and footropes */
        [1, -1].forEach(function(sd){
          rope(grp, V(xm, yy + 2.2, 0), V(xm, yy, sd * len / 2 * 0.96), 0.02);
          rope(grp, V(xm - 0.25, yy - 0.15, sd * 0.3), V(xm - 0.25, yy - 0.15, sd * len / 2 * 0.95), 0.02, M.tar, 0.7);
        });
      });
      /* standing rigging: lower shrouds to the channels, topmast shrouds to the top's edge, ratlines on the lowers */
      [1, -1].forEach(function(sd){
        var hbh = B / 2 * H.fl(0.5 + m.x / L) + 0.3;
        for (var s = 0; s < 5; s++){
          var cx = m.x - 1.2 - s * 0.85, chain = V(cx, H.deckY(0.5 + cx / L) - 0.4, sd * hbh);
          rope(grp, V(m.x, lowH - 0.3, sd * 0.4), chain, 0.04);
          if (s < 4){ rope(grp, V(m.x + 0.6, topH - 0.2, sd * 0.3), V(m.x - 0.4 - s * 0.6, lowH + 0.1, sd * 2.5), 0.03); }
        }
        for (var rl = 1; rl < 16; rl++){
          var f = rl / 16, y = H.deckY(0.5 + m.x / L) + 0.6 + (lowH - H.deckY(0.5 + m.x / L) - 1.2) * f, zz = sd * (hbh + (0.4 - hbh) * f);
          rope(grp, V(m.x - 1.2 + (-1.2 + 1.2) * f, y, zz), V(m.x - 4.6 + (4.6 - 0.2) * f, y, zz), 0.012);
        }
        /* backstays from the topmast and royal heads to the rail aft */
        rope(grp, V(m.x + 0.6, topH, sd * 0.2), V(m.x - 9, H.deckY(0.5 + (m.x - 9) / L) + 0.8, sd * (B / 2 - 0.1)), 0.03);
        rope(grp, V(m.x + 1.0, h, sd * 0.1), V(m.x - 11, H.deckY(0.5 + (m.x - 11) / L) + 0.8, sd * (B / 2 - 0.2)), 0.025);
      });
      tops.push({ x: m.x, low: lowH, top: topH, h: h });
    });
    /* bowsprit and jibboom: out over the bow (sparred length 325 ft less 263 on deck = 62 ft beyond the hull, both ends) */
    var bowX = L / 2, bowY = H.deckY(1) + 0.6, outLen = (W.sparred - W.deck) * 0.82, ang = 0.18;
    var bs = V(bowX - 3, bowY - 0.4, 0), bt = V(bowX + outLen, bowY + Math.sin(ang) * outLen, 0);
    rope(grp, bs, bowX - 3 + (outLen + 3) * 0.55 > 0 ? bs.clone().lerp(bt, 0.55) : bt, 0.36, M.spar);
    rope(grp, bs.clone().lerp(bt, 0.45), bt, 0.18, M.spar);
    rope(grp, bt, V(bowX - 0.5, 0.6, 0), 0.04);                                   /* bobstay */
    [1, -1].forEach(function(sd){ rope(grp, bs.clone().lerp(bt, 0.5), V(bowX - 2, H.deckY(0.97) - 0.4, sd * 2.2), 0.03); });
    /* forestays and jibstays: fore topmast and topgallant heads to the boom; main to fore; mizzen to main */
    rope(grp, V(tops[0].x, tops[0].low, 0), bs.clone().lerp(bt, 0.2), 0.05);
    rope(grp, V(tops[0].x + 0.6, tops[0].top, 0), bs.clone().lerp(bt, 0.62), 0.035);
    rope(grp, V(tops[0].x + 1.0, tops[0].h - 1, 0), bt, 0.03);
    rope(grp, V(tops[1].x, tops[1].low, 0), V(tops[0].x - 0.4, H.deckY(0.72) + 1.2, 0), 0.05);
    rope(grp, V(tops[1].x + 0.6, tops[1].top, 0), V(tops[0].x, tops[0].low + 0.4, 0), 0.035);
    rope(grp, V(tops[1].x + 1.0, tops[1].h - 1, 0), V(tops[0].x + 0.6, tops[0].top, 0), 0.03);
    rope(grp, V(tops[2].x, tops[2].low, 0), V(tops[1].x - 0.4, tops[1].low * 0.5, 0), 0.04);
    rope(grp, V(tops[2].x + 0.6, tops[2].top, 0), V(tops[1].x, tops[1].low + 0.3, 0), 0.03);
    /* jibs furled along the boom */
    var jib = add(grp, new THREE.CapsuleGeometry(0.22, outLen * 0.6, 4, 8), M.sail); jib.position.copy(bs.clone().lerp(bt, 0.62)).add(V(0, 0.3, 0)); jib.rotation.z = Math.PI / 2 + ang;
    /* spanker gaff and boom on the mizzen */
    var mz = tops[2];
    rope(grp, V(mz.x - 0.5, H.deckY(0.24) + 3.2, 0), V(mz.x - 15, H.deckY(0.06) + 3.6, 0), 0.16, M.spar);
    rope(grp, V(mz.x - 0.5, mz.low - 1.0, 0), V(mz.x - 12, mz.low + 2.6, 0), 0.13, M.spar);
    var spk = add(grp, new THREE.CapsuleGeometry(0.28, 11, 4, 8), M.sail); spk.position.set(mz.x - 7, mz.low - 0.3 + 1.6, 0); spk.rotation.z = Math.PI / 2 - 0.3;
    /* figurehead stand in: a carved trail board on each bow, gilt */
    [1, -1].forEach(function(sd){ var tb = box(grp, M.brass, 3.2, 0.5, 0.06, bowX - 2.2, H.deckY(0.97) - 0.6, sd * 1.2); tb.rotation.y = -sd * 0.45; });
    /* the gangway to Pier 16 (port side, landing at the pier edge) */
    grp.userData = { L: L, B: B };
    place(grp, -41.3, 89.2);
    var gw = new THREE.Group(); G.ships.add(gw);
    var gA = V(-33.2, 0.1, 74), gB = V(-35.6, WL + H.deckY(0.66) + 0.1, 74);
    var gLen = gA.distanceTo(gB), gm = add(gw, BB.boxGeo(gLen, 0.08, 1.2), M.shipDeck); gm.position.copy(gA).lerp(gB, 0.5); gm.rotation.z = Math.atan2(gB.y - gA.y, gB.x - gA.x); gm.rotation.y = Math.PI;
    [0.6, -0.6].forEach(function(o){ rope(gw, V(gA.x, gA.y + 1, gA.z + o), V(gB.x, gB.y + 1, gB.z + o), 0.025, M.stainless); });
    BB.ships.wavertree = { grp: grp, len: L, beam: B, rig: RIG, bow: grp.localToWorld(V(L / 2, 0, 0)), stern: grp.localToWorld(V(-L / 2, 0, 0)) };
    /* mooring lines: bow, spring and stern lines to the Pier 16 bollards */
    [[L / 2 - 4, -31.6, 50], [L / 2 - 20, -31.6, 72], [-L / 2 + 22, -31.6, 116], [-L / 2 + 4, -31.6, 127]].forEach(function(m){
      var a = grp.localToWorld(V(m[0], H.deckY(0.5 + m[0] / L) + 1.0, -(B / 2) * H.fl(0.5 + m[0] / L))), b = V(m[1], 0.55, m[2]);
      rope(G.ships, a, b, 0.045, M.ropeTan, 0.9);
    });
  })();

  /* ======================= AMBROSE (LV-87) ======================= */
  (function(){
    var A = S.AMBROSE, L = A.len, B = A.beam, grp = new THREE.Group(); grp.name = 'Ambrose';
    var red = '#9c1c16', white = '#e9e6de', bottom = '#3a1a14';
    var H = hullGeo({ L: L, B: B, draft: 3.9, free: 3.0, sheer: 0.7, sheerBow: 1.8, fineBow: 0.66, fineStern: 0.3, transom: 0.2,
      bands: [[-0.1, bottom], [99, red]] });
    var hm = hullMat();
    add(grp, H.hull, hm); add(grp, H.transom, hm);
    add(grp, deckGeo(H.edge, 0.3), M.shipDeck, { noShadow: true });
    bulwark(grp, H.edge, 0.95, M.ambroseRed, M.hullWhite);
    /* AMBROSE in white block letters on both sides amidships (the lightship's station name, as painted) */
    var cnv = document.createElement('canvas'); cnv.width = 1024; cnv.height = 160;
    var x2 = cnv.getContext('2d'); x2.clearRect(0, 0, 1024, 160); x2.fillStyle = '#f2efe6'; x2.font = '700 128px Archivo, "Helvetica Neue", Helvetica, sans-serif'; x2.textAlign = 'center'; x2.textBaseline = 'middle';
    if (x2.letterSpacing !== undefined) x2.letterSpacing = '18px';
    x2.fillText('AMBROSE', 512, 84);
    var lt = new THREE.CanvasTexture(cnv); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 8;
    var lm = new THREE.MeshStandardMaterial({ map: lt, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false });
    [1, -1].forEach(function(sd){
      var p = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.2), lm);
      p.position.set(-0.5, 1.55, sd * (B / 2 * H.fl(0.49) + 0.04)); p.rotation.y = sd > 0 ? 0 : Math.PI; grp.add(p);
    });
    var dY = H.deckY(0.5);
    /* deckhouse, pilot house, funnel, ventilators, boats */
    box(grp, M.hullWhite, 15, 2.3, 5.4, -2, dY + 1.15, 0);
    box(grp, M.shipDeck, 15.4, 0.12, 5.8, -2, dY + 2.36, 0);
    box(grp, M.hullWhite, 3.6, 2.2, 3.8, 4.2, dY + 3.4, 0);
    for (var w = -1; w <= 1; w++) box(grp, M.glass, 0.8, 0.7, 0.05, 6.02, dY + 3.7, w * 1.1).rotation.y = Math.PI / 2;
    for (var p2 = -8; p2 <= 3; p2 += 1.8) [1, -1].forEach(function(sd){ var po = add(grp, new THREE.CylinderGeometry(0.22, 0.22, 0.06, 14), M.brass); po.rotation.x = Math.PI / 2; po.position.set(p2, dY + 1.4, sd * 2.71); });
    var funnelMat = M.paint(0xc9b68a, 0.6);
    cyl(grp, funnelMat, 0.75, 0.8, 4.2, -3.5, dY + 2.3 + 2.1, 0, 20);
    cyl(grp, M.hullBlack, 0.77, 0.77, 0.9, -3.5, dY + 2.3 + 4.2 - 0.45, 0, 20);
    [[1.0, 1.4], [-7.5, 1.4]].forEach(function(v){ cyl(grp, M.hullWhite, 0.25, 0.25, 1.6, v[0], dY + 2.4 + 0.8, v[1], 10); var c2 = add(grp, new THREE.TorusGeometry(0.35, 0.14, 8, 14, Math.PI), M.ambroseRed); c2.position.set(v[0] + 0.3, dY + 2.4 + 1.65, v[1]); c2.rotation.y = Math.PI / 2; });
    [1, -1].forEach(function(sd){ var bt = add(grp, new THREE.CapsuleGeometry(0.7, 4.2, 4, 10), M.hullWhite); bt.rotation.z = Math.PI / 2; bt.scale.set(1, 1, 1.1); bt.position.set(-8.5, dY + 3.3, sd * 2.0); });
    /* the two masts with their lantern galleries; rig 67 ft above the waterline */
    [{ x: 11.5, h: A.rig }, { x: -12, h: A.rig * 0.96 }].forEach(function(m){
      var base = H.deckY(0.5 + m.x / L);
      cyl(grp, M.hullWhite, 0.32, 0.4, m.h - base, m.x, (m.h + base) / 2, 0, 14);
      var gy = m.h - 4.2;
      cyl(grp, M.blackIron, 1.4, 1.4, 0.12, m.x, gy - 0.9, 0, 18);
      for (var k = 0; k < 12; k++){ var a = k / 12 * Math.PI * 2; cyl(grp, M.blackIron, 0.03, 0.03, 1.0, m.x + Math.cos(a) * 1.35, gy - 0.4, Math.sin(a) * 1.35, 6); }
      var ring = add(grp, new THREE.TorusGeometry(1.35, 0.035, 6, 28), M.blackIron); ring.rotation.x = Math.PI / 2; ring.position.set(m.x, gy + 0.1, 0);
      var lantern = add(grp, new THREE.CylinderGeometry(0.7, 0.7, 1.4, 12), M.lampGlow, { noShadow: true }); lantern.position.set(m.x, gy + 0.6, 0);
      cyl(grp, M.blackIron, 0.85, 0.15, 0.5, m.x, gy + 1.55, 0, 12);
      [1, -1].forEach(function(sd){ for (var s = 0; s < 3; s++) rope(grp, V(m.x, gy - 1, sd * 0.3), V(m.x - 1.5 - s, H.deckY(0.5 + (m.x - 1.5 - s) / L) + 0.9, sd * (B / 2 - 0.3)), 0.025); });
    });
    rope(grp, V(11.5, A.rig - 5.2, 0), V(L / 2 - 0.4, H.deckY(1) + 0.9, 0), 0.03);
    rope(grp, V(11.5, A.rig - 5.6, 0), V(-12, A.rig - 5.6, 0), 0.025, M.tar, 0.5);
    /* mushroom anchor at the bow hawse */
    cyl(grp, M.blackIron, 0.12, 0.12, 2.0, L / 2 - 2, 1.2, 2.6, 8);
    place(grp, 0.15, 114.9);
    BB.ships.ambrose = { grp: grp, len: L, beam: B, rig: A.rig };
    [[L / 2 - 3, -6.2, 92], [-L / 2 + 4, -6.2, 125]].forEach(function(m){
      var a = grp.localToWorld(V(m[0], H.deckY(0.5 + m[0] / L) + 0.9, (B / 2) * H.fl(0.5 + m[0] / L))), b = V(m[1], 0.55, m[2]);
      rope(G.ships, a, b, 0.04, M.ropeTan, 0.6);
    });
    /* gangway from the pier's east edge */
    var gA = V(-5.4, 0.1, 106), gB = V(-3.3, WL + H.deckY(0.4) + 0.1, 106), gw = new THREE.Group(); G.ships.add(gw);
    var gm = add(gw, BB.boxGeo(gA.distanceTo(gB), 0.08, 1.1), M.shipDeck); gm.position.copy(gA).lerp(gB, 0.5); gm.rotation.z = Math.atan2(gB.y - gA.y, gB.x - gA.x);
  })();

  /* ======================= seasonal: PIONEER and W.O. DECKER ======================= */
  var seasonal = new THREE.Group(); seasonal.name = 'seasonal'; G.ships.add(seasonal);
  (function(){
    var P = S.PIONEER, L = P.deck, B = P.beam, grp = new THREE.Group(); grp.name = 'Pioneer';
    var H = hullGeo({ L: L * 1.02, B: B, draft: 1.8, free: 1.4, sheer: 0.5, sheerBow: 1.5, fineBow: 0.6, fineStern: 0.25, transom: 0.5, bands: [[-0.05, '#6b2a1e'], [0.2, '#ece9e0'], [99, '#17191b']] });
    var hm = hullMat(); add(grp, H.hull, hm); add(grp, H.transom, hm); add(grp, deckGeo(H.edge, 0.2), M.shipDeck, { noShadow: true });
    bulwark(grp, H.edge, 0.55, M.hullBlack, M.spar);
    box(grp, M.spar, 4, 0.9, 2.4, -6, H.deckY(0.4) + 0.45, 0);
    /* two gaff rigged masts, 76.6 ft rig, sails furled on the booms */
    [{ x: 6, h: P.rig * 0.92 }, { x: -3, h: P.rig }].forEach(function(m){
      cyl(grp, M.spar, 0.14, 0.24, m.h - 1, m.x, m.h / 2 + 0.5, 0, 10);
      rope(grp, V(m.x - 0.3, H.deckY(0.5 + m.x / L) + 1.6, 0), V(m.x - (m.x > 0 ? 8 : 12), H.deckY(0.5 + (m.x - 10) / L) + 1.9, 0), 0.1, M.spar);
      var f = add(grp, new THREE.CapsuleGeometry(0.3, m.x > 0 ? 7 : 11, 4, 8), M.sail); f.rotation.z = Math.PI / 2; f.position.set(m.x - (m.x > 0 ? 4 : 6), H.deckY(0.5 + m.x / L) + 2.3, 0);
      [1, -1].forEach(function(sd){ rope(grp, V(m.x, m.h * 0.62, 0), V(m.x - 0.6, H.deckY(0.5 + m.x / L) + 0.5, sd * (B / 2 - 0.2)), 0.02); });
    });
    var bs = V(L / 2 - 1, H.deckY(1) + 0.3, 0), bt = V(L / 2 + (P.len - P.deck) * 0.6, H.deckY(1) + 1.4, 0);
    rope(grp, bs, bt, 0.14, M.spar); rope(grp, V(6, P.rig * 0.88, 0), bt, 0.02);
    place(grp, -41, 157); grp.parent.remove(grp); seasonal.add(grp);
    BB.ships.pioneer = { grp: grp, estimatedBerth: true };
  })();
  (function(){
    var D = S.DECKER, L = D.len, B = D.beam, grp = new THREE.Group(); grp.name = 'W.O. Decker';
    var H = hullGeo({ L: L, B: B, draft: 1.9, free: 1.1, sheer: 0.45, sheerBow: 1.6, fineBow: 0.58, fineStern: 0.35, transom: 0.35, bands: [[0.15, '#7a2219'], [99, '#17191b']] });
    var hm = hullMat(); add(grp, H.hull, hm); add(grp, H.transom, hm); add(grp, deckGeo(H.edge, 0.15), M.shipDeck, { noShadow: true });
    bulwark(grp, H.edge, 0.45, M.hullBlack, M.spar);
    var dY = H.deckY(0.5);
    box(grp, M.hullWhite, 6, 2.0, 3.0, -0.5, dY + 1.0, 0);
    box(grp, M.hullWhite, 2.6, 1.6, 2.8, 2.2, dY + 2.8, 0);
    box(grp, M.trimDark, 6.4, 0.12, 3.4, -0.5, dY + 2.06, 0);
    cyl(grp, M.paint(0xc9b68a, 0.6), 0.4, 0.42, 2.6, -1.2, dY + 3.3, 0, 14);
    cyl(grp, M.hullBlack, 0.43, 0.43, 0.5, -1.2, dY + 4.4, 0, 14);
    for (var k = -6; k <= 6; k += 1.4) [1, -1].forEach(function(sd){ var t = add(grp, new THREE.TorusGeometry(0.28, 0.12, 8, 12), M.rubber); t.position.set(k, dY - 0.3, sd * (B / 2 * H.fl(0.5 + k / L) + 0.05)); });
    place(grp, 0, 163); grp.parent.remove(grp); seasonal.add(grp);
    BB.ships.decker = { grp: grp, estimatedBerth: true };
  })();
  /* season: 29 May 2026 opening (handoff); the season's last day is not given, 31 October is assumed and flagged */
  BB.seasonOpen = function(y, m, d){ var v = m * 100 + d; return v >= 529 && v <= 1031; };
  BB.showSeasonal = function(on){ seasonal.visible = !!on; BB.seasonalShown = !!on; };
  BB.showSeasonal(false);
})();
