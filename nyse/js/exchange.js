/* exchange.js: 18 Broad Street (George B. Post, 1903) and the 11 Wall Street annex (Trowbridge and Livingston, 1922).
   OWNER: Opus for every dimension below, Neon for the finishes.

   Handoff values used as given (section 4): columns 52 ft tall and 5.5 ft across, six on each front plus two
   flat pilasters; giant window 96 by 50 ft; roof 156 ft; pediment about 110 ft wide; annex 258 ft, 23 levels with
   the Broad Street basement, setbacks at the 9th, 19th and 20th stories, heavy cornice above the 18th.

   Solved, not given (shown in the Measure phase with the naive value and why it fails):
     Column spacing. Naive: six columns spread over the 96 ft window, 19.2 ft centres; that leaves no room for the
       two pilasters inside the 110 ft pediment. Solved: the six columns and two pilasters as eight equal supports
       across the pediment, outer pilaster faces on the pediment ends: (110 ft - 5.5 ft) / 7 = 14.93 ft (4.55 m).
       Clear gap 9.4 ft = 1.7 diameters, the spacing the 1903 photograph shows.
     Podium height. Naive: columns from the sidewalk, which puts the pediment at 66 ft, far below "about 100 ft".
       Solved: pediment base at 100 ft minus the 52 ft order minus a 13.6 ft entablature: column bases at 34.4 ft
       (10.5 m), consistent with the 1903 photograph where the podium is about two thirds of the column height.
     Pediment rise. Not documented. 15 degree rake, read from the Commons photographs; flagged unverified. */
(function(){
  'use strict';
  var NY = window.NY, THREE = window.THREE, FT = NY.FT;

  var S = NY.SPEC = {
    colH: 52 * FT, colD: 5.5 * FT, pedW: 110 * FT, winW: 96 * FT, winH: 50 * FT, roof: 156 * FT,
    annexH: 258 * FT, annexLevels: 23,
    front: 4.0,                                  // Broad Street face of the podium (footprint edge)
    entH: 13.6 * FT, rake: 15
  };
  S.bay = (S.pedW - S.colD) / 7;                 // 4.551 m
  S.base = 100 * FT - S.colH - S.entH;           // 10.49 m, column base level
  S.entTop = S.base + S.colH + S.entH;           // 30.48 m = 100 ft
  S.pedRise = Math.tan(S.rake * Math.PI / 180) * S.pedW / 2;
  S.supports = []; for (var i = 0; i < 8; i++) S.supports.push((i - 3.5) * S.bay);
  S.naive = { spacing: S.winW / 5, pedimentBase: S.colH + S.entH };

  /* ---------- materials ---------- */
  var M = NY.M = NY.M || {};
  M.marble = NY.pbr('concrete_wall_008', { tile: 3.2, tint: 0xf3efe6, grime: 0.32, normal: 0.6 });          // Georgia marble stand in
  M.ashlar = NY.pbr('white_sandstone_blocks_02', { tile: 3.0, tint: 0xf1ede4, grime: 0.28, normal: 0.7 });
  M.carved = NY.pbr('concrete_wall_008', { tile: 1.6, tint: 0xece6da, grime: 0.42, normal: 0.9 });
  M.granite = NY.pbr('granite_wall', { tile: 2.0, tint: 0x9d9a95, grime: 0.15 });
  M.bronze = NY.plain(0x3b2c1e, 0.38, 0.9, { envMapIntensity: 1.0 });
  M.ironwork = NY.plain(0x1b1d1c, 0.5, 0.7);
  M.gilt = NY.plain(0xc7a04e, 0.3, 1.0);
  M.copperLead = NY.pbr('concrete_wall_008', { tile: 1.2, tint: 0xe8e3d8, grime: 0.5, normal: 1.1 });     // 1936 copper figures under white lead paint
  M.glass = new THREE.MeshPhysicalMaterial({ color: 0x2b3237, metalness: 0.0, roughness: 0.06, envMapIntensity: 1.25, reflectivity: 0.6, clearcoat: 0.6 });
  M.glassLit = M.glass;   // windows take emissive at night via onLight below
  M.frame = NY.plain(0x24251f, 0.45, 0.6);
  M.groove = NY.plain(0x8a857b, 0.95);

  var ext = NY.G.ext;
  var temple = new THREE.Group(); temple.name = 'temple';
  NY.target = temple;

  /* ---------- column: fluted lathe with entasis, Attic base, procedural Corinthian capital ---------- */
  var r = S.colD / 2, baseH = 0.5 * S.colD, capH = 1.17 * S.colD, shaftH = S.colH - baseH - capH;
  function shaftGeometry(){
    var pts = [], N = 28;
    for (var i = 0; i <= N; i++){
      var t = i / N, k = 1 - 0.14 * Math.pow(t, 1.4) + 0.022 * Math.sin(Math.PI * Math.min(1, t * 1.6));   // swell in the lower third, taper above
      pts.push(new THREE.Vector2(r * 0.97 * k, t * shaftH));
    }
    pts.unshift(new THREE.Vector2(r * 1.04, 0)); pts.push(new THREE.Vector2(r * 0.86 * 1.06, shaftH));
    var g = new THREE.LatheGeometry(pts, 24 * 8);
    var p = g.attributes.position, uv = g.attributes.uv;
    for (var j = 0; j < p.count; j++){
      var x = p.getX(j), z = p.getZ(j), y = p.getY(j), a = Math.atan2(x, z), rr = Math.hypot(x, z);
      var f = (a / (Math.PI * 2) * 24 + 24) % 1;                               // 24 flutes
      var flute = f > 0.12 && f < 0.88 ? Math.sin(Math.PI * (f - 0.12) / 0.76) : 0;  // concave scallop, flat fillet between
      var ends = Math.min(1, y / 0.35, (shaftH - y) / 0.35);
      var nr = rr * (1 - 0.055 * flute * Math.max(0, ends));
      p.setXYZ(j, x / rr * nr, y, z / rr * nr);
      uv.setXY(j, uv.getX(j) * 2 * Math.PI * r, y);
    }
    g.computeVertexNormals();
    return g;
  }
  function baseGeometry(){
    /* plinth below, then torus, scotia, torus: the Attic base profile */
    var prof = [[0,0],[r*1.32,0],[r*1.32,0.2],[r*1.28,0.22],[r*1.3,0.3],[r*1.22,0.38],[r*1.1,0.4],[r*1.12,0.47],[r*1.08,0.54],[r*1.17,0.6],[r*1.14,0.7],[r*1.05,0.78],[r*1.04,baseH]];
    var g = new THREE.LatheGeometry(prof.map(function(p){ return new THREE.Vector2(p[0], p[1]); }), 64);
    var uv = g.attributes.uv; for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * r, uv.getY(i) * baseH);
    return g;
  }
  /* one acanthus leaf: a curled, lobed shell. w wide, h tall, curling outward at the tip */
  function leafGeometry(w, h, curl){
    var g = new THREE.PlaneGeometry(w, h, 10, 12), p = g.attributes.position;
    for (var i = 0; i < p.count; i++){
      var x = p.getX(i), y = Math.max(0, p.getY(i) + h / 2), t = Math.min(1, y / h), u = x / (w / 2);
      var lobe = 0.5 + 0.5 * Math.cos(u * Math.PI * 2.5 + t * 3);            // serrated lobes
      var edge = 1 - Math.pow(Math.abs(u), 2) * (0.55 + 0.25 * lobe);       // leaf narrows at its edges
      var width = (1 - 0.65 * t * t) * (0.8 + 0.2 * lobe);
      var bend = curl * Math.pow(t, 2.2) * h;                              // tip rolls outward
      var spine = -0.08 * w * (1 - Math.abs(u));                           // spine ridge
      p.setXYZ(i, x * width, y - bend * 0.35, bend + spine * edge + 0.12 * w * u * u);
    }
    g.computeVertexNormals();
    var dbl = THREE.BufferGeometryUtils.mergeGeometries([g.toNonIndexed(), g.clone().toNonIndexed().scale(0.985, 0.985, 0.985)]);
    return dbl;
  }
  function capitalParts(x, y, z){
    var bellTop = r * 0.86 * 1.1;
    /* bell */
    var bell = new THREE.LatheGeometry([new THREE.Vector2(r*0.87,0), new THREE.Vector2(r*0.9,capH*0.5), new THREE.Vector2(bellTop*1.12,capH*0.86), new THREE.Vector2(bellTop*1.15,capH*0.88)], 40);
    NY.add(bell, M.carved, x, y, z);
    /* astragal ring */
    NY.add(new THREE.TorusGeometry(r * 0.88, 0.05, 8, 40), M.carved, x, y + 0.03, z, Math.PI / 2);
    /* two rows of eight acanthus leaves, the upper row staggered */
    for (var row = 0; row < 2; row++) for (var k = 0; k < 8; k++){
      var a = (k + (row ? 0.5 : 0)) * Math.PI / 4, lh = capH * (row ? 0.62 : 0.4), rad = r * (row ? 0.86 : 0.92);
      var g = leafGeometry(r * 0.78, lh, row ? 0.55 : 0.4);
      NY.add(g, M.carved, x + Math.sin(a) * rad, y + lh / 2 + (row ? capH * 0.18 : 0.02), z + Math.cos(a) * rad, -0.08, a, 0);
    }
    /* volutes at the four corners under the abacus, and small helices on each face */
    for (var c = 0; c < 4; c++){
      var ca = Math.PI / 4 + c * Math.PI / 2, vr = r * 1.18;
      NY.add(new THREE.TorusGeometry(0.15, 0.06, 8, 18, Math.PI * 1.6), M.carved, x + Math.sin(ca) * vr, y + capH * 0.8, z + Math.cos(ca) * vr, 0, ca + Math.PI / 2, 0);
      NY.add(new THREE.SphereGeometry(0.075, 10, 8), M.carved, x + Math.sin(ca) * vr, y + capH * 0.8, z + Math.cos(ca) * vr);
      var fa = c * Math.PI / 2;
      NY.add(new THREE.TorusGeometry(0.09, 0.035, 6, 12, Math.PI * 1.5), M.carved, x + Math.sin(fa) * r * 0.95, y + capH * 0.78, z + Math.cos(fa) * r * 0.95, 0, fa + Math.PI / 2, 0);
    }
    /* abacus with concave faces: a square slab cut by four cylinders, approximated by a lathe with four lobes */
    var ab = new THREE.CylinderGeometry(1, 1, 0.22, 64, 1), ap = ab.attributes.position;
    for (var i = 0; i < ap.count; i++){
      var px = ap.getX(i), pz = ap.getZ(i), ang = Math.atan2(px, pz);
      var sq = 1 / Math.max(Math.abs(Math.cos(ang - Math.PI / 4)), Math.abs(Math.sin(ang - Math.PI / 4)));   // square
      var cave = 1 - 0.09 * Math.pow(Math.cos(2 * (ang - Math.PI / 4)), 2);                               // concave sides
      var rad2 = r * 1.3 * Math.min(sq, 1.414) * cave;
      ap.setX(i, Math.sin(ang) * rad2); ap.setZ(i, Math.cos(ang) * rad2);
    }
    ab.computeVertexNormals();
    NY.add(ab, M.carved, x, y + capH - 0.11, z);
    /* fleuron on each face */
    for (c = 0; c < 4; c++){ var fa2 = c * Math.PI / 2; NY.add(new THREE.SphereGeometry(0.1, 8, 6), M.carved, x + Math.sin(fa2) * r * 1.2, y + capH - 0.1, z + Math.cos(fa2) * r * 1.2); }
  }
  var shaftG = shaftGeometry(), baseG = baseGeometry();
  function column(x, z){
    NY.add(baseG.clone(), M.marble, x, S.base, z, 0, 0, 0, { uv: 'keep' });
    NY.add(shaftG.clone(), M.marble, x, S.base + baseH, z, 0, 0, 0, { uv: 'keep' });
    capitalParts(x, S.base + baseH + shaftH, z);
  }

  /* ---------- the Broad Street front ---------- */
  var F = S.front, colZ = F - 1.55, wallZ = colZ - 2.6, B = S.base, E = S.entTop;

  /* podium: granite plinth, rusticated ground storey with seven doorways, balconies, mezzanine with arched windows */
  var podTop = B - 1.0, half = 21, groundTop = 5.2, aTopP = B + S.colH;
  NY.box(2 * half + 0.3, 0.9, 0.5, M.granite, 0, 0.45, F + 0.1);
  var bays = [0, 1, 2, 3, 4, 5, 6].map(function(k){ return (k - 3) * S.bay; });
  function spans(openW, fromX, toX){
    var cuts = bays.map(function(bx){ return [bx - openW / 2, bx + openW / 2]; }), out = [], x0 = fromX;
    cuts.forEach(function(c){ if (c[0] > x0) out.push([x0, c[0]]); x0 = c[1]; }); out.push([x0, toX]); return out;
  }
  /* rusticated courses: each course a block band, a dark recessed joint behind */
  NY.box(2 * half, groundTop - 0.9, 0.4, M.granite, 0, (groundTop + 0.9) / 2, F - 0.25);
  for (var cy = 0.9; cy < groundTop - 0.01; cy += 0.62){
    var ch = Math.min(0.56, groundTop - cy);
    spans(2.7, -half, half).forEach(function(s){ var w = s[1] - s[0]; if (w > 0.05) NY.box(w - 0.04, ch, 0.42, M.ashlar, (s[0] + s[1]) / 2, cy + ch / 2, F - 0.17); });
  }
  bays.forEach(function(bx){
    /* doorway: deep reveal, bronze leaf doors, transom grille */
    NY.box(2.7, 0.12, 0.6, M.ashlar, bx, 4.2, F - 0.15);
    NY.box(2.3, 3.3, 0.12, M.bronze, bx, 0.9 + 1.65, F - 0.65);
    for (var d = -1; d <= 1; d += 2) NY.box(0.05, 3.1, 0.06, M.gilt, bx + d * 0.3, 0.9 + 1.6, F - 0.57);
    NY.box(2.3, 0.75, 0.06, M.ironwork, bx, 4.6, F - 0.6);
    for (var gx = -1; gx <= 1; gx += 0.25) NY.box(0.04, 0.7, 0.05, M.gilt, bx + gx * 1.1, 4.6, F - 0.55);
    NY.box(2.7, 0.2, 0.2, M.ashlar, bx, 0.92, F - 0.35);
    /* balcony on two corbels */
    NY.box(3.1, 0.22, 1.05, M.ashlar, bx, groundTop + 0.35, F + 0.42);
    for (var cs = -1; cs <= 1; cs += 2){ var corb = new THREE.CylinderGeometry(0.22, 0.12, 0.8, 4, 1); NY.add(corb, M.carved, bx + cs * 1.2, groundTop - 0.05, F + 0.42, 0, Math.PI / 4, 0); }
    for (var b2 = -6; b2 <= 6; b2++){ NY.add(new THREE.CylinderGeometry(0.055, 0.075, 0.62, 8), M.ashlar, bx + b2 * 0.22, groundTop + 0.77, F + 0.85); }
    NY.box(3.15, 0.12, 0.3, M.ashlar, bx, groundTop + 1.14, F + 0.85);
    for (cs = -1; cs <= 1; cs += 2) NY.box(0.1, 0.62, 0.95, M.ashlar, bx + cs * 1.5, groundTop + 0.77, F + 0.42);
  });
  /* mezzanine wall with round headed windows */
  var mezBase = groundTop + 0.24;
  spans(1.9, -half, half).forEach(function(s){ var w = s[1] - s[0]; NY.box(w, podTop - mezBase, 0.5, M.ashlar, (s[0] + s[1]) / 2, (podTop + mezBase) / 2, F - 0.25); });
  bays.forEach(function(bx){
    var wh = 2.6, archR = 0.95, top = mezBase + wh;
    /* the spandrel above the arch, an arched frame and a dark glazed head */
    var sp = new THREE.Shape(); sp.moveTo(-0.95, 0); sp.lineTo(0.95, 0); sp.lineTo(0.95, podTop - top + 1.0); sp.lineTo(-0.95, podTop - top + 1.0); sp.lineTo(-0.95, 0);
    var hole = new THREE.Path(); hole.absarc(0, 0, archR, 0, Math.PI, false); sp.holes.push(hole);
    NY.add(new THREE.ExtrudeGeometry(sp, { depth: 0.5, bevelEnabled: false }), M.ashlar, bx, top - 1.0 + 0.05, F - 0.5);
    NY.box(1.9, wh - 0.95, 0.06, M.glass, bx, mezBase + (wh - 0.95) / 2, F - 0.62);
    var arch = new THREE.CircleGeometry(archR, 24, 0, Math.PI); NY.add(arch, M.glass, bx, top - 0.95, F - 0.62);
    NY.add(new THREE.TorusGeometry(archR + 0.08, 0.08, 6, 24, Math.PI), M.carved, bx, top - 0.95, F - 0.02);
    for (var mx = -1; mx <= 1; mx += 2) NY.box(0.06, wh - 0.95, 0.08, M.frame, bx + mx * 0.32, mezBase + (wh - 0.95) / 2, F - 0.58);
    NY.box(0.36, 0.5, 0.25, M.carved, bx, top + 0.06, F + 0.02);   // keystone
  });
  /* podium cornice, the stylobate the order stands on */
  NY.moulding([[0,0],[0.12,0.08],[0.12,0.2],[0.3,0.32],[0.42,0.5],[0.42,0.62],[0,0.62]], 2 * half + 0.2, M.ashlar, 0, podTop - 0.62, F);
  NY.box(2 * half, 0.25, F - wallZ, M.ashlar, 0, podTop + 0.125, (F + wallZ) / 2);

  /* pedestals under each support, iron railings between them */
  S.supports.forEach(function(x, i){
    var pil = i === 0 || i === 7;
    NY.box(r * 2.75, 1.0, r * 2.75, M.ashlar, x, B - 0.5, colZ);
    NY.moulding([[0,0],[0.08,0.05],[0.08,0.15],[0,0.15]], r * 2.75, M.ashlar, x, B - 0.15, colZ + r * 1.375);
    if (!pil) column(x, colZ);
  });
  for (var i2 = 0; i2 < 7; i2++){
    var x0 = S.supports[i2] + r * 1.4, x1 = S.supports[i2 + 1] - r * 1.4, cx = (x0 + x1) / 2;
    NY.box(x1 - x0, 0.06, 0.06, M.ironwork, cx, B + 0.05, colZ);
    NY.box(x1 - x0, 0.05, 0.05, M.ironwork, cx, B - 0.9, colZ);
    for (var rx = x0 + 0.12; rx < x1; rx += 0.14) NY.box(0.022, 0.95, 0.022, M.ironwork, rx, B - 0.45, colZ);
  }

  /* end piers with the two flat pilasters on their inner edges */
  [-1, 1].forEach(function(sd){
    var inner = Math.abs(S.supports[0]) - r - 0.05, cx = sd * (inner + half) / 2, w = half - inner;
    var pf = colZ + r + 0.1;
    NY.box(w, aTopP - podTop, 3.4, M.ashlar, cx, (podTop + aTopP) / 2, pf - 1.7);
    /* pilaster: flat shaft with flutes cut as shallow grooves, a flattened capital */
    var px = sd * Math.abs(S.supports[0]);
    NY.box(S.colD, S.colH - capH, 0.3, M.marble, px, B + (S.colH - capH) / 2, pf + 0.15);
    for (var fl = 0; fl < 7; fl++) NY.box(0.1, S.colH - capH - 1.2, 0.04, M.groove, px - S.colD / 2 + 0.2 + fl * 0.21, B + (S.colH - capH) / 2 + 0.2, pf + 0.31);
    [[-0.52,0],[0,0],[0.52,0],[-0.26,1],[0.26,1]].forEach(function(L){
      var lh = capH * (L[1] ? 0.62 : 0.42);
      NY.add(leafGeometry(r * 0.7, lh, L[1] ? 0.5 : 0.35), M.carved, px + L[0], B + S.colH - capH + lh / 2 + (L[1] ? capH * 0.2 : 0.02), pf + 0.32);
    });
    NY.box(S.colD + 0.2, capH, 0.25, M.ashlar, px, B + S.colH - capH / 2, pf + 0.12);
    NY.box(S.colD + 0.5, 0.22, 0.5, M.carved, px, B + S.colH - 0.11, pf + 0.2);
    /* joints on the pier face */
    for (var jy = podTop + 1.2; jy < aTopP - 0.2; jy += 1.25) NY.box(w - 0.02, 0.025, 0.02, M.groove, cx, jy, pf + 0.01);
  });

  /* the giant window: seven glazed bays between the supports, bronze mullions and transoms */
  var winBottom = B + 0.2, winTop = B + 0.2 + S.winH;
  var bigGlass = M.glass.clone(); bigGlass.transparent = true; bigGlass.opacity = 0.7; bigGlass.depthWrite = false;
  var glazing = new THREE.Mesh(new THREE.PlaneGeometry(S.winW, S.winH), bigGlass); glazing.position.set(0, (winBottom + winTop) / 2, wallZ - 0.45); temple.add(glazing);
  NY.windowGlass = glazing;
  for (i2 = 0; i2 <= 21; i2++){ var mxp = -S.winW / 2 + i2 * S.winW / 21; NY.box(i2 % 3 === 0 ? 0.24 : 0.09, S.winH, i2 % 3 === 0 ? 0.3 : 0.16, M.bronze, mxp, (winBottom + winTop) / 2, wallZ - 0.32); }
  for (i2 = 0; i2 <= 8; i2++) NY.box(S.winW, i2 === 0 || i2 === 8 ? 0.3 : 0.1, 0.18, M.bronze, 0, winBottom + i2 * S.winH / 8, wallZ - 0.32);
  /* soffit and side returns of the loggia so the window reads as recessed */
  NY.box(2 * Math.abs(S.supports[0]), 0.4, colZ - wallZ + 1.5, M.ashlar, 0, winTop + 0.4, (colZ + wallZ) / 2);
  /* a lit interior behind the glass for parallax: the trading room ceiling lights, visible at dusk and night */
  var roomBack = new THREE.Mesh(new THREE.PlaneGeometry(S.winW, S.winH), new THREE.MeshStandardMaterial({ color: 0x14110d, roughness: 1, emissive: 0x6b4d2a, emissiveIntensity: 0 }));
  roomBack.position.set(0, (winBottom + winTop) / 2, -2.42); temple.add(roomBack);
  NY.roomBack = roomBack;
  /* was never driven (Gemini audit): the room glows through the glass as the offices light up */
  NY.updaters.push({ onLight: function(L){ roomBack.material.emissiveIntensity = 0.05 + L.windows * 0.9; (NY.roomLamps || []).forEach(function(l){ if (l.material) l.material.emissiveIntensity = 0.1 + L.windows * 2.6; }); bigGlass.opacity = 0.74 - L.windows * 0.24; } });
  for (var lx = -3; lx <= 3; lx++) for (var ly = 0; ly < 3; ly++){
    var lamp = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.3), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffd7a0, emissiveIntensity: 0 }));
    lamp.position.set(lx * 4.2, winTop - 1.2 - ly * 0.9, wallZ - 0.9 - ly * 0.5); temple.add(lamp); (NY.roomLamps = NY.roomLamps || []).push(lamp);
  }

  /* entablature: three fascia architrave, frieze with the inscription panel, dentils, modillions, lion heads */
  var aTop = B + S.colH, archH = 1.35, frzH = 1.45, corH = S.entH - archH - frzH, full = 2 * half;
  var aZ = colZ + r * 0.9;
  NY.moulding([[0,0],[0,0.4],[0.07,0.4],[0.07,0.82],[0.14,0.82],[0.14,1.18],[0.24,1.28],[0.24,archH],[0,archH]], full, M.ashlar, 0, aTop, aZ - 0.24);
  NY.box(full, archH + frzH, 3.6, M.ashlar, 0, aTop + (archH + frzH) / 2, aZ - 2.0);
  NY.box(full, frzH, 0.3, M.ashlar, 0, aTop + archH + frzH / 2, aZ - 0.15);
  var panelW = 20.5;
  NY.box(panelW, frzH * 0.78, 0.08, NY.plain(0xddd6c8, 0.85), 0, aTop + archH + frzH / 2, aZ + 0.02);
  /* carved rinceau either side of the panel: rows of small scrolls */
  [-1, 1].forEach(function(sd){
    for (var s2 = 0; s2 < 9; s2++){
      var sx = sd * (panelW / 2 + 0.55 + s2 * 0.62);
      if (Math.abs(sx) > half - 0.4) continue;
      NY.add(new THREE.TorusGeometry(0.2, 0.06, 6, 14, Math.PI * 1.5), M.carved, sx, aTop + archH + frzH / 2 + (s2 % 2 ? 0.12 : -0.12), aZ + 0.04, 0, 0, s2 * 1.3);
      NY.add(leafGeometry(0.34, 0.5, 0.3), M.carved, sx + 0.3, aTop + archH + frzH / 2, aZ + 0.02, 0, 0, Math.PI / 2 * (s2 % 2 ? 1 : -1));
    }
  });
  /* gilded letters: the inscription is real (Commons photographs, section 8); vector SVG, used as the gilt's alpha only */
  var itex = new THREE.TextureLoader().load('assets/inscription.svg'); itex.colorSpace = THREE.SRGBColorSpace;
  var letters = new THREE.Mesh(new THREE.PlaneGeometry(panelW * 0.86, panelW * 0.86 / 18), new THREE.MeshStandardMaterial({ color: 0xd6ad55, metalness: 1, roughness: 0.3, alphaMap: itex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  letters.position.set(0, aTop + archH + frzH / 2, aZ + 0.07); temple.add(letters);
  /* cornice */
  var cB = aTop + archH + frzH;
  NY.moulding([[0,0],[0.18,0.05],[0.22,0.25],[0.3,0.3]], full, M.carved, 0, cB, aZ);
  for (var dx = -half + 0.12; dx < half; dx += 0.26) NY.box(0.14, 0.2, 0.16, M.carved, dx, cB + 0.42, aZ + 0.37);   // dentils
  NY.moulding([[0,0],[0.5,0],[0.5,0.14],[1.25,0.2],[1.25,0.38],[1.3,0.44],[1.3,0.6],[1.22,0.72],[1.05,0.78],[0,0.8]], full, M.ashlar, 0, cB + 0.55, aZ + 0.1);
  for (var mdx = -half + 0.35; mdx < half; mdx += 0.82){
    /* scrolled modillion bracket under the corona */
    var mod = new THREE.Shape(); mod.moveTo(0, 0); mod.lineTo(0.95, 0); mod.quadraticCurveTo(1.05, -0.18, 0.85, -0.22); mod.lineTo(0.25, -0.22); mod.quadraticCurveTo(0.0, -0.32, 0.0, -0.5); mod.lineTo(0, 0);
    var mg = new THREE.ExtrudeGeometry(mod, { depth: 0.22, bevelEnabled: false }); mg.translate(0, 0, -0.11); mg.rotateY(-Math.PI / 2);
    NY.add(mg, M.carved, mdx, cB + 0.55, aZ + 0.1);
  }
  /* sima with lions heads */
  [-1, 1].forEach(function(sd){
    var x0 = S.pedW / 2 + 0.3, len = half - x0;
    NY.moulding([[0,0],[0.12,0.05],[0.2,0.25],[0.12,0.45],[0,0.5]], len, M.ashlar, sd * (x0 + len / 2), E, aZ + 1.2);
    for (var lh2 = x0 + 0.5; lh2 < half; lh2 += 1.4){ NY.add(new THREE.SphereGeometry(0.2, 10, 8), M.carved, sd * lh2, E + 0.25, aZ + 1.42); }
    NY.box(len, 0.9, 5, M.ashlar, sd * (x0 + len / 2), E + 0.45, aZ - 1.6);
  });

  /* pediment: recessed tympanum, raking cornices with modillions; the 11 figures are in landmarks.js (Tripo cast or fallback) */
  var pw = S.pedW / 2, rise = S.pedRise, pBase = E;
  var tym = new THREE.Shape(); tym.moveTo(-pw + 1.2, 0); tym.lineTo(pw - 1.2, 0); tym.lineTo(0, rise - 0.6); tym.closePath();
  NY.add(new THREE.ExtrudeGeometry(tym, { depth: 0.6, bevelEnabled: false }), M.ashlar, 0, pBase, aZ - 0.6);
  var backT = new THREE.Shape(); backT.moveTo(-pw - 1, 0); backT.lineTo(pw + 1, 0); backT.lineTo(0, rise + 0.6); backT.closePath();
  NY.add(new THREE.ExtrudeGeometry(backT, { depth: 4, bevelEnabled: false }), M.ashlar, 0, pBase, aZ - 4.6);
  [-1, 1].forEach(function(sd){
    var ang = Math.atan2(rise, pw), len = Math.hypot(pw, rise) + 0.9;
    var g = new THREE.Shape(); [[0,0],[0.25,0],[0.3,0.2],[0.9,0.26],[1.2,0.45],[1.25,0.7],[1.05,0.85],[0,0.9]].forEach(function(p, i){ i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); });
    var rg = new THREE.ExtrudeGeometry(g, { depth: len, bevelEnabled: false }); rg.translate(0, 0, -len / 2);
    rg.rotateY(-Math.PI / 2);       // run along x, project +z
    rg.rotateZ(sd * ang);
    NY.add(rg, M.ashlar, -sd * pw / 2, pBase + rise / 2 + 0.05, aZ + 0.3);
    for (var t2 = 0.08; t2 < 0.97; t2 += 0.06){
      var mx2 = -sd * pw * (1 - t2), my = pBase + rise * t2 + 0.02;
      NY.box(0.2, 0.18, 0.85, M.carved, mx2, my + 0.1, aZ + 0.55, 0);
    }
    /* acroterion pedestal at the corners */
    NY.box(1.1, 0.8, 1.1, M.ashlar, -sd * (pw - 0.2), pBase + 0.4 + 0.9, aZ - 0.3);
  });

  /* main mass behind the temple front: ashlar walls with the attic, balustrade and top parapet to 156 ft */
  var massTop = S.roof, attic = E + rise + 1.1;
  var uZ = -2.5;   // face of the main mass above the order
  NY.box(full, massTop - 0.6, 20.5, M.ashlar, 0, (massTop - 0.6) / 2, uZ - 10.25);   // half the lot: the New Street clone builds the other half
  NY.moulding([[0,0],[0.4,0.1],[0.9,0.35],[1.0,0.6],[0,0.7]], full + 0.6, M.carved, 0, attic - 0.7, uZ);
  for (var lh3 = -half + 0.9; lh3 < half; lh3 += 1.8){ NY.add(new THREE.SphereGeometry(0.22, 10, 8), M.carved, lh3, attic - 0.45, uZ + 0.95); }
  var balY = attic + 0.2;
  NY.box(full, 0.25, 1.2, M.ashlar, 0, balY + 0.12, uZ + 0.6);
  for (var bx2 = -half + 0.5; bx2 < half - 0.3; bx2 += 0.32){
    if (Math.abs(((bx2 + half) % 4.6) - 2.3) > 2.0){ NY.box(0.7, 1.15, 0.7, M.ashlar, bx2 + 0.15, balY + 0.82, uZ + 0.6); bx2 += 0.6; continue; }
    NY.add(new THREE.CylinderGeometry(0.07, 0.1, 0.9, 8), M.ashlar, bx2, balY + 0.7, uZ + 0.75);
  }
  NY.box(full, 0.2, 0.8, M.ashlar, 0, balY + 1.25, uZ + 0.75);
  /* top storey windows above the balustrade (the Board Room floor), and the crowning cornice */
  for (var tw = -8; tw <= 8; tw++){ NY.box(1.1, 2.4, 0.08, M.glass, tw * 2.35, massTop - 4.8, uZ + 0.03); NY.box(1.4, 0.15, 0.25, M.ashlar, tw * 2.35, massTop - 3.5, uZ + 0.12); }
  NY.moulding([[0,0],[0.3,0.1],[0.7,0.3],[0.8,0.55],[0,0.6]], full + 0.4, M.carved, 0, massTop - 1.2, uZ);
  NY.box(full, 0.6, 0.6, M.ashlar, 0, massTop - 0.3, uZ + 0.25);

  NY.flush();
  ext.add(temple);
  NY.temple = temple;

  /* the New Street front: the same order, turned to face west across New Street (not seen from the locked cameras) */
  var west = temple.clone(); west.rotation.y = Math.PI; west.position.z = -40 + -4.0 + 0;
  west.position.z = -36.0;
  ext.add(west);
  NY.templeWest = west;

  /* roof and the trading floor skylight, seen only from the aerial preset */
  NY.target = ext;
  NY.box(38, 0.4, 30, NY.plain(0x6d6a63, 0.9), 0, S.roof - 0.4, -18);
  NY.box(18, 1.2, 14, M.glass, 0, S.roof + 0.2, -18);

  NY.flush();
})();
