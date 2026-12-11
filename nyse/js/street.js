/* street.js: the ground plane of the secure zone and the streets around it, kerbs, contact shade, bollards and barriers,
   lamps, the subway entrances from the MTA entrance data, granite planters and benches, the December tree, the flag drape.
   OWNER: Opus (positions), Neon (paving, metal, light).

   Secure zone (handoff section 7): Wall Street from Broadway to William Street and Broad Street from Beaver Street to
   Wall Street are closed to traffic. Modelled as granite pavers with no lane markings and no vehicles; steel bollard
   lines across each closed street end that falls inside the model (Wall at Broadway, Wall at William, Broad at
   Exchange Place / Beaver). Bollard spacing 1.5 m is the usual anti ram spacing, not measured here. */
(function(){
  'use strict';
  var NY = window.NY, THREE = window.THREE, FT = NY.FT, M = NY.M, S = NY.SPEC, ext = NY.G.ext;
  NY.target = ext;
  var city = window.cityBuildings || [];

  /* ---------- ground ---------- */
  var road = NY.pbr('concrete_pavement', { tile: 3.5, tint: 0x6b6966, normal: 0.6 });
  var walk = NY.pbr('concrete_pavement', { tile: 2.2, tint: 0xa9a49b, normal: 0.8 });
  var pavers = NY.pbr('granite_tile_04', { tile: 2.4, tint: 0xc4c0ba, normal: 0.7 });
  var kerbMat = NY.pbr('granite_wall', { tile: 1.5, tint: 0xa5a19a });
  var g0 = new THREE.PlaneGeometry(1600, 1600); g0.rotateX(-Math.PI / 2);
  NY.add(g0, road, 0, 0, 0, 0, 0, 0, { noShadow: true });

  /* sidewalks: every footprint grown by 3.4 m, a 15 cm kerb */
  city.forEach(function(b){
    var pts = b.outline.map(function(p){ return [p[0], p[1]]; });
    if (Math.abs(NY.area(pts)) < 30) return;
    NY.prism(NY.offset(pts, -3.4), 0, 0.15, walk, true, { noShadow: true });
  });
  /* the secure zone plaza: Broad Street from Wall Street to Exchange Place and the head of Broad at Federal Hall,
     then Wall Street from Broadway to William as a strip following its own curve (between the building lines) */
  function plaza(poly){ NY.prism(poly, 0, 0.13, pavers, true, { noShadow: true }); }
  plaza([[-56, 3], [62, 3], [62, 31], [-56, 31]]);
  plaza([[-58, 31], [-24, 31], [-24, 52], [-58, 52]]);
  var wallLine = [[-62, -100], [-58, -60], [-52, -20], [-47, 20], [-40, 60], [-30, 100], [-18, 140], [-8, 165]];
  NY.wallLine = wallLine;
  var left = [], right = [];
  wallLine.forEach(function(p, i){
    var q = wallLine[Math.min(i + 1, wallLine.length - 1)], o = wallLine[Math.max(i - 1, 0)], dx = q[0] - o[0], dz = q[1] - o[1], L = Math.hypot(dx, dz);
    left.push([p[0] - dz / L * 6.5, p[1] + dx / L * 6.5]); right.unshift([p[0] + dz / L * 6.5, p[1] - dx / L * 6.5]);
  });
  plaza(left.concat(right));
  /* granite kerb stones edging the sidewalks along Broad Street (paving joints read from the paver texture) */
  NY.flush();

  /* ---------- contact shade: a soft dark band on the ground at every wall foot ---------- */
  (function(){
    var p = [], a = [];
    city.forEach(function(b){
      var pts = b.outline; if (Math.abs(NY.area(pts)) < 30) return;
      var ccw = NY.area(pts) > 0;
      for (var i = 0; i < pts.length; i++){
        var i2 = (i + 1) % pts.length, A = pts[i], B = pts[i2], ex = B[0] - A[0], ez = B[1] - A[1], L = Math.hypot(ex, ez);
        if (L < 0.3) continue;
        var nx = (ccw ? ez : -ez) / L * 1.6, nz = (ccw ? -ex : ex) / L * 1.6, C = [B[0] + nx, B[1] + nz], D = [A[0] + nx, A[1] + nz];
        [[A, 0.5], [B, 0.5], [C, 0], [A, 0.5], [C, 0], [D, 0]].forEach(function(v){ p.push(v[0][0], 0.165, v[0][1]); a.push(v[1]); });
      }
    });
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('alpha', new THREE.Float32BufferAttribute(a, 1));
    var m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false,
      vertexShader: 'attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, vA * vA * 1.2); }' });
    var mesh = new THREE.Mesh(g, m); mesh.renderOrder = 1; ext.add(mesh);
  })();

  /* ---------- bollards and barriers ---------- */
  var steel = NY.plain(0x2c2e2f, 0.45, 0.75), concrete = NY.pbr('concrete_wall_008', { tile: 1.5, tint: 0xbab5ab, grime: 0.25 });
  function bollardLine(a, b, step){
    var L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(L / (step || 1.5));
    for (var i = 0; i <= n; i++){
      var t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      NY.cyl(0.14, 0.15, 1.0, steel, x, 0.63, z, 16);
      NY.add(new THREE.SphereGeometry(0.14, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), steel, x, 1.13, z);
      NY.cyl(0.165, 0.165, 0.06, steel, x, 0.95, z, 16);
    }
  }
  bollardLine([60, 4.5], [60, 29.5], 1.5);                    // Broad Street at Exchange Place
  bollardLine([-66, -93], [-52, -96], 1.5);                   // Wall Street at Broadway
  bollardLine([-24, 154], [-2, 150], 1.5);                    // Wall Street at William
  bollardLine([-22, 31.5], [-22, 51.5], 1.6);                 // the edge of the Federal Hall plaza at Broad
  /* the security booth and the steel barrier at the Broad Street vehicle gate (one lane, shown closed) */
  NY.box(2.4, 2.8, 2.4, NY.plain(0x2d3135, 0.5, 0.4), 55, 1.55, 6.8);
  NY.box(2.5, 0.12, 2.5, steel, 55, 3.0, 6.8);
  NY.box(2.2, 1.3, 0.12, M.glass, 55, 2.0, 8.02);
  NY.box(3.4, 0.9, 0.5, steel, 58.4, 0.6, 9.2);
  /* granite planters along the temple front and the annex, and benches at the Federal Hall plaza */
  for (var px = -16; px <= 16; px += 8){ NY.box(2.4, 0.75, 1.2, kerbMat, px, 0.5, 6.8); NY.box(2.2, 0.06, 1.0, NY.plain(0x2c241d, 1), px, 0.88, 6.8); }
  for (var bx = -50; bx <= -30; bx += 6){ NY.box(2.0, 0.46, 0.55, kerbMat, bx, 0.36, 49); }
  NY.flush();

  /* ---------- subway entrances (MTA entrance data): stair well, railings, sign, globes ---------- */
  var signs = { 'Broad St': 'subway-broad.svg', 'Wall St|2 3': 'subway-wall23.svg', 'Wall St|4 5': 'subway-wall45.svg', 'Rector St': 'subway-rector.svg' };
  var globeOn = new THREE.MeshStandardMaterial({ color: 0x2c7a3c, emissive: 0x2fbf52, emissiveIntensity: 0, roughness: 0.3 });
  var globeExit = new THREE.MeshStandardMaterial({ color: 0x7a2c2c, emissive: 0xd8442f, emissiveIntensity: 0, roughness: 0.3 });
  var dark = NY.plain(0x0d0d0e, 1.0), rail = NY.plain(0x1f2b22, 0.5, 0.6);
  function nearestEdge(x, z){
    var best = 1e9, dir = [1, 0];
    city.forEach(function(b){ var o = b.outline; for (var i = 0; i < o.length; i++){ var A = o[i], B = o[(i + 1) % o.length], dx = B[0] - A[0], dz = B[1] - A[1], L2 = dx * dx + dz * dz; if (L2 < 4) continue;
      var t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[1]) * dz) / L2)), d = Math.hypot(A[0] + dx * t - x, A[1] + dz * t - z); if (d < best){ best = d; var L = Math.sqrt(L2); dir = [dx / L, dz / L]; } } });
    return dir;
  }
  NY.subway = [];
  (window.subwayEntrances || []).forEach(function(e){
    var d = nearestEdge(e.x, e.z), yaw = Math.atan2(d[0], d[1]);
    var g = new THREE.Group(); g.position.set(e.x, 0.15, e.z); g.rotation.y = yaw; ext.add(g); NY.target = g;
    var w = 1.9, L = 4.6;
    NY.box(w, 0.02, L, dark, 0, 0.005, 0, 0, { noShadow: true });
    for (var s = 0; s < 6; s++) NY.box(w - 0.1, 0.02, 0.32, NY.M.granite, 0, -0.02 - s * 0.01, L / 2 - 0.4 - s * 0.36, 0, { noShadow: true });
    [-1, 1].forEach(function(sd){
      NY.box(0.05, 1.0, L, rail, sd * w / 2, 0.5, 0);
      NY.box(0.08, 0.06, L + 0.05, rail, sd * w / 2, 1.02, 0);
      for (var k = -L / 2 + 0.3; k < L / 2; k += 0.6) NY.box(0.03, 1.0, 0.03, rail, sd * w / 2, 0.5, k);
    });
    NY.box(w + 0.1, 1.0, 0.05, rail, 0, 0.5, -L / 2);
    NY.cyl(0.035, 0.035, 2.4, rail, -w / 2, 1.2, -L / 2 + 0.05, 8); NY.cyl(0.035, 0.035, 2.4, rail, w / 2, 1.2, -L / 2 + 0.05, 8);
    NY.flush();
    var key = signs[e.station + '|' + e.routes] || signs[e.station];
    if (key){ var sm = new THREE.MeshBasicMaterial({ map: NY.texture('../assets/' + key, true) }); sm.map.repeat.set(1, 1);
      var sg = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 160 / 1024 * 1.6), sm); sg.position.set(0, 2.25, -L / 2 + 0.08); g.add(sg);
      var sb = sg.clone(); sb.rotation.y = Math.PI; sb.position.z = -L / 2 + 0.02; g.add(sb); }
    [-1, 1].forEach(function(sd){ var gm = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), e.entry ? globeOn : globeExit); gm.position.set(sd * w / 2, 2.55, -L / 2 + 0.05); g.add(gm); });
    NY.subway.push(e);
  });
  NY.target = ext;
  var lab = { 'Broad St': [-18.6, 27.8], 'Wall St 2 3': [-4.8, 133.1], 'Wall St 4 5': [-38.5, -86.2] };
  NY.label('Broad St station', 'J Z · entrance (MTA data)', lab['Broad St'][0], 3.2, lab['Broad St'][1], 'transit');
  NY.label('Wall St station', '2 3 · entrance (MTA data)', lab['Wall St 2 3'][0], 3.2, lab['Wall St 2 3'][1], 'transit');
  NY.label('Wall St station', '4 5 · entrance (MTA data)', lab['Wall St 4 5'][0], 3.2, lab['Wall St 4 5'][1], 'transit');

  /* ---------- street lamps: Tripo cast iron post, at about 24 m along the zone's sidewalks ---------- */
  var lampSpots = [];
  for (var lx = -40; lx <= 56; lx += 24){ lampSpots.push([lx, 4.6]); lampSpots.push([lx + 12, 29.5]); }
  wallLine.forEach(function(p, i){ if (i % 1 === 0 && i < wallLine.length - 1){ lampSpots.push([p[0] - 6.0, p[1] + 3]); lampSpots.push([p[0] + 6.0, p[1] + 12]); } });
  NY.lampSpots = lampSpots;
  var bulb = new THREE.MeshStandardMaterial({ color: 0xfff2d8, emissive: 0xffc98a, emissiveIntensity: 0, roughness: 0.2 });
  NY.lampBulb = bulb;
  NY.glb('lamp.glb', function(o){
    var b = new THREE.Box3().setFromObject(o), s = 4.4 / (b.max.y - b.min.y);
    o.traverse(function(m){ if (m.isMesh){ m.castShadow = true; m.material = m.material.clone(); m.material.metalness = 0.6; m.material.roughness = 0.45; } });
    lampSpots.forEach(function(p, i){
      var c = o.clone(); c.scale.setScalar(s); c.position.set(p[0], 0.15 - b.min.y * s, p[1]); c.rotation.y = (i % 2) * Math.PI; ext.add(c);
    });
  });
  /* the glass lanterns' glow is its own small mesh so it can light up at dusk without touching the model's materials */
  lampSpots.forEach(function(p, i){ var gm = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), bulb); gm.position.set(p[0] + (i % 2 ? 0.3 : -0.3) * 0, 4.05, p[1]); ext.add(gm); });
  /* a handful of real point lights near the cameras, so the plaza is lit by the lamps, not only glowing */
  var pl = [];
  [[-10, 4.6], [14, 29.5], [-34, 29.5], [-46.4, -14], [-52, 23]].forEach(function(p){ var l = new THREE.PointLight(0xffc489, 0, 26, 1.6); l.position.set(p[0], 4.0, p[1]); ext.add(l); pl.push(l); });

  /* ---------- floodlights on the temple front (night and dusk) ---------- */
  var floods = [];
  [-14, -5, 5, 14].forEach(function(x){
    var sp = new THREE.SpotLight(0xffe2b8, 0, 70, 0.62, 0.55, 1.2); sp.position.set(x, 0.6, 18); sp.target.position.set(x * 0.6, 22, 2); ext.add(sp, sp.target); floods.push(sp);
  });
  var fill = new THREE.SpotLight(0xfff0d8, 0, 90, 0.75, 0.7, 1.1); fill.position.set(0, 9, 34); fill.target.position.set(0, 30, 0); ext.add(fill, fill.target); floods.push(fill);
  NY.floods = floods;

  /* ---------- the December tree (Tripo), only in December, labelled with its year ---------- */
  var treeG = new THREE.Group(); treeG.position.set(-14, 0.13, 15.5); ext.add(treeG); NY.tree = treeG;
  /* contact shade on the pavers under the tree (Gemini audit) */
  (function(){ var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    var d = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); d.rotation.x = -Math.PI / 2; d.position.y = 0.02; d.renderOrder = 1; treeG.add(d); NY.blobTex = d.material.map; })();
  var treeLights = new THREE.MeshStandardMaterial({ color: 0xfff1c9, emissive: 0xffd18a, emissiveIntensity: 0 });
  NY.treeLights = treeLights;
  NY.treeHeight = 18.0;    /* not in the handoff; about 60 ft from news photographs of recent trees, unverified */
  NY.glb('tree.glb', function(o){
    var b = new THREE.Box3().setFromObject(o), s = NY.treeHeight / (b.max.y - b.min.y), c = b.getCenter(new THREE.Vector3());
    o.scale.setScalar(s); o.position.set(-c.x * s, -b.min.y * s, -c.z * s);
    o.traverse(function(m){ if (m.isMesh){ m.castShadow = m.receiveShadow = true; m.material = m.material.clone(); m.material.roughness = 0.85; m.material.metalness = 0;
      m.material.emissiveMap = m.material.map; m.material.emissive = new THREE.Color(0xffc070); m.material.emissiveIntensity = 0; NY.treeMat = m.material; } });
    treeG.add(o);
  });
  NY.label('NYSE Christmas tree', 'December 2026 mode · lit each December since 1923', -9.5, NY.treeHeight + 1.5, 15.5, 'season');
  NY.updaters.push({ onLight: function(L){
    var month = +(NY.Q.get('month') || 12);
    treeG.visible = month === 12;
    if (NY.treeMat) NY.treeMat.emissiveIntensity = L.lamps * 0.55;
    bulb.emissiveIntensity = L.lamps * 6; globeOn.emissiveIntensity = globeExit.emissiveIntensity = 0.3 + L.lamps * 3;
    pl.forEach(function(l){ l.intensity = L.lamps * 16; });
    floods.forEach(function(f, i){ f.intensity = L.flood * (i === 4 ? 90 : 60); });
  } });

  /* ---------- the flag drape across the middle bays (nights and ceremonies) ---------- */
  (function(){
    var bays = 5, w = bays * S.bay + 0.8, h = w / 1.9, top = S.base + S.colH + 0.8;
    var geo = new THREE.PlaneGeometry(w, h, 40, 30);
    var tex = NY.texture('../assets/flag.svg', true); tex.repeat.set(1, 1); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    var U = { uT: { value: 0 }, uWind: { value: 0.3 } };
    var mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide });
    mat.onBeforeCompile = function(sh){
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uWind;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat hang = (' + (h / 2).toFixed(3) + ' - position.y) / ' + h.toFixed(3) + ';\n' +
          'transformed.z += hang * (0.25 * sin(position.x * 0.9 + uT * 1.3) + uWind * 0.35 * sin(position.x * 0.45 - uT * 2.1 + position.y * 0.3)) + 0.18 * sin(position.x * 2.4);');
    };
    var flag = new THREE.Mesh(geo, mat); flag.position.set(0, top - h / 2, 4.0 - 1.55 + 0.838 + 0.45); flag.castShadow = true;
    NY.temple.add(flag); flag.visible = false;
    NY.flag = flag; NY.flagU = U;
    NY.updaters.push(function(dt, t){ U.uT.value = t; });
  })();
})();
