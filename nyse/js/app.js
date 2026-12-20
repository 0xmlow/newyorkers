/* app.js: cameras, the page controls, labels, the five phases, the walk and the render loop.
   OWNER: Opus (camera math, phases), Neon (page). Loads last.

   Locked cameras (handoff section 3, every agent renders from these):
     broad    Broad Street three quarter: eye height 1.6 m on the east side of Broad Street, the whole temple front in frame.
     federal  Federal Hall steps: standing three steps above Washington's pedestal, the statue at the right shoulder,
              the NYSE across the head of Broad Street.
     wall     Wall Street canyon looking east from near Broadway, 14 Wall Street left near, 40 Wall Street beyond.
   ?shot=1&cam=broad&preset=Day hides the page and sets window.__NY_READY when the frame is complete. */
(function(){
  'use strict';
  var NY = window.NY, THREE = window.THREE, cam = NY.camera, ctl = NY.controls, S = NY.SPEC;
  var V = function(x, y, z){ return new THREE.Vector3(x, y, z); };
  function fedLocal(x, y, z){ var v = V(x, y, z); if (NY.fedFrame){ NY.fedFrame.updateMatrixWorld(true); NY.fedFrame.localToWorld(v); } return v; }

  var CAMS = {
    broad:   function(){ return { p: V(27, 1.7, 29.3), t: V(-3, 12, 3), fov: 52 }; },   /* eye height, 15 degrees up, a calmer lens: the columns stop leaning (audit 2026-12-19) */
    federal: function(){ return { p: fedLocal(0.8, 4.9, -6.2), t: V(4, 14, 4), fov: 62 }; },
    wall:    function(){ return { p: V(-60.5, 1.7, -68), t: V(-52, 58, 40), fov: 72 }; },
    aerial:  function(){ return { p: V(150, 150, 140), t: V(-10, 20, 10), fov: 45 }; },
    capitals:function(){ return { p: V(6, 26.5, 10.5), t: V(1.5, 25.0, 2.4), fov: 40 }; },
    pediment:function(){ return { p: V(2, 31, 22), t: V(0, 33.2, 2.5), fov: 38 }; },
    window:  function(){ return { p: V(-4, 12.5, 12.5), t: V(-1, 17, 0), fov: 55 }; },
    podium:  function(){ return { p: V(10, 1.6, 13.5), t: V(-2, 6.0, 3.5), fov: 55 }; },
    shopfront:function(){ return { p: V(-14, 1.7, 174), t: V(-1, 6.5, 177), fov: 55 }; },
    girl:    function(){ return { p: V(13.2, 1.1, 25.2), t: V(9, 0.85, 22), fov: 42 }; },
    washington:function(){ return { p: fedLocal(2.6, 3.1, 2.4), t: fedLocal(0, 4.6, -4.4), fov: 42 }; },
    cutaway: function(){ return { p: V(28, 46, 22), t: V(0, 11, -19), fov: 38, int: 'cut' }; },
    floor:   function(){ return { p: V(11, 7.7, 0.5), t: V(-1, 11, -36), fov: 70, int: 'full' }; },
    posts:   function(){ return { p: V(1.8, 7.65, -15.5), t: V(-5.8, 9.8, -28.5), fov: 54, int: 'full' }; },
    balcony: function(){ return { p: V(-2.5, 15.3, -37.4), t: V(1, 8, -10), fov: 72, int: 'full' }; }
  };
  NY.CAMS = CAMS;
  var current = 'broad', interiorMode = 'ext';
  function setInterior(mode){
    interiorMode = mode;
    var on = mode !== 'ext';
    NY.G.int.visible = on;
    if (NY.temple) NY.temple.visible = mode !== 'full' && mode !== 'cut';
    if (NY.templeWest) NY.templeWest.visible = mode === 'ext';
    if (NY.intCeiling) NY.intCeiling.visible = mode !== 'cut';
    if (NY.intCutCap) NY.intCutCap.visible = mode === 'cut';
    var tag = document.getElementById('intTag'); if (tag) tag.classList.toggle('on', on);
    NY.G.people.visible = mode !== 'full';
    /* on the floor the room is closed (the window is a lit pane), so the street is not drawn: it cost frame time and
       neighbour masses that overlap the room's footprint showed through the walls */
    NY.G.ext.visible = mode !== 'full';
    document.querySelectorAll('[data-int]').forEach(function(b){ b.setAttribute('aria-pressed', String(b.dataset.int === mode)); });
  }
  NY.setInterior = setInterior;
  function go(name, instant){
    var c = CAMS[name](); current = name;
    setInterior(c.int || (interiorMode === 'ext' || !c.int ? 'ext' : interiorMode));
    baseFov = c.fov; baseInt = !!c.int; fitFov();
    if (instant){ cam.position.copy(c.p); ctl.target.copy(c.t); ctl.update(); }
    else fly = { p0: cam.position.clone(), t0: ctl.target.clone(), p1: c.p, t1: c.t, k: 0 };
    document.querySelectorAll('[data-cam]').forEach(function(b){ b.setAttribute('aria-pressed', String(b.dataset.cam === name)); });
    ctl.minDistance = 0.5; ctl.maxDistance = 900;
  }
  NY.go = go;
  /* interior cameras keep the width of their 16:9 framing on a portrait phone (fov is vertical in three.js), capped
     at 100 degrees, so both rows of posts stay in frame; exterior locked cameras are left as specified */
  var baseFov = 62, baseInt = false;
  function fitFov(){
    var f = baseFov;
    if (baseInt && cam.aspect < 1){ var hz = 2 * Math.atan(Math.tan(baseFov * Math.PI / 360) * 16 / 9); f = Math.min(100, 2 * Math.atan(Math.tan(hz / 2) / cam.aspect) * 180 / Math.PI); }
    cam.fov = f; cam.updateProjectionMatrix();
  }
  var fly = null;

  /* ---------- labels: small, depth tested, toggleable ---------- */
  var lr = new THREE.CSS2DRenderer(); lr.domElement.id = 'labels'; document.body.appendChild(lr.domElement);
  var labelObjs = [], ray = new THREE.Raycaster(), occluders = [];
  (NY.labels || []).forEach(function(L){
    var d = document.createElement('div'); d.className = 'lab k-' + L.kind; d.innerHTML = '<b>' + L.text + '</b>' + (L.sub ? '<span>' + L.sub + '</span>' : '');
    var o = new THREE.CSS2DObject(d); o.position.copy(L.pos); (L.kind === 'interior' ? NY.G.int : NY.scene).add(o); o.userData.L = L; o.userData.vis = true; labelObjs.push(o);
  });
  var showLabels = NY.Q.get('labels') ? NY.Q.get('labels') === '1' : NY.Q.get('dev') === '1';
  var li = 0, tmp = new THREE.Vector3();
  function testLabel(o){
    if (!occluders.length) NY.G.ext.traverse(function(m){ if (m.isMesh && m.geometry && m.geometry.attributes.position.count > 200 && !(m.material && m.material.transparent)) occluders.push(m); });
    o.getWorldPosition(tmp);
    var dir = tmp.clone().sub(cam.position), dist = dir.length(); dir.normalize();
    ray.set(cam.position, dir); ray.far = dist - 1.0;
    var hit = ray.intersectObjects(occluders, false).length > 0;
    var far = dist > 700 || (o.userData.L.kind === 'detail' && dist > 90) || (o.userData.L.kind === 'figure' && dist > 120) || (o.userData.L.kind === 'transit' && dist > 160);
    o.userData.vis = !hit && !far;
  }

  /* ---------- measure phase: dimension lines with chips ---------- */
  var measure = new THREE.Group(); measure.visible = false; NY.scene.add(measure);
  var lineM = new THREE.LineBasicMaterial({ color: 0xecc981, depthTest: false, transparent: true });
  function dim(a, b, text){
    var g = new THREE.BufferGeometry().setFromPoints([a, b]); var l = new THREE.Line(g, lineM); l.renderOrder = 5; measure.add(l);
    [a, b].forEach(function(p){ var t = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0xecc981, depthTest: false })); t.position.copy(p); t.renderOrder = 5; measure.add(t); });
    var d = document.createElement('div'); d.className = 'dimchip'; d.textContent = text; var o = new THREE.CSS2DObject(d); o.position.copy(a).add(b).multiplyScalar(0.5); measure.add(o);
  }
  var F = NY.FT;
  dim(V(S.supports[1], S.base, 4.2), V(S.supports[1], S.base + S.colH, 4.2), 'column 52 ft');
  dim(V(-S.pedW / 2, S.entTop - 0.3, 5), V(S.pedW / 2, S.entTop - 0.3, 5), 'pediment 110 ft wide at 100 ft');
  dim(V(S.supports[2], S.base + 3, 4.4), V(S.supports[3], S.base + 3, 4.4), 'bay 14.93 ft (solved)');
  dim(V(22.5, 0, 4.5), V(22.5, S.roof, 4.5), 'roof 156 ft');
  dim(V(-S.winW / 2, S.base + 0.6, 1.2), V(S.winW / 2, S.base + 0.6, 1.2), 'window 96 × 50 ft');
  dim(V(-47, 0, -40.5), V(-47, S.annexH, -40.5), 'annex 258 ft, 23 levels');

  /* ---------- the render loop ---------- */
  var clock = new THREE.Clock(), t = 0, frames = 0, walkK = null;
  function size(){
    var w = innerWidth, h = innerHeight;
    NY.renderer.setSize(w, h, false); NY.composer.setSize(w, h); lr.setSize(w, h);
    cam.aspect = w / h; fitFov();
  }
  addEventListener('resize', size); size();
  function loop(){
    var dt = Math.min(0.05, clock.getDelta()); t += dt;
    if (fly){ fly.k = Math.min(1, fly.k + dt / 1.6); var e = fly.k < 0.5 ? 2 * fly.k * fly.k : 1 - Math.pow(-2 * fly.k + 2, 2) / 2; cam.position.lerpVectors(fly.p0, fly.p1, e); ctl.target.lerpVectors(fly.t0, fly.t1, e); if (fly.k >= 1) fly = null; }
    ctl.update();
    NY.updaters.forEach(function(f){ if (typeof f === 'function') f(dt, t); });
    NY.render();
    if (showLabels && labelObjs.length){ for (var k = 0; k < 2; k++){ testLabel(labelObjs[li % labelObjs.length]); li++; } }
    labelObjs.forEach(function(o){ o.visible = showLabels && o.userData.vis && (o.parent === NY.scene || NY.G.int.visible); });
    lr.render(NY.scene, cam);
    frames++;
    requestAnimationFrame(loop);
  }

  /* ---------- page controls ---------- */
  function $(id){ return document.getElementById(id); }
  function press(sel, attr, val){ document.querySelectorAll(sel).forEach(function(b){ b.setAttribute('aria-pressed', String(b.dataset[attr] === val)); }); }
  document.querySelectorAll('[data-cam]').forEach(function(b){ b.addEventListener('click', function(){ go(b.dataset.cam); }); });
  document.querySelectorAll('[data-light]').forEach(function(b){ b.addEventListener('click', function(){ NY.setLight(b.dataset.light); press('[data-light]', 'light', b.dataset.light); }); });
  document.querySelectorAll('[data-int]').forEach(function(b){ b.addEventListener('click', function(){ var m = b.dataset.int; if (m === 'ext') go('broad'); else go(m === 'cut' ? 'cutaway' : 'floor'); }); });
  var orbit = $('orbitBtn'); if (orbit) orbit.addEventListener('click', function(){ ctl.autoRotate = !ctl.autoRotate; ctl.autoRotateSpeed = 0.35; orbit.setAttribute('aria-pressed', String(ctl.autoRotate)); });
  var reset = $('resetBtn'); if (reset) reset.addEventListener('click', function(){ ctl.autoRotate = false; if (orbit) orbit.setAttribute('aria-pressed', 'false'); go('broad'); });
  var lb = $('labelsBtn'); if (lb){ lb.setAttribute('aria-pressed', String(showLabels)); lb.addEventListener('click', function(){ showLabels = !showLabels; lb.setAttribute('aria-pressed', String(showLabels)); }); }
  var bell = $('bellBtn'); if (bell) bell.addEventListener('click', function(){ NY.ringBell('DEMO BELL'); });
  var snd = $('soundBtn'); if (snd) snd.addEventListener('click', function(){ NY.sound = !NY.sound; snd.textContent = NY.sound ? 'Sound on' : 'Sound off'; snd.setAttribute('aria-pressed', String(NY.sound)); });
  /* walk Broad Street: from Exchange Place to Wall Street at eye height, looking at the temple front */
  var walk = $('walk');
  if (walk) walk.addEventListener('input', function(){
    var k = walk.value / 100, x = 58 - k * 100, z = 17 + Math.sin(k * 3.1) * 3;
    setInterior('ext'); fly = null; baseFov = 62; baseInt = false; fitFov();
    cam.position.set(x, 1.6, z); ctl.target.set(x - 22 * (1 - k * 0.4) * (k < 0.85 ? 0.35 : 1), 12, k < 0.85 ? 2 : 30); ctl.update();
    press('[data-cam]', 'cam', '');
  });
  /* the notes card */
  var notes = $('notesBtn'), card = $('notes');
  if (notes) notes.addEventListener('click', function(){
    fetch('BUILD-NOTES.txt').then(function(r){ return r.text(); }).then(function(tx){ $('notesBody').textContent = tx; card.showModal(); });
  });

  /* ---------- the five phases ---------- */
  var PH = [
    { n: '01', t: 'Capture', cam: 'broad', html: '<p>No new capture was flown for this build. The reference set is public photographs with their licences:</p><ul>' +
      '<li>Broad Street facade, TomasEE, Wikimedia Commons, CC BY 3.0 (reference.jpg)</li><li>New York Stock Exchange, Broad Street, Library of Congress LCCN00650325, public domain</li>' +
      '<li>New York Stock Exchange pediment, Wikimedia Commons, CC BY-SA 4.0</li><li>George Washington Statue at Federal Hall, Wikimedia Commons, public domain</li></ul>' },
    { n: '02', t: 'Splat ground truth', cam: 'federal', html: '<p><b>No Gaussian splat exists for this scene and none is claimed.</b> Ground truth is the photographs in 01, the NYC building footprints joined to PLUTO, and the measurements in the handoff (section 4).</p><img src="reference.jpg" alt="Broad Street facade, TomasEE, CC BY 3.0" />' },
    { n: '03', t: 'Measure and fit', cam: 'aerial', measure: true, html: '<table><tr><th>Parameter</th><th>Naive</th><th>Why it fails</th><th>Solved</th></tr>' +
      '<tr><td>Column spacing</td><td>19.2 ft (96 ft window / 5)</td><td>No room for the two pilasters inside the 110 ft pediment</td><td>14.93 ft: (110 − 5.5) / 7, six columns and two pilasters as eight supports</td></tr>' +
      '<tr><td>Column base</td><td>sidewalk</td><td>Puts the pediment at 66 ft, not about 100 ft</td><td>34.4 ft: 100 − 52 − 13.6 ft entablature</td></tr>' +
      '<tr><td>Federal Hall order</td><td>not given</td><td>Only the roof (63.34 ft, city) is known</td><td>' + (S.fh ? S.fh.colH.toFixed(1) + ' m columns over 3.3 m of steps' : '') + ', unverified</td></tr>' +
      '<tr><td>Pediment rise</td><td>not documented</td><td>No source gives it</td><td>15° rake from photographs, unverified</td></tr></table>' },
    { n: '04', t: 'Agent rebuild', cam: 'wall', html: '<table><tr><th>Module</th><th>Owner</th></tr><tr><td>core.js, exchange.js structure, neighbours.js massing, landmarks.js, interior.js, market.js clock, app.js</td><td>Opus (structure and math)</td></tr>' +
      '<tr><td>sky.js, materials and finishes, street.js light, people.js, the tape and board</td><td>Neon (scene and surface)</td></tr></table><p>Named module owners, not live agents in the page.</p>' },
    { n: '05', t: 'Side by side', cam: 'broad', side: true, html: '<p>Left: the photograph (TomasEE, CC BY 3.0). Right: the rebuild from the Broad Street camera. Drag the divider.</p>' }
  ];
  var phaseBox = $('phase'), sideBox = $('side');
  function phase(i){
    var p = PH[i]; if (!p) return;
    press('[data-phase]', 'phase', p.n);
    phaseBox.innerHTML = '<h3>' + p.n + ' ' + p.t + '</h3>' + p.html; phaseBox.classList.add('on');
    measure.visible = !!p.measure;
    sideBox.classList.toggle('on', !!p.side);
    go(p.cam);
  }
  document.querySelectorAll('[data-phase]').forEach(function(b){ b.addEventListener('click', function(){ var i = PH.findIndex(function(p){ return p.n === b.dataset.phase; }); if (b.getAttribute('aria-pressed') === 'true'){ phaseBox.classList.remove('on'); sideBox.classList.remove('on'); measure.visible = false; press('[data-phase]', 'phase', ''); } else phase(i); }); });
  var runAll = $('runBtn'), runT = null;
  if (runAll) runAll.addEventListener('click', function(){ clearTimeout(runT); var i = 0; (function step(){ phase(i); if (++i < PH.length) runT = setTimeout(step, 4500); })(); });
  var split = $('splitRange'); if (split) split.addEventListener('input', function(){ sideBox.style.setProperty('--cut', split.value + '%'); });
  var closeP = $('phaseClose'); if (closeP) closeP.addEventListener('click', function(){ phaseBox.classList.remove('on'); });

  /* ---------- start ---------- */
  var preset = NY.Q.get('preset') || 'Day'; preset = preset[0].toUpperCase() + preset.slice(1).toLowerCase();
  if (!NY.PRESETS[preset]) preset = 'Day';
  NY.setLight(preset);
  press('[data-light]', 'light', preset);
  go(CAMS[NY.Q.get('cam')] ? NY.Q.get('cam') : 'broad', true);
  if (NY.shot) document.documentElement.classList.add('shot');
  var plate = $('plate'), goBtn = $('go');
  if (plate && (NY.shot || NY.Q.get('noplate'))) plate.classList.add('off');
  if (goBtn) goBtn.addEventListener('click', function(){ plate.classList.add('off'); });
  loop();
  /* ready when every texture and model has arrived and a few frames have drawn after that */
  var calm = 0;
  (function wait(){
    if (NY.pending <= 0){ calm++; } else calm = 0;
    if (calm > 25){ setTimeout(function(){ window.__NY_READY = true; }, 900); return; }
    setTimeout(wait, 100);
  })();
})();
