/* core.js: namespace, ground truth spec, renderer, scene, camera, groups, geometry helpers.
   OWNER: Opus (structure and math). Other modules read from here.

   Scene frame (solved, see app.js "Measure and fit"): origin 40.70611 N, 74.00333 W (handoff centre).
   1 unit = 1 metre. +x along the shoreline, compass bearing 50 deg (NE, toward the Brooklyn Bridge).
   +z toward the river, bearing 140 deg. y up from the street; the East River surface is at BB.WL.
   Footprints, street centrelines, ship hull outlines and pier outlines come from OpenStreetMap (js/osm.data.js). */
(function(){
  "use strict";
  var BB = window.BB = {};
  var errBox = document.getElementById('err');
  BB.fail = function(msg){ if (!errBox) return; errBox.style.display = 'block'; errBox.textContent = msg; };
  window.addEventListener('error', function(e){ BB.fail('Error: ' + (e.message || e.type)); });

  var q = new URLSearchParams(location.search);
  BB.Q = { cam: q.get('cam'), preset: q.get('preset'), shot: q.get('shot') === '1', labels: q.get('labels'), phase: q.get('phase'), ao: q.get('ao'), eggs: q.get('eggs'), dev: q.get('dev') === '1' };
  /* visitors see the place; the survey tools (phases, dimension chips, build notes, labels) live behind ?dev=1 */
  if (BB.Q.dev) document.documentElement.classList.add('dev');
  if (BB.Q.shot) document.documentElement.classList.add('shot');
  /* phone tier (audit fix 9): a touch device with a small screen, or ?tier=lite, gets 1k textures, a 2048 shadow map,
     no GTAO and a 1.25 pixel ratio cap; ?tier=full forces the desktop build anywhere */
  var tierQ = q.get('tier'), small = Math.min(screen.width || 9999, screen.height || 9999) < 820, coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  BB.LITE = tierQ === 'lite' || (tierQ !== 'full' && small && coarse);
  if (BB.LITE) document.documentElement.classList.add('lite');

  var FT = BB.FT = 0.3048;
  /* ============ ground truth (handoff section 4), feet converted to metres ============ */
  BB.SPEC = {
    WL: -2.2,                                   /* river surface below the street (bulkhead freeboard, estimated) */
    SOUTH_W: 75 * FT,                           /* South Street historic width 75 ft */
    SOUTH_STRIP: 18 * FT,                       /* pedestrian strip, northwest side, Beekman to John */
    ESPLANADE: 35 * FT,                         /* 2006 plan, proportion only */
    PIER16_L: 640 * FT, PIER16_W: 145 * FT, PIER16_SQFT: 146025,
    PIER15_L: [400 * FT, 500 * FT], PIER15_W: 100 * FT,
    PIER17_STOREYS: 4, PIER17_MAIN_ROOF: 62 * FT + 4 * 0.0254, PIER17_ROOF_MAX: 77 * FT + 1 * 0.0254, PIER17_MECH: 79 * FT + 4 * 0.0254,
    PIER17_ROOFTOP_SQFT: [60000, 65000], PIER17_OUT: 300 * FT,
    ROW_LOTS: 12, ROW_RIDGE: [50 * FT, 60 * FT],
    LIGHTHOUSE_H: 60 * FT,
    TIN_SQFT: [58000, 60000], TIN_MOVED: 32 * FT,
    WAVERTREE: { sparred: 325 * FT, deck: 263 * FT, beam: 40.2 * FT, rig: 167 * FT },
    AMBROSE:   { len: 135 * FT + 5 * 0.0254, beam: 29 * FT, rig: 67 * FT },
    PIONEER:   { len: 102 * FT, deck: 65 * FT, beam: 21.5 * FT, rig: 76.6 * FT },
    DECKER:    { len: 52 * FT, beam: 15 * FT },
    PERSON_H: 1.67
  };
  BB.WL = BB.SPEC.WL;

  /* ============ renderer / scene / camera ============ */
  var canvas = BB.canvas = document.getElementById('view');
  var renderer = BB.renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, preserveDrawingBuffer: BB.Q.shot, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, BB.LITE ? 1.25 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  /* Khronos Neutral keeps Evil Eye Blue blue and dusk haze out of mustard; ?tm=aces brings back the old look to compare (audit 2026-12-19) */
  var tmQ = new URLSearchParams(location.search).get('tm');
  BB.TM = tmQ === 'aces' ? THREE.ACESFilmicToneMapping : tmQ === 'agx' ? THREE.AgXToneMapping : THREE.NeutralToneMapping;
  BB.TM_GAIN = { aces: 1.0, agx: 1.35 }[tmQ] || 1.1;
  renderer.toneMapping = BB.TM;

  var scene = BB.scene = new THREE.Scene();
  var camera = BB.camera = new THREE.PerspectiveCamera(55, 2, 0.25, 9000);
  var controls = BB.controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.minDistance = 2;
  controls.maxDistance = 2600;
  controls.autoRotate = false;
  controls.autoRotateSpeed = 0.35;

  /* groups: Opus builds structure, Neon dresses surface; app.js shows them in this order in phase 04 */
  BB.G = {
    ground: new THREE.Group(), city: new THREE.Group(), row: new THREE.Group(), piers: new THREE.Group(),
    ships: new THREE.Group(), life: new THREE.Group(), deck: new THREE.Group(), water: new THREE.Group(), capture: new THREE.Group()
  };
  for (var k in BB.G){ BB.G[k].name = k; scene.add(BB.G[k]); }
  BB.updaters = [];
  BB.pending = 0;

  /* ============ deterministic random ============ */
  var seed = 1234567;
  BB.rand = function(){ seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  BB.hash = function(a, b){ var h = Math.sin(a * 127.1 + (b || 0) * 311.7) * 43758.5453; return h - Math.floor(h); };

  /* ============ geometry: metre UVs, a merge batcher ============ */
  /* box with UVs in metres on every face (u along the face's horizontal, v up), so a texture with repeat 1/T tiles every T m */
  BB.boxGeo = function(w, h, d){
    var g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
    var dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (var f = 0; f < 6; f++) for (var i = 0; i < 4; i++){ var j = f * 4 + i; uv.setXY(j, uv.getX(j) * dims[f][0], uv.getY(j) * dims[f][1]); }
    return g;
  };
  /* batch: geometries are transformed into world space and merged per (material, group) at flush time */
  var bins = {}, binOrder = [];
  BB.put = function(mat, geo, m4, group, opt){
    opt = opt || {};
    var key = mat.uuid + '|' + (group || BB.G.city).name + '|' + (opt.noShadow ? 0 : 1);
    var bin = bins[key];
    if (!bin){ bin = bins[key] = { mat: mat, group: group || BB.G.city, geos: [], shadow: !opt.noShadow, recv: opt.recv !== false }; binOrder.push(key); }
    var g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes.uv){ g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); }
    if (!g.attributes.normal) g.computeVertexNormals();
    for (var a in g.attributes) if (a !== 'position' && a !== 'normal' && a !== 'uv') g.deleteAttribute(a);
    if (m4) g.applyMatrix4(m4);
    bin.geos.push(g);
  };
  var M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), S4 = new THREE.Vector3(), P4 = new THREE.Vector3(), E4 = new THREE.Euler();
  BB.mat4 = function(x, y, z, ry, rx, rz, sx, sy, sz){
    E4.set(rx || 0, ry || 0, rz || 0, 'YXZ'); Q4.setFromEuler(E4);
    return new THREE.Matrix4().compose(P4.set(x, y, z), Q4, S4.set(sx || 1, sy == null ? (sx || 1) : sy, sz == null ? (sx || 1) : sz));
  };
  BB.boxAt = function(mat, w, h, d, x, y, z, ry, group, opt){ BB.put(mat, BB.boxGeo(w, h, d), BB.mat4(x, y, z, ry || 0), group, opt); };
  BB.flush = function(){
    binOrder.forEach(function(key){
      var bin = bins[key]; if (!bin.geos.length) return;
      var CH = 60000, cur = [], cnt = 0;   /* split very large bins so frustum culling still helps */
      function emit(){
        if (!cur.length) return;
        var g = THREE.BufferGeometryUtils.mergeGeometries(cur, false); cur.forEach(function(x){ x.dispose(); });
        g.computeBoundingSphere(); g.computeBoundingBox();
        var m = new THREE.Mesh(g, bin.mat); m.castShadow = bin.shadow; m.receiveShadow = bin.recv; m.matrixAutoUpdate = false;
        bin.group.add(m); cur = []; cnt = 0;
      }
      bin.geos.forEach(function(g){ cur.push(g); cnt += g.attributes.position.count; if (cnt > CH * 3) emit(); });
      emit(); bin.geos = [];
    });
    bins = {}; binOrder = [];
  };

  /* polygon helpers (footprints are [[x,z],...]) */
  BB.polyArea = function(P){ var a = 0; for (var i = 0; i < P.length; i++){ var j = (i + 1) % P.length; a += P[i][0] * P[j][1] - P[j][0] * P[i][1]; } return a / 2; };
  BB.centroid = function(P){ var x = 0, z = 0; P.forEach(function(p){ x += p[0]; z += p[1]; }); return [x / P.length, z / P.length]; };
  BB.inPoly = function(x, z, P){
    var c = false; for (var i = 0, j = P.length - 1; i < P.length; j = i++){
      if (((P[i][1] > z) !== (P[j][1] > z)) && (x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1] + 1e-9) + P[i][0])) c = !c;
    } return c;
  };
  /* extruded prism from a footprint, walls with metre UVs (u along the perimeter), optional cap */
  BB.prismGeo = function(P, y0, y1, cap){
    if (BB.polyArea(P) > 0) P = P.slice().reverse();   /* walls outward: clockwise in x/z seen from above */
    var pos = [], nor = [], uv = [], run = 0;
    for (var i = 0; i < P.length; i++){
      var a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 1e-3) continue;
      var nx = -dz / L, nz = dx / L;   /* outward (checked against a footprint: x/z winding is left handed here) */
      pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1]);
      for (var k = 0; k < 6; k++) nor.push(nx, 0, nz);
      uv.push(run, y0, run + L, y0, run + L, y1, run, y0, run + L, y1, run, y1);
      run += L;
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (!cap) return g;
    var c = BB.capGeo(P, y1);
    return THREE.BufferGeometryUtils.mergeGeometries([g, c.toNonIndexed()], false);
  };
  BB.capGeo = function(P, y, down){
    var sh = new THREE.Shape(P.map(function(p){ return new THREE.Vector2(p[0], -p[1]); }));
    var g = new THREE.ShapeGeometry(sh);
    g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
    var uv = g.attributes.uv, ps = g.attributes.position;
    for (var i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i), ps.getZ(i));
    if (down){ g.scale(1, -1, 1); g.translate(0, 2 * y, 0); var ix = g.index.array; for (var t = 0; t < ix.length; t += 3){ var s = ix[t]; ix[t] = ix[t + 2]; ix[t + 2] = s; } g.computeVertexNormals(); }
    return g;
  };
  /* a tube along points, used for rope, rails, rigging */
  BB.tubeGeo = function(pts, r, seg, rad){
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg || Math.max(2, pts.length * 4), r, rad || 5, false);
  };
  BB.lineTube = function(a, b, r, rad){
    var d = new THREE.Vector3().subVectors(b, a), L = d.length();
    var g = new THREE.CylinderGeometry(r, r, L, rad || 5, 1, true);
    g.translate(0, L / 2, 0);
    var m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    m.setPosition(a); g.applyMatrix4(m); return g;
  };
})();
