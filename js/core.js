/* core.js: shared namespace, spec constants, renderer, scene, camera, groups, helpers.
   OWNER: coordinator. Agents read from here, do not edit. */
(function(){
  "use strict";
  var BB = window.BB = {};
  var errBox = document.getElementById('err');
  BB.fail = function(msg){ errBox.style.display = 'block'; errBox.textContent = msg; };
  window.addEventListener('error', function(e){ BB.fail('Error: ' + (e.message || e.type)); });

  /* URL params: ?cam=river|tower|profile  ?preset=day|dusk|night  ?shot=1 (still frame for the harness) */
  var q = new URLSearchParams(location.search);
  BB.Q = { cam: q.get('cam'), preset: q.get('preset'), shot: q.get('shot') === '1', armdrop: q.get('armdrop'), fore: q.get('fore'), twist: q.get('twist') };
  if (BB.Q.shot) document.documentElement.classList.add('shot');

  /* ============ spec constants (ground truth, brief) ============ */
  /* 1 unit = 1 metre. z runs along the bridge, Manhattan z<0, Brooklyn z>0.
     y up from mean high water. x across the deck. */
  var S = BB.SPEC = {
    TOWER_DIST: 486, HALF: 243,       /* main span 486.3 m, towers at z = +-243 */
    SAG: 38, TOWER_Y: 84,             /* cable over tower tops at y = 84 */
    DECK_Y: 41,                       /* roadway surface, ground truth ~41.15 m above mean high water (old spec had 10, which made towers read as slender pillars) */
    A: 783.2,                         /* solved: A*(cosh(243/A)-1) = 38 */
    CABLE_X: [-12.6, -3.9, 3.9, 12.6],  /* matched to photos: outer pair over the deck edge trusses, inner pair flanking the promenade (old spec -8,-6,6,8 put suspenders in the traffic lanes) */
    SIDE_SPAN: 280,                   /* each side span */
    TOTAL_LEN: 1833.7,
    WIDTH: 25.9,
    PROMENADE_W: 5.5,
    TRUSS_DEPTH: 10,
    ARCH_ABOVE_ROAD: 36,
    SUSP_STEP: 4.6, SUSP_R: 0.05, CABLE_R: 0.2  /* 40 cm cable, old spec 0.6 radius was a 1.2 m tube */
  };
  BB.cableY = function(z){ return S.A * Math.cosh(z / S.A) - S.A + S.TOWER_Y - S.SAG; };

  /* ============ renderer / scene / camera ============ */
  var canvas = BB.canvas = document.getElementById('view');
  var renderer = BB.renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, preserveDrawingBuffer: BB.Q.shot });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  /* Khronos Neutral keeps Evil Eye Blue blue and dusk haze out of mustard; ?tm=aces brings back the old look to compare (audit 2026-12-19) */
  var tmQ = new URLSearchParams(location.search).get('tm');
  BB.TM = tmQ === 'aces' ? THREE.ACESFilmicToneMapping : tmQ === 'agx' ? THREE.AgXToneMapping : THREE.NeutralToneMapping;
  BB.TM_GAIN = { aces: 1.0, agx: 1.35 }[tmQ] || 0.9;
  renderer.toneMapping = BB.TM;
  renderer.toneMappingExposure = 1.0;

  var scene = BB.scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2c4256);
  scene.fog = new THREE.Fog(0x2c4256, 900, 2600);

  var camera = BB.camera = new THREE.PerspectiveCamera(50, 2, 0.5, 6000);
  var controls = BB.controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI * 0.52;
  controls.minDistance = 30;
  controls.maxDistance = 2200;
  controls.autoRotate = !BB.Q.shot;
  controls.autoRotateSpeed = 0.45;

  /* ============ groups (build order) ============ */
  BB.G = {
    water: new THREE.Group(), towers: new THREE.Group(), cables: new THREE.Group(), deck: new THREE.Group(),
    splat: new THREE.Group(), measure: new THREE.Group(), capture: new THREE.Group()
  };
  for (var k in BB.G) scene.add(BB.G[k]);
  BB.buildGroups = [BB.G.water, BB.G.towers, BB.G.cables, BB.G.deck];

  /* per-frame hooks: modules push function(t, dt) here */
  BB.updaters = [];

  /* ============ helpers ============ */
  BB.box = function(w,h,d,mat,x,y,z,parent,shadow){
    var m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);
    m.position.set(x,y,z);
    if (shadow !== false){ m.castShadow = true; m.receiveShadow = true; }
    parent.add(m); return m;
  };
  BB.addTube = function(points, radius, mat, parent, radial){
    var curve = new THREE.CatmullRomCurve3(points);
    var geo = new THREE.TubeGeometry(curve, Math.max(24, points.length), radius, radial || 10, false);
    var m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    parent.add(m); return m;
  };
  /* deterministic random so renders are comparable between rounds */
  var seed = 1234567;
  BB.rand = function(){ seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
})();
