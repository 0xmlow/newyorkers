/* app.js: splat stand-in, measure labels, capture rig, 5 phase state machine, UI, render loop.
   OWNER: coordinator. The splat is sampled from the real meshes so it always matches the geometry. */
(function(){
  "use strict";
  var BB = window.BB, S = BB.SPEC, G = BB.G, H = BB.H, M = BB.MAT;
  var scene = BB.scene, camera = BB.camera, controls = BB.controls, renderer = BB.renderer, canvas = BB.canvas;
  var HALF = S.HALF;
  BB.reduced = BB.Q.shot || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ============ SPLAT point cloud, sampled from the built meshes ============ */
  function softDot(){
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d');
    var g = x.createRadialGradient(32,32,2,32,32,30);
    g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(0.55,'rgba(255,255,255,.55)'); g.addColorStop(1,'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0,0,64,64);
    return new THREE.CanvasTexture(c);
  }
  var splatPts = [], splatCols = [], tmpC = new THREE.Color();
  var va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), mtx = new THREE.Matrix4(), imtx = new THREE.Matrix4();
  function matColor(mat){
    var c = (mat && mat.color) ? mat.color.clone() : new THREE.Color(0x888888);
    if (mat && mat.map) c.multiplyScalar(0.8);
    return c;
  }
  function sampleMesh(mesh, density, cap){
    var geo = mesh.geometry; if (!geo || !geo.attributes.position) return;
    var pos = geo.attributes.position, index = geo.index;
    var triCount = index ? index.count/3 : pos.count/3;
    var inst = mesh.isInstancedMesh ? mesh.count : 1;
    var base = matColor(Array.isArray(mesh.material) ? mesh.material[0] : mesh.material);
    mesh.updateWorldMatrix(true, false);
    for (var n=0; n<inst; n++){
      mtx.copy(mesh.matrixWorld);
      if (mesh.isInstancedMesh){ mesh.getMatrixAt(n, imtx); mtx.multiply(imtx); }
      var tris = [], total = 0;
      for (var t=0; t<triCount; t++){
        var i0 = index ? index.getX(t*3) : t*3, i1 = index ? index.getX(t*3+1) : t*3+1, i2 = index ? index.getX(t*3+2) : t*3+2;
        va.fromBufferAttribute(pos, i0).applyMatrix4(mtx);
        vb.fromBufferAttribute(pos, i1).applyMatrix4(mtx);
        vc.fromBufferAttribute(pos, i2).applyMatrix4(mtx);
        var area = vb.clone().sub(va).cross(vc.clone().sub(va)).length() * 0.5;
        if (area <= 0) continue;
        tris.push([va.clone(), vb.clone(), vc.clone(), area]); total += area;
      }
      var count = Math.min(cap, Math.max(2, Math.round(total * density)));
      for (var k=0; k<count; k++){
        var r = BB.rand() * total, tri = tris[0];
        for (var j=0; j<tris.length; j++){ r -= tris[j][3]; if (r <= 0){ tri = tris[j]; break; } }
        if (!tri) return;
        var u = BB.rand(), v = BB.rand(); if (u + v > 1){ u = 1-u; v = 1-v; }
        var p = tri[0].clone().multiplyScalar(1-u-v).addScaledVector(tri[1], u).addScaledVector(tri[2], v);
        splatPts.push(p.x + (BB.rand()-0.5)*0.4, p.y + (BB.rand()-0.5)*0.4, p.z + (BB.rand()-0.5)*0.4);
        tmpC.copy(base).offsetHSL(0, 0, (BB.rand()-0.5)*0.08);
        splatCols.push(tmpC.r, tmpC.g, tmpC.b);
      }
    }
  }
  [G.towers, G.cables, G.deck].forEach(function(g){
    g.traverse(function(o){
      if (!o.isMesh) return;
      var dens = o.isInstancedMesh ? 0.25 : 0.35;
      sampleMesh(o, dens, o.isInstancedMesh ? 40 : 40000);
    });
  });
  for (var wi=0; wi<3000; wi++){
    var cw = new THREE.Color(0x2c5a68);
    splatPts.push((BB.rand()-0.5)*700, 0.4, (BB.rand()-0.5)*800);
    splatCols.push(cw.r, cw.g, cw.b);
  }
  var splatGeo = new THREE.BufferGeometry();
  splatGeo.setAttribute('position', new THREE.Float32BufferAttribute(splatPts, 3));
  splatGeo.setAttribute('color', new THREE.Float32BufferAttribute(splatCols, 3));
  var splatMat = new THREE.PointsMaterial({ size: 1.3, map: softDot(), vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, sizeAttenuation: true });
  var splat = new THREE.Points(splatGeo, splatMat);
  splat.renderOrder = 3;
  G.splat.add(splat);
  G.splat.visible = false;

  /* ============ MEASURE (Phase 3) ============ */
  function labelSprite(text, scale){
    var c = document.createElement('canvas'); c.width = 512; c.height = 128;
    var x = c.getContext('2d');
    x.fillStyle = 'rgba(10,14,18,0.85)'; x.fillRect(0,0,512,128);
    x.strokeStyle = '#e8a33d'; x.lineWidth = 5; x.strokeRect(4,4,504,120);
    x.fillStyle = '#f2ead8'; x.font = 'bold 52px ui-monospace, monospace';
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 66);
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
    sp.scale.set(64*scale, 16*scale, 1); sp.renderOrder = 10;
    return sp;
  }
  function dimLine(a, b, parent){
    parent.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]),
      new THREE.LineBasicMaterial({ color: 0xe8a33d, depthTest: false, transparent: true })));
  }
  var gm = G.measure;
  dimLine(new THREE.Vector3(-20, 2, -HALF), new THREE.Vector3(-20, 2, HALF), gm);
  var l1 = labelSprite('SPAN 486 m', 1); l1.position.set(-34, 6, 0); gm.add(l1);
  dimLine(new THREE.Vector3(24, 0, -HALF), new THREE.Vector3(24, S.TOWER_Y, -HALF), gm);
  var l2 = labelSprite('TOWER 84 m', 1); l2.position.set(38, 44, -HALF); gm.add(l2);
  dimLine(new THREE.Vector3(0, S.TOWER_Y, -HALF), new THREE.Vector3(0, S.TOWER_Y, HALF), gm);
  dimLine(new THREE.Vector3(0, S.TOWER_Y - S.SAG, 0), new THREE.Vector3(0, S.TOWER_Y, 0), gm);
  var l3 = labelSprite('SAG 38 m', 0.9); l3.position.set(16, 66, 0); gm.add(l3);
  var l4 = labelSprite('a = 783.2', 0.9); l4.position.set(-18, 96, 0); gm.add(l4);
  gm.visible = false;

  var probe = new THREE.Mesh(new THREE.SphereGeometry(1.7, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x5fc9d6, emissive: 0x1d6d7a, emissiveIntensity: 0.9 }));
  probe.position.set(0, BB.cableY(0), 0);
  probe.visible = BB.Q.dev === true || new URLSearchParams(location.search).get('dev') === '1';   /* the cyan cable probe is a survey tool, not part of the view (audit 2026-12-19) */
  scene.add(probe);

  /* ============ CAPTURE rig (Phase 1) ============ */
  var capRing = new THREE.Mesh(new THREE.TorusGeometry(560, 1.1, 8, 90),
    new THREE.MeshBasicMaterial({ color: 0x5fc9d6, transparent: true, opacity: 0.35 }));
  capRing.rotation.x = Math.PI/2; capRing.position.y = 60;
  G.capture.add(capRing);
  var frameMat = new THREE.MeshBasicMaterial({ color: 0x5fc9d6, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
  for (var fi=0; fi<40; fi++){
    var ang = (fi/40) * Math.PI * 2;
    var fp = new THREE.Mesh(new THREE.PlaneGeometry(26, 16), frameMat);
    fp.position.set(Math.cos(ang)*560, 60 + Math.sin(fi*1.7)*36, Math.sin(ang)*560);
    fp.lookAt(0, 40, 0);
    G.capture.add(fp);
  }
  G.capture.visible = false;

  /* ============ phases ============ */
  var PHASES = {
    1: { title: 'Phase 1: Capture', body: 'A camera sweep collects 1,902 frames around the real bridge, from the promenade, the river and both banks. On stage: the capture orbit and frame planes. Nothing is modelled yet; this is the raw evidence every later step must answer to.',
         readout: '<b>Phase 1: Capture</b> · 1,902 frames on the orbit' },
    2: { title: 'Phase 2: Splat ground truth', body: 'The 1,902 frames are fused into a Gaussian Splat: a point cloud reference that freezes the real bridge’s proportions. The solid model disappears. What remains on stage is the ground truth the agents are graded against, sampled here from the measured geometry.',
         readout: '<b>Phase 2: Splat</b> · ground truth point cloud' },
    3: { title: 'Phase 3: Measure and fit', body: 'Agents extract the numbers from the splat: 486 m between towers, 84 m tower tops, roadway at y = 41, and fit the catenary. The fit is where a = 200 fails: it predicts 167 m of sag. Solving a·(cosh(243/a) − 1) = 38 gives a = 783.2, the value cables.js ships with.',
         readout: '<b>Phase 3: Measure</b> · span 486 · tower 84 · sag 38 · a = 783.2' },
    4: { title: 'Phase 4: Agent rebuild', body: 'With measurements locked, the agents write the scene as small modules and assemble it in dependency order: water and anchorages first, then the two stone towers, the four catenary cables, suspenders and stays, and finally the deck with live traffic. Watch the stage: the bridge builds itself in that order.',
         readout: '<b>Phase 4: Agent rebuild</b> · towers · cables · deck · water' },
    5: { title: 'Phase 5: Side by side', body: 'The Golden Temple test: synthetic and splat in one frame. Use the SPLAT to SYNTHETIC slider in the stage corner to blend between them. Where the points and the mesh disagree, the mesh is wrong. That loop is what caught the catenary error in Phase 3.',
         readout: '<b>Phase 5: Compare</b> · drag the SPLAT to SYNTHETIC slider' }
  };
  var phase = 4, buildT = 1, buildAnim = null;
  var phaseBtns = Array.prototype.slice.call(document.querySelectorAll('.phase-btn'));
  var readout = document.getElementById('readout');
  var compareBox = document.getElementById('compareBox');
  var compareRange = document.getElementById('compareRange');
  var bridgeMats = [];
  BB.buildGroups.forEach(function(g){ g.traverse(function(o){
    if (o.material){ (Array.isArray(o.material) ? o.material : [o.material]).forEach(function(m){ if (bridgeMats.indexOf(m) < 0 && m !== M.water) bridgeMats.push(m); }); }
  }); });
  bridgeMats.forEach(function(m){ m.userData.baseOpacity = m.opacity; m.userData.baseTransparent = m.transparent; });
  function setBridgeOpacity(o){
    bridgeMats.forEach(function(m){
      m.transparent = o < 1 ? true : m.userData.baseTransparent;
      m.opacity = m.userData.baseOpacity * o;
    });
  }
  function applyPhase(p, animateBuild){
    phase = p;
    phaseBtns.forEach(function(b){ b.setAttribute('aria-pressed', String(+b.dataset.phase === p)); });
    document.getElementById('phaseTitle').textContent = PHASES[p].title;
    document.getElementById('phaseBody').textContent = PHASES[p].body;
    readout.innerHTML = PHASES[p].readout;
    G.capture.visible = (p === 1);
    G.measure.visible = (p === 3);
    compareBox.classList.toggle('on', p === 5);
    if (p === 2){ G.splat.visible = true; splatMat.opacity = 0.95; BB.buildGroups.forEach(function(g){ g.visible = false; }); G.water.visible = true; }
    else if (p === 5){ G.splat.visible = true; BB.buildGroups.forEach(function(g){ g.visible = true; g.scale.y = 1; }); applyCompare(); }
    else {
      G.splat.visible = false; setBridgeOpacity(1);
      BB.buildGroups.forEach(function(g){ g.visible = true; });
      if (p === 4 && animateBuild){ buildT = 0; buildAnim = { start: performance.now(), dur: 3400 }; }
      else { buildT = 1; BB.buildGroups.forEach(function(g){ g.scale.y = 1; }); }
    }
  }
  function applyCompare(){
    var v = (+compareRange.value) / 100;
    splatMat.opacity = 0.95 * (1 - v);
    setBridgeOpacity(0.15 + 0.85 * v);
  }
  compareRange.addEventListener('input', applyCompare);
  phaseBtns.forEach(function(b){ b.addEventListener('click', function(){ stopRun(); applyPhase(+b.dataset.phase, true); }); });

  var runTimer = null, runBtn = document.getElementById('runBtn');
  function stopRun(){ if (runTimer){ clearInterval(runTimer); runTimer = null; runBtn.textContent = 'Run all 5 phases'; } }
  runBtn.addEventListener('click', function(){
    if (runTimer){ stopRun(); return; }
    var p = 1; applyPhase(1, true);
    runBtn.textContent = 'Stop tour';
    runTimer = setInterval(function(){ p++; if (p > 5){ stopRun(); return; } applyPhase(p, true); }, 4200);
  });

  var suspBtn = document.getElementById('suspendBtn');
  suspBtn.addEventListener('click', function(){
    H.suspenders.visible = !H.suspenders.visible;
    suspBtn.setAttribute('aria-pressed', String(H.suspenders.visible));
    suspBtn.textContent = 'Suspenders: ' + (H.suspenders.visible ? 'on' : 'off');
  });
  var staysBtn = document.getElementById('staysBtn');
  staysBtn.addEventListener('click', function(){
    H.stays.visible = !H.stays.visible;
    staysBtn.setAttribute('aria-pressed', String(H.stays.visible));
    staysBtn.textContent = 'Diagonal stays: ' + (H.stays.visible ? 'on' : 'off');
  });

  document.querySelectorAll('[data-light]').forEach(function(b){
    b.addEventListener('click', function(){
      document.querySelectorAll('[data-light]').forEach(function(x){ x.setAttribute('aria-pressed','false'); });
      b.setAttribute('aria-pressed','true');
      BB.setPreset(b.dataset.light);
    });
  });
  var orbitBtn = document.getElementById('orbitBtn');
  orbitBtn.setAttribute('aria-pressed', String(controls.autoRotate));
  orbitBtn.addEventListener('click', function(){
    controls.autoRotate = !controls.autoRotate;
    orbitBtn.setAttribute('aria-pressed', String(controls.autoRotate));
  });
  document.getElementById('resetBtn').addEventListener('click', function(){ BB.flyCam ? BB.flyCam('river') : BB.setCam('river'); });
  document.querySelectorAll('[data-view]').forEach(function(b){ b.addEventListener('click', function(){ BB.flyCam(b.dataset.view); }); });
  /* live readout (round 5, from Neon): sun, day length, season, weather, traffic, refreshed twice a second */
  var ro = document.getElementById('readout'), roT = 0;
  function hm(m){ m = Math.round(m); return String(Math.floor(m/60)).padStart(2,'0') + ':' + String(m%60).padStart(2,'0'); }
  if (ro && !BB.Q.shot) BB.updaters.push(function(t, dt){
    roT += dt; if (roT < 0.5) return; roT = 0;
    var s = BB.sun, c = BB.clock; if (!s || !c) return;
    var rows = [['New York', hm(c.minutes)],
      ['sun', 'el <b>' + s.el.toFixed(1) + '°</b> az ' + s.az.toFixed(0) + '°'],
      ['rise / set', (s.sunrise == null ? 'none' : hm(s.sunrise)) + ' / ' + (s.sunset == null ? 'none' : hm(s.sunset))],
      ['daylight', (s.sunrise == null ? 'none' : Math.floor((s.sunset - s.sunrise) / 60) + ' h ' + Math.round((s.sunset - s.sunrise) % 60) + ' min')],
      ['season', BB.season ? BB.season.name : ''], ['weather', BB.weather || '']];
    if (BB.traffic) rows.push(['on the bridge', BB.traffic.count() + ' cars' + (BB.walkers ? ', ' + BB.walkers.count() + ' people' : '')]);
    ro.innerHTML = rows.map(function(r){ return '<span>' + r[0] + '</span><div>' + r[1] + '</div>'; }).join('');
  });

  var zRange = document.getElementById('zRange'), zOut = document.getElementById('zOut');
  zRange.addEventListener('input', function(){
    var z = +zRange.value, y = BB.cableY(z);
    zOut.textContent = 'z = ' + z + ', y = ' + y.toFixed(1);
    probe.position.set(0, y, z); probe.visible = true;
  });

  /* ============ resize + loop ============ */
  function resize(){
    var w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())){
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
    }
  }
  if (BB.reduced) controls.autoRotate = false;
  var lastNow = performance.now(), elapsed = 0, frames = 0;
  function tick(){
    requestAnimationFrame(tick);
    try {
      var nowMs = performance.now();
      var dt = BB.Q.shot ? 0 : Math.min((nowMs - lastNow) / 1000, 0.05); lastNow = nowMs; elapsed += dt;
      resize();
      for (var i=0;i<BB.updaters.length;i++) BB.updaters[i](elapsed, dt);
      if (buildAnim){
        var k = (performance.now() - buildAnim.start) / buildAnim.dur;
        if (k >= 1){ k = 1; buildAnim = null; }
        buildT = k;
      }
      if (phase === 4){
        BB.buildGroups.forEach(function(g, gi){
          var local = Math.min(1, Math.max(0, buildT * 1.6 - gi * 0.18));
          g.scale.y = 0.02 + 0.98 * local;
          g.visible = local > 0;
        });
      }
      if (G.capture.visible){ capRing.rotation.z = elapsed * 0.05; capRing.material.opacity = 0.25 + 0.12 * Math.sin(elapsed * 2); }
      probe.material.emissiveIntensity = 0.7 + 0.35 * Math.sin(elapsed * 3);
      controls.update();
      if (BB.render) BB.render(); else renderer.render(scene, camera);
      frames++;
      if (frames >= 8 && !BB.pending && !window.__BB_READY) window.__BB_READY = true;   /* waits for walkers.js to parse its models */
    } catch(err){ BB.fail('Render error: ' + err.message); }
  }
  if (BB.skyStart) BB.skyStart(BB.Q.preset || 'dusk');
  else { BB.setPreset(BB.Q.preset || 'dusk');
    document.querySelectorAll('[data-light]').forEach(function(x){ x.setAttribute('aria-pressed', String(x.dataset.light === BB.preset)); }); }
  BB.setCam(BB.Q.cam || 'river');
  applyPhase(4, false);

  /* ============ the Open Eye Flower at arrival (audit round 5, 2026-12-20) ============
     On the Brooklyn tower's crown, between the near saddles, MLow's Open Eye Flower with the brand evil eye blooms once
     (14 m across) when the plate lifts and the bridge is on screen, then settles to 5.5 m and stays there, turning to
     the visitor. Any key, click, tap or wheel skips it; reduced motion and ?shot=1 get it settled at once. */
  if (window.EyeFlower){
    var flower = BB.flower = EyeFlower.create(THREE, { dir: 'assets/ui/', size: 1, stem: 0.38, bloomScale: 14, restScale: 5.5, reduced: BB.reduced });
    var fP = new THREE.Vector3(8.2, 83.1, HALF), seen = true, plate = document.getElementById('plate'), upAt = 0;
    flower.group.position.copy(fP); scene.add(flower.group);
    var faceCam = function(){ flower.group.rotation.y = Math.atan2(camera.position.x - fP.x, camera.position.z - fP.z); };
    faceCam();
    if (BB.reduced) flower.finish();
    else if ('IntersectionObserver' in window){ seen = false; new IntersectionObserver(function(es){ seen = es[0].intersectionRatio > 0.4; }, { threshold: [0, 0.4, 0.7] }).observe(canvas); }
    BB.updaters.push(function(t, dt){
      if (flower.state === 'idle'){
        var plateUp = plate && !plate.classList.contains('off') && !document.documentElement.classList.contains('noplate') && getComputedStyle(plate).display !== 'none';
        if (plateUp || !window.__BB_READY || !seen || document.visibilityState !== 'visible'){ upAt = 0; return; }
        upAt += dt; if (upAt > 0.45) flower.start();   /* the plate's fade is 0.6 s: open as it clears */
        return;
      }
      flower.update(dt); faceCam();
    });
  }
  tick();
})();
