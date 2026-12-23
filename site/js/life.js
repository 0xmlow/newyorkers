/* life.js: traffic on the FDR Drive and South Street, parked cars in the 250 Water Street lot, people on the streets
   and piers. OWNER: Neon. Counts follow the hour (BB.clock) and are procedural: no counts are claimed as measured.
   Cars: five body types (sedan, SUV, yellow cab, van, box truck), each one InstancedMesh per part (paint, glass, tyres,
   head and tail lamps), so the whole fleet is about 25 draw calls. Lamps glow after dark. */
(function(){
  "use strict";
  var BB = window.BB, THREE = window.THREE, G = BB.G, M = BB.MAT;
  var V = function(x, y, z){ return new THREE.Vector3(x, y, z); };

  /* ---------- car bodies, built along +x (nose), wheels on y = 0 ----------
     Audit fix 5: the old cars were two rounded boxes. Each body is now its side profile (from typical 2020s dimensions
     for the class: sedan, compact SUV, NYC hybrid cab, panel van, box truck) with real wheel arches cut in, Chaikin
     smoothed, extruded across the width with bevelled shoulders, and its greenhouse tapered inward above the belt line
     (tumblehome). Glass is the window outline extruded a hair proud of the body, so windshield and side lights read.
     Wheels are lathed tyres with alloy faces. Generic shapes: no make or badge is modelled. */
  function merge(a){ return THREE.BufferGeometryUtils.mergeGeometries(a.map(function(g){ g = g.index ? g.toNonIndexed() : g; ['uv1', 'uv2', 'color'].forEach(function(k){ if (g.attributes[k]) g.deleteAttribute(k); }); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }), false); }
  function chaikin(P, it){ for (var k = 0; k < it; k++){ var Q = []; for (var i = 0; i < P.length; i++){ var a = P[i], b = P[(i + 1) % P.length]; Q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } P = Q; } return P; }
  function lerpP(a, b, t){ return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  function offsetPoly(P, d){
    var n = P.length, out = [], ar = 0; for (var i = 0; i < n; i++){ var p = P[i], q = P[(i + 1) % n]; ar += p[0] * q[1] - q[0] * p[1]; }
    var sg = ar > 0 ? 1 : -1;
    for (i = 0; i < n; i++){
      var A = P[(i + n - 1) % n], B = P[i], C = P[(i + 1) % n];
      var e1 = [B[0] - A[0], B[1] - A[1]], e2 = [C[0] - B[0], C[1] - B[1]], l1 = Math.hypot(e1[0], e1[1]) || 1, l2 = Math.hypot(e2[0], e2[1]) || 1;
      var n1 = [e1[1] / l1 * sg, -e1[0] / l1 * sg], n2 = [e2[1] / l2 * sg, -e2[0] / l2 * sg], m = [n1[0] + n2[0], n1[1] + n2[1]], ml = Math.hypot(m[0], m[1]) || 1;
      var k2 = d / Math.max(0.3, (m[0] * n1[0] + m[1] * n1[1]) / ml);
      out.push([B[0] + m[0] / ml * k2, B[1] + m[1] / ml * k2]);
    }
    return out;
  }
  /* profile with arches: bottom run from the nose back, an arch over each axle, then the upper outline rear to front */
  function profile(T){
    var P = [[T.L / 2 - 0.05, T.clr]];
    T.axles.slice().sort(function(a, b){ return b - a; }).forEach(function(ax){
      var R = T.w + 0.07, cy = T.w;
      P.push([ax + R, T.clr]);
      for (var k = 0; k <= 8; k++){ var an = k / 8 * Math.PI; P.push([ax + Math.cos(an) * R, cy + Math.sin(an) * R]); }
      P.push([ax - R, T.clr]);
    });
    P.push([-T.L / 2 + 0.05, T.clr]);
    return P.concat(T.top);
  }
  function tumble(g, T, scale){
    var p = g.attributes.position;
    for (var i = 0; i < p.count; i++){
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      var f = 1 - Math.pow(Math.min(1, Math.abs(x) / (T.L / 2)), 6) * 0.1;   /* plan view: ends rounded */
      if (y > T.belt) f *= 1 - T.tumble * Math.min(1, (y - T.belt) / (T.roof - T.belt));
      p.setZ(i, z * f * (scale || 1));
    }
    g.computeVertexNormals(); return g;
  }
  function bodyGeo(T){
    var P = chaikin(profile(T), 3), W = T.W, bt = 0.09;
    var g = new THREE.ExtrudeGeometry(new THREE.Shape(P.map(function(p){ return new THREE.Vector2(p[0], p[1]); })), { depth: W - 2 * bt, bevelEnabled: true, bevelThickness: bt, bevelSize: 0.05, bevelOffset: -0.05, bevelSegments: 6, curveSegments: 8 });   /* audit 2: rounder shoulders, no wedge */
    g.translate(0, 0, -(W - 2 * bt) / 2);
    var parts = [tumble(g, T)];
    /* mirrors on the doors at the A pillar foot */
    [1, -1].forEach(function(sd){ var m = new THREE.BoxGeometry(0.2, 0.12, 0.16); m.translate(T.mir[0], T.mir[1], sd * (W / 2 + 0.07)); parts.push(m); });
    if (T.extra) parts = parts.concat(T.extra(T));
    return merge(parts);
  }
  function glassGeo(T){
    var G2 = offsetPoly(T.glass, 0.014);
    var g = new THREE.ExtrudeGeometry(new THREE.Shape(G2.map(function(p){ return new THREE.Vector2(p[0], p[1]); })), { depth: T.W + 0.012, bevelEnabled: false, curveSegments: 2 });
    g.translate(0, 0, -(T.W + 0.012) / 2);
    tumble(g, T);
    var parts = [g];
    /* B pillar: a painted gap is cheaper as a dark strip */
    return merge(parts);
  }
  function pillarGeo(T){
    var out = [];
    (T.pillars || []).forEach(function(x){ [1, -1].forEach(function(sd){ var h = T.roof - T.belt - 0.06, b = new THREE.BoxGeometry(0.09, h, 0.02); b.translate(x, T.belt + h / 2, 0); tumble(b, T); b.translate(0, 0, sd * (T.W / 2 + 0.012) * (1 - T.tumble * 0.5)); out.push(b); }); });
    var gr = new THREE.BoxGeometry(0.04, T.grille[1], T.grille[2]); gr.translate(T.L / 2 - 0.02, T.grille[0], 0); out.push(gr);
    [1, -1].forEach(function(sd){ var pl = new THREE.BoxGeometry(0.03, 0.12, 0.36); pl.translate(-T.L / 2 + 0.03, T.clr + 0.32, 0); if (sd > 0) out.push(pl); });
    return merge(out);
  }
  function tyres(T){
    var prof = [], r = T.w, wd = T.tyreW;
    for (var k = 0; k <= 10; k++){ var an = -Math.PI / 2 + k / 10 * Math.PI; prof.push(new THREE.Vector2(r - 0.05 + Math.cos(an) * 0.05, Math.sin(an) * wd / 2)); }
    prof.unshift(new THREE.Vector2(r * 0.66, -wd / 2)); prof.push(new THREE.Vector2(r * 0.66, wd / 2));
    var out = [];
    T.axles.forEach(function(x){ [1, -1].forEach(function(s){ var g = new THREE.LatheGeometry(prof, 20); g.rotateX(Math.PI / 2); g.translate(x, r, s * (T.W / 2 - wd / 2 - 0.02)); out.push(g); }); });
    return merge(out);
  }
  function rims(T){
    var out = [], r = T.w * 0.64;
    T.axles.forEach(function(x){ [1, -1].forEach(function(s){
      var d = new THREE.CylinderGeometry(r, r * 0.92, 0.05, 18); d.rotateX(Math.PI / 2); d.translate(x, T.w, s * (T.W / 2 - 0.035)); out.push(d);
      var hub = new THREE.CylinderGeometry(r * 0.28, r * 0.3, 0.07, 10); hub.rotateX(Math.PI / 2); hub.translate(x, T.w, s * (T.W / 2 - 0.02)); out.push(hub);
    }); });
    return merge(out);
  }
  function lamps(T, front){
    var out = [];
    [1, -1].forEach(function(s){ var g = new THREE.BoxGeometry(0.1, front ? 0.1 : 0.14, front ? 0.42 : 0.36); g.translate(front ? T.L / 2 - 0.06 : -T.L / 2 + 0.05, front ? T.headY : T.tailY, s * (T.W / 2 - (front ? 0.3 : 0.26))); out.push(g); });
    return merge(out);
  }
  function sedanTop(L){ var h = L / 2; return [[-h + 0.02, 0.62], [-h + 0.06, 0.98], [-1.78, 1.03], [-0.98, 1.43], [0.22, 1.42], [1.06, 0.98], [h - 0.12, 0.82], [h - 0.02, 0.56]]; }
  var TYPES = [
    { n: 'sedan', L: 4.85, W: 1.84, w: 0.33, tyreW: 0.22, clr: 0.3, belt: 1.0, roof: 1.43, tumble: 0.16, axles: [1.42, -1.42], mir: [0.95, 1.06],
      top: sedanTop(4.85), glass: [[1.0, 1.01], [0.31, 1.375], [-1.07, 1.385], [-1.7, 1.07]], pillars: [-0.25], grille: [0.62, 0.2, 0.9], headY: 0.78, tailY: 0.86 },
    { n: 'suv', L: 4.7, W: 1.88, w: 0.37, tyreW: 0.24, clr: 0.38, belt: 1.12, roof: 1.72, tumble: 0.12, axles: [1.36, -1.36], mir: [1.08, 1.2],
      top: [[-2.33, 0.7], [-2.35, 1.12], [-2.25, 1.68], [-1.6, 1.73], [0.55, 1.72], [1.25, 1.14], [2.25, 1.02], [2.35, 0.62]],
      glass: [[1.2, 1.15], [0.6, 1.68], [-1.62, 1.69], [-2.24, 1.64], [-2.3, 1.16]], pillars: [-0.25, -1.5], grille: [0.78, 0.3, 1.0], headY: 0.98, tailY: 1.18 },
    { n: 'cab', L: 4.88, W: 1.84, w: 0.33, tyreW: 0.22, clr: 0.3, belt: 1.0, roof: 1.43, tumble: 0.16, axles: [1.42, -1.42], mir: [0.95, 1.06],
      top: sedanTop(4.88), glass: [[1.0, 1.01], [0.31, 1.375], [-1.07, 1.385], [-1.7, 1.07]], pillars: [-0.25], grille: [0.62, 0.2, 0.9], headY: 0.78, tailY: 0.86, paint: 0xf2c200,
      extra: function(T){ var s = new THREE.BoxGeometry(0.34, 0.16, 0.9); s.translate(-0.35, 1.5, 0); return [s]; } },
    { n: 'van', L: 5.5, W: 2.0, w: 0.36, tyreW: 0.23, clr: 0.36, belt: 1.25, roof: 2.3, tumble: 0.05, axles: [1.75, -1.75], mir: [1.65, 1.4],
      top: [[-2.73, 0.55], [-2.75, 2.25], [-2.6, 2.32], [1.45, 2.3], [2.0, 1.28], [2.62, 1.06], [2.72, 0.6]],
      glass: [[1.97, 1.3], [1.49, 2.22], [0.85, 2.22], [0.85, 1.3]], pillars: [], grille: [0.85, 0.35, 1.2], headY: 1.0, tailY: 1.1, paint: 0xe8e8e8 },
    { n: 'truck', L: 7.6, W: 2.35, w: 0.48, tyreW: 0.28, clr: 0.5, belt: 1.75, roof: 2.6, tumble: 0.04, axles: [2.6, -2.2, -3.1], mir: [3.0, 2.0],
      top: [[-3.75, 0.9], [-3.78, 1.1], [1.6, 1.1], [1.62, 2.6], [2.7, 2.62], [3.4, 1.8], [3.75, 1.4], [3.78, 0.85]],
      glass: [[3.37, 1.82], [2.75, 2.56], [2.05, 2.56], [2.05, 1.8]], pillars: [], grille: [1.25, 0.45, 1.4], headY: 1.15, tailY: 1.1, paint: 0xdedcd6,
      extra: function(T){ var b = new THREE.RoundedBoxGeometry(5.3, 2.8, T.W + 0.05, 2, 0.06); b.translate(-1.1, 2.45, 0); return [b]; } }
  ];
  var MAXI = 70;
  var paint = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.3 }); paint.defines = { BB_NOSNOW: '' };
  var glassM = new THREE.MeshStandardMaterial({ color: 0x080a0d, roughness: 0.04, metalness: 0.9, envMapIntensity: 1.5 });
  var trimM = new THREE.MeshStandardMaterial({ color: 0x0c0d0e, roughness: 0.5, metalness: 0.2 });
  var rimM = new THREE.MeshStandardMaterial({ color: 0x9da2a8, roughness: 0.3, metalness: 1 });
  var head = new THREE.MeshStandardMaterial({ color: 0xdddddd, emissive: 0xfff2d8, emissiveIntensity: 0.3, roughness: 0.2 });
  var tail = new THREE.MeshStandardMaterial({ color: 0x551010, emissive: 0xff1a0a, emissiveIntensity: 0.4, roughness: 0.3 });
  TYPES.forEach(function(T){
    var parts = [[bodyGeo(T), paint], [glassGeo(T), glassM], [tyres(T), M.rubber], [rims(T), rimM], [pillarGeo(T), trimM], [lamps(T, true), head], [lamps(T, false), tail]];
    T.inst = parts.map(function(p, k){
      var im = new THREE.InstancedMesh(p[0], p[1], MAXI); im.count = 0; im.castShadow = BB.LITE ? k === 0 : k < 3; im.receiveShadow = true; im.frustumCulled = false;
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
