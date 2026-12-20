/* game.js: N3W YORKERS ONLINE, chapter one. A third person game laid over the finished Seaport scene.
   The scene (window.BB) is MLow's South Street Seaport build, loaded untouched. This file adds a body, a camera,
   ground to stand on (bake.js), people with jobs (world.js), things to find, a save and a HUD. */
(function(){
'use strict';
var T = THREE, BB = window.BB, W = NYO.WORLD, scene = BB.scene, camera = BB.camera, controls = BB.controls;
var MODE = window.NYO_MODE || 'local', SITE = MODE === 'site', OFFLINE = MODE === 'offline', BASE = SITE ? '/online' : '';
var TOUCH = window.matchMedia && matchMedia('(pointer: coarse)').matches;
var $ = function(id){ return document.getElementById(id); };
function au(fn){ try { var a = NYO.audio; if (a && a[fn]) return a[fn].apply(a, [].slice.call(arguments, 1)); } catch(e){} }
function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
function lerpAngle(a, b, t){ var d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * t; }
function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function rng(seed){ return function(){ seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ================= save ================= */
var KEY = 'nyo.save.v2', store = null;
try { store = window.localStorage; store.getItem(KEY); } catch(e){ store = null; }
var S = { avatar: 'cabbie', q: {}, tok: {}, egg: {}, stamp: {}, crate: {}, sc: {}, sk: 0, lit: 0, xp: 0, pos: null, light: 'dusk', track: null, seen: 0 };
try { var old = store && JSON.parse(store.getItem(KEY) || 'null'); if (old && typeof old === 'object') for (var k0 in S) if (old[k0] != null) S[k0] = old[k0]; } catch(e){}
if (W.playable.indexOf(S.avatar) < 0) S.avatar = 'cabbie';
function save(){ if (store) try { store.setItem(KEY, JSON.stringify(S)); } catch(e){} }
var count = function(o){ return Object.keys(o).length; };
/* the save is shared by every chapter, so counts are taken over this chapter's own things */
function nTok(){ var n = 0; for (var i = 0; i < tokens.length; i++) if (S.tok[tokens[i].id]) n++; return n; }
function nSc(){ var n = 0; for (var i = 0; i < sculpts.length; i++) if (S.sc[sculpts[i].d.id]) n++; return n; }
function nStamp(){ var n = 0; W.places.forEach(function(p){ if (S.stamp[p.id]) n++; }); return n; }

/* ================= page ================= */
document.title = 'N3W YORKERS ONLINE · ' + W.name.replace(/\B[A-Z]/g, function(c){ return c.toLowerCase(); });
document.body.classList.add('nyo');
document.body.insertAdjacentHTML('beforeend',
'<div id="nyoTitle"><div class="in">' +
  '<div class="kick">A NEW YORKERS GAME BY MLOW</div>' +
  '<h1>N3W YORKERS<br>ONLINE</h1>' +
  '<div class="chap"><b>CHAPTER ' + W.chapter + '</b> ' + W.name + '</div>' +
  '<div class="lv" id="nyoLv">' + Object.keys(NYO.WORLDS).map(function(id){ var w = NYO.WORLDS[id]; return '<button data-lv="' + id + '"' + (id === W.id ? ' class="on"' : '') + '>' + w.chapter + ' ' + w.name + '</button>'; }).join('') + '</div>' +
  '<div class="pick"><button id="nyoPrev" aria-label="Previous character"><i></i></button><div><small>PLAY AS</small><b id="nyoWho"></b><em id="nyoIdx"></em></div><button id="nyoNext" aria-label="Next character"><i></i></button></div>' +
  '<button id="nyoGo" disabled>BUILDING THE NEIGHBORHOOD</button>' +
  '<div class="foot">' + (TOUCH ? 'Left thumb walks / right thumb looks / hold JUMP for the jetpack / FLY to fly' : 'WASD move / Shift run / Space jump, hold it for the jetpack / B skateboard / F fly / Q boost / E talk / M map') + '</div>' +
'</div></div>' +
'<div id="nyoHud" hidden>' +
  '<div id="nyoObj"><div class="q" id="nyoQ"></div><div class="g" id="nyoG"></div><div class="d" id="nyoD"></div></div>' +
  '<div id="nyoTop"><span class="c tok" title="Subway tokens"><i></i><b id="nyoTok">0</b></span><span class="c egg" title="Art found"><i></i><b id="nyoEgg">0</b></span><span class="c stp" title="City Pass stamps"><i></i><b id="nyoStp">0</b></span>' +
    '<button id="nyoMapBtn">MAP</button><button id="nyoJBtn">JOURNAL</button></div>' +
  '<canvas id="nyoMini" width="336" height="336"></canvas>' +
  '<div id="nyoRank"></div>' +
  '<div id="nyoFly"><div class="mode" id="nyoMode"></div><div class="fuel"><i id="nyoFuel"></i></div><div class="fx" id="nyoFx"></div>' + (TOUCH ? '' : '<div class="keys">B BOARD / F FLY / HOLD SPACE JETPACK / Q BOOST / M MAP</div>') + '</div>' +
  '<div id="nyoPrompt" hidden><kbd>' + (TOUCH ? 'TAP' : 'E') + '</kbd><span id="nyoPT"></span></div>' +
  '<div id="nyoToasts"></div>' +
  '<div id="nyoDlg" hidden><div class="n" id="nyoDN"></div><div class="t" id="nyoDT"></div><div class="m" id="nyoDM"></div></div>' +
  '<div id="nyoStick" hidden><i></i></div>' +
  '<div id="nyoBtns"><button id="nyoSkB">SKATE</button><button id="nyoFlyB">FLY</button><button id="nyoDash">BOOST</button><button id="nyoAct">TALK</button><button id="nyoJump">JUMP</button></div>' +
'</div>' +
'<div id="nyoFlash"></div>' +
'<div id="nyoPanel" hidden><div class="box"><button class="x" id="nyoX" aria-label="Close">CLOSE</button><div id="nyoPB"></div></div></div>');
try { document.fonts.load('40px Redacted'); document.fonts.load('40px Skyline'); } catch(e){}

/* ================= actors ================= */
var loader = new T.GLTFLoader(), cache = {}, actors = [];
function rigUrl(c){ return (SITE ? '/assets/museum/rig/' : '/') + 'rig_' + c + '.glb'; }
var blobGeo = new T.CircleGeometry(0.44, 20); blobGeo.rotateX(-Math.PI / 2);
var blobMat = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false, fog: false });
function actor(x, z, y){
  var g = new T.Group(); g.position.set(x, y || 0, z);
  var b = new T.Mesh(blobGeo, blobMat); b.position.y = 0.03; b.renderOrder = 2; g.add(b); g.blob = b;
  g.wgt = 0; g.speed = 0; scene.add(g); actors.push(g); return g;
}
function dress(g, c){
  g.costume = c;
  if (!cache[c]) cache[c] = loader.loadAsync(rigUrl(c));
  return cache[c].then(function(src){
    if (g.costume !== c || g.dead) return;
    var m = T.SkeletonUtils.clone(src.scene), box = new T.Box3().setFromObject(m), sc = 1.76 / (box.max.y - box.min.y);
    m.scale.multiplyScalar(sc); m.position.y -= box.min.y * sc;
    if (c === 'tough') m.rotation.y += Math.PI / 2;
    m.traverse(function(o){ if (o.isMesh) o.frustumCulled = false; });
    if (g.model) g.remove(g.model);
    g.model = m; g.add(m); g.mixer = new T.AnimationMixer(m); g.idle = g.walk = null;
    src.animations.forEach(function(cl){ var a = g.mixer.clipAction(cl); a.play(); if (/walk/i.test(cl.name)) g.walk = a; else if (!g.idle) g.idle = a; });
    if (g.walk) g.walk.setEffectiveWeight(0);
    g.wgt = 0;
  }).catch(function(e){ console.error('rig', c, e); delete cache[c]; });
}
function animate(g, dt){
  if (!g.mixer) return;
  var want = g.speed > 0.25 ? 1 : 0; g.wgt += (want - g.wgt) * (1 - Math.exp(-dt * 9));
  if (g.walk){ g.walk.setEffectiveWeight(g.wgt); if (g.idle) g.idle.setEffectiveWeight(1 - g.wgt); g.walk.timeScale = clamp(g.speed / 2.3, 0.75, 2.5); }
  g.mixer.update(dt);
}
function tag(text, o){
  o = o || {};
  var c = document.createElement('canvas'), x = c.getContext('2d'), fs = o.fs || 40, font = (o.w || 400) + ' ' + fs + 'px ' + (o.font || 'Skyline, sans-serif');
  x.font = font; var w = Math.ceil(x.measureText(text).width) + (o.pad != null ? o.pad : 40); c.width = w; c.height = fs + 26;
  x.font = font; x.fillStyle = o.bg || 'rgba(8,13,22,.8)';
  var r = o.round != null ? o.round : 8; x.beginPath(); x.moveTo(r, 0); x.arcTo(w, 0, w, c.height, r); x.arcTo(w, c.height, 0, c.height, r); x.arcTo(0, c.height, 0, 0, r); x.arcTo(0, 0, w, 0, r); x.fill();
  x.fillStyle = o.fg || '#ECE8DD'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(text, w / 2, c.height / 2 + 2);
  var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  var s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  var h = o.h || 0.2; s.scale.set(w / c.height * h, h, 1); s.renderOrder = 5; return s;
}

function badge(ch, col){
  var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
  x.fillStyle = '#080D16'; x.beginPath(); x.arc(64, 64, 62, 0, 6.3); x.fill();
  x.fillStyle = col; x.beginPath(); x.arc(64, 64, 54, 0, 6.3); x.fill();
  x.fillStyle = '#080D16'; x.font = '92px Skyline, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 70);
  var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  var s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.scale.set(0.46, 0.46, 1); s.renderOrder = 6; return s;
}

/* ================= player and camera ================= */
var G = null, RAD = 0.3;
var P = { x: W.spawn[0], y: 0, z: W.spawn[1], vx: 0, vz: 0, vy: 0, face: 0, ground: true, g: null, stride: 0 };
/* Camera (audit round 5, 2026-12-20): the chase camera sat 2.4 m up at 4.3 m, pitched 13 degrees down, so the deck
   filled half the frame and the ships and the city sat in a band at the top. It is now an over the shoulder camera:
   3.5 m back, aimed at the shoulders (1.35 m), lens up about 1.8 m and 7 degrees down, 0.45 m to the right of the
   body, lens 50 degrees, so the horizon sits near 40 percent, the feet stay in frame and the player stands left of
   centre. After 1.5 s of walking with no look input the pitch eases
   back to that rest, so one big mouse move cannot leave the view on the boards or the sky. */
var CAM = { pitch: 0.12, dist: 3.5, aim: 1.35, side: 0.45, fov: 50, ease: 1.5 };
var cam = { yaw: Math.PI, pitch: CAM.pitch, dist: CAM.dist, d: CAM.dist, y: 1.5, side: 0, look: 0 };
var state = 'title', paused = false, tNow = 0;
controls.enabled = false; controls.enableDamping = false; controls.autoRotate = false;
controls.minDistance = 0; controls.maxDistance = Infinity; controls.minPolarAngle = 0; controls.maxPolarAngle = Math.PI;

var keys = {}, stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 }, look = { id: null, x: 0, y: 0 };
function input(){
  var ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x;
  var iz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - stick.y;
  var m = Math.hypot(ix, iz); if (m > 1){ ix /= m; iz /= m; m = 1; }
  return { x: ix, z: iz, m: m, run: !!(keys.ShiftLeft || keys.ShiftRight) || Math.hypot(stick.x, stick.y) > 0.88,
    up: !!keys.Space, down: !!(keys.KeyC || keys.ControlLeft) };
}
function surface(){ return BB.onLand && BB.onLand(P.x, P.z) ? 'stone' : 'wood'; }

/* ---- getting around: walk, run, jump, jetpack, boost, flight ----
   MOVE is the whole feel of the game in one table. Speeds in m/s, the rest as named. */
var MOVE = { walk: 2.6, run: 7.4, jet: 11, fly: 16, flyRun: 34, jump: 5.6, grav: 15.5, lift: 30, climb: 8.5, flyUp: 10,
  burn: 0.26, refill: 0.5, dash: 26, dashT: 0.34, dashCost: 0.3, dashCool: 0.7, ceiling: 150 };
var FX = { speed: 0, fuel: 0, spring: 0, magnet: 0 };   /* seconds left on each power up */
var fly = { on: false, fuel: 1, thrust: 0, air: 0, dash: 0, cool: 0, dx: 0, dz: 0, tilt: 0, show: 0, safe: null, fov: 0, wet: 0 };
function can(){ return state === 'play' && !dlg && !panel; }
function jump(){
  if (skOn){ if (can() && NYO.SK.ollie(sk)) au('jump'); return; }
  if (!can() || fly.on || !P.ground) return;
  P.vy = MOVE.jump * (FX.spring > 0 ? 2.3 : 1); P.ground = false; fly.air = 0; au('jump');
}
function toggleFly(){
  if (!can()) return;
  if (skOn) skateOff();
  fly.on = !fly.on; au('ui', fly.on ? 'open' : 'close');
  if (fly.on){ if (P.ground){ P.ground = false; P.vy = 4; } toast('FLYING', TOUCH ? 'HOLD JUMP TO CLIMB' : 'SPACE UP / C DOWN / F TO DROP', 'rank'); }
}
function dash(){
  if (skOn){ if (can()) doTrick(0); return; }
  if (!can() || fly.cool > 0) return;
  if (FX.fuel <= 0){ if (fly.fuel < MOVE.dashCost){ au('ui', 'deny'); return; } fly.fuel -= MOVE.dashCost; }
  var I = input(), fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  if (I.m > 0.2){ fly.dx = fx * I.z + rx * I.x; fly.dz = fz * I.z + rz * I.x; var L = Math.hypot(fly.dx, fly.dz) || 1; fly.dx /= L; fly.dz /= L; }
  else { fly.dx = Math.sin(P.face); fly.dz = Math.cos(P.face); }
  fly.dash = MOVE.dashT; fly.cool = MOVE.dashCool; fly.show = 1; au('boost');
}
function dunk(){
  /* the river is not a shortcut: back to the last dry spot */
  if (skOn) skateOff();
  var q = fly.safe || seat(W.spawn); P.x = q[0]; P.z = q[1]; P.y = q[2]; P.vx = P.vz = P.vy = 0; P.ground = true; fly.on = false;
  au('splash'); flash(); fly.wet++;
  var L = ['THE EAST RIVER IS NOT A SHORTCUT', 'YOU SMELL LIKE THE EAST RIVER NOW', 'A SEAGULL SAW THAT', 'TETANUS SPEEDRUN, ANY PERCENT'];
  toast('SPLASH', L[fly.wet % L.length], 'done');
}
function flash(){ var f = $('nyoFlash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }

function movePlayer(dt){
  if (skOn){ moveSkate(dt); return; }
  var I = can() ? input() : { x: 0, z: 0, m: 0, run: false, up: false, down: false }, k;
  for (k in FX) if (FX[k] > 0) FX[k] = Math.max(0, FX[k] - dt);
  if (fly.cool > 0) fly.cool -= dt;
  var fast = FX.speed > 0 ? 1.7 : 1, tank = FX.fuel > 0;
  var fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  var sp = (fly.on ? (I.run ? MOVE.flyRun : MOVE.fly) : I.run ? MOVE.run : MOVE.walk) * fast;
  if (!fly.on && !P.ground && fly.thrust > 0) sp = Math.max(sp, MOVE.jet * fast);
  var wx = (fx * I.z + rx * I.x) * sp, wz = (fz * I.z + rz * I.x) * sp;
  var a = 1 - Math.exp(-dt * (P.ground ? 11 : fly.on ? 4.5 : 3));
  if (fly.dash > 0){ fly.dash -= dt; wx = fly.dx * MOVE.dash * fast; wz = fly.dz * MOVE.dash * fast; a = 1 - Math.exp(-dt * 16); }
  P.vx += (wx - P.vx) * a; P.vz += (wz - P.vz) * a;
  var air = !P.ground, n = Math.max(1, Math.ceil(Math.hypot(P.vx, P.vz) * dt / 0.12)), h = dt / n;
  for (var i = 0; i < n; i++){
    var dx = P.vx * h, dz = P.vz * h;
    if (clearAt(P.x + dx, P.z + dz, P.y, air)){ P.x += dx; P.z += dz; }
    else if (clearAt(P.x + dx, P.z, P.y, air)){ P.x += dx; P.vz *= 0.5; }
    else if (clearAt(P.x, P.z + dz, P.y, air)){ P.z += dz; P.vx *= 0.5; }
    else { P.vx = P.vz = 0; break; }
  }
  var fl = Math.max(G.floor(P.x, P.z, P.y), parkTop(P.x, P.z, P.y)), water = fl < -0.9, gh = water ? -0.9 : fl;
  fly.thrust = 0;
  if (fly.on){
    var up = (I.up ? 1 : 0) - (I.down ? 1 : 0);
    P.vy += (up * MOVE.flyUp * (I.run ? 1.7 : 1) - P.vy) * (1 - Math.exp(-dt * 6)); P.y += P.vy * dt;
    fly.thrust = 0.35 + 0.65 * Math.min(1, Math.hypot(P.vx, P.vz) / MOVE.fly + Math.abs(up));
    var low = water ? 0.4 : gh;
    if (P.y <= low){ P.y = low; if (P.vy < 0) P.vy = 0; if (up < 0 && !water){ fly.on = false; P.ground = true; au('land', surface()); } }
  } else if (P.ground){
    if (gh < P.y - 0.5){ P.ground = false; P.vy = 0; fly.air = 0; }
    else P.y += (gh - P.y) * (1 - Math.exp(-dt * 18));
    fly.fuel = Math.min(1, fly.fuel + dt * MOVE.refill);
    if (G.reach(P.x, P.z)) fly.safe = [P.x, P.z, P.y];
    else if (fl <= G.height(P.x, P.z) + 0.01 && !G.near(P.x, P.z) && fly.safe){ P.x = fly.safe[0]; P.z = fly.safe[1]; P.y = fly.safe[2]; }  /* fell inside a wall: step back out */
  } else {
    fly.air += dt;
    if (I.up && fly.air > 0.16 && (tank || fly.fuel > 0)){
      fly.thrust = 1; P.vy = Math.min(MOVE.climb, P.vy + MOVE.lift * dt); if (!tank) fly.fuel = Math.max(0, fly.fuel - dt * MOVE.burn);
    }
    P.vy -= MOVE.grav * dt; if (P.vy < -45) P.vy = -45; P.y += P.vy * dt;
    if (P.y <= gh && P.vy <= 0){ if (water){ dunk(); return; } P.y = gh; P.vy = 0; P.ground = true; au('land', surface()); }
  }
  var c = Math.min(G.ceil(P.x, P.z, P.y), MOVE.ceiling); if (P.y > c){ P.y = c; if (P.vy > 0) P.vy = 0; }
  var v = Math.hypot(P.vx, P.vz);
  if (v > 0.35) P.face = lerpAngle(P.face, Math.atan2(P.vx, P.vz), 1 - Math.exp(-dt * 12));
  var g = P.g, lean = fly.on ? Math.min(1, v / MOVE.flyRun) * 1.05 + 0.12 : fly.thrust > 0 ? 0.22 : fly.dash > 0 ? 0.3 : 0;
  fly.tilt += (lean - fly.tilt) * (1 - Math.exp(-dt * 7));
  g.position.set(P.x, P.y, P.z); g.rotation.order = 'YXZ'; g.rotation.y = P.face; g.rotation.x = fly.tilt;
  g.speed = P.ground ? v : 0; g.blob.position.y = 0.03 + (gh - P.y); g.blob.visible = P.y - gh < 14 && fly.tilt < 0.2;
  if (P.ground && v > 0.5){ P.stride += v * dt; var len = v > 3.5 ? 1.25 : 0.72; if (P.stride > len){ P.stride = 0; au('step', surface(), v > 3.5); } }
  /* the pack shows while it is working, and a moment after */
  if (fly.thrust > 0 || fly.dash > 0) fly.show = 1.2; else if (fly.show > 0) fly.show -= dt;
  if (pack){ pack.visible = fly.show > 0 && state === 'play'; var f = Math.max(fly.thrust, fly.dash > 0 ? 1.4 : 0) * (0.8 + Math.random() * 0.4); pack.fl.scale.set(1, f || 0.001, 1); pack.fr.scale.set(1, f || 0.001, 1); }
  au('jet', state === 'play' ? Math.max(fly.thrust * 0.8, fly.dash > 0 ? 1 : 0) : 0);
}
/* a chapter may fence its scatter (tokens, power ups) to where the city actually is: bounds [x0, x1, z0, z1] */
function inBounds(x, z){ var b = W.bounds; return !b || (x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3]); }

/* things stood in the world after the bake (sculptures): round, solid up to their height */
var blocks = [];
function clearAt(x, z, y, air){
  if (!G.pass(x, z, RAD, y, air)) return false;
  for (var i = 0; i < blocks.length; i++){ var b = blocks[i]; if (y < b.h && Math.hypot(x - b.x, z - b.z) < b.r + RAD) return false; }
  return true;
}

/* ================= the skateboard =================
   The kernel is NYO.SK (15_skate.js). It asks the world four things: the rideable surface, the top of low solid
   things, the rails and gaps, and where a move may end. The first two and the last come from the baked grid, so
   every kerb, bench and pier edge in the Seaport is skateable; rails, kickers and gaps come from the park data. */
var sk = NYO.SK.createSkate(), skOn = false, deck = null, PK = null, skMsg = 0;
function parkBuild(){
  var d = W.park; if (!d) return;
  PK = { x: d.x, z: d.z, k: [], l: [], rails: [], gaps: [] };
  var g = new T.Group(), ply = new T.MeshStandardMaterial({ color: 0xB08D62, roughness: 0.85 }), con = new T.MeshStandardMaterial({ color: 0x8C9297, roughness: 0.9 }),
    steel = new T.MeshStandardMaterial({ color: 0xDC6F57, roughness: 0.4, metalness: 0.5 }), edge = new T.MeshStandardMaterial({ color: 0x61C9E2, roughness: 0.5 });
  var y0 = G.height(d.x + d.w / 2, d.z + d.d / 2);
  d.kickers.forEach(function(k){
    var sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(k.l, 0); sh.lineTo(k.l, k.h); sh.closePath();
    var m = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: k.w, bevelEnabled: false }), ply); m.position.set(d.x + k.x, y0, d.z + k.z); g.add(m);
    PK.k.push({ x0: d.x + k.x, x1: d.x + k.x + k.l, z0: d.z + k.z, z1: d.z + k.z + k.w, h: k.h, y: y0 });
  });
  d.ledges.forEach(function(l){
    var m = new T.Mesh(new T.BoxGeometry(l.l, l.h, l.w), con); m.position.set(d.x + l.x + l.l / 2, y0 + l.h / 2, d.z + l.z + l.w / 2); g.add(m);
    var e = new T.Mesh(new T.BoxGeometry(l.l, 0.05, 0.08), edge); e.position.set(d.x + l.x + l.l / 2, y0 + l.h, d.z + l.z + 0.04); g.add(e);
    PK.l.push({ x0: d.x + l.x, x1: d.x + l.x + l.l, z0: d.z + l.z, z1: d.z + l.z + l.w, top: y0 + l.h });
    PK.rails.push({ x1: d.x + l.x, z1: d.z + l.z, x2: d.x + l.x + l.l, z2: d.z + l.z, y1: y0 + l.h, y2: y0 + l.h, name: l.name });
  });
  d.rails.forEach(function(r){
    var L = Math.hypot(r.l, r.y2 - r.y1), m = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, L, 10), steel);
    m.rotation.z = Math.PI / 2 + Math.atan2(r.y2 - r.y1, r.l); m.position.set(d.x + r.x + r.l / 2, y0 + (r.y1 + r.y2) / 2, d.z + r.z); g.add(m);
    [0.06, 0.5, 0.94].forEach(function(u){ var h = r.y1 + (r.y2 - r.y1) * u, p = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, h, 8), steel); p.position.set(d.x + r.x + r.l * u, y0 + h / 2, d.z + r.z); g.add(p); });
    PK.rails.push({ x1: d.x + r.x, z1: d.z + r.z, x2: d.x + r.x + r.l, z2: d.z + r.z, y1: y0 + r.y1, y2: y0 + r.y2, name: r.name });
  });
  d.gaps.forEach(function(q){ PK.gaps.push({ from: { x: d.x + q.from[0], z: d.z + q.from[1], r: q.from[2] }, to: { x: d.x + q.to[0], z: d.z + q.to[1], r: q.to[2] }, name: q.name, bonus: q.bonus }); });
  var sign = tag('THE FDR BANKS', { h: 0.7, font: 'Skyline, Skyline, sans-serif', w: 400, fs: 64, bg: 'rgba(8,13,22,.9)' }); sign.position.set(d.x + d.w / 2, y0 + 4.2, d.z + d.d / 2); g.add(sign);
  scene.add(g);
}
function parkSurf(x, z){
  if (!PK) return -99;
  for (var i = 0; i < PK.k.length; i++){ var k = PK.k[i]; if (x >= k.x0 && x <= k.x1 && z >= k.z0 && z <= k.z1) return k.y + k.h * (x - k.x0) / (k.x1 - k.x0); }
  return -99;
}
function parkSolid(x, z){
  if (!PK) return -99;
  for (var i = 0; i < PK.l.length; i++){ var l = PK.l[i]; if (x >= l.x0 && x <= l.x1 && z >= l.z0 && z <= l.z1) return l.top; }
  return -99;
}
function parkTop(x, z, y){ var a = parkSurf(x, z), b = parkSolid(x, z); return Math.max(a, b > -90 && y >= b - 0.45 ? b : -99); }
/* the ground under the board, read at the board's own height (so a roof is ground when you are on it), and
   smoothed over half a metre so a kerb is a bump and not a launch ramp */
function skGround(x, z){
  var y = sk.y + 0.5, c = G.floor(x, z, y); if (c < -0.9) c = -0.9;
  var sum = c, t, i, o = [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]];
  for (i = 0; i < 4; i++){ t = G.floor(x + o[i][0], z + o[i][1], y); sum += t < c - 0.4 ? c - 0.4 : t > c + 0.4 ? c + 0.4 : t; }
  return Math.max(sum / 5, parkSurf(x, z));
}
var skWorld = {
  surface: skGround,
  solid: function(x, z){ var t = G.topAt(x, z), h = G.height(x, z), low = t - h <= 1.3 && t < 900 ? t : -99; return Math.max(low, parkSolid(x, z)); },
  rails: [], gaps: [],
  collide: function(nx, nz){
    var air = sk.air || !!sk.grind;
    if (clearAt(nx, nz, sk.y, air)) return [nx, nz];
    if (clearAt(nx, sk.z, sk.y, air)) return [nx, sk.z];
    if (clearAt(sk.x, nz, sk.y, air)) return [sk.x, nz];
    return [sk.x, sk.z];
  }
};
function deckBuild(){
  deck = new T.Group();
  var c = document.createElement('canvas'); c.width = 256; c.height = 64; var x = c.getContext('2d');
  x.fillStyle = '#080D16'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#DC6F57'; x.fillRect(0, 0, 256, 9); x.fillRect(0, 55, 256, 9);
  x.fillStyle = '#ECE8DD'; x.font = '44px Skyline, Skyline, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('N3W YORKERS', 128, 34);
  var art = new T.CanvasTexture(c); art.colorSpace = T.SRGBColorSpace;
  var top = new T.MeshStandardMaterial({ color: 0x14181E, roughness: 0.95 }), under = new T.MeshStandardMaterial({ map: art, roughness: 0.6 }), side = new T.MeshStandardMaterial({ color: 0xB08D62, roughness: 0.8 });
  var b = new T.Mesh(new T.BoxGeometry(0.82, 0.022, 0.21), [side, side, top, under, side, side]); b.position.y = 0.1; deck.add(b);
  [-0.31, 0.31].forEach(function(px){
    var nose = new T.Mesh(new T.BoxGeometry(0.13, 0.022, 0.21), [side, side, top, under, side, side]); nose.position.set(px * 1.5, 0.118, 0); nose.rotation.z = px > 0 ? 0.32 : -0.32; deck.add(nose);
    var tr = new T.Mesh(new T.BoxGeometry(0.05, 0.05, 0.2), new T.MeshStandardMaterial({ color: 0x9AA3AA, roughness: 0.4, metalness: 0.7 })); tr.position.set(px * 0.85, 0.07, 0); deck.add(tr);
    [-0.11, 0.11].forEach(function(pz){ var w = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.035, 12), new T.MeshStandardMaterial({ color: 0xECE8DD, roughness: 0.5 })); w.rotation.x = Math.PI / 2; w.position.set(px * 0.85, 0.03, pz); deck.add(w); });
  });
  deck.rotation.order = 'YXZ'; deck.visible = false; scene.add(deck);
}
function toggleSkate(){
  if (!can()) return;
  if (skOn){ skateOff(); au('ui', 'close'); return; }
  if (fly.on || !P.ground){ au('ui', 'deny'); toast('LAND FIRST', 'THE BOARD NEEDS GROUND', 'done'); return; }
  sk = NYO.SK.createSkate(); sk.x = P.x; sk.z = P.z; sk.y = P.y; sk.yaw = cam.yaw; sk.v = Math.min(6, Math.hypot(P.vx, P.vz)); sk.active = true;
  skWorld.rails = PK ? PK.rails : []; skWorld.gaps = PK ? PK.gaps : [];
  skOn = true; deck.visible = true; au('ui', 'open');
  toast('ON THE BOARD', TOUCH ? 'STICK STEERS / JUMP OLLIES / BOOST FLIPS' : 'W PUSH / A D CARVE / SPACE OLLIE / Q R X TRICKS', 'rank');
}
function skateOff(){
  if (!skOn) return; skOn = false; deck.visible = false; P.ground = !sk.air; P.vy = sk.air ? sk.vy : 0; fly.air = 1;
  var g = P.g; g.rotation.z = 0; if (g.model) g.model.position.y -= 0; if (sk.score > (S.sk || 0)){ S.sk = sk.score; save(); }
}
function doTrick(i){ if (NYO.SK.trick(sk, i)){ au('ui', 'blip'); deck.flip = i; } }
var BAILS = ['THE PAVEMENT WON', 'YOUR ANKLES FILED A COMPLAINT', 'A TOURIST FILMED THAT', 'THE KID SAW. THE KID ALWAYS SEES.'];
function moveSkate(dt){
  var I = can() ? input() : { x: 0, z: 0 }, k;
  for (k in FX) if (FX[k] > 0) FX[k] = Math.max(0, FX[k] - dt);
  var inp = { turn: clamp(I.x, -1, 1), push: I.z > 0.2 ? (FX.speed > 0 ? 1.6 : 1) : 0, brake: I.z < -0.2 ? 1 : 0 };
  var n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
  for (var i = 0; i < n; i++) NYO.SK.step(sk, inp, h, skWorld);
  while (sk.events.length){
    var e = sk.events.shift();
    if (e.type === 'land'){ au('land', 'wood'); au('ui', e.points >= 1000 ? 'done' : 'pickup'); toast('+' + e.points.toLocaleString('en-US'), e.tricks.join(' + '), e.points >= 1000 ? 'done' : 'rank'); if (sk.score > (S.sk || 0)) S.sk = sk.score; hud.mode = null; }
    else if (e.type === 'bail'){ au('ui', 'deny'); toast('BAIL', BAILS[Math.floor(tNow) % BAILS.length], 'done'); }
    else if (e.type === 'grind') au('boost');
  }
  P.x = sk.x; P.z = sk.z; P.y = sk.y; P.vx = -Math.sin(sk.yaw) * sk.v; P.vz = -Math.cos(sk.yaw) * sk.v; P.vy = sk.vy; P.ground = !sk.air && !sk.grind; P.face = sk.yaw + Math.PI;
  if (!sk.air && !sk.grind && G.height(P.x, P.z) < -0.9 && P.y < 0){ dunk(); return; }
  if (G.reach(P.x, P.z) && P.ground) fly.safe = [P.x, P.z, P.y];
  if (look.id == null) cam.yaw = lerpAngle(cam.yaw, sk.yaw, 1 - Math.exp(-dt * 3.2));
  var g = P.g, gh = Math.max(G.height(P.x, P.z), -0.9);
  g.position.set(P.x, P.y + 0.12, P.z); g.rotation.order = 'YXZ'; g.rotation.y = P.face + 1.15; g.rotation.x = 0; g.rotation.z = sk.bail > 0 ? 1.2 : 0;
  g.speed = 0; g.blob.position.y = 0.03 + (gh - P.y) - 0.12; g.blob.visible = P.y - gh < 14;
  deck.position.set(P.x, P.y, P.z); deck.rotation.y = sk.yaw + Math.PI / 2;
  var flipT = sk.busy > 0 ? 1 - sk.busy / 0.28 : 0;
  deck.rotation.x = deck.flip === 2 ? 0 : flipT * Math.PI * 2 * (deck.flip === 1 ? -1 : 1);
  deck.rotation.z = (sk.air ? clamp(-sk.vy * 0.03, -0.3, 0.3) : Math.atan(sk.slope || 0)) + (sk.grind ? 0.12 : 0);
  fly.thrust = 0; if (pack) pack.visible = false; au('jet', 0);
}

/* the jetpack: a tank, two nozzles and two flames, on the back of whoever you are */
var pack = null;
function buildPack(){
  pack = new T.Group();
  var body = new T.MeshStandardMaterial({ color: 0x1B2430, roughness: 0.5, metalness: 0.6 }), trim = new T.MeshStandardMaterial({ color: 0xDC6F57, roughness: 0.5 });
  var flame = new T.MeshBasicMaterial({ color: 0x61C9E2, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
  var tank = new T.Mesh(new T.BoxGeometry(0.34, 0.4, 0.13), body); pack.add(tank);
  [-0.11, 0.11].forEach(function(x, i){
    var c = new T.Mesh(new T.CylinderGeometry(0.075, 0.075, 0.46, 12), i ? trim : trim); c.position.set(x, 0, -0.07); pack.add(c);
    var nz = new T.Mesh(new T.CylinderGeometry(0.05, 0.085, 0.1, 12), body); nz.position.set(x, -0.27, -0.07); pack.add(nz);
    var fg = new T.ConeGeometry(0.075, 0.7, 10); fg.translate(0, -0.35, 0); fg.rotateX(Math.PI); fg.translate(0, 0, 0);
    var f = new T.Mesh(new T.ConeGeometry(0.075, 0.7, 10).rotateX(Math.PI).translate(0, -0.35, 0), flame); f.position.set(x, -0.32, -0.07); pack.add(f);
    if (i) pack.fr = f; else pack.fl = f;
  });
  pack.position.set(0, 1.2, -0.2); pack.visible = false; P.g.add(pack);
}

/* a camera point is inside something when it is over ground nobody can stand on, and that ground holds a wall.
   y0 and rise give the camera's height along the boom, so a camera above the roofs is left alone */
function boom(tx, tz, ox, oz, want, y0, rise){
  var st = 0.2, n = Math.ceil(want / st), run = 0, tall = false, start = 0;
  for (var s = 1; s <= n; s++){
    var d = s * st, x = tx + ox * d, z = tz + oz * d;
    if (G.inside(x, z) && G.topAt(x, z) > y0 + rise * d){ if (!run) start = d; run += st; if (G.tallAt(x, z)) tall = true; if (run >= 1.4 && tall) return Math.max(0.7, start - 0.3); }
    else { run = 0; tall = false; }
  }
  return want;
}
/* the title camera: the yaw from which the view past the player runs out over the water (the harbour, the ships,
   Brooklyn across the river) and nothing stands between the lens and the body, so the title is not a lamp post, a
   wall of windows or the viaduct. Water is anything the grid has below the pier drop. */
function titleYaw(){
  var best = cam.yaw, top = -1e9;
  for (var i = 0; i < 48; i++){
    var y = i / 48 * Math.PI * 2, fx = -Math.sin(y), fz = -Math.cos(y), rx = fz, rz = -fx, sc = 0, d, x, z, t;
    for (d = -4.5; d <= 2; d += 0.5) for (var l = -1.4; l <= 1.41; l += 0.7){
      x = P.x + fx * d + rx * l; z = P.z + fz * d + rz * l; t = G.topAt(x, z) - P.y;
      if (t > 1.2 && t < 40) sc -= 12;
    }
    for (d = 6; d <= 120; d += 3){
      x = P.x + fx * d; z = P.z + fz * d; t = G.topAt(x, z) - P.y;
      sc += G.height(x, z) < -0.9 && t < 2 ? (d > 20 ? 2 : 1) : G.tallAt(x, z) || t > 3 ? -1.5 : 0.3;
    }
    if (sc > top){ top = sc; best = y; }
  }
  return best;
}
function moveCamera(dt){
  var title = state === 'title';
  if (title){ if (cam.tb == null) cam.tb = titleYaw(); cam.yaw = cam.tb + Math.sin(performance.now() / 1000 * 0.09) * 0.32; }
  else if (Math.hypot(P.vx, P.vz) > 0.6 && performance.now() - cam.look > CAM.ease * 1000) cam.pitch += (CAM.pitch - cam.pitch) * (1 - Math.exp(-dt * 1.3));
  var v = Math.hypot(P.vx, P.vz), rush = clamp((v - 8) / 22, 0, 1);
  var want = title ? 3.3 : cam.dist * (1 + rush * 0.7 + (fly.on ? 0.35 : 0)), pitch = title ? 0.1 : cam.pitch, cp = Math.cos(pitch);
  var ox = Math.sin(cam.yaw), oz = Math.cos(cam.yaw);
  cam.y += (P.y + (title ? 1.25 : CAM.aim) - cam.y) * (1 - Math.exp(-dt * (P.ground ? 10 : 16)));
  var d = boom(P.x, P.z, ox, oz, want * cp, cam.y, Math.tan(pitch)) / cp;
  cam.d += (d - cam.d) * (1 - Math.exp(-dt * (d < cam.d ? 22 : 4)));
  var cx = P.x + ox * cam.d * cp, cz = P.z + oz * cam.d * cp, cy = cam.y + Math.sin(pitch) * cam.d;
  /* the shoulder: camera and aim both slide to the camera's right (left on the title, so the body clears the logo);
     it shrinks as the boom closes in, and folds away if the shifted lens would sit inside a wall */
  var rx = oz, rz = -ox, sw = title ? -0.75 : CAM.side * clamp((cam.d - 1) / 1.8, 0, 1);
  if (sw && G.inside(cx + rx * sw, cz + rz * sw) && G.topAt(cx + rx * sw, cz + rz * sw) > cy) sw = 0;
  cam.side += (sw - cam.side) * (1 - Math.exp(-dt * 6));
  cx += rx * cam.side; cz += rz * cam.side;
  var ct = G.topAt(cx, cz), under = cy > ct - 1 ? ct : Math.max(G.height(cx, cz), -1.6);
  cy = Math.max(cy, under + 0.35);
  camera.position.set(cx, cy, cz); controls.target.set(P.x + rx * cam.side, cam.y, P.z + rz * cam.side); camera.lookAt(controls.target);
  /* speed opens the lens */
  if (!fly.fov) fly.fov = camera.aspect >= 1 ? CAM.fov : camera.fov;
  var fov = fly.fov + rush * 16; if (Math.abs(camera.fov - fov) > 0.05){ camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 5)); camera.updateProjectionMatrix(); }
  if (P.g.model) P.g.model.visible = cam.d > 0.85;
}

/* ================= world population ================= */
var npcs = [], byId = {}, wander = [], tokens = [], tokMesh = null, crates = [], eggs = [], beacon = null;
function seat(at, rad){ var p = G.settle(at[0], at[1], rad || 0.36); return p; }
function populate(){
  W.npcs.forEach(function(d){
    var p = seat(d.at), g = actor(p[0], p[1], p[2]); dress(g, d.rig); g.rotation.y = d.face || 0;
    var n = { d: d, g: g, x: p[0], z: p[1], y: p[2], home: d.face || 0 };
    n.name = tag(d.name, { h: 0.2, bg: 'rgba(8,13,22,.9)' }); n.name.position.y = 2.12; g.add(n.name);
    n.bang = badge('!', '#F0785C'); n.bang.position.y = 2.62; g.add(n.bang);
    n.ask = badge('?', '#6FD6F0'); n.ask.position.y = 2.62; g.add(n.ask);
    npcs.push(n); byId[d.id] = n;
  });
  var R = rng(77);
  W.wanderers.forEach(function(d, i){
    var p = seat(d.at), g = actor(p[0], p[1], p[2]); dress(g, d.rig); g.rotation.y = R() * 6.28;
    wander.push({ d: d, g: g, hx: p[0], hz: p[1], tx: p[0], tz: p[1], wait: 1 + R() * 5, line: i % W.small.length, R: rng(100 + i) });
  });
  /* subway tokens: a seeded scatter over ground the player can actually reach */
  var cand = [], R2 = rng(1811);
  for (var x = -215; x <= 215; x += 6) for (var z = -235; z <= 195; z += 6){
    var px = x + (R2() - 0.5) * 4, pz = z + (R2() - 0.5) * 4;
    if (G.reach(px, pz) && Math.hypot(px - P.x, pz - P.z) > 8 && inBounds(px, pz)) cand.push([px, pz, R2()]);
  }
  cand.sort(function(a, b){ return a[2] - b[2]; });
  cand.forEach(function(c){
    if (tokens.length >= 72) return;
    for (var i = 0; i < tokens.length; i++) if (Math.hypot(tokens[i].x - c[0], tokens[i].z - c[1]) < 15) return;
    tokens.push({ x: c[0], z: c[1], y: G.height(c[0], c[1]), id: (W.id === 'seaport' ? 't' : W.id + '_t') + tokens.length });
  });
  var tg = new T.CylinderGeometry(0.17, 0.17, 0.035, 24); tg.rotateX(Math.PI / 2);
  tokMesh = new T.InstancedMesh(tg, new T.MeshStandardMaterial({ color: 0xc9a25a, metalness: 0.95, roughness: 0.28, emissive: 0x7a5a1c, emissiveIntensity: 0.55 }), tokens.length);
  tokMesh.frustumCulled = false; scene.add(tokMesh);
  /* fish crates */
  var cc = document.createElement('canvas'); cc.width = 256; cc.height = 128; var cx = cc.getContext('2d');
  cx.fillStyle = '#8a6a48'; cx.fillRect(0, 0, 256, 128); cx.strokeStyle = '#5b422a'; cx.lineWidth = 3;
  for (var s = 0; s < 5; s++){ cx.beginPath(); cx.moveTo(0, s * 26 + 12); cx.lineTo(256, s * 26 + 12); cx.stroke(); }
  cx.fillStyle = '#1b2530'; cx.font = '54px Skyline, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('FULTON', 128, 68);
  var ct = new T.CanvasTexture(cc); ct.colorSpace = T.SRGBColorSpace;
  var cm = new T.MeshStandardMaterial({ map: ct, roughness: 0.85 }), cg = new T.BoxGeometry(0.62, 0.4, 0.44);
  (W.crates || []).forEach(function(at, i){
    var p = seat(at, 0.45), m = new T.Mesh(cg, cm); m.position.set(p[0], p[2] + 0.2, p[1]); m.rotation.y = i * 1.3; m.visible = false; scene.add(m);
    crates.push({ m: m, x: p[0], z: p[1], id: 'c' + i });
  });
  /* the art layer: the sixteen eggs already in the scene */
  (BB.eggs || []).forEach(function(e){
    var piece = e.p && window.EGG_DATA ? EGG_DATA.pieces.filter(function(q){ return q.n === e.p; })[0] : null;
    eggs.push({ id: e.id, x: e.at.x, z: e.at.z, r: Math.max(5.5, (e.r || 2) + 3.5), t: piece ? piece.t : e.t, k: piece ? 'NEW YORKERS No. ' + piece.n + ' / ' + piece.f : (e.k || 'MLow'), s: piece ? piece.story : e.s, img: piece ? piece.img : null });
  });
  /* objective beacon */
  beacon = new T.Group();
  var beam = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 40, 8, 1, true), new T.MeshBasicMaterial({ color: 0x2962FF, transparent: true, opacity: 0.34, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }));
  beam.position.y = 20; beacon.add(beam);
  var ring = new T.Mesh(new T.RingGeometry(0.9, 1.05, 40), new T.MeshBasicMaterial({ color: 0x2962FF, transparent: true, opacity: 0.8, depthWrite: false, fog: false, side: T.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; beacon.add(ring); beacon.ring = ring; scene.add(beacon);
}

/* ================= power ups ================= */
var POW = {
  speed:  { c: 0x61C9E2, n: 'ESPRESSO',     d: 'EVERYTHING FASTER',        t: 22 },
  fuel:   { c: 0xDC6F57, n: 'FULL TANK',    d: 'JETPACK WITHOUT LIMIT',    t: 25 },
  spring: { c: 0xECE8DD, n: 'NEW SNEAKERS', d: 'JUMP THREE STOREYS',       t: 25 },
  magnet: { c: 0x9A7430, n: 'TOKEN MAGNET', d: 'TOKENS COME TO YOU',       t: 30 }
};
var pows = [];
function powers(){
  var kinds = Object.keys(POW), geo = new T.OctahedronGeometry(0.34), beamG = new T.CylinderGeometry(0.06, 0.06, 26, 6, 1, true), R = rng(4242), n = 0;
  function add(kind, x, y, z, roof){
    var m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: POW[kind].c, fog: false, toneMapped: false })); m.position.set(x, y + 1.1, z);
    var halo = new T.Mesh(geo, new T.MeshBasicMaterial({ color: POW[kind].c, transparent: true, opacity: 0.28, blending: T.AdditiveBlending, depthWrite: false, fog: false })); halo.scale.setScalar(1.7); m.add(halo);
    if (roof){ var bm = new T.Mesh(beamG, new T.MeshBasicMaterial({ color: POW[kind].c, transparent: true, opacity: 0.22, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide })); bm.position.y = 13; m.add(bm); }
    scene.add(m); pows.push({ kind: kind, x: x, y: y + 1.1, z: z, m: m, off: 0, i: n++ });
  }
  W.places.forEach(function(p, i){ var q = G.settle(p.at[0] + 3.5, p.at[1] + 2.5, 0.4); add(kinds[i % 4], q[0], q[2], q[1], false); });
  /* and on the roofs, where only a jetpack gets you: flat spots near the streets you can walk */
  var roof = 0, tries = 0;
  while (roof < 16 && tries++ < 6000){
    var x = -190 + R() * 380, z = -230 + R() * 400, t = G.topAt(x, z);
    if (t < 7 || t > 80 || G.reach(x, z)) continue;
    if (Math.abs(G.topAt(x + 1, z) - t) > 0.3 || Math.abs(G.topAt(x - 1, z) - t) > 0.3 || Math.abs(G.topAt(x, z + 1) - t) > 0.3 || Math.abs(G.topAt(x, z - 1) - t) > 0.3) continue;
    var ok = false; for (var a = 0; a < 8 && !ok; a++) ok = G.reach(x + Math.cos(a * 0.785) * 22, z + Math.sin(a * 0.785) * 22);
    if (!ok) continue;
    var far = true; pows.forEach(function(q){ if (Math.hypot(q.x - x, q.z - z) < 28) far = false; }); if (!far) continue;
    add(kinds[roof % 4], x, t, z, true); roof++;
  }
}
function powerTick(t){
  for (var i = 0; i < pows.length; i++){
    var p = pows[i];
    if (p.off){ if (t > p.off){ p.off = 0; p.m.visible = true; } continue; }
    p.m.rotation.y = t * 1.6 + i; p.m.position.y = p.y + Math.sin(t * 2.2 + i) * 0.12;
    if (state === 'play' && Math.abs(p.x - P.x) < 1.7 && Math.abs(p.z - P.z) < 1.7 && Math.abs(p.y - P.y - 0.9) < 2){
      var k = POW[p.kind]; FX[p.kind] = k.t; if (p.kind === 'fuel') fly.fuel = 1;
      p.off = t + 45; p.m.visible = false; au('ui', 'pickup'); xp(3); toast(k.n, k.d, 'rank'); hud.fx = null;
    }
  }
}
/* ================= sculptures ================= */
var sculpts = [];
function sculptures(){
  if (!W.sculptures) return;
  var plinth = new T.MeshStandardMaterial({ color: 0xECE8DD, roughness: 0.7 }), pg = new T.CylinderGeometry(1.7, 1.9, 0.5, 40);
  function spot(at){
    for (var d = 0; d < 26; d += 1.5) for (var a = 0; a < 6.28; a += d ? 1.5 / d : 7){
      var x = at[0] + Math.cos(a) * d, z = at[1] + Math.sin(a) * d, ok = true;
      for (var i = 0; i < 12 && ok; i++){ var px = x + Math.cos(i * 0.524) * 2.6, pz = z + Math.sin(i * 0.524) * 2.6; ok = G.reach(px, pz) && !G.solid(px, pz) && G.topAt(px, pz) - G.height(px, pz) < 0.3; }
      if (ok && G.reach(x, z) && (!W.park || x < W.park.x - 3 || x > W.park.x + W.park.w + 3 || z < W.park.z - 3 || z > W.park.z + W.park.d + 3)) return [x, z, G.height(x, z)];
    }
    return null;
  }
  W.sculptures.forEach(function(d){
    if (d.placed){ sculpts.push({ d: d, x: d.at[0], z: d.at[1], y: G.height(d.at[0], d.at[1] + d.h * 0.6), ok: true, placed: true, reach: d.h * 0.75 + 3 }); return; }
    var p = spot(d.at); if (!p) return;
    var g = new T.Group(); g.position.set(p[0], p[2], p[1]);
    var b = new T.Mesh(pg, plinth); b.position.y = 0.25; g.add(b);
    var name = tag(d.t.toUpperCase(), { h: 0.3, bg: 'rgba(8,13,22,.92)' }); name.position.y = 1.5; name.position.z = 2.2; g.add(name);
    scene.add(g); blocks.push({ x: p[0], z: p[1], r: 1.9, h: p[2] + d.h + 0.5 });
    sculpts.push({ d: d, g: g, x: p[0], z: p[1], y: p[2], name: name, face: Math.atan2(W.spawn[0] - p[0], W.spawn[1] - p[1]) });
  });
  /* the models are meshopt packed, the Seaport page has no decoder: borrow the Exchange's, then load one at a time */
  if (!sculpts.some(function(c){ return !c.placed; })) return;
  var sc = document.createElement('script'); sc.src = '/nyse/js/meshopt_decoder.js';
  sc.onload = function(){
    var L = new T.GLTFLoader(); if (window.MeshoptDecoder) L.setMeshoptDecoder(window.MeshoptDecoder);
    var i = 0;
    (function next(){
      var s = sculpts[i++]; if (!s) return; if (s.placed){ next(); return; }
      L.load('/nyse/models/' + s.d.f + '_m.glb', function(gl){
        var m = gl.scene, box = new T.Box3().setFromObject(m), k = s.d.h / (box.max.y - box.min.y);
        m.scale.multiplyScalar(k); m.position.set(-(box.min.x + box.max.x) / 2 * k, 0.5 - box.min.y * k, -(box.min.z + box.max.z) / 2 * k);
        var pivot = new T.Group(); pivot.add(m); pivot.rotation.y = s.face; s.g.add(pivot); s.name.position.set(Math.sin(s.face) * 2.2, 1.5, Math.cos(s.face) * 2.2); s.ok = true; next();
      }, undefined, function(e){ console.error('sculpture', s.d.f, e); next(); });
    })();
  };
  document.head.appendChild(sc);
}
function showSculpt(s){
  var first = !S.sc[s.d.id];
  if (first){ S.sc[s.d.id] = 1; xp(20); au('ui', 'pickup'); save(); passive(); }
  openPanel('<div class="art"><div><div class="kick">SCULPTURE ' + nSc() + ' OF ' + sculpts.length + (first ? ' / FOUND' : '') + '</div><h2>' + esc(s.d.t) + '</h2>' +
    '<p>Built from NEW YORKERS No. ' + s.d.n + ' by MLow. One of ten sculptures of the art, first drawn up as a proposal for the plaza at the Stock Exchange. ' + (s.placed ? 'This is that plaza, as a proposal: nothing like it stands on Broad Street.' : 'Here they are just allowed to be enormous.') + '</p>' +
    (SITE ? '<div class="set"><a href="/n/' + s.d.n + '" target="_blank" rel="noopener">SEE THE PIECE</a></div>' : '') + '</div></div>', 'art');
}

/* ================= the subway between chapters ================= */
var portals = [];
function buildPortals(){
  (W.portals || []).forEach(function(d){
    var p = G.settle(d.at[0], d.at[1], 0.8), g = new T.Group(); g.position.set(p[0], p[2], p[1]);
    var green = new T.MeshStandardMaterial({ color: 0x1F6B4A, roughness: 0.5, metalness: 0.4 }), post = new T.CylinderGeometry(0.06, 0.08, 2.6, 10);
    [-0.9, 0.9].forEach(function(x){ var m = new T.Mesh(post, green); m.position.set(x, 1.3, 0); g.add(m);
      var globe = new T.Mesh(new T.SphereGeometry(0.2, 16, 12), new T.MeshBasicMaterial({ color: 0x61C9E2, fog: false, toneMapped: false })); globe.position.set(x, 2.75, 0); g.add(globe); });
    var bar = new T.Mesh(new T.BoxGeometry(2, 0.5, 0.08), green); bar.position.y = 2.2; g.add(bar);
    var sign = tag(d.name, { h: 0.42, bg: 'rgba(8,13,22,.95)' }); sign.position.set(0, 3.3, 0); g.add(sign);
    var ring = new T.Mesh(new T.RingGeometry(1.0, 1.2, 40), new T.MeshBasicMaterial({ color: 0x61C9E2, transparent: true, opacity: 0.8, depthWrite: false, fog: false, side: T.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; g.add(ring);
    g.rotation.y = Math.atan2(W.spawn[0] - p[0], W.spawn[1] - p[1]); scene.add(g);
    portals.push({ d: d, x: p[0], z: p[1], g: g });
  });
}
function ride(d){
  if (skOn) skateOff();
  S.pos = null; save(); flash(); au('ui', 'open');
  toast('STAND CLEAR OF THE CLOSING DOORS', NYO.WORLDS[d.to].name, 'job');
  setTimeout(function(){ location.href = NYO.levelUrl(d.to); }, 900);
}

/* ================= fast travel ================= */
function warp(x, z, name){
  if (skOn) skateOff();
  if (rushing()){ au('ui', 'deny'); if (panel) closePanel(); toast('NO CABS ON A RUSH JOB', 'USE YOUR LEGS. OR THE JETPACK.', 'done'); return; }
  var q = G.settle(x, z, 0.36);
  P.x = q[0]; P.z = q[1]; P.y = q[2]; P.vx = P.vz = P.vy = 0; P.ground = true; fly.on = false; fly.dash = 0; cam.y = P.y + 1.5; fly.safe = [P.x, P.z, P.y];
  flash(); au('ui', 'open'); if (panel) closePanel();
  if (!name){ var bd = 60; W.places.forEach(function(p){ var d = Math.hypot(p.at[0] - P.x, p.at[1] - P.z); if (d < bd){ bd = d; name = p.name; } }); }
  toast('YOU ARE NOW AT', (name || 'SOMEWHERE ON THE MAP').toUpperCase(), 'job');
}

/* ================= quests ================= */
var QB = {}; W.quests.forEach(function(q){ QB[q.id] = q; });
function qs(id){ return S.q[id] || (S.q[id] = { s: 0 }); }
function done(q){ return qs(q.id).s >= q.steps.length; }
function open(q){ return !done(q) && (!q.needs || done(QB[q.needs])); }
function step(q){ return q.steps[qs(q.id).s]; }
function started(q){ return qs(q.id).s > 0 && !done(q); }
var tokN = function(){ return nTok(); };
function progress(q){
  var st = step(q); if (!st) return '';
  if (st.collect) return count(S.crate) + ' of ' + st.n;
  if (st.tokens) return Math.min(tokN(), st.tokens) + ' of ' + st.tokens;
  var out = '';
  if (st.visit || st.roofs){ var c = qs(q.id).c || {}; out = count(c) + ' of ' + (st.roofs || st.visit.length); }
  if (st.skate) out = (skOn ? sk.score : S.sk || 0).toLocaleString('en-US') + ' of ' + st.skate.toLocaleString('en-US');
  if (st.sculpt) out = nSc() + ' of ' + st.sculpt;
  if (st.high) out = Math.max(0, Math.round(P.y)) + ' of ' + st.high + ' m';
  if (st.secs) out = (out ? out + ' / ' : '') + Math.max(0, Math.ceil(qs(q.id).t || 0)) + ' S LEFT';
  return out;
}
function rushing(){ return W.quests.some(function(q){ var st = step(q); return started(q) && st && st.secs; }); }
function roleOf(id){
  for (var i = 0; i < W.quests.length; i++){ var q = W.quests[i], st = step(q); if (st && st.talk === id && started(q)) return { q: q, kind: 'ask' }; }
  for (i = 0; i < W.quests.length; i++){ q = W.quests[i]; st = step(q); if (st && st.talk === id && open(q) && qs(q.id).s === 0) return { q: q, kind: 'bang' }; }
  return null;
}
function marks(){ npcs.forEach(function(n){ var r = roleOf(n.d.id); n.bang.visible = !!r && r.kind === 'bang'; n.ask.visible = !!r && r.kind === 'ask'; }); crates.forEach(function(c){ var q = QB.fish, st = q && step(q); c.m.visible = !!(st && st.collect && !S.crate[c.id]); }); }
function xp(n){
  var before = rank(); S.xp += n; var after = rank();
  if (after[1] !== before[1]) toast('YOU ARE NOW A', after[1], 'rank');
  hud.rank = null;
}
function rank(){ var r = W.ranks[0]; W.ranks.forEach(function(x){ if (S.xp >= x[0]) r = x; }); return r; }
function advance(q){
  var st = qs(q.id); st.s++; delete st.c; delete st.t; S.track = q.id;
  var ns = step(q); if (ns && ns.secs) st.t = ns.secs;
  if (done(q)){
    xp(q.xp); toast('JOB DONE', q.title, 'done'); au('ui', 'done');
    if (W.quests.every(done)) setTimeout(function(){ toast('CHAPTER ' + W.chapter + ' COMPLETE', W.done || 'THE SEAPORT KNOWS YOUR NAME', 'done'); }, 3200);
    S.track = null;
  } else { if (st.s === 1) toast('NEW JOB', q.title, 'job'); au('ui', 'quest'); }
  marks(); save(); passive();
}
function passive(){
  W.quests.forEach(function(q){
    if (!started(q)) return; var st = step(q);
    if (st.collect && count(S.crate) >= st.n) advance(q);
    else if (st.tokens && tokN() >= st.tokens) advance(q);
    else if (st.visit && count(qs(q.id).c || {}) >= st.visit.length) advance(q);
    else if (st.roofs && count(qs(q.id).c || {}) >= st.roofs) advance(q);
    else if (st.sculpt && nSc() >= st.sculpt) advance(q);
  });
}
/* the jobs that are about moving: clocks, heights, rooftops and one bird. Runs ten times a second */
function skyJobs(dt){
  W.quests.forEach(function(q){
    if (!started(q)) return; var st = step(q), s = qs(q.id);
    if (st.secs && !dlg){
      if (s.t == null) s.t = st.secs;
      s.t -= dt;
      if (s.t <= 0){ s.s--; delete s.c; delete s.t; au('ui', 'deny'); toast('TOO SLOW', st.fail || 'TRY IT AGAIN', 'done'); marks(); save(); return; }
    }
    if (st.skate && skOn && sk.score >= st.skate && !sk.air){ toast('THE KID SAW THAT', sk.score.toLocaleString('en-US') + ' POINTS', 'job'); advance(q); }
    else if (st.high && P.y >= st.high){ toast('HIGH ENOUGH', 'NOW GET DOWN IN ONE PIECE', 'job'); advance(q); }
    else if (st.roofs && P.ground && P.y > 6 && P.y - G.height(P.x, P.z) > 4){
      var c = s.c || (s.c = {}), fresh = true, k; for (k in c) if (Math.hypot(c[k][0] - P.x, c[k][1] - P.z) < 18) fresh = false;
      if (fresh){ c['r' + count(c)] = [Math.round(P.x), Math.round(P.z)]; au('ui', 'quest'); toast('ROOFTOP ' + count(c) + ' OF ' + st.roofs, ['NO DOOR. NICE LIGHT.', 'NO DOOR. ONE PIGEON.', 'NO DOOR. THERE IS A CHAIR UP HERE.'][count(c) % 3], 'job'); passive(); save(); }
    }
    else if (st.catch && gull && Math.hypot(gull.position.x - P.x, gull.position.z - P.z) < 3.4 && Math.abs(gull.position.y - P.y - 1) < 3.4){ toast('GOT THE HOT DOG', 'THE GULL WILL REMEMBER THIS', 'job'); advance(q); }
  });
}
/* ================= the seagull ================= */
var gull = null;
function buildGull(){
  var d = W.gull; if (!d) return;
  gull = new T.Group();
  var white = new T.MeshStandardMaterial({ color: 0xF2EFE6, roughness: 0.8, side: T.DoubleSide }), grey = new T.MeshStandardMaterial({ color: 0x9AA3AA, roughness: 0.8, side: T.DoubleSide });
  var body = new T.Mesh(new T.SphereGeometry(0.28, 12, 8), white); body.scale.set(0.8, 0.75, 2); gull.add(body);
  var head = new T.Mesh(new T.SphereGeometry(0.17, 10, 8), white); head.position.set(0, 0.14, 0.58); gull.add(head);
  var beak = new T.Mesh(new T.ConeGeometry(0.06, 0.24, 8), new T.MeshStandardMaterial({ color: 0xDC6F57, roughness: 0.6 })); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.11, 0.8); gull.add(beak);
  var wg = new T.PlaneGeometry(1.5, 0.5); wg.translate(0.75, 0, 0); wg.rotateX(-Math.PI / 2);
  gull.wl = new T.Mesh(wg, grey); gull.wr = new T.Mesh(wg, grey); gull.wr.scale.x = -1; gull.wl.position.y = gull.wr.position.y = 0.1; gull.add(gull.wl, gull.wr);
  var dog = new T.Group(), bun = new T.Mesh(new T.CylinderGeometry(0.075, 0.075, 0.5, 10), new T.MeshStandardMaterial({ color: 0xD9B77E, roughness: 0.9 })), frank = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.62, 10), new T.MeshStandardMaterial({ color: 0xB5452F, roughness: 0.6 }));
  frank.position.y = 0.05; dog.add(bun, frank); dog.rotation.z = Math.PI / 2; dog.position.set(0, 0.02, 0.86); gull.add(dog); gull.dog = dog;
  gull.name = tag(d.label || 'HAS YOUR HOT DOG', { h: 0.34, bg: 'rgba(220,111,87,.95)', col: '#080D16' }); gull.name.position.y = 1; gull.add(gull.name);
  gull.scale.setScalar(2.2); gull.a = 0; scene.add(gull);
}
function gullTick(t, dt){
  if (!gull) return;
  var d = W.gull, q = QB.gull || QB.w_lunch, st = q && step(q), hunt = !!(st && st.catch && started(q)), has = !q || !done(q) && !(q && qs(q.id).s > 1);
  var dist = Math.hypot(gull.position.x - P.x, gull.position.z - P.z, gull.position.y - P.y);
  var sp = hunt && dist < 16 ? 15 : 8;
  gull.a += sp / d.r * dt;
  var x = d.at[0] + Math.cos(gull.a) * d.r, z = d.at[1] + Math.sin(gull.a) * d.r, y = d.y + Math.sin(gull.a * 3) * 5;
  gull.rotation.y = Math.atan2(x - gull.position.x, z - gull.position.z); gull.position.set(x, y, z);
  var f = Math.sin(t * (sp > 8 ? 16 : 9)) * 0.6; gull.wl.rotation.z = f; gull.wr.rotation.z = -f;
  gull.dog.visible = has; gull.name.visible = hunt;
}
function tracked(){
  var q = S.track && QB[S.track]; if (q && started(q)) return q;
  for (var i = 0; i < W.quests.length; i++) if (started(W.quests[i])) return W.quests[i];
  return null;
}
/* where the HUD should point right now */
function target(){
  var q = tracked(), best = null, bd = 1e9, d;
  if (q){
    var st = step(q);
    if (st.talk){ var n = byId[st.talk]; return { x: n.x, z: n.z, q: q, goal: st.goal }; }
    if (st.catch && gull) return { x: gull.position.x, z: gull.position.z, q: q, goal: st.goal };
    if (st.skate && W.park) return { x: W.park.x + W.park.w / 2, z: W.park.z + W.park.d / 2, q: q, goal: st.goal };
    if (st.sculpt){ sculpts.forEach(function(c){ if (!S.sc[c.d.id] && (d = Math.hypot(c.x - P.x, c.z - P.z)) < bd){ bd = d; best = c; } }); return best ? { x: best.x, z: best.z, q: q, goal: st.goal } : { q: q, goal: st.goal }; }
    if (st.collect) crates.forEach(function(c){ if (!S.crate[c.id] && (d = Math.hypot(c.x - P.x, c.z - P.z)) < bd){ bd = d; best = c; } });
    if (st.tokens) tokens.forEach(function(c){ if (!S.tok[c.id] && (d = Math.hypot(c.x - P.x, c.z - P.z)) < bd){ bd = d; best = c; } });
    if (st.visit){ var c0 = qs(q.id).c || {}; st.visit.forEach(function(v){ if (!c0[v.id] && (d = Math.hypot(v.at[0] - P.x, v.at[1] - P.z)) < bd){ bd = d; best = { x: v.at[0], z: v.at[1] }; } }); }
    return best ? { x: best.x, z: best.z, q: q, goal: st.goal } : { q: q, goal: st.goal };
  }
  npcs.forEach(function(n){ var r = roleOf(n.d.id); if (r && r.kind === 'bang' && (d = Math.hypot(n.x - P.x, n.z - P.z)) < bd){ bd = d; best = n; } });
  if (best) return { x: best.x, z: best.z, goal: best.d.name + ' has a job for you' };
  return { goal: W.quests.every(done) ? 'Every job is done. The art and the tokens are still out there.' : (W.hello || 'Walk the Seaport') };
}

/* ================= talk ================= */
var dlg = null;
function say(name, lines, voice, after){
  dlg = { name: name, lines: lines, i: 0, n: 0, t: 0, voice: voice || 1, after: after };
  $('nyoDlg').hidden = false; $('nyoDN').textContent = name; $('nyoDT').textContent = ''; $('nyoDM').textContent = '';
  $('nyoPrompt').hidden = true; au('talk', dlg.voice); document.body.classList.add('talking');
}
function nextLine(){
  if (!dlg) return;
  var line = dlg.lines[dlg.i];
  if (dlg.n < line.length){ dlg.n = line.length; $('nyoDT').textContent = line; return; }
  dlg.i++; dlg.n = 0;
  if (dlg.i >= dlg.lines.length){ var a = dlg.after; dlg = null; $('nyoDlg').hidden = true; document.body.classList.remove('talking'); au('ui', 'close'); if (a) a(); }
  else { au('ui', 'blip'); au('talk', dlg.voice + dlg.i); }
}
function typeLine(dt){
  if (!dlg) return; var line = dlg.lines[dlg.i];
  if (dlg.n < line.length){ dlg.t += dt * 46; var n = Math.min(line.length, Math.floor(dlg.t)); if (n !== dlg.n){ dlg.n = n; $('nyoDT').textContent = line.slice(0, n); } }
  else { dlg.t = 0; $('nyoDM').textContent = (TOUCH ? 'TAP' : 'E') + (dlg.i < dlg.lines.length - 1 ? ' / NEXT' : ' / DONE'); return; }
  if (dlg.n === 0) dlg.t = Math.max(dlg.t, 0); $('nyoDM').textContent = '';
}
function talkTo(n){
  var r = roleOf(n.d.id); P.face = Math.atan2(n.x - P.x, n.z - P.z);
  if (r){ say(n.d.name, step(r.q).say, n.d.voice, function(){ advance(r.q); }); }
  else { n.li = ((n.li || 0) + 1) % n.d.idle.length; say(n.d.name, [n.d.idle[n.li]], n.d.voice); }
}

/* ================= things nearby ================= */
var near = null;
function findNear(){
  var best = null, bd = 1e9, d;
  npcs.forEach(function(n){ d = Math.hypot(n.x - P.x, n.z - P.z); if (d < 2.7 && d < bd){ bd = d; best = { kind: 'npc', n: n, text: 'Talk to ' + n.d.name }; } });
  wander.forEach(function(w){ d = Math.hypot(w.g.position.x - P.x, w.g.position.z - P.z); if (d < 2.2 && d < bd){ bd = d; best = { kind: 'wander', w: w, text: 'Say hello' }; } });
  portals.forEach(function(c){ d = Math.hypot(c.x - P.x, c.z - P.z); if (d < 2.6 && d < bd){ bd = d; best = { kind: 'portal', c: c, text: 'Take the ' + c.d.name.toLowerCase().replace('subway', 'subway').replace(/\b[a-z]/g, function(m){ return m.toUpperCase(); }).replace('Take The ', '') }; } });
  if (!best) sculpts.forEach(function(c){ d = Math.hypot(c.x - P.x, c.z - P.z); if (d < (c.reach || 6) && d < bd && P.y < c.y + 3){ bd = d; best = { kind: 'sculpt', c: c, text: S.sc[c.d.id] ? 'Look again: ' + c.d.t : 'Look at the sculpture' }; } });
  if (!best) eggs.forEach(function(e){ d = Math.hypot(e.x - P.x, e.z - P.z); if (d < e.r && d < bd){ bd = d; best = { kind: 'egg', e: e, text: S.egg[e.id] ? 'Look again: ' + e.t : 'Look closer' }; } });
  near = best;
}
function act(){
  if (state !== 'play') return;
  if (panel){ closePanel(); return; }
  if (dlg){ nextLine(); return; }
  if (!near) return;
  au('ui', 'open');
  if (near.kind === 'npc') talkTo(near.n);
  else if (near.kind === 'wander'){ var w = near.w; w.wait = 4; w.line = (w.line + 1) % W.small.length; say(W.names[w.d.rig] || 'A New Yorker', [W.small[w.line]], 9 + w.line); }
  else if (near.kind === 'egg') showEgg(near.e);
  else if (near.kind === 'sculpt') showSculpt(near.c);
  else if (near.kind === 'portal') ride(near.c.d);
}
function showEgg(e){
  var first = !S.egg[e.id];
  if (first){ S.egg[e.id] = 1; xp(25); au('ui', 'pickup'); save(); }
  openPanel('<div class="art">' + (e.img ? '<img src="' + esc(e.img) + '" alt="">' : '') + '<div><div class="kick">' + esc(e.k) + (first ? ' / FOUND' : '') + '</div><h2>' + esc(e.t) + '</h2><p>' + esc(e.s) + '</p>' +
    '<div class="meta">Art layer ' + count(S.egg) + ' of ' + eggs.length + '. MLow\'s art over the old port, not part of the historical record.</div></div></div>', 'art');
}
function pickups(){
  var i, t, d;
  for (i = 0; i < tokens.length; i++){ t = tokens[i]; if (S.tok[t.id]) continue; d = Math.hypot(t.x - P.x, t.z - P.z); if (d < (FX.magnet > 0 ? 11 : 1.15) && Math.abs(P.y - t.y) < (FX.magnet > 0 ? 40 : 2)){ S.tok[t.id] = 1; xp(5); au('ui', 'pickup'); hud.tok = null; passive(); save(); } }
  var st = QB.fish && step(QB.fish);
  if (st && st.collect) crates.forEach(function(c){ if (!S.crate[c.id] && Math.hypot(c.x - P.x, c.z - P.z) < 1.5){ S.crate[c.id] = 1; c.m.visible = false; au('ui', 'pickup'); toast('FISH CRATE', count(S.crate) + ' OF ' + st.n, 'job'); passive(); save(); } });
  W.places.forEach(function(p){ if (!S.stamp[p.id] && Math.hypot(p.at[0] - P.x, p.at[1] - P.z) < p.r){ S.stamp[p.id] = 1; xp(15); au('ui', 'stamp'); toast('CITY PASS STAMPED', p.name.toUpperCase(), 'stamp'); hud.stp = null; save(); } });
  W.quests.forEach(function(q){ var s = step(q); if (s && s.visit && started(q)){ var c = qs(q.id).c || (qs(q.id).c = {}); s.visit.forEach(function(v){ if (!c[v.id] && Math.hypot(v.at[0] - P.x, v.at[1] - P.z) < v.r){ c[v.id] = 1; au('ui', 'quest'); toast('YOU STOOD AT', v.name.toUpperCase(), 'job'); passive(); save(); } }); } });
}

/* ================= people ================= */
function people(dt){
  npcs.forEach(function(n){
    var d = Math.hypot(P.x - n.x, P.z - n.z), want = d < 9 ? Math.atan2(P.x - n.x, P.z - n.z) : n.home;
    n.g.rotation.y = lerpAngle(n.g.rotation.y, want, 1 - Math.exp(-dt * 5));
    n.name.visible = d < 22; animate(n.g, d < 70 ? dt : 0);
  });
  wander.forEach(function(w){
    var g = w.g, p = g.position, d = Math.hypot(P.x - p.x, P.z - p.z), dx = w.tx - p.x, dz = w.tz - p.z, L = Math.hypot(dx, dz);
    if (d < 1.6 || (dlg && near && near.w === w)){ g.speed = 0; g.rotation.y = lerpAngle(g.rotation.y, Math.atan2(P.x - p.x, P.z - p.z), 1 - Math.exp(-dt * 6)); }
    else if (L > 0.25){
      var nx = p.x + dx / L * 1.25 * dt, nz = p.z + dz / L * 1.25 * dt;
      if (G.free(nx, nz, 0.3, p.y)){ p.x = nx; p.z = nz; p.y += (G.height(nx, nz) - p.y) * 0.3; g.speed = 1.25; g.rotation.y = lerpAngle(g.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-dt * 6)); }
      else { w.tx = p.x; w.tz = p.z; }
    } else {
      g.speed = 0; w.wait -= dt;
      if (w.wait <= 0){ w.wait = 2 + w.R() * 7; var a = w.R() * 6.28, r = 3 + w.R() * w.d.r, x = w.hx + Math.cos(a) * r, z = w.hz + Math.sin(a) * r; if (G.reach(x, z) && G.clear(p.x, p.z, x, z)){ w.tx = x; w.tz = z; } }
    }
    animate(g, d < 70 ? dt : 0);
  });
}
var M4 = new T.Matrix4(), Q4 = new T.Quaternion(), V3 = new T.Vector3(), S3 = new T.Vector3(1, 1, 1), Z3 = new T.Vector3(0, 0, 0), UP = new T.Vector3(0, 1, 0);
function spin(t){
  for (var i = 0; i < tokens.length; i++){
    var k = tokens[i];
    if (S.tok[k.id]){ M4.compose(V3.set(k.x, -50, k.z), Q4.identity(), Z3); }
    else { Q4.setFromAxisAngle(UP, t * 2.2 + i); M4.compose(V3.set(k.x, k.y + 0.85 + Math.sin(t * 2 + i) * 0.07, k.z), Q4, S3); }
    tokMesh.setMatrixAt(i, M4);
  }
  tokMesh.instanceMatrix.needsUpdate = true;
  crates.forEach(function(c, i){ if (c.m.visible) c.m.rotation.y = t * 0.6 + i; });
}

/* ================= HUD ================= */
var hud = {}, mini = null, miniX = null, base = null;
function set(id, key, v){ if (hud[key] !== v){ hud[key] = v; $(id).textContent = v; } }
function toast(a, b, kind){
  var d = document.createElement('div'); d.className = 'toast ' + (kind || ''); d.innerHTML = '<small>' + esc(a) + '</small><b>' + esc(b) + '</b>';
  $('nyoToasts').appendChild(d); setTimeout(function(){ d.classList.add('out'); }, 3600); setTimeout(function(){ d.remove(); }, 4300);
}
function drawHud(){
  var tg = target(), d = tg.x != null ? Math.hypot(tg.x - P.x, tg.z - P.z) : -1;
  set('nyoQ', 'q', tg.q ? tg.q.title : W.name);
  set('nyoG', 'g', tg.goal + (tg.q && progress(tg.q) ? ' / ' + progress(tg.q) : ''));
  set('nyoD', 'd', d < 0 ? '' : d < 4 ? 'HERE' : Math.round(d) + ' M');
  set('nyoTok', 'tok', tokN() + ' / ' + tokens.length); set('nyoEgg', 'egg', eggs.length ? count(S.egg) + ' / ' + eggs.length : nSc() + ' / ' + sculpts.length); set('nyoStp', 'stp', nStamp() + ' / ' + W.places.length);
  var r = rank(); set('nyoRank', 'rank', r[1] + ' / ' + S.xp + ' XP');
  var pr = $('nyoPrompt'), show = !!near && !dlg && !panel && state === 'play';
  if (pr.hidden === show) pr.hidden = !show; if (show) set('nyoPT', 'pt', near.text);
  var ab = $('nyoAct'), lab = dlg ? 'NEXT' : near ? (near.kind === 'egg' ? 'LOOK' : 'TALK') : ''; if (hud.ab !== lab){ hud.ab = lab; ab.textContent = lab || 'TALK'; ab.classList.toggle('on', !!lab); }
  if (beacon){ beacon.visible = d > 5 && state === 'play'; if (tg.x != null){ beacon.position.set(tg.x, Math.max(G.height(tg.x, tg.z), -0.5), tg.z); var s = 1 + Math.sin(tNow * 3) * 0.12; beacon.ring.scale.set(s, s, 1); } }
  var mode = skOn ? 'SKATING / ' + sk.score.toLocaleString('en-US') + (sk.grind ? ' / GRINDING' : '') : fly.on ? 'FLYING / ' + Math.round(P.y) + ' M UP' : !P.ground && P.y - G.height(P.x, P.z) > 3 ? Math.round(P.y) + ' M UP' : '';
  set('nyoMode', 'mode', mode);
  var fu = FX.fuel > 0 ? 100 : Math.round(fly.fuel * 100); if (hud.fu !== fu){ hud.fu = fu; $('nyoFuel').style.width = fu + '%'; $('nyoFuel').parentNode.classList.toggle('low', fu < 30); $('nyoFuel').parentNode.classList.toggle('inf', FX.fuel > 0); }
  var fxs = ''; for (var k in FX) if (FX[k] > 0) fxs += '<span style="--c:#' + ('00000' + POW[k].c.toString(16)).slice(-6) + '">' + POW[k].n + ' ' + Math.ceil(FX[k]) + '</span>';
  if (hud.fx !== fxs){ hud.fx = fxs; $('nyoFx').innerHTML = fxs; }
  if (hud.sb !== skOn){ hud.sb = skOn; $('nyoSkB').classList.toggle('on', skOn); $('nyoSkB').textContent = skOn ? 'WALK' : 'SKATE'; $('nyoDash').textContent = skOn ? 'FLIP' : 'BOOST'; }
  var fb = $('nyoFlyB'); if (hud.fb !== fly.on){ hud.fb = fly.on; fb.classList.toggle('on', fly.on); fb.textContent = fly.on ? 'DROP' : 'FLY'; }
  drawMini(tg);
}
function drawMini(tg){
  if (!base) return;
  var x = miniX, Wd = mini.width, c = Wd / 2, ppm = base.width / (G.x1 - G.x0), view = 150, sc = Wd / (view * ppm);
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, Wd, Wd);
  x.save(); x.beginPath(); x.arc(c, c, c - 2, 0, 6.3); x.clip(); x.fillStyle = '#16405A'; x.fillRect(0, 0, Wd, Wd);
  x.translate(c, c); x.rotate(cam.yaw); x.scale(sc, sc); x.translate(-(P.x - G.x0) * ppm, -(P.z - G.z0) * ppm);
  x.imageSmoothingEnabled = true; x.drawImage(base, 0, 0); x.restore();
  var k = Wd / view, ca = Math.cos(cam.yaw), sa = Math.sin(cam.yaw);
  function pt(wx, wz, edge){ var dx = wx - P.x, dz = wz - P.z, px = (dx * ca - dz * sa) * k, py = (dx * sa + dz * ca) * k, L = Math.hypot(px, py), lim = c - 14; if (L > lim){ if (!edge) return null; px *= lim / L; py *= lim / L; } return [c + px, c + py]; }
  var p;
  tokens.forEach(function(t){ if (!S.tok[t.id] && (p = pt(t.x, t.z))){ x.fillStyle = '#C9A25A'; x.beginPath(); x.arc(p[0], p[1], 3.2, 0, 6.3); x.fill(); } });
  crates.forEach(function(t){ if (t.m.visible && (p = pt(t.x, t.z))){ x.fillStyle = '#ECE8DD'; x.fillRect(p[0] - 5, p[1] - 4, 10, 8); } });
  npcs.forEach(function(n){ var r = roleOf(n.d.id); if ((p = pt(n.x, n.z, !!r))){ x.fillStyle = r ? (r.kind === 'bang' ? '#2962FF' : '#61C9E2') : '#8FA7AB'; x.beginPath(); x.arc(p[0], p[1], r ? 8 : 4.5, 0, 6.3); x.fill(); if (r){ x.fillStyle = '#080D16'; x.font = '13px Skyline, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(r.kind === 'bang' ? '!' : '?', p[0], p[1] + 1); } } });
  for (var id in peers){ var g = peers[id].g.position; if ((p = pt(g.x, g.z))){ x.fillStyle = '#9CD4F5'; x.beginPath(); x.arc(p[0], p[1], 5, 0, 6.3); x.fill(); } }
  if (tg.x != null && (p = pt(tg.x, tg.z, true))){ x.strokeStyle = '#2962FF'; x.lineWidth = 4; x.beginPath(); x.arc(p[0], p[1], 11 + Math.sin(tNow * 4) * 2, 0, 6.3); x.stroke(); }
  /* the player, drawn pointing where the body faces */
  x.save(); x.translate(c, c); x.rotate(cam.yaw - P.face + Math.PI); x.fillStyle = '#ECE8DD'; x.strokeStyle = '#080D16'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(0, -13); x.lineTo(9, 10); x.lineTo(0, 5); x.lineTo(-9, 10); x.closePath(); x.stroke(); x.fill(); x.restore();
  x.strokeStyle = 'rgba(236,232,221,.85)'; x.lineWidth = 3; x.beginPath(); x.arc(c, c, c - 3, 0, 6.3); x.stroke();
}

/* ================= panels ================= */
var panel = null;
function openPanel(html, kind){ panel = kind || 'p'; $('nyoPB').innerHTML = html; $('nyoPanel').hidden = false; $('nyoPanel').className = kind || ''; for (var k in keys) keys[k] = false; }
function closePanel(){ if (!panel) return; panel = null; $('nyoPanel').hidden = true; au('ui', 'close'); }
function journal(){
  if (panel === 'journal'){ closePanel(); return; }
  au('ui', 'open');
  var h = '<div class="kick">' + rank()[1] + ' / ' + S.xp + ' XP</div><h2>JOURNAL</h2><div class="cols"><div><h3>JOBS</h3>';
  W.quests.forEach(function(q){
    var st = done(q) ? 'done' : started(q) ? 'on' : open(q) ? 'open' : 'locked', giver = byId[q.giver].d.name;
    h += '<button class="job ' + st + '" data-q="' + q.id + '"' + (st === 'on' ? '' : ' disabled') + '><b>' + q.title + '</b><span>' +
      (st === 'done' ? 'Done' : st === 'on' ? esc(step(q).goal) + (progress(q) ? ' / ' + progress(q) : '') + (tracked() === q ? ' / TRACKING' : '') : st === 'open' ? 'Ask ' + esc(giver) : 'Something has to happen first') + '</span></button>';
  });
  h += '</div><div><h3>CITY PASS / ' + nStamp() + ' OF ' + W.places.length + '</h3><div class="stamps">';
  W.places.forEach(function(p){ h += '<span class="' + (S.stamp[p.id] ? 'got' : '') + '"><b>' + (S.stamp[p.id] ? esc(p.name) : 'NOT YET VISITED') + '</b><i>' + (S.stamp[p.id] ? esc(p.sub) : '') + '</i></span>'; });
  h += '</div><h3>POCKETS</h3><p class="pk">' + tokN() + ' of ' + tokens.length + ' subway tokens / ' + count(S.egg) + ' of ' + eggs.length + ' pieces of the art layer</p>';
  h += '<h3>SETTINGS</h3><div class="set"><button id="nyoLight">LIGHT: ' + S.light.toUpperCase() + '</button><button id="nyoSnd">SOUND: ' + (NYO.audio && NYO.audio.muted ? 'OFF' : 'ON') + '</button><button id="nyoChar">CHANGE CHARACTER</button><button id="nyoStuck">I AM STUCK</button></div>';
  if (!OFFLINE) h += '<div class="set"><a href="' + BASE + '/levels">CITY PASS: 183 ROOMS</a><a href="' + BASE + '/quiz">CITY QUIZ</a></div>';
  h += '</div></div>';
  openPanel(h, 'journal');
  [].forEach.call(document.querySelectorAll('#nyoPB .job.on'), function(b){ b.onclick = function(){ S.track = b.dataset.q; save(); closePanel(); }; });
  $('nyoLight').onclick = function(){ light(); journal(); journal(); };
  $('nyoSnd').onclick = function(){ if (NYO.audio) NYO.audio.setMute(!NYO.audio.muted); journal(); journal(); };
  $('nyoChar').onclick = function(){ closePanel(); state = 'title'; $('nyoTitle').classList.remove('out'); $('nyoTitle').hidden = false; $('nyoHud').hidden = true; };
  $('nyoStuck').onclick = function(){ warp(W.spawn[0], W.spawn[1]); };
}
function bigMap(){
  if (panel === 'map'){ closePanel(); return; }
  au('ui', 'open');
  openPanel('<div class="kick">CHAPTER ' + W.chapter + '</div><h2>' + W.name + '</h2><canvas id="nyoBig" width="1100" height="1100"></canvas><div class="meta">' + (TOUCH ? 'Tap' : 'Click') + ' anywhere on the map to travel there. Blue ring: the job. Bang: someone with a job. Diamonds: power ups. Triangles: sculptures.</div><div class="set warp" id="nyoWarp"></div>', 'map');
  $('nyoWarp').innerHTML = W.places.map(function(pl, i){ return '<button data-i="' + i + '">' + esc(pl.name.toUpperCase()) + '</button>'; }).join('');
  $('nyoWarp').onclick = function(e){ var i = e.target.getAttribute && e.target.getAttribute('data-i'); if (i != null){ var pl = W.places[+i]; warp(pl.at[0], pl.at[1], pl.name); } };
  $('nyoBig').onclick = function(e){ var r = this.getBoundingClientRect(); warp(-235 + (e.clientX - r.left) / r.width * 460, -255 + (e.clientY - r.top) / r.height * 460); };
  var c = $('nyoBig'), x = c.getContext('2d'), x0 = -235, z0 = -255, span = 460, k = c.width / span, ppm = base.width / (G.x1 - G.x0);
  x.fillStyle = '#16405A'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(base, (x0 - G.x0) * ppm, (z0 - G.z0) * ppm, span * ppm, span * ppm, 0, 0, c.width, c.height);
  function pt(wx, wz){ return [(wx - x0) * k, (wz - z0) * k]; }
  var p; x.textAlign = 'center';
  W.places.forEach(function(pl){ p = pt(pl.at[0], pl.at[1]); var got = S.stamp[pl.id]; x.fillStyle = got ? '#080D16' : 'rgba(8,13,22,.45)'; x.fillRect(p[0] - 8, p[1] - 8, 16, 16); if (got){ x.font = '19px Skyline, sans-serif'; x.lineWidth = 5; x.strokeStyle = 'rgba(236,232,221,.9)'; x.strokeText(pl.name, p[0], p[1] - 16); x.fillText(pl.name, p[0], p[1] - 16); } });
  tokens.forEach(function(t){ if (S.tok[t.id]) return; p = pt(t.x, t.z); x.fillStyle = '#9A7430'; x.beginPath(); x.arc(p[0], p[1], 4, 0, 6.3); x.fill(); });
  npcs.forEach(function(n){ var r = roleOf(n.d.id); p = pt(n.x, n.z); x.fillStyle = r ? (r.kind === 'bang' ? '#2962FF' : '#61C9E2') : '#5A6E78'; x.beginPath(); x.arc(p[0], p[1], r ? 13 : 7, 0, 6.3); x.fill(); if (r){ x.fillStyle = '#080D16'; x.font = '20px Skyline, sans-serif'; x.textBaseline = 'middle'; x.fillText(r.kind === 'bang' ? '!' : '?', p[0], p[1] + 1); x.textBaseline = 'alphabetic'; } });
  sculpts.forEach(function(c){ p = pt(c.x, c.z); x.fillStyle = S.sc[c.d.id] ? '#2962FF' : '#ECE8DD'; x.strokeStyle = '#080D16'; x.lineWidth = 3; x.beginPath(); x.moveTo(p[0], p[1] - 13); x.lineTo(p[0] + 11, p[1] + 8); x.lineTo(p[0] - 11, p[1] + 8); x.closePath(); x.fill(); x.stroke(); });
  portals.forEach(function(c){ p = pt(c.x, c.z); x.fillStyle = '#1F6B4A'; x.strokeStyle = '#ECE8DD'; x.lineWidth = 3; x.beginPath(); x.arc(p[0], p[1], 11, 0, 6.3); x.fill(); x.stroke(); x.fillStyle = '#ECE8DD'; x.font = '15px Skyline, sans-serif'; x.textBaseline = 'middle'; x.fillText('S', p[0], p[1] + 1); x.textBaseline = 'alphabetic'; });
  pows.forEach(function(w){ if (w.off) return; p = pt(w.x, w.z); x.fillStyle = '#' + ('00000' + POW[w.kind].c.toString(16)).slice(-6); x.strokeStyle = '#080D16'; x.lineWidth = 2; x.beginPath(); x.moveTo(p[0], p[1] - 9); x.lineTo(p[0] + 7, p[1]); x.lineTo(p[0], p[1] + 9); x.lineTo(p[0] - 7, p[1]); x.closePath(); x.fill(); x.stroke(); });
  var tg = target(); if (tg.x != null){ p = pt(tg.x, tg.z); x.strokeStyle = '#2962FF'; x.lineWidth = 6; x.beginPath(); x.arc(p[0], p[1], 20, 0, 6.3); x.stroke(); }
  p = pt(P.x, P.z); x.save(); x.translate(p[0], p[1]); x.rotate(Math.PI - P.face); x.fillStyle = '#ECE8DD'; x.strokeStyle = '#080D16'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, -20); x.lineTo(14, 15); x.lineTo(0, 8); x.lineTo(-14, 15); x.closePath(); x.stroke(); x.fill(); x.restore();
}
function light(){ var L = ['dusk', 'night', 'day'], n = L[(L.indexOf(S.light) + 1) % 3]; S.light = n; S.lit = 1; BB.setPreset(n); au('setMood', n); save(); }

/* ================= HUD rest (audit 2026-12-19) =================
   The world comes first: the counters, minimap, rank and key hints fade after 2.5 s with no new input (a held
   walking key counts once, so they also rest while you walk) and come back on any key, mouse move, touch or wheel.
   The job line only dims. Prompts, dialogue, toasts and the touch buttons never fade. */
var hudLast = 0;
function hudWake(){ hudLast = performance.now(); var h = $('nyoHud'); if (h.classList.contains('idle')) h.classList.remove('idle'); }
['keydown', 'pointermove', 'pointerdown', 'touchstart', 'wheel'].forEach(function(ev){
  window.addEventListener(ev, function(e){ if (!e.repeat) hudWake(); }, { passive: true });
});
/* the key hint line has done its job after a minute of play on screen; then it goes for good (audit round 5) */
var hudPlay = 0;
setInterval(function(){
  var h = $('nyoHud'), rest = state === 'play' && !panel && !dlg && performance.now() - hudLast > 2500;
  if (rest !== h.classList.contains('idle')) h.classList.toggle('idle', rest);
  if (state === 'play' && !rest && !h.classList.contains('learned') && (hudPlay += 0.25) > 60) h.classList.add('learned');
}, 250);

/* ================= input ================= */
var canvas = $('view');
window.addEventListener('keydown', function(e){
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (state === 'title'){
    if (e.code === 'Enter' || e.code === 'Space'){ if (!$('nyoGo').disabled) start(); e.preventDefault(); }
    /* walking is the start: a movement key enters the game and the step is not lost (audit 2026-12-19) */
    else if (/^(KeyW|KeyA|KeyS|KeyD|ArrowUp|ArrowDown)$/.test(e.code) && !$('nyoGo').disabled){ start(); keys[e.code] = true; }
    if (e.code === 'ArrowLeft') pickChar(-1); if (e.code === 'ArrowRight') pickChar(1); return;
  }
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === 'KeyE' || e.code === 'Enter') act();
  else if (e.code === 'Space'){ if (dlg || panel) act(); else jump(); e.preventDefault(); }
  else if (e.code === 'Escape'){ if (panel) closePanel(); else if (dlg){ dlg.i = dlg.lines.length - 1; dlg.n = 1e9; nextLine(); } }
  else if (e.code === 'KeyM' || e.code === 'KeyT') bigMap();
  else if (e.code === 'KeyF') toggleFly();
  else if (e.code === 'KeyQ') dash();
  else if (e.code === 'KeyB') toggleSkate();
  else if (e.code === 'KeyR'){ if (skOn) doTrick(1); }
  else if (e.code === 'KeyX'){ if (skOn) doTrick(2); }
  else if (e.code === 'KeyJ' || e.code === 'Tab'){ journal(); e.preventDefault(); }
  else if (e.code === 'KeyL') light();
  else if (e.code === 'KeyH') document.body.classList.toggle('nyo-photo');
  else if (e.code === 'KeyV'){ var tg = target(); if (tg.x != null) cam.yaw = Math.atan2(P.x - tg.x, P.z - tg.z); }
  if (e.code.indexOf('Arrow') === 0) e.preventDefault();
});
window.addEventListener('keyup', function(e){ keys[e.code] = false; });
window.addEventListener('blur', function(){ for (var k in keys) keys[k] = false; stick.x = stick.y = 0; });
canvas.addEventListener('pointerdown', function(e){
  if (state !== 'play') return; au('start');
  if (dlg){ nextLine(); return; }
  if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && e.clientY > innerHeight * 0.35 && stick.id == null){
    stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; var s = $('nyoStick'); s.hidden = false; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.firstChild.style.transform = '';
  } else if (look.id == null){ look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; }
  try { canvas.setPointerCapture(e.pointerId); } catch(err){}
});
canvas.addEventListener('pointermove', function(e){
  if (e.pointerId === stick.id){
    var dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, L = Math.hypot(dx, dy), R = 56; if (L > R){ dx *= R / L; dy *= R / L; }
    stick.x = dx / R; stick.y = dy / R; $('nyoStick').firstChild.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  } else if (e.pointerId === look.id){
    var k = e.pointerType === 'touch' ? 0.0062 : 0.0046;
    cam.yaw -= (e.clientX - look.x) * k; cam.pitch = clamp(cam.pitch + (e.clientY - look.y) * k * 0.8, -0.22, 1.25); look.x = e.clientX; look.y = e.clientY; cam.look = performance.now();
  }
});
function up(e){ if (e.pointerId === stick.id){ stick.id = null; stick.x = stick.y = 0; $('nyoStick').hidden = true; } if (e.pointerId === look.id) look.id = null; }
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up);
canvas.addEventListener('wheel', function(e){ if (state === 'play'){ cam.dist = clamp(cam.dist + e.deltaY * 0.004, 2, 9); e.preventDefault(); } }, { passive: false });
canvas.addEventListener('contextmenu', function(e){ e.preventDefault(); });
$('nyoAct').addEventListener('pointerdown', function(e){ e.preventDefault(); au('start'); act(); });
$('nyoJump').addEventListener('pointerdown', function(e){ e.preventDefault(); au('start'); jump(); keys.Space = true; try { this.setPointerCapture(e.pointerId); } catch(err){} });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function(ev){ $('nyoJump').addEventListener(ev, function(){ keys.Space = false; }); });
$('nyoFlyB').addEventListener('pointerdown', function(e){ e.preventDefault(); au('start'); toggleFly(); });
$('nyoSkB').addEventListener('pointerdown', function(e){ e.preventDefault(); au('start'); toggleSkate(); });
$('nyoDash').addEventListener('pointerdown', function(e){ e.preventDefault(); au('start'); dash(); });
$('nyoDlg').addEventListener('pointerdown', function(e){ e.preventDefault(); nextLine(); });
$('nyoMapBtn').onclick = bigMap; $('nyoJBtn').onclick = journal; $('nyoX').onclick = closePanel; $('nyoMini').onclick = bigMap;
$('nyoPanel').addEventListener('pointerdown', function(e){ if (e.target === $('nyoPanel')) closePanel(); });

/* ================= multiplayer (presence) ================= */
var peers = {}, me = MODE === 'local' && window.crypto && crypto.randomUUID ? crypto.randomUUID() : '', busy = false, ws = null;
function peerSet(id, d){
  var p = peers[id]; if (!p){ p = peers[id] = { g: actor(d[0], d[2], d[1]), t: new T.Vector3(d[0], d[1], d[2]) }; p.name = tag('A N3W YORKER', { h: 0.17, bg: 'rgba(70,146,194,.85)' }); p.name.position.y = 2.08; p.g.add(p.name); }
  if (p.g.costume !== d[4] && W.playable.indexOf(d[4]) >= 0) dress(p.g, d[4]);
  p.t.set(d[0], d[1], d[2]); p.yaw = d[3]; p.seen = tNow;
}
function peerDrop(id){ var p = peers[id]; if (!p) return; p.g.dead = true; scene.remove(p.g); actors.splice(actors.indexOf(p.g), 1); delete peers[id]; }
function netTick(){
  if (state !== 'play') return;
  var d = [P.x, P.y, P.z, P.face].map(function(n){ return +n.toFixed(2); });
  if (ws && ws.readyState === 1){ ws.send(JSON.stringify({ p: d, c: S.avatar })); return; }
  if (!me || busy || W.id !== 'seaport') return; busy = true;
  fetch('/sync?' + new URLSearchParams({ id: me, x: d[0], y: d[1], z: d[2], a: d[3], c: S.avatar }), { cache: 'no-store' }).then(function(r){ return r.json(); }).then(function(data){
    for (var id in peers) if (!data[id]) peerDrop(id);
    for (id in data) peerSet(id, data[id]);
  }).catch(function(){}).then(function(){ busy = false; });
}
function netOpen(){
  if (!window.NYO_WS || !window.WebSocket) return;
  try {
    ws = new WebSocket(window.NYO_WS + (window.NYO_WS.indexOf('?') < 0 ? '?' : '&') + 'room=' + W.id);
    ws.onmessage = function(ev){ var m; try { m = JSON.parse(ev.data); } catch(e){ return; } if (m.gone) peerDrop(m.gone); if (m.all) for (var id in m.all) peerSet(id, m.all[id]); };
    ws.onclose = function(){ ws = null; for (var id in peers) peerDrop(id); setTimeout(netOpen, 5000); };
  } catch(e){ ws = null; }
}
function peerMove(dt){
  for (var id in peers){ var p = peers[id], g = p.g, d = g.position.distanceTo(p.t); g.speed = d > 0.08 ? Math.min(5, d * 8) : 0; g.position.lerp(p.t, 1 - Math.exp(-dt * 10)); g.rotation.y = lerpAngle(g.rotation.y, p.yaw || 0, 1 - Math.exp(-dt * 10)); animate(g, dt); if (ws && tNow - p.seen > 6) peerDrop(id); }
}

/* ================= frame pacing: hold the frame rate by trading resolution ================= */
var pace = { n: 0, t: 0, pr: 0, cap: 0, floor: 0.7, cool: 0 };
function pacing(dt){
  if (!pace.pr){ pace.cap = Math.min(window.devicePixelRatio || 1, BB.LITE ? 1.25 : 1.5); pace.pr = pace.cap; setPR(pace.pr); }
  if (document.hidden || dt > 0.25) return;
  pace.n++; pace.t += dt; if (pace.t < 1.5) return;
  var fps = pace.n / pace.t; pace.n = 0; pace.t = 0; NYO.fps = fps;
  if (pace.cool > 0){ pace.cool--; return; }
  if (fps < 28 && pace.pr > pace.floor){ pace.pr = Math.max(pace.floor, pace.pr - 0.2); setPR(pace.pr); pace.cool = 1; }
  else if (fps < 24 && BB.gtao && BB.gtao.enabled !== false){ BB.gtao.enabled = false; pace.cool = 1; }
  else if (fps > 52 && pace.pr < pace.cap){ pace.pr = Math.min(pace.cap, pace.pr + 0.1); setPR(pace.pr); pace.cool = 2; }
}
function setPR(pr){ BB.renderer.setPixelRatio(pr); if (BB.L && BB.L.composer) BB.L.composer.setPixelRatio(pr); }

/* ================= title and start ================= */
function pickChar(d){
  var i = (W.playable.indexOf(S.avatar) + d + W.playable.length) % W.playable.length; S.avatar = W.playable[i]; save();
  $('nyoWho').textContent = (W.names[S.avatar] || S.avatar).toUpperCase(); $('nyoIdx').textContent = (i + 1) + ' OF ' + W.playable.length;
  if (P.g) dress(P.g, S.avatar); if (d) au('ui', 'blip');
}
$('nyoPrev').onclick = function(){ pickChar(-1); }; $('nyoNext').onclick = function(){ pickChar(1); };
$('nyoGo').onclick = function(){ start(); };
$('nyoLv').onclick = function(e){ var id = e.target.getAttribute && e.target.getAttribute('data-lv'); if (id && id !== W.id) location.href = NYO.levelUrl(id); };
/* a click anywhere on the title that is not one of its buttons also starts */
$('nyoTitle').addEventListener('click', function(e){ if (state !== 'title' || (e.target.closest && e.target.closest('button'))) return; if (!$('nyoGo').disabled) start(); });
function start(){
  au('start'); au('setMood', S.light); au('ui', 'open');
  /* the logo and the controls stack fade off the world rather than cut (audit 2026-12-19) */
  var tt = $('nyoTitle'); tt.classList.add('out'); setTimeout(function(){ if (state === 'play'){ tt.hidden = true; tt.classList.remove('out'); } }, 650);
  state = 'play'; $('nyoHud').hidden = false; hudWake(); cam.yaw = P.face + Math.PI; cam.pitch = CAM.pitch;
  if (S.seen !== W.id){ S.seen = W.id; save(); setTimeout(function(){ toast('WELCOME TO', W.name, 'job'); }, 700); }
}
pickChar(0);

/* Blue hour (audit 2026-12-19): under the game camera, which looks down at the deck, the Seaport's dusk read dark and
   muddy. Around sunset (sun -12 to +14 degrees, full from -6 to +6) lift exposure about a fifth, pull sky, fog, fill and
   water toward a cooler blue, and raise the sky fill. Only the game page wraps BB.applySky; /seaport is unchanged. */
function blueHour(){
  if (!BB.applySky || BB.__nyoBlue || W.id !== 'seaport') return; BB.__nyoBlue = 1;
  var orig = BB.applySky;
  function to(a, b, t){ return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  BB.applySky = function(p, a, b, o){
    var el = BB.sun ? BB.sun.el : (BB.preset === 'dusk' ? 2 : BB.preset === 'night' ? -20 : 40);
    var w = el < -6 ? Math.max(0, (el + 12) / 6) : el > 6 ? Math.max(0, 1 - (el - 6) / 8) : 1;
    if (w > 0 && Array.isArray(p.zenith)){
      var q = {}; for (var k in p) q[k] = p[k];
      q.expo = p.expo * (1 + 0.2 * w);
      q.zenith = to(p.zenith, [0.035, 0.11, 0.36], 0.6 * w);
      q.horizon = to(p.horizon, [0.30, 0.38, 0.56], 0.5 * w);
      q.fog = to(p.fog, [0.20, 0.25, 0.36], 0.5 * w);
      if (Array.isArray(p.hemiSky)) q.hemiSky = to(p.hemiSky, [0.56, 0.64, 0.86], 0.5 * w);
      q.hemiI = p.hemiI * (1 + 0.6 * w);
      if (Array.isArray(p.water)) q.water = to(p.water, [0.08, 0.11, 0.14], 0.6 * w);
      p = q;
    }
    return orig.call(this, p, a, b, o);
  };
}

function boot(){
  if (!window.__BB_READY){ setTimeout(boot, 150); return; }
  blueHour();
  G = NYO.bake({});
  NYO.reachFrom(P.x, P.z);
  base = NYO.mapCanvas(1024); mini = $('nyoMini'); miniX = mini.getContext('2d');
  var p = S.pos && S.pos[3] === W.id && G.reach(S.pos[0], S.pos[1]) ? [S.pos[0], S.pos[1], G.height(S.pos[0], S.pos[1])] : seat(W.spawn);
  P.x = p[0]; P.z = p[1]; P.y = p[2]; cam.y = P.y + 1.5; if (S.pos && S.pos[3] === W.id) P.face = S.pos[2] || 0;
  P.g = actor(P.x, P.z, P.y);
  buildPack(); deckBuild(); parkBuild(); populate(); powers(); sculptures(); buildPortals(); buildGull(); marks();
  if (W.light && !S.lit){ S.light = W.light; }
  if (S.light !== 'dusk' || W.light) BB.setPreset(S.light);
  else if (BB.setWeather) BB.setWeather(BB.weather || 'fair');   /* re-applies the current time through blueHour */
  else BB.setPreset('dusk');
  dress(P.g, S.avatar).then(function(){ var b = $('nyoGo'); b.disabled = false; b.textContent = S.seen ? 'CONTINUE' : 'PLAY'; });
  netOpen(); setInterval(netTick, 125);
  setInterval(function(){ if (state === 'play'){ S.pos = [+P.x.toFixed(1), +P.z.toFixed(1), +P.face.toFixed(2), W.id]; save(); } }, 4000);
  var slow = 0, aud = 0;
  BB.updaters.push(function(t, dt){
    tNow = t; pacing(dt);
    movePlayer(dt); animate(P.g, dt); people(dt); peerMove(dt); spin(t); powerTick(t); gullTick(t, dt); moveCamera(dt); typeLine(dt);
    slow += dt; if (slow > 0.1){ slow = 0; if (state === 'play'){ findNear(); pickups(); skyJobs(0.1); drawHud(); } }
    aud += dt; if (aud > 0.4){ aud = 0; au('world', NYO.ambience(P.x, P.z)); }
  });
  NYO.state = function(){ return { state: state, P: P, cam: cam, S: S, near: near, dlg: dlg, target: target(), tokens: tokens.length, fps: NYO.fps, pr: pace.pr, npcs: npcs.map(function(n){ return [n.d.id, n.x, n.z]; }) }; };
  NYO.teleport = function(x, z){ var q = G.settle(x, z, 0.36); P.x = q[0]; P.z = q[1]; P.y = q[2]; P.vx = P.vz = P.vy = 0; P.ground = true; fly.on = false; };
  NYO.warp = warp; NYO.toggleSkate = toggleSkate; NYO.sk = function(){ return sk; }; NYO.sculpts = sculpts; NYO.trick = doTrick; NYO.gull = function(){ return gull; }; NYO.fly = fly; NYO.FX = FX; NYO.MOVE = MOVE; NYO.pows = pows; NYO.keys = keys; NYO.toggleFly = toggleFly; NYO.dash = dash; NYO.jump = jump;
  NYO.act = act; NYO.start = start;
}
boot();
})();
