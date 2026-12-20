/* mlow.js: the MLow layer. An art layer laid over the surveyed Seaport, never part of the site record: nothing here is
   a store, a sign or a claim about December 2026 (BUILD_NOTES.md lists it apart). Toggle: the MLow layer button, or ?eggs=0.
   Language: apply-mlow-impermanent-vision. The scene stays at Whisper; one threshold blooms.
     THRESHOLD  the passage under the FDR Drive where Fulton Street runs out to the river. A world space contour field
                attracted to the passage paints the viaduct's underside, the nearest columns and the setts beneath it,
                pulled toward midnight navy so the electric lines sit in a void; coverage is 0 elsewhere.
     DRIPS      physical geometry down the column casings beside the passage, never across it, pooling on the setts.
     WITNESS    one sovereign Open Eye Flower on a stem at the threshold, watching Fulton Street, and no other flower
                anywhere (one sovereign, audit fix 7). Unlit paint so street lamps never turn it sepia; a ring of
                curled 3D petals behind MLow's painted head; a wet eyeball that tracks the visitor on its own, with
                saccades, ahead of the slow head; bone lids that blink when it is clicked.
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
          '  if (uCov < 0.9) cov *= smoothstep(0.42, 0.62, fbm(vFW * 0.45 + 3.0) * 0.7 + (1.0 - d / uR) * 0.55);',   /* ragged, soaking edge on the setts, never a disc */
          '  float f = field(vFW); float k = f * 12.0, w = fwidth(k);',
          '  float l = 1.0 - smoothstep(0.35, 1.05, (0.5 - abs(fract(k) - 0.5)) / max(w, 1e-4));',
          '  float major = 1.0 - smoothstep(0.7, 1.6, (0.5 - abs(fract(k / 5.0) - 0.5)) * 5.0 / max(w, 1e-4));',
          '  float fade = 1.0 - smoothstep(0.25, 0.7, w);',
          '  gLine = clamp(max(l * 0.6 * fade, major * (1.0 - smoothstep(0.6, 1.6, w))), 0.0, 1.0);',
          '  float near = exp(-d / 7.0), vein = smoothstep(0.62, 0.7, fbm(vFW * 0.5 + 9.0));',
          '  gCol = mix(vec3(0.161, 0.384, 1.0), vec3(0.0, 0.898, 1.0), near);',
          '  gCol = mix(gCol, vec3(1.0, 0.18, 0.39), vein * 0.85);',
          '  gCol = mix(gCol, vec3(0.745, 0.522, 0.298), step(0.93, fh(floor(vec3(k)))) * 0.6);',
          '  vec3 base = mix(vec3(0.0045, 0.012, 0.045), vec3(0.0012, 0.002, 0.006), 1.0 - near);',
          '  diffuseColor.rgb = mix(base, gCol * 0.6, gLine);',
          '  diffuseColor.a = cov * (uCov < 0.9 ? (0.3 + 0.7 * gLine) : (0.78 + 0.22 * gLine)); if (diffuseColor.a < 0.01) discard; }'].join('\n'))
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = gCol * gLine * (0.55 * uNight * uNight);   /* audit: lines bloomed thick at night */');
    };
    return m;
  }
  var cmUnder = contourMat(1.0, 19), cmCol = contourMat(1.0, 17), cmGround = contourMat(0.8, 8.4);
  /* underside of the viaduct over the passage, between the girders */
  var under = new THREE.Mesh(new THREE.PlaneGeometry(46, 26), cmUnder);
  under.rotation.x = Math.PI / 2; under.position.set(TH.x, FDR_Y - 0.47, TH.z); under.renderOrder = 3; G.add(under);
  /* the setts under the passage */
  var grd = new THREE.Mesh(new THREE.CircleGeometry(8.5, 72), cmGround);
  grd.rotation.x = -Math.PI / 2; grd.position.set(TH.x, 0.03, TH.z); grd.renderOrder = 2; grd.receiveShadow = true; G.add(grd);
  /* skins on the columns nearest the passage, and drips down their casings */
  var near = (BB.fdrCols || []).map(function(c){ return { c: c, d: Math.hypot(c[0] - TH.x, c[1] - TH.z) }; }).filter(function(o){ return o.d < 22; }).sort(function(a, b){ return a.d - b.d; });
  var dripMats = [PAL.cobalt, PAL.navy, PAL.pink, PAL.cyan].map(function(c){ return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, metalness: 0 }); });
  /* audit 2: the length is built into the geometry (scaling stretched the bulb into a needle); 6 to 10 cm runs, a 14 cm bulb */
  function dripGeo(len, r0){
    var pts = [], n = 18; for (var i = 0; i <= n; i++){ var y = i / n * len, t = i / n;
      var r = r0 * (1.0 - 0.25 * t) + 0.012 * Math.sin(y * 7.0); if (y > len - 0.22) r += 0.075 * Math.sin((y - (len - 0.22)) / 0.22 * Math.PI * 0.85); pts.push(new THREE.Vector2(r, -y)); }
    pts.push(new THREE.Vector2(0.0, -len - 0.03)); return new THREE.LatheGeometry(pts, 10);
  }
  near.forEach(function(o, ci){
    var c = o.c, h = FDR_Y - 3.0;
    var skin = new THREE.Mesh(BB.boxGeo(0.94, h, 0.94), cmCol); skin.position.set(c[0], h / 2, c[1]); skin.rotation.y = c[2]; skin.renderOrder = 3; G.add(skin);
    if (ci > 3) return;
    /* the sagging curtain where the paint left the cap */
    var cur = new THREE.Mesh(BB.boxGeo(1.0, 0.16, 1.0), dripMats[ci % 4]); cur.position.set(c[0], h - 0.06, c[1]); cur.rotation.y = c[2]; G.add(cur);
    /* drips: 9 to 14 per column, from the cap down each face, the longest pooling on the setts */
    var nd = 9 + Math.floor(BB.hash(ci, 4) * 6), ca = Math.cos(c[2]), sa = Math.sin(c[2]);
    for (var k = 0; k < nd; k++){
      var face = Math.floor(BB.hash(k, ci + 11) * 4), along = (BB.hash(k, ci + 3) - 0.5) * 0.8, len = 0.4 + Math.pow(BB.hash(k, ci + 7), 2) * (h - 0.6);
      var lx = [0.475, -0.475, along, along][face], lz = [along, along, 0.475, -0.475][face];
      var x = c[0] + lx * ca + lz * sa, z = c[1] - lx * sa + lz * ca;
      var dm = new THREE.Mesh(dripGeo(len, 0.05 + 0.03 * BB.hash(k, ci + 9)), dripMats[k % 4]); dm.position.set(x, h - 0.02, z); dm.castShadow = true; G.add(dm);
      if (len > h - 1.2){
        var pool = new THREE.Mesh(new THREE.CylinderGeometry(0.3 + BB.hash(k, 5) * 0.35, 0.34 + BB.hash(k, 5) * 0.35, 0.018, 24), dripMats[k % 4]);
        pool.position.set(x + (x - c[0]) * 0.4, 0.035, z + (z - c[1]) * 0.4); pool.scale.set(1, 0.7, 1); G.add(pool);
      }
    }
  });

  /* ================= 2. the Open Eye Flower ================= */
  /* Built to stay uncanny, botanical and watchful (audit fix 7): every surface that carries paint is unlit, so the
     sodium of the street lamps can never turn it sepia; MLow's own painted head (his motif sheet) sits in a ring of
     curled, veined 3D petals graded navy to violet to cobalt and hot pink with bone edges; the centre is a real wet
     eyeball that tracks the visitor on its own, jumping in saccades well ahead of the slow head; bone lids blink. */
  var FLW = { tone: 1 };
  function irisTex(){
    var c = document.createElement('canvas'); c.width = 1024; c.height = 512; var x = c.getContext('2d'), H = 512, Wd = 1024;
    x.fillStyle = '#ece6da'; x.fillRect(0, 0, Wd, H);
    /* veins creeping up from the back of the eye toward the iris */
    x.strokeStyle = 'rgba(170,40,48,0.45)';
    for (var i = 0; i < 46; i++){ var u = BB.hash(i, 61) * Wd, y = H * (0.55 + BB.hash(i, 62) * 0.4); x.lineWidth = 0.6 + BB.hash(i, 63) * 1.6; x.beginPath(); x.moveTo(u, y);
      for (var k = 0; k < 6; k++){ u += (BB.hash(i, k + 70) - 0.5) * 40; y -= H * 0.05 * (0.6 + BB.hash(k, i) * 0.8); x.lineTo(u, y); if (y < H * 0.22) break; } x.stroke(); }
    /* iris band (the pole of the sphere): radial fibres as meridian stripes, cobalt to cyan, copper flecks at the collarette */
    for (var u2 = 0; u2 < Wd; u2 += 2){ var h = BB.hash(u2, 64); x.fillStyle = h < 0.45 ? '#1f4fe0' : h < 0.75 ? '#12b8e8' : h < 0.93 ? '#0a2a8a' : '#6f23a8'; x.fillRect(u2, H * 0.06, 2, H * 0.11 * (0.85 + 0.15 * BB.hash(u2, 65))); }
    for (u2 = 0; u2 < Wd; u2 += 6) if (BB.hash(u2, 66) > 0.7){ x.fillStyle = '#be854c'; x.fillRect(u2, H * 0.066, 4, H * 0.02); }
    x.fillStyle = '#05091a'; x.fillRect(0, H * 0.165, Wd, H * 0.022);           /* the dark limbal ring */
    x.fillStyle = '#020306'; x.fillRect(0, 0, Wd, H * 0.062);                   /* pupil */
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  function petalRing(n, len, wid, z0, tilt, seed, mat){
    var shape = new THREE.Shape(); shape.moveTo(0, 0);
    shape.bezierCurveTo(wid * 0.75, len * 0.18, wid * 0.62, len * 0.78, 0, len);
    shape.bezierCurveTo(-wid * 0.62, len * 0.78, -wid * 0.75, len * 0.18, 0, 0);
    var C = [new THREE.Color(0x030a1f), new THREE.Color(0x13246e), new THREE.Color(0x2962ff), new THREE.Color(0x1c3fb8), new THREE.Color(0xe8e2d4), new THREE.Color(0x00c8e0)];   /* audit 2: navy to cobalt, bone veins, no pink */
    var parts = [];
    for (var i = 0; i < n; i++){
      var g = new THREE.ShapeGeometry(shape, 18).toNonIndexed(), p = g.attributes.position, col = [], tipC = (i + seed) % 3 ? C[2] : C[3];
      var Lf = 0.72 + 0.5 * BB.hash(i, seed + 40), curl = 0.7 + 0.9 * BB.hash(i, seed + 41), torn = BB.hash(i, seed + 42) > 0.6, twist = (BB.hash(i, seed + 43) - 0.5) * 0.9;
      for (var k = 0; k < p.count; k++){
        var px = p.getX(k), py = p.getY(k), t = py / len, hw = Math.max(1e-3, wid * 0.62 * Math.sin(Math.PI * Math.min(0.999, Math.max(0.001, t)))), e = Math.min(1, Math.abs(px) / hw);
        /* cup forward, curl the tip back, ripple the edge */
        var tear = torn && t > 0.78 && Math.abs(px - wid * 0.12) < wid * 0.09 * (t - 0.78) / 0.22 ? 1 : 0;   /* a split in the tip */
        p.setY(k, py * Lf);
        p.setZ(k, len * Lf * (0.5 * t * t - curl * Math.pow(Math.max(0, t - 0.62) / 0.38, 2) * 0.42) + 0.08 * len * Math.sin(px / wid * 9.0 + i) * t * e + twist * px * t);
        p.setX(k, px * (1 - 0.22 * t * t) * (tear ? 0.0 : 1));
        var c3 = t < 0.5 ? C[0].clone().lerp(C[1], t / 0.5) : C[1].clone().lerp(tipC, (t - 0.5) / 0.5);
        c3.lerp(C[4], Math.pow(e, 8) * 0.22 * t);                                   /* bone edge */
        var vein = Math.abs(Math.sin((px / wid) * 7.5 + t * 2.0)); if (vein < 0.06 && t > 0.15) c3.lerp(C[4], 0.35 * t);   /* bone veins */
        if (Math.abs(px) < wid * 0.03) c3.lerp(C[5], 0.4 * Math.min(1, t * 1.6)); /* the cyan midrib */
        c3.multiplyScalar(0.12 + 0.5 * Math.pow(t, 0.9));                           /* deep at the throat */
        col.push(c3.r, c3.g, c3.b);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.rotateX(-tilt); g.rotateZ(i / n * Math.PI * 2 + seed * 0.37); g.translate(0, 0, z0);
      parts.push(g);
    }
    var m = new THREE.Mesh(THREE.BufferGeometryUtils.mergeGeometries(parts, false), mat); m.castShadow = true; return m;
  }
  function flowerHead(idx, W){
    var head = new THREE.Group();
    var petalMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62, metalness: 0, envMapIntensity: 0.8 });
    /* lit and shaded like a living thing, with a low glow of its own so street sodium can never turn it sepia (audit 2) */
    petalMat.onBeforeCompile = function(sh){ sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * 0.3;'); };
    head.add(petalRing(9, W * 0.66, W * 0.24, -0.16 * W, 0.35, 1, petalMat));
    head.add(petalRing(11, W * 0.54, W * 0.18, -0.1 * W, 0.2, 2, petalMat));
    /* MLow's painted head, unlit, on a cupped and rippled surface */
    var t = tex('assets/eggs/open_eye_flowers_ref.png'); t.repeat.set(635 / 1905, 1); t.offset.set(idx * 635 / 1905, 0);
    var Wd = W * 0.4, H = Wd * 826 / 635, g = new THREE.PlaneGeometry(Wd, H, 48, 48), p = g.attributes.position;
    for (var i = 0; i < p.count; i++){
      var x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y) / (Wd / 2), a = Math.atan2(y, x);
      p.setZ(i, 0.36 * (Wd / 2) * r * r + 0.05 * Wd * Math.sin(a * 6.0) * r * r - 0.05 * Wd * Math.exp(-r * r * 30.0));
    }
    g.computeVertexNormals();
    var discMat = new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.45, side: THREE.DoubleSide, color: 0x56628a });   /* bone grey, not daisy white */
    var disc = new THREE.Mesh(g, discMat); disc.castShadow = true; head.add(disc);
    /* the eyeball: wet, real, and looking at you */
    var ri = W * 0.105, eyeZ = ri * 0.15;
    var eyeG = new THREE.SphereGeometry(ri, 48, 32); eyeG.rotateX(Math.PI / 2);
    var it = irisTex();
    var eyeMat = new THREE.MeshPhysicalMaterial({ map: it, emissiveMap: it, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 });
    var eye = new THREE.Mesh(eyeG, eyeMat); eye.position.z = eyeZ; head.add(eye);
    /* the lids: two bone shells that meet over the eye; k = 0 open (hidden), 1 shut */
    var lidMat = new THREE.MeshStandardMaterial({ color: 0xb89a9a, roughness: 0.35, side: THREE.DoubleSide });
    /* the collar: fleshy swollen lids round the eye instead of a ring of white petals (audit 2) */
    var collar = new THREE.Mesh(new THREE.TorusGeometry(ri * 1.12, ri * 0.32, 18, 48), new THREE.MeshStandardMaterial({ color: 0x8c6470, roughness: 0.32, emissive: 0x1a0a10 }));
    collar.scale.set(1.05, 0.7, 0.9); collar.position.z = eyeZ; collar.castShadow = true; head.add(collar);
    for (var vv = 0; vv < 14; vv++){ var va = vv / 14 * Math.PI * 2, vein = new THREE.Mesh(new THREE.CylinderGeometry(ri * 0.012, ri * 0.02, ri * 0.5, 5), new THREE.MeshBasicMaterial({ color: 0x5a0c1a })); vein.position.set(Math.cos(va) * ri * 1.35, Math.sin(va) * ri * 0.85, eyeZ + ri * 0.12); vein.rotation.z = va - Math.PI / 2; head.add(vein); }
    var lids = [1, -1].map(function(sd){
      var lid = new THREE.Mesh(new THREE.SphereGeometry(ri * 1.08, 32, 12, 0, Math.PI, 0, Math.PI / 2), lidMat);
      lid.rotation.z = sd > 0 ? 0 : Math.PI; lid.rotation.x = Math.PI / 2;
      var piv = new THREE.Group(); piv.position.z = eyeZ; piv.add(lid); piv.userData.sd = sd; head.add(piv); return piv;
    });
    head.userData = { lids: lids, blink: 0, eye: eye, mats: [petalMat, discMat, lidMat] };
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
  var sovereign = BB.sovereign = flowerHead(0, 3.3); sovereign.position.copy(SOV); G.add(sovereign);
  var look = new THREE.Quaternion(), tmpO = new THREE.Object3D(), restDir = V(0, 0, -1), eyeTgt = V(0, 0, 0), eyeQ = new THREE.Quaternion(), Z1 = V(0, 0, 1);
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
    /* the eye: its own target with saccades, fast, clamped to 40 degrees off the face */
    var now = BB.Q.shot ? 0 : t;
    if (!u.sac) u.sac = [0, 0, 0];
    if (now > (u.nextSac || 0)){ u.nextSac = now + 0.9 + BB.hash(Math.floor(now * 10), 3) * 2.4; u.sac = BB.Q.shot ? [0, 0, 0] : [(BB.hash(now, 1) - 0.5) * 0.9, (BB.hash(now, 2) - 0.5) * 0.5, 0]; }
    eyeTgt.set(cam.x + u.sac[0], cam.y + u.sac[1], cam.z);
    sovereign.updateMatrixWorld(true);
    var lp = sovereign.worldToLocal(eyeTgt.clone()).normalize();
    if (lp.z < 0.77){ lp.z = 0.77; var r2 = Math.hypot(lp.x, lp.y) || 1; lp.x *= 0.638 / r2; lp.y *= 0.638 / r2; }
    eyeQ.setFromUnitVectors(Z1, lp);
    u.eye.quaternion.slerp(eyeQ, BB.Q.shot ? 1 : Math.min(1, (dt || 0.016) * 22));
    var tone = 1 - 0.22 * CU.uNight.value; u.mats.forEach(function(m){ if (!m.userData.c0) m.userData.c0 = m.color.clone(); m.color.copy(m.userData.c0).multiplyScalar(tone); });   /* keep each base tint (the disc is bone grey, not daisy white) */
    if (u.blink > 0){ u.blink = Math.max(0, u.blink - (dt || 0.016)); var k = Math.sin(Math.min(1, (0.45 - u.blink) / 0.45) * Math.PI); setLids(sovereign, Math.max(0, k)); }
  });
  /* round 5 (audit 2026-12-20): the Open Eye Flower moment at arrival. One sovereign only stays the rule, so the moment
     is the sovereign itself: when Fulton Street is first on screen its two petal rings unfurl from a tight bud, the head
     swells to 1.5x and back, and the lids open on the eye, then it settles to the witness it always is. 2.6 s, once.
     Any key, click, tap or wheel skips it; reduced motion, ?shot=1, film renders and the layer switched off get it
     settled at once; nothing runs once it has settled. */
  (function(){
    var u = sovereign.userData, rings = [sovereign.children[0], sovereign.children[1]], disc = sovereign.children[2];
    var reduced = BB.Q.shot || new URLSearchParams(location.search).get('film') === '1' || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    var B = BB.sovBloom = { state: 'idle', t: 0 }, seen = true, END = 2.6;
    function ease(x){ return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
    function back(x){ var c = 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }
    function c01(x){ return x < 0 ? 0 : x > 1 ? 1 : x; }
    function pose(t){
      rings.forEach(function(r, i){ var e = back(c01((t - i * 0.12) / 1.3)); r.scale.setScalar(Math.max(0.05, 0.12 + 0.88 * e)); r.rotation.z = (1 - e) * (i ? -0.8 : 0.8); });
      disc.scale.setScalar(Math.max(0.05, 0.35 + 0.65 * ease(c01(t / 0.9))));
      sovereign.scale.setScalar(1 + 0.5 * Math.sin(Math.PI * c01(t / END)));
      setLids(sovereign, t >= END ? 0 : 1 - ease(c01((t - 0.55) / 0.6)));
    }
    var evs = ['keydown', 'pointerdown', 'wheel', 'touchstart'];
    function skip(){ if (B.state === 'run') finish(); }
    function finish(){ if (B.state === 'done') return; B.state = 'done'; pose(END); evs.forEach(function(n){ removeEventListener(n, skip, { capture: true }); }); }
    B.finish = finish;
    if (reduced || !G.visible){ finish(); return; }
    pose(0);
    if ('IntersectionObserver' in window){ seen = false; new IntersectionObserver(function(es){ seen = es[0].intersectionRatio > 0.4; }, { threshold: [0, 0.4, 0.7] }).observe(BB.canvas); }
    BB.updaters.push(function(t, dt){
      if (B.state === 'done') return;
      if (!G.visible){ finish(); return; }
      if (B.state === 'idle'){
        if (!window.__BB_READY || !seen || document.visibilityState !== 'visible') return;
        B.state = 'run'; B.t = 0; evs.forEach(function(n){ addEventListener(n, skip, { passive: true, capture: true }); });
      }
      B.t += Math.min(dt || 0, 0.1); pose(B.t);
      if (B.t >= END) finish();
    });
  })();
  var tin = BB.tin;   /* (the two small witness flowers are gone: one sovereign only, audit fix 7) */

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
  /* Firefly murals (2026-12-11, Nano Banana 2 in Firefly from MLow's Impermanent Vision references): one painted on the
     plywood under the pasteups, one on the blank party wall that looks over the 250 Water Street lot */
  (function(){
    var tl = new THREE.TextureLoader();
    var t1 = tl.load('assets/firefly/hoard_mural.jpg'); t1.colorSpace = THREE.SRGBColorSpace; t1.anisotropy = 8;
    var mw = WH * 4.03, m1 = new THREE.Mesh(new THREE.PlaneGeometry(mw, WH - 0.04), new THREE.MeshStandardMaterial({ map: t1, roughness: 0.78, metalness: 0 }));
    m1.position.set(WX - 0.029, WH / 2, WZ1 - 0.1 - mw / 2); m1.rotation.y = -Math.PI / 2; m1.receiveShadow = true; G.add(m1);
    var t2 = tl.load('assets/firefly/party_wall_mural.jpg'); t2.colorSpace = THREE.SRGBColorSpace; t2.anisotropy = 8;
    var PW = 13.2, PH = PW * 2048 / 1529, px = 144.5, pz = -111.6 + (px - 138) * 0.1 - 0.06;
    var m2 = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshStandardMaterial({ map: t2, roughness: 0.85, metalness: 0, emissiveMap: t2, emissive: 0xffffff, emissiveIntensity: 0 }));
    m2.position.set(px, 0.6 + PH / 2, pz); m2.rotation.y = Math.atan2(0.1, -1); m2.receiveShadow = true; G.add(m2);
    var pl = BB.onLight; BB.onLight = function(p){ if (pl) pl(p); m2.material.emissiveIntensity = 0.12 * Math.max(0, Math.min(1, (1.2 - p.sunI) / 1.2)); };
  })();
  /* two clamp work lamps on the hoarding so the wall still reads after dark (audit 2) */
  var wlamps = [];
  [WZ0 + 9, WZ1 - 9].forEach(function(lz){
    var arm = new THREE.Mesh(BB.lineTube(V(WX - 0.04, WH + 0.02, lz), V(WX - 1.1, WH + 0.45, lz), 0.02, 6), M.blackIron); G.add(arm);
    var head = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 0.22, 16, 1, true), M.blackIron); head.position.set(WX - 1.15, WH + 0.42, lz); head.rotation.z = -0.9; G.add(head);
    var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff4e6 })); bulb.position.set(WX - 1.2, WH + 0.38, lz); G.add(bulb);
    var sl = new THREE.SpotLight(0xfff0dc, 0, 16, 0.95, 0.55, 1.6); sl.position.set(WX - 1.2, WH + 0.38, lz); sl.target.position.set(WX, 1.0, lz); G.add(sl); G.add(sl.target);
    wlamps.push({ l: sl, b: bulb });
  });
  var prevL2 = BB.onLight;
  BB.onLight = function(p){ if (prevL2) prevL2(p); var dk = Math.max(0, Math.min(1, (1.2 - p.sunI) / 1.2)); wlamps.forEach(function(w){ w.l.intensity = 55 * dk; w.b.visible = dk > 0.05; }); };
  var wallItems = [];
  paste(D.logo, 1, 2.0, wx, 1.4, -142, WN); wallItems.push({ id: 'logo', p: V(wx, 1.4, -142) });
  [[4614, -151.5, 1.75], [3248, -147.2, 1.25], [1970, -136.8, 1.75], [3763, -132.6, 1.25]].forEach(function(q){ var p = P[q[0]]; paste(p.img, p.ar, 1.8, wx, q[2], q[1], WN, { margin: 0.05 }); wallItems.push({ id: 'ny' + q[0], p: V(wx, q[2], q[1]) }); });
  D.marks.forEach(function(mk, i){ var zz = [-156.5, -145, -139, -128.6, -154.6, -144.4][i], yy = [1.35, 0.75, 0.8, 1.35, 1.4, 2.05][i]; paste(mk.img, mk.ar, 0.95, wx - 0.001 * i, yy, zz, WN); });
  /* (b) on the FDR columns at the passage: a MARKS sheet and the ghost shift */
  if (near[0]){ var c0 = near[0].c; paste(D.marks[1].img, D.marks[1].ar, 0.8, c0[0] - 0.49 * Math.cos(c0[2] + Math.PI / 2), 2.1, c0[1] + 0.49 * Math.sin(c0[2] + Math.PI / 2), c0[2] - Math.PI / 2); }
  /* (c) the fish market corner of the Tin Building: The Fish Market Crier and The Fish Market Ghost Shift */
  if (tin){
    /* a freestanding plywood board on two timber legs, 0.7 m off the shopfront: paper never floats on glass (audit) */
    var BX = tin.x0 - 0.75, BZ = tin.z0 + 8.6, board = new THREE.Mesh(BB.boxGeo(0.04, 2.5, 5.2), ply); board.position.set(BX, 1.6, BZ); board.castShadow = board.receiveShadow = true; G.add(board);
    [-2.3, 2.3].forEach(function(dz){ var leg = new THREE.Mesh(BB.boxGeo(0.09, 2.9, 0.09), M.timber); leg.position.set(BX + 0.07, 1.45, BZ + dz); leg.castShadow = true; G.add(leg);
      var foot = new THREE.Mesh(BB.boxGeo(0.9, 0.09, 0.09), M.timber); foot.position.set(BX + 0.2, 0.05, BZ + dz); G.add(foot); });
    paste(P[950].img, P[950].ar, 2.0, BX - 0.025, 1.75, tin.z0 + 7.3, -Math.PI / 2, { margin: 0.06 });
    paste(P[5019].img, P[5019].ar, 1.5, BX - 0.025, 1.65, tin.z0 + 10.2, -Math.PI / 2, { margin: 0.05 });
    BB.prop('rubber_boots', tin.x0 - 1.4, 0, tin.z0 + 7.8, 0.4, { pick: /_dirt/, centre: true, group: G });
    BB.prop('fishermans_hat', tin.x0 - 1.9, 0.03, tin.z0 + 8.4, 1.1, { group: G });
    BB.prop('wine_barrel_01', tin.x0 - 2.1, 0, tin.z0 + 6.4, 0.2, { group: G, pick: /^wine_barrel_01(_base|_Lid)?$/ });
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
    var bez = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.035, 8, 48), M.blackIron);   /* black iron bezel: no brass, no mustard */ bez.position.set(0, 4.05, sd * 0.14); clock.add(bez); });
  var finial = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 12), M.ironGreen); finial.position.y = 4.72; clock.add(finial);
  /* Pizza Rat by the granite seat on Fulton: a scanned rat hauling a slice */
  var RAT = V(23.15, 0, -41.1);
  BB.prop('street_rat', RAT.x, 0, RAT.z, -2.2, { s: 1.6, group: G });
  var sliceS = new THREE.Shape(); sliceS.moveTo(0, 0); sliceS.lineTo(0.09, 0.2); sliceS.quadraticCurveTo(0, 0.225, -0.09, 0.2); sliceS.lineTo(0, 0);
  var sliceG = new THREE.ExtrudeGeometry(sliceS, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
  var slice = new THREE.Mesh(sliceG, [new THREE.MeshStandardMaterial({ color: 0xeadcb4, roughness: 0.55 }), new THREE.MeshStandardMaterial({ color: 0xa8683a, roughness: 0.8 })]);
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
    { id: 'ny3763', at: V(wx, 1.25, -132.6), r: 1.0, p: 3763 },
    { id: 'marks', at: V(wx, 1.35, -156.5), r: 0.7, t: 'THE MARKS', k: 'MLow', img: D.marks[0].img, s: 'Sheets from the MARKS wheatpaste run, the numbered print and HAVE YOU SEEN, pasted up with the rest of the wall. One more is on a column under the FDR at the passage.' },
    { id: 'sticker', at: stk[0] ? V(stk[0][0] + Math.sin(stk[0][3] + Math.PI) * 0.07, 1.55, stk[0][2] + Math.cos(stk[0][3] + Math.PI) * 0.07) : null, r: 0.35, t: 'Slapped', k: 'NEW YORKERS stickers', img: D.stickers[0].img, s: 'Die cut NEW YORKERS stickers from the Watching Back pack, slapped on the lamp posts along Fulton Street. There is a N3W YORKERS one on the clock post too.' },
    { id: 'boots', at: tin ? V(tin.x0 - 1.6, 0.4, tin.z0 + 8.0) : null, r: 0.6, t: 'Boots and a hat', k: 'Fulton Fish Market', s: 'Left by the fish market corner of the Tin Building. The Fulton Fish Market worked here from 1822 until it moved to Hunts Point in the Bronx in 2005.' }
  ].filter(function(e){ return e.at; });
  /* where to look, for the hint line on the card */
  var HINT = { flower: 'where Fulton runs under the FDR', clock: 'on a post at the foot of Fulton', rat: 'by a granite seat on Fulton', logo: 'on the plywood at 250 Water Street',
    ny1846: 'on Pier 16, by the lightship', ny2557: 'beside the Titanic lighthouse', ny950: 'at the Tin Building fish market corner', ny5019: 'at the Tin Building fish market corner',
    ny2229: 'on the Pier 16 shed', ny4614: 'on the 250 Water Street hoarding', ny3248: 'on the 250 Water Street hoarding', ny1970: 'on the 250 Water Street hoarding',
    ny3763: 'on the 250 Water Street hoarding', marks: 'on the 250 Water Street hoarding', sticker: 'on a Fulton lamp post', boots: 'by the Tin Building' };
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
    else { if (e.id === 'logo') html += '<img src="' + esc(D.logo) + '" alt="" class="sq">'; else if (e.img) html += '<img src="' + esc(e.img) + '" alt="" class="sq">'; html += '<h4>' + esc(e.t) + '</h4><div class="meta">' + esc(e.k) + '</div><p>' + esc(e.s) + '</p>'; }
    var next = EGGS.filter(function(x){ return !found[x.id]; })[0];
    html += '<div class="meta">Egg ' + BB.eggCount() + ' of ' + EGGS.length + ' found.' + (next ? ' Next: look ' + esc(HINT[next.id] || 'around') + '.' : ' All found.') + ' Art layer, not part of the site record.</div>';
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
    /* no clicking through walls (audit fix 10): anything solid nearer than the egg's own surface blocks it */
    rc.far = Math.max(0.1, h.distance + e.r * 0.6);
    var block = rc.intersectObjects([BB.G.city, BB.G.row, BB.G.piers, BB.G.ships], true).filter(function(b){ return b.object.visible && b.object.material && !b.object.material.transparent; })[0];
    rc.far = Infinity;
    if (block && block.distance < h.distance + e.r * 0.6 - 0.05 && block.distance < e.at.distanceTo(BB.camera.position) - e.r) return;
    if (e.id === 'flower') sovereign.userData.blink = 0.45;
    BB.showEgg(e.id);
  });
  BB.setMlow = function(on){ G.visible = on; if (!on && card) card.classList.remove('on'); };
  BB.setMlow(BB.Q.eggs !== '0');
})();
