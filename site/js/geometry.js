/* geometry.js: water plane, shorelines, skylines, towers, cables, suspenders, stays, anchorages, deck, lamps, traffic.
   OWNER: GEOMETRY agent. Uses BB.MAT.<name> only; no material or lighting tuning here.
   Exposes on BB.H the handles app.js needs: suspenders, stays, cars, waterGeo, waterBase, road.

   Dimensions (metres, sources: Wikipedia "Brooklyn Bridge", HAER NY-18, NYC DOT fact sheet):
   towers 84 m above mean high water; at high water 140 x 59 ft (42.7 x 18 m), at the roof 136 x 53 ft (41.5 x 16.2 m);
   two pointed arch openings 33.75 ft (10.3 m) wide rising about 117 ft (35.7 m) above the roadway, three legs of about 7 m;
   caissons 168 x 102 ft (51 x 31 m); deck 85 ft (25.9 m) wide, 38.7 m clearance, roadway ~41 m at midspan;
   side spans 930 ft (280 m) each; anchorages 119 x 129 ft (36.3 x 39.3 m) at the base, about 27 m high;
   total length 6,016 ft (1,833.7 m) so the approaches end at z = +-917. */
(function(){
  "use strict";
  var BB = window.BB, S = BB.SPEC, M = BB.MAT, G = BB.G, box = BB.box, R = BB.rand;
  var TRIM = M.stoneTrim || M.stone;
  var HALF = S.HALF, DECK_Y = S.DECK_Y, TOWER_Y = S.TOWER_Y, cableY = BB.cableY;
  var H = BB.H = {};
  var dummy = new THREE.Object3D();

  function stoneBox(w,h,d,mat,x,y,z,parent){
    var m = box(w,h,d,mat,x,y,z,parent);
    m.geometry.translate(x,y,z); BB.worldUV(m.geometry, 0.1); m.geometry.translate(-x,-y,-z);
    return m;
  }
  /* draw call budget: fold a group's static box/extrude meshes into one mesh per material and shadow mode.
     Skips instanced meshes, groups (cars), tubes, cylinders, cones, spheres, planes, basic materials,
     the meshes keep() names, and anything already merged. Position stays at the group origin. */
  var MERGE_TYPES = { BoxGeometry: 1, ExtrudeGeometry: 1 };
  function mergeStatic(parent, keep){
    var BGU = THREE.BufferGeometryUtils, buckets = {}, order = [];
    parent.children.slice().forEach(function(c){
      if (!c.isMesh || c.isInstancedMesh || c.children.length || !c.geometry || !MERGE_TYPES[c.geometry.type]) return;
      if (Array.isArray(c.material) || c.material.isMeshBasicMaterial || (keep && keep(c))) return;
      var key = c.material.uuid + (c.castShadow ? 'c' : '') + (c.receiveShadow ? 'r' : '');
      if (!buckets[key]){ buckets[key] = { mat: c.material, cast: c.castShadow, recv: c.receiveShadow, geos: [], src: [] }; order.push(key); }
      c.updateMatrix();
      var g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
      g.applyMatrix4(c.matrix);
      ['position', 'normal', 'uv'].forEach(function(a){ if (!g.attributes[a]) g = null; });
      if (!g) return;
      Object.keys(g.attributes).forEach(function(a){ if (a !== 'position' && a !== 'normal' && a !== 'uv') g.deleteAttribute(a); });
      g.morphAttributes = {}; g.clearGroups();
      buckets[key].geos.push(g); buckets[key].src.push(c);
    });
    order.forEach(function(key){
      var b = buckets[key];
      if (b.geos.length < 2) return;
      var mg = BGU.mergeGeometries(b.geos, false);
      if (!mg) return;
      b.src.forEach(function(c){ parent.remove(c); c.geometry.dispose(); });
      var m = new THREE.Mesh(mg, b.mat);
      m.castShadow = b.cast; m.receiveShadow = b.recv; m.name = 'merged';
      parent.add(m);
    });
  }
  function instanced(geo, mat, list, parent, shadow){
    var im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    list.forEach(function(f, i){ f(dummy); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.count = list.length;
    im.instanceMatrix.needsUpdate = true;
    if (shadow !== false){ im.castShadow = true; im.receiveShadow = true; }
    parent.add(im); return im;
  }

  /* ============ LAYOUT ============ */
  var GROUND_Y = 3.2;
  var SHORE_Z = 292;                    /* shorelines just beyond each tower */
  var ANCH_Z = HALF + S.SIDE_SPAN;      /* 523: anchorage centre, 280 m side spans */
  var ANCH_L = 39.3, ANCH_W = 36.3, ANCH_TOP = GROUND_Y + 27;
  var ANCH_FRONT = ANCH_Z - ANCH_L/2;   /* river face of the anchorage, 503.4 */
  var END_Z = S.TOTAL_LEN / 2;          /* 916.85 */
  var FLOOR = 2.3;                      /* roadway to underside: 41 - 38.7 */
  var DECK_A = ANCH_TOP + 0.6 + FLOOR + 0.3; /* roadway over the anchorage, 34.4 */
  var EDGE = S.WIDTH / 2;               /* 12.95 */

  /* roadway profile: flat main span at DECK_Y, side spans grade down to the anchorages, approaches to the street */
  var PROF = [[-END_Z, GROUND_Y + 1], [-ANCH_Z, DECK_A], [-HALF, DECK_Y], [HALF, DECK_Y], [ANCH_Z, DECK_A], [END_Z, GROUND_Y + 1]];
  function seg(z){ for (var i=0;i<PROF.length-2;i++) if (z < PROF[i+1][0]) return i; return PROF.length-2; }
  function deckY(z){
    var i = seg(z), a = PROF[i], b = PROF[i+1];
    return a[1] + (b[1]-a[1]) * (z - a[0]) / (b[0] - a[0]);
  }
  function slope(z){ var i = seg(z), a = PROF[i], b = PROF[i+1]; return Math.atan2(b[1]-a[1], b[0]-a[0]); }
  BB.deckY = deckY; BB.deckSlope = slope;

  /* a member that follows the roadway profile from zA to zB, offset x, yOff above the roadway */
  function strip(zA, zB, x, yOff, w, h, mat, parent, shadow){
    for (var i=0;i<PROF.length-1;i++){
      var z0 = Math.max(zA, PROF[i][0]), z1 = Math.min(zB, PROF[i+1][0]);
      if (z1 - z0 < 0.01) continue;
      var y0 = deckY(z0 + 1e-6) + yOff, y1 = deckY(z1 - 1e-6) + yOff;
      var len = Math.hypot(z1-z0, y1-y0);
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, len + 0.05), mat);
      m.position.set(x, (y0+y1)/2, (z0+z1)/2);
      m.rotation.x = -Math.atan2(y1-y0, z1-z0);
      if (shadow !== false){ m.castShadow = true; m.receiveShadow = true; }
      parent.add(m);
    }
  }

  /* ============ SKYLINE KIT (instanced) ============
     Every building part is an instance of a unit primitive, one InstancedMesh per part and material, so
     the whole skyline costs about a dozen draws. The facade shader (materials.js) hashes each instance's
     origin for its style and reads its top as 2 * centre - ground, so masses stand on the ground and the
     tiers of one tower share its centre: one facade per tower, parapet bands at every setback. */
  var SK = { massB: [], massC: [], trim: [], dark: [], mech: [], steel: [], tank: [], tankRoof: [], spire: [], pyr: [], face: [] };
  function put(list, x, y, z, sx, sy, sz, ry){
    SK[list].push(function(d){ d.position.set(x, y, z); d.rotation.set(0, ry || 0, 0); d.scale.set(sx, sy, sz); });
  }
  function slab(list, x, z, w, d, y0, y1){ put(list, x, (y0 + y1)/2, z, w, y1 - y0, d); }
  function mass(mat, x, z, w, d, y0, y1){ slab(mat === M.bld2 ? 'massC' : 'massB', x, z, w, d, y0, y1); }
  function tank(x, y, z, r){                        /* timber water tank on a steel stand, conical cap */
    slab('steel', x, z, r * 1.6, r * 1.6, y, y + 2.4);
    put('tank', x, y + 2.4 + 1.8, z, 2 * r, 3.6, 2 * r);
    put('tankRoof', x, y + 6.0 + 0.6, z, 2.15 * r, 1.2, 2.15 * r);
  }
  /* edge parapet (coping) round a w x d roof at y, 'dark' or 'trim' */
  function parapet(list, x, z, w, d, y, hgt, t){
    t = t || 0.45;
    slab(list, x, z - d/2 + t/2, w, t, y, y + hgt); slab(list, x, z + d/2 - t/2, w, t, y, y + hgt);
    slab(list, x - w/2 + t/2, z, t, d - 2*t, y, y + hgt); slab(list, x + w/2 - t/2, z, t, d - 2*t, y, y + hgt);
  }
  function roofJunk(x, z, w, d, top, curtain, tanks){
    /* mechanical penthouse, sometimes two, and water tanks on prewar masonry */
    var mw = w * (0.25 + R() * 0.25), md = d * (0.25 + R() * 0.25);
    var mx = x + (R() - 0.5) * (w - mw) * 0.6, mz = z + (R() - 0.5) * (d - md) * 0.6;
    slab(curtain ? 'steel' : 'mech', mx, mz, mw, md, top, top + 2.5 + R() * 3.5);
    if (R() < 0.45) slab('mech', x - (mx - x), z - (mz - z), mw * 0.6, md * 0.7, top, top + 1.6 + R() * 1.5);
    if (tanks){
      var n = 1 + (R() < 0.35 ? 1 : 0);
      for (var i=0;i<n;i++) tank(x + (i ? -1 : 1) * w * 0.22, top, z + (R() - 0.5) * d * 0.4, 1.4 + R() * 0.9);
    }
  }
  /* bldg: kinds 'box' (masonry block), 'setback' (wedding cake), 'crown' (setbacks + pyramid and finial),
     'tower' (glass), 'ware' (DUMBO warehouse, stepped parapet), 'water' (low block, tank always) */
  function bldg(x, z, w, d, h, mat, kind){
    var curtain = mat === M.bld2, G0 = GROUND_Y, top = G0 + h;
    var r1 = R(), fp = kind === 'ware' ? (r1 < 0.4 ? 'L' : 'rect') : (kind === 'tower' || kind === 'box' || kind === 'water') ? (r1 < 0.28 ? 'notch' : (r1 < 0.5 && h < 90 ? 'L' : 'rect')) : (r1 < 0.35 ? 'notch' : 'rect');
    var recess = h > 14 && R() < (curtain ? 0.55 : 0.4), GY = G0 + 4.6;
    function prism(cx, cz, fw, fd, yb){
      if (recess){
        mass(mat, cx, cz, fw - 1.8, fd - 1.8, G0, GY);                  /* recessed lobby / shopfronts */
        mass(mat, cx, cz, fw, fd, GY, yb);
        slab('trim', cx, cz, fw + 0.25, fd + 0.25, GY - 0.35, GY + 0.2); /* fascia over the recess */
      } else mass(mat, cx, cz, fw, fd, G0, yb);
    }
    var sx = R() < 0.5 ? -1 : 1, sz = R() < 0.5 ? -1 : 1;
    var tw = w, td = d, baseTop = top;
    if (kind === 'setback' || kind === 'crown'){
      /* wedding cake: base to 45 to 60 percent, then 2 or 3 tiers each 72 to 85 percent narrower; every
         tier rises from the ground on the same centre so the facade style carries up */
      var tiers = 2 + (R() < 0.6 ? 1 : 0) + (h > 200 ? 1 : 0), yb = G0 + h * (0.45 + R() * 0.15);
      baseTop = yb;
      if (fp === 'notch'){ prism(x, z, w, d * 0.7, yb); prism(x, z, w * 0.7, d, yb + 0.15); } else prism(x, z, w, d, yb);
      slab('trim', x, z, w + 0.9, d + 0.9, yb - 0.9, yb - 0.3);
      for (var t=1; t<=tiers; t++){
        tw *= 0.72 + R() * 0.13; td *= 0.72 + R() * 0.13;
        var yt = t === tiers ? top : yb + (top - yb) * (0.5 + R() * 0.2);
        mass(mat, x, z, tw, td, G0, yt);
        slab('trim', x, z, tw + 0.7, td + 0.7, yt - 0.8, yt - 0.3);
        if (t < tiers && R() < 0.5) parapet('trim', x, z, tw * 1.25, td * 1.25, yb, 1.1, 0.35);
        yb = yt;
      }
      if (kind === 'crown' || R() < 0.25){
        var ph = Math.min(tw, td) * (0.9 + R() * 0.6);
        put('pyr', x, top + ph/2, z, tw * 0.92, ph, td * 0.92);
        put('spire', x, top + ph + 6, z, 0.9, 12, 0.9);
      } else if (R() < 0.45 && h > 140){
        slab('mech', x, z, tw * 0.55, td * 0.55, top, top + 6);
        put('spire', x, top + 6 + 14, z, 1.4, 28 + R() * 20, 1.4);
      } else roofJunk(x, z, tw, td, top, curtain, !curtain && h < 160);
      return top;
    }
    if (fp === 'notch'){ prism(x, z, w, d * 0.68, top); prism(x, z, w * 0.68, d, top + 0.15); }
    else if (fp === 'L'){
      tw = w * 0.6; td = d;
      var h2 = Math.max(8, h * (0.7 + R() * 0.3));
      prism(x - sx * w * 0.2, z, w * 0.6, d, top);
      mass(mat, x + sx * w * 0.3, z + sz * d * 0.25, w * 0.4, d * 0.5, G0, G0 + h2);
      if (!curtain) slab('trim', x + sx * w * 0.3, z + sz * d * 0.25, w * 0.4 + 0.6, d * 0.5 + 0.6, G0 + h2 - 0.8, G0 + h2 - 0.3);
      x -= sx * w * 0.2; w *= 0.6;
    } else prism(x, z, w, d, top);
    if (kind === 'tower'){
      /* glass: a step near the top on some, a screened mechanical crown, the odd mast */
      if (R() < 0.4){ var t2 = top + h * (0.06 + R() * 0.06); mass(mat, x, z, w * 0.78, d * 0.78, G0, t2); top = t2; w *= 0.78; d *= 0.78; }
      slab('steel', x, z, w * 0.7, d * 0.7, top, top + 3 + R() * 4);
      if (R() < 0.18) put('spire', x, top + 7 + 12, z, 1.0, 26 + R() * 14, 1.0);
      return top;
    }
    /* masonry cornice and coping */
    slab('trim', x, z, w + (kind === 'ware' ? 1.2 : 0.9), d + (kind === 'ware' ? 1.2 : 0.9), top - 1.1, top - 0.4);
    if (kind === 'ware'){
      parapet('dark', x, z, w, d, top, 0.9);
      /* stepped gables over the river front and the back */
      [-1, 1].forEach(function(f){
        var zf = z + f * (d/2 - 0.25);
        slab('dark', x, zf, w * 0.56, 0.5, top + 0.9, top + 1.8);
        slab('dark', x, zf, w * 0.26, 0.5, top + 1.8, top + 2.8);
        slab('trim', x, zf, w * 0.26 + 0.4, 0.8, top + 2.8, top + 3.1);
      });
      if (R() < 0.6) tank(x + (R() - 0.5) * w * 0.4, top, z + (R() - 0.5) * d * 0.3, 1.8 + R() * 0.8);
      if (R() < 0.5) slab('mech', x - w * 0.25, z, 4 + R() * 4, 3 + R() * 3, top, top + 2.8);
      return top;
    }
    parapet('dark', x, z, w, d, top, 0.8, 0.35);
    roofJunk(x, z, w, d, top, false, kind === 'water' || (h < 90 && R() < 0.45));
    return top;
  }

  /* ============ WATER, SHORES, SKYLINES ============ */
  var waterGeo = H.waterGeo = new THREE.PlaneGeometry(4200, 4200, 120, 120);
  waterGeo.rotateX(-Math.PI/2);
  H.waterBase = waterGeo.attributes.position.array.slice();
  var water = new THREE.Mesh(waterGeo, M.water);
  water.receiveShadow = true;
  G.water.add(water);
  /* Both shores: granite quay walls with a coping course, timber fender piles along the face and a few
     pile clusters (dolphins) in the water near the bridge, as in photo 1. No placeholder slab by the camera. */
  var LAND_D = 1600, QUAY_T = 3;
  var BK_Z = SHORE_Z + 8;                         /* Brooklyn quay west of the cove: 300 */
  var COVE_X = 55, COVE_Z = 450;                  /* Brooklyn Bridge Park cove east of x 55, water under the river camera */
  var pileL = [], qPostL = [];
  function pile(x, z, h, lean){ pileL.push(function(d){ d.position.set(x, GROUND_Y + 1 - h/2, z); d.rotation.set(lean || 0, 0, (lean || 0) * 0.7); d.scale.set(1, h, 1); }); }
  /* a quay run along x (axis 'x', edge at z = e, land toward sg) or along z (axis 'z', edge at x = e) */
  function quay(axis, e, sg, a0, a1, land){
    var L = a1 - a0, c = (a0 + a1)/2;
    function put(w, h, d, mat, off, y, stone){
      var f = stone ? stoneBox : box;
      if (axis === 'x') f(L, h, d, mat, c, y, e + sg * off, G.water);
      else f(d, h, L, mat, e + sg * off, y, c, G.water);
    }
    if (land) put(0, 9, LAND_D, M.land, QUAY_T + LAND_D/2, GROUND_Y - 4.5, false);
    put(0, GROUND_Y + 3, QUAY_T, M.stoneDark, QUAY_T/2, (GROUND_Y - 3)/2, true);
    put(0, 0.6, QUAY_T + 0.6, TRIM, QUAY_T/2 - 0.3, GROUND_Y + 0.3, true);
    put(0, 0.1, 0.1, M.rail, 1.2, GROUND_Y + 1.6, false);
    put(0, 0.06, 0.06, M.rail, 1.2, GROUND_Y + 1.15, false);   /* round 6: two lower rails so the quay fence is a fence */
    put(0, 0.06, 0.06, M.rail, 1.2, GROUND_Y + 0.70, false);
    var lo = Math.max(a0, -640), hi = Math.min(a1, 640);
    for (var u = lo + 2; u <= hi - 2; u += 5.5){
      if (axis === 'x' && Math.abs(u) < 22) continue;
      var px = axis === 'x' ? u : e - sg * 0.35, pz = axis === 'x' ? e - sg * 0.35 : u;
      pile(px, pz, 6.5, 0);
      var rx = axis === 'x' ? u : e + sg * 1.2, rz = axis === 'x' ? e + sg * 1.2 : u;
      (function(x, z){ qPostL.push(function(d){ d.position.set(x, GROUND_Y + 0.9, z); d.rotation.set(0,0,0); d.scale.set(1,1,1); }); })(rx, rz);
    }
  }
  quay('x', -SHORE_Z, -1, -2100, 2100, true);                    /* Manhattan */
  quay('x', BK_Z, 1, -2100, COVE_X, true);                       /* Brooklyn, west of the cove */
  quay('x', COVE_Z, 1, COVE_X, 2100, true);                      /* Brooklyn, back of the cove */
  quay('z', COVE_X, -1, BK_Z, COVE_Z, false);                    /* cove side wall, water to +x */
  /* land fill between the cove wall and the bridge corridor already covered by the west quay's land block */
  /* Brooklyn Bridge Park style pier deck on piles, reaching into the cove well clear of the camera */
  (function(){
    var px0 = 150, pz0 = COVE_Z - 70, pw = 26, pl = 70;
    box(pw, 0.8, pl, M.conc, px0, GROUND_Y + 0.2, pz0 + pl/2, G.water);
    for (var ix = -1; ix <= 1; ix++) for (var iz = 0; iz <= pl; iz += 7) pile(px0 + ix * (pw/2 - 1), pz0 + iz, 6, 0);
  })();
  /* on the Brooklyn land beside the cove: Tobacco Warehouse style roofless brick walls and Empire Stores,
     west of the camera's line to the tower base; park lamp posts along the cove quay */
  (function(){
    var tx = -48, tz = 380, tw = 34, tl = 70, th = 11;
    parapet('massB', tx, tz, tw, tl, GROUND_Y, th, 1.2);
    parapet('dark', tx, tz, tw + 0.3, tl + 0.3, GROUND_Y + th, 0.5, 1.5);
    var lpL = [], lhL = [];
    [[30, BK_Z + 6], [0, BK_Z + 30], [48, 330], [48, 370], [48, 410], [30, 440], [-20, 320]].forEach(function(p){
      lpL.push(function(d){ d.position.set(p[0], GROUND_Y + 2.2, p[1]); d.rotation.set(0,0,0); d.scale.set(1,1,1); });
      lhL.push(function(d){ d.position.set(p[0], GROUND_Y + 4.5, p[1]); d.rotation.set(0,0,0); d.scale.set(1,1,1); });
    });
    instanced(new THREE.CylinderGeometry(0.08, 0.12, 4.4, 6), M.lamp, lpL, G.water, false);
    instanced(new THREE.SphereGeometry(0.28, 8, 6), M.lampGlow, lhL, G.water, false);
  })();
  /* dolphins: clusters of 3 to 7 leaning piles bound at the top, in the water near the bridge */
  [[38, BK_Z - 26, 5], [-46, BK_Z - 34, 7], [118, BK_Z - 20, 4], [176, BK_Z - 41, 5], [-130, BK_Z - 22, 3],
   [92, COVE_Z - 45, 4], [60, -SHORE_Z + 24, 5], [-70, -SHORE_Z + 30, 4]].forEach(function(c){
    for (var i=0;i<c[2];i++){
      var a = i / c[2] * Math.PI * 2, r = i ? 0.8 : 0;
      pile(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, 8 + (i % 3) * 0.9, i ? 0.06 * Math.cos(a) : 0);
    }
  });
  instanced(new THREE.CylinderGeometry(0.24, 0.3, 1, 7), M.wood, pileL, G.water);
  instanced(new THREE.BoxGeometry(0.1, 1.2, 0.1), M.rail, qPostL, G.water, false);

  /* skyline: footprints of many sizes, setbacks and crowns. Manhattan dense and tall with landmark towers,
     Brooklyn low: DUMBO brick warehouses between the two bridges (x < 0), Brooklyn Heights rows, a few
     Downtown Brooklyn towers far back. Keeps the bridge corridor and the Manhattan Bridge corridor clear. */
  var MB_X = -900;                                  /* Manhattan Bridge, upriver and parallel */
  function clear(x, z, r){
    if (Math.abs(x) < 60 + r) return false;
    if (Math.abs(x - MB_X) < 45 + r && Math.abs(z) < 900) return false;
    if (z > 0 && x + r > COVE_X - 5 && z - r < COVE_Z + 15) return false;   /* nothing in the cove */
    if (z > 0 && x - r < -30 && x + r > -215 && z - r < 520) return false;   /* Jane's Carousel, Tobacco Warehouse, Empire Stores (places.js) */
    return true;
  }
  /* Manhattan: prewar masonry wedding cakes and crowns, glass towers, low blocks */
  for (var mi=0; mi<210; mi++){
    var mx = -1700 + R() * 3400, mz = -360 - Math.pow(R(), 0.8) * 1300;
    var mw = 16 + R() * 50, md = 16 + R() * 40;
    if (!clear(mx, mz, Math.max(mw, md) / 2)) continue;
    var core = Math.exp(-Math.pow((mx - 250) / 700, 2));      /* Financial District peak south of the bridge */
    var mh = 30 + Math.pow(R(), 1.7) * (90 + 170 * core);
    if (R() < 0.08 + 0.1 * core) mh = 200 + R() * 120;
    var glass = mi % 3 === 0 || mh > 150;
    var kr = R();
    var kind = glass ? (mh > 110 && kr < 0.3 ? 'setback' : 'tower')
                     : (mh > 70 && kr < 0.6 ? (kr < 0.15 ? 'crown' : 'setback') : 'box');
    bldg(mx, mz, mw, md, mh, glass ? M.bld2 : M.bld, kind);
  }
  /* landmarks: a tapered 1 WTC like tower with its spire, a Woolworth like tower with a pyramid,
     a stepped 70 Pine like tower with a spire, a tall slab like 8 Spruce */
  (function(){
    var wtc = new THREE.Mesh(new THREE.CylinderGeometry(19, 42, 400, 4, 1), M.bld2);
    wtc.rotation.y = Math.PI / 4; wtc.position.set(560, GROUND_Y + 200, -1180); G.water.add(wtc);
    put('spire', 560, GROUND_Y + 455, -1180, 2.4, 110, 2.4);
    slab('massC', 560, -1180, 70, 70, GROUND_Y, GROUND_Y + 22);
    /* Woolworth: wide base block, the tower rising from the ground on one centre, two setbacks, pyramid and finial */
    mass(M.bld, 150, -812, 58, 40, GROUND_Y, GROUND_Y + 70); slab('trim', 150, -812, 59, 41, GROUND_Y + 69, GROUND_Y + 70.6);
    [[30, 28, 150], [24, 22, 172], [17, 16, 186]].forEach(function(t){
      mass(M.bld, 150, -820, t[0], t[1], GROUND_Y, GROUND_Y + t[2]);
      slab('trim', 150, -820, t[0] + 1, t[1] + 1, GROUND_Y + t[2] - 0.9, GROUND_Y + t[2] - 0.2);
    });
    put('pyr', 150, GROUND_Y + 186 + 12, -820, 16, 24, 15);
    put('spire', 150, GROUND_Y + 210 + 6, -820, 1.2, 12, 1.2);
    /* 70 Pine: limestone wedding cake to a lantern and spire */
    [[44, 44, 120], [36, 36, 190], [28, 28, 240], [18, 18, 268], [10, 10, 282]].forEach(function(t){
      mass(M.bld, 330, -980, t[0], t[1], GROUND_Y, GROUND_Y + t[2]);
      slab('trim', 330, -980, t[0] + 0.8, t[1] + 0.8, GROUND_Y + t[2] - 0.8, GROUND_Y + t[2] - 0.2);
    });
    put('spire', 330, GROUND_Y + 282 + 16, -980, 2.0, 32, 2.0);
    bldg(-150, -660, 44, 26, 265, M.bld2, 'tower');
    bldg(-130, -900, 40, 40, 240, M.bld2, 'setback');
  })();
  /* Brooklyn on the street grid (round 5). The land shader paints streets every 87 m in x and 71 m in z (offset 31, 17)
     with a 9.6 m kerb to kerb half width, so buildings fill those blocks: each block is split into 1 to 3 lots along x.
     DUMBO (between the bridges, near the water): 6 to 12 storey brick warehouses, nearly every block built. */
  var GBX = 87, GBZ = 71, GOX = 31, GOZ = 17, KERB = 9.8;
  function blockLots(cx0, cz0, fill, hFn, matFn, kindFn){
    var x0 = cx0 + KERB, x1 = cx0 + GBX - KERB, z0 = cz0 + KERB, z1 = cz0 + GBZ - KERB;
    var n = 1 + Math.floor(R() * 3), cuts = [x0];
    for (var c = 1; c < n; c++) cuts.push(x0 + (x1 - x0) * (c / n + (R() - 0.5) * 0.12));
    cuts.push(x1);
    for (var l = 0; l < n; l++){
      if (R() > fill) continue;
      var lw = cuts[l+1] - cuts[l] - 0.6, ld = (z1 - z0) * (R() < 0.7 ? 1 : 0.55 + R() * 0.3);
      var lx = (cuts[l] + cuts[l+1]) / 2, lz = R() < 0.5 ? z0 + ld / 2 : z1 - ld / 2;
      if (!clear(lx, lz, Math.max(lw, ld) / 2)) continue;
      var h = hFn(lz);
      bldg(lx, lz, lw, ld, h, matFn(h), kindFn(h));
    }
  }
  for (var gx = Math.floor((-1150 + GOX) / GBX); gx * GBX - GOX < -80; gx++)
    for (var gz = Math.floor((BK_Z + 30 + GOZ) / GBZ); gz * GBZ - GOZ < BK_Z + 520; gz++)
      blockLots(gx * GBX - GOX, gz * GBZ - GOZ, 0.92,
        function(){ return 20 + Math.pow(R(), 1.3) * 30; }, function(){ return M.bld; },
        function(){ return R() < 0.75 ? 'ware' : 'water'; });
  /* the Clock Tower building at the foot of Washington and Main: a 16 storey block, the square clock
     tower rising out of it with a round clock face on each side, a pyramid roof and finial */
  (function(){
    var cx = -470, cz = BK_Z + 70, top = GROUND_Y + 52, T = 14, tt = GROUND_Y + 78;
    bldg(cx, cz, 60, 50, 52, M.bld, 'box');
    mass(M.bld, cx, cz, T, T, GROUND_Y, tt);
    slab('trim', cx, cz, T + 1.2, T + 1.2, top + 1.0, top + 1.8);
    slab('trim', cx, cz, T + 1.4, T + 1.4, tt - 1.0, tt);
    slab('trim', cx, cz, T + 0.5, T + 0.5, tt - 9.2, tt - 1.0);           /* clock stage, pale stone */
    [0, 1, 2, 3].forEach(function(k){
      var a = k * Math.PI / 2, ox = Math.sin(a) * (T/2 + 0.3), oz = Math.cos(a) * (T/2 + 0.3);
      put('dark', cx + ox, tt - 5.1, cz + oz, 9.6, 7.6, 0.3, a);          /* frame */
      put('face', cx + ox * 1.03, tt - 5.1, cz + oz * 1.03, 7.0, 7.0, 1, a);
    });
    put('pyr', cx, tt + 6, cz, T + 0.6, 12, T + 0.6);
    put('spire', cx, tt + 12 + 3, cz, 0.6, 6, 0.6);
  })();
  /* Brooklyn Heights and beyond, on the same grid: low rows near the water, taller further back, sparser with distance */
  for (var hx = Math.floor((-1700 + GOX) / GBX); hx * GBX - GOX < 1700; hx++)
    for (var hz = Math.floor((BK_Z + 30 + GOZ) / GBZ); hz * GBZ - GOZ < BK_Z + 1240; hz++){
      var hcx = hx * GBX - GOX, hcz = hz * GBZ - GOZ;
      if (hcx < -80 && hcx + GBX > -1150 && hcz < BK_Z + 520) continue;   /* DUMBO done above */
      var hfar = (hcz - BK_Z) / 1200;
      if (R() > 0.85 - 0.45 * hfar) continue;
      blockLots(hcx, hcz, 0.8,
        function(z){ var f = (z - BK_Z) / 1200, h = 10 + Math.pow(R(), 1.5) * (22 + 60 * f); if (R() < 0.05 + 0.12 * f) h = 90 + R() * 110; return h; },
        function(h){ return h > 80 ? M.bld2 : M.bld; },
        function(h){ return h > 80 ? (R() < 0.5 ? 'setback' : 'tower') : (R() < 0.3 ? 'water' : 'box'); });
    }
  /* flush the skyline kit: one InstancedMesh per part (no shadow casting, they receive) */
  (function(){
    var pyrG = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); pyrG.rotateY(Math.PI / 4);
    var faceG = new THREE.CylinderGeometry(0.5, 0.5, 1, 20); faceG.rotateX(Math.PI / 2);
    var unit = new THREE.BoxGeometry(1, 1, 1);
    var parts = [
      ['massB', unit, M.bld], ['massC', unit, M.bld2], ['trim', unit, TRIM], ['dark', unit, M.stoneDark],
      ['mech', unit, M.conc || M.stone], ['steel', unit, M.steel],
      ['tank', new THREE.CylinderGeometry(0.5, 0.5, 1, 10), M.wood], ['tankRoof', new THREE.ConeGeometry(0.5, 1, 10), M.roof || M.stoneDark],
      ['spire', new THREE.ConeGeometry(0.5, 1, 6), M.steel], ['pyr', pyrG, M.roof || M.stoneDark], ['face', faceG, M.stoneTrim || M.stone]
    ];
    parts.forEach(function(p){
      if (!SK[p[0]].length) return;
      var im = instanced(p[1], p[2], SK[p[0]], G.water, false);
      im.receiveShadow = true; im.name = 'skyline_' + p[0];
    });
  })();

  /* ============ MANHATTAN BRIDGE (simplified steel silhouette, upriver) ============ */
  (function(){
    var mb = new THREE.Group(), MH = 224, MTOP = 98, MDECK = 41, MW = 37;
    [-MH, MH].forEach(function(z){
      stoneBox(MW + 10, 12, 16, M.stoneDark, 0, 4, z, mb);
      [-1, 1].forEach(function(sx){
        box(4, MTOP - 10, 6, M.steel, sx * (MW/2 - 2), 10 + (MTOP - 10)/2, z, mb);
      });
      box(MW, 5, 5, M.steel, 0, MTOP - 6, z, mb);
      box(MW, 2, 4, M.steel, 0, MDECK + 14, z, mb);
      box(MW - 6, 2, 4, M.steel, 0, MTOP - 16, z, mb);
    });
    box(MW, 7, 2 * 700, M.steel, 0, MDECK - 3.5, 0, mb);
    var mpL = [];
    for (var z = -700; z <= 700; z += 7.5) [-1, 1].forEach(function(sx){ (function(z, sx){
      mpL.push(function(d){ d.position.set(sx * MW/2, MDECK - 3.5, z); d.rotation.set(0.6 * ((Math.round(z / 7.5) % 2) ? 1 : -1), 0, 0); d.scale.set(1, 1, 1); });
    })(z, sx); });
    instanced(new THREE.BoxGeometry(0.4, 8.5, 0.4), M.truss, mpL, mb, false);
    var mSag = 50, sL = [];
    [-MW/2 + 1.5, -MW/2 + 4, MW/2 - 4, MW/2 - 1.5].forEach(function(x){
      var pts = [];
      for (var i=0;i<=60;i++){ var zz = -MH + 2 * MH * i / 60, t = zz / MH; pts.push(new THREE.Vector3(x, MTOP - 1 - mSag * (1 - t * t), zz)); }
      BB.addTube(pts, 0.35, M.cable, mb, 6);
      [-1, 1].forEach(function(sg){
        var sp = [];
        for (var j=0;j<=20;j++){ var zz = MH + 260 * j / 20, u = j / 20; sp.push(new THREE.Vector3(x, MTOP - 1 + (MDECK + 2 - MTOP + 1) * u - 8 * 4 * u * (1 - u), sg * zz)); }
        BB.addTube(sp, 0.35, M.cable, mb, 6);
      });
      for (var zz2 = -MH + 8; zz2 < MH - 8; zz2 += 9){
        (function(x, z, top){ sL.push(function(d){ d.position.set(x, (top + MDECK)/2, z); d.rotation.set(0,0,0); d.scale.set(1, top - MDECK, 1); }); })(x, zz2, MTOP - 1 - mSag * (1 - Math.pow(zz2 / MH, 2)));
      }
    });
    instanced(new THREE.CylinderGeometry(0.06, 0.06, 1, 4), M.susp, sL, mb, false);
    mergeStatic(mb);
    mb.position.x = MB_X;
    G.water.add(mb);
  })();

  /* ============ TOWERS ============ */
  /* across x along: 41.2 x 16.3 body; with the 0.4 m end buttresses about 42 m across at the roadway */
  var TW = 41.2, TD = 16.3;
  var OPEN = [[-13.75, -3.45], [3.45, 13.75]];  /* two 10.3 m openings, legs ~6.9 m */
  var OPEN_Y0 = DECK_Y - FLOOR - 0.3;           /* openings start at the deck underside (38.4) */
  var APEX = DECK_Y + S.ARCH_ABOVE_ROAD;        /* 77 */
  /* photo 2: tall straight jambs, the pointed curve starts about halfway up the opening (38.4 to 77),
     a tall lancet: rise 18.5 over the 10.3 m span, centres well outside the opening */
  var SPRING = APEX - 18.5;                     /* 58.5 */
  var BODY_TOP = 81.4;

  function pointedArc(x0, x1, ys, rise, n){
    var w = x1 - x0, cx = (x0 + x1)/2, Rr = (w*w/4 + rise*rise) / w, pts = [], i, a;
    var cL = x0 + Rr, aL = Math.atan2(rise, cx - cL);
    for (i=0;i<=n;i++){ a = Math.PI + (aL - Math.PI) * i/n; pts.push([cL + Rr*Math.cos(a), ys + Rr*Math.sin(a)]); }
    var cR = x1 - Rr, aR = Math.atan2(rise, cx - cR);
    for (i=1;i<=n;i++){ a = aR * (1 - i/n); pts.push([cR + Rr*Math.cos(a), ys + Rr*Math.sin(a)]); }
    return pts;
  }
  function archBody(){
    var s = new THREE.Shape();
    s.moveTo(-TW/2, OPEN_Y0);
    OPEN.forEach(function(o){
      s.lineTo(o[0], OPEN_Y0);
      s.lineTo(o[0], SPRING);
      pointedArc(o[0], o[1], SPRING, APEX - SPRING, 18).slice(1).forEach(function(p){ s.lineTo(p[0], p[1]); });
      s.lineTo(o[1], OPEN_Y0);
    });
    s.lineTo(TW/2, OPEN_Y0); s.lineTo(TW/2, BODY_TOP); s.lineTo(-TW/2, BODY_TOP); s.lineTo(-TW/2, OPEN_Y0);
    /* round 6 (Carbon r5c): chamfered arrises so the edges catch light; bevelOffset keeps the outline, depth stays TD */
    var g = new THREE.ExtrudeGeometry(s, { depth: TD - 0.2, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelOffset: -0.1, bevelSegments: 2, curveSegments: 8 });
    g.translate(0, 0, -(TD - 0.2)/2);
    return BB.worldUV(g, 0.1);
  }
  /* arch ring: a thin voussoir band round the opening, jamb to jamb, flush detail rather than a heavy hood */
  function archRing(o, m, depth, y0){
    var outer = pointedArc(o[0] - m, o[1] + m, SPRING, APEX - SPRING + m*1.05, 18);
    var inner = pointedArc(o[0], o[1], SPRING, APEX - SPRING, 18).reverse();
    var s = new THREE.Shape();
    s.moveTo(o[0] - m, y0);
    outer.forEach(function(p){ s.lineTo(p[0], p[1]); });
    s.lineTo(o[1] + m, y0); s.lineTo(o[1], y0);
    inner.forEach(function(p){ s.lineTo(p[0], p[1]); });
    s.lineTo(o[0], y0);
    var g = new THREE.ExtrudeGeometry(s, { depth: depth, bevelEnabled: false });
    return BB.worldUV(g, 0.1);
  }
  /* battered block: w x d at y0 tapering to wt x dt at y1 */
  function frustum(w, d, wt, dt, y0, y1, mat, x, z, parent){
    var g = new THREE.BoxGeometry(1, 1, 1), p = g.attributes.position;
    for (var i=0;i<p.count;i++){
      var top = p.getY(i) > 0;
      p.setX(i, p.getX(i) * (top ? wt : w)); p.setZ(i, p.getZ(i) * (top ? dt : d)); p.setY(i, top ? y1 : y0);
    }
    g.translate(x, 0, z); BB.worldUV(g, 0.1); g.computeVertexNormals();
    var m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  }
  var flagC = document.createElement('canvas'); flagC.width = 60; flagC.height = 32;
  var fx = flagC.getContext('2d');
  for (var fs=0; fs<7; fs++){ fx.fillStyle = fs%2 ? '#f0ece4' : '#b03a2e'; fx.fillRect(0, fs*5, 60, 5); }
  fx.fillStyle = '#2c3a6e'; fx.fillRect(0, 0, 26, 18);
  fx.fillStyle = '#f0ece4';
  for (var fr=0; fr<4; fr++) for (var fc=0; fc<5; fc++) fx.fillRect(3+fc*5, 2+fr*4, 2, 2);
  var flagTex = new THREE.CanvasTexture(flagC); flagTex.colorSpace = THREE.SRGBColorSpace;

  var LEGS = [[-TW/2, OPEN[0][0]], [OPEN[0][1], OPEN[1][0]], [OPEN[1][1], TW/2]];
  var BASE_Y = 4.2;                             /* top of the caisson plinth */
  function buildTower(z){
    var t = new THREE.Group();
    /* caisson (51 x 31 m) and a low plinth course at the water */
    stoneBox(51, 4.5, 31, M.stoneDark, 0, 0.75, 0, t);
    stoneBox(45.2, 1.2, 21.2, M.stoneDark, 0, 3.6, 0, t);
    /* battered core below the deck: ~41.7 x 16.9 at the water to the arch body (41.2 x 16.3) at the deck */
    frustum(41.8, 17.0, TW, TD, BASE_Y, OPEN_Y0, M.stone, 0, 0, t);
    /* the three legs continue to the water as projecting battered piers on both arch faces,
       recessed panels between them (the core), so at y = 8 the base is ~18.0 along and ~42.7 across */
    [-1, 1].forEach(function(fz){
      LEGS.forEach(function(L){
        var w = L[1] - L[0] - 0.9, xc = (L[0] + L[1])/2;
        frustum(w + 0.6, 2.0, w, 1.5, BASE_Y, OPEN_Y0 + 0.01, M.stone, xc, fz * 8.0, t);
      });
    });
    /* end faces (across the river): broad battered pier centred on each end */
    [-1, 1].forEach(function(fx_){
      frustum(1.4, 7.4, 0.8, 6.5, BASE_Y, OPEN_Y0 + 0.01, M.stone, fx_ * 20.8, 0, t);
    });
    /* water table and a string course at the deck underside */
    stoneBox(44.0, 0.7, 19.6, TRIM, 0, BASE_Y + 1.6, 0, t);
    stoneBox(42.4, 0.8, 17.5, TRIM, 0, OPEN_Y0 - 0.1, 0, t);
    /* the arch body: three legs and two lancet openings in one extrusion */
    var body = new THREE.Mesh(archBody(), M.stone);
    body.castShadow = true; body.receiveShadow = true; t.add(body);
    /* pilasters at the leg edges on both arch faces, stepping back once well above the springing */
    [-1, 1].forEach(function(fz){
      LEGS.forEach(function(L){
        [L[0] + 0.75, L[1] - 0.75].forEach(function(px){
          stoneBox(1.5, 66 - OPEN_Y0, 0.6, M.stone, px, (66 + OPEN_Y0)/2, fz*(TD/2 + 0.3), t);
          stoneBox(1.5, 78 - 66, 0.3, M.stone, px, (78 + 66)/2, fz*(TD/2 + 0.15), t);
        });
      });
      OPEN.forEach(function(o){
        var hm = new THREE.Mesh(archRing(o, 0.75, 0.5, SPRING - 0.01), TRIM);   /* round 5b: deeper, wider voussoir ring so the arch reads carved */
        hm.position.z = fz > 0 ? TD/2 : -TD/2 - 0.5;   /* the offset is the ring depth: at 0.25 the 5b ring sat half inside the wall (Carbon, r5c) */
        hm.castShadow = true; hm.receiveShadow = true; t.add(hm);
      });
    });
    /* end faces above the deck: shallow central buttress and corner pilasters */
    [-1, 1].forEach(function(fx_){
      stoneBox(0.4, 78 - OPEN_Y0, 6.5, M.stone, fx_*(TW/2 + 0.2), (78 + OPEN_Y0)/2, 0, t);
      [-1, 1].forEach(function(cz){
        stoneBox(0.3, 78 - OPEN_Y0, 1.6, M.stone, fx_*(TW/2 + 0.15), (78 + OPEN_Y0)/2, cz*(TD/2 - 0.8), t);
      });
    });
    /* round 6 (Carbon r5c): above the arches the wall was a dead flat plane. A tall recessed panel over each leg (dark stone
       set back inside a dressed frame) and a corbel table under the cornice, on both arch faces and the two ends */
    [-1, 1].forEach(function(fz){
      [-17.2, 0, 17.2].forEach(function(px){
        var pw = 2.4, y0 = 67.0, y1 = 76.6, zf = fz * (TD/2 + 0.02);
        stoneBox(pw, y1 - y0, 0.04, M.stoneDark, px, (y0 + y1)/2, zf, t);
        [-1, 1].forEach(function(sx){ stoneBox(0.35, y1 - y0 + 0.7, 0.3, TRIM, px + sx * (pw/2 + 0.175), (y0 + y1)/2, fz * (TD/2 + 0.15), t); });
        stoneBox(pw + 0.7, 0.35, 0.3, TRIM, px, y1 + 0.175, fz * (TD/2 + 0.15), t);
        stoneBox(pw + 0.7, 0.35, 0.3, TRIM, px, y0 - 0.175, fz * (TD/2 + 0.15), t);
      });
      for (var cxx = -19.5; cxx <= 19.51; cxx += 1.95) stoneBox(0.7, 1.05, 0.55, TRIM, cxx, 79.4, fz * (TD/2 + 0.28), t);
    });
    [-1, 1].forEach(function(fx_){
      for (var czz = -7.8; czz <= 7.81; czz += 1.95) stoneBox(0.55, 1.05, 0.7, TRIM, fx_ * (TW/2 + 0.28), 79.4, czz, t);
    });
    /* string course, corbel band, cornice, parapet */
    stoneBox(TW + 1.4, 0.9, TD + 1.4, TRIM, 0, 78.4, 0, t);
    stoneBox(TW + 0.8, 0.6, TD + 0.8, M.stone, 0, 80.3, 0, t);
    stoneBox(TW + 2.2, 1.3, TD + 2.2, TRIM, 0, 81.25, 0, t);
    stoneBox(TW + 0.6, 1.2, TD + 0.6, M.stone, 0, 82.5, 0, t);
    /* saddles where the cables cross the tower (photo 2): the outer pair over the outer legs at the
       corners, the inner pair either side of the centre leg. A raised stone saddle block across the full
       depth of the top, a steel saddle casting on it under the 40 cm cable, and cable bands either side. */
    S.CABLE_X.forEach(function(x){
      var outer = Math.abs(x) > 8;
      stoneBox(outer ? 3.0 : 2.2, 0.9, TD + 1.2, M.stoneDark, x + (outer ? Math.sign(x) * 0.3 : 0), 83.0, 0, t);
      box(0.9, 0.45, 5.2, M.steel, x, 83.62, 0, t);
      box(0.6, 0.2, TD + 1.6, M.steel, x, 83.55, 0, t);
    });
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 7, 6), M.steel);
    pole.position.set(0, 86.6, 0); t.add(pole);
    var flag = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.9), new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide }));
    flag.position.set(1.85, 89, 0); t.add(flag);
    mergeStatic(t);
    t.position.z = z;
    G.towers.add(t);
  }
  buildTower(-HALF); buildTower(HALF);

  /* ============ ANCHORAGES (masonry on land) ============ */
  [-1, 1].forEach(function(sg){
    var zc = sg * ANCH_Z;
    var AG = new THREE.Group();
    stoneBox(ANCH_W + 4, 2.5, ANCH_L + 4, M.stoneDark, 0, GROUND_Y + 1.25, zc, AG);
    stoneBox(ANCH_W + 1, 13, ANCH_L + 1, M.stone, 0, GROUND_Y + 2.5 + 6.5, zc, AG);
    stoneBox(ANCH_W + 1.6, 0.8, ANCH_L + 1.6, M.stoneDark, 0, GROUND_Y + 15.9, zc, AG);
    stoneBox(ANCH_W, ANCH_TOP - GROUND_Y - 16.3, ANCH_L - 1.5, M.stone, 0, (GROUND_Y + 16.3 + ANCH_TOP)/2, zc, AG);
    stoneBox(ANCH_W + 2, 0.9, ANCH_L + 0.5, M.stoneDark, 0, ANCH_TOP + 0.15, zc, AG);
    /* blind pointed arches on the long faces */
    [-1, 1].forEach(function(fx_){
      for (var k=-1;k<=1;k++){
        stoneBox(0.6, 12, 7, M.stoneDark, fx_*(ANCH_W/2 + 0.55), GROUND_Y + 8.5, zc + k*11, AG);
      }
      /* parapet walls either side of the roadway */
      stoneBox(ANCH_W/2 - EDGE, 3.2, ANCH_L, M.stone, fx_*(EDGE + (ANCH_W/2 - EDGE)/2), ANCH_TOP + 2.2, zc, AG);
    });
    /* cable housings where each side span cable enters the masonry, one per cable on its own line:
       the outer pair beside the parapets, the inner pair narrow, between the roadways and the promenade */
    S.CABLE_X.forEach(function(x){
      var outer = Math.abs(x) > 8, hw = outer ? 1.5 : 1.0, top = DECK_A + 1.8 + 1.1;
      stoneBox(hw, top - ANCH_TOP, 7, M.stone, x, (ANCH_TOP + top)/2, sg*(ANCH_FRONT + 3.0), AG);
      stoneBox(hw + 0.3, 0.35, 7.3, M.stoneDark, x, top + 0.17, sg*(ANCH_FRONT + 3.0), AG);
    });
    /* one mesh per material per anchorage, kept at the anchorage centre (verify/measure.mjs reads it) */
    mergeStatic(AG);
    AG.children.slice().forEach(function(m){ m.geometry.translate(0, 0, -zc); m.position.z = zc; G.water.add(m); });
  });

  /* ============ CABLES ============ */
  var SIDE_L = ANCH_FRONT + 1.5 - HALF, SIDE_END_Y = DECK_A + 1.8;
  var SIDE_SAG = S.SAG * Math.pow(S.SIDE_SPAN / S.TOWER_DIST, 2);  /* same horizontal tension: 12.6 m */
  function sideCableY(az){
    var t = (az - HALF) / SIDE_L;
    return TOWER_Y + (SIDE_END_Y - TOWER_Y) * t - SIDE_SAG * 4 * t * (1 - t);
  }
  S.CABLE_X.forEach(function(x){
    var pts = [];
    for (var i=0;i<128;i++){
      var z = -HALF + (S.TOWER_DIST * i) / 127;
      pts.push(new THREE.Vector3(x, cableY(z), z));
    }
    BB.addTube(pts, S.CABLE_R, M.cable, G.cables, 16);
    [-1, 1].forEach(function(sgn){
      var sp = [];
      for (var j=0;j<=40;j++){
        var az = HALF + SIDE_L * j/40;
        sp.push(new THREE.Vector3(x, sideCableY(az), sgn * az));
      }
      BB.addTube(sp, S.CABLE_R, M.cable, G.cables, 16);
    });
  });

  /* truss lines under the cables (round 3): every cable hangs over its own stiffening truss.
     Outer trusses at the deck edges (x = +-12.6, under the outer cables), inner trusses at x = +-3.9
     beside the promenade (under the inner cables; moved out from 3.1). Chord tops relative to the roadway. */
  var OUT_X = S.CABLE_X[3], IN_X = S.CABLE_X[2];
  /* round 4: the inner trusses top out level with the promenade floor (5.15 above the roadway), as on the real
     bridge where the walkway rides on them, so the timber promenade and its walkers show over them from both
     spans; with chords at 7.5 they stood above the promenade rails and hid the far span walkway */
  var OUT_TOP = 7.4, IN_TOP = 4.9;                           /* top chord centres */
  function chordTop(x){ return Math.abs(x) > 8 ? OUT_TOP + 0.3 : IN_TOP + 0.25; }   /* 7.7 outer, 5.15 inner */

  /* suspenders: instanced, every 4.6 m, r = 0.08, from the underside of each cable straight down to the
     top chord of the truss below it (main span first, then side spans) */
  var suspPositions = H.suspPositions = [];
  var mainN = Math.floor((HALF - TD/2 - 4) * 2 / S.SUSP_STEP);
  var z0m = -mainN * S.SUSP_STEP / 2;
  for (var k=0; k<=mainN; k++) suspPositions.push(z0m + k * S.SUSP_STEP);
  var suspList = [];
  function hang(x, z, top, bot){
    if (top - bot < 1.5) return;
    suspList.push(function(d){ d.position.set(x, (top + bot)/2, z); d.scale.set(1, top - bot, 1); d.rotation.set(0,0,0); });
  }
  suspPositions.forEach(function(z){
    S.CABLE_X.forEach(function(x){ hang(x, z, cableY(z) - S.CABLE_R, DECK_Y + chordTop(x)); });
  });
  for (var az = HALF + TD/2 + 4; az < ANCH_FRONT; az += S.SUSP_STEP){
    [-1, 1].forEach(function(sgn){
      var z = sgn * az;
      S.CABLE_X.forEach(function(x){ hang(x, z, sideCableY(az) - S.CABLE_R, deckY(z) + chordTop(x)); });
    });
  }
  H.suspenders = instanced(new THREE.CylinderGeometry(S.SUSP_R, S.SUSP_R, 1, 5), M.susp, suspList, G.cables, false);

  /* diagonal stays: thin ropes fanning from each saddle at the tower top into the main span and the side
     span. Every fan lies in the vertical plane of its own cable (x = cable x) and lands on the top chord
     of the truss under that cable, so seen along the bridge each fan is one thin line, not a sheet, and
     with the vertical suspenders it weaves the diamond lattice of photo 2. 22 per fan, 6.2 m apart on
     the deck; the inner fans start 3 m further out than the outer ones so the two lattices interleave. */
  var STAY_N = 22, STAY_R = 0.028;   /* round 4: 7 cm wire rope (was 10 cm), so the fans read as fine lines across the arches */
  var stayList = [], up = new THREE.Vector3(0, 1, 0);
  function stayTo(a, b){ stayList.push(function(d){
    var v = b.clone().sub(a), len = v.length();
    d.position.copy(a).addScaledVector(v, 0.5);
    d.quaternion.setFromUnitVectors(up, v.normalize());
    d.scale.set(1, len, 1);
  }); }
  [-HALF, HALF].forEach(function(tz){
    S.CABLE_X.forEach(function(x){
      var outer = Math.abs(x) > 8;
      [-1, 1].forEach(function(away){            /* +1 toward land (side span), -1 toward midspan, mirrored per tower */
        var dirz = away * Math.sign(tz);
        for (var k=0;k<STAY_N;k++){
          var dz = (outer ? 12 : 15) + k * 6.2, zz = tz + dirz * dz;
          if (Math.abs(zz) > ANCH_FRONT - 4) break;
          stayTo(new THREE.Vector3(x, 82.4 - k * 0.07, tz + dirz * (TD/2 + 0.9)),
                 new THREE.Vector3(x, deckY(zz) + chordTop(x), zz));
        }
      });
    });
  });
  H.stays = instanced(new THREE.CylinderGeometry(STAY_R, STAY_R, 1, 5), M.stay, stayList, G.cables, false);

  /* ============ DECK ============ */
  var SUSP_A = -ANCH_FRONT, SUSP_B = ANCH_FRONT;   /* suspended and stayed part */
  /* floor system: 25.9 m wide, underside at 38.7 m in the main span */
  strip(-END_Z, END_Z, 0, -FLOOR/2, S.WIDTH, FLOOR, M.deck, G.deck);
  /* roadway surface: one ribbon following the profile */
  (function(){
    var zs = [];
    PROF.forEach(function(p){ zs.push(p[0]); });
    var w = 2 * (EDGE - 0.6), pos = [], uv = [], idx = [];
    zs.forEach(function(z, i){
      var y = deckY(z + (i === zs.length-1 ? -1e-6 : 1e-6)) + 0.03;
      var v = (z + END_Z) / 1420;
      pos.push(-w/2, y, z,  w/2, y, z); uv.push(0, v, 1, v);
      if (i) { var b = (i-1)*2; idx.push(b, b+2, b+1, b+1, b+2, b+3); }
    });
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    var road = H.road = new THREE.Mesh(g, M.road);
    road.receiveShadow = true; G.deck.add(road);
  })();

  /* stiffening trusses, 10 m deep (BRIEF): bottom chords at the deck underside (38.7), the roadway floor
     inside the truss depth, top chords 7.7 m above the roadway at the deck edges (48.7) and level with the
     promenade railing on the two inner trusses. Open sides: a vertical post every 4.6 m (one per suspender
     panel) and double intersection diagonals spanning two panels, so the side reads as a deep lattice. */
  var PANEL = S.SUSP_STEP;
  /* OUT_X, IN_X, OUT_TOP, IN_TOP: set with the cables above (trusses sit under the cable lines) */
  var BOT = -FLOOR;
  var PROM_Y = 5.35;                                         /* promenade plank centre: top 5.5 m above traffic */
  [-1, 1].forEach(function(sx){
    strip(SUSP_A, SUSP_B, sx*OUT_X, OUT_TOP, 0.6, 0.6, M.truss, G.deck);       /* top chord, top at +7.7 */
    strip(SUSP_A, SUSP_B, sx*OUT_X, BOT + 0.35, 0.7, 0.7, M.truss, G.deck);    /* bottom chord, at the underside */
    strip(SUSP_A, SUSP_B, sx*OUT_X, 0.15, 0.4, 0.5, M.truss, G.deck);          /* floor chord at the roadway */
    strip(SUSP_A, SUSP_B, sx*(OUT_X - 0.4), 1.1, 0.12, 0.12, M.rail, G.deck);  /* roadway guard rail */
    strip(SUSP_A, SUSP_B, sx*IN_X, IN_TOP, 0.45, 0.5, M.truss, G.deck);
    strip(SUSP_A, SUSP_B, sx*IN_X, BOT + 0.35, 0.5, 0.7, M.truss, G.deck);
  });
  /* roadways (round 3): each runs between its inner truss (x 4.15) and its outer truss (x 12.3), lanes
     matched to the road texture: Brooklyn bound (x < 0) three lanes centred 5.1, 7.5, 10.35; Manhattan
     bound (x > 0) the two way bike lane 4.15 to 5.9 behind a low barrier, then two lanes at 7.4 and 10.3 */
  strip(SUSP_A, SUSP_B, 6.0, 0.45, 0.3, 0.9, M.conc || M.stone, G.deck);
  strip(SUSP_A, SUSP_B, 6.0, 0.95, 0.08, 0.1, M.rail, G.deck);
  function inTower(za, zb){ return [-HALF, HALF].some(function(tz){ return zb > tz - TD/2 - 0.5 && za < tz + TD/2 + 0.5; }); }
  var postL = [], braceL = [];
  var nP = Math.floor((SUSP_B - SUSP_A) / PANEL);
  for (var pi = 0; pi <= nP; pi++){
    var pz = SUSP_A + pi * PANEL;
    if (inTower(pz, pz)) continue;                                     /* no members inside the tower */
    [-OUT_X, -IN_X, IN_X, OUT_X].forEach(function(x){
      var isOut = Math.abs(x) > 5, top = (isOut ? OUT_TOP + 0.3 : IN_TOP + 0.25), b0 = BOT, hgt = top - b0;
      (function(z, x, hgt){
        postL.push(function(d){ d.position.set(x, deckY(z) + b0 + hgt/2, z); d.rotation.set(-slope(z), 0, 0); d.scale.set(1, hgt, 1); });
        /* double intersection: from this post, diagonals over two panels both ways */
        var z2 = z + 2 * PANEL;
        if (z2 > SUSP_B || inTower(z, z2)) return;
        var yA = deckY(z) + b0, yB = deckY(z2) + b0;
        [-1, 1].forEach(function(s){
          var p0 = new THREE.Vector3(x, s > 0 ? yA : yA + hgt, z), p1 = new THREE.Vector3(x, s > 0 ? yB + hgt : yB, z2);
          braceL.push(function(d){
            var v = p1.clone().sub(p0), len = v.length();
            d.position.copy(p0).addScaledVector(v, 0.5);
            d.quaternion.setFromUnitVectors(up, v.normalize());
            d.scale.set(1, len, 1);
          });
        });
      })(pz, x, hgt);
    });
  }
  instanced(new THREE.BoxGeometry(0.34, 1, 0.34), M.truss, postL, G.deck);
  instanced(new THREE.BoxGeometry(0.2, 1, 0.2), M.truss, braceL, G.deck);
  /* promenade floor beams: one per panel, spanning between the two inner trusses under the stringers */
  var pbL = [];
  for (var pb = 0; pb <= nP; pb++){
    var pbz = SUSP_A + pb * PANEL;
    if (inTower(pbz, pbz)) continue;
    (function(z){ pbL.push(function(d){ d.position.set(0, deckY(z) + PROM_Y - 0.9, z); d.rotation.set(-slope(z), 0, 0); d.scale.set(1, 1, 1); }); })(pbz);
  }
  instanced(new THREE.BoxGeometry(2 * IN_X, 0.45, 0.3), M.truss, pbL, G.deck);
  /* raised central promenade, 5.5 m wide, walking surface 5.5 m above traffic, timber deck and railings */
  strip(-END_Z + 60, END_Z - 60, 0, PROM_Y, S.PROMENADE_W, 0.35, M.wood, G.deck);
  strip(-END_Z + 60, END_Z - 60, 0, PROM_Y - 0.45, S.PROMENADE_W + 0.4, 0.5, M.truss, G.deck);
  [-1, 1].forEach(function(sx){
    strip(-END_Z + 60, END_Z - 60, sx*(S.PROMENADE_W/2 - 0.05), PROM_Y + 1.25, 0.12, 0.12, M.rail, G.deck);
    strip(-END_Z + 60, END_Z - 60, sx*(S.PROMENADE_W/2 - 0.05), PROM_Y + 0.7, 0.08, 0.08, M.rail, G.deck);
  });
  /* promenade landings that pass round the centre leg through both arches */
  [-HALF, HALF].forEach(function(tz){
    box(13.2, 0.4, TD + 12, M.wood, 0, DECK_Y + PROM_Y, tz, G.deck);
    [-1, 1].forEach(function(sx){ box(0.12, 1.1, TD + 12, M.rail, sx*6.55, DECK_Y + PROM_Y + 0.75, tz, G.deck); });
  });
  var railPostL = [];
  for (var rz = -END_Z + 61; rz <= END_Z - 61; rz += 2.6){
    [-1, 1].forEach(function(sx){ (function(z, x){
      railPostL.push(function(d){ d.position.set(x, deckY(z) + PROM_Y + 0.75, z); d.rotation.set(-slope(z), 0, 0); d.scale.set(1,1,1); });
    })(rz, sx*(S.PROMENADE_W/2 - 0.05)); });
  }
  instanced(new THREE.BoxGeometry(0.08, 1.1, 0.08), M.rail, railPostL, G.deck, false);
  /* promenade support posts on the approaches (no trusses there) */
  var appPostL = [];
  for (var qz = SUSP_B + 6; qz < END_Z - 60; qz += 8){
    [-1, 1].forEach(function(sg){ [-1, 1].forEach(function(sx){ (function(z, x){
      appPostL.push(function(d){ d.position.set(x, deckY(z) + PROM_Y/2, z); d.rotation.set(-slope(z), 0, 0); d.scale.set(1, PROM_Y, 1); });
    })(sg*qz, sx*2.6); }); });
  }
  instanced(new THREE.BoxGeometry(0.4, 1, 0.4), M.truss, appPostL, G.deck);

  /* lamps on the promenade */
  var lampPoleL = [], lampHeadL = [];
  for (var lz = -END_Z + 70, li = 0; lz <= END_Z - 70; lz += 29, li++){
    if (Math.abs(Math.abs(lz) - HALF) < TD/2 + 2) continue;
    (function(z, x){
      var y = deckY(z) + PROM_Y;
      lampPoleL.push(function(d){ d.position.set(x, y + 0.17, z); d.rotation.set(0,0,0); d.scale.set(1,1,1); });
      lampHeadL.push(function(d){ d.position.set(x, y + 4.18, z); d.rotation.set(0,0,0); d.scale.set(1, 1.15, 1); });
    })(lz, li % 2 ? 2.45 : -2.45);
  }
  /* round 6 (Carbon r5c): a cast iron luminaire, not a ball on a stick: flared base, post, cup under the globe, a hood over it */
  var lampPost = THREE.BufferGeometryUtils.mergeGeometries([
    new THREE.CylinderGeometry(0.14, 0.19, 0.75, 8).translate(0, 0.375, 0),
    new THREE.CylinderGeometry(0.055, 0.09, 3.05, 8).translate(0, 2.275, 0),
    new THREE.CylinderGeometry(0.14, 0.06, 0.14, 8).translate(0, 3.87, 0),
    new THREE.ConeGeometry(0.23, 0.16, 10).translate(0, 4.4, 0),
    new THREE.SphereGeometry(0.04, 6, 4).translate(0, 4.5, 0)
  ]);
  instanced(lampPost, M.lamp, lampPoleL, G.deck, false);
  instanced(new THREE.SphereGeometry(0.16, 12, 10), M.lampGlow, lampHeadL, G.deck, false);

  /* approaches: masonry piers and parapets from the anchorages down to street level */
  var pierL = [];
  for (var az2 = ANCH_Z + ANCH_L/2 + 10; az2 < END_Z - 8; az2 += 17){
    [-1, 1].forEach(function(sg){
      var z = sg * az2, hgt = deckY(z) - FLOOR - GROUND_Y;
      if (hgt < 1) return;
      (function(z, hgt){ pierL.push(function(d){ d.position.set(0, GROUND_Y + hgt/2, z); d.rotation.set(0,0,0); d.scale.set(1, hgt, 1); }); })(z, hgt);
    });
  }
  instanced(new THREE.BoxGeometry(S.WIDTH - 1, 1, 4.5), M.stone, pierL, G.deck);
  [-1, 1].forEach(function(sx){
    strip(-END_Z, -ANCH_Z, sx*(EDGE - 0.3), 0.6, 0.6, 1.2, M.stone, G.deck);
    strip(ANCH_Z, END_Z, sx*(EDGE - 0.3), 0.6, 0.6, 1.2, M.stone, G.deck);
  });

  /* traffic moved to js/traffic.js (round 4: density by hour, car following, lights at night) */
  H.cars = [];

  /* fold static parts into one mesh per material: the deck (keeping the floor slab and the promenade
     planks as they are) and the shore (keeping the anchorage masonry, which verify/measure.mjs finds by
     position) */
  mergeStatic(G.deck, function(c){ return c.material === M.deck || c.material === M.wood; });
  mergeStatic(G.water, function(c){ return Math.abs(Math.abs(c.position.z) - ANCH_Z) < 30; });

  /* per-frame: water swell and traffic */
  BB.updaters.push(function(t, dt){
    if (!BB.reduced){
      var pos = waterGeo.attributes.position, base = H.waterBase;
      for (var i=0;i<pos.count;i++){
        pos.array[i*3+1] = Math.sin(base[i*3]*0.03 + t*0.7) * 0.3 + Math.cos(base[i*3+2]*0.036 + t*0.5) * 0.3;   /* round 5b: shorter, lower swell */
      }
      pos.needsUpdate = true;
    }
  });
})();
