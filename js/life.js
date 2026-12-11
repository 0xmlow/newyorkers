/* life.js: traffic on the FDR Drive and South Street, parked cars in the 250 Water Street lot, people on the streets
   and piers. OWNER: Neon. Counts follow the hour (BB.clock) and are procedural: no counts are claimed as measured.
   Cars: five body types (sedan, SUV, yellow cab, van, box truck), each one InstancedMesh per part (paint, glass, tyres,
   head and tail lamps), so the whole fleet is about 25 draw calls. Lamps glow after dark. */
(function(){
  "use strict";
  var BB = window.BB, THREE = window.THREE, G = BB.G, M = BB.MAT;
  var V = function(x, y, z){ return new THREE.Vector3(x, y, z); };

  /* ---------- car bodies, built along +x (nose), wheels on y = 0 ---------- */
  function rbox(w, h, d, r, x, y, z){ var g = new THREE.RoundedBoxGeometry(w, h, d, 3, r); g.translate(x, y, z); return g; }
  function merge(a){ return THREE.BufferGeometryUtils.mergeGeometries(a.map(function(g){ g = g.index ? g.toNonIndexed() : g; ['uv1', 'uv2'].forEach(function(k){ if (g.attributes[k]) g.deleteAttribute(k); }); return g; }), false); }
  function wheels(L, W, r, xs){ var out = []; xs.forEach(function(x){ [1, -1].forEach(function(s){ var g = new THREE.CylinderGeometry(r, r, 0.24, 16); g.rotateX(Math.PI / 2); g.translate(x, r, s * (W / 2 - 0.12)); out.push(g); }); }); return merge(out); }
  function lamps(L, W, y, front){ var out = []; [1, -1].forEach(function(s){ var g = new THREE.BoxGeometry(0.06, 0.14, 0.32); g.translate(front ? L / 2 + 0.01 : -L / 2 - 0.01, y, s * (W / 2 - 0.3)); out.push(g); }); return merge(out); }
  var TYPES = [
    { n: 'sedan', L: 4.8, W: 1.85, w: 0.33, body: function(L, W){ return merge([rbox(L, 0.7, W, 0.18, 0, 0.62, 0), rbox(L * 0.52, 0.55, W - 0.12, 0.16, -0.25, 1.17, 0)]); }, glass: function(L, W){ return rbox(L * 0.5, 0.42, W - 0.08, 0.12, -0.25, 1.18, 0); }, lampY: 0.75, axles: [1.45, -1.45] },
    { n: 'suv', L: 4.9, W: 1.95, w: 0.38, body: function(L, W){ return merge([rbox(L, 0.95, W, 0.2, 0, 0.82, 0), rbox(L * 0.7, 0.65, W - 0.1, 0.16, -0.4, 1.55, 0)]); }, glass: function(L, W){ return rbox(L * 0.68, 0.5, W - 0.06, 0.12, -0.4, 1.57, 0); }, lampY: 0.95, axles: [1.5, -1.5] },
    { n: 'cab', L: 4.9, W: 1.9, w: 0.34, body: function(L, W){ return merge([rbox(L, 0.75, W, 0.18, 0, 0.64, 0), rbox(L * 0.55, 0.58, W - 0.12, 0.16, -0.2, 1.22, 0), rbox(0.6, 0.22, 0.28, 0.05, -0.2, 1.62, 0)]); }, glass: function(L, W){ return rbox(L * 0.53, 0.44, W - 0.08, 0.12, -0.2, 1.23, 0); }, lampY: 0.78, axles: [1.5, -1.5], paint: 0xf2b705 },
    { n: 'van', L: 5.6, W: 2.0, w: 0.36, body: function(L, W){ return merge([rbox(L, 1.9, W, 0.2, -0.2, 1.3, 0), rbox(0.9, 0.9, W - 0.05, 0.2, L / 2 - 0.3, 0.8, 0)]); }, glass: function(L, W){ return rbox(0.5, 0.6, W - 0.02, 0.1, L / 2 - 0.62, 1.75, 0); }, lampY: 0.9, axles: [1.9, -1.8], paint: 0xe8e8e8 },
    { n: 'truck', L: 7.6, W: 2.4, w: 0.48, body: function(L, W){ return merge([rbox(5.2, 2.7, W, 0.1, -1.1, 2.0, 0), rbox(2.0, 2.2, W - 0.1, 0.2, L / 2 - 1.0, 1.5, 0)]); }, glass: function(L, W){ return rbox(0.4, 0.8, W - 0.08, 0.1, L / 2 - 0.15, 2.0, 0); }, lampY: 1.0, axles: [2.6, -2.2, -3.2], paint: 0xdedcd6 }
  ];
  var MAXI = 70;
  var paint = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.55, envMapIntensity: 1.2 }); paint.defines = { BB_NOSNOW: '' };
  var glassM = new THREE.MeshStandardMaterial({ color: 0x0b0e12, roughness: 0.05, metalness: 0.9, envMapIntensity: 1.4 });
  var head = new THREE.MeshStandardMaterial({ color: 0xdddddd, emissive: 0xfff2d8, emissiveIntensity: 0.3, roughness: 0.2 });
  var tail = new THREE.MeshStandardMaterial({ color: 0x551010, emissive: 0xff1a0a, emissiveIntensity: 0.4, roughness: 0.3 });
  TYPES.forEach(function(T){
    var parts = [[T.body(T.L, T.W), paint], [T.glass(T.L, T.W), glassM], [wheels(T.L, T.W, T.w, T.axles), M.rubber], [lamps(T.L, T.W, T.lampY, true), head], [lamps(T.L, T.W, T.lampY, false), tail]];
    T.inst = parts.map(function(p, k){
      var im = new THREE.InstancedMesh(p[0], p[1], MAXI); im.count = 0; im.castShadow = k < 3; im.receiveShadow = true; im.frustumCulled = false;
      if (k === 0) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXI * 3), 3);
      G.life.add(im); return im;
    });
  });
  var PAINTS = [0x15171a, 0xe8e8e6, 0x8a9096, 0x2a3442, 0x5a1a1a, 0xb8bcc0, 0x303a30, 0x1a2a4a, 0x6a6a66, 0xd8d4c8];

  /* ---------- lanes: the FDR carriageways in their OSM way direction, South Street both ways ---------- */
  function lane(P, off, y){
    var pts = [], acc = [0];
    for (var i = 0; i < P.length; i++){
      var a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      pts.push([P[i][0] - dz / l * off, P[i][1] + dx / l * off]);
      if (i) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    return { pts: pts, acc: acc, len: acc[acc.length - 1], y: y };
  }
  function at(Ln, s, out){
    s = ((s % Ln.len) + Ln.len) % Ln.len;
    var i = 1; while (i < Ln.acc.length - 1 && Ln.acc[i] < s) i++;
    var a = Ln.pts[i - 1], b = Ln.pts[i], seg = (Ln.acc[i] - Ln.acc[i - 1]) || 1, u = (s - Ln.acc[i - 1]) / seg;
    out.x = a[0] + (b[0] - a[0]) * u; out.z = a[1] + (b[1] - a[1]) * u; out.yaw = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    return out;
  }
  var lanes = [];
  (BB.fdr || []).forEach(function(P){ [-3.4, 0, 3.4].forEach(function(o, k){ lanes.push(Object.assign(lane(P, o, BB.FDR_Y), { v: 17 + k * 2, kind: 'fdr' })); }); });
  BB.roads.filter(function(R){ return R.r.n === 'South Street' && !R.ped; }).forEach(function(R){
    var P = R.r.p; if (P.length < 2) return;
    lanes.push(Object.assign(lane(P, R.off - 2.2, 0), { v: 9, kind: 'south' }));
    lanes.push(Object.assign(lane(P.slice().reverse(), -R.off - 2.2, 0), { v: 9, kind: 'south' }));
  });
  lanes = lanes.filter(function(L){ return L.len > 40; });
  var cars = [];
  lanes.forEach(function(Ln, li){
    var n = Math.round(Ln.len / (Ln.kind === 'fdr' ? 34 : 60));
    for (var i = 0; i < n; i++){
      var r = BB.hash(li * 31 + i, 4), t = r < 0.5 ? 0 : r < 0.72 ? 1 : r < 0.86 ? 2 : r < 0.95 ? 3 : 4;
      cars.push({ ln: Ln, s: (i + BB.hash(li, i) * 0.6) * Ln.len / n, v: Ln.v * (0.85 + BB.hash(i, li) * 0.3), t: t, c: TYPES[t].paint || PAINTS[Math.floor(BB.hash(i * 7, li) * PAINTS.length)], gate: BB.hash(i * 3, li + 9) });
    }
  });
  /* parked cars in the 250 Water Street lot: a weekday in December, about two thirds full */
  var parked = [];
  (BB.parkingBays || []).forEach(function(b, i){ if (BB.hash(i, 77) < 0.66) parked.push({ x: b[0], z: b[1], yaw: b[2] + (BB.hash(i, 5) - 0.5) * 0.05, t: BB.hash(i, 8) < 0.6 ? 0 : 1, c: PAINTS[Math.floor(BB.hash(i, 9) * PAINTS.length)] }); });

  var dm = new THREE.Object3D(), tmp = {}, col = new THREE.Color(), share = 1;
  function draw(t){
    TYPES.forEach(function(T){ T.inst.forEach(function(im){ im.count = 0; }); });
    function put(T, x, y, z, yaw, c){
      if (T.inst[0].count >= MAXI) return;
      dm.position.set(x, y, z); dm.rotation.set(0, yaw, 0); dm.updateMatrix();
      var k = T.inst[0].count;
      T.inst.forEach(function(im){ im.setMatrixAt(k, dm.matrix); im.count = k + 1; });
      col.set(c); T.inst[0].setColorAt(k, col);
    }
    cars.forEach(function(c){ if (c.gate > share) return; at(c.ln, c.s + c.v * t, tmp); put(TYPES[c.t], tmp.x, c.ln.y, tmp.z, tmp.yaw, c.c); });
    parked.forEach(function(p){ put(TYPES[p.t], p.x, 0.02, p.z, p.yaw, p.c); });
    TYPES.forEach(function(T){ T.inst.forEach(function(im){ im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }); });
  }
  var prevLight = BB.onLight;
  BB.onLight = function(p){
    if (prevLight) prevLight(p);
    var dark = Math.max(0, Math.min(1, (1.4 - p.sunI) / 1.4));
    head.emissiveIntensity = 0.3 + dark * 7; tail.emissiveIntensity = 0.4 + dark * 4;
    var hr = BB.clock ? BB.clock.hour : 13;
    share = hr < 5 ? 0.25 : hr < 7 ? 0.55 : hr < 20 ? 1 : hr < 23 ? 0.7 : 0.4;
  };

  /* ---------- people: on the pedestrian streets, the esplanade and Pier 16 ---------- */
  var paths = [];
  BB.roads.forEach(function(R){ if (R.ped){ var c = R.r.p[0]; if (Math.hypot(c[0] - 20, c[1] + 60) < 240) paths.push({ pts: R.r.p, hw: R.hw - 1.2 }); } });
  paths.push({ pts: [[-150, 33], [-40, 33], [30, 34], [130, 36]], hw: 3 });
  paths.push({ pts: [[-20, 42], [-20, 120], [-22, 185]], hw: 4 });
  paths.push({ pts: [[35, 88], [35, 200], [125, 200], [125, 92]], hw: 1.5 });
  paths = paths.map(function(p){ return Object.assign(lane(p.pts, 0, 0), { hw: p.hw }); }).filter(function(p){ return p.len > 8; });
  var people = [], NP = 170;
  for (var i = 0; i < NP; i++){
    var pth = paths[Math.floor(BB.hash(i, 21) * paths.length)];
    people.push({ path: pth, s0: BB.hash(i, 22) * pth.len, v: 1.25 + BB.hash(i, 23) * 0.3, dir: BB.hash(i, 24) < 0.5 ? 1 : -1, off: (BB.hash(i, 25) * 2 - 1) * pth.hw, ph: BB.hash(i, 26), stand: BB.hash(i, 27) < 0.12, gate: BB.hash(i, 28), px: 0, py: 0, pz: 0 });
  }
  var shown = [], pshare = 1;
  function walk(t){
    var hr = BB.clock ? BB.clock.hour : 13;
    pshare = hr < 6 ? 0.1 : hr < 8 ? 0.35 : hr < 11 ? 0.6 : hr < 20 ? 1 : hr < 23 ? 0.6 : 0.25;
    shown.length = 0;
    for (var i = 0; i < people.length; i++){
      var p = people[i]; if (p.gate > pshare) continue;
      var s = p.s0 + (p.stand ? 0 : p.dir * p.v * t), P = p.path, len = P.len;
      var m = ((s % (2 * len)) + 2 * len) % (2 * len), back = m > len; s = back ? 2 * len - m : m;
      at(P, s, tmp);
      var d = (back ? -1 : 1) * p.dir;
      var nx = Math.sin(tmp.yaw), nz = Math.cos(tmp.yaw);   /* left normal of the path */
      p.px = tmp.x + nx * p.off; p.pz = tmp.z + nz * p.off; p.py = 0.03;
      var fx = Math.cos(-tmp.yaw) * d, fz = Math.sin(-tmp.yaw) * d;
      p.yaw = p.stand ? p.ph * 6.28 : Math.atan2(fx, fz);
      shown.push(p);
    }
    BB._peopleN = shown.length;
    if (BB.walkerDraw) BB.walkerDraw(shown, shown.length, p_t(t));
  }
  function p_t(t){ return t; }
  var t0 = performance.now();
  BB.updaters.push(function(t){ var tt = BB.Q.shot ? 30 : t; draw(tt); walk(tt); });
  BB.traffic = { cars: cars, people: people, lanes: lanes };
})();
