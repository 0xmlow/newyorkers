/* walkers.js (Seaport: people turn to any heading via p.yaw, and are scaled by BB.walkerScale to 1.67 m)
   walkers.js (round 5): real people on the promenade.
   Eight Tripo pedestrians in winter clothes (js/walkers.data.js, rigged with walk and idle clips) replace the round 4
   capsules. traffic.js still owns who is on the walkway (count by hour and weather, position, direction); this file
   only draws them, through BB.walkerDraw(people, n, t):
     near: the 48 people closest to the camera (within 90 m) are skinned clones, 6 per figure, each playing its walk
           clip at its own pace, the clip time set from the person's own phase so swapping in or out never pops;
     far:  everyone else is one InstancedMesh per figure (the 800 triangle lite mesh in a mid stride pose).
   Ground speed = clip speed x pace, so planted feet never slide. Until the models are parsed the capsules stay. */
(function(){
  var BB = window.BB, THREE = window.THREE, data = window.BB_WALKERS;
  if (!BB || !data || !THREE.GLTFLoader) return;
  var NEAR_PER = BB.LITE ? 1 : 6, NEAR_R = 90, MAXP = 420;
  var loader = new THREE.GLTFLoader(), types = [], ready = false;
  BB.pending = (BB.pending || 0) + 1;

  function b64(s){ var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
  function parse(s){ return new Promise(function(res, rej){ loader.parse(b64(s), '', res, rej); }); }
  function fixMat(m){
    m = m.clone(); m.metalness = 0; m.roughness = 0.85; m.envMapIntensity = 0.85;   /* round 6 (Carbon r5c): 0.72 made the red jacket wet plastic */
    if (m.normalMap) m.normalScale.set(0.5, 0.5);
    if (m.map) { m.map.colorSpace = THREE.SRGBColorSpace; m.map.anisotropy = 4; }
    return m;
  }


  /* the figures were modelled in an A pose and the walk clip swings the arms about it. Lower each upper arm toward
     the body once, in the clip itself: every upper arm quaternion key is premultiplied by a rotation about the
     figure's forward axis expressed in the arm's parent space at rest. Done on the keys (not per frame), so nothing
     accumulates when a frame is posed twice. The side sign is measured: the drop that lowers the hand wins. */
  var ARM_DROP = Number(BB.Q.armdrop || 0.42), FORE_TUCK = Number(BB.Q.fore == null ? 0 : BB.Q.fore), FORE_TWIST = Number(BB.Q.twist == null ? 0.75 : BB.Q.twist);
  function dropArms(root, clip){
    root.updateMatrixWorld(true);
    var rq = new THREE.Quaternion(); root.getWorldQuaternion(rq); rq.invert();
    ['upperarm_L', 'upperarm_R'].forEach(function(n){
      var b = root.getObjectByName(n); if (!b || !b.parent) return;
      var hand = b.children[0] || b, pq = new THREE.Quaternion(); b.parent.getWorldQuaternion(pq); pq.premultiply(rq).invert();
      var axis = new THREE.Vector3(0, 0, 1).applyQuaternion(pq).normalize();
      var tip = hand.children[0] || hand, base = b.quaternion.clone(), best = 0, bestY = Infinity, w = new THREE.Vector3();
      [1, -1].forEach(function(sg){
        b.quaternion.copy(base).premultiply(new THREE.Quaternion().setFromAxisAngle(axis, sg * ARM_DROP));
        root.updateMatrixWorld(true); tip.getWorldPosition(w); if (w.y < bestY){ bestY = w.y; best = sg; }
      });
      b.quaternion.copy(base); root.updateMatrixWorld(true);
      var q = new THREE.Quaternion().setFromAxisAngle(axis, best * ARM_DROP), k = new THREE.Quaternion();
      clip.tracks.forEach(function(tr){
        if (tr.name !== n + '.quaternion') return;
        for (var i = 0; i < tr.values.length; i += 4){ k.fromArray(tr.values, i).premultiply(q); k.toArray(tr.values, i); }
      });
    });
    /* round 5b: the rig has no hand bones, so palms forward cannot be twisted out. Instead tuck each forearm a little
       toward the coat (Carbon's note: the hands floated wide of the body). The test point is one bone length along
       the forearm's own y axis; the sign that brings it nearest the body's centre line wins. */
    /* round 6 (Carbon r5c): the 5b tuck bent the elbows across the stomach. Instead each forearm turns about its own length
       (bone y), left and right opposite, which rolls the palms toward the thighs without moving the wrist into the coat */
    if (FORE_TWIST) ['forearm_L', 'forearm_R'].forEach(function(n){
      var qt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (/_L$/.test(n) ? 1 : -1) * FORE_TWIST), k = new THREE.Quaternion();
      clip.tracks.forEach(function(tr){
        if (tr.name !== n + '.quaternion') return;
        for (var i = 0; i < tr.values.length; i += 4){ k.fromArray(tr.values, i).multiply(qt); k.toArray(tr.values, i); }
      });
    });
    if (!FORE_TUCK) return;
    var inv = new THREE.Matrix4();
    ['forearm_L', 'forearm_R'].forEach(function(n){
      var b = root.getObjectByName(n); if (!b || !b.parent) return;
      var L = b.position.length() || 0.25, pq = new THREE.Quaternion(); b.parent.getWorldQuaternion(pq); pq.premultiply(rq).invert();
      var axis = new THREE.Vector3(0, 0, 1).applyQuaternion(pq).normalize(), base = b.quaternion.clone(), best = 0, bestD = Infinity;
      [1, -1].forEach(function(sg){
        b.quaternion.copy(base).premultiply(new THREE.Quaternion().setFromAxisAngle(axis, sg * FORE_TUCK));
        root.updateMatrixWorld(true);
        var w = b.localToWorld(new THREE.Vector3(0, L, 0)); inv.copy(root.matrixWorld).invert(); w.applyMatrix4(inv);
        if (Math.abs(w.x) < bestD){ bestD = Math.abs(w.x); best = sg; }
      });
      b.quaternion.copy(base); root.updateMatrixWorld(true);
      var q = new THREE.Quaternion().setFromAxisAngle(axis, best * FORE_TUCK), k = new THREE.Quaternion();
      clip.tracks.forEach(function(tr){
        if (tr.name !== n + '.quaternion') return;
        for (var i = 0; i < tr.values.length; i += 4){ k.fromArray(tr.values, i).premultiply(q); k.toArray(tr.values, i); }
      });
    });
  }

  /* a static mesh in a mid stride pose: pose the skeleton at 0.25 of the walk clip, bake the skinned vertices */
  function bakePose(gltf, t){
    var root = gltf.scene, sk = null; root.traverse(function(o){ if (o.isSkinnedMesh && !sk) sk = o; });
    var clip = THREE.AnimationClip.findByName(gltf.animations, 'walk') || gltf.animations[0];
    dropArms(root, clip);
    var mx = new THREE.AnimationMixer(root); mx.clipAction(clip).play(); mx.setTime(t * clip.duration);
    root.updateMatrixWorld(true);
    var g = sk.geometry, pos = g.attributes.position, out = new Float32Array(pos.count * 3), v = new THREE.Vector3();
    for (var i = 0; i < pos.count; i++){ v.fromBufferAttribute(pos, i); sk.applyBoneTransform(i, v); v.applyMatrix4(sk.matrixWorld); out[i*3] = v.x; out[i*3+1] = v.y; out[i*3+2] = v.z; }
    var ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.BufferAttribute(out, 3));
    ng.setAttribute('uv', g.attributes.uv); ng.setIndex(g.index); ng.computeVertexNormals();
    return { geo: ng, mat: fixMat(sk.material) };
  }

  Promise.all(data.map(function(d){ return Promise.all([parse(d.full), parse(d.lite)]); })).then(function(res){
    res.forEach(function(pair, k){
      var full = pair[0], lite = pair[1], d = data[k];
      var clip = THREE.AnimationClip.findByName(full.animations, 'walk') || full.animations[0];
      dropArms(full.scene, clip);
      var far = bakePose(lite, 0.25);
      var inst = new THREE.InstancedMesh(far.geo, far.mat, MAXP); inst.count = 0; inst.frustumCulled = false; inst.castShadow = true; inst.receiveShadow = true;
      BB.G.deck.add(inst);
      var pool = [];
      for (var j = 0; j < NEAR_PER; j++){
        var o = THREE.SkeletonUtils.clone(full.scene);
        o.traverse(function(m){ if (m.isMesh){ m.material = fixMat(m.material); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; } });
        o.visible = false; BB.G.deck.add(o);
        var mx = new THREE.AnimationMixer(o), act = mx.clipAction(clip); act.play();
        pool.push({ obj: o, mx: mx, act: act });
      }
      types.push({ name: d.name, speed: d.speed, clipLen: clip.duration, inst: inst, pool: pool });
    });
    try { var bb = new THREE.Box3().setFromObject(types[0].pool[0].obj); var hh = bb.max.y - bb.min.y; if (hh > 0.5) BB.walkerScale = BB.SPEC.PERSON_H / hh; BB.walkerRawH = hh; } catch(e){}
    ready = true; BB.pending--;
  }).catch(function(e){ console.error('walkers', e); BB.pending--; });

  var dm = new THREE.Object3D(), cam = new THREE.Vector3(), order = [], used = [];
  /* people[i] = { x, y, z, dir, v, ph, seed }: positions are deck local (G.deck), as traffic.js computes them */
  BB.walkerDraw = function(people, n, t){
    if (!ready) return false;
    var deckInv = BB.G.deck.matrixWorld.clone().invert();
    cam.copy(BB.camera.position).applyMatrix4(deckInv);
    order.length = 0;
    for (var i = 0; i < n; i++){
      var p = people[i];
      if (p.type == null){ p.type = i % types.length; p.pace = 1.25 + ((p.ph * 7.31) % 1) * 0.4; p.v = types[p.type].speed * p.pace; p.sc = 0.96 + ((p.ph * 3.7) % 1) * 0.08; }
      var dx = p.px - cam.x, dy = p.py - cam.y, dz = p.pz - cam.z; p.d2 = dx*dx + dy*dy + dz*dz;
      p.hide = p.d2 < 36;   /* nobody walks through the lens: a 6 m clearance round the camera (Carbon asked for 11 m; 9 m tested in 5b and emptied the foreground) */
      if (p.d2 < NEAR_R * NEAR_R && !p.hide) order.push(i);
    }
    order.sort(function(a, b){ return people[a].d2 - people[b].d2; });
    for (var k = 0; k < types.length; k++){ used[k] = 0; types[k].inst.count = 0; }
    var near = {};
    for (var q = 0; q < order.length; q++){
      var pi = order[q], P = people[pi], T = types[P.type];
      if (used[P.type] >= NEAR_PER) continue;
      var slot = T.pool[used[P.type]++]; near[pi] = 1;
      slot.obj.visible = true;
      slot.obj.position.set(P.px, P.py, P.pz); slot.obj.rotation.set(0, P.yaw != null ? P.yaw : (P.dir > 0 ? 0 : Math.PI), 0); slot.obj.scale.setScalar(P.sc * (BB.walkerScale || 1));
      slot.act.time = ((t * P.pace + P.ph) % T.clipLen + T.clipLen) % T.clipLen; slot.mx.update(0);
    }
    for (k = 0; k < types.length; k++) for (var r = used[k]; r < NEAR_PER; r++) types[k].pool[r].obj.visible = false;
    for (i = 0; i < n; i++){
      if (near[i] || people[i].hide) continue;
      var Q = people[i], TT = types[Q.type];
      dm.position.set(Q.px, Q.py, Q.pz); dm.rotation.set(0, Q.yaw != null ? Q.yaw : (Q.dir > 0 ? 0 : Math.PI), 0); dm.scale.setScalar(Q.sc * (BB.walkerScale || 1)); dm.updateMatrix();
      TT.inst.setMatrixAt(TT.inst.count++, dm.matrix);
    }
    for (k = 0; k < types.length; k++) types[k].inst.instanceMatrix.needsUpdate = true;
    return true;
  };
  BB.walkers = { count: function(){ return BB._peopleN || 0; }, ready: function(){ return ready; } };
})();
