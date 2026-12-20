/* city.js: land, streets, kerbs, the FDR viaduct, the OSM city around the historic core, 250 Water Street.
   OWNER: Opus (structure) with Neon's materials.
   Everything here is placed from OpenStreetMap (js/osm.data.js): the coastline, street centrelines, building
   footprints and heights. Hero buildings (Schermerhorn Row, Fulton Market Building, 211 and 213 Water, the Tin
   Building, Pier 17) are skipped here and modelled by hand in row.js and piers.js.

   Facades of the background city: the walls are scanned PBR sets (brick, granite, concrete) or dark glass; the window
   pattern is drawn in the shader from the wall's metre UVs (bay and floor sizes per building class), so windows are
   recessed glass that reflects the sky. At dusk and night a window is lit by rule, not at random: the share of lit
   windows follows the hour and the building's use from OSM (offices empty out after 19:00, homes fill up from 17:00
   to 23:00), and which windows are lit is a fixed hash of building, floor and bay so the city does not flicker. */
(function(){
  "use strict";
  var BB = window.BB, THREE = window.THREE, G = BB.G, M = BB.MAT, D = window.SS_OSM, S = BB.SPEC;
  if (!D) { BB.fail('osm.data.js missing'); return; }

  /* hero footprints drawn elsewhere (OSM way ids) */
  var HERO = {};
  [278084872, 278084875, 278084879, 278084761, 278084881, 278084883, 278084785, 278084789, 278084791, 278084793, 278084778, 278084781,
   278084783, 278084888, 278084740, 278084814, 278084818, 890490741, 285950768, 170207014, 170207015, 278260813, 1187969031,
   278260811, 1127892693, 1127609567, 278084906, 278084917, 278084899].forEach(function(id){ HERO[id] = 1; });
  BB.HERO = HERO;
  BB.osmById = {};
  D.buildings.concat(D.parts).forEach(function(b){ BB.osmById[b.id] = b; });

  /* ============ 1. land ============ */
  function chains(){
    var segs = D.coast.map(function(c){ return c.slice(); }), out = [];
    function key(p){ return Math.round(p[0] * 10) + ',' + Math.round(p[1] * 10); }
    while (segs.length){
      var c = segs.shift(), grew = true;
      while (grew){
        grew = false;
        for (var i = 0; i < segs.length; i++){
          var s = segs[i];
          if (key(s[0]) === key(c[c.length - 1])){ c = c.concat(s.slice(1)); segs.splice(i, 1); grew = true; break; }
          if (key(s[s.length - 1]) === key(c[0])){ c = s.concat(c.slice(1)); segs.splice(i, 1); grew = true; break; }
        }
      }
      out.push(c);
    }
    return out;
  }
  var LAND_Y = 0, landPolys = [];
  chains().forEach(function(c){
    if (c.length < 3) return;
    var closed = Math.hypot(c[0][0] - c[c.length - 1][0], c[0][1] - c[c.length - 1][1]) < 1;
    var P = c.slice(0, closed ? c.length - 1 : c.length);
    if (!closed){
      var mz = P.reduce(function(a, p){ return a + p[1]; }, 0) / P.length, far = mz < 400 ? -5200 : 5200;
      P.push([P[P.length - 1][0], far]); P.push([P[0][0], far]);
    }
    landPolys.push(P);
  });
  BB.landPolys = landPolys;
  BB.onLand = function(x, z){ for (var i = 0; i < landPolys.length; i++) if (BB.inPoly(x, z, landPolys[i])) return true; return false; };
  /* top: granite slab paving everywhere (the sidewalks), streets are laid over it; sides: the bulkhead and pier fascia */
  var bulkMat = BB.pbr('concrete_wall_004', { metal: 0, tint: 0x6a645c });
  landPolys.forEach(function(P){
    BB.put(M.paving, BB.capGeo(P, LAND_Y), null, G.ground, { noShadow: true });
    BB.put(bulkMat, BB.prismGeo(P, BB.WL - 6, LAND_Y, false), null, G.ground);
  });

  /* ============ 2. streets ============ */
  /* half widths (m). South Street: 75 ft historic width with the 18 ft pedestrian strip on the northwest side kept as paving. */
  var HW = { primary: 7.5, secondary: 7, tertiary: 6, residential: 5, unclassified: 4.5, pedestrian: 6.5, living_street: 5, service: 2.6 };
  var roads = [];
  D.roads.forEach(function(r){
    if (r.br || !(r.t in HW)) return;
    if (r.n === 'Brooklyn Bridge') return;
    var hw = HW[r.t], off = 0;
    if (r.n === 'South Street'){ hw = (S.SOUTH_W - S.SOUTH_STRIP) / 2; off = S.SOUTH_STRIP / 2; }
    if (r.n === 'Peck Slip' || r.n === 'Burling Slip') hw = 9;   /* the slips are wide and plaza like */
    if (r.t === 'pedestrian' && r.n === 'Fulton Street') hw = 9.6;   /* building face to building face: Belgian block wall to wall */
    if (r.n === 'Front Street' && r.t === 'pedestrian') hw = 7;
    var ped = r.t === 'pedestrian' || r.n === 'Burling Slip';
    var far = r.p.every(function(p){ return Math.hypot(p[0], p[1] + 40) > 650; });
    if (far) return;
    roads.push({ r: r, hw: hw, off: off, ped: ped });
  });
  BB.roads = roads;
  /* the unit normal of Fulton's pedestrian blocks: the Row's ridges run parallel to it */
  roads.some(function(R){ if (R.r.n !== 'Fulton Street' || !R.ped) return false; var P = R.r.p, a = P[0], b = P[P.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; BB.fultonN = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; return true; });
  function ribbon(P, hw, off, y, ext){
    var pos = [], uv = [], n = P.length;
    var L = [], acc = 0;
    for (var i = 0; i < n; i++){ if (i) acc += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); L.push(acc); }
    for (i = 0; i < n - 1; i++){
      var a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.01) continue;
      var tx = dx / l, tz = dz / l, nx = -tz, nz = tx;
      var e0 = i === 0 ? ext : ext * 0.5, e1 = i === n - 2 ? ext : ext * 0.5;
      var ax = a[0] - tx * e0 + nx * off, az = a[1] - tz * e0 + nz * off, bx = b[0] + tx * e1 + nx * off, bz = b[1] + tz * e1 + nz * off;
      var q = [[ax + nx * hw, az + nz * hw], [ax - nx * hw, az - nz * hw], [bx - nx * hw, bz - nz * hw], [bx + nx * hw, bz + nz * hw]];
      [0, 2, 1, 0, 3, 2].forEach(function(k){ pos.push(q[k][0], y, q[k][1]); uv.push(q[k][0], q[k][1]); });   /* counter clockwise seen from above: the old winding faced down, so every street ribbon was culled and the sidewalk slab showed through (audit fix 6) */
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    var nr = g.attributes.normal; for (var k = 0; k < nr.count; k++) nr.setXYZ(k, 0, 1, 0);
    return g;
  }
  /* pedestrian ways are Belgian block (granite setts), the rest asphalt; small y steps and polygon offset keep them apart */
  var cob = M.cobble.clone(); cob.polygonOffset = true; cob.polygonOffsetFactor = -2; cob.polygonOffsetUnits = -2;
  var asp = M.asphalt.clone(); asp.polygonOffset = true; asp.polygonOffsetFactor = -1; asp.polygonOffsetUnits = -1;
  BB.MAT.cobbleDecal = cob; BB.MAT.asphaltDecal = asp;
  function onAnyRoad(x, z, except, pedOnly){
    for (var i = 0; i < roads.length; i++){
      var R = roads[i]; if (R === except || (pedOnly && !R.ped)) continue;
      var P = R.r.p;
      for (var j = 0; j < P.length - 1; j++){
        var a = P[j], b = P[j + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
        var t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
        var px = a[0] + dx * t + (-dz / Math.sqrt(l2)) * R.off, pz = a[1] + dz * t + (dx / Math.sqrt(l2)) * R.off;
        if (Math.hypot(x - px, z - pz) < R.hw + 0.4) return true;
      }
    }
    return false;
  }
  var kerbGeo = BB.boxGeo(1, 0.16, 0.32);
  /* kerbs only on named through streets: service lanes and unclassified ways run through the plazas and slips, and
     kerbing them left loose granite beams lying across open paving (audit fix 2) */
  var KERBED = { primary: 1, secondary: 1, tertiary: 1, residential: 1 };
  var nearB = D.buildings.filter(function(b){ var c = BB.centroid(b.p); return b.A > 40 && Math.hypot(c[0], c[1] + 40) < 520; }).map(function(b){
    var xs = b.p.map(function(p){ return p[0]; }), zs = b.p.map(function(p){ return p[1]; });
    return { p: b.p, x0: Math.min.apply(null, xs), x1: Math.max.apply(null, xs), z0: Math.min.apply(null, zs), z1: Math.max.apply(null, zs) }; });
  function inBuilding(x, z){ for (var i = 0; i < nearB.length; i++){ var b = nearB[i]; if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && BB.inPoly(x, z, b.p)) return true; } return false; }
  roads.forEach(function(R){
    var P = R.r.p;
    BB.put(R.ped ? cob : asp, ribbon(P, R.hw, R.off, R.ped ? 0.012 : 0.008, R.hw), null, G.ground, { noShadow: true });
    if (R.ped || !KERBED[R.r.t] || !R.r.n || /Slip/.test(R.r.n)) return;
    /* granite kerbs along both edges, broken where another street crosses */
    for (var i = 0; i < P.length - 1; i++){
      var a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.5) continue;
      var tx = dx / l, tz = dz / l, nx = -tz, nz = tx, ry = -Math.atan2(dz, dx);
      for (var s = 0.9; s < l; s += 1.8){
        [-1, 1].forEach(function(sd){
          var cx = a[0] + tx * s + nx * (R.off + sd * (R.hw + 0.16)), cz = a[1] + tz * s + nz * (R.off + sd * (R.hw + 0.16));
          if (onAnyRoad(cx, cz, R)) return;
          if (Math.hypot(cx, cz + 40) > 450) return;
          if (!BB.onLand(cx, cz) || inBuilding(cx, cz)) return;   /* audit: no stray kerbs on piers or inside lots */
          BB.put(M.granite, kerbGeo, BB.mat4(cx, 0.06, cz, ry, 0, 0, 1.8, 1, 1), G.ground);
        });
      }
    }
  });

  /* ============ 3. the FDR Drive viaduct ============ */
  /* centrelines: OSM "FDR Drive" motorway ways tagged bridge (two carriageways). Deck at 8.2 m, three 3.4 m lanes each,
     steel plate girders, column bents, concrete parapets with a rail, lane paint as thin raised strips, cobra head lights. */
  var FDR_Y = 8.2, fdr = [];
  D.roads.forEach(function(r){ if (r.t === 'motorway' && r.br && r.n === 'FDR Drive') fdr.push(r.p.filter(function(p){ return p[0] > -700 && p[0] < 560; })); });
  fdr = fdr.filter(function(p){ return p.length > 1; });
  BB.fdr = fdr; BB.FDR_Y = FDR_Y;
  var girderMat = M.paint(0x46524e, 0.95), paintW = new THREE.MeshStandardMaterial({ color: 0xd8d6cc, roughness: 0.7 }), paintY = new THREE.MeshStandardMaterial({ color: 0xc9a030, roughness: 0.7 });
  var deckHW = 6.2;
  girderMat.envMapIntensity = 0.45;   /* weathered field paint, not gloss: the plate scan's roughness alone read as wet enamel */
  fdr.forEach(function(P, ci){
    BB.put(M.asphalt, ribbon(P, deckHW, 0, FDR_Y, 0.2), null, G.city);
    var under = ribbon(P, deckHW + 0.3, 0, FDR_Y - 0.45, 0.2); under.scale(1, 1, 1);
    BB.put(M.concrete, BB.capFlip ? under : flipY(under, FDR_Y - 0.45), null, G.city);
    var acc = 0;
    for (var i = 0; i < P.length - 1; i++){
      var a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.1) continue;
      var tx = dx / l, tz = dz / l, nx = -tz, nz = tx, ry = -Math.atan2(dz, dx), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      /* slab edge, girders, parapets */
      [-1, 1].forEach(function(sd){
        var ex = mx + nx * sd * deckHW, ez = mz + nz * sd * deckHW;
        BB.put(M.concrete, BB.boxGeo(l + 0.3, 1.05, 0.35), BB.mat4(ex, FDR_Y + 0.5, ez, ry), G.city);
        BB.put(girderMat, BB.boxGeo(l + 0.3, 0.18, 0.25), BB.mat4(ex - nx * sd * 0.1, FDR_Y + 1.15, ez - nz * sd * 0.1, ry), G.city);
        BB.put(M.concrete, BB.boxGeo(l + 0.3, 0.5, 0.3), BB.mat4(ex, FDR_Y - 0.4, ez, ry), G.city);
      });
      [-4.3, -1.2, 1.9, 4.8].forEach(function(o){
        BB.put(girderMat, BB.boxGeo(l + 0.3, 1.5, 0.3), BB.mat4(mx + nx * o, FDR_Y - 1.2, mz + nz * o, ry), G.city);
        BB.put(girderMat, BB.boxGeo(l + 0.3, 0.06, 0.7), BB.mat4(mx + nx * o, FDR_Y - 1.95, mz + nz * o, ry), G.city);
      });
      /* lane paint: edge lines solid, lane lines 3 m dashes every 12 m */
      [-1, 1].forEach(function(sd){ BB.put(sd < 0 ? paintY : paintW, BB.boxGeo(l, 0.02, 0.15), BB.mat4(mx + nx * sd * (deckHW - 0.6), FDR_Y + 0.01, mz + nz * sd * (deckHW - 0.6), ry), G.city, { noShadow: true }); });
      for (var s = (12 - acc % 12); s < l; s += 12){
        [-1.75, 1.75].forEach(function(o){ BB.put(paintW, BB.boxGeo(3, 0.02, 0.12), BB.mat4(a[0] + tx * s + nx * o, FDR_Y + 0.01, a[1] + tz * s + nz * o, ry), G.city, { noShadow: true }); });
      }
      /* bents every 24 m: two steel columns and a cap beam */
      for (s = (24 - acc % 24); s < l; s += 24){
        var bx = a[0] + tx * s, bz = a[1] + tz * s;
        BB.put(girderMat, BB.boxGeo(1.0, 1.2, deckHW * 2 + 0.6), BB.mat4(bx, FDR_Y - 2.4, bz, ry), G.city);
        [-1, 1].forEach(function(sd){
          var cx = bx + nx * sd * (deckHW - 1.4), cz = bz + nz * sd * (deckHW - 1.4);
          BB.put(girderMat, BB.boxGeo(0.9, FDR_Y - 3.0, 0.9), BB.mat4(cx, (FDR_Y - 3.0) / 2, cz, ry), G.city);
          (BB.fdrCols = BB.fdrCols || []).push([cx, cz, ry]);
          BB.put(M.concrete, BB.boxGeo(1.5, 0.5, 1.5), BB.mat4(cx, 0.25, cz, ry), G.city);
        });
      }
      /* cobra head street lights on the parapet every 36 m, alternate sides */
      for (s = (36 - acc % 36); s < l; s += 36){
        var sd2 = (Math.round((acc + s) / 36) % 2) ? 1 : -1, lx = a[0] + tx * s + nx * sd2 * (deckHW + 0.1), lz = a[1] + tz * s + nz * sd2 * (deckHW + 0.1);
        BB.put(M.steel, new THREE.CylinderGeometry(0.09, 0.13, 9, 8), BB.mat4(lx, FDR_Y + 1 + 4.5, lz, 0), G.city);
        var arm = BB.lineTube(new THREE.Vector3(lx, FDR_Y + 10, lz), new THREE.Vector3(lx - nx * sd2 * 2.6, FDR_Y + 10.4, lz - nz * sd2 * 2.6), 0.06, 6);
        BB.put(M.steel, arm, null, G.city);
        BB.put(M.steel, BB.boxGeo(0.8, 0.2, 0.35), BB.mat4(lx - nx * sd2 * 2.9, FDR_Y + 10.3, lz - nz * sd2 * 2.9, ry + Math.PI / 2), G.city);
        BB.put(M.lampGlow, BB.boxGeo(0.6, 0.04, 0.25), BB.mat4(lx - nx * sd2 * 2.9, FDR_Y + 10.18, lz - nz * sd2 * 2.9, ry + Math.PI / 2), G.city, { noShadow: true });
        BB.lampPts = BB.lampPts || []; BB.lampPts.push([lx - nx * sd2 * 2.9, FDR_Y + 10.1, lz - nz * sd2 * 2.9, 'fdr']);
      }
      acc += l;
    }
  });
  function flipY(g){ var ix = null; var p = g.attributes.position; for (var i = 0; i < p.count; i += 3){ var x1 = p.getX(i + 1), y1 = p.getY(i + 1), z1 = p.getZ(i + 1); p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, x1, y1, z1); } g.computeVertexNormals(); return g; }

  /* ============ 4. the city: OSM footprints, extruded ============ */
  var CLS = {
    brick:  { mat: M.brickA(0xdcc8bc), bay: 2.2, floor: 3.5, win: [0.24, 0.76, 0.3, 0.86], glass: 0.0 },
    brick2: { mat: M.brickD(0xd0bcb0), bay: 2.0, floor: 3.4, win: [0.22, 0.78, 0.3, 0.86], glass: 0.0 },
    stone:  { mat: BB.pbr('granite_tile_03', { metal: 0, tint: 0xd6cfc4, scale: 1.2 }), bay: 1.9, floor: 3.8, win: [0.2, 0.8, 0.28, 0.88], glass: 0.0 },
    conc:   { mat: BB.pbr('concrete_wall_004', { metal: 0, tint: 0xc8c4bc }), bay: 1.6, floor: 3.7, win: [0.12, 0.88, 0.3, 0.92], glass: 0.0 },
    glass:  { mat: BB.pbr('concrete_wall_004', { metal: 0, tint: 0x8c949c }), bay: 1.55, floor: 4.0, win: [0.04, 0.96, 0.1, 0.97], glass: 1.0 }
  };
  BB.CLS = CLS;
  Object.keys(CLS).forEach(function(k){ CLS[k].mat.envMapIntensity = 0.6; });
  var winU = { uWin: { value: 0 }, uOcc: { value: new THREE.Vector3(0.6, 0.3, 0.3) }, uDay: { value: 1 } };
  BB.winU = winU;
  Object.keys(CLS).forEach(function(k){
    var C = CLS[k], m = C.mat;
    m.onBeforeCompile = function(sh){
      sh.uniforms.uWin = winU.uWin; sh.uniforms.uOcc = winU.uOcc; sh.uniforms.uDay = winU.uDay;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aBid; attribute float aUse; varying float vBid; varying float vUse; varying vec2 vFac; varying vec3 vWN;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n  vFac = uv; vBid = aBid; vUse = aUse; vWN = normalize( mat3( modelMatrix ) * normal );');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uWin, uDay; uniform vec3 uOcc; varying float vBid; varying float vUse; varying vec2 vFac; varying vec3 vWN;\n' +
          'float ssH(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\n' +
          /* round 5: a box from a to b, filtered over w (the pixel footprint): edges ramp across one pixel instead of stepping */
          'float aaB(float x, float a, float b, float w){ return clamp((x - a) / w + 0.5, 0.0, 1.0) * clamp((b - x) / w + 0.5, 0.0, 1.0); }')
        .replace('#include <emissivemap_fragment>', [
          '#include <emissivemap_fragment>',
          '{',
          '  float wall = 1.0 - step( 0.35, abs( vWN.y ) );',
          '  vec2 cell = vec2( vFac.x / ' + C.bay.toFixed(3) + ', ( vFac.y - 0.6 ) / ' + C.floor.toFixed(3) + ' );',
          '  vec2 ci = floor( cell ), f = fract( cell );',
          /* round 5 (audit 2026-12-20): every window edge was a hard step(), so far facades stair stepped and crawled into
             moire as you moved. Each edge is filtered over its pixel footprint (fwidth of the continuous cell coordinate, never
             of fract), and once a cell is under about two pixels the pattern fades to its average so it cannot alias at all. */
          '  vec2 cw = max( fwidth( cell ), vec2( 1e-4 ) ); float dw = max( cw.x, cw.y ), lodW = smoothstep( 0.3, 0.75, dw ), thin = 1.0 - smoothstep( 0.05, 0.2, dw );',
          '  float yw = max( fwidth( vFac.y ), 1e-4 );',
          '  float gf = clamp( ( 4.6 - vFac.y ) / yw + 0.5, 0.0, 1.0 );',                   /* ground floor: shopfront glass band */
          '  float w = mix( aaB( f.x, ' + C.win[0] + ', ' + C.win[1] + ', cw.x ) * aaB( f.y, ' + C.win[2] + ', ' + C.win[3] + ', cw.y ), ' + ((C.win[1] - C.win[0]) * (C.win[3] - C.win[2])).toFixed(4) + ', lodW );',
          '  float gx = max( fwidth( vFac.x / 3.2 ), 1e-4 );',
          '  float gfw = mix( aaB( fract( vFac.x / 3.2 ), 0.08, 0.92, gx ), 0.84, smoothstep( 0.3, 0.75, gx ) ) * aaB( vFac.y, 0.25, 3.6, yw );',
          '  w = mix( w, gfw, gf ) * wall;',
          '  float edge = w * ( 1.0 - clamp( ( min( min( f.x - ' + C.win[0] + ', ' + C.win[1] + ' - f.x ), min( f.y - ' + C.win[2] + ', ' + C.win[3] + ' - f.y ) ) * 4.0 - 0.06 ) / ( 4.0 * dw ) + 0.5, 0.0, 1.0 ) ) * ( 1.0 - gf ) * thin;',
          '  float sky = ssH( vec3( ci, vBid ) );',
          /* audit 2: a reveal and a stone surround so a window is a hole in a wall, not a panel on it */
          '  float dEdge = min( min( f.x - ' + C.win[0] + ', ' + C.win[1] + ' - f.x ), min( f.y - ' + C.win[2] + ', ' + C.win[3] + ' - f.y ) );',
          '  float sur = ( 1.0 - w ) * wall * ( 1.0 - gf ) * aaB( dEdge, -0.045, 0.0, dw ) * thin;',
          '  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.55 + vec3( 0.32, 0.31, 0.29 ), sur * ( vUse < 1.5 ? 0.85 : 0.4 ) );',
          '  float rev = w * ( 1.0 - gf ) * ( 1.0 - smoothstep( 0.0, 0.05, dEdge ) ) * thin;'   /* the thin bands (mullion edge, surround, reveal) fade out first, once under a pixel */,
          '  float bh = ssH( vec3( vBid, 5.0, 9.0 ) );',
          '  vec3 tint = bh < 0.35 ? vec3( 0.05, 0.065, 0.08 ) : bh < 0.6 ? vec3( 0.06, 0.07, 0.065 ) : bh < 0.8 ? vec3( 0.075, 0.065, 0.055 ) : vec3( 0.04, 0.045, 0.05 );',
          '  vec3 glassC = tint * ( 0.95 + 0.1 * sky ) * ( 0.75 + 0.35 * clamp( ( f.y - ' + C.win[2] + ' ) / ' + (C.win[3] - C.win[2]).toFixed(3) + ', 0.0, 1.0 ) );',
          '  diffuseColor.rgb = mix( diffuseColor.rgb, glassC, w );',
          '  normal = normalize( mix( normal, nonPerturbedNormal, w ) );',
          '  diffuseColor.rgb *= ( 1.0 - 0.5 * edge ) * ( 1.0 - 0.6 * rev );',
          '  roughnessFactor = mix( roughnessFactor, 0.14 + 0.06 * sky, w );',
          '  metalnessFactor = mix( metalnessFactor, 0.45, w );',
          /* lit by rule: occupancy by use (x offices, y homes, z shops) */
          '  float occ = vUse < 0.5 ? uOcc.x : ( vUse < 1.5 ? uOcc.y : uOcc.z );',
          '  occ = gf > 0.5 ? uOcc.z : occ;',
          '  vec2 run = vec2( floor( ci.x / 7.0 ), ci.y );',   /* lights go on in runs along a floor, as offices do */
          '  float lit = step( ssH( vec3( run.x * 0.37 + run.y * 1.91, run.y, vBid + 7.0 ) ), occ ) * step( 0.12, ssH( vec3( ci, vBid + 3.0 ) ) );',
          '  vec3 warm = mix( vec3( 1.0, 0.84, 0.66 ), vec3( 0.88, 0.93, 1.0 ), step( 0.55, ssH( vec3( ci.y, vBid, 3.0 ) ) ) * step( vUse, 0.5 ) );',   /* audit 2: no tan or mustard, offices mostly cool white */
          '  float fy = clamp( ( f.y - ' + C.win[2] + ' ) / ' + (C.win[3] - C.win[2]).toFixed(3) + ', 0.0, 1.0 );',
          '  float inner = ( 0.55 + 0.45 * ssH( vec3( ci, vBid + 13.0 ) ) ) * ( 0.45 + 0.75 * fy * fy ) * ( 1.0 - 0.8 * rev );',   /* the ceiling is lit, the sill is not: no flat paper */
          '  float sw = cw.y * 9.0 / ' + (C.win[3] - C.win[2]).toFixed(3) + ';',
          '  float slats = step( 0.6, ssH( vec3( ci, vBid + 31.0 ) ) ) * mix( aaB( fract( fy * 9.0 ), 0.5, 1.0, sw ), 0.5, smoothstep( 0.3, 0.7, sw ) ) * step( 0.35, fy );',
          '  inner *= 1.0 - 0.55 * slats;',
          '  float blind = step( 0.82, ssH( vec3( ci, vBid + 21.0 ) ) ) * ( 1.0 - gf );',
          '  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.2, 0.19, 0.17 ), w * blind * 0.35 );',
          '  roughnessFactor = mix( roughnessFactor, 0.5, w * blind * 0.6 );',
          '  totalEmissiveRadiance += warm * w * lit * inner * inner * uWin * 0.7 * ( gf > 0.5 ? 1.5 : 1.0 );',
          '}'].join('\n'));
    };
    m.customProgramCacheKey = function(){ return 'city-' + k; };
  });
  /* per class buckets of raw arrays (position, normal, uv, aBid, aUse) */
  var buck = {}; Object.keys(CLS).forEach(function(k){ buck[k] = { pos: [], nor: [], uv: [], bid: [], use: [] }; });
  var roofBuck = { pos: [], nor: [], uv: [] };
  var roofMat = BB.pbr('concrete_wall_004', { metal: 0, tint: 0x5c5a58 });
  function addGeo(B, g, bid, use){
    g = g.index ? g.toNonIndexed() : g;
    var p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (var i = 0; i < p.count; i++){
      B.pos.push(p.getX(i), p.getY(i), p.getZ(i)); B.nor.push(n.getX(i), n.getY(i), n.getZ(i)); B.uv.push(u.getX(i), u.getY(i));
      if (B.bid){ B.bid.push(bid); B.use.push(use); }
    }
  }
  function useOf(b){
    var k = b.k || '';
    if (/apartments|residential|house|dormitory|hotel/.test(k)) return 1;
    if (/retail|commercial|kiosk/.test(k) && (b.h || 0) < 25) return 2;
    return 0;
  }
  function clsOf(b, h){
    var hs = BB.hash(b.id % 9973, 1);
    if (b.m === 'glass' || h > 150) return 'glass';
    if (h > 90) return hs < 0.45 ? 'glass' : hs < 0.75 ? 'conc' : 'stone';
    if (h > 40) return hs < 0.35 ? 'brick2' : hs < 0.7 ? 'conc' : 'stone';
    return hs < 0.6 ? 'brick' : 'brick2';
  }
  var drawn = 0;
  D.buildings.concat(D.parts).forEach(function(b){
    if (HERO[b.id] || b.hp) return;
    var h = b.h; if (h == null) h = 12 + BB.hash(b.id % 7919, 2) * 6;
    if (h < 2.5) return;
    var c = BB.centroid(b.p);
    if (c[1] > 30 && c[1] < 600 && Math.abs(c[0]) < 600) return;   /* the river: OSM shapes on piers are modelled in piers.js */
    var k = clsOf(b, h);
    var g = BB.prismGeo(b.p, b.mh || 0, h, false);
    addGeo(buck[k], g, (b.id % 100003) / 7.0, useOf(b));
    addGeo(roofBuck, BB.capGeo(b.p, h), 0, 0);
    drawn++;
  });
  function emitBuck(B, mat, extra){
    var CH = 150000 * 3;
    for (var s = 0; s < B.pos.length; s += CH){
      var e = Math.min(B.pos.length, s + CH), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos.slice(s, e), 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(B.nor.slice(s, e), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv.slice(s / 3 * 2, e / 3 * 2), 2));
      if (extra){ g.setAttribute('aBid', new THREE.Float32BufferAttribute(B.bid.slice(s / 3, e / 3), 1)); g.setAttribute('aUse', new THREE.Float32BufferAttribute(B.use.slice(s / 3, e / 3), 1)); }
      g.computeBoundingSphere();
      var m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false; G.city.add(m);
    }
  }
  Object.keys(CLS).forEach(function(k){ emitBuck(buck[k], CLS[k].mat, true); });
  emitBuck(roofBuck, roofMat, false);
  BB.cityCount = drawn;

  /* windows lit by rule: share of lit windows by hour (New York local) and use */
  function occFor(hr){
    function ramp(t, pts){ for (var i = 0; i < pts.length - 1; i++){ if (t <= pts[i + 1][0]){ var u = (t - pts[i][0]) / (pts[i + 1][0] - pts[i][0]); return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u; } } return pts[pts.length - 1][1]; }
    var office = ramp(hr, [[0, 0.07], [6, 0.07], [8, 0.6], [17, 0.75], [19, 0.45], [21, 0.22], [23, 0.1], [24, 0.07]]);
    var home = ramp(hr, [[0, 0.22], [1, 0.12], [5, 0.05], [7, 0.3], [9, 0.15], [16, 0.18], [18, 0.55], [22, 0.5], [24, 0.22]]);
    var shop = ramp(hr, [[0, 0.15], [2, 0.05], [7, 0.1], [10, 0.85], [21, 0.85], [23, 0.4], [24, 0.15]]);
    return [office, home, shop];
  }
  BB.occFor = occFor;
  var prevLight = BB.onLight;
  BB.onLight = function(p){
    if (prevLight) prevLight(p);
    var hr = BB.clock ? BB.clock.hour : (BB.preset === 'night' ? 21 : BB.preset === 'dusk' ? 17 : 13);
    var o = occFor(hr); winU.uOcc.value.set(o[0], o[1], o[2]);
    winU.uWin.value = Math.min(0.6, p.windows * 0.32 + (p.sunI < 1 ? 0.04 : 0));
    winU.uDay.value = Math.min(1, p.sunI / 3);
  };

  /* ============ 5. 250 Water Street: a surface parking lot and a vacant lot in 2026, not a tower ============ */
  /* block between Water Street (z ~ -112), Pearl Street (z ~ -180), Beekman (x ~ 130) and Peck Slip (x ~ 245), from OSM centrelines */
  var lot = [[136, -118], [240, -110], [243, -176], [140, -170]];
  BB.lot250 = lot;
  BB.put(asp, BB.capGeo(lot, 0.02), null, G.ground, { noShadow: true });
  var gravel = BB.pbr('asphalt_02', { metal: 0, tint: 0x8a8070, scale: 0.4 });
  BB.put(gravel, BB.capGeo([[200, -112], [240, -110], [243, -176], [203, -173]], 0.03), null, G.ground, { noShadow: true });
  /* bay stripes: 2.6 m bays, 5.5 m deep, two double rows */
  [-128, -150].forEach(function(z0){
    for (var x = 142; x < 196; x += 2.6){
      BB.put(paintW, BB.boxGeo(0.1, 0.012, 5.4), BB.mat4(x, 0.035, z0, 0), G.ground, { noShadow: true });
      BB.put(paintW, BB.boxGeo(0.1, 0.012, 5.4), BB.mat4(x, 0.035, z0 - 6, 0), G.ground, { noShadow: true });
    }
  });
  /* chain link fence round the lot: posts, top rail, a see through mesh */
  var fenceMesh = new THREE.MeshStandardMaterial({ color: 0x9a9ea2, metalness: 0.8, roughness: 0.5, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
  for (var i = 0; i < lot.length; i++){
    var a = lot[i], b = lot[(i + 1) % lot.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx);
    if (i === 0) continue;   /* the Water Street side is the open entrance */
    var pl = new THREE.PlaneGeometry(l, 2.2);
    var fm = new THREE.Mesh(pl, fenceMesh); fm.position.set((a[0] + b[0]) / 2, 1.1, (a[1] + b[1]) / 2); fm.rotation.y = ry; G.ground.add(fm);
    for (var s2 = 0; s2 <= l; s2 += 3){
      BB.put(M.steel, new THREE.CylinderGeometry(0.03, 0.03, 2.3, 6), BB.mat4(a[0] + dx / l * s2, 1.15, a[1] + dz / l * s2, 0), G.ground);
    }
    BB.put(M.steel, BB.lineTube(new THREE.Vector3(a[0], 2.25, a[1]), new THREE.Vector3(b[0], 2.25, b[1]), 0.025, 6), null, G.ground);
  }
  BB.parkingBays = [];
  [-128, -150].forEach(function(z0){ for (var x = 143.3; x < 196; x += 2.6) { BB.parkingBays.push([x, z0 + 2.7, Math.PI / 2]); BB.parkingBays.push([x, z0 - 8.7, -Math.PI / 2]); } });

  /* ============ 6. base contact shading: a soft dark band where walls meet the street ============ */
  BB.aoBand = function(P, width, strength){
    if (BB.polyArea(P) > 0) P = P.slice().reverse();
    var pos = [], col = [];
    for (var i = 0; i < P.length; i++){
      var a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.2) continue;
      var nx = -dz / l, nz = dx / l;
      var q = [[a[0], a[1], 1 - strength], [b[0], b[1], 1 - strength], [b[0] + nx * width, b[1] + nz * width, 1], [a[0] + nx * width, a[1] + nz * width, 1]];
      [0, 1, 2, 0, 2, 3].forEach(function(k){ pos.push(q[k][0], 0.03, q[k][1]); col.push(q[k][2], q[k][2], q[k][2]); });
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };
  var aoMat = BB.MAT.ao = new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false });
  aoMat.premultipliedAlpha = true;
  var aoGeos = [];
  D.buildings.forEach(function(b){
    if (!b.h) return; var c = BB.centroid(b.p); if (Math.hypot(c[0], c[1] + 60) > 380) return;
    aoGeos.push(BB.aoBand(b.p, 1.1, 0.42));
  });
  if (aoGeos.length){ var aoM = new THREE.Mesh(THREE.BufferGeometryUtils.mergeGeometries(aoGeos), aoMat); aoM.renderOrder = 1; G.ground.add(aoM); }
})();
