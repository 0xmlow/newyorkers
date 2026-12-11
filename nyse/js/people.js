/* people.js: New Yorkers on Broad Street and Wall Street.
   OWNER: Neon (figures), Opus (routes and counts).

   Figures: the eight rigged Tripo pedestrians from the Brooklyn Bridge build (data/walkers.data.js, winter coats, walk
   clip), scaled to an average 1.67 m. Near the camera each person is a skinned clone playing the walk at its own pace;
   further away an instanced mid stride mesh. Routes run along the sidewalks and the plaza; tourists wander slowly near
   Federal Hall's steps and the small bronze on Broad Street.
   Count follows the market clock (market.js sets NY.crowdTarget): high at the bells, office lunch, thin at night and at
   weekends, never a constant crowd. The counts are judgement, not a pedestrian survey: the build notes say so. */
(function(){
  'use strict';
  var NY = window.NY, THREE = window.THREE, data = window.BB_WALKERS;
  if (!data || !THREE.GLTFLoader || NY.Q.get('people') === '0') return;
  var MAXP = NY.mobile ? 160 : 320, NEAR_PER = NY.mobile ? 3 : 6, NEAR_R = 70;
  var loader = new THREE.GLTFLoader(), types = [], ready = false;
  var G = NY.G.people;
  NY.pending++;
  function b64(s){ var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
  function parse(s){ return new Promise(function(res, rej){ loader.parse(b64(s), '', res, rej); }); }
  function fixMat(m){ m = m.clone(); m.metalness = 0; m.roughness = 0.85; m.envMapIntensity = 0.85; if (m.normalMap) m.normalScale.set(0.5, 0.5); if (m.map){ m.map.colorSpace = THREE.SRGBColorSpace; m.map.anisotropy = 4; } return m; }
  /* lower the A pose arms in the clip keys once (the bridge build's fix) */
  function dropArms(root, clip){
    root.updateMatrixWorld(true);
    var rq = new THREE.Quaternion(); root.getWorldQuaternion(rq); rq.invert();
    ['upperarm_L', 'upperarm_R'].forEach(function(n){
      var b = root.getObjectByName(n); if (!b || !b.parent) return;
      var hand = b.children[0] || b, pq = new THREE.Quaternion(); b.parent.getWorldQuaternion(pq); pq.premultiply(rq).invert();
      var axis = new THREE.Vector3(0, 0, 1).applyQuaternion(pq).normalize(), tip = hand.children[0] || hand, base = b.quaternion.clone(), best = 0, bestY = Infinity, w = new THREE.Vector3();
      [1, -1].forEach(function(sg){ b.quaternion.copy(base).premultiply(new THREE.Quaternion().setFromAxisAngle(axis, sg * 0.42)); root.updateMatrixWorld(true); tip.getWorldPosition(w); if (w.y < bestY){ bestY = w.y; best = sg; } });
      b.quaternion.copy(base); root.updateMatrixWorld(true);
      var q = new THREE.Quaternion().setFromAxisAngle(axis, best * 0.42), k = new THREE.Quaternion();
      clip.tracks.forEach(function(tr){ if (tr.name !== n + '.quaternion') return; for (var i = 0; i < tr.values.length; i += 4){ k.fromArray(tr.values, i).premultiply(q); k.toArray(tr.values, i); } });
    });
    ['forearm_L', 'forearm_R'].forEach(function(n){
      var qt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (/_L$/.test(n) ? 1 : -1) * 0.75), k = new THREE.Quaternion();
      clip.tracks.forEach(function(tr){ if (tr.name !== n + '.quaternion') return; for (var i = 0; i < tr.values.length; i += 4){ k.fromArray(tr.values, i).multiply(qt); k.toArray(tr.values, i); } });
    });
  }
  function bakePose(gltf, t){
    var root = gltf.scene, sk = null; root.traverse(function(o){ if (o.isSkinnedMesh && !sk) sk = o; });
    var clip = THREE.AnimationClip.findByName(gltf.animations, 'walk') || gltf.animations[0];
    dropArms(root, clip);
    var mx = new THREE.AnimationMixer(root); mx.clipAction(clip).play(); mx.setTime(t * clip.duration); root.updateMatrixWorld(true);
    var g = sk.geometry, pos = g.attributes.position, out = new Float32Array(pos.count * 3), v = new THREE.Vector3();
    for (var i = 0; i < pos.count; i++){ v.fromBufferAttribute(pos, i); sk.applyBoneTransform(i, v); v.applyMatrix4(sk.matrixWorld); out.set([v.x, v.y, v.z], i * 3); }
    var ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.BufferAttribute(out, 3)); ng.setAttribute('uv', g.attributes.uv); ng.setIndex(g.index); ng.computeVertexNormals();
    return { geo: ng, mat: fixMat(sk.material) };
  }
  Promise.all(data.map(function(d){ return Promise.all([parse(d.full), parse(d.lite)]); })).then(function(res){
    res.forEach(function(pair, k){
      var full = pair[0], lite = pair[1], d = data[k], clip = THREE.AnimationClip.findByName(full.animations, 'walk') || full.animations[0];
      dropArms(full.scene, clip);
      var far = bakePose(lite, 0.25), inst = new THREE.InstancedMesh(far.geo, far.mat, MAXP);
      inst.count = 0; inst.frustumCulled = false; inst.castShadow = true; inst.receiveShadow = true; G.add(inst);
      var pool = [];
      for (var j = 0; j < NEAR_PER; j++){
        var o = THREE.SkeletonUtils.clone(full.scene);
        o.traverse(function(m){ if (m.isMesh){ m.material = fixMat(m.material); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; } });
        o.visible = false; G.add(o);
        var mx = new THREE.AnimationMixer(o), act = mx.clipAction(clip); act.play();
        pool.push({ obj: o, mx: mx, act: act });
      }
      types.push({ speed: d.speed, h: d.height || 1.8, clipLen: clip.duration, inst: inst, pool: pool });
      (NY.walkerKit = NY.walkerKit || []).push({ scene: full.scene, clip: clip, speed: d.speed, h: d.height || 1.8 });   // floor.js clones these as traders
    });
    ready = true; NY.pending--;
  }).catch(function(e){ console.error('people', e); NY.pending--; });

  /* ---------- routes: [polyline, weight]. Sidewalk lanes on both sides of Broad and Wall; the plaza diagonal ---------- */
  var wl = NY.wallLine || [[-62, -100], [-47, 20], [-8, 165]];
  function shift(line, d){ return line.map(function(p, i){ var q = line[Math.min(i + 1, line.length - 1)], o = line[Math.max(i - 1, 0)], dx = q[0] - o[0], dz = q[1] - o[1], L = Math.hypot(dx, dz) || 1; return [p[0] - dz / L * d, p[1] + dx / L * d]; }); }
  var routes = [
    [[[-50, 6.5], [62, 6.5]], 3], [[[-50, 27.5], [62, 27.5]], 3], [[[-46, 12], [60, 21]], 2], [[[-44, 22], [58, 10]], 1.5],
    [shift(wl, 4.6), 3], [shift(wl, -4.8), 3], [shift(wl, 1.5), 1.5],
    [[[-52, 30], [-30, 50]], 1], [[[-56, 44], [-24, 34]], 1]
  ];
  routes.forEach(function(r){ var L = 0, seg = []; for (var i = 0; i < r[0].length - 1; i++){ var l = Math.hypot(r[0][i + 1][0] - r[0][i][0], r[0][i + 1][1] - r[0][i][1]); seg.push(l); L += l; } r.L = L; r.seg = seg; });
  var totalW = routes.reduce(function(s, r){ return s + r[1] * r.L; }, 0);
  function along(r, s){
    s = ((s % r.L) + r.L) % r.L;
    for (var i = 0; i < r.seg.length; i++){ if (s <= r.seg[i]){ var a = r[0][i], b = r[0][i + 1], t = s / r.seg[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, b[0] - a[0], b[1] - a[1]]; } s -= r.seg[i]; }
    var e = r[0][r[0].length - 1]; return [e[0], e[1], 1, 0];
  }
  /* tourist spots: slow loops near the statue and the bronze */
  /* the Federal Hall loop sits on the plaza 5 m out from the bottom step (local +z), not inside the steps (Gemini audit) */
  var fedSpot = NY.fedFrame ? (NY.fedFrame.updateMatrixWorld(true), NY.fedFrame.localToWorld(new THREE.Vector3(0, 0, 5.5))) : new THREE.Vector3(-43, 0, 34);
  var spots = [[fedSpot.x, fedSpot.z, 3.5], [9, 20, 3.2], [-2, 14, 6]];

  var people = [];
  for (var i = 0; i < MAXP; i++){
    var u = NY.rand() * totalW, ri = 0; for (; ri < routes.length - 1; ri++){ u -= routes[ri][1] * routes[ri].L; if (u <= 0) break; }
    var tourist = NY.rand() < 0.18;
    people.push({ r: ri, s: NY.rand() * routes[ri].L, dir: NY.rand() < 0.5 ? 1 : -1, lane: (NY.rand() - 0.5) * 2.2, ph: NY.rand() * 10, tourist: tourist,
      spot: Math.floor(NY.rand() * spots.length), ang: NY.rand() * 6.28, rad: 0, _r: NY.rand(), rank: NY.rand(), type: i % 8, sc: (1.67 / 1.8) * (0.93 + NY.rand() * 0.14) });
  }
  NY.crowdTarget = 0.5; var crowd = 0.5;
  var dm = new THREE.Object3D(), order = [], used = [], camP = new THREE.Vector3();
  NY.peopleCount = function(){ return Math.round(crowd * MAXP); };
  NY.updaters.push(function(dt, t){
    if (!ready) return;
    crowd += (NY.crowdTarget - crowd) * Math.min(1, dt * 0.8);
    var n = Math.round(crowd * MAXP);
    camP.copy(NY.camera.position); order.length = 0;
    for (var i = 0; i < MAXP; i++){
      var p = people[i]; p.on = p.rank < crowd;
      if (!p.on) continue;
      var T = types[p.type % types.length], v = T.speed * 1.3 * (p.tourist ? 0.45 : 1);
      if (p.tourist){
        var sp = spots[p.spot]; if (!p.rad) p.rad = 1 + p._r * sp[2]; p.ang += dt * v / p.rad * p.dir;
        p.x = sp[0] + Math.cos(p.ang) * p.rad; p.z = sp[1] + Math.sin(p.ang) * p.rad; p.hx = -Math.sin(p.ang) * p.dir; p.hz = Math.cos(p.ang) * p.dir;
      } else {
        p.s += dt * v * p.dir;
        var a = along(routes[p.r], p.s), L = Math.hypot(a[2], a[3]) || 1;
        p.x = a[0] - a[3] / L * p.lane; p.z = a[1] + a[2] / L * p.lane; p.hx = a[2] / L * p.dir; p.hz = a[3] / L * p.dir;
      }
      p.y = 0.14; p.v = v;
      var dx = p.x - camP.x, dz = p.z - camP.z; p.d2 = dx * dx + dz * dz + (camP.y - 1.6) * (camP.y - 1.6) * 0.2;
      p.hide = dx * dx + dz * dz < 9 && camP.y < 4;
      if (p.d2 < NEAR_R * NEAR_R && !p.hide) order.push(i);
    }
    order.sort(function(a, b){ return people[a].d2 - people[b].d2; });
    for (var k = 0; k < types.length; k++){ used[k] = 0; types[k].inst.count = 0; }
    var near = {};
    order.forEach(function(pi){
      var P = people[pi], T = types[P.type % types.length], ti = P.type % types.length;
      if (used[ti] >= NEAR_PER) return;
      var slot = T.pool[used[ti]++]; near[pi] = 1; slot.obj.visible = true;
      slot.obj.position.set(P.x, P.y, P.z); slot.obj.rotation.set(0, Math.atan2(P.hx, P.hz), 0); slot.obj.scale.setScalar(P.sc);
      var pace = P.v / T.speed; slot.act.time = ((t * pace + P.ph) % T.clipLen + T.clipLen) % T.clipLen; slot.mx.update(0);
    });
    for (k = 0; k < types.length; k++) for (var r = used[k]; r < NEAR_PER; r++) types[k].pool[r].obj.visible = false;
    for (i = 0; i < MAXP; i++){
      var Q = people[i]; if (!Q.on || near[i] || Q.hide) continue;
      var TT = types[Q.type % types.length];
      dm.position.set(Q.x, Q.y, Q.z); dm.rotation.set(0, Math.atan2(Q.hx, Q.hz), 0); dm.scale.setScalar(Q.sc); dm.updateMatrix();
      TT.inst.setMatrixAt(TT.inst.count++, dm.matrix);
    }
    for (k = 0; k < types.length; k++) types[k].inst.instanceMatrix.needsUpdate = true;
  });
})();
