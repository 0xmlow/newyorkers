/* eyeflower.js: the Open Eye Flower moment at arrival (audit round 5, 2026-12-20).
   MLow's painted Open Eye Flower (his motif sheet: six bone petals round a dark frilled centre) with the brand evil
   eye, Evil Eye Blue #2962FF, set in the middle. When the visitor first sees the world it blooms once: six petals
   unfold from a cupped bud, the eye opens, and the flower settles to a small object where it stands. Under 3 s.
   Any key, click, tap or wheel skips straight to the settled flower; it never blocks movement (no collider), never
   repeats, and does no work per frame once it has settled. prefers-reduced-motion and shot or film renders get the
   settled flower at once.
   Textures: assets/<dir>/eyeflower_petals.png (head 1 of the motif sheet, cropped) and eyeflower_eye.png (the brand
   eye mark with its stray corner block masked off, mlow-brand-assets eye_clean).

   var f = EyeFlower.create(THREE, { dir: 'assets/ui/', size: 1, stem: 1.5, reduced: bool, lit: true });
   scene.add(f.group); f.group.position / rotation as you like (the base of the stem is the origin, the face looks +z)
   f.bloomScale, f.restScale: group scale during the bloom and once settled.
   f.update(dt) every frame (cheap no-op when done); f.start() when the visitor first sees it; f.finish() to settle. */
(function(){
  "use strict";
  function ease(t){ return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function back(t){ var c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function clamp01(x){ return x < 0 ? 0 : x > 1 ? 1 : x; }
  window.EyeFlower = { create: function(THREE, o){
    o = o || {};
    var size = o.size || 1, R = size / 2, dir = o.dir || 'assets/ui/', stemH = o.stem == null ? 1.4 : o.stem;
    var TL = new THREE.TextureLoader();
    function tex(n){ var t = TL.load(dir + n); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
    var pTex = tex('eyeflower_petals.png'), eTex = tex('eyeflower_eye.png');
    var group = new THREE.Group(); group.name = 'eyeflower';
    var head = new THREE.Group(); head.position.y = stemH; head.rotation.x = -0.12; group.add(head);
    /* the painted flower: lit like the room it stands in, with a low glow of its own so it never goes muddy */
    var pMat = new THREE.MeshStandardMaterial({ map: pTex, emissiveMap: pTex, emissive: 0xffffff, emissiveIntensity: 0.22,
      roughness: 0.75, metalness: 0, alphaTest: 0.5, side: THREE.DoubleSide });
    var C = [0.504, 0.488];   /* the painted eye's centre in the texture */
    function uvOf(x, y){ return [C[0] + x / R * 0.5, C[1] + y / R * 0.5]; }
    /* centre disc: the frilled dark ring and the painted eye, never moves */
    var R0 = 0.41 * R;
    var cg = new THREE.CircleGeometry(R0 * 1.02, 40), cu = cg.attributes.uv, cp = cg.attributes.position;
    for (var i = 0; i < cp.count; i++){ var u = uvOf(cp.getX(i), cp.getY(i)); cu.setXY(i, u[0], u[1]); }
    var centre = new THREE.Mesh(cg, pMat); centre.position.z = 0.004 * size; head.add(centre);
    /* six petals, each a wedge of the painting hinged at the centre ring */
    var petals = [];
    for (var k = 0; k < 6; k++){
      var a = Math.PI / 2 + k * Math.PI / 3, a0 = a - Math.PI / 6 - 0.02, a1 = a + Math.PI / 6 + 0.02, NR = 8, NA = 8;
      var pos = [], uv = [], idx = [];
      for (var r = 0; r <= NR; r++) for (var s = 0; s <= NA; s++){
        var rr = R0 * 0.94 + (R * 1.04 - R0 * 0.94) * r / NR, aa = a0 + (a1 - a0) * s / NA;
        var x = rr * Math.cos(aa), y = rr * Math.sin(aa), q = uvOf(x, y);
        /* local to the hinge, so the petal folds about it */
        var hx = R0 * 0.94 * Math.cos(a), hy = R0 * 0.94 * Math.sin(a);
        pos.push(x - hx, y - hy, 0.02 * size * Math.pow(r / NR, 2)); uv.push(q[0], q[1]);
      }
      for (r = 0; r < NR; r++) for (s = 0; s < NA; s++){ var i0 = r * (NA + 1) + s, i1 = i0 + 1, i2 = i0 + NA + 1, i3 = i2 + 1; idx.push(i0, i2, i1, i1, i2, i3); }
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      var hinge = new THREE.Group(); hinge.position.set(R0 * 0.94 * Math.cos(a), R0 * 0.94 * Math.sin(a), 0);
      hinge.rotation.z = a - Math.PI / 2;   /* local +y points out along the petal */
      var m = new THREE.Mesh(g, pMat); m.rotation.z = -(a - Math.PI / 2); m.castShadow = true;
      var fold = new THREE.Group(); fold.add(m); hinge.add(fold); head.add(hinge);
      petals.push(fold);
    }
    /* the brand evil eye in the middle, unlit and exact: Evil Eye Blue stays blue under any tone mapping */
    var eMat = new THREE.MeshBasicMaterial({ map: eTex, transparent: true, toneMapped: false, color: new THREE.Color(0.93, 0.93, 0.93), depthWrite: false });
    var eye = new THREE.Mesh(new THREE.CircleGeometry(0.25 * R, 48), eMat); eye.position.z = 0.03 * size; eye.renderOrder = 2; head.add(eye);
    /* a slim stem and a leaf, so it stands like a flower and not a sign */
    if (stemH > 0){
      var sMat = new THREE.MeshStandardMaterial({ color: 0x1d2b24, roughness: 0.6 });
      var curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.04 * size, stemH * 0.45, 0.02 * size), new THREE.Vector3(-0.02 * size, stemH * 0.8, 0), new THREE.Vector3(0, stemH, -0.04 * size)]);
      var stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.022 * size, 8), sMat); stem.castShadow = true; group.add(stem);
      var ls = new THREE.Shape(); ls.moveTo(0, 0); ls.bezierCurveTo(0.12 * size, 0.08 * size, 0.14 * size, 0.3 * size, 0, 0.42 * size); ls.bezierCurveTo(-0.14 * size, 0.3 * size, -0.12 * size, 0.08 * size, 0, 0);
      var leaf = new THREE.Mesh(new THREE.ShapeGeometry(ls, 10), new THREE.MeshStandardMaterial({ color: 0x23392d, roughness: 0.6, side: THREE.DoubleSide }));
      leaf.position.copy(curve.getPoint(0.35)); leaf.rotation.set(0.5, 0.6, -0.9); group.add(leaf);
    }
    var api = { group: group, head: head, bloomScale: o.bloomScale || 1, restScale: o.restScale || 0.4, state: 'idle', t: 0,
      bloomPos: null, restPos: null, onDone: null };
    var FOLD = 1.35, T_BLOOM = 1.5, T_HOLD = 0.35, T_SETTLE = 0.8, T_END = T_BLOOM + T_HOLD + T_SETTLE;   /* 2.65 s */
    function pose(t){
      var b = clamp01(t / T_BLOOM), e = back(b);
      for (var k = 0; k < 6; k++){
        var d = clamp01((t - k * 0.05) / (T_BLOOM - 0.25));   /* a slight ripple round the ring */
        petals[k].rotation.x = FOLD * (1 - back(d));          /* folded toward the viewer, over the eye, at 0 */
      }
      var eo = clamp01((t - 0.35) / 0.8); eye.scale.setScalar(Math.max(0.001, ease(eo)));
      var sB = api.bloomScale, sR = api.restScale, st = clamp01((t - T_BLOOM - T_HOLD) / T_SETTLE), se = ease(st);
      group.scale.setScalar((sB * (0.55 + 0.45 * e)) * (1 - se) + sR * se);
      if (api.bloomPos && api.restPos) group.position.lerpVectors(api.bloomPos, api.restPos, se);
      pMat.emissiveIntensity = 0.22 + 0.33 * Math.sin(Math.PI * clamp01(t / (T_BLOOM + T_HOLD))) * (1 - se);
    }
    var evs = ['keydown', 'pointerdown', 'wheel', 'touchstart'];
    function skip(){ if (api.state === 'run') api.finish(); }
    api.start = function(){
      if (api.state !== 'idle') return;
      if (o.reduced){ api.finish(); return; }
      api.state = 'run'; api.t = 0; pose(0); group.visible = true;
      evs.forEach(function(n){ addEventListener(n, skip, { passive: true, capture: true }); });
    };
    api.finish = function(){
      if (api.state === 'done') return;
      api.state = 'done'; pose(T_END); group.visible = true;
      evs.forEach(function(n){ removeEventListener(n, skip, { capture: true }); });
      if (api.onDone) api.onDone();
    };
    api.update = function(dt){
      if (api.state !== 'run') return;
      api.t += Math.min(dt || 0, 0.1); pose(api.t);
      if (api.t >= T_END) api.finish();
    };
    /* before the bloom the bud is hidden, so a slow load never shows a closed flower hanging in the air */
    group.visible = false; pose(0);
    return api;
  } };
})();
