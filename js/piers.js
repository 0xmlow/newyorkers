/* piers.js: the river edge. East River water, bulkhead piles and railings, Pier 15, Pier 16, Pier 17, the Tin
   Building, the Titanic Memorial Lighthouse, street lamps, benches, bare December trees.
   OWNER: Opus (structure), Neon (surface).
   Placement: OSM coastline and footprints (Pier 16 and the Pier 17 platform are part of the OSM coastline; Pier 15 is
   OSM footways over water; Pier 17 and the Tin Building are OSM footprints 285950768 and 890490741).
   Heights: Pier 17 from the handoff (4 storeys, main roof 62 ft 4 in, max 77 ft 1 in, 79 ft 4 in with mechanicals);
   lighthouse 60 ft; Tin Building from OSM (11.5 m). */
(function(){
  "use strict";
  var BB = window.BB, THREE = window.THREE, G = BB.G, M = BB.MAT, S = BB.SPEC, WL = BB.WL;
  var GP = G.piers, V = function(x, y, z){ return new THREE.Vector3(x, y, z); };
  BB.lamps = BB.lamps || [];

  /* ============ 1. the East River ============ */
  var water = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000, 1, 1), M.water);
  water.rotation.x = -Math.PI / 2; water.position.set(0, WL, 0); water.receiveShadow = true;
  G.water.add(water);
  /* river bed shade so the water reads deep, not a floor */
  var bed = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000), new THREE.MeshBasicMaterial({ color: 0x0a0d0b }));
  bed.rotation.x = -Math.PI / 2; bed.position.y = WL - 9; G.water.add(bed);

  /* ============ 2. piles, fascia and railings along every edge that meets the river ============ */
  var pileMat = BB.pbr('rough_wood', { metal: 0, tint: 0x5a4a3a, scale: 3 });
  var pileGeo = new THREE.CylinderGeometry(0.2, 0.22, 1, 9);
  var wetBand = BB.pbr('concrete_wall_004', { metal: 0, tint: 0x3c3a30 });
  var railPost = new THREE.CylinderGeometry(0.035, 0.035, 1.07, 8);
  function isWater(x, z){ return !BB.onLand(x, z); }
  var edges = [];
  BB.landPolys.forEach(function(P){
    for (var i = 0; i < P.length; i++){
      var a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      if (L < 0.5 || L > 600) continue;
      var mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      if (Math.hypot(mx - 40, mz - 60) > 520) continue;
      var nx = dz / L, nz = -dx / L;
      if (!isWater(mx + nx * 1.5, mz + nz * 1.5)){ nx = -nx; nz = -nz; }
      if (!isWater(mx + nx * 1.5, mz + nz * 1.5) || isWater(mx - nx * 1.5, mz - nz * 1.5)) continue;
      edges.push({ a: a, b: b, L: L, nx: nx, nz: nz });
    }
  });
  BB.riverEdges = edges;
  /* the Wavertree and Ambrose berths: no railing where the gangways land */
  var GANG = [[-33, 74, 6], [-6, 106, 6]];
  edges.forEach(function(e){
    var tx = (e.b[0] - e.a[0]) / e.L, tz = (e.b[1] - e.a[1]) / e.L, ry = -Math.atan2(tz, tx);
    var mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2;
    /* timber fascia (pier edge) and a wet, weed dark band at the tide line */
    BB.put(M.timber, BB.boxGeo(e.L, 0.55, 0.3), BB.mat4(mx + e.nx * 0.15, -0.3, mz + e.nz * 0.15, ry), GP);
    BB.put(wetBand, BB.boxGeo(e.L, 1.4, 0.1), BB.mat4(mx - e.nx * 0.05, WL + 0.1, mz - e.nz * 0.05, ry), GP, { noShadow: true });
    /* fender piles every 2.4 m, standing proud of the fascia; bearing piles in two rows under the edge */
    for (var s = 1.2; s < e.L; s += 2.4){
      var px = e.a[0] + tx * s, pz = e.a[1] + tz * s;
      BB.put(pileMat, pileGeo, BB.mat4(px + e.nx * 0.42, (WL - 2 + 0.35) / 2, pz + e.nz * 0.42, 0, 0, 0, 1, (0.35 - WL + 2), 1), GP);
      BB.put(pileMat, pileGeo, BB.mat4(px - e.nx * 1.4, (WL - 2 - 0.6) / 2, pz - e.nz * 1.4, 0, 0, 0, 1.1, (-0.6 - WL + 2), 1.1), GP, { noShadow: true });
    }
    /* railing: steel pipe posts every 2 m, two rails, painted black (Seaport esplanade railings) */
    var gap = GANG.some(function(g){ return Math.hypot(mx - g[0], mz - g[1]) < e.L / 2 + g[2] && pointSegDist(g[0], g[1], e) < 3; });
    for (s = 0.5; s < e.L; s += 2.0){
      var qx = e.a[0] + tx * s - e.nx * 0.25, qz = e.a[1] + tz * s - e.nz * 0.25;
      if (gap && GANG.some(function(g){ return Math.hypot(qx - g[0], qz - g[1]) < g[2] / 2; })) continue;
      BB.put(M.blackIron, railPost, BB.mat4(qx, 0.535, qz, 0), GP);
    }
    var a0 = V(e.a[0] - e.nx * 0.25, 1.07, e.a[1] - e.nz * 0.25), b0 = V(e.b[0] - e.nx * 0.25, 1.07, e.b[1] - e.nz * 0.25);
    if (!gap){
      BB.put(M.blackIron, BB.lineTube(a0, b0, 0.03, 8), null, GP);
      BB.put(M.blackIron, BB.lineTube(a0.clone().setY(0.55), b0.clone().setY(0.55), 0.018, 6), null, GP);
    }
  });
  function pointSegDist(x, z, e){
    var dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], t = Math.max(0, Math.min(1, ((x - e.a[0]) * dx + (z - e.a[1]) * dz) / (e.L * e.L)));
    return Math.hypot(x - e.a[0] - dx * t, z - e.a[1] - dz * t);
  }

  /* ============ 3. Pier 16: weathered plank deck over the OSM pier, bollards, the ticket kiosk ============ */
  var P16 = [[-32.6, 41.5], [-6, 41.5], [-5.2, 89], [-5.2, 129], [-10, 131], [-10, 190.5], [-32.3, 191]];
  BB.P16 = P16;
  var deckMat = M.deck.clone(); deckMat.polygonOffset = true; deckMat.polygonOffsetFactor = -3; deckMat.polygonOffsetUnits = -3;
  /* planks run across the pier: rotate the UVs a quarter turn */
  var dg = BB.capGeo(P16, 0.02), duv = dg.attributes.uv;
  for (var i = 0; i < duv.count; i++){ var u0 = duv.getX(i); duv.setXY(i, duv.getY(i), u0); }
  BB.put(deckMat, dg, null, GP, { noShadow: true });
  BB.pier16AreaM2 = Math.abs(BB.polyArea(P16));
  /* cast iron bollards along both berths */
  var bollard = new THREE.CylinderGeometry(0.16, 0.2, 0.55, 12), bollCap = new THREE.CylinderGeometry(0.25, 0.25, 0.08, 12);
  BB.bollards = [];
  [[-31.6, 50, 182], [-11, 136, 186], [-6.2, 92, 126]].forEach(function(r){
    for (var z = r[1]; z <= r[2]; z += 11){ BB.put(M.blackIron, bollard, BB.mat4(r[0], 0.3, z, 0), GP); BB.put(M.blackIron, bollCap, BB.mat4(r[0], 0.6, z, 0), GP); BB.bollards.push([r[0], 0.6, z]); }
  });
  /* the Pier 16 ticket kiosk (OSM 278260813): timber cabin, hip roof, the museum's own sign */
  (function(){
    var x0 = -16.6, x1 = -8.2, z0 = 40.5, z1 = 48.6, h = 3.3, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    var wood = BB.pbr('weathered_planks', { metal: 0, tint: 0x9a8a70 });
    BB.boxAt(wood, x1 - x0, h - 0.9, z1 - z0, cx, (h - 0.9) / 2, cz, 0, GP);
    BB.boxAt(M.trimDark, x1 - x0 + 0.1, 0.12, z1 - z0 + 0.1, cx, h - 0.84, cz, 0, GP);
    var roof = new THREE.ConeGeometry(Math.hypot(x1 - x0, z1 - z0) / 2 + 0.5, 1.6, 4, 1); roof.rotateY(Math.PI / 4);
    roof.scale(1, 1, (z1 - z0) / (x1 - x0));
    BB.put(M.slate, roof, BB.mat4(cx, h - 0.0, cz, 0), GP);
    /* ticket windows on the street face (-z) */
    [cx - 2.2, cx + 2.2].forEach(function(x){ BB.boxAt(BB.glassTier('shop', 0.05), 1.6, 1.1, 0.04, x, 1.6, z0 - 0.01, 0, GP); BB.boxAt(M.trimCream, 1.8, 0.1, 0.25, x, 1.0, z0 - 0.1, 0, GP); });
  })();
  /* the small shed on the pier (OSM 278260811, 3.8 m) */
  BB.boxAt(BB.pbr('weathered_planks', { metal: 0, tint: 0x8a7a64 }), 2.6, 3.0, 5.6, -18.5, 1.5, 77, 0, GP);
  BB.boxAt(M.slate, 3.0, 0.15, 6.0, -18.5, 3.1, 77, 0, GP);
  /* Cobble Fish (OSM 1187969031, 89 South Street): a small kiosk on the Ambrose side of the pier. Name from OSM, not in
     handoff section 5: the structure is drawn, its sign is not (handoff rule: section 5 tenants only). */
  BB.boxAt(BB.pbr('weathered_planks', { metal: 0, tint: 0x7a8a8c }), 7.2, 2.9, 6.4, -10, 1.45, 126.5, 0, GP);
  BB.boxAt(M.trimDark, 7.6, 0.2, 6.8, -10, 2.95, 126.5, 0, GP);

  /* ============ 4. Pier 15 (SHoP, 2011): a two level pier, the upper deck a lawn; Watermark bar (78 South Street) ============ */
  (function(){
    var x0 = -114, x1 = -91, z0 = 41, z1 = 213, cx = (x0 + x1) / 2, L = z1 - z0, W = x1 - x0;
    BB.P15 = { x0: x0, x1: x1, z0: z0, z1: z1 };
    /* lower deck: concrete slab on piles, plank surface */
    BB.boxAt(M.concrete, W, 0.7, L, cx, -0.35, (z0 + z1) / 2, 0, GP);
    var g = BB.boxGeo(W, 0.04, L); var uv = g.attributes.uv; for (var k = 0; k < uv.count; k++){ var u1 = uv.getX(k); uv.setXY(k, uv.getY(k), u1); }
    BB.put(deckMat, g, BB.mat4(cx, 0.02, (z0 + z1) / 2, 0), GP, { noShadow: true });
    for (var z = z0 + 2; z < z1; z += 4) for (var x = x0 + 1.5; x < x1; x += 5) BB.put(pileMat, pileGeo, BB.mat4(x, (WL - 2 - 0.7) / 2, z, 0, 0, 0, 1.2, (-0.7 - WL + 2), 1.2), GP, { noShadow: true });
    /* railings round the lower deck */
    [[x0 + 0.2, z0, x0 + 0.2, z1], [x1 - 0.2, z0, x1 - 0.2, z1], [x0, z1 - 0.2, x1, z1 - 0.2]].forEach(function(r){
      var a = V(r[0], 1.07, r[1]), b = V(r[2], 1.07, r[3]), l = a.distanceTo(b);
      BB.put(M.blackIron, BB.lineTube(a, b, 0.03, 8), null, GP);
      for (var s = 0; s <= l; s += 2){ var t = s / l; BB.put(M.blackIron, railPost, BB.mat4(r[0] + (r[2] - r[0]) * t, 0.535, r[1] + (r[3] - r[1]) * t, 0), GP); }
    });
    /* two glazed pavilions under the upper deck, timber clad ends */
    var upY = 6.2, pv = [[z0 + 22, z0 + 62], [z0 + 82, z0 + 132]];
    var cedar = BB.pbr('weathered_planks', { metal: 0, tint: 0xa08664, scale: 0.8 });
    pv.forEach(function(r, k){
      var zc = (r[0] + r[1]) / 2, zl = r[1] - r[0], pw = W - 8;
      BB.boxAt(BB.glassTier('shop', k ? 0.95 : 0.05), pw, upY - 0.6, zl, cx, (upY - 0.6) / 2, zc, 0, GP);
      for (var z = r[0]; z <= r[1]; z += 2.2){ BB.boxAt(M.mullion, 0.08, upY - 0.6, 0.08, cx - pw / 2, (upY - 0.6) / 2, z, 0, GP); BB.boxAt(M.mullion, 0.08, upY - 0.6, 0.08, cx + pw / 2, (upY - 0.6) / 2, z, 0, GP); }
      BB.boxAt(cedar, pw + 0.2, upY - 0.6, 0.4, cx, (upY - 0.6) / 2, r[0], 0, GP);
      BB.boxAt(cedar, pw + 0.2, upY - 0.6, 0.4, cx, (upY - 0.6) / 2, r[1], 0, GP);
    });
    /* upper deck: a slab on steel columns; lawn on top, timber bleacher steps rising toward the river end */
    BB.boxAt(M.concrete, W, 0.6, L - 40, cx, upY, z0 + 20 + (L - 40) / 2, 0, GP);
    for (z = z0 + 22; z < z1 - 18; z += 9) [x0 + 1, x1 - 1].forEach(function(x){ BB.put(M.steel, new THREE.CylinderGeometry(0.22, 0.22, upY, 10), BB.mat4(x, upY / 2, z, 0), GP); });
    var lawn = M.grass.clone(); lawn.polygonOffset = true; lawn.polygonOffsetFactor = -2;
    var lg = BB.boxGeo(W - 3, 0.25, 70); BB.put(lawn, lg, BB.mat4(cx, upY + 0.42, z0 + 70, 0), GP);
    for (var st = 0; st < 10; st++){
      BB.boxAt(cedar, W - 3, 0.45, 1.2, cx, upY + 0.5 + st * 0.45, z0 + 108 + st * 1.2, 0, GP);
    }
    BB.boxAt(cedar, W - 3, 0.45 * 10, 30, cx, upY + 0.3 + 2.25, z0 + 108 + 12 + 15, 0, GP);
    /* glass guard round the upper deck */
    var guard = new THREE.MeshStandardMaterial({ color: 0x9fb4b8, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.25, depthWrite: false });
    [[x0 + 0.2, x0 + 0.2], [x1 - 0.2, x1 - 0.2]].forEach(function(r){ BB.boxAt(guard, 0.03, 1.1, L - 40, r[0], upY + 0.85, z0 + 20 + (L - 40) / 2, 0, GP, { noShadow: true }); });
    /* ramp stair from the esplanade to the upper deck at the land end */
    for (st = 0; st < 18; st++) BB.boxAt(cedar, 3.2, 0.18, 0.95, x1 - 3, 0.09 + st * 0.34, z0 + 2 + st * 0.95, 0, GP);
    /* Watermark (handoff s5, Pier 15, 78 South Street): sign on the land end pavilion face */
    BB.signBoard(['WATERMARK', 'Pier 15'], cx, 4.6, pv[0][0] - 0.25, 0, -1, 5.0, 0.8, { bg: '#13232c', fg: '#e9e2cc', font: '"Helvetica Neue", Arial, sans-serif', addr: 'Pier 15, 78 South Street', src: 'handoff s5', group: GP, inferred: 'which pavilion face carries the sign is unverified' });
    BB.labelPts = BB.labelPts || [];
  })();

  /* ============ 5. Pier 17 (SHoP, 2018): glass box, 4 storeys, rooftop ============ */
  (function(){
    var b = BB.osmById[285950768]; if (!b) return;
    var xs = b.p.map(function(p){ return p[0]; }), zs = b.p.map(function(p){ return p[1]; });
    var x0 = Math.min.apply(null, xs) + 0.3, x1 = Math.max.apply(null, xs) - 0.3, z0 = Math.min.apply(null, zs) + 0.3, z1 = Math.max.apply(null, zs) - 0.3;
    var cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = x1 - x0, D = z1 - z0;
    var ROOF = S.PIER17_MAIN_ROOF, MAXR = S.PIER17_ROOF_MAX, MECH = S.PIER17_MECH;
    var flH = ROOF / 4;
    BB.p17 = { x0: x0, x1: x1, z0: z0, z1: z1, roof: ROOF };
    var white = BB.pbr('concrete_wall_004', { metal: 0, tint: 0xe9e8e2, scale: 2 });
    var zinc = BB.pbr('painted_metal_shutter', { tint: 0xb6bbbe, scale: 2, normalScale: 0.5 });
    /* the building is split into blocks with glass garage door bays at ground level; a slot (passage) cuts through the middle */
    var slotZ = [cz - 4, cz + 4];
    function glassBlock(xa, xb, za, zb, ya, yb, tier){
      var w = xb - xa, d = zb - za, mx = (xa + xb) / 2, mz = (za + zb) / 2, h = yb - ya;
      BB.boxAt(BB.glassTier(ya < 1 ? 'shop' : 'office', tier), w, h - 0.5, d, mx, ya + (h - 0.5) / 2, mz, 0, GP);
      /* slab edge band */
      BB.boxAt(white, w + 0.3, 0.5, d + 0.3, mx, yb - 0.25, mz, 0, GP);
      /* vertical mullions: 1.5 m on long faces, fins on short faces */
      for (var x = xa; x <= xb + 0.01; x += w / Math.max(1, Math.round(w / 1.5))){ [za, zb].forEach(function(z){ BB.boxAt(M.mullion, 0.07, h - 0.5, 0.18, x, ya + (h - 0.5) / 2, z, 0, GP, { noShadow: true }); }); }
      for (var z = za; z <= zb + 0.01; z += d / Math.max(1, Math.round(d / 1.5))){ [xa, xb].forEach(function(x){ BB.boxAt(M.mullion, 0.18, h - 0.5, 0.07, x, ya + (h - 0.5) / 2, z, 0, GP, { noShadow: true }); }); }
      /* transom line */
      BB.boxAt(M.mullion, w + 0.02, 0.07, d + 0.02, mx, ya + Math.min(3.1, h * 0.6), mz, 0, GP, { noShadow: true });
    }
    for (var f = 0; f < 4; f++){
      var ya = f * flH, yb = (f + 1) * flH, inset = f === 3 ? 3.0 : 0;
      glassBlock(x0 + inset, x1 - inset, z0 + inset, slotZ[0], ya, yb, [0.05, 0.4, 0.6, 0.85][f]);
      glassBlock(x0 + inset, x1 - inset, slotZ[1], z1 - inset, ya, yb, [0.05, 0.55, 0.75, 0.95][f]);
    }
    /* the slot is bridged above the ground floor */
    for (f = 1; f < 4; f++) glassBlock(x0 + 6, x1 - 6, slotZ[0], slotZ[1], f * flH, (f + 1) * flH, 0.7);
    /* roof deck slab and the zinc clad parapet */
    BB.boxAt(white, W + 0.6, 0.6, D + 0.6, cx, ROOF + 0.3, cz, 0, GP);
    var deckTop = ROOF + 0.6;
    var roofDeck = BB.pbr('large_grey_tiles', { metal: 0, tint: 0xb8b4ac, scale: 0.4 });
    BB.boxAt(roofDeck, W - 0.4, 0.05, D - 0.4, cx, deckTop + 0.02, cz, 0, GP, { noShadow: true });
    var guard = new THREE.MeshStandardMaterial({ color: 0xa8b8bc, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.28, depthWrite: false });
    [[cx, z0, W, 0.04], [cx, z1, W, 0.04]].forEach(function(r){ BB.boxAt(guard, r[2], 1.2, r[3], r[0], deckTop + 0.6, r[1], 0, GP, { noShadow: true }); });
    [[x0, cz, 0.04, D], [x1, cz, 0.04, D]].forEach(function(r){ BB.boxAt(guard, r[2], 1.2, r[3], r[0], deckTop + 0.6, r[1], 0, GP, { noShadow: true }); });
    BB.put(M.stainless, BB.lineTube(V(x0, deckTop + 1.2, z0), V(x1, deckTop + 1.2, z0), 0.04, 8), null, GP);
    BB.put(M.stainless, BB.lineTube(V(x0, deckTop + 1.2, z1), V(x1, deckTop + 1.2, z1), 0.04, 8), null, GP);
    BB.put(M.stainless, BB.lineTube(V(x0, deckTop + 1.2, z0), V(x0, deckTop + 1.2, z1), 0.04, 8), null, GP);
    BB.put(M.stainless, BB.lineTube(V(x1, deckTop + 1.2, z0), V(x1, deckTop + 1.2, z1), 0.04, 8), null, GP);
    /* the taller volumes on the roof: stair and lift cores to the maximum roof height, mechanicals above */
    [[x0 + 8, cz - 10, 10, 12], [x1 - 9, cz + 14, 12, 10]].forEach(function(r){
      BB.boxAt(zinc, r[2], MAXR - ROOF, r[3], r[0], ROOF + (MAXR - ROOF) / 2, r[1], 0, GP);
      BB.boxAt(M.steel, r[2] * 0.6, MECH - MAXR, r[3] * 0.6, r[0], MAXR + (MECH - MAXR) / 2, r[1], 0, GP);
      for (var k = 0; k < 6; k++) BB.boxAt(M.blackIron, r[2] * 0.6, 0.05, 0.05, r[0], MAXR + 0.2 + k * 0.22, r[1] - r[3] * 0.3, 0, GP, { noShadow: true });
    });
    /* the rooftop venue's permanent stage frame, at the river end. Seasonal venue (May to October): no event, no tent, no rink */
    var sx = cx, sz = z1 - 16;
    [[-9, -5], [9, -5], [-9, 5], [9, 5]].forEach(function(o){ BB.put(M.steel, new THREE.CylinderGeometry(0.25, 0.25, 9, 10), BB.mat4(sx + o[0], deckTop + 4.5, sz + o[1], 0), GP); });
    BB.boxAt(M.steel, 19, 1.2, 1.0, sx, deckTop + 9, sz - 5, 0, GP); BB.boxAt(M.steel, 19, 1.2, 1.0, sx, deckTop + 9, sz + 5, 0, GP);
    BB.boxAt(M.steel, 1.0, 1.2, 11, sx - 9, deckTop + 9, sz, 0, GP); BB.boxAt(M.steel, 1.0, 1.2, 11, sx + 9, deckTop + 9, sz, 0, GP);
    BB.boxAt(M.trimDark, 16, 1.1, 9, sx, deckTop + 0.55, sz, 0, GP);
    /* tenant signs: only where the handoff gives a position. The Fulton, northeast corner; Carne Mare, southwest corner.
       Gitano NYC, Mister Dips, Riverdeck Bar: in the building, position unverified, listed in the directory only. */
    BB.signBoard(['THE FULTON', ''], x1 + 0.05, flH - 0.9, z0 + 12, 1, 0, 6.0, 0.9, { bg: '#0f1418', fg: '#e8e2d2', font: '"Helvetica Neue", Arial, sans-serif', addr: 'Pier 17, 89 South Street, northeast corner', src: 'handoff s5', group: GP, inferred: 'northeast taken as the face toward the Brooklyn Bridge; which end of that face is unverified' });
    BB.signBoard(['CARNE MARE', ''], x0 - 0.05, flH - 0.9, z1 - 14, -1, 0, 5.4, 0.9, { bg: '#2a1712', fg: '#efe0c6', addr: 'Pier 17, 89 South Street, southwest corner', src: 'handoff s5', group: GP, inferred: 'southwest taken as the face toward Pier 16; which end of that face is unverified' });
    /* the deck round the building: planks, a granite edge, benches */
    var apron = [[21, 127], [31, 127], [31, 207], [129, 207], [129, 98], [128, 98]];
    var ag = BB.capGeo([[21, 126.5], [31, 126.5], [31, 90], [129, 90], [129, 206], [31, 206]], 0.025);
    BB.put(deckMat, ag, null, GP, { noShadow: true });
  })();

  /* ============ 6. the Tin Building (1907, moved 32 ft and rebuilt 2022), Balloon Museum in 2026 ============ */
  (function(){
    var b = BB.osmById[890490741]; if (!b) return;
    var xs = b.p.map(function(p){ return p[0]; }), zs = b.p.map(function(p){ return p[1]; });
    var x0 = Math.min.apply(null, xs) + 0.2, x1 = Math.max.apply(null, xs) - 0.2, z0 = Math.min.apply(null, zs) + 0.2, z1 = Math.max.apply(null, zs) - 0.2;
    var cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = x1 - x0, D = z1 - z0, H = 9.2, RIDGE = b.h || 11.5;
    BB.tin = { x0: x0, x1: x1, z0: z0, z1: z1 };
    var tin = M.tin, trim = M.trimWhite, ironGreen = BB.pbr('painted_metal_shutter', { tint: 0x5e7a6e, metal: 0, scale: 2, normalScale: 0.5 });
    /* corrugated walls: the ribs run vertically (texture turned a quarter) */
    function corr(w, h){ var g = BB.boxGeo(w, h, 0.18); var uv = g.attributes.uv; for (var k = 0; k < uv.count; k++){ var u = uv.getX(k); uv.setXY(k, uv.getY(k), u); } return g; }
    var flY = [0, 4.6, H];
    /* each long face: bays of 4.2 m, ground floor shopfront glass in green framed openings, upper floor sash windows */
    function face(ax, az, bx, bz, nx, nz){
      var L = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L, ry = -Math.atan2(tz, tx), bays = Math.round(L / 4.2), sp = L / bays;
      for (var i = 0; i < bays; i++){
        var s = sp * (i + 0.5), px = ax + tx * s, pz = az + tz * s;
        /* pilasters between bays */
        BB.put(ironGreen, BB.boxGeo(0.45, H, 0.35), BB.mat4(ax + tx * sp * i + nx * 0.12, H / 2, az + tz * sp * i + nz * 0.12, ry), GP);
        /* ground: glazed doors in a green frame */
        BB.put(BB.glassTier('shop', 0.05), BB.boxGeo(sp - 1.3, 3.4, 0.04), BB.mat4(px - nx * 0.05, 1.9, pz - nz * 0.05, ry), GP);
        BB.put(ironGreen, BB.boxGeo(sp - 0.9, 0.18, 0.2), BB.mat4(px, 3.7, pz, ry), GP);
        BB.put(ironGreen, BB.boxGeo(0.12, 3.4, 0.16), BB.mat4(px, 1.9, pz, ry), GP, { noShadow: true });
        BB.put(tin, corr(sp - 0.45, 0.8), BB.mat4(px, 4.2, pz, ry), GP);
        /* upper: corrugated panel with a pair of windows */
        BB.put(tin, corr(sp - 0.45, H - 4.6), BB.mat4(px - nx * 0.02, 4.6 + (H - 4.6) / 2, pz - nz * 0.02, ry), GP);
        [-0.8, 0.8].forEach(function(o){
          var wx = px + tx * o, wz = pz + tz * o;
          BB.put(BB.glassTier('office', BB.hash(i, o + 3)), BB.boxGeo(1.1, 2.2, 0.04), BB.mat4(wx + nx * 0.08, 6.0, wz + nz * 0.08, ry), GP);
          BB.put(trim, BB.boxGeo(1.35, 0.12, 0.2), BB.mat4(wx + nx * 0.12, 7.2, wz + nz * 0.12, ry), GP);
          BB.put(trim, BB.boxGeo(1.35, 0.1, 0.22), BB.mat4(wx + nx * 0.12, 4.85, wz + nz * 0.12, ry), GP);
          BB.put(trim, BB.boxGeo(0.08, 2.2, 0.12), BB.mat4(wx + nx * 0.12, 6.0, wz + nz * 0.12, ry), GP, { noShadow: true });
        });
      }
      /* cornice */
      BB.put(trim, BB.boxGeo(L + 0.6, 0.5, 0.7), BB.mat4((ax + bx) / 2 + nx * 0.3, H + 0.1, (az + bz) / 2 + nz * 0.3, ry), GP);
      BB.put(ironGreen, BB.boxGeo(L + 0.2, 0.25, 0.4), BB.mat4((ax + bx) / 2 + nx * 0.2, 4.6, (az + bz) / 2 + nz * 0.2, ry), GP);
    }
    face(x0, z0, x1, z0, 0, -1); face(x1, z1, x0, z1, 0, 1); face(x0, z1, x0, z0, -1, 0); face(x1, z0, x1, z1, 1, 0);
    /* a dark core box behind the faces */
    BB.boxAt(M.trimDark, W - 1, H - 0.2, D - 1, cx, H / 2, cz, 0, GP, { noShadow: true });
    /* roof: low pitched corrugated roof, ridge along x, with a raised clerestory monitor */
    var rise = RIDGE - H - 1.0, half = D / 2, sl = Math.hypot(half, rise), ang = Math.atan2(rise, half);
    var roofTin = BB.pbr('corrugated_iron', { tint: 0x8e9692 });
    [1, -1].forEach(function(sd){
      var g = BB.boxGeo(W + 0.8, 0.1, sl + 0.5); var uv = g.attributes.uv; for (var k = 0; k < uv.count; k++){ var u = uv.getX(k); uv.setXY(k, uv.getY(k), u); }
      BB.put(roofTin, g, BB.mat4(cx, H + 0.3 + rise / 2, cz + sd * half / 2, 0, sd * ang), GP);
    });
    BB.boxAt(trim, W * 0.7, 1.0, 3.0, cx, H + rise + 0.8, cz, 0, GP);
    BB.boxAt(BB.glassTier('office', 0.6), W * 0.7 - 0.4, 0.6, 3.04, cx, H + rise + 0.8, cz, 0, GP);
    BB.boxAt(roofTin, W * 0.72, 0.1, 3.6, cx, H + rise + 1.35, cz, 0, GP);
    /* Balloon Museum (handoff s5: the Tin Building is the Balloon Museum in 2026). Banner over the South Street entrance. */
    BB.signBoard(['BALLOON MUSEUM', 'Tin Building'], cx, H - 1.0, z0 - 0.3, 0, -1, 9.0, 1.3, { bg: '#f2efe8', fg: '#1d2a44', font: '"Helvetica Neue", Arial, sans-serif', addr: 'Tin Building, 96 South Street', src: 'handoff s5', group: GP, inferred: 'sign design and position unverified; the building and tenant are verified', lit: 0.4 });
  })();

  /* ============ 7. the Titanic Memorial Lighthouse (1913, at Fulton and Pearl/Water), 60 ft ============ */
  (function(){
    var node = (window.SS_OSM.nodes || []).filter(function(n){ return /Titanic/i.test(n.n || ''); })[0];
    var x = node ? node.p[0] : 56.5, z = node ? node.p[1] : -139.8, H = S.LIGHTHOUSE_H;
    var stucco = BB.pbr('concrete_wall_004', { metal: 0, tint: 0xd9d2c2 });
    BB.put(M.granite, new THREE.CylinderGeometry(1.9, 2.1, 1.2, 24), BB.mat4(x, 0.6, z, 0), GP);
    BB.put(stucco, new THREE.CylinderGeometry(1.15, 1.55, H - 8.5, 28, 6), BB.mat4(x, 1.2 + (H - 8.5) / 2, z, 0), GP);
    var top = 1.2 + H - 8.5;
    BB.put(M.lintel, new THREE.CylinderGeometry(1.6, 1.25, 0.6, 24), BB.mat4(x, top + 0.3, z, 0), GP);
    for (var a = 0; a < 16; a++){ var t = a / 16 * Math.PI * 2; BB.put(M.blackIron, railPost, BB.mat4(x + Math.cos(t) * 1.5, top + 1.1, z + Math.sin(t) * 1.5, 0), GP); }
    BB.put(M.blackIron, new THREE.TorusGeometry(1.5, 0.03, 6, 32), BB.mat4(x, top + 1.62, z, 0, Math.PI / 2), GP);
    BB.put(M.glass, new THREE.CylinderGeometry(0.85, 0.85, 2.2, 16), BB.mat4(x, top + 1.7, z, 0), GP);
    BB.put(M.ironGreen, new THREE.ConeGeometry(1.05, 1.4, 16), BB.mat4(x, top + 3.5, z, 0), GP);
    BB.put(M.ironGreen, new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), BB.mat4(x, top + 5.0, z, 0), GP);
    BB.put(M.brass, new THREE.SphereGeometry(0.42, 18, 12), BB.mat4(x, top + 5.3, z, 0), GP);   /* the time ball */
    BB.put(M.lampGlow, new THREE.CylinderGeometry(0.4, 0.4, 0.8, 12), BB.mat4(x, top + 1.7, z, 0), GP, { noShadow: true });
    BB.lighthouse = { x: x, z: z, h: H };
  })();

  /* ============ 8. street furniture: Seaport lamp posts, benches, bare trees ============ */
  /* lamps follow the pedestrian streets and the esplanade every ~16 m, set 1 m in from the street edge */
  var lampPole = new THREE.CylinderGeometry(0.06, 0.1, 3.9, 10), lampBase = new THREE.CylinderGeometry(0.17, 0.2, 0.7, 12);
  var lantern = new THREE.CylinderGeometry(0.2, 0.13, 0.5, 6), lampCap = new THREE.ConeGeometry(0.28, 0.3, 6);
  var lampGlass = M.lampGlow;
  /* the Seaport post: a fluted cast iron base and tapered shaft carrying a bracketed Victorian lantern (the lantern
     head is a photoscanned model placed by props.js). The arm reaches over the walkway, away from the nearest wall. */
  BB.lampHeads = [];
  var collar = new THREE.CylinderGeometry(0.11, 0.11, 0.12, 12), finial = new THREE.SphereGeometry(0.07, 10, 8);
  var fluted = (function(){ var pts = [[0.24, 0], [0.24, 0.08], [0.2, 0.14], [0.19, 0.5], [0.15, 0.62], [0.16, 0.7], [0.11, 0.86], [0.09, 1.1]].map(function(q){ return new THREE.Vector2(q[0], q[1]); }); return new THREE.LatheGeometry(pts, 16); })();
  function lamp(x, z, dirHint){
    var top = 3.75, best = dirHint, bd = -1;
    if (!best){
      for (var k = 0; k < 8; k++){
        var a = k * Math.PI / 4, dx = Math.sin(a), dz = Math.cos(a), free = 0;
        for (var r = 1.5; r <= 6; r += 1.5) if (!BB.inBuilding(x + dx * r, z + dz * r) && BB.onLand(x + dx * r, z + dz * r)) free++;
        if (free > bd){ bd = free; best = a; }
      }
    }
    BB.put(M.blackIron, fluted, BB.mat4(x, 0, z, 0), GP);
    BB.put(M.blackIron, new THREE.CylinderGeometry(0.055, 0.09, top - 1.1, 10), BB.mat4(x, 1.1 + (top - 1.1) / 2, z, 0), GP);
    BB.put(M.blackIron, collar, BB.mat4(x, top, z, 0), GP);
    var lx = x + Math.sin(best) * 0.62, lz = z + Math.cos(best) * 0.62, ly = top + 0.39 + 0.73;
    BB.put(lampGlass, BB.boxGeo(0.2, 0.3, 0.2), BB.mat4(lx, ly, lz, best), GP, { noShadow: true });
    BB.lampHeads.push([x, top + 0.39, z, best]);
    BB.lamps.push([lx, ly, lz]);
  }
  var lampSpots = [];
  BB.roads.forEach(function(R){
    if (!R.ped) return;
    var P = R.r.p;
    for (var i = 0; i < P.length - 1; i++){
      var a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 2) continue;
      var tx = dx / l, tz = dz / l, nx = -tz, nz = tx;
      for (var s = 6; s < l; s += 16){
        var sd = (Math.floor(s / 16) % 2) ? 1 : -1, x = a[0] + tx * s + nx * sd * (R.hw - 1.0), z = a[1] + tz * s + nz * sd * (R.hw - 1.0);
        if (Math.hypot(x - 20, z + 60) > 260 || BB.inBuilding(x, z) || !BB.onLand(x, z)) continue;
        if (lampSpots.some(function(q){ return Math.hypot(q[0] - x, q[1] - z) < 9; })) continue;
        lampSpots.push([x, z]); lamp(x, z);
      }
    }
  });
  /* esplanade lamps and benches along the bulkhead, Pier 15 to Pier 17 */
  for (var ex = -150; ex < 175; ex += 15){
    if ((ex > -116 && ex < -88) || (ex > -36 && ex < 34)) continue;
    var ez = 36;
    lamp(ex, ez);
  }
  for (var py = 50; py < 188; py += 18){ lamp(-21, py); }
  var benchWood = BB.pbr('rough_wood', { metal: 0, tint: 0xa88a64, scale: 3 });
  /* benches: photoscanned cast iron and timber park benches, placed by props.js */
  BB.benchSpots = [];
  function bench(x, z, ry){ BB.benchSpots.push([x, z, ry]); }
  for (ex = -140; ex < 170; ex += 15){ if ((ex > -116 && ex < -88) || (ex > -36 && ex < 34)) continue; bench(ex + 7, 37.2, 0); }
  for (py = 58; py < 185; py += 18) bench(-24, py, Math.PI / 2);

  /* bare December trees (London planes and honey locusts on these streets): a recursive branching skeleton, tapered
     tubes, no leaves. Trees stand in tree pits on the sidewalks, never in a roadway. */
  var bark = BB.pbr('rough_wood', { metal: 0, tint: 0x6a6258, scale: 1.5 });
  function tree(x, z, h, seed){
    var r = function(k){ return BB.hash(seed * 13.1 + k, seed * 7.7); };
    var geos = [];
    function branch(p, dir, len, rad, depth, k){
      var end = p.clone().addScaledVector(dir, len);
      var g = new THREE.CylinderGeometry(rad * 0.68, rad, len, depth > 2 ? 6 : 4, 1, true);
      g.translate(0, len / 2, 0);
      var q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize());
      g.applyQuaternion(q); g.translate(p.x, p.y, p.z); geos.push(g);
      if (depth === 0 || rad < 0.012) return;
      var n = depth > 3 ? 2 : 3;
      for (var i = 0; i < n; i++){
        var a = r(k * 3 + i) * Math.PI * 2, tilt = 0.35 + r(k * 5 + i + 1) * 0.5;
        var nd = dir.clone().applyAxisAngle(V(Math.cos(a), 0, Math.sin(a)), tilt).normalize();
        nd.y = Math.max(0.15, nd.y);
        branch(end, nd.normalize(), len * (0.62 + r(k + i * 7) * 0.18), rad * 0.62, depth - 1, k * 4 + i + 1);
      }
    }
    branch(V(x, 0, z), V(0, 1, 0), h * 0.36, 0.14 + h * 0.008, 5, 1);
    geos.forEach(function(g){ BB.put(bark, g, null, GP); });
    /* tree pit: granite edging, soil */
    BB.put(M.granite, BB.boxGeo(1.6, 0.08, 1.6), BB.mat4(x, 0.02, z, 0), GP, { noShadow: true });
    BB.put(new THREE.MeshStandardMaterial({ color: 0x2a221a, roughness: 1 }), BB.boxGeo(1.3, 0.09, 1.3), BB.mat4(x, 0.025, z, 0), GP, { noShadow: true });
  }
  BB.treeMat = bark;
  var treeSpots = [[-40, 30], [-55, 30], [-70, 30], [40, 31], [52, 31], [64, 31], [76, 31], [88, 31], [100, 31], [-140, 30], [-128, 30],
    [-36, -18], [-36, -32], [-36, -46], [-36, -60], [-36, -74], [114, -12], [114, -28], [114, -44]];
  treeSpots.forEach(function(t, k){
    if (BB.inBuilding(t[0], t[1]) || !BB.onLand(t[0], t[1])) return;
    tree(t[0], t[1], 8 + BB.hash(k, 3) * 4, k + 1);
  });

  /* ============ 9. lamp light: real point lights on the lamps nearest the camera (night and dusk) ============ */
  var NL = 10, pls = [];
  for (var li = 0; li < NL; li++){ var pl = new THREE.PointLight(0xffc68a, 0, 22, 1.6); pl.castShadow = false; BB.scene.add(pl); pls.push(pl); }
  var lampI = 0, camP = new THREE.Vector3();
  var prevLight = BB.onLight;
  BB.onLight = function(p){ if (prevLight) prevLight(p); lampI = p.lamp; };
  BB.updaters.push(function(){
    camP.copy(BB.controls.target).lerp(BB.camera.position, 0.5);
    var all = BB.lamps.concat(BB.lampPts || []);
    all.sort(function(a, b){ return Math.hypot(a[0] - camP.x, a[2] - camP.z) - Math.hypot(b[0] - camP.x, b[2] - camP.z); });
    for (var i = 0; i < NL; i++){
      var L = all[i]; if (!L){ pls[i].intensity = 0; continue; }
      pls[i].position.set(L[0], L[1] - 0.3, L[2]); pls[i].intensity = lampI * 9;
    }
  });
})();
