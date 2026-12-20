// THE LOST AND FOUND: the museum of the New York that is not there anymore.
// A small engine for chambers that are not boxes: every chamber gives its own walk map (flat mode) or is a tube you
// walk all the way round (tube mode: down is always the wall under your feet). One chamber is visible at a time and
// the doors are cuts, so the plan does not have to fit in space.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CHAMBERS, ORDER } from './chambers.js';

const Q = new URLSearchParams(location.search);
const A = 'assets/';
const $ = (id) => document.getElementById(id);
const PHONE = matchMedia('(pointer: coarse)').matches;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('shot') });
renderer.setPixelRatio(Math.min(devicePixelRatio, PHONE ? 1.25 : 1.5));
renderer.setSize(innerWidth, innerHeight);
/* Khronos Neutral: brass reads as brass, not mustard; ?tm=aces or ?tm=agx to compare (audit 2026-12-19) */
renderer.toneMapping = (function(){ var q = new URLSearchParams(location.search).get('tm'); return q === 'aces' ? THREE.ACESFilmicToneMapping : q === 'agx' ? THREE.AgXToneMapping : THREE.NeutralToneMapping; })(); const TM_GAIN = ({ aces: 1.0, agx: 1.35 }[new URLSearchParams(location.search).get('tm')] || 1.1); renderer.toneMappingExposure = TM_GAIN;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
// a phone held upright sees a slot of the room at 68 degrees: open it up to 88
const fov0 = () => (innerWidth < innerHeight ? 88 : 68);
const camera = new THREE.PerspectiveCamera(fov0(), innerWidth / innerHeight, 0.08, 900); camera.userData.fov0 = fov0();
scene.add(camera);
const pm = new THREE.PMREMGenerator(renderer);
const roomEnv = pm.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = roomEnv;
const ENV = { room: roomEnv };
for (const k of ['day', 'golden']) new HDRLoader().load(A + 'env/' + k + '.hdr', (t) => { ENV[k] = pm.fromEquirectangular(t).texture; t.dispose(); if (cur && cur.env === k) scene.environment = ENV[k]; });

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio(), { type: THREE.HalfFloatType, samples: 4 }))   /* 4x MSAA: the default target ignored antialias:true (audit 2026-12-19) */;
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.6, 1.0);
composer.addPass(bloom); composer.addPass(new OutputPass());
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.userData.fov0 = camera.fov = fov0(); camera.updateProjectionMatrix(); });

// ---------------------------------------------------------------- the kit the chambers build with
const TL = new THREE.TextureLoader();
const texCache = {};
const draco = new DRACOLoader().setDecoderPath(A + 'draco/');
const GL = new GLTFLoader().setDRACOLoader(draco);
const glbCache = {};
const maxAniso = renderer.capabilities.getMaxAnisotropy();
export const K = {
  THREE, A, PHONE,
  tex(path, rx = 1, ry = 1, srgb = true) {
    const key = path + '|' + rx + '|' + ry;
    if (texCache[key]) return texCache[key];
    const t = TL.load(A + path); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = maxAniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return (texCache[key] = t);
  },
  // a photographed surface from the museum's library: colour, normal, roughness
  pbr(name, rx = 1, ry = 1, o = {}) {
    return new THREE.MeshStandardMaterial({ map: K.tex(`surf/${name}_c.jpg`, rx, ry), normalMap: K.tex(`surf/${name}_n.jpg`, rx, ry, false), roughnessMap: K.tex(`surf/${name}_r.jpg`, rx, ry, false), ...o });
  },
  // a generated wallpaper as a lit surface: it carries its own relief through a bump of itself
  paper(name, rx = 1, ry = 1, o = {}) {
    // seen from inside a cylinder, sphere or torus a picture is mirrored: flip it back so the lettering reads
    const t = K.tex(`tex/${name}.jpg`, o.side === THREE.BackSide ? -rx : rx, ry);
    return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.6, roughness: 0.72, metalness: 0.0, ...o });
  },
  // a model, set on the floor, scaled so its longest side is `size` metres
  glb(name, size = 1) {
    const p = glbCache[name] || (glbCache[name] = new Promise((res) => GL.load(A + 'glb/' + name + '.glb', (g) => res(g.scene), undefined, () => { console.warn('model missing', name); res(new THREE.Group()); })));
    return p.then((src) => {
      const o = src.clone(true); const b = new THREE.Box3().setFromObject(o); const s = b.getSize(new THREE.Vector3());
      const k = size / (Math.max(s.x, s.y, s.z) || 1); const w = new THREE.Group();
      o.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); w.add(o); w.scale.setScalar(k);
      w.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      return w;
    });
  },
  // the merged meshes of a model, for instancing: [{geometry, material}] in the model's own normalised space
  async parts(name, size = 1) {
    const w = await K.glb(name, size); w.updateMatrixWorld(true); const out = [];
    w.traverse((m) => { if (m.isMesh) { const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld); out.push({ geometry: g, material: m.material }); } });
    return out;
  },
  canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.userData.c = c; t.userData.x = x; return t; },
  // enamel sign: white type on a colour, the way the subway says things
  sign(text, o = {}) {
    const lines = String(text).split('\n'); const w = o.w || 1024, h = o.h || 256;
    const t = K.canvas(w, h, (x) => {
      x.fillStyle = o.bg || '#0d0d0d'; x.fillRect(0, 0, w, h);
      if (o.rule !== false) { x.fillStyle = o.fg || '#fff'; x.fillRect(0, Math.round(h * 0.09), w, Math.max(3, h * 0.02)); }
      x.fillStyle = o.fg || '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      let fs = o.fs || h * 0.5 / Math.max(1, lines.length * 0.72); x.font = `${o.weight || 700} ${fs}px ${o.font || 'Archivo, Helvetica Neue, Helvetica, sans-serif'}`;
      const widest = Math.max(...lines.map((l) => x.measureText(l).width)); if (widest > w * 0.9) { fs *= w * 0.9 / widest; x.font = `${o.weight || 700} ${fs}px ${o.font || 'Archivo, Helvetica Neue, Helvetica, sans-serif'}`; }
      lines.forEach((l, i) => x.fillText(l, w / 2, h * 0.56 + (i - (lines.length - 1) / 2) * fs * 1.12));
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(o.width || 2, (o.width || 2) * h / w), new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.1, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: o.glow ?? 0.25 }));
    return m;
  },
  // a window that is not a picture: the vista is looked up by the direction of your eye, so it stays far away as you move
  vista(name, o = {}) {
    const t = K.tex(`pano/${name}.jpg`, 1, 1); t.wrapS = THREE.MirroredRepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    return new THREE.ShaderMaterial({
      uniforms: { map: { value: t }, span: { value: o.span || 1.1 }, vs: { value: o.vs || 1.25 }, off: { value: o.off || 0 }, gain: { value: o.gain || 1 }, yaw: { value: o.yaw || 0 } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform sampler2D map; uniform float span, vs, off, gain, yaw; varying vec3 vW; void main(){ vec3 d = normalize(vW - cameraPosition); float a = atan(d.x, -d.z) + yaw; float u = a / 6.2831853 * span * 2.0 + 0.5; float v = 0.5 + off + d.y * vs * 0.5; vec3 c = texture2D(map, vec2(u, clamp(v, 0.002, 0.998))).rgb; gl_FragColor = vec4(c * gain, 1.0); }',
      side: o.side ?? THREE.DoubleSide, toneMapped: true,
    });
  },
  // a far panorama on a real cylinder round an open chamber (mirrored so it closes on itself)
  horizon(g, name, R = 300, h = 150, y = 0, gain = 1, fade = null) {
    // the picture sits in the middle third; its top and bottom rows run on above and below, so there is no rim
    const t = K.tex(`pano/${name}.jpg`, 4, 3); t.wrapS = THREE.MirroredRepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.offset.y = -1;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, h * 3, 64, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, color: new THREE.Color(gain, gain, gain) }));
    m.position.y = y; g.add(m);
    if (fade) { const c = K.canvas(8, 256, (x) => { const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, fade); gr.addColorStop(0.3, fade); gr.addColorStop(0.4, fade + '00'); gr.addColorStop(1, fade + '00'); x.clearRect(0, 0, 8, 256); x.fillStyle = gr; x.fillRect(0, 0, 8, 256); }); const m2 = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.99, R * 0.99, h * 3, 64, 1, true), new THREE.MeshBasicMaterial({ map: c, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false })); m2.position.y = y; m2.renderOrder = 1; g.add(m2); }
    return m;
  },
  mesh(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; },
  click(mesh, fn) { mesh.userData.click = fn; clickables.push(mesh); return mesh; },
  egg(mesh, id, line) { EGGS[id] = line; mesh.userData.click = () => found(id); clickables.push(mesh); return mesh; },
  say, beep, found,
  // a framed New Yorker from the census
  art(g, piece, x, y, z, ry, w = 1.1) {
    if (!piece) return null;
    const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = ry;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, w + 0.14, 0.07), new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.4, metalness: 0.3 })); frame.castShadow = true;
    const t = K.tex('art/' + piece.f, 1, 1);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.22 })); pic.position.z = 0.04;
    const lab = K.sign(`No. ${piece.n}\n${piece.t}`.toUpperCase(), { w: 512, h: 128, width: w * 0.62, bg: '#f0f4f8', fg: '#0d0d0d', rule: false, glow: 0.12, fs: 34 }); lab.position.set(0, -w / 2 - 0.2, 0.02);
    grp.add(frame, pic, lab); g.add(grp);
    K.click(pic, () => say(`No. ${piece.n} · ${piece.t} · ${piece.h}`));
    return grp;
  },
  cast: (id) => (window.CAST || {})[id] || [],
};

// ---------------------------------------------------------------- the visitor
const P = { mode: 'flat', x: 0, y: 0, z: 0, yaw: 0, pitch: 0, th: 0, tz: 0, eye: 1.62, speed: 4.2, hist: [], rewinding: false };
const keys = {}; const clickables = []; const EGGS = {};
let cur = null, built = {}, busy = false, tNow = 0;
const FOUND = new Set(JSON.parse(localStorage.getItem('lostfound_eggs') || '[]'));
function found(id) {
  const n = Object.keys(EGGS).length; const total = window.EGG_N || n;
  if (FOUND.has(id)) { say(EGGS[id]); return; }
  FOUND.add(id); localStorage.setItem('lostfound_eggs', JSON.stringify([...FOUND])); beep(880, 0.08); setTimeout(() => beep(1320, 0.12), 90);
  say(`FOUND ${FOUND.size} OF ${total} · ${EGGS[id]}`, 5200); hud();
}
let sayT = 0;
function say(s, ms = 4200) { const e = $('say'); e.textContent = s; e.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => e.classList.remove('on'), ms); }
let AC = null;
let DR = null;
// a room tone per chamber: three quiet oscillators through a low pass. Starts once sound is allowed.
function tone(C) { try { if (!AC) return; const t = AC.currentTime; if (DR) { const old = DR; old.g.gain.setTargetAtTime(0.0001, t, 0.3); setTimeout(() => { try { old.o.forEach((x) => x.stop()); } catch (e) {} }, 1600); DR = null; } const T = C && C.tone; if (!T) return; const g = AC.createGain(), f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = T[3] || 500; g.gain.setValueAtTime(0.0001, t); g.gain.setTargetAtTime(T[2] || 0.02, t, 0.8); const o = [T[0], T[0] * 1.007, T[0] * 1.5].map((fr, i) => { const x = AC.createOscillator(); x.type = T[1] || 'sine'; x.frequency.value = fr; const gg = AC.createGain(); gg.gain.value = i === 2 ? 0.3 : 1; x.connect(gg).connect(f); x.start(); return x; }); f.connect(g).connect(AC.destination); DR = { g, o }; } catch (e) {} }
function beep(f = 660, d = 0.1, type = 'sine', v = 0.06) {
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + d); o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + d + 0.02); } catch (e) {}
}
function hud() {
  $('eggs').textContent = `${FOUND.size} / ${window.EGG_N || Object.keys(EGGS).length} FOUND`;
}

// a door: an arch you walk into. Its glass looks into where it goes.
function makeDoor(C, d) {
  const g = new THREE.Group(); const to = CHAMBERS[d.to];
  const w = d.w || 2.6, h = d.h || 3.6;
  const shape = new THREE.Shape(); shape.moveTo(-w / 2, 0); shape.lineTo(-w / 2, h - w / 2); shape.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); shape.lineTo(w / 2, 0); shape.lineTo(-w / 2, 0);
  const glass = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), K.vista(to.door || to.id, { gain: 1.15, span: 0.9 }));
  const rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(shape.getPoints(40).map((p) => new THREE.Vector3(p.x, p.y, 0))), 80, 0.11, 10, false), new THREE.MeshStandardMaterial({ color: d.rim || 0xc9a24a, metalness: 1, roughness: 0.22 }));
  const s = K.sign(to.name.toUpperCase() + (to.years ? '\n' + to.years : ''), { width: Math.max(2.4, w), h: 256, bg: d.bg || '#0d0d0d', glow: 0.6 }); s.position.set(0, h + 0.55, 0);
  g.add(glass, rim, s);
  const l = new THREE.PointLight(d.light || 0xffe0b0, 6, 9, 2); l.position.set(0, h * 0.6, 1.2); g.add(l);
  g.position.set(...d.p); g.rotation.y = d.ry || 0; if (d.rz) g.rotation.z = d.rz;
  return g;
}

function build(C) {
  const g = new THREE.Group(); g.name = C.id; C.g = g; C.clicks0 = clickables.length;
  C.build(g, K, C);
  for (const d of C.doors || []) { if (!d.hidden) { d.obj = makeDoor(C, d); g.add(d.obj); } }
  C.clicks = clickables.slice(C.clicks0);
  scene.add(g); built[C.id] = true;
}
function enter(id, from) {
  const C = CHAMBERS[id]; if (!C) return;
  if (cur) { cur.g.visible = false; cur.leave && cur.leave(P, K); }
  if (!built[id]) build(C);
  cur = C; C.g.visible = true;
  scene.background = new THREE.Color(C.bg ?? 0x050505);
  scene.fog = C.fog ? new THREE.FogExp2(C.fog[0], C.fog[1]) : null;
  scene.environment = ENV[C.env] || roomEnv; scene.environmentIntensity = C.envI ?? 0.6;
  bloom.strength = (C.bloom ?? 0.35) * 0.5; renderer.toneMappingExposure = (C.exposure ?? 1.0) * TM_GAIN;
  P.mode = C.mode || 'flat'; P.eye = 1.62; P.speed = C.speed || 4.2; P.hist.length = 0; P.rewinding = false;
  const sp = (C.arrive && C.arrive[from]) || C.spawn;
  if (P.mode === 'tube') { P.th = sp[0]; P.tz = sp[1]; P.yaw = sp[2] || 0; } else { P.x = sp[0]; P.y = sp[1]; P.z = sp[2]; P.yaw = sp[3] || 0; }
  P.pitch = 0; P.cool = 1.0; tone(C);
  C.enter && C.enter(P, K);
  $('name').textContent = C.name; $('lost').textContent = C.lost; $('kick').textContent = C.kicker;
  $('card').classList.remove('on'); void $('card').offsetWidth; $('card').classList.add('on');
  history.replaceState(null, '', '#' + id); hud();
}
function go(id) {
  if (busy) return; busy = true; const from = cur && cur.id; beep(520, 0.12, 'triangle'); $('fade').classList.add('on');
  setTimeout(() => { enter(id, from); setTimeout(() => { $('fade').classList.remove('on'); busy = false; }, 120); }, 300);
}

// ---------------------------------------------------------------- input
let locked = false;
addEventListener('keydown', (e) => { keys[e.code] = true; if (e.code === 'KeyH' && cur && cur.id !== 'token') go('token'); if (e.code === 'KeyN') go(ORDER[(ORDER.indexOf(cur.id) + 1) % ORDER.length]); if (e.code === 'KeyE') interact(); });
addEventListener('keyup', (e) => { keys[e.code] = false; });
const cv = renderer.domElement;
function lockPointer() { try { const p = cv.requestPointerLock && cv.requestPointerLock(); p && p.catch && p.catch(() => {}); } catch (e) {} }   // a refused lock is not an error worth a red console line
cv.addEventListener('click', () => { if (PHONE) return; if (!locked) lockPointer(); else interact(); });
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === cv; });
addEventListener('mousemove', (e) => { if (!locked) return; P.yaw -= e.movementX * 0.0022; P.pitch = Math.max(-1.45, Math.min(1.45, P.pitch - e.movementY * 0.0022)); });
// phone: left thumb walks, right thumb looks, a tap presses
const touch = { mv: null, lk: null, mx: 0, my: 0 };
cv.addEventListener('touchstart', (e) => { for (const t of e.changedTouches) { if (t.clientX < innerWidth * 0.45 && !touch.mv) touch.mv = { id: t.identifier, x: t.clientX, y: t.clientY }; else if (!touch.lk) touch.lk = { id: t.identifier, x: t.clientX, y: t.clientY, x0: t.clientX, y0: t.clientY, t: performance.now() }; } e.preventDefault(); }, { passive: false });
cv.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) { if (touch.mv && t.identifier === touch.mv.id) { touch.mx = Math.max(-1, Math.min(1, (t.clientX - touch.mv.x) / 60)); touch.my = Math.max(-1, Math.min(1, (t.clientY - touch.mv.y) / 60)); } if (touch.lk && t.identifier === touch.lk.id) { P.yaw -= (t.clientX - touch.lk.x) * 0.005; P.pitch = Math.max(-1.45, Math.min(1.45, P.pitch - (t.clientY - touch.lk.y) * 0.005)); touch.lk.x = t.clientX; touch.lk.y = t.clientY; } } e.preventDefault(); }, { passive: false });
cv.addEventListener('touchend', (e) => { for (const t of e.changedTouches) { if (touch.mv && t.identifier === touch.mv.id) { touch.mv = null; touch.mx = touch.my = 0; } if (touch.lk && t.identifier === touch.lk.id) { if (performance.now() - touch.lk.t < 260 && Math.hypot(t.clientX - touch.lk.x0, t.clientY - touch.lk.y0) < 12) interact((t.clientX / innerWidth) * 2 - 1, -(t.clientY / innerHeight) * 2 + 1); touch.lk = null; } } });
const ray = new THREE.Raycaster();
function interact(nx = 0, ny = 0) {
  ray.setFromCamera(new THREE.Vector2(nx, ny), camera); ray.far = 60;
  const list = (cur.clicks || []).filter((m) => m.visible !== false);
  const hit = ray.intersectObjects(list, true)[0];
  if (hit) { let o = hit.object; while (o && !o.userData.click) o = o.parent; if (o) { o.userData.click(hit, o); return; } }
  cur.poke && cur.poke(P, K, ray);
}

// ---------------------------------------------------------------- the frame
const qz = new THREE.Quaternion(), ql = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), ZAX = new THREE.Vector3(0, 0, 1);
function step(dt) {
  let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - touch.my;
  let s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + touch.mx;
  if (keys.ArrowLeft) P.yaw += dt * 1.9; if (keys.ArrowRight) P.yaw -= dt * 1.9;
  const run = keys.ShiftLeft || keys.ShiftRight ? 1.8 : 1; const L = Math.hypot(f, s); if (L > 1) { f /= L; s /= L; }
  const v = P.speed * run * dt * (P.slow || 1);
  const dx = (-Math.sin(P.yaw) * f + Math.cos(P.yaw) * s) * v, dz = (-Math.cos(P.yaw) * f - Math.sin(P.yaw) * s) * v;
  const C = cur;
  if (P.rewinding && P.hist.length) { const h = P.hist.pop(); P.x = h[0]; P.y = h[1]; P.z = h[2]; P.yaw = h[3]; P.pitch = h[4]; }
  else if (P.mode === 'tube') {
    const R = C.R; P.th += dx / R; P.tz = Math.max(C.z0, Math.min(C.z1, P.tz + dz));
    if (C.block && C.block(P)) { P.th -= dx / R; P.tz -= dz; }
  } else {
    // blocked: try the same step turned a little either way, so curved walls let you slide along them
    let h = null;
    if (dx || dz) for (const ang of [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35]) { const c = Math.cos(ang), sn = Math.sin(ang), ex = (dx * c - dz * sn) * c, ez = (dx * sn + dz * c) * c; h = C.walk(P.x + ex, P.z + ez, P.y, P); if (h != null) { P.x += ex; P.z += ez; break; } }
    if (h == null) h = C.walk(P.x, P.z, P.y, P) ?? P.y;
    P.y += (h - P.y) * Math.min(1, dt * 12);
    if (C.record && (L > 0.01) && !P.rewinding) { P.hist.push([P.x, P.y, P.z, P.yaw, P.pitch]); if (P.hist.length > 3600) P.hist.shift(); }
  }
  eu.set(P.pitch, P.yaw, 0); ql.setFromEuler(eu);
  if (P.mode === 'tube') {
    const r = C.R - P.eye; camera.position.set(r * Math.sin(P.th), -r * Math.cos(P.th), P.tz);
    qz.setFromAxisAngle(ZAX, P.th); camera.quaternion.copy(qz).multiply(ql);
  } else { camera.position.set(P.x, P.y + P.eye, P.z); camera.quaternion.copy(ql); }
  // doors
  P.cool -= dt;
  if (P.cool <= 0 && !busy) for (const d of C.doors || []) {
    const hit = d.test ? d.test(P) : (Math.hypot(camera.position.x - d.p[0], camera.position.z - d.p[2]) < (d.r || 1.25) && Math.abs(P.y - d.p[1]) < 2.5);
    if (hit) { go(d.to); break; }
  }
}
let last = performance.now(), frames = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (document.hidden && !Q.has('shot')) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now; tNow += dt;
  if (!cur) return;
  step(dt);
  cur.tick && cur.tick(tNow, dt, P, K, camera);
  composer.render(); frames++;
  if (frames === 4) window.__READY = true;
}

// ---------------------------------------------------------------- start
window.__go = (id) => { enter(id, cur && cur.id); }; window.__P = P; window.__K = K; window.__cam = camera; window.__scene = scene; window.__interact = interact; window.__cur = () => cur;
// headless: run the walk n frames with keys held, no clock
window.__sim = (n, dt, held, steer) => { for (const k in keys) keys[k] = false; Object.assign(keys, held); for (let i = 0; i < n; i++) { steer && steer(P); step(dt); tNow += dt; cur.tick && cur.tick(tNow, dt, P, K, camera); } for (const k in keys) keys[k] = false; return { x: P.x, y: P.y, z: P.z, th: P.th, tz: P.tz, room: cur.id, busy }; };
window.__look = (yaw, pitch = 0) => { P.yaw = yaw; P.pitch = pitch; };
window.__at = (a, b, c) => { if (P.mode === 'tube') { P.th = a; P.tz = b; } else { P.x = a; P.z = b; if (c != null) P.y = c; } };
function start() {
  $('plate').classList.add('off'); document.body.classList.add('in');
  if (!PHONE && !Q.has('shot')) lockPointer();
  beep(440, 0.2, 'triangle'); tone(cur);
}
$('go').addEventListener('click', start);
// signs are painted on canvases, so the faces have to be in before the first chamber is built
function boot() {
const first = Q.get('room') || (location.hash || '').slice(1);
enter(CHAMBERS[first] ? first : 'token', null);
if (Q.has('at')) window.__at(...Q.get('at').split(',').map(Number));
if (Q.has('look')) window.__look(...Q.get('look').split(',').map(Number));
if (Q.has('noplate') || Q.has('shot')) start();
if (Q.has('shot')) document.body.classList.add('shot');
$('rooms').innerHTML = ORDER.map((id) => `<button data-r="${id}">${CHAMBERS[id].name}</button>`).join('');
$('rooms').addEventListener('click', (e) => { const r = e.target.dataset.r; if (r) { go(r); $('rooms').classList.remove('on'); } });
$('menu').addEventListener('click', () => $('rooms').classList.toggle('on'));
requestAnimationFrame(loop);
}
Promise.race([Promise.all(['700 40px Archivo', '40px Skyline', '700 40px "JetBrains Mono"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]).then(boot, boot);
