/* neighbours.js: the two block radius from city footprints, the 11 Wall Street annex, and the far city.
   OWNER: Opus (massing, heights, setbacks), Neon (facade material and window light).

   Footprints: NYC building footprints joined to PLUTO by tax lot (data/city.js). Heights: the handoff's figure
   wherever section 4 gives one, otherwise the city's roof height. Facades: photographed Poly Haven scans for
   the wall (limestone stand in, brick, granite, white brick), and a window grid drawn in the shader from each
   building's floor count and bay width. The window grid, its blinds and which rooms are lit are procedural and
   deterministic (they do not change between loads or frames); the build notes say so. Real per building window
   rhythms are used only where the handoff gives them (25 Broad Street: 10 bays on Broad Street). */
(function(){
  'use strict';
  var NY = window.NY, THREE = window.THREE, FT = NY.FT;
  var data = window.cityBuildings || [];

  /* ---------- facade styles: one photographed wall set each ---------- */
  function facadeMaterial(set, tile, tint, opt){
    opt = opt || {};
    var m = NY.pbr(set, { tile: tile, tint: tint, normal: 0.7 });
    var U = { uLit: { value: 0 }, uDay: { value: 1 }, uGlass: { value: new THREE.Color(opt.glass || 0x2a3036) }, uSky: { value: new THREE.Color(0.55, 0.62, 0.72) } };
    m.onBeforeCompile = function(sh){
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 fac; attribute vec4 fac2; varying vec4 vFac; varying vec4 vFac2; varying vec3 vWP2;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvFac = fac; vFac2 = fac2; vWP2 = (modelMatrix * vec4(transformed,1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vFac; varying vec4 vFac2; varying vec3 vWP2; uniform float uLit, uDay; uniform vec3 uGlass, uSky;\n' +
          'float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
          'float winMask; float glassAmt; vec3 litCol;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n' + [
          'winMask = 0.0; glassAmt = 0.0; litCol = vec3(0.0);',
          'float cu = vFac.x, seed = vFac.z, paired = vFac.w, fh = vFac2.x, gh = vFac2.y, ww = vFac2.z, wh = vFac2.w;',
          'float y = vWP2.y;',
          'if (fh > 0.1) {',
          '  float cell = floor(cu), fu = fract(cu);',
          '  if (y < gh) {',
          '    float sv = y / gh;',
          '    float shop = step(0.14, fu) * step(fu, 0.86) * step(0.04, sv) * step(sv, 0.8);',
          '    float mul = step(0.02, abs(fu - 0.5)) * step(0.022, abs(sv - 0.6)) * step(0.015, abs(fu - 0.32)) * step(0.015, abs(fu - 0.68));',
          '    float glass = shop * mul; float bronze = shop * (1.0 - mul);',
          '    winMask = glass; glassAmt = glass * 0.85;',
          '    diffuseColor.rgb = mix(diffuseColor.rgb, uGlass * 0.6, glass); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.12, 0.08), bronze);',
          '    diffuseColor.rgb *= mix(1.0, mix(0.55, 1.0, smoothstep(0.8, 0.62, sv)), shop);',
          '    float on = step(0.5, h21(vec2(cell, seed * 7.0)));',
          '    litCol = vec3(1.0, 0.78, 0.55) * on * 0.2 * glass * (0.4 + 0.6 * h21(vec2(cell, 3.0))) * (0.55 + 0.45 * smoothstep(0.0, 0.6, sv));',
          '    diffuseColor.rgb *= mix(1.0, 0.82, step(sv, 0.9) * (1.0 - shop));',
          '  } else {',
          '    float fl = floor((y - gh) / fh), fv = fract((y - gh) / fh);',
          '    float x0 = 0.5 - ww * 0.5, x1 = 0.5 + ww * 0.5, y0 = 0.5 - wh * 0.5 + 0.05, y1 = 0.5 + wh * 0.5 + 0.05;',
          '    float inW = step(x0, fu) * step(fu, x1) * step(y0, fv) * step(fv, y1);',
          '    float mull = paired > 0.5 ? (1.0 - step(0.5 - 0.02, fu) * step(fu, 0.5 + 0.02)) : 1.0;',
          '    float rail = 1.0 - step(y0 + (y1 - y0) * 0.52, fv) * step(fv, y0 + (y1 - y0) * 0.56);',
          '    float sash = inW * mull * rail;',
          '    winMask = inW; glassAmt = sash;',
          /* reveal: a soft shadow inside the top and the sun side of each opening, the frame lighter */
          '    float top = smoothstep(y1, y1 - 0.12, fv), side = smoothstep(x0, x0 + 0.08, fu);',
          '    float h = h21(vec2(cell + seed * 13.0, fl));',
          '    float floorOcc = h21(vec2(fl * 3.1, seed));',
          '    float occ = mix(0.15, 0.92, floorOcc);',
          '    float on = step(h, occ * uLit * 0.62);',
          '    float blind = step(0.72, h21(vec2(cell * 1.7, fl + seed)));',
          '    vec3 warm = mix(vec3(1.0, 0.78, 0.52), vec3(0.85, 0.92, 1.0), step(0.6, h21(vec2(fl, seed * 3.0))));',
          '    litCol = warm * on * sash * (0.55 + 0.45 * h21(vec2(cell, fl * 9.0))) * (blind > 0.5 ? 0.6 : 1.0);',
          '    vec3 glass = uGlass * (0.75 + 0.5 * h21(vec2(cell, fl))) ;',
          '    glass = mix(glass, vec3(0.62, 0.58, 0.5), blind * 0.55 * uDay);',
          '    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.30, 0.29), inW * (1.0 - sash));',
          '    diffuseColor.rgb = mix(diffuseColor.rgb, glass * mix(0.55, 1.0, top) * mix(0.75, 1.0, side), sash);',
          /* sills and lintels read as a lighter band */
          '    float sill = step(x0 - 0.02, fu) * step(fu, x1 + 0.02) * step(y0 - 0.05, fv) * step(fv, y0);',
          '    diffuseColor.rgb *= 1.0 + 0.12 * sill;',
          '  }',
          '}'
        ].join('\n'))
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, glassAmt);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.0, glassAmt);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += litCol * uLit * 0.6;\n{ float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 4.0); totalEmissiveRadiance += glassAmt * uSky * (0.03 + 0.22 * fr) * (0.25 + 0.75 * uDay) * (0.7 + 0.6 * h21(floor(vWP2.xz * 0.4) + floor(vWP2.y / 3.6))); }');
    };
    m.customProgramCacheKey = function(){ return 'facade:' + set; };
    m.userData.U = U;
    return m;
  }
  var STY = NY.STY = {
    lime:   { m: facadeMaterial('concrete_wall_008', 3.0, 0xe4dccd), ww: 0.42, wh: 0.55 },
    marble: { m: facadeMaterial('concrete_wall_008', 3.0, 0xf2eee6), ww: 0.56, wh: 0.6 },
    red:    { m: facadeMaterial('brick_wall_006', 2.4, 0xd8b7a5), ww: 0.44, wh: 0.55 },
    tan:    { m: facadeMaterial('brick_wall_001', 2.2, 0xe6d4bb), ww: 0.42, wh: 0.56 },
    granite:{ m: facadeMaterial('granite_wall', 2.4, 0xd2cdc4), ww: 0.4, wh: 0.54 },
    white:  { m: facadeMaterial('castle_brick_02_white', 2.5, 0xf0ece4), ww: 0.72, wh: 0.5 },
    sand:   { m: facadeMaterial('white_sandstone_blocks_02', 3.0, 0xd9cbb4), ww: 0.42, wh: 0.56 }
  };
  NY.facadeMats = Object.keys(STY).map(function(k){ return STY[k].m; });
  var roofMat = NY.pbr('concrete_pavement', { tile: 3, tint: 0x8e8a84 });
  var corniceMat = NY.pbr('concrete_wall_008', { tile: 2.2, tint: 0xd8d0c2, grime: 0.35 });
  var copper = new THREE.MeshStandardMaterial({ color: 0x5e9a84, roughness: 0.55, metalness: 0.35 });
  var tankWood = NY.plain(0x4c3a2a, 0.9), steel = NY.plain(0x3a3c3e, 0.55, 0.6);

  /* ---------- geometry writer with facade attributes ---------- */
  var bufs = new Map();
  function buf(mat){ if (!bufs.has(mat)) bufs.set(mat, { p: [], n: [], uv: [], fac: [], fac2: [] }); return bufs.get(mat); }
  function quad(b, a, c, y0, y1, u0, u1, nx, nz, F, F2){
    /* a, c: [x, z] wall ends; u0, u1: metres along the wall; F: [bay, seed, paired] */
    var v = [[a[0], y0, a[1], u0, y0], [c[0], y0, c[1], u1, y0], [c[0], y1, c[1], u1, y1], [a[0], y1, a[1], u0, y1]];
    [0, 1, 2, 0, 2, 3].forEach(function(i){
      var q = v[i]; b.p.push(q[0], q[1], q[2]); b.n.push(nx, 0, nz); b.uv.push(q[3], q[4]);
      b.fac.push(q[3] / F[0], q[4], F[1], F[2]); b.fac2.push(F2[0], F2[1], F2[2], F2[3]);
    });
  }
  /* walls of a footprint ring from y0 to y1, windows on floors of height fh above a ground storey gh */
  function walls(pts, y0, y1, sty, o){
    var b = buf(sty.m), ccw = NY.area(pts) > 0, seed = o.seed;
    for (var i = 0; i < pts.length; i++){
      var a = pts[i], c = pts[(i + 1) % pts.length], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz);
      if (L < 0.05) continue;
      var nx = ccw ? dz / L : -dz / L, nz = ccw ? -dx / L : dx / L;
      var bay = o.bay || 3.3;
      if (o.bayFor) bay = o.bayFor(nx, nz, L) || bay;
      var n = Math.max(1, Math.round(L / bay)); bay = L / n;
      if (L < 2.2) bay = 1e3;    // returns and notches stay blank
      quad(b, a, c, y0, y1, 0, L, nx, nz, [bay, seed + i * 0.37, o.paired ? 1 : 0], [o.fh, o.gh, sty.ww * (o.wwK || 1), sty.wh]);
    }
  }
  function cap(pts, y, mat){ NY.target = NY.G.ext; var shape = new THREE.Shape(pts.map(function(p){ return new THREE.Vector2(p[0], -p[1]); })); var g = new THREE.ShapeGeometry(shape); g.rotateX(-Math.PI / 2); NY.add(g, mat, 0, y, 0); }
  /* a projecting cornice along every edge of a ring */
  function cornice(pts, y, depth, height, mat){
    NY.alongEdges(pts, function(cx, cz, L, yaw){
      NY.moulding([[0,0],[depth*0.3,height*0.15],[depth*0.35,height*0.45],[depth,height*0.75],[depth,height],[0,height]], L + depth * 0.9, mat || corniceMat, cx, y, cz, yaw);
    });
  }
  function tanks(pts, y, n){
    var c = NY.centroid(pts);
    for (var i = 0; i < n; i++){
      var tx = c[0] + (NY.rand() - 0.5) * 6, tz = c[1] + (NY.rand() - 0.5) * 6, r = 1.6 + NY.rand() * 0.6, h = 3.2 + NY.rand();
      for (var k = 0; k < 4; k++) NY.box(0.18, 2.2, 0.18, steel, tx + Math.cos(k * Math.PI / 2 + 0.78) * r * 0.8, y + 1.1, tz + Math.sin(k * Math.PI / 2 + 0.78) * r * 0.8);
      NY.cyl(r, r, h, tankWood, tx, y + 2.2 + h / 2, tz, 20);
      NY.add(new THREE.ConeGeometry(r * 1.04, 1.1, 20), tankWood, tx, y + 2.2 + h + 0.55, tz);
    }
  }

  /* half plane clip (Sutherland Hodgman) for splitting merged city footprints */
  function clip(pts, f){
    var out = [];
    for (var i = 0; i < pts.length; i++){
      var a = pts[i], b = pts[(i + 1) % pts.length], fa = f(a), fb = f(b);
      if (fa >= 0) out.push(a);
      if ((fa >= 0) !== (fb >= 0)){ var t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    return out;
  }
  NY.clipPoly = clip;

  /* ---------- a generic building: tiers, cornices, tanks ---------- */
  function building(pts, o){
    var H = o.h, fh = o.fh || 3.6, gh = o.gh == null ? Math.max(4.2, fh * 1.25) : o.gh, sty = STY[o.style], tiers = o.tiers || [[0, 1]];
    var cur = pts, y = 0;
    tiers.forEach(function(t, k){
      var inset = t[0], top = H * t[1];
      if (inset) cur = NY.offset(pts, inset);
      if (Math.abs(NY.area(cur)) < 20) return;
      walls(cur, y, top, sty, { seed: o.seed + k, fh: fh, gh: k === 0 ? gh : -1e3, bay: o.bay, bayFor: o.bayFor, paired: o.paired, wwK: o.wwK });
      cap(cur, top, roofMat);
      if (o.cornice !== false) cornice(cur, top - (k === tiers.length - 1 ? 1.1 : 0.6), k === tiers.length - 1 ? (o.corD || 0.9) : 0.45, k === tiers.length - 1 ? 1.1 : 0.6);
      y = top;
    });
    /* granite water table and storefront head at the ground storey */
    cornice(pts, 0, 0.18, 0.75, NY.M.granite);
    if (o.belt) cornice(pts, gh, 0.25, 0.35);
    if (o.tanks) tanks(cur, H, o.tanks);
    if (o.penthouse){ var c = NY.centroid(cur); NY.box(6, 4, 6, roofMat, c[0], H + 2, c[1]); }
    return cur;
  }
  NY.building = building;

  /* ---------- the special cases ---------- */
  var SPECIAL = {
    '1 WALL STREET': { h: 654 * FT, style: 'lime', fh: 654 * FT / 50, bay: 1.9, wwK: 0.8, tiers: [[0, 0.52], [3, 0.74], [7, 0.9], [11, 1]], corD: 0.4 },
    '25 BROAD STREET': { h: 276.55 * FT, style: 'sand', fh: 276.55 * FT / 20 * 0.97, gh: 7.5, tanks: 1, corD: 1.6, belt: true,
      bayFor: function(nx, nz, L){ return Math.abs(nz) > 0.8 ? (106.8 * FT) / 10 : null; } },   // 10 bays on Broad Street (handoff), Broad Street face looks -z
    '20 BROAD STREET': { h: 347 * FT, style: 'white', fh: 3.5, bay: 2.2, wwK: 1.2, cornice: false, tiers: [[0, 0.7], [4, 1]] },
    '30 BROAD STREET': { h: 561.44 * FT, style: 'lime', fh: 3.55, bay: 2.4, tiers: [[0, 0.45], [3, 0.7], [7, 1]] },
    '20 EXCHANGE PLACE': { h: 723.43 * FT, style: 'lime', fh: 3.85, bay: 2.3, tiers: [[0, 0.3], [4, 0.6], [9, 0.85], [13, 1]] },
    '37 WALL STREET': { style: 'tan', tanks: 1 },
    '45 WALL STREET': { style: 'red' },
    '30 WALL STREET': { style: 'granite', paired: true },
    '48 WALL STREET': { style: 'lime', paired: true },
    '2 WALL STREET': { style: 'lime' },
    '100 BROADWAY': { style: 'granite' }
  };
  var SKIP = { '26 WALL STREET': 1, '75 BROADWAY': 1 };

  data.forEach(function(b, idx){
    var a = b.address, pts = b.outline.map(function(p){ return [p[0], p[1]]; });
    if (SKIP[a]) return;
    var seed = idx * 1.618;
    if (a === '11 WALL STREET'){
      if (b.roof > 200) NY.annexOutline = pts;          // the annex lot; 18 Broad is built by exchange.js
      return;
    }
    if (a === '15 BROAD STREET'){
      /* the city footprint joins 15 Broad and 23 Wall. Cut the Corner out at x < -6, z < 62 (approximate split, flagged) */
      NY.cornerOutline = clip(clip(pts, function(p){ return -6 - p[0]; }), function(p){ return 62 - p[1]; });
      var A = clip(pts, function(p){ return p[0] + 6; }), Bp = clip(clip(pts, function(p){ return -6 - p[0]; }), function(p){ return p[1] - 62; });
      [A, Bp].forEach(function(part, k){ building(part, { h: 553.7 * FT * (k ? 0.78 : 1), style: 'lime', fh: 3.9, bay: 2.5, seed: seed + k, tiers: k ? [[0, 1]] : [[0, 0.42], [3, 0.7], [6, 1]], tanks: 0 }); });
      return;
    }
    if (a === '14 WALL STREET'){ NY.fourteenOutline = pts; return; }
    if (a === '40 WALL STREET'){ NY.fortyOutline = pts; return; }
    if (a === '55 WALL STREET'){ NY.cipOutline = pts; return; }
    var sp = SPECIAL[a] || {}, h = sp.h || b.roof * FT, floors = Math.max(1, b.floors || Math.round(h / 3.6));
    var styles = ['lime', 'red', 'tan', 'granite', 'sand', 'lime', 'tan'];
    building(pts, {
      h: h, style: sp.style || styles[Math.floor(NY.hash(idx, 3) * styles.length)], fh: sp.fh || Math.min(4.4, Math.max(3.1, h / floors)),
      gh: sp.gh, bay: sp.bay || 2.9 + NY.hash(idx, 5) * 0.8, bayFor: sp.bayFor, wwK: sp.wwK, paired: sp.paired || NY.hash(idx, 9) > 0.6,
      tiers: sp.tiers || (h > 150 ? [[0, 0.5], [2.5, 0.8], [5, 1]] : h > 70 ? [[0, 0.82], [2, 1]] : [[0, 1]]),
      tanks: sp.tanks != null ? sp.tanks : (h < 110 && NY.hash(idx, 11) > 0.45 ? 1 : 0), penthouse: h > 110, seed: seed, cornice: sp.cornice, corD: sp.corD, belt: sp.belt
    });
  });

  /* ---------- 11 Wall Street annex: 23 levels to 258 ft, setbacks at 9, 19 and 20, heavy cornice above 18 ---------- */
  (function(){
    var pts = NY.annexOutline; if (!pts) return;
    var fh = 258 * FT / 23, H = 258 * FT;
    NY.SPEC.annexFloor = fh;
    var lv = function(n){ return n * fh; };
    var o = { seed: 77, fh: fh, gh: fh * 1.35, paired: true, bay: 3.4 };
    var t1 = pts, t2 = NY.offset(pts, 1.2), t3 = NY.offset(pts, 2.6), t4 = NY.offset(pts, 4.0);
    walls(t1, 0, lv(9), STY.marble, o);  cap(t1, lv(9), roofMat);  cornice(t1, lv(9) - 0.7, 0.7, 0.7);
    walls(t2, lv(9), lv(19), STY.marble, Object.assign({}, o, { gh: -1e3 }));  cap(t2, lv(19), roofMat);
    cornice(t2, lv(18) - 0.2, 1.6, 1.5);                         // the heavy cornice above the 18th story
    walls(t3, lv(19), lv(20), STY.marble, Object.assign({}, o, { gh: -1e3 }));  cap(t3, lv(20), roofMat); cornice(t3, lv(20) - 0.4, 0.4, 0.4);
    walls(t4, lv(20), H, STY.marble, Object.assign({}, o, { gh: -1e3 }));  cap(t4, H, roofMat); cornice(t4, H - 0.6, 0.5, 0.6);
    cornice(t1, o.gh, 0.3, 0.45);                                // belt course above the first story
    cornice(t1, 0, 0.2, 0.8, NY.M.granite);
    NY.annexTop = H;
  })();

  /* ---------- the far city, to close the ends of the canyons (beyond the 230 m footprint radius) ---------- */
  (function(){
    var placed = 0;
    for (var i = 0; i < 260 && placed < 110; i++){
      var ang = NY.rand() * Math.PI * 2, d = 250 + NY.rand() * 520, x = Math.cos(ang) * d, z = Math.sin(ang) * d;
      if (z > 360) continue;                               // the East River
      if (z < -420) continue;                              // the Hudson
      if (x > 620) continue;                               // the Battery
      var w = 18 + NY.rand() * 26, dd = 18 + NY.rand() * 26, h = 30 + Math.pow(NY.rand(), 1.6) * 190;
      var pts = [[x - w/2, z - dd/2], [x + w/2, z - dd/2], [x + w/2, z + dd/2], [x - w/2, z + dd/2]];
      var st = ['lime', 'red', 'tan', 'granite', 'white', 'sand'][Math.floor(NY.rand() * 6)];
      walls(pts, 0, h, STY[st], { seed: 500 + i, fh: 3.6, gh: 4.5, bay: 3 });
      cap(pts, h, roofMat);
      placed++;
    }
  })();

  /* ---------- write out ---------- */
  NY.flushFacades = function(){ bufs.forEach(function(b, mat){
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    g.setAttribute('fac', new THREE.Float32BufferAttribute(b.fac, 4));
    g.setAttribute('fac2', new THREE.Float32BufferAttribute(b.fac2, 4));
    g.computeBoundingSphere();
    var mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true; NY.G.ext.add(mesh);
  }); bufs.clear(); };
  NY.flushFacades();
  NY.target = NY.G.ext;
  NY.flush();

  /* night and dusk: offices light up floor by floor (deterministic), blinds read by day */
  NY.updaters.push({ onLight: function(L){ NY.facadeMats.forEach(function(m){ var U = m.userData.U; U.uLit.value = L.windows; U.uDay.value = 1 - L.night; U.uSky.value.copy(NY.hemi.color).multiplyScalar(NY.hemi.intensity * 1.6); }); } });
})();
