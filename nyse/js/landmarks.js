/* landmarks.js: Federal Hall and Washington, Trinity Church, 14 Wall, 40 Wall, 55 Wall (Cipriani), 23 Wall (The Corner),
   the annex corner entrance, the pediment figures and the small bronze at the Fearless Girl position.
   OWNER: Opus (positions from the city footprints, heights from the handoff), Neon (stone, bronze, copper).

   Figures:
     washington.glb  Tripo H3.5 from the public domain Commons photograph "George Washington Statue at Federal Hall.JPG".
     pediment.glb    Tripo H3.5 from "New York Stock Exchange pediment.jpg" (CC BY-SA 4.0), clipped to the tympanum.
     girl.glb        Tripo H3.5 from a text description only (a small bronze girl, hands on hips). It marks the position and
                     scale of Fearless Girl (Kristen Visbal, 2017, 4 ft) and is NOT a copy of the sculpture; the label says so.
   Federal Hall proportions below the city's 63.34 ft roof are solved, not given: see NY.SPEC.fh and the build notes. */
(function(){
  'use strict';
  var NY = window.NY, THREE = window.THREE, FT = NY.FT, M = NY.M, S = NY.SPEC;
  var ext = NY.G.ext;
  NY.labels = NY.labels || [];
  function label(text, sub, x, y, z, kind){ NY.labels.push({ text: text, sub: sub || '', pos: new THREE.Vector3(x, y, z), kind: kind || 'place' }); }
  NY.label = label;

  /* ---------- GLB helper ---------- */
  var gl = new THREE.GLTFLoader();
  NY.glb = function(file, cb){
    NY.pending++;
    gl.load('models/' + file, function(g){ NY.pending--; try { cb(g.scene, g); } catch (e){ NY.err('model ' + file + ': ' + e.message); } },
      undefined, function(e){ NY.pending--; console.warn('model', file, e); });
  };
  /* fit a loaded model: centre on x/z, feet at y = 0, height h */
  function fit(o, h){
    var b = new THREE.Box3().setFromObject(o), s = h / (b.max.y - b.min.y), c = b.getCenter(new THREE.Vector3());
    o.scale.multiplyScalar(s); o.position.set(-c.x * s, -b.min.y * s, -c.z * s);
    var g = new THREE.Group(); g.add(o); return g;
  }
  function shadows(o, mat){ o.traverse(function(m){ if (m.isMesh){ m.castShadow = m.receiveShadow = true; if (mat) m.material = mat(m.material); } }); }
  var bronzeFix = function(m){ m = m.clone(); m.metalness = 0.85; m.roughness = Math.max(0.38, m.roughness || 0.5); m.envMapIntensity = 1.1; return m; };

  /* a local frame on a footprint edge: origin at the edge midpoint, local +z out of the building, local +x along the edge */
  function frame(a, b, outward){
    var dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = dz / L, nz = -dx / L;
    if (outward && (nx * outward[0] + nz * outward[1]) < 0){ nx = -nx; nz = -nz; }
    var g = new THREE.Group(); g.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2); g.rotation.y = Math.atan2(nx, nz);
    g.userData.len = L; ext.add(g); return g;
  }
  function local(g){ NY.target = g; }

  /* ---------- Doric column (Federal Hall, annex door): fluted, no base, echinus and abacus ---------- */
  function doric(x, y, z, H, D, mat){
    var r = D / 2, pts = [];
    for (var i = 0; i <= 16; i++){ var t = i / 16; pts.push(new THREE.Vector2(r * (1 - 0.18 * t), t * (H - D * 0.42))); }
    var g = new THREE.LatheGeometry(pts, 40);
    var p = g.attributes.position;   // 20 shallow Doric flutes
    for (var k = 0; k < p.count; k++){ var px = p.getX(k), pz = p.getZ(k), a = Math.atan2(pz, px), rr = Math.hypot(px, pz), f = 1 - 0.035 * Math.pow(Math.abs(Math.sin(a * 10)), 0.6); p.setX(k, Math.cos(a) * rr * f); p.setZ(k, Math.sin(a) * rr * f); }
    g.computeVertexNormals();
    NY.add(g, mat, x, y, z);
    var top = y + H - D * 0.42;
    NY.add(new THREE.CylinderGeometry(r * 1.12, r * 0.84, D * 0.2, 32), mat, x, top + D * 0.1, z);    // echinus
    NY.box(D * 1.2, D * 0.22, D * 1.2, mat, x, top + D * 0.31, z);                                       // abacus
  }
  NY.doric = doric;

  /* ======================= Federal Hall, 26 Wall Street ======================= */
  var city = window.cityBuildings || [];
  function lot(addr, minRoof){ for (var i = 0; i < city.length; i++) if (city[i].address === addr && (!minRoof || city[i].roof >= minRoof)) return city[i].outline.map(function(p){ return [p[0], p[1]]; }); return null; }
  (function(){
    var pts = lot('26 WALL STREET'); if (!pts) return;
    /* the front: the footprint edge from (-55, 20) to (-50, 46) faces Broad Street (+x). Roof 63.34 ft (city). */
    var R = 63.34 * FT, a = [-55.2, 20.2], b = [-50.4, 46.2];
    var F = NY.fedFrame = frame(a, b, [1, 0]);
    var W = F.userData.len;                       // 26.4 m front
    var fh = NY.SPEC.fh = { steps: 3.3, colH: 9.75, colD: 1.65, ent: 2.35, rake: 13.5, columns: 8 };
    fh.colH = R - fh.steps - fh.ent - Math.tan(fh.rake * Math.PI / 180) * W / 2 - 0.4;   // solved from the roof
    local(F);
    var stepD = 6.4, nSteps = 16, rise = fh.steps / nSteps, run = stepD / nSteps;
    for (var s = 0; s < nSteps; s++) NY.box(W - 0.6, rise * (s + 1), run + 0.02, M.granite, 0, rise * (s + 1) / 2, -s * run - run / 2);
    /* cheek walls of the stair */
    [-1, 1].forEach(function(sd){ NY.box(1.3, fh.steps + 0.25, stepD, M.marble, sd * (W / 2 - 0.35), (fh.steps + 0.25) / 2, -stepD / 2); });
    var sty = fh.steps, colZ = -stepD - 1.2, sp = (W - 2.2) / (fh.columns - 1);
    NY.box(W, 0.35, 6.5, M.marble, 0, sty + 0.17, -stepD - 2.6);
    for (var c = 0; c < fh.columns; c++) doric(-W / 2 + 1.1 + c * sp, sty + 0.35, colZ, fh.colH, fh.colD, M.marble);
    var eB = sty + 0.35 + fh.colH;
    /* entablature: architrave, triglyph frieze, cornice */
    NY.box(W, 0.95, 2.4, M.marble, 0, eB + 0.47, colZ);
    NY.box(W, 0.9, 2.2, M.marble, 0, eB + 1.4, colZ - 0.1);
    for (var t = -W / 2 + 0.6; t < W / 2; t += sp / 2) NY.box(0.55, 0.85, 0.08, M.carved, t, eB + 1.4, colZ + 1.02);
    NY.moulding([[0,0],[0.3,0.12],[0.55,0.35],[0.7,0.5],[0,0.55]], W + 0.8, M.carved, 0, eB + 1.85, colZ + 0.9);
    /* pediment */
    var pr = Math.tan(fh.rake * Math.PI / 180) * W / 2, sh = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(0, pr)]);
    var pg = new THREE.ExtrudeGeometry(sh, { depth: 2.2, bevelEnabled: false }); NY.add(pg, M.marble, 0, eB + 2.4, colZ - 1.1);
    [-1, 1].forEach(function(sd){ var len = Math.hypot(W / 2, pr) + 0.5; NY.add(new THREE.BoxGeometry(len, 0.45, 2.7), M.carved, sd * W / 4, eB + 2.4 + pr / 2 + 0.15, colZ - 0.05, 0, 0, -sd * Math.atan2(pr, W / 2)); });
    /* the cella front behind the portico: the great door and two windows */
    var cz = colZ - 3.4;
    NY.box(W - 1.0, eB + 2.4 - sty, 0.8, M.ashlar, 0, sty + (eB + 2.4 - sty) / 2, cz);
    NY.box(3.0, 6.2, 0.2, M.bronze, 0, sty + 3.4, cz + 0.42);
    NY.box(3.6, 0.5, 0.4, M.carved, 0, sty + 6.75, cz + 0.45);
    [-1, 1].forEach(function(sd){ NY.box(1.6, 3.4, 0.12, M.glass, sd * 7.2, sty + 4.6, cz + 0.42); NY.box(2.0, 0.3, 0.3, M.carved, sd * 7.2, sty + 6.5, cz + 0.45); });
    NY.flush();
    /* the body of the hall: the rest of the footprint behind the portico, to the roof */
    NY.target = ext;
    var body = NY.offset(pts, 0.4).filter(function(p){ return p[0] < -58; });
    if (body.length > 2){ NY.prism(body, 0, R - 1.2, M.ashlar, true); }
    NY.flush();
    /* George Washington, J. Q. A. Ward, 1882, on a granite pedestal on the front steps */
    var ped = new THREE.Group(); F.add(ped); ped.position.set(0, rise * 5, -5 * run - 1.2);
    NY.target = ped;
    NY.box(2.5, 0.35, 2.5, M.granite, 0, 0.17, 0); NY.box(2.1, 2.3, 2.1, M.granite, 0, 1.5, 0); NY.box(2.4, 0.3, 2.4, M.granite, 0, 2.8, 0);
    NY.flush();
    NY.glb('washington.glb', function(o){
      shadows(o, bronzeFix);
      var w = fit(o, 2.9); w.position.y = 2.95; w.rotation.y = 0; ped.add(w); NY.washington = w;
    });
    var wp = new THREE.Vector3(0, 6.4, -5 * run - 1.2); F.localToWorld(wp);
    label('George Washington', 'J. Q. A. Ward, 1882 · bronze', wp.x, wp.y, wp.z, 'figure');
    var fp = new THREE.Vector3(0, R + 1, -8); F.localToWorld(fp);
    label('Federal Hall', '26 Wall St · 1842 · National Park Service', fp.x, fp.y, fp.z);
    NY.fedSteps = F;
  })();

  /* ======================= Trinity Church, 75 Broadway (spire 281 ft) ======================= */
  (function(){
    var brown = NY.pbr('white_sandstone_blocks_02', { tile: 2.6, tint: 0x8a6655, grime: 0.45, normal: 0.9 });
    var slate = NY.plain(0x3b3d42, 0.7);
    NY.target = ext;
    var tx = -73.5, tz = -112.5, tw = 11.5, spire = 281 * FT, towerTop = 42;
    /* nave, aisles and clerestory westward from the tower */
    var z0 = -118, z1 = -166, nx0 = -85, nx1 = -62;
    NY.box(nx1 - nx0, 15, z0 - z1, brown, (nx0 + nx1) / 2, 7.5, (z0 + z1) / 2);
    NY.box((nx1 - nx0) * 0.55, 7, z0 - z1, brown, (nx0 + nx1) / 2, 18.5, (z0 + z1) / 2);
    var roof = new THREE.Shape([new THREE.Vector2(-(nx1 - nx0) * 0.3, 0), new THREE.Vector2((nx1 - nx0) * 0.3, 0), new THREE.Vector2(0, 8)]);
    NY.add(new THREE.ExtrudeGeometry(roof, { depth: z0 - z1, bevelEnabled: false }), slate, (nx0 + nx1) / 2, 22, z1, 0, 0, 0);
    /* pointed windows down both flanks, buttresses between */
    for (var wz = z0 - 4; wz > z1 + 2; wz -= 5.4){
      [nx0, nx1].forEach(function(xx, k){
        var sd = k ? 1 : -1;
        var ws = new THREE.Shape(); ws.moveTo(-1.1, 0); ws.lineTo(1.1, 0); ws.lineTo(1.1, 4.5); ws.quadraticCurveTo(1.1, 6.4, 0, 7.2); ws.quadraticCurveTo(-1.1, 6.4, -1.1, 4.5); ws.lineTo(-1.1, 0);
        NY.add(new THREE.ShapeGeometry(ws), M.glass, xx + sd * 0.03, 4.5, wz, 0, sd * Math.PI / 2, 0);
        NY.box(1.0, 14, 1.2, brown, xx + sd * 0.5, 7, wz - 2.7);
        NY.add(new THREE.ConeGeometry(0.5, 2.6, 4), brown, xx + sd * 0.5, 15.3, wz - 2.7);
      });
    }
    /* tower: four stages, belfry, pinnacles, octagonal spire to 281 ft */
    NY.box(tw, towerTop, tw, brown, tx, towerTop / 2, tz);
    [12, 24, 34].forEach(function(y){ NY.box(tw + 0.5, 0.5, tw + 0.5, brown, tx, y, tz); });
    var door = new THREE.Shape(); door.moveTo(-1.7, 0); door.lineTo(1.7, 0); door.lineTo(1.7, 5); door.quadraticCurveTo(1.7, 7.5, 0, 8.4); door.quadraticCurveTo(-1.7, 7.5, -1.7, 5); door.lineTo(-1.7, 0);
    NY.add(new THREE.ShapeGeometry(door), M.bronze, tx, 0.01, tz + tw / 2 + 0.03);
    [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){
      var bs = new THREE.Shape(); bs.moveTo(-1.2, 0); bs.lineTo(1.2, 0); bs.lineTo(1.2, 5.5); bs.quadraticCurveTo(1.2, 7.6, 0, 8.3); bs.quadraticCurveTo(-1.2, 7.6, -1.2, 5.5); bs.lineTo(-1.2, 0);
      NY.add(new THREE.ShapeGeometry(bs), NY.plain(0x141414, 0.9), tx + d[0] * (tw / 2 + 0.03), 26, tz + d[1] * (tw / 2 + 0.03), 0, Math.atan2(d[0], d[1]), 0);
    });
    [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(d){ NY.box(1.1, 6, 1.1, brown, tx + d[0] * tw / 2, towerTop + 3, tz + d[1] * tw / 2); NY.add(new THREE.ConeGeometry(0.75, 5.5, 4), brown, tx + d[0] * tw / 2, towerTop + 8.7, tz + d[1] * tw / 2, 0, Math.PI / 4, 0); });
    NY.add(new THREE.CylinderGeometry(tw * 0.48, tw * 0.5, 4, 8), brown, tx, towerTop + 2, tz);
    NY.add(new THREE.ConeGeometry(tw * 0.47, spire - towerTop - 4, 8), brown, tx, towerTop + 4 + (spire - towerTop - 4) / 2, tz, 0, Math.PI / 8, 0);
    NY.add(new THREE.CylinderGeometry(0.06, 0.08, 1.8, 6), M.gilt, tx, spire + 0.6, tz);
    NY.box(1.1, 0.1, 0.1, M.gilt, tx, spire + 1.0, tz);
    /* churchyard: grass and the old stones, low iron fence on Broadway */
    var grass = NY.plain(0x4f5b3b, 0.95);
    NY.box(32, 0.2, 55, grass, -76, 0.1, -144);
    for (var gs = 0; gs < 140; gs++){ var gx = -94 + NY.rand() * 40, gz = -172 + NY.rand() * 62; if (gx > nx0 - 1 && gx < nx1 + 1 && gz < z0 + 1 && gz > z1 - 1) continue; NY.box(0.55 + NY.rand() * 0.3, 0.6 + NY.rand() * 0.6, 0.1, M.granite, gx, 0.45, gz, (NY.rand() - 0.5) * 0.3); }
    NY.flush();
    label('Trinity Church', '75 Broadway · 1846 · spire 281 ft', tx, spire + 4, tz);
  })();

  /* ======================= 14 Wall Street, Bankers Trust (540 ft, seven step pyramid) ======================= */
  (function(){
    var pts = NY.fourteenOutline; if (!pts) return;
    var H1 = 325 * FT;
    NY.building(pts, { h: H1, style: 'granite', fh: 3.9, bay: 2.6, seed: 14, tiers: [[0, 0.8], [3, 1]], corD: 1.2 });
    /* the 1912 tower on the Wall and Nassau corner */
    var T = [[-82, -14], [-56, -14], [-56, 12], [-82, 12]], cx = -69, cz = -1, half = 13;
    var top = 540 * FT, pyrH = 7 * 4.1, lant = 6.5, shaft = top - pyrH - lant;
    NY.building(T, { h: shaft, style: 'granite', fh: 3.95, bay: 2.4, seed: 15, tiers: [[0, 1]], corD: 0.9, cornice: true });
    NY.target = ext;
    /* colonnade at the head of the shaft: three columns a face between corner piers */
    var cB = shaft - 13.5;
    [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){
      for (var k = -1; k <= 1; k++){
        var along = k * 6.2, x = cx + d[0] * (half + 0.9) + (d[1] ? along : 0), z = cz + d[1] * (half + 0.9) + (d[0] ? along : 0);
        NY.cyl(0.8, 0.9, 12, M.marble, x, cB + 6, z, 20);
      }
    });
    for (var p = 0; p < 7; p++){ var hw = half - p * 1.55; NY.box(hw * 2, 4.1, hw * 2, NY.M.granite, cx, shaft + p * 4.1 + 2.05, cz); }
    NY.box(4.2, lant, 4.2, M.marble, cx, shaft + pyrH + lant / 2, cz);
    NY.add(new THREE.ConeGeometry(2.4, 2.2, 4), M.gilt, cx, top - 0.6, cz, 0, Math.PI / 4, 0);
    NY.flush();
    label('14 Wall Street', 'Bankers Trust · 540 ft', cx, top + 3, cz);
  })();

  /* ======================= 40 Wall Street (927 ft, top floor 836 ft, green pyramid) ======================= */
  (function(){
    var pts = NY.fortyOutline; if (!pts) return;
    NY.building(pts, { h: 120, style: 'lime', fh: 3.9, bay: 2.3, seed: 40, tiers: [[0, 0.32], [2.5, 0.62], [5, 1]], corD: 0.7 });
    var c = [-66, 90], hw = 15.5, T = [[c[0] - hw, c[1] - hw], [c[0] + hw, c[1] - hw], [c[0] + hw, c[1] + hw], [c[0] - hw, c[1] + hw]];
    var pyrBase = 760 * FT, apex = 880 * FT, top = 927 * FT;
    NY.building(T, { h: pyrBase, style: 'lime', fh: 3.75, bay: 2.2, seed: 41, tiers: [[0, 0.55], [1.5, 0.8], [3.2, 1]], corD: 0.5 });
    NY.target = ext;
    var copper = new THREE.MeshStandardMaterial({ color: 0x5f9a86, roughness: 0.6, metalness: 0.3 });
    var py = new THREE.ConeGeometry((hw - 3.2) * Math.SQRT2, apex - pyrBase, 4, 1); py.rotateY(Math.PI / 4);
    NY.add(py, copper, c[0], (pyrBase + apex) / 2, c[1]);
    for (var r = 0; r < 5; r++){ var y = pyrBase + 6 + r * 13, w = (hw - 3.2) * (1 - (y - pyrBase) / (apex - pyrBase)) - 0.4;
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){ for (var k = -1; k <= 1; k++){ if (w < 3) return; NY.box(1.2, 2.4, 1.2, copper, c[0] + d[0] * w + d[1] * k * w * 0.5, y, c[1] + d[1] * w + d[0] * k * w * 0.5); } }); }
    NY.add(new THREE.CylinderGeometry(0.25, 0.9, top - apex, 8), NY.plain(0x8c8f90, 0.4, 0.8), c[0], (apex + top) / 2, c[1]);
    NY.flush();
    label('40 Wall Street', 'Manhattan Company · 927 ft', c[0], top + 4, c[1]);
  })();

  /* ======================= 55 Wall Street, Cipriani Wall Street ======================= */
  (function(){
    var pts = NY.cipOutline; if (!pts) return;
    NY.building(pts, { h: 160 * FT, style: 'lime', fh: 4.2, gh: 0.1, bay: 3.0, seed: 55, tiers: [[0, 0.62], [3.5, 1]], corD: 1.3 });
    var quincy = NY.pbr('concrete_wall_008', { tile: 3.5, tint: 0xcdc9c1, grime: 0.22, normal: 0.35 });   /* Quincy granite reads light grey */
    /* the Wall Street face: footprint edge from (-1, 147) to (4, 207). Two orders of twelve columns: Ionic 1842, Corinthian 1907 */
    var F = frame([-1.2, 147.5], [3.8, 207.2], [-1, 0]); local(F);
    var L = F.userData.len - 6, n = 12, sp = L / (n - 1), Hc = 9.6, D = 1.25;
    NY.box(L + 6, 1.6, 4.2, quincy, 0, 0.8, 1.6);
    for (var tier = 0; tier < 2; tier++){
      var y0 = 1.6 + tier * (Hc + 2.4);
      for (var i = 0; i < n; i++){
        var x = -L / 2 + i * sp;
        NY.cyl(D / 2 * 0.86, D / 2, Hc, quincy, x, y0 + Hc / 2, 2.6, 24);
        if (tier === 0){ NY.box(D * 1.25, 0.35, 0.5, quincy, x, y0 + Hc + 0.1, 2.6); [-1, 1].forEach(function(sd){ NY.add(new THREE.CylinderGeometry(0.22, 0.22, 0.6, 14), quincy, x + sd * D * 0.55, y0 + Hc - 0.15, 2.6, Math.PI / 2, 0, 0); }); }
        else NY.add(new THREE.CylinderGeometry(D * 0.7, D * 0.48, 1.3, 16), M.carved, x, y0 + Hc + 0.1, 2.6);
      }
      NY.box(L + 3, 2.2, 4.6, quincy, 0, y0 + Hc + 1.3, 1.7);
    }
    /* doors behind the lower colonnade and the restaurant's name over the centre door */
    NY.box(3.2, 4.6, 0.2, M.bronze, 0, 3.9, 0.12);
    var signTex = NY.texture('../assets/cipriani.svg', true); signTex.wrapS = signTex.wrapT = THREE.ClampToEdgeWrapping;
    var sign = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5, metalness: 0.2, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0 });
    NY.updaters.push({ onLight: function(L){ sign.emissiveIntensity = L.lamps * 0.25; } });
    var sp2 = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.15), sign); sp2.position.set(0, 7.0, 0.16); F.add(sp2);
    NY.flush();
    var lp = new THREE.Vector3(0, 9, 4); F.localToWorld(lp);
    label('Cipriani Wall Street', '55 Wall St · restaurant and event space · open Dec 2026', lp.x, lp.y, lp.z, 'shop');
  })();

  /* ======================= 23 Wall Street, The Corner (4 floors, 1914) ======================= */
  (function(){
    var pts = NY.cornerOutline; if (!pts || pts.length < 3) return;
    var H = 4 * 5.3;   /* four tall floors; the overall height is not in the handoff, 70 ft taken from photographs, unverified */
    NY.SPEC.cornerH = H;
    NY.building(pts, { h: H, style: 'lime', fh: 5.3, gh: 6.2, bay: 4.2, wwK: 0.85, seed: 23, tiers: [[0, 1]], corD: 1.4, belt: true });
    /* the 1920 bombing marks: shallow dark pits on the Wall Street face, low down. Positions are procedural, the marks are real */
    NY.target = ext;
    var pit = NY.plain(0x5a5346, 1.0);
    var edge = null, best = 1e9;
    NY.alongEdges(pts, function(cx, cz, len, yaw, nx, nz){ if (nx < -0.7 && cx < best){ best = cx; edge = [cx, cz, len, yaw, nx, nz]; } });
    if (edge) for (var k = 0; k < 70; k++){
      var u = (NY.rand() - 0.5) * edge[2] * 0.9, y = 1.2 + Math.pow(NY.rand(), 1.6) * 7;
      var x = edge[0] + Math.cos(edge[3]) * u + edge[4] * 0.02, z = edge[1] - Math.sin(edge[3]) * u + edge[5] * 0.02;
      NY.add(new THREE.CircleGeometry(0.03 + NY.rand() * 0.07, 7), pit, x, y, z, 0, edge[3], 0, { noShadow: true });
    }
    NY.flush();
    var c = NY.centroid(pts);
    label('23 Wall Street', 'The Corner · 1914 · 4 floors · mostly vacant, no bank', c[0], H + 2, c[1]);
  })();

  /* ======================= 11 Wall Street: the chamfered corner entrance at Wall and New ======================= */
  (function(){
    var F = frame([-49.2, -35.2], [-47.2, -40.2], [-1, -1]); local(F);
    var w = 6.0;
    NY.box(w + 1.6, 0.3, 2.2, M.granite, 0, 0.15, 0.9);
    [-1, 1].forEach(function(sd){ doric(sd * 1.9, 0.3, 1.3, 6.2, 0.8, M.marble); });
    NY.box(w, 1.1, 1.6, M.marble, 0, 7.1, 1.1);
    NY.box(2.6, 4.4, 0.15, M.bronze, 0, 2.5, 0.1);
    NY.box(2.6, 1.0, 0.1, M.glass, 0, 5.4, 0.12);
    NY.box(w, 0.18, 1.5, M.marble, 0, 7.8, 1.1);
    for (var b = -w / 2 + 0.3; b < w / 2; b += 0.3) NY.add(new THREE.CylinderGeometry(0.06, 0.09, 0.75, 8), M.marble, b, 8.3, 1.5);
    NY.box(w, 0.15, 0.4, M.marble, 0, 8.75, 1.5);
    NY.flush();
  })();

  /* ======================= the pediment figures (1936 copper and lead copies) ======================= */
  (function(){
    var temple = NY.temple; if (!temple) return;
    var B = S.entTop, rise = S.pedRise, w = S.pedW - 3.2, front = (4.0 - 1.55 + 0.838 * 0.9) + 1.25;   /* tympanum face is at aZ (exchange.js); figures stand 1.25 m proud of it */
    NY.glb('pediment.glb', function(o){
      /* the model lies with its width on z: turn it to x, then clip to the tympanum triangle */
      o.rotation.set(0, Math.PI / 2, 0);
      var g = new THREE.Group(); g.add(o);
      var b = new THREE.Box3().setFromObject(g), sz = b.getSize(new THREE.Vector3());
      var s = w / sz.x; g.scale.set(s, s, Math.min(s, 1.25 / sz.z));
      var b2 = new THREE.Box3().setFromObject(g), c2 = b2.getCenter(new THREE.Vector3());
      g.position.set(-c2.x, B + 0.45 - b2.min.y, front - b2.max.z);
      var ang = Math.atan2(rise, S.pedW / 2);
      var planes = [
        new THREE.Plane(new THREE.Vector3(0, 1, 0), -(B + 0.4)),
        new THREE.Plane(new THREE.Vector3(-Math.sin(ang), -Math.cos(ang), 0), Math.cos(ang) * (B + 0.35 + rise)),
        new THREE.Plane(new THREE.Vector3(Math.sin(ang), -Math.cos(ang), 0), Math.cos(ang) * (B + 0.35 + rise))
      ];
      /* the 1936 figures are sheet copper under white lead paint: keep the scan's relief (normal map), drop its dark photo colour */
      o.traverse(function(m){ if (m.isMesh){ m.castShadow = m.receiveShadow = true; var old = m.material;
        m.material = new THREE.MeshStandardMaterial({ map: old.map || null, roughness: 0.82, metalness: 0, normalMap: old.normalMap || null, aoMap: old.aoMap || null, clippingPlanes: planes });
        if (old.map){ old.map.colorSpace = THREE.SRGBColorSpace; m.material.color.setRGB(1, 1, 1);
          /* the scan's photo colour is lavender in shade: keep only its light and shadow */
          m.material.onBeforeCompile = function(sh){ sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n float lum = smoothstep(0.03, 0.3, dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))); diffuseColor.rgb = vec3(0.3 + 0.6 * lum) * vec3(1.0, 0.97, 0.9);'); };
        } else m.material.color.set(0xe6e0d4); } });
      NY.renderer.localClippingEnabled = true;
      temple.add(g); NY.pedimentFigures = g;
    });
    label('Pediment', 'Integrity Protecting the Works of Man · 11 figures · 1936 copies', 0, B + rise * 0.6, 3.2, 'detail');
  })();

  /* ======================= bronze at the Fearless Girl position, Broad Street, facing the NYSE ======================= */
  (function(){
    var x = 9.0, z = 22.0, g = new THREE.Group(); g.position.set(x, 0.12, z); g.rotation.y = Math.PI; ext.add(g);   // faces -z, the temple front
    NY.target = g; NY.box(1.0, 0.06, 1.0, M.bronze, 0, 0.03, 0); NY.flush();
    NY.glb('girl.glb', function(o){ shadows(o, bronzeFix); var f = fit(o, 4 * FT); f.position.y = 0.06; g.add(f); NY.girl = f; });
    NY.girlPos = new THREE.Vector3(x, 1.0, z);
    label('Fearless Girl position', '4 ft bronze faces the NYSE · stand in, not the sculpture', x, 1.9, z, 'figure');
  })();

  NY.target = ext;
  NY.flush();
  NY.flushFacades();
})();
