/* interior.js: the main trading floor room, for the Cutaway and Trading floor modes only. Not a public entrance: the
   floor has been closed to the public since September 2001 (handoff section 1), and the page says so whenever this is shown.
   The live parts (post screens, wall crawls, boards, traders) are in floor.js.

   Room: 109 by 140 ft with a 72 ft ceiling and a skylight (handoff section 4; 108 by 138 ft is also reported, flagged).
   Long side runs from Broad Street to New Street, behind the giant window. Floor level is not documented in the handoff:
   set at 6.0 m above the sidewalk. Unverified.
   Finishes: marble walls with pilasters and a gilded entablature, a gilded coffered ceiling round a laylight, the giant
   window seen from inside on the Broad Street wall, the bell podium balcony on the New Street wall. Pilaster rhythm,
   coffer size and the hanging light rigs are illustrative, not surveyed. */
(function(){
  'use strict';
  var NY = window.NY, THREE = window.THREE, FT = NY.FT, M = NY.M, S = NY.SPEC;
  var G = NY.G.int; NY.target = G;
  var W = 109 * FT, Lr = 140 * FT, H = 72 * FT, y0 = 6.0, cz = -18.5;
  S.floor = { w: W, l: Lr, h: H, y: y0, alt: '108 by 138 ft', cz: cz };
  var x0 = -W / 2, x1 = W / 2, z0 = cz - Lr / 2, z1 = cz + Lr / 2, cy = y0 + H;
  S.floor.x0 = x0; S.floor.x1 = x1; S.floor.z0 = z0; S.floor.z1 = z1;

  var marble = NY.pbr('marble_01', { tile: 2.6, tint: 0xd9cfbd, normal: 0.35, rough: 0.55 });
  var floorM = NY.pbr('marble_01', { tile: 1.6, tint: 0x3b3e42, normal: 0.25, rough: 0.46 });   // cool charcoal so the screens read against it
  var base = NY.pbr('granite_tile_04', { tile: 1.2, tint: 0x6b625a, normal: 0.4 });
  var gilt = M.gilt, brass = NY.plain(0xb8903c, 0.28, 1.0), bronze = NY.plain(0x3a2a1a, 0.42, 0.8);
  var dark = NY.plain(0x15171a, 0.5, 0.3), plaster = NY.plain(0xcbb994, 0.8);

  /* ---------- floor: dark marble field with lighter walkways along the walls ---------- */
  NY.box(W, 0.3, Lr, floorM, 0, y0 - 0.15, cz);
  [x0 + 3.2, x1 - 3.2].forEach(function(x){ NY.box(1.6, 0.02, Lr - 2, NY.plain(0x8d877d, 0.45), x, y0 + 0.01, cz); });
  NY.box(W - 4, 0.02, 1.6, NY.plain(0x8d877d, 0.45), 0, y0 + 0.01, z0 + 9.5);

  /* ---------- walls with pilasters, gilt capitals and a gilded entablature ---------- */
  var entY = y0 + H * 0.72, pilH = entY - y0 - 1.2;
  function wallRun(len, along, fixed, side){
    /* along 'z': a long wall at x = fixed; along 'x': an end wall at z = fixed. side +1 / -1 points into the room */
    var Z = along === 'z';
    function at(off, s){ return Z ? [fixed + side * off, cz + s] : [s, fixed + side * off]; }
    function sz(t, l){ return Z ? [t, l] : [l, t]; }
    var p = at(-0.3, 0), d = sz(0.6, len); NY.box(d[0], H, d[1], marble, p[0], y0 + H / 2, p[1]);
    p = at(0.12, 0); d = sz(0.25, len); NY.box(d[0], 1.2, d[1], base, p[0], y0 + 0.6, p[1]);
    p = at(0.25, 0); d = sz(0.5, len); NY.box(d[0], 0.5, d[1], gilt, p[0], entY, p[1]);
    p = at(0.15, 0); d = sz(0.3, len); NY.box(d[0], 1.4, d[1], marble, p[0], entY + 0.95, p[1]);
    p = at(0.45, 0); d = sz(0.9, len); NY.box(d[0], 0.35, d[1], gilt, p[0], entY + 1.8, p[1]);
    for (var s = -len / 2 + 2.3; s < len / 2 - 1; s += 4.6){
      var q = at(0.22, s), e = sz(0.44, 1.2);
      NY.box(e[0], pilH, e[1], marble, q[0], y0 + 1.2 + pilH / 2, q[1]);
      e = sz(0.6, 1.5); NY.box(e[0], 0.7, e[1], gilt, q[0], entY - 0.6, q[1]);
      e = sz(0.56, 1.4); NY.box(e[0], 0.35, e[1], gilt, q[0], entY - 0.18, q[1]);
      for (var f = -0.4; f <= 0.41; f += 0.2){ var r = at(0.45, s + f); e = sz(0.06, 0.07); NY.box(e[0], pilH - 0.8, e[1], plaster, r[0], y0 + 1.6 + (pilH - 0.8) / 2, r[1]); }
    }
  }
  wallRun(Lr, 'z', x0, 1); wallRun(Lr, 'z', x1, -1); wallRun(W, 'x', z0, 1);

  /* Broad Street wall: the 96 by 50 ft window seen from inside, bronze mullions over glass that follows the sky */
  var winW = S.winW || 29.26, winH = S.winH || 15.24, winY = (S.base || 10.49) + winH / 2;
  var side = (W - winW) / 2;
  [-1, 1].forEach(function(sd){ NY.box(side, H, 0.6, marble, sd * (winW / 2 + side / 2), y0 + H / 2, z1 + 0.3); });
  NY.box(winW, winY - winH / 2 - y0, 0.6, marble, 0, y0 + (winY - winH / 2 - y0) / 2, z1 + 0.3);
  NY.box(winW, cy - (winY + winH / 2), 0.6, marble, 0, (cy + winY + winH / 2) / 2, z1 + 0.3);
  /* the window pane: sky graded top to bottom, with the six giant columns of the Broad Street front standing outside
     it (they are real: the colonnade is in front of this window). Positions from the facade spec in exchange.js. */
  var winC = document.createElement('canvas'); winC.width = 512; winC.height = 256;
  var winT = new THREE.CanvasTexture(winC); winT.colorSpace = THREE.SRGBColorSpace;
  function paintWindow(name){
    var g = winC.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    var top = name === 'Day' ? '#e9f1f7' : name === 'Dusk' ? '#c79a86' : '#1c2536', bot = name === 'Day' ? '#a9bccb' : name === 'Dusk' ? '#6d5a72' : '#0b0f18';
    gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    var stone = name === 'Day' ? '#8c8578' : name === 'Dusk' ? '#5b4c4a' : '#12151c';
    var bay = S.bay || 4.551, cd = S.colD || 1.676, pw = S.pedW || 33.53;
    for (var k = 1; k <= 6; k++){
      var x = -pw / 2 + cd / 2 + k * bay, u = (x + winW / 2) / winW * 512, w = cd / winW * 512;
      var cg = g.createLinearGradient(u - w / 2, 0, u + w / 2, 0); cg.addColorStop(0, stone); cg.addColorStop(0.35, name === 'Day' ? '#b3ab9c' : stone); cg.addColorStop(1, stone);
      g.fillStyle = cg; g.fillRect(u - w / 2, 0, w, 256);
    }
    winT.needsUpdate = true;
  }
  paintWindow('Day');
  var sky = new THREE.MeshBasicMaterial({ map: winT });
  var glass = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), sky); glass.position.set(0, winY, z1 + 0.25); glass.rotation.y = Math.PI; G.add(glass);
  for (var mx = -winW / 2; mx <= winW / 2 + 0.01; mx += winW / 6) NY.box(0.35, winH, 0.35, bronze, mx, winY, z1 + 0.05);
  for (var my = winY - winH / 2; my <= winY + winH / 2 + 0.01; my += winH / 8) NY.box(winW, 0.18, 0.3, bronze, 0, my, z1 + 0.05);
  for (var mx2 = -winW / 2; mx2 < winW / 2; mx2 += winW / 24) NY.box(0.07, winH, 0.12, bronze, mx2, winY, z1 + 0.1);
  NY.intWindow = sky;
  NY.flush();

  /* ---------- ceiling: gilded coffers round a laylight (its own group, hidden in the cutaway) ---------- */
  var ceil = new THREE.Group(); G.add(ceil); NY.target = ceil; NY.intCeiling = ceil;
  NY.box(W, 0.5, Lr, NY.plain(0x8a6b33, 0.5, 0.6), 0, cy + 0.25, cz);
  var lw = W * 0.46, ll = Lr * 0.5;
  for (var gx = x0 + 1.7; gx < x1; gx += 3.4) if (Math.abs(gx) > lw / 2 + 0.3) NY.box(0.35, 1.1, Lr, gilt, gx, cy - 0.55, cz);
  for (var gz = z0 + 1.7; gz < z1; gz += 3.4) if (Math.abs(gz - cz) > ll / 2 + 0.3) NY.box(W, 1.1, 0.35, gilt, 0, cy - 0.55, gz);
  for (var gz2 = cz - ll / 2; gz2 <= cz + ll / 2; gz2 += 3.4) [-1, 1].forEach(function(sd){ NY.box((W - lw) / 2, 1.1, 0.35, gilt, sd * (lw / 2 + (W - lw) / 4), cy - 0.55, gz2); });
  for (var rx = x0 + 3.4; rx < x1; rx += 3.4) for (var rz = z0 + 3.4; rz < z1; rz += 3.4)
    if (Math.abs(rx - 1.7) > lw / 2 + 1 || Math.abs(rz - 1.7 - cz) > ll / 2 + 1) NY.add(new THREE.CylinderGeometry(0.22, 0.3, 0.25, 12), gilt, rx - 1.7, cy - 0.2, rz - 1.7);
  var lay = new THREE.MeshBasicMaterial({ color: 0xe8eef2 });
  var laylight = new THREE.Mesh(new THREE.PlaneGeometry(lw, ll), lay); laylight.rotation.x = Math.PI / 2; laylight.position.set(0, cy - 0.12, cz); ceil.add(laylight);
  for (var lx = -lw / 2; lx <= lw / 2 + 0.01; lx += lw / 8) NY.box(0.12, 0.3, ll, bronze, lx, cy - 0.3, cz);
  for (var lz = -ll / 2; lz <= ll / 2 + 0.01; lz += ll / 10) NY.box(lw, 0.3, 0.12, bronze, 0, cy - 0.3, cz + lz);
  NY.flush();
  NY.intLaylight = lay;
  /* daylight shafts from the laylight: crossed additive planes, faded toward the floor, gone at night */
  var shC = document.createElement('canvas'); shC.width = 8; shC.height = 128;
  var shG = shC.getContext('2d'), shGr = shG.createLinearGradient(0, 0, 0, 128); shGr.addColorStop(0, 'rgba(255,248,232,1)'); shGr.addColorStop(1, 'rgba(255,248,232,0)');
  shG.fillStyle = shGr; shG.fillRect(0, 0, 8, 128);
  var shaftM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shC), transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  [-ll * 0.3, 0, ll * 0.3].forEach(function(dz){ [0, Math.PI / 2].forEach(function(ry){
    var sh = new THREE.Mesh(new THREE.PlaneGeometry(lw * 0.7, cy - y0 - 1), shaftM); sh.position.set(0, (cy + y0) / 2, cz + dz); sh.rotation.y = ry; sh.renderOrder = 2; ceil.add(sh);
  }); });
  NY.intShafts = shaftM;

  /* ---------- hanging light rigs over the floor: trusses with can lights ---------- */
  NY.target = G;
  var can = new THREE.MeshBasicMaterial({ color: 0xfff2d8 });
  [-8, 0, 8].forEach(function(tx){
    NY.box(0.35, 0.35, Lr - 6, dark, tx, y0 + 12, cz);
    for (var tz = z0 + 4; tz < z1 - 3; tz += 3){
      NY.cyl(0.18, 0.22, 0.4, dark, tx, y0 + 11.6, tz, 10);
      NY.add(new THREE.CircleGeometry(0.16, 12), can, tx, y0 + 11.39, tz, Math.PI / 2, 0, 0, { noShadow: true });
    }
    for (var hz = z0 + 6; hz < z1 - 3; hz += 10) NY.box(0.03, cy - y0 - 12, 0.03, dark, tx, (cy + y0 + 12) / 2, hz);
  });

  /* ---------- the bell podium balcony on the New Street wall ---------- */
  var by = y0 + 7.0, bz = z0 + 1.6;
  NY.box(11, 0.45, 3.2, NY.plain(0x2d2a26, 0.5), 0, by, bz);
  NY.box(11, 0.6, 0.3, gilt, 0, by - 0.4, bz + 1.5);
  for (var k = -5; k <= 5.01; k += 0.5) NY.cyl(0.05, 0.05, 1.0, brass, k, by + 0.72, bz + 1.5, 8);
  NY.box(11, 0.08, 0.14, brass, 0, by + 1.24, bz + 1.5);
  [-5.2, 5.2].forEach(function(sx){ NY.box(0.5, by - y0, 0.5, marble, sx, y0 + (by - y0) / 2, bz + 1.2); });
  NY.box(0.08, 1.4, 0.08, brass, 3.9, by + 0.9, bz + 0.1);
  NY.flush();
  /* the brass bell on its bracket (its own group so the bell can shake when it rings) */
  var bell = new THREE.Group(); bell.position.set(3.9, by + 1.65, bz + 0.4); G.add(bell);
  bell.add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.46, 0.62, 32, 1, true), brass));
  var cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 10, 0, 6.3, 0, 1.6), brass); cap.position.y = 0.31; bell.add(cap);
  NY.intBell = bell;
  /* the cut edge for the cutaway: a dark section cap on every wall top, so the cut reads as thick masonry */
  var cutCap = new THREE.Group(); cutCap.visible = false; G.add(cutCap); NY.intCutCap = cutCap; NY.target = cutCap;
  var capM = NY.plain(0x181a1e, 0.8, 0.1);
  NY.box(2.2, 0.45, Lr + 4.4, capM, x0 - 1.1, cy + 0.2, cz); NY.box(2.2, 0.45, Lr + 4.4, capM, x1 + 1.1, cy + 0.2, cz);
  NY.box(W, 0.45, 2.2, capM, 0, cy + 0.2, z0 - 1.1); NY.box(W, 0.45, 2.2, capM, 0, cy + 0.2, z1 + 1.1);
  NY.flush(); NY.target = G;
  NY.boardBell = new THREE.Vector3(3.9, by + 1.6, bz + 0.4);
  S.podium = { y: by, z: bz };

  /* ---------- light: laylight daylight, warm downlights from the rigs, a key on the podium ---------- */
  var sun = new THREE.DirectionalLight(0xfff1dc, 0); sun.position.set(4, cy + 20, cz + 6); sun.target.position.set(0, y0, cz); G.add(sun, sun.target);
  var downs = [];
  [-8, 0, 8].forEach(function(tx){ [z0 + 9, cz, z1 - 9].forEach(function(tz){
    var sp = new THREE.SpotLight(0xffe6c4, 0, 40, 0.9, 0.8, 2); sp.position.set(tx, y0 + 11.3, tz); sp.target.position.set(tx, y0, tz); G.add(sp, sp.target); downs.push(sp);
  }); });
  var fill = new THREE.PointLight(0xfff1d8, 0, 70, 2); fill.position.set(0, y0 + 16, cz); G.add(fill);
  var hemi = new THREE.HemisphereLight(0x9fbce0, 0x3a2e22, 0); hemi.position.set(0, cy, cz); G.add(hemi);   // cool from the laylight above, warm floor bounce below
  var podL = new THREE.SpotLight(0xfff0d0, 0, 30, 0.5, 0.6, 2); podL.position.set(0, y0 + 14, bz + 10); podL.target.position.set(0, by + 1, bz); G.add(podL, podL.target);
  NY.intRig = { sun: sun, downs: downs, fill: fill, pod: podL };
  NY.updaters.push({ onLight: function(L, name){
    var day = name === 'Day' ? 1 : name === 'Dusk' ? 0.35 : 0.05;
    sun.intensity = 1.6 * day; sun.color.set(name === 'Day' ? 0xfff4e4 : name === 'Dusk' ? 0xffb27a : 0x334466);
    fill.intensity = name === 'Day' ? 320 : name === 'Dusk' ? 190 : 110; podL.intensity = 500;
    hemi.intensity = name === 'Day' ? 0.55 : name === 'Dusk' ? 0.32 : 0.18;
    shaftM.opacity = 0.05 * day * day; paintWindow(name);
    downs.forEach(function(s){ s.intensity = 620; });
    lay.color.setRGB(0.55 + 0.45 * day, 0.6 + 0.4 * day, 0.66 + 0.34 * day).multiplyScalar(0.35 + 0.65 * day);
  } });

  NY.label('Main trading floor', 'cutaway · not a public entrance · 109 × 140 ft, ceiling 72 ft', 0, cy + 4, cz, 'interior');
  NY.label('Bell podium', 'brass bell · rung for the opening and closing bells', 3.9, by + 3.2, bz + 0.5, 'interior');
  NY.target = NY.G.ext;
})();
