/* app.js: cameras, the five phases, labels, the HUD, the build notes, the frame loop.
   OWNER: Opus (structure, solved parameters), Neon (look).
   Default camera: street level on Fulton Street, eye 1.65 m. Aerial is a preset, never the default.
   Labels are small, depth tested against a low resolution depth pass (a label behind a building hides), toggleable. */
(function(){
  "use strict";
  var BB = window.BB, THREE = window.THREE, N = BB.NOTES, D = window.SS_OSM, S = BB.SPEC, FT = BB.FT;
  var camera = BB.camera, controls = BB.controls, renderer = BB.renderer, scene = BB.scene;
  var $ = function(id){ return document.getElementById(id); };
  var V = function(x, y, z){ return new THREE.Vector3(x, y, z); };

  BB.flush();

  /* ============ cameras ============ */
  var EYE = 1.65;
  var CAMS = BB.CAMS = {
    fulton:   { p: [33.5, EYE, -108], t: [19, 4.5, -10], fov: 58, sub: 'street level on Fulton Street, looking toward the river' },
    pier16:   { p: [-19, EYE + 0.05, 176], t: [-14, 9, 60], fov: 60, sub: 'on Pier 16, looking back at the Seaport' },
    aerial:   { p: [-330, 210, 380], t: [10, 0, -20], fov: 45, sub: 'aerial preset' },
    wall:     { p: [124.5, 1.67, -127], t: [135, 1.5, -140], fov: 55, sub: 'the MLow wheatpaste wall, 250 Water Street hoarding (art layer)' },
    brick:    { p: [21.5, 6.2, -45.5], t: [15.2, 6.4, -45.8], fov: 50, sub: 'close up: brick, sash windows and lintels, 6 and 8 Fulton Street' },
    shopfront:{ p: [25.5, 1.7, -29.5], t: [15.5, 2.6, -36.5], fov: 50, sub: 'close up: McNally Jackson, 4 Fulton Street' },
    deck:     { p: [-24.5, 1.55, 96], t: [-19, -0.6, 104], fov: 55, sub: 'close up: Pier 16 deck' },
    wavertree:{ p: [-27.5, 2.2, 58], t: [-41, 14, 88], fov: 60, sub: 'close up: Wavertree from Pier 16' },
    tin:      { p: [62, 1.7, 33.5], t: [70, 4.6, 43], fov: 50, sub: 'close up: the Tin Building, corrugated metal' },
    rowref:   { p: [41, 1.7, -96], t: [6, 8, -30], fov: 54, sub: 'matched to the Schermerhorn Row photograph' },
    boatref:  { p: [-75, 3.5, 22], t: [-41, 14, 85], fov: 52, sub: 'matched to the Wavertree photograph' }
  };
  var cur = 'fulton';
  function setCam(name){
    var c = CAMS[name]; if (!c) return;
    cur = name; walkOn = false;
    camera.position.set(c.p[0], c.p[1], c.p[2]); controls.target.set(c.t[0], c.t[1], c.t[2]);
    camera.fov = c.fov; camera.updateProjectionMatrix();
    var street = c.p[1] < 4;
    controls.minDistance = street ? 0.5 : 2;
    controls.maxPolarAngle = street ? Math.PI * 0.62 : Math.PI * 0.495;
    controls.update();
    $('sub').textContent = '11 December 2026 · ' + c.sub;
    document.querySelectorAll('[data-cam]').forEach(function(b){ b.setAttribute('aria-pressed', String(b.dataset.cam === name)); });
  }
  BB.setCam = setCam;
  /* the eye never sinks below the street or the pier deck */
  BB.updaters.push(function(){ if (camera.position.y < 0.8 && Math.abs(camera.position.z) < 400) camera.position.y = 0.8; });

  /* Walk Pier 16: from the land end to the river end along the deck centre, eye 1.65 m, looking along the pier */
  var walkOn = false;
  function walk(f){
    walkOn = true; cur = 'walk';
    var z = 46 + f * 138, x = -20.5 + (z > 131 ? 0 : 1.2);
    camera.position.set(x, EYE, z); controls.target.set(x + 0.8, EYE + 0.6, z + 12);
    camera.fov = 62; camera.updateProjectionMatrix(); controls.minDistance = 0.5; controls.maxPolarAngle = Math.PI * 0.62; controls.update();
    $('sub').textContent = '11 December 2026 · walking Pier 16, ' + Math.round((z - 41.5) / FT) + ' ft from the bulkhead';
  }
  $('walk').addEventListener('input', function(e){ walk(+e.target.value / 1000); });
  document.querySelectorAll('[data-cam]').forEach(function(b){ b.addEventListener('click', function(){ setCam(b.dataset.cam); }); });
  $('reset').addEventListener('click', function(){ setCam('fulton'); $('walk').value = 0; });
  $('orbit').addEventListener('click', function(){
    controls.autoRotate = !controls.autoRotate; this.setAttribute('aria-pressed', String(controls.autoRotate));
    if (controls.autoRotate && camera.position.y < 4) setCam('aerial');
  });

  /* ============ light ============ */
  document.querySelectorAll('[data-light]').forEach(function(b){ b.addEventListener('click', function(){ BB.setPreset(b.dataset.light); }); });

  /* ============ dimension chips (always on, on phones as a strip under the scene) ============ */
  $('chips').innerHTML = N.chips.map(function(c){ return '<div class="chip"><b>' + c[0] + '</b>' + c[1] + '</div>'; }).join('');

  /* ============ labels ============ */
  var LABELS = [
    ['Schermerhorn Row', 'warehouse row, ' + ((BB.rowLots || []).length) + ' OSM lots', -4, 21.5, -50],
    ['Fulton Market Building', '11 Fulton St', 72, 23, -35],
    ['Wavertree', '263 ft on deck · rig 167 ft', -41.3, S.WAVERTREE.rig + WLy(1.5), 88],
    ['Ambrose', '135 ft 5 in · lightship', 0.2, S.AMBROSE.rig + WLy(1.5), 115],
    ['Pier 16', 'museum pier', -21, 3.0, 150],
    ['Pier 17', '4 storeys · roof 62 ft 4 in', 72, S.PIER17_MECH + 2, 145],
    ['Tin Building', 'Balloon Museum', 73.5, 14.5, 57],
    ['Pier 15', 'two level pier · Watermark', -102, 13, 120],
    ['Titanic Memorial Lighthouse', '60 ft', BB.lighthouse ? BB.lighthouse.x : 56.5, S.LIGHTHOUSE_H + 1.5, BB.lighthouse ? BB.lighthouse.z : -139.8],
    ['250 Water Street', 'parking lot and vacant lot', 190, 4, -145],
    ['FDR Drive', 'elevated', -90, BB.FDR_Y + 3.5, 11]
  ];
  function WLy(d){ return BB.WL + d; }
  BB.labelList = LABELS;
  var lbBox = $('labels'), lbEls = LABELS.map(function(l){
    var d = document.createElement('div'); d.className = 'lb hid'; d.innerHTML = l[0] + '<small>' + l[1] + '</small>'; lbBox.appendChild(d); return d;
  });
  var labelsOn = BB.Q.labels ? BB.Q.labels !== '0' : BB.Q.dev;
  $('labelsBtn').setAttribute('aria-pressed', String(labelsOn));
  $('labelsBtn').addEventListener('click', function(){ labelsOn = !labelsOn; this.setAttribute('aria-pressed', String(labelsOn)); lbBox.style.display = labelsOn ? '' : 'none'; });
  if (!labelsOn) lbBox.style.display = 'none';
  /* depth pass: 320 x 180, scene drawn with a packed depth material, sky dome and precipitation hidden */
  var DW = 320, DH = 180, drt = new THREE.WebGLRenderTarget(DW, DH, { type: THREE.FloatType }), dbuf = new Float32Array(DW * DH * 4);
  var depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking });   /* writes 1 - depth into a float target */
  var lastDepth = -1, hasDepth = false;
  function depthPass(){
    var hidden = [];
    scene.traverse(function(o){ if ((o.isPoints || o === BB.L.dome || (o.material && o.material.transparent && !o.isInstancedMesh)) && o.visible){ hidden.push(o); o.visible = false; } });
    var old = scene.overrideMaterial, oldRT = renderer.getRenderTarget(), oldBg = scene.background, oldFog = scene.fog, oldTM = renderer.toneMapping;
    scene.overrideMaterial = depthMat; scene.background = null; scene.fog = null; renderer.toneMapping = THREE.NoToneMapping;
    renderer.setRenderTarget(drt); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
    renderer.readRenderTargetPixels(drt, 0, 0, DW, DH, dbuf);
    renderer.setRenderTarget(oldRT); scene.overrideMaterial = old; scene.background = oldBg; scene.fog = oldFog; renderer.toneMapping = oldTM;
    renderer.setClearColor(0x000000, 1);
    hidden.forEach(function(o){ o.visible = true; });
    hasDepth = true;
  }
  function sceneDepthAt(u, v){
    var x = Math.max(0, Math.min(DW - 1, Math.floor(u * DW))), y = Math.max(0, Math.min(DH - 1, Math.floor(v * DH))), i = (y * DW + x) * 4;
    return 1 - dbuf[i];
  }
  BB._depthAt = function(u, v){ return viewZ(sceneDepthAt(u, v)); };
  function viewZ(d){ var n = camera.near, f = camera.far; var ndc = d * 2 - 1; return 2 * n * f / (f + n - ndc * (f - n)); }
  var pv = new THREE.Vector3(), pc = new THREE.Vector3();
  function updateLabels(force){
    if (!labelsOn) return;
    if (document.getElementById('compare').classList.contains('on')){ lbEls.forEach(function(e){ e.classList.add('hid'); }); return; }
    var t = performance.now();
    if (force || t - lastDepth > 220){ depthPass(); lastDepth = t; }
    var w = lbBox.clientWidth, h = lbBox.clientHeight, placed = [];
    LABELS.forEach(function(l, i){
      pv.set(l[2], l[3], l[4]); pc.copy(pv).applyMatrix4(camera.matrixWorldInverse);
      var dist = -pc.z, el = lbEls[i], show = dist > 1 && dist < (camera.position.y < 4 ? 520 : 2400);
      pv.project(camera);
      var u = pv.x * 0.5 + 0.5, v = pv.y * 0.5 + 0.5;
      if (u < 0.02 || u > 0.98 || v < 0.04 || v > 0.97) show = false;
      if (show && hasDepth){
        /* visible if nothing in the depth buffer is nearer than the anchor (three samples round the anchor, 2 m slack) */
        var ok = 0;
        [[0, 0], [-1.5 / DW, 0], [1.5 / DW, 0]].forEach(function(o){ var dz = viewZ(sceneDepthAt(u + o[0], v + o[1])); if (dz > dist - 2 - dist * 0.01) ok++; });
        if (!ok) show = false;
      }
      var X = u * w, Y = (1 - v) * h;
      if (Y < 62 && X < 300) show = false;   /* never under the title (audit 2: WAVERTREE over the title on phones) */
      /* declutter: a nearer label wins a 120 x 26 px box */
      if (show && placed.some(function(q){ return Math.abs(q[0] - X) < 120 && Math.abs(q[1] - Y) < 26; })) show = false;
      if (show) placed.push([X, Y]);
      el.classList.toggle('hid', !show);
      if (show){ el.style.left = X.toFixed(1) + 'px'; el.style.top = Y.toFixed(1) + 'px'; }
    });
  }

  /* ============ panels ============ */
  var panel = $('panel');
  function openPanel(html){ panel.innerHTML = '<button class="x" id="px" aria-label="Close">Close</button>' + html; panel.classList.add('on'); $('px').onclick = closePanel; }
  function closePanel(){ panel.classList.remove('on'); setCompare(null); document.querySelectorAll('[data-phase]').forEach(function(b){ b.setAttribute('aria-pressed', 'false'); }); showAll(); BB.G.capture.visible = false; }
  function esc(s){ return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  if ($('mlowBtn')){
    var mOn = BB.Q.eggs !== '0'; $('mlowBtn').setAttribute('aria-pressed', String(mOn));
    BB.onEggs = function(){ if (BB.eggs) $('eggN').textContent = BB.eggCount() + '/' + BB.eggs.length; };
    BB.onEggs();
    $('mlowBtn').addEventListener('click', function(){ mOn = !mOn; this.setAttribute('aria-pressed', String(mOn)); if (BB.setMlow) BB.setMlow(mOn); if ($('camWall')) $('camWall').style.display = mOn ? '' : 'none'; });
    if ($('camWall') && !mOn) $('camWall').style.display = 'none';
  }
  $('notesBtn').addEventListener('click', function(){
    var n = N.build();
    function ul(a){ return '<ul>' + a.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; }
    openPanel('<h2>Build notes</h2><h3>Real photographs</h3>' + ul(n.photo) + '<h3>Procedural</h3>' + ul(n.procedural) + '<h3>Unverified or in conflict</h3>' + ul(n.unverified) + '<h3>Left out</h3>' + ul(n.left) + '<h3>Art layer by MLow</h3>' + ul(n.art));
  });
  $('storesBtn').addEventListener('click', function(){
    var norm = function(x){ return String(x).toUpperCase().replace(/[^A-Z0-9]/g, ''); };
    var placed = {}; (BB.signs || []).forEach(function(s){ placed[norm(s.text)] = 1; });
    var html = '<h2>Open in December 2026</h2><p class="mono">Handoff section 5 only. A sign stands in the scene only where the address is verified and maps to a lot.</p>';
    N.stores.forEach(function(g){
      html += '<h3>' + esc(g[0]) + '</h3><ul>' + g[1].map(function(s){
        var on = placed[norm(s[0])];
        return '<li>' + esc(s[0]) + (s[1] ? ' <span class="mono">' + esc(s[1]) + '</span>' : '') + (on ? ' <span class="mono" style="color:#9CD4F5">sign placed</span>' : '') + '</li>';
      }).join('') + '</ul>';
    });
    html += '<h3>Not open, not shown</h3><p class="mono">' + esc(N.notOpen.join(', ')) + '</p>';
    openPanel(html);
  });
  $('seasonBtn').addEventListener('click', function(){
    var on = !BB.seasonalShown; BB.showSeasonal(on); this.setAttribute('aria-pressed', String(on));
    $('sub').textContent = on ? 'Pioneer and W.O. Decker shown: seasonal from 29 May 2026, not berthed on 11 December; berths estimated' : '11 December 2026 · Pioneer and W.O. Decker off season, hidden';
  });

  /* ============ the five phases ============ */
  var GROUPS = ['ground', 'city', 'row', 'piers', 'ships', 'life', 'deck'];
  function showAll(){ GROUPS.forEach(function(g){ BB.G[g].visible = true; }); }
  /* phase 01 overlay: the captured inputs, OSM footprints and coastline as lines */
  (function(){
    var pts = [];
    function poly(P, y, closed){ for (var i = 0; i < P.length - (closed ? 0 : 1); i++){ var a = P[i], b = P[(i + 1) % P.length]; pts.push(a[0], y, a[1], b[0], y, b[1]); } }
    D.buildings.forEach(function(b){ var c = BB.centroid(b.p); if (Math.hypot(c[0], c[1]) < 700) poly(b.p, (b.h || 12) + 0.3, true); });
    D.coast.forEach(function(c){ poly(c, 0.4, false); });
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    var ls = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x61c9e2, transparent: true, opacity: 0.85, depthTest: false, fog: false }));
    ls.renderOrder = 20; BB.G.capture.add(ls); BB.G.capture.visible = false;
  })();
  function solveCards(){
    var f = BB.fdr && BB.fdr[0], resid = 0;
    if (f){ var a = f[0], b = f[f.length - 1]; for (var i = 0; i < f.length - 1; i++) if (Math.abs(f[i][0]) < 200){ a = f[i]; break; } b = f.filter(function(p){ return Math.abs(p[0]) < 220; }).pop() || b; resid = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; if (resid > 90) resid -= 180; if (resid < -90) resid += 180; }
    var sq = Math.round((BB.pier16AreaM2 || 0) / (FT * FT));
    var lots = (BB.rowLots || []).map(function(l){ return l.h; });
    var over = lots.filter(function(h){ return h > 60 * FT; }).length;
    var raw = BB.walkerRawH ? BB.walkerRawH.toFixed(2) + ' m' : 'not loaded';
    function card(t, naive, why, solved){ return '<div class="solve"><b>' + t + '</b><div><span class="n">Naive:</span> ' + naive + '</div><div class="mono">Why it fails: ' + why + '</div><div><span class="s">Solved:</span> ' + solved + '</div></div>'; }
    return card('Shoreline bearing (scene x axis)', '35 degrees', 'the FDR and South Street then run ' + (15).toFixed(0) + ' degrees off the axis, and Wavertree\'s OSM hull lands on Pier 16.', '50 degrees, fitted to the FDR Drive centreline: residual ' + resid.toFixed(1) + ' degrees in this build.') +
      card('Pier 16 deck', 'a 640 × 145 ft rectangle (146,025 sq ft)', '145 ft is wider than the 102 ft of water between the Wavertree and Ambrose hulls as OSM maps them; the deck would cut both ships.', 'the OSM deck outline, ' + sq.toLocaleString('en-US') + ' sq ft; the handoff figure stays on the chip and the conflict is flagged.') +
      card('Schermerhorn Row height', 'one height for the row, 50 to 60 ft (handoff estimate)', over + ' of ' + lots.length + ' OSM lot heights are above 60 ft, and the lots step.', 'each lot at its own OSM height, ' + Math.min.apply(null, lots).toFixed(1) + ' to ' + Math.max.apply(null, lots).toFixed(1) + ' m; flagged as a conflict.') +
      card('Wavertree length', 'a 325 ft hull', '325 ft is sparred length; the OSM hull outline is 85 m (279 ft).', 'hull 263 ft on deck, 40.2 ft beam; bowsprit and jibboom carry the rest toward 325 ft; rig 167 ft.') +
      card('People scale', 'the scanned figures at file size (' + raw + ')', 'they would not match the 1.67 m eye height or the doors.', 'scaled to 1.67 m (factor ' + (BB.walkerScale || 1).toFixed(3) + ').') +
      card('Sun direction', 'the Brooklyn Bridge build\'s mapping', 'its frame was mirrored for this site: shadows fell the wrong way.', 'x = cos(A − 50°)·cos e, z = sin(A − 50°)·cos e, y = sin e, NOAA sun for 40.706 N, 74.003 W.');
  }
  var compare = $('compare'), cmpImg = $('cmpImg'), cmpBar = $('cmpBar'), cmpSlide = $('cmpSlide');
  function setCompare(ref){
    if (!ref){ compare.classList.remove('on'); return; }
    cmpImg.src = ref.src; compare.classList.add('on'); setCam(ref.cam); split();
  }
  function split(){
    var f = +cmpSlide.value / 100; cmpImg.style.clipPath = 'inset(0 ' + ((1 - f) * 100).toFixed(1) + '% 0 0)'; cmpBar.style.left = (f * 100).toFixed(1) + '%';
  }
  cmpSlide.addEventListener('input', split);
  function refHtml(k){ var r = N.refs[k]; return '<img src="' + r.src + '" alt="' + esc(r.what) + '" /><div class="cap">' + esc(r.what) + ' · ' + esc(r.who) + ' · ' + esc(r.lic) + ' · ' + esc(r.when) + ' · Wikimedia Commons</div>'; }
  var revealTimer = null;
  function phase(n){
    clearInterval(revealTimer); setCompare(null); showAll(); BB.G.capture.visible = false;
    document.querySelectorAll('[data-phase]').forEach(function(b){ b.setAttribute('aria-pressed', String(+b.dataset.phase === n)); });
    var bc = BB.cityCount || 0;
    if (n === 1){
      setCam('aerial'); BB.G.capture.visible = true;
      openPanel('<h2>01 Capture</h2><p>What this build was made from, and nothing else:</p><ul>' +
        '<li>OpenStreetMap, extracted for this build: ' + D.buildings.length.toLocaleString('en-US') + ' buildings, ' + D.parts.length.toLocaleString('en-US') + ' parts, ' + D.roads.length.toLocaleString('en-US') + ' road ways, the coastline (blue lines).</li>' +
        '<li>Handoff sections 4 and 5: dimensions, the 2026 fleet, site states, the December 2026 tenants.</li>' +
        '<li>19 photoscanned PBR texture sets (Poly Haven, CC0) and a photographed water normal map.</li>' +
        '<li>4 reference photographs from Wikimedia Commons.</li></ul>' +
        '<p class="mono">' + bc.toLocaleString('en-US') + ' background buildings extruded; the hero buildings, piers and ships are modelled by hand.</p>');
    } else if (n === 2){
      setCam('fulton');
      openPanel('<h2>02 Splat ground truth</h2><p>No Gaussian splat of the Seaport was captured for this build, so none is shown. Real photographs stand in as ground truth:</p>' +
        refHtml('row') + refHtml('boat') + refHtml('wav') + refHtml('piers') +
        '<p class="mono">The photographs date from 2008 to 2011. They show the old Pier 17 mall, the Tin Building on its old site and the Peking: the 2026 scene omits all three.</p>');
    } else if (n === 3){
      setCam('aerial');
      openPanel('<h2>03 Measure and fit</h2><p>Each solved parameter with the naive value, why it fails, and what was used.</p>' + solveCards());
    } else if (n === 4){
      setCam('aerial');
      var order = [['ground', 'opus', 'Land from the OSM coastline, streets, kerbs'], ['city', 'opus', 'OSM footprints extruded, FDR viaduct'], ['row', 'neon', 'Schermerhorn Row, Fulton Market Building, 211 and 213 Water, signs'],
        ['piers', 'opus', 'Piers 15, 16, 17, the Tin Building, the lighthouse'], ['ships', 'opus', 'Wavertree and Ambrose, lofted and rigged'], ['life', 'neon', 'Traffic, parked cars, people']];
      GROUPS.forEach(function(g){ BB.G[g].visible = false; });
      openPanel('<h2>04 Agent rebuild</h2><p><span class="who opus">OPUS</span>structure and math &nbsp; <span class="who neon">NEON</span>scene and surface</p><ul id="rb">' +
        order.map(function(o, i){ return '<li id="rb' + i + '" style="opacity:.35"><span class="who ' + o[1] + '">' + o[1].toUpperCase() + '</span>' + o[2] + '</li>'; }).join('') + '</ul>');
      var k = 0;
      revealTimer = setInterval(function(){
        if (k >= order.length){ clearInterval(revealTimer); BB.G.deck.visible = true; return; }
        BB.G[order[k][0]].visible = true; var li = $('rb' + k); if (li) li.style.opacity = 1; if (order[k][0] === 'life') BB.G.deck.visible = true; k++;
      }, BB.Q.shot ? 1 : 700);
    } else if (n === 5){
      openPanel('<h2>05 Side by side</h2><p>Drag the slider on the scene: photograph left, render right. Cameras are matched by eye.</p><p><button id="c1">Schermerhorn Row</button> <button id="c2">Wavertree</button></p>' +
        '<p class="mono">Expect differences the years explain: the photographs are from 2008 to 2010, the render is 11 December 2026 (bare trees, Peking gone).</p>');
      $('c1').onclick = function(){ setCompare(N.refs.row); }; $('c2').onclick = function(){ setCompare(N.refs.boat); };
      setCompare(N.refs.row);
    }
  }
  BB.phase = phase;
  document.querySelectorAll('[data-phase]').forEach(function(b){ b.addEventListener('click', function(){ phase(+b.dataset.phase); }); });
  $('runAll').addEventListener('click', function(){ var n = 1; phase(n); var it = setInterval(function(){ n++; if (n > 5){ clearInterval(it); return; } phase(n); }, 5200); });

  /* ============ size, loop, ready ============ */
  var stage = $('stage'), lastW = 0, lastH = 0;
  function resize(){
    var w = stage.clientWidth, h = stage.clientHeight;
    if (w === lastW && h === lastH) return; lastW = w; lastH = h;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  var clock = new THREE.Clock(), t = 0;
  /* ?film=1: no clock of its own. window.__film(o) renders one frame at a given time, camera and sky minute and returns it
     as a JPEG data URL, so a film can be cut frame exact (tools/film_rig.mjs). */
  var FILM = new URLSearchParams(location.search).get('film') === '1';
  var lastMin = null;
  window.__film = function(o){
    if (o.min != null && o.min !== lastMin){ BB.setWhen(2026, 12, 11, o.min); lastMin = o.min; }
    camera.position.set(o.p[0], o.p[1], o.p[2]); controls.target.set(o.t[0], o.t[1], o.t[2]);
    camera.fov = o.fov || 55; camera.updateProjectionMatrix(); camera.lookAt(controls.target);
    resize();
    for (var i = 0; i < BB.updaters.length; i++) BB.updaters[i](o.time, o.dt || 1 / 30);
    camera.lookAt(controls.target);
    if (o.blink && BB.sovereign) BB.sovereign.userData.blink = 0.45;
    BB.render();
    return renderer.domElement.toDataURL('image/jpeg', o.q || 0.93);
  };
  function frame(){
    if (!FILM) requestAnimationFrame(frame);
    resize();
    var dt = Math.min(0.1, clock.getDelta()); t += dt;
    for (var i = 0; i < BB.updaters.length; i++) BB.updaters[i](t, dt);
    controls.update();
    BB.render();
    updateLabels(false);
  }
  BB.skyStart(BB.Q.preset || 'dusk');
  (function(){
    var q = new URLSearchParams(location.search), cp = q.get('cp'), ct = q.get('ct');
    if (cp && ct){ var P = cp.split(',').map(Number), T = ct.split(',').map(Number); CAMS.custom = { p: P, t: T, fov: +(q.get('fov') || 55), sub: 'inspection camera' }; BB.Q.cam = 'custom'; }
  })();
  setCam(CAMS[BB.Q.cam] ? BB.Q.cam : 'fulton');
  if (BB.Q.cam === 'walk') walk(+(new URLSearchParams(location.search).get('walk') || 0.4));
  if (BB.Q.season === '1' || new URLSearchParams(location.search).get('season') === '1'){ BB.showSeasonal(true); $('seasonBtn').setAttribute('aria-pressed', 'true'); }
  frame();
  var frames = 0;
  (function ready(){
    var walkersOk = !BB.walkers || BB.walkers.ready();
    if (BB.pending > 0 || !walkersOk){ setTimeout(ready, 120); return; }
    frames++;
    if (frames < 6){ setTimeout(ready, 60); return; }
    var ph = +(BB.Q.phase || 0);
    if (ph) phase(ph);
    var pn = new URLSearchParams(location.search).get('panel'); if (pn === 'notes') $('notesBtn').click(); if (pn === 'stores') $('storesBtn').click();
    setTimeout(function(){ updateLabels(true); window.__BB_READY = true; }, ph === 4 ? 200 : 60);
  })();
})();
