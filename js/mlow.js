/* mlow.js: the MLow layer. An art layer laid over the surveyed Seaport, never part of the site record: nothing here is
   a store, a sign or a claim about December 2026 (BUILD_NOTES.md lists it apart). Toggle: the MLow layer button, or ?eggs=0.
   Language: apply-mlow-impermanent-vision. The scene stays at Whisper; one threshold blooms.
     THRESHOLD  the passage under the FDR Drive where Fulton Street runs out to the river. A world space contour field
                attracted to the passage paints the viaduct's underside, the nearest columns and the setts beneath it,
                pulled toward midnight navy so the electric lines sit in a void; coverage is 0 elsewhere.
     DRIPS      physical geometry down the column casings beside the passage, never across it, pooling on the setts.
     WITNESS    one sovereign Open Eye Flower on an iron stem at the threshold, watching Fulton Street: it turns to
                follow the visitor and blinks when clicked. Two small witnesses each watch one thing.
     EGGS       NEW YORKERS pieces set at the Seaport (titles, numbers and stories from the census data), the stacked
                skyline N3W YORKERS logo, THE MARKS prints, die cut stickers, MLow time (4:20) and Pizza Rat.
   Original artwork and logos stay unlit by paint, neutral and aspect correct; paint behaviour lives on architecture. */
(function(){
  "use strict";
  var BB = window.BB, THREE = window.THREE, D = window.EGG_DATA, M = BB.MAT;
  if (!D) return;
  var G = new THREE.Group(); G.name = 'mlow'; BB.scene.add(G); BB.G.mlow = G;
  var V = function(x, y, z){ return new THREE.Vector3(x, y, z); };
  var TL = new THREE.TextureLoader();
  function tex(url, cb){
    BB.pending++;
    var t = TL.load(url, function(t2){ BB.pending--; if (cb) cb(t2); }, undefined, function(){ BB.pending--; BB.fail('art missing: ' + url); });
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  var FDR_Y = BB.FDR_Y || 8.2;
  var TH = V(25.5, 4.2, 9.5);          /* the threshold: Fulton Street passing under the viaduct to the river */
  BB.threshold = TH;
  var PAL = { void: 0x02040c, navy: 0x06163a, cobalt: 0x2962ff, cyan: 0x00e5ff, violet: 0x6f23a8, pink: 0xff2e63, bone: 0xf0f4f8, copper: 0xbe854c };

  /* ================= 1. the contour field ================= */
  var CU = { uTH: { value: TH }, uNight: { value: 0 }, uTime: { value: 0 } };
  BB.updaters.push(function(t){ CU.uTime.value = BB.Q.shot ? 30 : t; });
  var prevLight = BB.onLight;
  BB.onLight = function(p){ if (prevLight) prevLight(p); CU.uNight.value = Math.max(0, Math.min(1, (1.4 - p.sunI) / 1.4)); };
  var FIELD = [
    'uniform vec3 uTH; uniform float uNight, uTime, uR, uCov;',
    'varying vec3 vFW;',
    'float fh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }',
    'float fn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(mix(fh(i), fh(i + vec3(1,0,0)), f.x), mix(fh(i + vec3(0,1,0)), fh(i + vec3(1,1,0)), f.x), f.y),',
    '             mix(mix(fh(i + vec3(0,0,1)), fh(i + vec3(1,0,1)), f.x), mix(fh(i + vec3(0,1,1)), fh(i + vec3(1,1,1)), f.x), f.y), f.z); }',
    'float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * fn(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }',
    /* the field: fbm terrain plus an attractor at the passage, so lines crowd and bend toward it */
    'float field(vec3 p){ float d = length((p - uTH) * vec3(1.0, 1.6, 1.0)); return fbm(p * 0.22) * 3.0 + 5.5 * exp(-d / 6.5) + 0.0 * uTime; }'
  ].join('\n');
  function contourMat(cov, R){
    var m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, emissive: 0x000000 });
    var key = 'mlow_contour_' + cov + '_' + R; m.customProgramCacheKey = function(){ return key; };
    m.onBeforeCompile = function(sh){
      sh.uniforms.uTH = CU.uTH; sh.uniforms.uNight = CU.uNight; sh.uniforms.uTime = CU.uTime;
      sh.uniforms.uR = { value: R }; sh.uniforms.uCov = { value: cov };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFW;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvFW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FIELD + '\nfloat gLine; vec3 gCol;')
        .replace('#include <color_fragment>', [
          '#include <color_fragment>',
          '{ float d = length(vFW - uTH); float cov = uCov * smoothstep(uR, uR * 0.3, d);',
          '  float f = field(vFW); float k = f * 12.0, w = fwidth(k);',
          '  float l = 1.0 - smoothstep(0.6, 1.6, (0.5 - abs(fract(k) - 0.5)) / max(w, 1e-4));',
          '  float major = 1.0 - smoothstep(1.1, 2.4, (0.5 - abs(fract(k / 5.0) - 0.5)) * 5.0 / max(w, 1e-4));',
          '  float fade = 1.0 - smoothstep(0.25, 0.7, w);',
          '  gLine = clamp(max(l * 0.6 * fade, major * (1.0 - smoothstep(0.6, 1.6, w))), 0.0, 1.0);',
          '  float near = exp(-d / 7.0), vein = smoothstep(0.62, 0.7, fbm(vFW * 0.5 + 9.0));',
          '  gCol = mix(vec3(0.161, 0.384, 1.0), vec3(0.0, 0.898, 1.0), near);',
          '  gCol = mix(gCol, vec3(1.0, 0.18, 0.39), vein * 0.85);',
          '  gCol = mix(gCol, vec3(0.745, 0.522, 0.298), step(0.93, fh(floor(vec3(k)))) * 0.6);',
          '  vec3 base = mix(vec3(0.0045, 0.012, 0.045), vec3(0.0012, 0.002, 0.006), 1.0 - near);',
          '  diffuseColor.rgb = mix(base, gCol * 0.6, gLine);',
          '  diffuseColor.a = cov * (0.78 + 0.22 * gLine); if (diffuseColor.a < 0.01) discard; }'].join('\n'))
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = gCol * gLine * (0.12 + 1.05 * uNight);');
    };
    return m;
  }
  var cmUnder = contourMat(1.0, 19), cmCol = contourMat(1.0, 17), cmGround = contourMat(0.85, 11);
  /* underside of the viaduct over the passage, between the girders */
  var under = new THREE.Mesh(new THREE.PlaneGeometry(46, 26), cmUnder);
  under.rotation.x = Math.PI / 2; under.position.set(TH.x, FDR_Y - 0.47, TH.z); under.renderOrder = 3; G.add(under);
  /* the setts under the passage */
  var grd = new THREE.Mesh(new THREE.CircleGeometry(8.5, 72), cmGround);
  grd.rotation.x = -Math.PI / 2; grd.position.set(TH.x, 0.03, TH.z); grd.renderOrder = 2; grd.receiveShadow = true; G.add(grd);
  /* skins on the columns nearest the passage, and drips down their casings */
  var near = (BB.fdrCols || []).map(function(c){ return { c: c, d: Math.hypot(c[0] - TH.x, c[1] - TH.z) }; }).filter(function(o){ return o.d < 22; }).sort(function(a, b){ return a.d - b.d; });
  var dripMats = [PAL.cobalt, PAL.navy, PAL.pink, PAL.cyan].map(function(c){ return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, metalness: 0 }); });
  var dripGeo = (function(){
    var pts = []; for (var i = 0; i <= 12; i++){ var t = i / 12; pts.push(new THREE.Vector2(0.018 + 0.02 * Math.pow(t, 3) + (t > 0.86 ? 0.035 * Math.sin((t - 0.86) / 0.14 * Math.PI) : 0), -t)); }
    pts.push(new THREE.Vector2(0.0, -1.0)); return new THREE.LatheGeometry(pts, 8);
  })();
  near.forEach(function(o, ci){
    var c = o.c, h = FDR_Y - 3.0;
    var skin = new THREE.Mesh(BB.boxGeo(0.94, h, 0.94), cmCol); skin.position.set(c[0], h / 2, c[1]); skin.rotation.y = c[2]; skin.renderOrder = 3; G.add(skin);
    if (ci > 3) return;
    /* drips: 9 to 14 per column, from the cap down each face, the longest pooling on the setts */
    var nd = 9 + Math.floor(BB.hash(ci, 4) * 6), ca = Math.cos(c[2]), sa = Math.sin(c[2]);
    for (var k = 0; k < nd; k++){
      var face = Math.floor(BB.hash(k, ci + 11) * 4), along = (BB.hash(k, ci + 3) - 0.5) * 0.8, len = 0.4 + Math.pow(BB.hash(k, ci + 7), 2) * (h - 0.6);
      var lx = [0.475, -0.475, along, along][face], lz = [along, along, 0.475, -0.475][face];
      var x = c[0] + lx * ca + lz * sa, z = c[1] - lx * sa + lz * ca;
      var dm = new THREE.Mesh(dripGeo, dripMats[k % 4]); dm.position.set(x, h - 0.02, z); dm.scale.set(1, len, 1); dm.castShadow = true; G.add(dm);
      if (len > h - 1.2){
        var pool = new THREE.Mesh(new THREE.CircleGeometry(0.18 + BB.hash(k, 5) * 0.25, 20), dripMats[k % 4]);
        pool.rotation.x = -Math.PI / 2; pool.position.set(x + (x - c[0]) * 0.4, 0.035, z + (z - c[1]) * 0.4); pool.scale.set(1, 0.7, 1); G.add(pool);
      }
    }
  });

  /* ================= 2. the Open Eye Flower ================= */
  /* MLow's motif sheet (three flowers on transparency) mapped onto a cupped, rippled petal surface; a wet cornea
     over the painted iris; bone eyelids that close on a click; the head turns to follow the visitor. */
  function flowerHead(idx, W){
    var t = tex('assets/eggs/open_eye_flowers_ref.png'); t.repeat.set(635 / 1905, 1); t.offset.set(idx * 635 / 1905, 0);
    var H = W * 826 / 635, g = new THREE.PlaneGeometry(W, H, 56, 56), p = g.attributes.position;
    for (var i = 0; i < p.count; i++){
      var x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y) / (W / 2), a = Math.atan2(y, x);
      p.setZ(i, 0.42 * (W / 2) * r * r + 0.05 * W * Math.sin(a * 6.0) * r * r - 0.06 * W * Math.exp(-r * r * 30.0));
    }
    g.computeVertexNormals();
    var mat = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.62, metalness: 0, envMapIntensity: 0.8 });
    var head = new THREE.Group(), petals = new THREE.Mesh(g, mat); petals.castShadow = true; petals.receiveShadow = true; head.add(petals);
    /* the eye: painted iris under a wet glass dome, bone lids */
    var ri = W * 0.105;
    var cornea = new THREE.Mesh(new THREE.SphereGeometry(ri, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.42),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.16, envMapIntensity: 2.2, depthWrite: false }));
    cornea.rotation.x = Math.PI / 2; cornea.position.z = -0.06 * W + ri * 0.08; head.add(cornea);
    /* the lids: two bone shells that meet over the eye; k = 0 open (folded away and hidden), 1 shut */
    var lidMat = new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.7, side: THREE.DoubleSide });
    var lids = [1, -1].map(function(sd){
      var lid = new THREE.Mesh(new THREE.SphereGeometry(ri * 1.1, 32, 12, 0, Math.PI, 0, Math.PI / 2), lidMat);
      lid.rotation.z = sd > 0 ? 0 : Math.PI;           /* upper and lower halves of a dome facing +z */
      lid.rotation.x = Math.PI / 2;
      var piv = new THREE.Group(); piv.position.z = -0.06 * W; piv.add(lid); piv.userData.sd = sd; head.add(piv); return piv;
    });
    head.userData = { lids: lids, blink: 0 };
    setLids(head, 0);
    return head;
  }
  function setLids(head, k){
    head.userData.lids.forEach(function(p){ p.visible = k > 0.02; p.scale.set(1, Math.max(0.02, k), 1); });
  }
  /* sovereign: on an iron stem from a granite plinth at the passage's mouth, watching up Fulton Street */
  var SOV = V(30.4, 5.0, -12.6);   /* on the Fulton Market Building corner plaza, clear of South Street */
  var plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.15, 0.6, 28), M.granite); plinth.position.set(SOV.x + 0.6, 0.3, SOV.z + 1.4); plinth.castShadow = plinth.receiveShadow = true; G.add(plinth);
  var stemCurve = new THREE.CatmullRomCurve3([V(SOV.x + 0.6, 0.55, SOV.z + 1.4), V(SOV.x + 1.0, 2.0, SOV.z + 1.2), V(SOV.x + 0.4, 3.6, SOV.z + 0.6), V(SOV.x, SOV.y - 0.2, SOV.z + 0.35)]);
  var stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 48, 0.12, 12), contourMat(1.0, 60)); stem.castShadow = true; G.add(stem);
  var stemCore = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 48, 0.115, 12), new THREE.MeshStandardMaterial({ color: 0x0b1a16, roughness: 0.5 })); G.add(stemCore);
  /* one leaf, folded */
  var leafS = new THREE.Shape(); leafS.moveTo(0, 0); leafS.bezierCurveTo(0.5, 0.4, 0.6, 1.4, 0, 2.0); leafS.bezierCurveTo(-0.6, 1.4, -0.5, 0.4, 0, 0);
  var leafG = new THREE.ShapeGeometry(leafS, 16), lp = leafG.attributes.position; for (var li = 0; li < lp.count; li++) lp.setZ(li, Math.abs(lp.getX(li)) * 0.5);
  leafG.computeVertexNormals();
  var leaf = new THREE.Mesh(leafG, new THREE.MeshStandardMaterial({ color: 0x14261d, roughness: 0.55, side: THREE.DoubleSide })); leaf.position.copy(stemCurve.getPoint(0.42)); leaf.rotation.set(0.3, 0.8, -0.9); leaf.castShadow = true; G.add(leaf);
  var sovereign = flowerHead(0, 3.3); sovereign.position.copy(SOV); G.add(sovereign);
  var look = new THREE.Quaternion(), tmpO = new THREE.Object3D(), restDir = V(0, 0, -1);
  BB.updaters.push(function(t, dt){
    if (!G.visible) return;
    var cam = BB.camera.position;
    tmpO.position.copy(SOV); tmpO.lookAt(cam.x, Math.max(cam.y, 1.5), cam.z);
    /* turn only within ~75 degrees of its rest bearing up Fulton; beyond that it returns to the street */
    var to = V(cam.x - SOV.x, 0, cam.z - SOV.z).normalize();
    if (to.dot(restDir) < 0.25){ tmpO.lookAt(SOV.x + restDir.x, SOV.y - 0.2, SOV.z + restDir.z); }
    look.copy(tmpO.quaternion);
    sovereign.quaternion.slerp(look, BB.Q.shot ? 1 : Math.min(1, (dt || 0.016) * 1.8));
    var u = sovereign.userData;
    if (u.blink > 0){ u.blink = Math.max(0, u.blink - (dt || 0.016)); var k = Math.sin(Math.min(1, (0.45 - u.blink) / 0.45) * Math.PI); setLids(sovereign, Math.max(0, k)); }
  });
  /* two small witnesses: one in a Tin Building window watching the fish market corner, one in Wavertree's maintop
     watching the harbour mouth */
  var tin = BB.tin, wit = [];
  if (tin){ var w1 = flowerHead(1, 0.75); w1.position.set(tin.x0 + 6.5, 5.2, tin.z0 - 0.45); w1.lookAt(tin.x0 - 8, 1.2, tin.z0 - 14); G.add(w1); wit.push(w1); }
  var wv = BB.ships && BB.ships.wavertree;
  if (wv && wv.grp){ var w2 = flowerHead(2, 0.7); wv.grp.updateMatrixWorld(true); var wp = wv.grp.localToWorld(V(-wv.len * 0.02 + 0.7, wv.rig * 0.36, 0)); w2.position.copy(wp); w2.lookAt(-140, 20, 260); G.add(w2); wit.push(w2); }

  /* ================= 3. wheatpaste ================= */
  /* paper on a surface: the print itself is untouched; a thin paper sheet with a faint glue sheen and creases */
  var crease = (function(){
    var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d');
    x.fillStyle = 'rgb(128,128,255)'; x.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 26; i++){ var y = Math.random() * 256, a = (Math.random() - 0.5) * 0.4; x.strokeStyle = 'rgba(' + (128 + (Math.random() - 0.5) * 60 | 0) + ',' + (128 + (Math.random() - 0.5) * 60 | 0) + ',255,0.55)'; x.lineWidth = 1 + Math.random() * 2; x.beginPath(); x.moveTo(0, y); x.lineTo(256, y + a * 256); x.stroke(); }
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
  })();
  var paperBack = new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.9 });
  function paste(img, ar, w, x, y, z, ry, o){
    o = o || {};
    var h = w / ar, t = tex(img);
    var m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.82, metalness: 0, normalMap: crease, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 0.5 });
    var g = new THREE.Group();
    var sheetM = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); sheetM.receiveShadow = true; g.add(sheetM);
    if (o.margin){ var back = new THREE.Mesh(new THREE.PlaneGeometry(w + o.margin * 2, h + o.margin * 2), paperBack); back.position.z = -0.002; back.receiveShadow = true; g.add(back); }
    g.position.set(x, y, z); g.rotation.set(0, ry, (BB.hash(x, z) - 0.5) * 0.03);
    G.add(g); return g;
  }
  var P = D.pieces.reduce(function(a, p){ a[p.n] = p; return a; }, {});
  /* (a) the wheatpaste wall: plywood hoarding on the Beekman Street side of the 250 Water Street lot fence */
  var ply = BB.pbr('weathered_planks', { metal: 0, tint: 0xd8c6a8, scale: 1.2 });
  var WX = 135.2, WZ0 = -158, WZ1 = -126, WH = 2.6;
  var wall = new THREE.Mesh(BB.boxGeo(0.05, WH, WZ1 - WZ0), ply); wall.position.set(WX, WH / 2, (WZ0 + WZ1) / 2); wall.castShadow = wall.receiveShadow = true; G.add(wall);
  for (var pz = WZ0; pz <= WZ1; pz += 2.44){ var stud = new THREE.Mesh(BB.boxGeo(0.09, WH + 0.05, 0.09), M.timber); stud.position.set(WX + 0.06, WH / 2, pz); stud.castShadow = true; G.add(stud); }
  var WN = -Math.PI / 2, wx = WX - 0.035;
  var wallItems = [];
  paste(D.logo, 1, 2.0, wx, 1.4, -142, WN); wallItems.push({ id: 'logo', p: V(wx, 1.4, -142) });
  [[4614, -151.5, 1.75], [3248, -147.2, 1.25], [1970, -136.8, 1.75], [3763, -132.6, 1.25]].forEach(function(q){ var p = P[q[0]]; paste(p.img, p.ar, 1.8, wx, q[2], q[1], WN, { margin: 0.05 }); wallItems.push({ id: 'ny' + q[0], p: V(wx, q[2], q[1]) }); });
  D.marks.forEach(function(mk, i){ var zz = [-156.5, -145, -139, -128.6, -154.6, -144.4][i], yy = [1.35, 0.75, 0.8, 1.35, 1.4, 2.05][i]; paste(mk.img, mk.ar, 0.95, wx - 0.001 * i, yy, zz, WN); });
  /* (b) on the FDR columns at the passage: a MARKS sheet and the ghost shift */
  if (near[0]){ var c0 = near[0].c; paste(D.marks[1].img, D.marks[1].ar, 0.8, c0[0] - 0.49 * Math.cos(c0[2] + Math.PI / 2), 2.1, c0[1] + 0.49 * Math.sin(c0[2] + Math.PI / 2), c0[2] - Math.PI / 2); }
  /* (c) the fish market corner of the Tin Building: The Fish Market Crier and The Fish Market Ghost Shift */
  if (tin){
    paste(P[950].img, P[950].ar, 2.2, tin.x0 - 0.04, 2.1, tin.z0 + 7, -Math.PI / 2, { margin: 0.06 });
    paste(P[5019].img, P[5019].ar, 1.6, tin.x0 - 0.04, 1.9, tin.z0 + 10.2, -Math.PI / 2, { margin: 0.05 });
    BB.prop('rubber_boots', tin.x0 - 0.9, 0, tin.z0 + 7.8, 0.4, { pick: /_dirt/, centre: true, group: G });
    BB.prop('fishermans_hat', tin.x0 - 1.4, 0.03, tin.z0 + 8.4, 1.1, { group: G });
    BB.prop('wine_barrel_01', tin.x0 - 1.6, 0, tin.z0 + 6.6, 0.2, { group: G, pick: /^wine_barrel_01(_base|_Lid)?$/ });
  }
  /* (d) museum style placards: The Lightship beside Ambrose's gangway, the lighthouse piece beside the lighthouse */
  function placard(p, x, z, ry){
    var g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; G.add(g);
    var post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.0, 10), M.blackIron); post.position.y = 0.5; post.castShadow = true; g.add(post);
    var c = document.createElement('canvas'); c.width = 1024; c.height = 768; var x2 = c.getContext('2d');
    x2.fillStyle = '#0d1218'; x2.fillRect(0, 0, 1024, 768);
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    var im = new Image(); BB.pending++;
    im.onload = function(){ var w = 960, h = w / p.ar; x2.drawImage(im, 32, 32, w, h); x2.fillStyle = '#efe9dc'; x2.font = '600 40px Archivo, sans-serif'; x2.fillText(p.t, 32, 32 + h + 66); x2.font = '400 26px "JetBrains Mono", monospace'; x2.fillStyle = '#9fb3b8'; x2.fillText('NEW YORKERS by MLow  No. ' + p.n + '  ' + p.f, 32, 32 + h + 112); t.needsUpdate = true; BB.pending--; };
    im.onerror = function(){ BB.pending--; }; im.src = p.img;
    var panel = new THREE.Mesh(BB.boxGeo(0.8, 0.6, 0.03), [M.blackIron, M.blackIron, M.blackIron, M.blackIron, new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 }), M.blackIron]);
    panel.position.set(0, 1.12, 0); panel.rotation.x = -0.5; panel.castShadow = true; g.add(panel);
    return g;
  }
  placard(P[1846], -7.6, 103.5, Math.PI * 0.75);
  var lh = BB.lighthouse || { x: 56.5, z: -139.8 };
  placard(P[2557], lh.x + 3.4, lh.z + 2.6, -Math.PI * 0.7);
  /* (e) The Chantey Sing on the Pier 16 shed */
  paste(P[2229].img, P[2229].ar, 1.7, -14.96, 1.75, 92.5, -Math.PI / 2, { margin: 0.05 });

  /* ================= 4. MLow time and Pizza Rat ================= */
  /* a two faced cast iron post clock at the mouth of the passage; both faces read 4:20, as the clock man's always do */
  function clockFace(){
    var c = document.createElement('canvas'); c.width = c.height = 512; var x = c.getContext('2d');
    x.fillStyle = '#f2eee4'; x.beginPath(); x.arc(256, 256, 250, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#141414'; x.lineWidth = 6; x.beginPath(); x.arc(256, 256, 236, 0, Math.PI * 2); x.stroke();
    var R = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    x.fillStyle = '#141414'; x.font = '600 46px Didot, "Bodoni 72", "Times New Roman", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (var i = 0; i < 12; i++){ var a = i / 12 * Math.PI * 2; x.fillText(R[i], 256 + Math.sin(a) * 190, 256 - Math.cos(a) * 190); }
    for (i = 0; i < 60; i++){ var b = i / 60 * Math.PI * 2, r0 = i % 5 ? 226 : 214; x.lineWidth = i % 5 ? 2 : 5; x.beginPath(); x.moveTo(256 + Math.sin(b) * r0, 256 - Math.cos(b) * r0); x.lineTo(256 + Math.sin(b) * 234, 256 - Math.cos(b) * 234); x.stroke(); }
    function hand(ang, len, w){ x.save(); x.translate(256, 256); x.rotate(ang); x.fillStyle = '#101010'; x.beginPath(); x.moveTo(-w, 18); x.lineTo(w, 18); x.lineTo(w * 0.4, -len); x.lineTo(-w * 0.4, -len); x.closePath(); x.fill(); x.restore(); }
    hand((4 + 20 / 60) / 12 * Math.PI * 2, 120, 9);   /* hour: just past the 4 */
    hand(20 / 60 * Math.PI * 2, 182, 6);             /* minute: on the 4 */
    /* the evil eye at the arbor */
    x.fillStyle = '#1f5fd6'; x.beginPath(); x.arc(256, 256, 22, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(256, 256, 14, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#5fb8f0'; x.beginPath(); x.arc(256, 256, 10, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#05070c'; x.beginPath(); x.arc(256, 256, 5, 0, Math.PI * 2); x.fill();
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  var CK = V(21.6, 0, -13.4);
  var clock = new THREE.Group(); clock.position.copy(CK); clock.rotation.y = 0.12; G.add(clock);
  var cpost = new THREE.Mesh(new THREE.LatheGeometry([[0.26, 0], [0.26, 0.1], [0.2, 0.18], [0.18, 0.7], [0.12, 0.85], [0.09, 1.1], [0.085, 3.3], [0.13, 3.42], [0.13, 3.5]].map(function(q){ return new THREE.Vector2(q[0], q[1]); }), 18), M.ironGreen);
  cpost.castShadow = true; clock.add(cpost);
  var drum = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.26, 40), M.ironGreen); drum.rotation.x = Math.PI / 2; drum.position.y = 4.05; drum.castShadow = true; clock.add(drum);
  var cfMat = new THREE.MeshStandardMaterial({ map: clockFace(), roughness: 0.35, emissive: 0xfff1d6, emissiveIntensity: 0 });
  BB.updaters.push(function(){ cfMat.emissiveIntensity = CU.uNight.value * 0.55; });
  [1, -1].forEach(function(sd){ var f = new THREE.Mesh(new THREE.CircleGeometry(0.46, 48), cfMat); f.position.set(0, 4.05, sd * 0.135); f.rotation.y = sd > 0 ? 0 : Math.PI; clock.add(f);
    var bez = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.035, 8, 48), M.brass); bez.position.set(0, 4.05, sd * 0.14); clock.add(bez); });
  var finial = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 12), M.ironGreen); finial.position.y = 4.72; clock.add(finial);
  /* Pizza Rat by the granite seat on Fulton: a scanned rat hauling a slice */
  var RAT = V(23.15, 0, -41.1);
  BB.prop('street_rat', RAT.x, 0, RAT.z, -2.2, { s: 1.6, group: G });
  var sliceS = new THREE.Shape(); sliceS.moveTo(0, 0); sliceS.lineTo(0.09, 0.2); sliceS.quadraticCurveTo(0, 0.225, -0.09, 0.2); sliceS.lineTo(0, 0);
  var sliceG = new THREE.ExtrudeGeometry(sliceS, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
  var slice = new THREE.Mesh(sliceG, [new THREE.MeshStandardMaterial({ color: 0xe8b84a, roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: 0xb87a3a, roughness: 0.8 })]);
  slice.rotation.set(-Math.PI / 2 + 0.12, 0, 0.9); slice.position.set(RAT.x + 0.14, 0.03, RAT.z - 0.1); slice.castShadow = true; G.add(slice);
  [[0.03, 0.1], [-0.02, 0.15], [0.01, 0.06]].forEach(function(q){ var pp = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.004, 12), new THREE.MeshStandardMaterial({ color: 0x9a2a1c, roughness: 0.5 })); pp.position.set(q[0], 0, 0.02); slice.add(pp); pp.rotation.x = Math.PI / 2; pp.position.set(q[0], q[1], 0.018); });

  /* ================= 5. stickers ================= */
  /* die cut NEW YORKERS stickers on lamp posts along Fulton and on a utility cabinet, and the stacked skyline logo
     slapped on the clock post */
  var stk = (BB.lampHeads || []).filter(function(q){ return Math.abs(q[0] - 22) < 14 && q[2] > -100 && q[2] < 0; }).slice(0, 6);
  stk.forEach(function(q, i){
    var s = D.stickers[i % D.stickers.length], t = tex(s.img), w = 0.16;
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / s.ar), new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.4, roughness: 0.45, side: THREE.DoubleSide }));
    var a = q[3] + Math.PI;
    m.position.set(q[0] + Math.sin(a) * 0.07, 1.55 + (i % 3) * 0.12, q[2] + Math.cos(a) * 0.07); m.rotation.y = a; G.add(m);
  });
  var logoT = tex(D.logo);
  var lstk = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshStandardMaterial({ map: logoT, roughness: 0.45 }));
  lstk.position.set(0, 1.7, 0.092); clock.add(lstk);

  /* ================= 6. eggs: hidden hit zones, a glint, a card ================= */
  var EGGS = [
    { id: 'flower', at: SOV, r: 2.0, t: 'The Open Eye Flower', k: 'MLow', s: 'The witness at the threshold. Where Fulton Street runs out under the FDR to the river, the paint comes up out of the passage and one flower watches the street. Click it again and it blinks.' },
    { id: 'clock', at: V(CK.x, 4.05, CK.z), r: 0.9, t: 'MLow time', k: 'MLow', s: 'Both faces read 4:20. They always do when the clock man is about.' },
    { id: 'rat', at: V(RAT.x, 0.15, RAT.z), r: 0.7, t: 'Pizza Rat', k: 'New York', s: 'A slice, a rat and a long way home. New York\'s most watched commute, 2015, still hauling on Fulton Street.' },
    { id: 'logo', at: wallItems[0].p, r: 1.3, t: 'N3W YORKERS', k: 'MLow', s: 'The stacked skyline: N3W over the eye flower, water towers, the train, BY MLOW. Pasted up on the 250 Water Street hoarding with the rest of the wall.' },
    { id: 'ny1846', at: V(-7.6, 1.1, 103.5), r: 0.9, p: 1846 },
    { id: 'ny2557', at: V(lh.x + 3.4, 1.1, lh.z + 2.6), r: 0.9, p: 2557 },
    { id: 'ny950', at: tin ? V(tin.x0 - 0.05, 2.1, tin.z0 + 7) : null, r: 1.4, p: 950 },
    { id: 'ny5019', at: tin ? V(tin.x0 - 0.05, 1.9, tin.z0 + 10.2) : null, r: 1.0, p: 5019 },
    { id: 'ny2229', at: V(-14.96, 1.75, 92.5), r: 1.0, p: 2229 },
    { id: 'ny4614', at: V(wx, 1.75, -151.5), r: 1.0, p: 4614 },
    { id: 'ny3248', at: V(wx, 1.25, -147.2), r: 1.0, p: 3248 },
    { id: 'ny1970', at: V(wx, 1.75, -136.8), r: 1.0, p: 1970 },
    { id: 'ny3763', at: V(wx, 1.25, -132.6), r: 1.0, p: 3763 }
  ].filter(function(e){ return e.at; });
  BB.eggs = EGGS;
  var hitMat = new THREE.MeshBasicMaterial({ visible: false }), hits = [];
  EGGS.forEach(function(e){ var s = new THREE.Mesh(new THREE.SphereGeometry(e.r, 10, 8), hitMat); s.position.copy(e.at); s.userData.egg = e; G.add(s); hits.push(s); });
  /* glints: a faint twinkle at each egg, rarely */
  var gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute([].concat.apply([], EGGS.map(function(e){ return [e.at.x, e.at.y + e.r * 0.4, e.at.z]; })), 3));
  var glMat = new THREE.PointsMaterial({ color: 0xbfe9ff, size: 0.22, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  G.add(new THREE.Points(gl, glMat));
  BB.updaters.push(function(t){ glMat.opacity = BB.Q.shot ? 0 : Math.pow(Math.max(0, Math.sin(t * 0.9)), 18) * 0.9; });
  var found = {};
  try { found = JSON.parse(localStorage.getItem('seaport_eggs') || '{}'); } catch(e){ found = {}; }
  function save(){ try { localStorage.setItem('seaport_eggs', JSON.stringify(found)); } catch(e){} }
  BB.eggCount = function(){ return Object.keys(found).filter(function(k){ return EGGS.some(function(e){ return e.id === k; }); }).length; };
  var card = document.getElementById('eggCard');
  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function showCard(e){
    if (!card) return;
    var p = e.p ? P[e.p] : null, html = '<button class="x" aria-label="Close">Close</button>';
    if (p){ html += '<img src="' + esc(p.img) + '" alt="">' + '<h4>' + esc(p.t) + '</h4><div class="meta">NEW YORKERS by MLow, No. ' + p.n + ', ' + esc(p.f) + ', era ' + esc(p.era) + '</div><p>' + esc(p.story) + '</p>'; }
    else { if (e.id === 'logo') html += '<img src="' + esc(D.logo) + '" alt="" class="sq">'; html += '<h4>' + esc(e.t) + '</h4><div class="meta">' + esc(e.k) + '</div><p>' + esc(e.s) + '</p>'; }
    html += '<div class="meta">Egg ' + BB.eggCount() + ' of ' + EGGS.length + ' found. Art layer, not part of the site record.</div>';
    card.innerHTML = html; card.classList.add('on');
    card.querySelector('.x').onclick = function(){ card.classList.remove('on'); };
  }
  BB.showEgg = function(id){ var e = EGGS.filter(function(x){ return x.id === id; })[0]; if (e){ found[e.id] = 1; save(); showCard(e); if (BB.onEggs) BB.onEggs(); } };
  var rc = new THREE.Raycaster(), down = null, el = BB.renderer.domElement;
  el.addEventListener('pointerdown', function(ev){ down = [ev.clientX, ev.clientY]; });
  el.addEventListener('pointerup', function(ev){
    if (!down || !G.visible) return; var moved = Math.hypot(ev.clientX - down[0], ev.clientY - down[1]); down = null; if (moved > 6) return;
    var r = el.getBoundingClientRect(); rc.setFromCamera(new THREE.Vector2((ev.clientX - r.left) / r.width * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), BB.camera);
    var h = rc.intersectObjects(hits, false)[0]; if (!h) return;
    var e = h.object.userData.egg;
    if (e.id === 'flower') sovereign.userData.blink = 0.45;
    BB.showEgg(e.id);
  });
  BB.setMlow = function(on){ G.visible = on; if (!on && card) card.classList.remove('on'); };
  BB.setMlow(BB.Q.eggs !== '0');
})();
