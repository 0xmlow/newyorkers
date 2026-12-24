/* PLANTING, round 9 (2026-12-23): what the trees stand in, and everything green that is not a tree.

   . readGround runs before the kit merges the room: it finds what each tree stands on.
   . dressFeet then gives a street tree a soil pit with a granite block edge or a low iron guard, a park tree a ring of
     bare earth, a planter its soil, a cherry its fallen petals.
   . k.leafy(colour) is a hedge or shrub material: whatever is built from it grows a coat of small leafy twigs.
   . lawns get worn and lush patches, lose their repeat, and stand up as real blades within nine metres of you.
     The blades find the lawn from a plan of the room drawn once from above, so they never grow through a path. */
import * as T from 'three';
import type { Kit } from './kit';
import { twigMesh, leafTexture, type Card } from './trees9';

type Foot = { x: number; y: number; z: number; r: number; bare: boolean };
type Ground = { top: number; soft: T.Material | null; kind: 'paving' | 'planter' | 'none'; w: number; d: number; cx: number; cz: number; ry: number; long: boolean; clear: boolean };
const NODE = typeof window === 'undefined' || typeof location === 'undefined', EXPORT = !NODE && /[?&]export/.test(location.search);
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const rng = (s: number) => () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };
const ready = new WeakMap<Kit, Promise<void>>(), grounds = new WeakMap<Kit, Map<string, Ground>>(), at = (x: number, z: number) => x.toFixed(2) + ',' + z.toFixed(2);

/* ---------- lawns ---------- */
const NAMES = /lawn|grass|turf|meadow|outfield|sod|mall|bvGreat/i;
function isGrass(m: T.Material, name: string) {
  const s = m as T.MeshStandardMaterial; if (!s.isMeshStandardMaterial || s.transparent || s.userData.hedge) return false;
  const src = (s.map?.image as { src?: string } | undefined)?.src ?? '';
  if (src) return /grass|lawn/i.test(src);
  return !!s.map && NAMES.test(name);
}
const LAWN = `
{ vec2 p9 = vGw9.xz; float a9 = vn9(p9 * .09) * .6 + vn9(p9 * .23 + 7.) * .4, b9 = vn9(p9 * .8 + 3.) * .55 + vn9(p9 * 2.7) * .45;
  vec3 mean9 = max(texture2DLodEXT( map, vMapUv, 12. ).rgb, vec3(.01)), far9 = texture2D( map, mat2(.8, .6, -.6, .8) * vMapUv * .31 ).rgb / mean9;
  diffuseColor.rgb *= mix(vec3(1.), clamp(far9, .5, 1.7), .55);
  float l9 = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
  diffuseColor.rgb = mix(diffuseColor.rgb, l9 * vec3(1.12, 1.02, .52), .2);                                     /* paint green to leaf green */
  diffuseColor.b = min(diffuseColor.b, diffuseColor.g * .62); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.2126, .7152, .0722))) * vec3(1.06, 1., .72), .22);
  float over9 = diffuseColor.g / max(diffuseColor.r, .002); if (over9 > 1.45) diffuseColor.rgb = mix(l9 * vec3(1.05, 1.06, .42), diffuseColor.rgb, clamp(1.45 / over9 - .25, .1, 1.));
  diffuseColor.rgb *= mix(vec3(.76, .84, .74), vec3(1.18, 1.1, .96), a9) * (.86 + .28 * b9);
  diffuseColor.rgb = mix(diffuseColor.rgb, l9 * vec3(1.62, 1.16, .56), smoothstep(.6, .88, a9 * .55 + b9 * .45) * .5);  /* dry and trodden */
  /* round 10: feet cut the corner of every path, and little grows in the shade at the foot of a tree */
  vec2 w9 = wear9(p9); float gr9 = l9 / max(dot(mean9, vec3(.2126, .7152, .0722)), .01), bare9 = clamp(w9.x * 1.15 + (gr9 - 1.) * -.35 * w9.x, 0., 1.);
  diffuseColor.rgb = mix(diffuseColor.rgb, l9 * vec3(1.5, 1.2, .55), w9.y * .55);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.082, .06, .04), vec3(.19, .15, .105), vn9(p9 * 1.3)) * clamp(.55 + .5 * gr9, .4, 1.5) * (.85 + .3 * hn9(floor(p9 * 60.))), smoothstep(.12, 1.05, bare9 + (vn9(p9 * 9.) - .5) * .55 + (gr9 - 1.) * -.3) * step(.02, bare9)); }
`;
/* x: bare earth, y: thin straw coloured grass round it. The map holds metres to the nearest edge and to the nearest trunk */
const NOISE = 'float hn9(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\nfloat vn9(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hn9(i), hn9(i + vec2(1., 0.)), f.x), mix(hn9(i + vec2(0., 1.)), hn9(i + vec2(1.)), f.x), f.y); }\n';
const WEAR = `uniform sampler2D uWear9; uniform vec4 uBox9;
vec2 wear9(vec2 p) { if (uBox9.w < .5) return vec2(0.); vec2 q = (p - uBox9.xy) / uBox9.z + .5; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return vec2(0.); vec2 d = textureLod(uWear9, q, 0.).rg * vec2(2.55, 4.);
  float n = vn9(p * .9 + 11.) * .55 + vn9(p * 3.7) * .45, w = mix(.12, 1.1, smoothstep(.3, .72, vn9(p * .16 + 5.))), e = d.x + (n - .5) * .5, t = d.y + (n - .5) * 1.5;
  float b = max(1. - smoothstep(w * .35, w, e), 1. - smoothstep(.45, 1.35, t)); return vec2(b, max(1. - smoothstep(w * .8, w * 1.9 + .25, e), 1. - smoothstep(1.1, 2.8, t)) * (.55 + .45 * n)); }
`;
type WearU = { uWear9: { value: T.Texture | null }; uBox9: { value: T.Vector4 } };
function patchLawn(m: T.MeshStandardMaterial, W: WearU) {
  if (m.userData.lawn9) return; m.userData.lawn9 = true;
  const was = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = function (sh, r) {
    was.call(m, sh, r); Object.assign(sh.uniforms, W);
    sh.vertexShader = 'varying vec3 vGw9;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vGw9 = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = 'varying vec3 vGw9;\n' + NOISE + WEAR
      + sh.fragmentShader.replace('#include <lights_physical_fragment>', LAWN.replace('texture2DLodEXT', 'textureLod') + '#include <lights_physical_fragment>\n material.specularColor *= .3; material.specularColorBlended *= .3; material.specularF90 = .1; material.roughness = max(material.roughness, .85);')   /* a field of blades has no sheen at a low angle: it shone like a wet slab toward the sun */;
  };
  m.customProgramCacheKey = () => 'lawn9' + key; m.needsUpdate = true;
}

/* ---------- before the merge ---------- */
export function readGround(k: Kit) {
  const trees = k.treesAsked, map = new Map<string, Ground>(); grounds.set(k, map);
  const hedges = k.objects.filter((o) => (o.material as T.Material).userData?.hedge !== undefined);
  if (hedges.length) coat(k, hedges);
  if (!NODE) { lawns(k); if (!EXPORT) survey(k); }
  if (!trees.length) return;
  type B = { o: T.Mesh; b: T.Box3; w: number; d: number };
  const boxes: B[] = k.objects.filter((o) => !Array.isArray(o.material)).map((o) => { o.updateMatrixWorld(); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld); return { o, b, w: b.max.x - b.min.x, d: b.max.z - b.min.z }; });
  /* turned boxes are tested in their own frame: a path laid at an angle does not own the lawn beside it */
  const lp = new T.Vector3(), has = (q: B, x: number, z: number) => { const b = q.b; if (!(x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z)) return false; if (q.o.geometry.type !== 'BoxGeometry' || Math.abs(Math.sin(q.o.rotation.y * 2)) < 0.01) return true; lp.set(x, b.max.y - 0.001, z); q.o.worldToLocal(lp); const g = q.o.geometry.boundingBox!; return lp.x > g.min.x && lp.x < g.max.x && lp.z > g.min.z && lp.z < g.max.z; }, drop = new Set<T.Mesh>();
  for (const t of trees) {
    let best: B | null = null; const over = boxes.filter((q) => !drop.has(q.o) && has(q, t.x, t.z) && q.b.max.y > t.y - 0.4 && q.b.max.y < t.y + 0.5);
    for (const q of over) {
      /* the black iron slab some rooms lay under a tree is the pit now */
      if (q.b.max.y - q.b.min.y < 0.2 && q.w >= 0.9 && q.w <= 2.4 && q.d >= 0.9 && q.d <= 2.4 && q.b.max.y - t.y < 0.16) { const c = (q.o.material as T.MeshStandardMaterial).color; if (c && c.r + c.g + c.b < 0.4) { drop.add(q.o); continue; } }
      if (q.w > 0.4 && q.d > 0.4 && (!best || q.b.max.y > best.b.max.y)) best = q;
    }
    if (!best) { map.set(at(t.x, t.z), { top: t.y, soft: null, kind: 'none', w: 0, d: 0, cx: t.x, cz: t.z, ry: 0, long: false, clear: false }); continue; }
    const g = best, top = g.b.max.y, high = top - g.b.min.y, small = Math.min(g.w, g.d) < 4.6 && g.w * g.d < 60 && high > 0.28 && top > 0.25;
    let near = 1e9, long = g.w > g.d; for (const q of trees) if (q !== t) { const e = Math.hypot(q.x - t.x, q.z - t.z); if (e < near && e > 0.5) { near = e; long = Math.abs(q.x - t.x) > Math.abs(q.z - t.z); } }
    const hw = long ? 0.95 : 0.65, hd = long ? 0.65 : 0.95;
    const clear = [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => has(g, t.x + a * hw, t.z + b * hd)) && !boxes.some((q) => q !== g && !drop.has(q.o) && q.b.max.y > top + 0.004 && q.b.min.y < top + 0.5 && q.b.max.x > t.x - hw && q.b.min.x < t.x + hw && q.b.max.z > t.z - hd && q.b.min.z < t.z + hd);
    const p = (g.o.geometry as T.BoxGeometry).parameters, box = g.o.geometry.type === 'BoxGeometry';
    map.set(at(t.x, t.z), { top, soft: g.o.material as T.Material, kind: small ? 'planter' : 'paving', w: box ? p.width : g.w * 0.7, d: box ? p.depth : g.d * 0.7, cx: (g.b.min.x + g.b.max.x) / 2, cz: (g.b.min.z + g.b.max.z) / 2, ry: g.o.rotation.y, long, clear });
  }
  if (drop.size) { for (const o of drop) k.scene.remove(o); k.objects = k.objects.filter((o) => !drop.has(o)); }
}

/* ---------- pictures painted once ---------- */
const drawn = new Map<string, T.CanvasTexture>();
function draw(key: string, n: number, f: (g: CanvasRenderingContext2D, r: () => number) => void, wrap = false) {
  let t = drawn.get(key); if (t) return t;
  const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d')!, rng(key.length * 977 + n)); t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping; t.userData.shared = true; drawn.set(key, t); return t;
}
function earth(g: CanvasRenderingContext2D, r: () => number, n: number) {
  g.fillStyle = '#4a3c2e'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 260; i++) { const s = n * (0.03 + r() * 0.1); g.globalAlpha = 0.12; g.fillStyle = r() < 0.5 ? '#2c2219' : '#6b5945'; g.beginPath(); g.ellipse(r() * n, r() * n, s, s * 0.7, r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  for (let i = 0; i < 9000; i++) { const s = 0.6 + r() * r() * 3.4, v = 30 + r() * 95; g.fillStyle = `rgba(${v * 1.12 | 0},${v * 0.93 | 0},${v * 0.72 | 0},.75)`; g.fillRect(r() * n, r() * n, s, s * (0.5 + r())); }
  for (let i = 0; i < 420; i++) { g.save(); g.translate(r() * n, r() * n); g.rotate(r() * 7); g.fillStyle = ['#6b5638', '#8a7048', '#4d3a26', '#7a6a4a', '#55602e'][r() * 5 | 0]; g.beginPath(); g.ellipse(0, 0, 3 + r() * 6, 1.2 + r() * 2, 0, 0, 7); g.fill(); g.restore(); }
}
const footShade = (g: CanvasRenderingContext2D, n: number, a: number) => { const s = g.createRadialGradient(n / 2, n / 2, n * 0.05, n / 2, n / 2, n * 0.42); s.addColorStop(0, `rgba(8,6,4,${a})`); s.addColorStop(0.4, `rgba(8,6,4,${a * 0.42})`); s.addColorStop(1, 'rgba(8,6,4,0)'); g.fillStyle = s; g.fillRect(0, 0, n, n); };

function merge(parts: T.BufferGeometry[]) {   // position, normal, uv only
  const P: number[] = [], N: number[] = [], U: number[] = [];
  for (const q of parts) { const g = q.index ? q.toNonIndexed() : q; P.push(...(g.attributes.position.array as Float32Array)); N.push(...(g.attributes.normal.array as Float32Array)); U.push(...(g.attributes.uv.array as Float32Array)); g.dispose(); q.dispose(); }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); o.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); return o;
}
const PW = 1.24, PD = 1.8;
function blockEdge() {
  const r = rng(71), parts: T.BufferGeometry[] = [];
  const run = (len: number, x: number, z: number, along: boolean) => { let u = -len / 2; while (u < len / 2 - 0.05) { const w = Math.min(0.2 + r() * 0.07, len / 2 - u), g = new T.BoxGeometry(along ? w - 0.012 : 0.105, 0.07, along ? 0.105 : w - 0.012); g.rotateY((r() - 0.5) * 0.05); g.translate(x + (along ? u + w / 2 : (r() - 0.5) * 0.012), 0.012 + r() * 0.012, z + (along ? (r() - 0.5) * 0.012 : u + w / 2)); parts.push(g); u += w; } };
  for (const s of [-1, 1]) { run(PW + 0.2, 0, s * (PD / 2 + 0.05), true); run(PD, s * (PW / 2 + 0.05), 0, false); }
  return merge(parts);
}
function guard() {
  const parts: T.BufferGeometry[] = [], H = 0.42, bar = (x: number, y: number, z: number, w: number, h: number, d: number) => { const g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); parts.push(g); };
  const side = (len: number, c: number, along: boolean) => {
    const put = (u: number, y: number, a: number, h: number, t: number) => along ? bar(u, y, c, a, h, t) : bar(c, y, u, t, h, a);
    put(0, H - 0.05, len, 0.016, 0.022); put(0, 0.1, len, 0.014, 0.018); const n = Math.round(len / 0.13); for (let i = 0; i <= n; i++) put(-len / 2 + (i * len) / n, H / 2 - 0.02, 0.013, H - 0.05, 0.013);
    for (const e of [-1, 1]) put((e * len) / 2, H / 2 + 0.01, 0.028, H + 0.02, 0.028);
  };
  for (const s of [-1, 1]) side(PD - 0.06, s * (PW / 2 - 0.03), false); side(PW - 0.06, PD / 2 - 0.03, true);   // open to the kerb, as they are
  return merge(parts);
}

/* ---------- after the trees are in ---------- */
export function dressFeet(k: Kit, sp: string, feet: Foot[]) {
  if (NODE || EXPORT) return; k.pending.push((ready.get(k) ?? Promise.resolve()).then(() => { if ((k as unknown as { live: boolean }).live) dress(k, sp, feet); }));
}
function dress(k: Kit, sp: string, feet: Foot[]) {
  const G = grounds.get(k); if (!G) return; const high = k.o.quality === 'high';
  const pits: T.Matrix4[] = [], guards: T.Matrix4[] = [], edges: T.Matrix4[] = [], rings: T.Matrix4[] = [], beds: T.Matrix4[] = [], petals: T.Matrix4[] = [], q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
  for (const f of feet) {
    const g = G.get(at(f.x, f.z)); if (!g || g.kind === 'none') continue; const h = hash(f.x, f.z), soft = !!g.soft?.userData.lawn9 || /soil|earth|gravel|bark/i.test(String((g.soft as T.MeshStandardMaterial)?.map?.name ?? ''));
    if (g.kind === 'planter') beds.push(new T.Matrix4().compose(V(g.cx, g.top + 0.006, g.cz), q.setFromAxisAngle(Y, g.ry), V(Math.max(0.3, g.w - 0.2), 1, Math.max(0.3, g.d - 0.2))));
    else if (soft || !g.clear) { const s = Math.min(2.6, 0.7 + f.r * 5.5) * (soft ? 1 : 0.62); if (!g.soft?.userData.lawn9) rings.push(new T.Matrix4().compose(V(f.x, g.top + 0.006 + h * 0.004, f.z), q.setFromAxisAngle(Y, h * 6.28), V(s, 1, s * (0.85 + 0.2 * h)))); }
    else { const m = new T.Matrix4().compose(V(f.x, g.top + 0.004, f.z), q.setFromAxisAngle(Y, g.long ? Math.PI / 2 : 0), V(1, 1, 1)); pits.push(m); (h < 0.42 ? guards : edges).push(m); }
    if (sp === 'cherry' && high) petals.push(new T.Matrix4().compose(V(f.x, g.top + 0.011 + h * 0.012, f.z), q.setFromAxisAngle(Y, h * 6.28), V(4.6 + h, 1, 4.6 + h)));
  }
  const put = (g: T.BufferGeometry, m: T.Material, a: T.Matrix4[], cast = false) => { if (!a.length) { g.dispose(); m.dispose(); return; } const o = new T.InstancedMesh(g, m, a.length); a.forEach((t, i) => o.setMatrixAt(i, t)); o.computeBoundingSphere(); o.receiveShadow = high; o.castShadow = high && cast; o.userData.keepShadow = true; k.scene.add(o); k.dynamic.add(o); return o; };
  const flat = (w: number, d: number, sx: number, sz: number, hump: number) => { const g = new T.PlaneGeometry(w, d, sx, sz); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getX(i) / w) * 2, v = (p.getZ(i) / d) * 2, in_ = Math.max(0, (1 - u ** 6) * (1 - v ** 6)); p.setY(i, 0.004 + in_ * hump * (0.4 + 0.6 * hash(i, 3))); } g.computeVertexNormals(); return g; };
  const pitT = draw('pit', 512, (g, r) => { earth(g, r, 512); footShade(g, 512, 0.6); }), std = (o: T.MeshStandardMaterialParameters) => { const m = new T.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o }); m.envMapIntensity = 0.6; return m; };
  put(flat(PW, PD, 6, 8, 0.045), std({ map: pitT }), pits); put(flat(1, 1, 8, 8, 0.05), std({ map: pitT }), beds);
  if (edges.length) put(blockEdge(), std({ color: 0x8b8982, roughness: 0.85 }), edges); if (guards.length) put(guard(), std({ color: 0x15171a, metalness: 0.55, roughness: 0.5 }), guards, true);
  if (rings.length) {
    const t = draw('ring', 512, (g, r) => {
      earth(g, r, 512); footShade(g, 512, 0.62); const d = g.getImageData(0, 0, 512, 512), ph = [r() * 6, r() * 6, r() * 6];
      for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const a = Math.atan2(y - 256, x - 256), e = Math.hypot(x - 256, y - 256) / 256, edge = 0.72 + 0.09 * Math.sin(a * 3 + ph[0]) + 0.06 * Math.sin(a * 7 + ph[1]) + 0.04 * Math.sin(a * 17 + ph[2]); d.data[(y * 512 + x) * 4 + 3] = 255 * Math.max(0, Math.min(1, (edge - e) * 5 + (hash(x >> 1, y >> 1) - 0.5) * 0.9 * Math.min(1, e * 1.6))); }
      g.putImageData(d, 0, 0);
    });
    const o = put(flat(1, 1, 1, 1, 0), std({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), rings); if (o) o.userData.noAO = true;
  }
  if (petals.length) {
    const t = draw('petals', 1024, (g, r) => { g.clearRect(0, 0, 1024, 1024); for (let i = 0; i < 5200; i++) { const x = r() * 1024, y = r() * 1024, a = r() * 7, s = 3.4 + r() * 2.6; g.fillStyle = ['#f8d9de', '#f3c6d0', '#fbe8ea', '#e8aebc', '#dba79f'][Math.min(4, r() * r() * 7 | 0)]; g.globalAlpha = 0.95; for (const [ox, oy] of [[0, 0], [x > 512 ? -1024 : 1024, 0], [0, y > 512 ? -1024 : 1024]]) { g.save(); g.translate(x + ox, y + oy); g.rotate(a); g.beginPath(); g.ellipse(0, 0, s, s * 0.62, 0, 0, 7); g.fill(); g.restore(); } } }, true);
    const g = new T.CircleGeometry(1, 28, 0, Math.PI * 2); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv, c = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { c.set([1, 1, 1, i ? 0 : 1], i * 4); uv.setXY(i, p.getX(i) * 2.1, p.getZ(i) * 2.1); } g.setAttribute('color', new T.BufferAttribute(c, 4));
    const o = put(g, std({ map: t, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, roughness: 0.8 }), petals); if (o) { o.userData.noAO = true; o.renderOrder = 2; }
  }
}
/* one fallen petal: cupped, notched, two and a half centimetres */
export function petalGeometry() {
  const s = new T.Shape(); s.moveTo(0, -0.013); s.bezierCurveTo(0.012, -0.008, 0.013, 0.008, 0.004, 0.013); s.lineTo(0, 0.0095); s.lineTo(-0.004, 0.013); s.bezierCurveTo(-0.013, 0.008, -0.012, -0.008, 0, -0.013);
  const g = new T.ShapeGeometry(s, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.0045 * ((p.getX(i) / 0.012) ** 2 + (p.getY(i) / 0.013) ** 2)); g.computeVertexNormals(); return g;
}

/* a loose leaf: pointed, folded a little along its rib, in place of a rectangle of the same size */
export function leafGeometry(w: number, h: number) {
  const s = new T.Shape(); s.moveTo(-w / 2, 0); s.bezierCurveTo(-w * 0.25, h * 0.62, w * 0.2, h * 0.5, w / 2, 0); s.bezierCurveTo(w * 0.2, -h * 0.5, -w * 0.25, -h * 0.62, -w / 2, 0);
  const g = new T.ShapeGeometry(s, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getY(i)) * 0.35 + p.getX(i) ** 2 / w * 0.4); g.computeVertexNormals(); return g;
}

/* ---------- hedges ---------- */
function coat(k: Kit, objs: T.Mesh[]) {
  const high = k.o.quality === 'high', a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3(), e = new T.Vector3(), up = new T.Vector3(0, 1, 0), r = rng(4211);
  const tris: { p: number[]; n: T.Vector3; area: number; lo: number; hi: number; col: T.Color }[] = []; let total = 0;
  for (const o of objs) {
    o.updateMatrixWorld(); const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.attributes.position; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld), col = new T.Color((o.material as T.Material).userData.hedge as number);
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(p, i + 1).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(p, i + 2).applyMatrix4(o.matrixWorld); n.subVectors(b, a).cross(e.subVectors(c, a)); const area = n.length() / 2; if (area < 1e-6) continue; n.multiplyScalar(0.5 / area); if (n.y < -0.4) continue;
      tris.push({ p: [...a.toArray(), ...b.toArray(), ...c.toArray()], n: n.clone(), area, lo: bb.min.y, hi: bb.max.y, col }); total += area;
    }
    if (g !== o.geometry) g.dispose();
  }
  const N = Math.min(high ? 26000 : 14000, Math.round(total * (high ? 150 : 110))), grow = Math.sqrt(Math.max(1, (total * 150) / N)) ** (high ? 0.8 : 0.55), cards: Card[] = [];
  for (const t of tris) {
    let m = (t.area / total) * N; m = Math.floor(m) + (r() < m % 1 ? 1 : 0);
    for (let i = 0; i < m; i++) {
      let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const P = [0, 1, 2].map((x) => t.p[x] + (t.p[3 + x] - t.p[x]) * u + (t.p[6 + x] - t.p[x]) * v), out = 0.0 + 0.045 * Math.sin(P[0] * 3.1 + P[2] * 2.3) * Math.sin(P[1] * 4 + P[2] * 1.7);
      a.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.5).addScaledVector(t.n, 0.75).addScaledVector(up, 0.4).normalize(); b.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.8).cross(a).addScaledVector(e.crossVectors(a, t.n), r() < 0.5 ? 0.5 : -0.5).normalize(); c.copy(t.n).addScaledVector(up, 0.25).add(e.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.7)).normalize();
      const hgt = (P[1] - t.lo) / Math.max(0.05, t.hi - t.lo);
      cards.push({ foot: [P[0] + t.n.x * out, P[1] + t.n.y * out, P[2] + t.n.z * out], al: a.toArray(), ac: b.toArray(), nor: c.toArray(), size: (0.16 + r() * 0.09) * grow, light: Math.min(1, 0.42 + 0.5 * hgt + r() * 0.25), hue: r(), col: t.col });
    }
  }
  if (!cards.length || NODE) return;
  k.pending.push(leafTexture('assets/museum/trees9/pear_leaf.webp', high).then((map) => { if (!(k as unknown as { live: boolean }).live) return; const o = twigMesh(cards, map, high); k.scene.add(o); k.dynamic.add(o); }).catch((x) => console.warn('[museum] hedge', x)));
}

/* ---------- blades ---------- */
const SPAN = 96, PX = 1024, FIELD = 15;
function lawns(k: Kit) {
  const before = [...k.pending];
  const job = (async () => {
    await Promise.race([Promise.allSettled(before), new Promise((r) => setTimeout(r, 9000))]); const names = new Map<T.Material, string>(); for (const [key, m] of (k as unknown as { mats: Map<string, T.Material> }).mats) names.set(m, key);
    const found = new Set<T.MeshStandardMaterial>(); k.scene.traverse((o) => { const m = (o as T.Mesh).material as T.Material; if ((o as T.Mesh).isMesh && m && !Array.isArray(m) && !(o as T.InstancedMesh).isInstancedMesh && isGrass(m, names.get(m) ?? '')) found.add(m as T.MeshStandardMaterial); });
    if (!found.size) return; const W: WearU = { uWear9: { value: null }, uBox9: { value: new T.Vector4() } }; wearOf.set(k, W); found.forEach((m) => patchLawn(m, W)); if (k.o.quality === 'high' && !EXPORT) blades(k, W);
  })(); ready.set(k, job.catch(() => {})); k.pending.push(job);
}
function blades(k: Kit, W: WearU) {
  const n = 24000, R = rng(99), per = 4, geo = new T.InstancedBufferGeometry(), pos: number[] = [], bl: number[] = [];
  for (let b = 0; b < per; b++) { const a = R() * 6.28, d = R() * 0.045, x = Math.cos(a) * d, z = Math.sin(a) * d, f = R() * 6.28, h = 0.6 + R() * 0.5, lean = 0.25 + R() * 0.55; for (const [s, t] of [[-1, 0], [1, 0], [0, 1]]) { pos.push(x, t * h, z); bl.push(s * Math.cos(f), s * Math.sin(f), lean * t * Math.cos(f + 1.4), lean * t * Math.sin(f + 1.4)); } }
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('aB', new T.Float32BufferAttribute(bl, 4)); geo.setAttribute('normal', new T.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const cell = new Float32Array(n * 4); for (let i = 0; i < n; i++) cell.set([R(), R(), R(), R()], i * 4); geo.setAttribute('aI', new T.InstancedBufferAttribute(cell, 4)); geo.instanceCount = n;
  const U = { uPlan: { value: null as T.Texture | null }, uMid: { value: new T.Vector3() }, uEye9: { value: new T.Vector3() } }, m = new T.MeshStandardMaterial({ roughness: 0.85, side: T.DoubleSide }); m.envMapIntensity = 0.6;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, W);
    sh.vertexShader = `attribute vec4 aB, aI; uniform sampler2D uPlan; uniform vec3 uMid, uEye9; varying vec4 vBl;\n` + NOISE + WEAR + sh.vertexShader.replace('#include <begin_vertex>', `
      vec2 c = mod(aI.xy * ${FIELD}. - uEye9.xz, ${FIELD}.) - ${FIELD / 2}; float d = length(c); c += uEye9.xz; vec2 uv9 = (c - uMid.xz) / ${SPAN}. + .5; vec4 g = textureLod(uPlan, vec2(uv9.x, 1. - uv9.y), 0.);
      float on = step(-500., g.a) * step(.001, g.g) * smoothstep(${FIELD / 2 - 0.2}, ${FIELD / 2 - 3}, d) * step(abs(uEye9.y - 1.6 - g.a), 5.); vec2 w9 = wear9(c); on *= step(w9.x * 1.1, aI.w) * mix(1., .7, w9.y); float tall = (.034 + .05 * aI.z * aI.z) * on, wide = (.0028 + .0013 * d) * on;
      vec3 transformed = vec3(c.x + position.x + aB.x * wide + aB.z * tall, g.a + position.y * tall - .004, c.y + position.z + aB.y * wide + aB.w * tall);
      vBl = vec4(mix(g.rgb, dot(g.rgb, vec3(.2126, .7152, .0722)) * vec3(.86, 1.16, .36), .6) * (.82 + .4 * aI.w) * mix(vec3(1.), vec3(1.5, 1.12, .8), w9.y * .6) * mix(vec3(.5), vec3(1.22, 1.2, 1.08), position.y), 1.);`);
    sh.fragmentShader = 'varying vec4 vBl;\n' + sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vBl.rgb;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);');
  };
  m.customProgramCacheKey = () => 'blade9';
  const o = new T.Mesh(geo, m); o.frustumCulled = false; o.receiveShadow = true; o.castShadow = false; o.userData.noAO = o.userData.noVel = o.userData.keepShadow = true; geo.instanceCount = 0; k.scene.add(o); k.dynamic.add(o);
  let rt: T.WebGLRenderTarget | null = null; const eye = new T.Vector3(), mid = U.uMid.value; let frames = 0, busy = false; const own: T.Mesh[] = []; k.scene.traverse((q) => { if ((q as T.Mesh).isMesh && ((q as T.Mesh).material as T.Material).userData?.lawn9) own.push(q as T.Mesh); });
  const plan = (r: T.WebGLRenderer) => {
    mid.copy(eye); const S = new T.Scene(), cam = new T.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 0.1, 60), made: T.Material[] = [];
    cam.position.set(eye.x, eye.y + 7, eye.z); cam.up.set(0, 0, -1); cam.lookAt(eye.x, eye.y - 10, eye.z); cam.updateMatrixWorld();
    const mat = (g: T.MeshStandardMaterial | null) => { const q = new T.ShaderMaterial({ side: T.DoubleSide, blending: T.NoBlending, uniforms: { map: { value: g?.map ?? null }, uvm: { value: g?.map ? (g.map.updateMatrix(), g.map.matrix) : new T.Matrix3() }, col: { value: g ? g.color : new T.Color(0) } }, vertexShader: 'uniform mat3 uvm; varying vec2 v; varying float h; void main() { v = (uvm * vec3(uv, 1.)).xy; vec4 w = modelMatrix * vec4(position, 1.); h = w.y; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: g ? 'uniform sampler2D map; uniform vec3 col; varying vec2 v; varying float h; void main() { vec3 c = texture2D(map, v, 3.).rgb * col; float l = dot(c, vec3(.2126, .7152, .0722)); gl_FragColor = vec4(mix(c, l * vec3(1.12, 1.02, .52), .2), h); }' : 'void main() { gl_FragColor = vec4(0., 0., 0., -999.); }' }); made.push(q); return q; };
    const black = mat(null), of = new Map<T.Material, T.Material>();
    k.scene.traverseVisible((q) => { const s = q as T.Mesh; if (!s.isMesh || (s as T.InstancedMesh).isInstancedMesh || (s as T.SkinnedMesh).isSkinnedMesh || Array.isArray(s.material) || s.material.transparent || s.material.side === T.BackSide || s.material.depthWrite === false || !s.material.depthTest || (s.material as T.ShaderMaterial).isShaderMaterial) return; /* the sky is a small shell round the eye: it would cover everything */ let u: T.Material = black; if (s.material.userData.lawn9) { u = of.get(s.material) ?? mat(s.material as T.MeshStandardMaterial); of.set(s.material, u); } const c = new T.Mesh(s.geometry, u); c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; c.matrixWorld.copy(s.matrixWorld); c.matrix.copy(s.matrixWorld); c.frustumCulled = false; S.add(c); });
    rt ??= new T.WebGLRenderTarget(PX, PX, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
    const was = r.getRenderTarget(), auto = r.autoClear, cc = r.getClearColor(new T.Color()), ca = r.getClearAlpha(), sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.setClearColor(0, 0); r.autoClear = true; r.render(S, cam); r.setRenderTarget(was); r.setClearColor(cc, ca); r.autoClear = auto; r.shadowMap.autoUpdate = sh;
    made.forEach((q) => q.dispose()); U.uPlan.value = rt.texture; geo.instanceCount = n;
  };
  const prev = k.scene.onBeforeRender;
  k.scene.onBeforeRender = function (this: T.Scene, ...a: Parameters<typeof prev>) {
    prev.apply(this, a); const cam = a[2] as T.PerspectiveCamera; if (busy || !cam.isPerspectiveCamera || (cam.fov === 90 && cam.aspect === 1)) return;
    const main = (window as unknown as { __museum?: { camera?: T.Camera } }).__museum?.camera; if (main && main !== cam) return;
    eye.setFromMatrixPosition(cam.matrixWorld); U.uEye9.value.copy(eye); if (++frames < 20) return;
    if (!own.some((q) => q.visible && (q.material as T.Material).userData.lawn9)) return;   // the surface pass swaps every material: wait for the picture itself
    if (!rt || Math.hypot(eye.x - mid.x, eye.z - mid.z) > SPAN / 2 - 10 || Math.abs(eye.y - mid.y) > 5) { busy = true; try { plan(a[0] as T.WebGLRenderer); } finally { busy = false; } }
  };
  geo.addEventListener('dispose', () => rt?.dispose());
}

/* ---------- the ground from above, once a room (round 10) ----------
   One picture of the place taken straight down: what is lawn, what is not, and how high the ground stands. From it come
   the wear map (metres to the nearest path and trunk) and a place on the real ground for every fallen leaf. */
const wearOf = new WeakMap<Kit, WearU>();
function survey(k: Kit) {
  const alive = () => (k as unknown as { live: boolean }).live; let go = false, done = false, frames = 0;
  k.pending.push((ready.get(k) ?? Promise.resolve()).then(() => { go = true; }));
  const prev = k.scene.onBeforeRender;
  k.scene.onBeforeRender = function (this: T.Scene, ...a: Parameters<typeof prev>) {
    prev.apply(this, a); const cam = a[2] as T.PerspectiveCamera; if (done || !go || !alive() || !cam.isPerspectiveCamera || (cam.fov === 90 && cam.aspect === 1)) return;
    const main = (window as unknown as { __museum?: { camera?: T.Camera } }).__museum?.camera; if ((main && main !== cam) || ++frames < 16) return;
    const W = wearOf.get(k); if (!W && !k.treesAsked.length) { done = true; return; }
    let any = false, swapped = false; k.scene.traverse((q) => { const m = (q as T.Mesh).material as T.Material | undefined; if ((q as T.Mesh).isMesh && q.visible && m && !Array.isArray(m)) { any = true; if ((m as T.ShaderMaterial).isShaderMaterial && (m as T.ShaderMaterial).uniforms?.uRough) swapped = true; } });
    if (!any || swapped) return;   // the surface pass has its own materials on: wait for the picture itself
    done = true; try { measure(k, a[0] as T.WebGLRenderer, W); } catch (e) { console.warn('[museum] survey', e); }
  };
}
function measure(k: Kit, r: T.WebGLRenderer, W?: WearU) {
  const high = k.o.quality === 'high', N = high ? 1024 : 512, box = new T.Box3(), p = k.visitor, q3 = new T.Vector3();
  for (const t of k.treesAsked) box.expandByPoint(q3.set(t.x, 0, t.z));
  if (W) k.scene.traverse((q) => { const s = q as T.Mesh; if (s.isMesh && !Array.isArray(s.material) && s.material.userData.lawn9) box.expandByObject(s); });
  box.min.x = Math.max(box.min.x - 4, p.x - 75); box.max.x = Math.min(box.max.x + 4, p.x + 75); box.min.z = Math.max(box.min.z - 4, p.z - 75); box.max.z = Math.min(box.max.z + 4, p.z + 75);
  const span = Math.max(box.max.x - box.min.x, box.max.z - box.min.z), cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2; if (!(span > 4)) return;
  const S = new T.Scene(), cam = new T.OrthographicCamera(-span / 2, span / 2, span / 2, -span / 2, 0.1, 500); cam.position.set(cx, 300, cz); cam.up.set(0, 0, -1); cam.lookAt(cx, 0, cz); cam.updateMatrixWorld();
  const mat = (lawn: number) => new T.ShaderMaterial({ side: T.DoubleSide, blending: T.NoBlending, vertexShader: 'varying float h; void main() { vec4 w = modelMatrix * vec4(position, 1.); h = w.y; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `varying float h; void main() { gl_FragColor = vec4(${lawn}., 0., 0., h); }` });
  const no = mat(0), yes = mat(1);
  k.scene.traverseVisible((q) => { const s = q as T.Mesh; if (!s.isMesh || (s as T.InstancedMesh).isInstancedMesh || (s as T.SkinnedMesh).isSkinnedMesh || Array.isArray(s.material) || s.material.transparent || s.material.side === T.BackSide || !s.material.depthWrite || !s.material.depthTest || (s.material as T.ShaderMaterial).isShaderMaterial || !s.geometry.attributes.position) return; const c = new T.Mesh(s.geometry, s.material.userData.lawn9 ? yes : no); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; c.matrix.copy(s.matrixWorld); c.matrixWorld.copy(s.matrixWorld); c.frustumCulled = false; S.add(c); });
  const rt = new T.WebGLRenderTarget(N, N, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), was = r.getRenderTarget(), auto = r.autoClear, cc = r.getClearColor(new T.Color()), ca = r.getClearAlpha(), sh = r.shadowMap.autoUpdate, px = new Float32Array(N * N * 4);
  try { r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.setClearColor(0, 0); r.autoClear = true; r.render(S, cam); r.readRenderTargetPixels(rt, 0, 0, N, N, px); } finally { r.setRenderTarget(was); r.setClearColor(cc, ca); r.autoClear = auto; r.shadowMap.autoUpdate = sh; rt.dispose(); no.dispose(); yes.dispose(); }
  /* row 0 of the read is the south edge (largest z) */
  const cell = span / N, col = (x: number) => Math.floor((x - cx) / cell + N / 2), row = (z: number) => Math.floor(N / 2 - (z - cz) / cell);
  if (W) {
    const d = new Float32Array(N * N), t = new Float32Array(N * N).fill(4), out = new Uint8Array(N * N * 4), D = Math.SQRT2;
    for (let i = 0; i < N * N; i++) d[i] = px[i * 4] > 0.5 || px[i * 4 + 3] === 0 ? 1e6 : 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; let v = d[i]; if (!v) continue; if (x) v = Math.min(v, d[i - 1] + 1); if (y) { v = Math.min(v, d[i - N] + 1); if (x) v = Math.min(v, d[i - N - 1] + D); if (x < N - 1) v = Math.min(v, d[i - N + 1] + D); } d[i] = v; }
    for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) { const i = y * N + x; let v = d[i]; if (!v) continue; if (x < N - 1) v = Math.min(v, d[i + 1] + 1); if (y < N - 1) { v = Math.min(v, d[i + N] + 1); if (x < N - 1) v = Math.min(v, d[i + N + 1] + D); if (x) v = Math.min(v, d[i + N - 1] + D); } d[i] = v; }
    const R = Math.ceil(4 / cell);
    for (const q of k.treesAsked) { const a = col(q.x), b = row(q.z), g = Math.min(1.6, Math.max(0.7, q.r / 2.4)); for (let y = Math.max(0, b - R); y <= Math.min(N - 1, b + R); y++) for (let x = Math.max(0, a - R); x <= Math.min(N - 1, a + R); x++) { const e = (Math.hypot(x - a, y - b) * cell) / g, i = y * N + x; if (e < t[i]) t[i] = e; } }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, j = ((N - 1 - y) * N + x) * 4; out[j] = Math.min(255, d[i] * cell * 100); out[j + 1] = Math.min(255, t[i] * 63.75); out[j + 3] = 255; }
    const tex = new T.DataTexture(out, N, N); tex.minFilter = tex.magFilter = T.LinearFilter; tex.needsUpdate = true; W.uWear9.value = tex; W.uBox9.value.set(cx, cz, span, 1);
    owned(k, tex);
  }
  litter(k, (x, z) => { const a = col(x), b = row(z); return a < 0 || b < 0 || a >= N || b >= N ? -999 : px[(b * N + a) * 4 + 3]; }, high);
}
/* the room frees what its meshes wear; this map is worn through a uniform, so a mesh that is never drawn carries it */
function owned(k: Kit, tex: T.Texture) { const m = new T.MeshBasicMaterial({ map: tex }), o = new T.Mesh(new T.BufferGeometry(), m); o.visible = false; k.scene.add(o); k.dynamic.add(o); }

/* fallen leaves, on the ground that is really there: thick by the trunk and in the lee, thin at the edge of the crown */
function litter(k: Kit, ground: (x: number, z: number) => number, high: boolean) {
  const trees = k.treesAsked.filter((t) => !t.bare && t.kind !== 'palm' && t.kind !== 'bare'); if (!trees.length) return;
  const cap = high ? 3200 : 600, per = Math.min(high ? 70 : 16, Math.floor(cap / trees.length)), p = k.visitor, M: T.Matrix4[] = [], C: T.Color[] = [], q = new T.Quaternion(), q2 = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), X = new T.Vector3(1, 0, 0), pal = [0x6b4a2a, 0x7d5c34, 0x553a22, 0x86703f, 0x5f6a33, 0x4a3a24, 0x74662f].map((c) => new T.Color(c));
  for (const t of trees) {
    if (Math.hypot(t.x - p.x, t.z - p.z) > 85) continue; const R = rng(Math.floor(hash(t.x, t.z) * 1e6) + 7), cr = Math.max(1.4, t.r * 1.35), blow = R() * 6.28, n = Math.round(per * Math.min(1.3, 0.55 + t.r * 0.25));
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28, d = 0.25 + (cr - 0.25) * R() ** 0.8, x = t.x + Math.cos(a) * d + Math.cos(blow) * d * 0.25, z = t.z + Math.sin(a) * d + Math.sin(blow) * d * 0.25, y = ground(x, z); if (Math.abs(y - t.y) > 0.6 + d * 0.35 || y === 0 && t.y > 0.6) continue;
      const s = 0.045 + R() * 0.05; q.setFromAxisAngle(Y, R() * 6.28).multiply(q2.setFromAxisAngle(X, -Math.PI / 2 + (R() - 0.5) * 0.5));
      M.push(new T.Matrix4().compose(new T.Vector3(x, y + 0.008 + R() * 0.008, z), q, new T.Vector3(s, s * (0.75 + R() * 0.4), s))); C.push(pal[Math.floor(R() * pal.length)].clone().multiplyScalar(0.75 + R() * 0.5));
    }
  }
  if (!M.length) return;
  /* a leaf outline in eight triangles, curled along its rib */
  const g = new T.BufferGeometry(), O = [[-0.5, 0], [-0.18, 0.3], [0.1, 0.36], [0.3, 0.17], [0.5, 0], [0.3, -0.17], [0.1, -0.36], [-0.18, -0.3]], P = [0, 0, 0], I: number[] = []; for (const [x, y] of O) P.push(x, y, Math.abs(y) * 0.5 + x * x * 0.5); for (let i = 0; i < 8; i++) I.push(0, 1 + ((i + 1) % 8), 1 + i);
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: T.DoubleSide }), o = new T.InstancedMesh(g, m, M.length); m.envMapIntensity = 0.6; M.forEach((x, i) => { o.setMatrixAt(i, x); o.setColorAt(i, C[i]); }); o.computeBoundingSphere(); o.receiveShadow = high; o.castShadow = false; o.userData.noAO = o.userData.noVel = o.userData.keepShadow = true; k.scene.add(o); k.dynamic.add(o);
}
