/* bridge.ts: MLow's own Brooklyn Bridge (n3wyorkers.com/bridge, walk repo BROOKLYN BRIDGE 2026-12-05) standing in the museum.
   The measurements, the towers, the cables, the stays and the trusses are the ones from its geometry.js and the stone, planks and
   road are its own surfaces from materials.js, baked once to assets/museum/tex/bridge10. One unit is one metre: 486 m between the
   towers, 84 m from high water to the tower tops, a promenade 5.5 m wide riding 5.5 m over the traffic.
   Bridge space: z along the bridge (Manhattan minus, Brooklyn plus), x across, y up from high water. The deck is kept level past the
   towers, where the real one falls 2.4 in 100, so a room's floor can be flat. MLow, N3W YORKERS, 2026-12-24. */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Kit } from './kit';

const HALF = 243, DECK = 41, TOP = 84, A = 783.2, CX = [-12.6, -3.9, 3.9, 12.6], ANCH = 523, ALEN = 39.3, FRONT = ANCH - ALEN / 2, FLOOR = 2.3, PANEL = 4.6, TW = 41.2, TD = 16.3;
const PROM = 5.35, OUT = 12.6, IN = 3.9, OUT_TOP = 7.4, IN_TOP = 4.9, GROUND = 3.2;
export const BRIDGE = { HALF, DECK, TOP, ANCH, TW, TD, PROM: DECK + PROM + 0.175, WALK: 2.75, LAND: 6.6, LANDZ: TD / 2 + 6, LEG: 3.45, LANES: [7.4, 10.35] };
/* how high the main cables hang over the water, z in bridge space */
export function cableY(z: number) {
  const a = Math.abs(z); if (a <= HALF) return A * Math.cosh(z / A) - A + TOP - 38;
  const t = Math.min(1, (a - HALF) / (FRONT + 1.5 - HALF)); return TOP + (DECK + 1.8 - TOP) * t - 12.6 * 4 * t * (1 - t);
}
/* the opening of an arch, as an outline from the foot of one jamb over the point to the other */
const OPEN = [[-13.75, -3.45], [3.45, 13.75]], Y0 = DECK - FLOOR - 0.3, APEX = DECK + 36, SPRING = APEX - 18.5, BODY = 81.4;
function pointed(x0: number, x1: number, rise: number, n = 18) {
  const w = x1 - x0, c = (x0 + x1) / 2, R = (w * w / 4 + rise * rise) / w, p: [number, number][] = [], l = x0 + R, al = Math.atan2(rise, c - l), r = x1 - R, ar = Math.atan2(rise, c - r);
  for (let i = 0; i <= n; i++) { const a = Math.PI + (al - Math.PI) * i / n; p.push([l + R * Math.cos(a), SPRING + R * Math.sin(a)]); }
  for (let i = 1; i <= n; i++) { const a = ar * (1 - i / n); p.push([r + R * Math.cos(a), SPRING + R * Math.sin(a)]); }
  return p;
}
export const archLine = (side: 0 | 1): [number, number][] => { const [a, b] = OPEN[side]; return [[a, Y0], ...pointed(a, b, APEX - SPRING), [b, Y0]]; };

/* ---------- surfaces ---------- */
const NOISE = `uniform mat4 uBridge; varying vec3 bbWP, bbWN;
float bbH(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float bbN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(bbH(i), bbH(i+vec2(1,0)), f.x), mix(bbH(i+vec2(0,1)), bbH(i+vec2(1,1)), f.x), f.y); }
float bbF(vec2 p){ return .5*bbN(p) + .25*bbN(p*2.03+7.1) + .125*bbN(p*4.01+3.7) + .125*bbN(p*8.1+1.3); }
`;
type Look = { name: string; scale: [number, number]; offset?: [number, number]; pre?: string; color: string; rough?: string };
/* the picture is laid by where a point is on the bridge, so every course lines up round a corner and no two parts need their own mapping */
function mapped(m: T.MeshStandardMaterial, inv: { value: T.Matrix4 }, o: Look) {
  const f = (n: number) => n.toFixed(5), [ou, ov] = o.offset ?? [0, 0];
  m.onBeforeCompile = (sh) => {
    if (!sh.fragmentShader.includes('#include <map_fragment>')) return;
    sh.uniforms.uBridge = inv;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uBridge; varying vec3 bbWP, bbWN;').replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
  { vec4 q = vec4(transformed, 1.); vec3 qn = objectNormal;
  #ifdef USE_INSTANCING
    q = instanceMatrix * q; mat3 im = mat3(instanceMatrix); qn = im * (qn / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2])));
  #endif
    mat4 toB = uBridge * modelMatrix; bbWP = (toB * q).xyz; bbWN = normalize(mat3(toB) * qn); }`);
    const chunk = (n: string) => (T.ShaderChunk as unknown as Record<string, string>)[n].replace(/vMapUv|vRoughnessMapUv|vNormalMapUv/g, 'bbUV');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  vec3 bbAN = abs(bbWN); float bbAxis = (bbAN.y >= bbAN.x && bbAN.y >= bbAN.z) ? 1. : (bbAN.x >= bbAN.z ? 0. : 2.);
  vec2 bbM = bbAxis == 1. ? bbWP.xz : (bbAxis == 0. ? bbWP.zy : bbWP.xy); vec2 bbUV = bbM * vec2(${f(o.scale[0])}, ${f(o.scale[1])}) + vec2(${f(ou)}, ${f(ov)}); float bbWet = 0., bbStreak = 0.;
  ${o.pre ?? ''}`)
      .replace('#include <map_fragment>', chunk('map_fragment') + '\n' + o.color)
      .replace('#include <roughnessmap_fragment>', chunk('roughnessmap_fragment') + '\n' + (o.rough ?? ''))
      .replace('#include <normal_fragment_begin>', chunk('normal_fragment_begin')).replace('#include <normal_fragment_maps>', chunk('normal_fragment_maps'));
  };
  m.customProgramCacheKey = () => 'bridge10' + o.name;
  return m;
}
/* every block of stone has a number baked beside its roughness; the number and the repeat it falls in give it its own tone, so the wall never repeats */
const tone = (lo: number, hi: number, hue: number) => `
#ifdef USE_ROUGHNESSMAP
  { float id = floor(texture2D(roughnessMap, bbUV).r * 255. + .5); vec2 ti = floor(bbUV);
    float h = bbH(vec2(id * 1.618 + ti.x * 7.31, ti.y * 3.17 + id * .37)), h2 = bbH(vec2(id * 2.71 + ti.y * 5.13, ti.x * 1.93 + 11.)), fw = 1. - smoothstep(.012, .05, max(fwidth(bbUV.x), fwidth(bbUV.y)));
    vec3 hue = h2 > .72 ? vec3(1.08, 1.03, .92) : (h2 < .30 ? vec3(.90, .92, .95) : (h2 < .42 ? vec3(1.03, .96, .90) : vec3(1.)));
    diffuseColor.rgb *= mix(vec3(1.), mix(${lo.toFixed(2)}, ${hi.toFixed(2)}, h * h * (3. - 2. * h)) * mix(vec3(1.), hue, ${hue.toFixed(2)}), fw * step(.5, id)); }
#endif`;
/* weather by height over the water: mottle, soot and rain runs, lime, grime at the foot, a wet band at the tide, dirt on ledges */
const weather = (a: number) => `
  { float A = ${a.toFixed(2)}, y = bbWP.y, hz = bbAxis == 0. ? bbWP.z : bbWP.x, mac = bbF(vec2(hz, y) * .05 + bbWP.xz * .013); diffuseColor.rgb *= .80 + .36 * mac;
    bbStreak = smoothstep(.42, .76, bbF(vec2(hz * .8, y * .014))) * (.45 + .55 * bbN(vec2(hz * 3.1, y * .035 + 2.)));
    float run = smoothstep(.60, .92, bbN(vec2(hz * 7.3, y * .025 + 9.))) * smoothstep(.3, .7, bbN(vec2(hz * .7, y * .05)));
    diffuseColor.rgb *= (1. - A * (.40 * bbStreak + .30 * run)) * mix(vec3(1.), vec3(.93, .89, .83), clamp(bbStreak + run, 0., 1.) * A) * (1. + .14 * smoothstep(.84, .97, bbN(vec2(hz * 4.3 + 17., y * .06))));
    diffuseColor.rgb *= mix(.70, 1., smoothstep(3., 78., y)); float bn = bbF(vec2(hz, y) * .18);
    diffuseColor.rgb *= mix(vec3(1.), vec3(.60, .60, .52), (1. - smoothstep(2., 26., y)) * (.45 + .4 * bn) * A);
    bbWet = 1. - smoothstep(-.5, 3.2 + bn * 1.5, y); diffuseColor.rgb *= mix(vec3(1.), vec3(.34, .38, .33), bbWet * .85);
    if (bbAxis == 1.) diffuseColor.rgb *= bbWN.y > 0. ? .74 + .12 * mac : .62; }`;
/* the museum's sun is warmer than the bridge page's, and turned grey granite to honey */
const COOL = '\n  diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.2126, .7152, .0722))), diffuseColor.rgb, .62) * vec3(1.04, 1.06, 1.1);';
const PAINT = `
  { float run = bbF(vec2((bbAxis == 0. ? bbWP.z : bbWP.x) * 1.7, bbWP.y * .12)); diffuseColor.rgb *= .88 + .2 * bbF(bbWP.xz * .35 + vec2(bbWP.y * .9, 0.));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.70, .58, .48), smoothstep(.62, .85, run) * .5); if (bbAxis == 1. && bbWN.y < 0.) diffuseColor.rgb *= .55; }`;
function surfaces(k: Kit, inv: { value: T.Matrix4 }) {
  const std = (color: number, roughness: number, metalness = 0, n = 1) => new T.MeshStandardMaterial({ color, roughness, metalness, normalScale: new T.Vector2(n, n) });
  const waiting: Record<string, T.MeshStandardMaterial[]> = {}, pic = (name: string, m: T.MeshStandardMaterial) => ((waiting[name] ??= []).push(m), m);
  const wet = 'roughnessFactor = clamp(mix(roughnessFactor, .45, bbWet) + .05 * bbStreak, 0., 1.);', slide = 'bbUV.x += bbH(vec2(floor(bbUV.y), 5.3));';
  const stone = mapped(pic('stone', std(0xffffff, 1, 0, 1.2)), inv, { name: 'stone', scale: [1 / 20, 1 / 10], pre: slide, color: tone(0.66, 1.26, 1) + weather(1) + COOL, rough: wet });
  const dark = mapped(pic('stone', std(0xcfc8be, 1, 0, 1.5)), inv, { name: 'dark', scale: [1 / 20, 1 / 10], offset: [0.37, 0.21], pre: slide, color: tone(0.7, 1.2, 0.8) + weather(1.3) + COOL, rough: wet });
  const trim = mapped(pic('trim', std(0xffffff, 1, 0, 0.55)), inv, { name: 'trim', scale: [1 / 10, 1 / 5], offset: [0.13, 0.4], pre: slide, color: tone(0.86, 1.12, 0.5) + weather(0.75) + COOL, rough: wet });
  const wood = mapped(pic('wood', std(0xffffff, 1, 0, 1.2)), inv, { name: 'wood', scale: [1 / 6, 1 / 4], color: 'diffuseColor.rgb *= .88 + .2 * bbF(bbWP.xz * vec2(.4, .05));' });
  const road = mapped(pic('road', std(0xffffff, 1, 0, 0.8)), inv, { name: 'road', scale: [1 / 24, 1 / 12], offset: [0.5, 0], color: 'diffuseColor.rgb *= .9 + .18 * bbF(bbWP.xz * vec2(.08, .02));' });
  const truss = mapped(std(0x80776a, 0.66), inv, { name: 'paint', scale: [1, 1], color: PAINT }), rail = mapped(std(0x746c61, 0.6), inv, { name: 'paint', scale: [1, 1], color: PAINT }), slab = mapped(std(0x3b352e, 0.8), inv, { name: 'paint', scale: [1, 1], color: PAINT });
  const steel = std(0x4a4740, 0.55, 0.35), cable = std(0x4f4a42, 0.62, 0.25), rope = std(0x87837b, 0.72, 0.05);
  if (typeof HTMLImageElement !== 'undefined') for (const [name, ms] of Object.entries(waiting)) {
    const flat = ms.map((m) => m.color.clone()); for (const m of ms) m.color.multiplyScalar(name === 'road' ? 0.05 : 0.24);
    const one = (s: string) => new Promise<T.Texture | null>((res) => { const url = `assets/museum/tex/bridge10/${name}_${s}.webp`; k.used.images.add(url); new T.TextureLoader().load(url, (t) => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (s === 'c') t.colorSpace = T.SRGBColorSpace; res(t); }, undefined, () => res(null)); });
    k.pending.push(Promise.all([one('c'), one('n'), one('r')]).then(([c, n, r]) => { if (!k.live) { c?.dispose(); n?.dispose(); r?.dispose(); return; } ms.forEach((m, i) => { if (c) { m.map = c; m.color.copy(flat[i]); } m.normalMap = n; m.roughnessMap = r; m.needsUpdate = true; }); }));
  }
  return { stone, dark, trim, wood, road, truss, rail, slab, steel, cable, rope };
}
export type BridgeSkin = ReturnType<typeof surfaces>;

/* ---------- the build ---------- */
/* at: where the middle of the main span meets high water; turn: about y. `far` leaves out what only shows from the walk. */
export function brooklynBridge(k: Kit, at: T.Vector3, turn = 0, p: { far?: boolean; end?: number } = {}) {
  const group = new T.Group(); group.position.copy(at); group.rotation.y = turn; group.updateMatrixWorld(true);
  const inv = { value: group.matrixWorld.clone().invert() }, M = surfaces(k, inv), high = k.o.quality === 'high', END = p.end ?? ANCH + 60;
  const parts = new Map<string, { m: T.Material; g: T.BufferGeometry[]; cast: boolean }>();
  const put = (area: string, m: T.MeshStandardMaterial, g: T.BufferGeometry, cast = true) => {
    const q = g.index ? g.toNonIndexed() : g; if (q !== g) g.dispose(); for (const a of Object.keys(q.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'uv') q.deleteAttribute(a); q.clearGroups();
    /* a copy of the mapping in the mesh itself, for an export that leaves the shader behind */
    const s = m === M.trim ? [0.1, 0.2] : m === M.wood ? [1 / 6, 0.25] : m === M.road ? [1 / 24, 1 / 12] : [0.05, 0.1], P = q.attributes.position, N = q.attributes.normal, U = new Float32Array(P.count * 2);
    for (let i = 0; i < P.count; i++) { const x = Math.abs(N.getX(i)), y = Math.abs(N.getY(i)), z = Math.abs(N.getZ(i)), top = y >= x && y >= z, side = !top && x >= z; U[i * 2] = (side ? P.getZ(i) : P.getX(i)) * s[0]; U[i * 2 + 1] = (top ? P.getZ(i) : P.getY(i)) * s[1]; }
    q.setAttribute('uv', new T.BufferAttribute(U, 2));
    const key = area + m.uuid + cast; let b = parts.get(key); if (!b) parts.set(key, (b = { m, g: [], cast })); b.g.push(q);
  };
  const box = (area: string, m: T.MeshStandardMaterial, w: number, h: number, d: number, x: number, y: number, z: number, cast = true) => put(area, m, new T.BoxGeometry(w, h, d).translate(x, y, z), cast);
  const many = (g: T.BufferGeometry, m: T.Material, list: T.Matrix4[], cast: boolean) => {
    const o = new T.InstancedMesh(g, m, list.length); list.forEach((t, i) => o.setMatrixAt(i, t)); o.computeBoundingSphere(); o.castShadow = cast && high; o.receiveShadow = high; group.add(o); return o;
  };
  const Y = new T.Vector3(0, 1, 0), dir = new T.Vector3(), one = new T.Quaternion();
  const rod = (a: T.Vector3, b: T.Vector3) => { dir.subVectors(b, a); const l = dir.length(); return new T.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(Y, dir.divideScalar(l)), new T.Vector3(1, l, 1)); };
  const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

  /* towers */
  const legs = [[-TW / 2, OPEN[0][0]], [OPEN[0][1], OPEN[1][0]], [OPEN[1][1], TW / 2]];
  for (const tz of [-HALF, HALF]) {
    const a = 't' + tz, b = (m: T.MeshStandardMaterial, w: number, h: number, d: number, x: number, y: number, z: number) => box(a, m, w, h, d, x, y, tz + z);
    const batter = (w: number, d: number, wt: number, dt: number, y0: number, y1: number, x: number, z: number) => { const g = new T.BoxGeometry(1, 1, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const up = P.getY(i) > 0; P.setXYZ(i, P.getX(i) * (up ? wt : w), up ? y1 : y0, P.getZ(i) * (up ? dt : d)); } g.translate(x, 0, tz + z); g.computeVertexNormals(); put(a, M.stone, g); };
    b(M.dark, 51, 4.5, 31, 0, 0.75, 0); b(M.dark, 45.2, 1.2, 21.2, 0, 3.6, 0); batter(41.8, 17, TW, TD, 4.2, Y0, 0, 0);
    const s = new T.Shape(); s.moveTo(-TW / 2, Y0); for (const o of OPEN) { s.lineTo(o[0], Y0); for (const q of pointed(o[0], o[1], APEX - SPRING)) s.lineTo(q[0], q[1]); s.lineTo(o[1], Y0); } s.lineTo(TW / 2, Y0); s.lineTo(TW / 2, BODY); s.lineTo(-TW / 2, BODY); s.lineTo(-TW / 2, Y0);
    put(a, M.stone, new T.ExtrudeGeometry(s, { depth: TD - 0.2, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelOffset: -0.1, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, tz - (TD - 0.2) / 2));
    b(M.trim, 44, 0.7, 19.6, 0, 5.8, 0); b(M.trim, 42.4, 0.8, 17.5, 0, Y0 - 0.1, 0);
    for (const f of [-1, 1]) {
      for (const [x0, x1] of legs) { const w = x1 - x0 - 0.9; batter(w + 0.6, 2, w, 1.5, 4.2, Y0 + 0.01, (x0 + x1) / 2, f * 8); for (const x of [x0 + 0.75, x1 - 0.75]) { b(M.stone, 1.5, 66 - Y0, 0.6, x, (66 + Y0) / 2, f * (TD / 2 + 0.3)); b(M.stone, 1.5, 12, 0.3, x, 72, f * (TD / 2 + 0.15)); } }
      for (const o of OPEN) { const g = new T.Shape(), m = 0.75; g.moveTo(o[0] - m, SPRING); for (const q of pointed(o[0] - m, o[1] + m, APEX - SPRING + m * 1.05)) g.lineTo(q[0], q[1]); g.lineTo(o[1], SPRING); for (const q of pointed(o[0], o[1], APEX - SPRING).reverse()) g.lineTo(q[0], q[1]); put(a, M.trim, new T.ExtrudeGeometry(g, { depth: 0.5, bevelEnabled: false }).translate(0, 0, tz + (f > 0 ? TD / 2 : -TD / 2 - 0.5))); }
      batter(1.4, 7.4, 0.8, 6.5, 4.2, Y0 + 0.01, f * 20.8, 0); b(M.stone, 0.4, 78 - Y0, 6.5, f * (TW / 2 + 0.2), (78 + Y0) / 2, 0);
      for (const c of [-1, 1]) b(M.stone, 0.3, 78 - Y0, 1.6, f * (TW / 2 + 0.15), (78 + Y0) / 2, c * (TD / 2 - 0.8));
      /* a tall recessed panel over each leg, and corbels under the cornice */
      for (const x of [-17.2, 0, 17.2]) { b(M.dark, 2.4, 9.6, 0.04, x, 71.8, f * (TD / 2 + 0.02)); for (const c of [-1, 1]) { b(M.trim, 0.35, 10.3, 0.3, x + c * 1.375, 71.8, f * (TD / 2 + 0.15)); b(M.trim, 3.1, 0.35, 0.3, x, 71.8 + c * 4.975, f * (TD / 2 + 0.15)); } }
      for (let x = -19.5; x <= 19.51; x += 1.95) b(M.trim, 0.7, 1.05, 0.55, x, 79.4, f * (TD / 2 + 0.28));
      for (let z = -7.8; z <= 7.81; z += 1.95) b(M.trim, 0.55, 1.05, 0.7, f * (TW / 2 + 0.28), 79.4, z);
    }
    b(M.trim, TW + 1.4, 0.9, TD + 1.4, 0, 78.4, 0); b(M.stone, TW + 0.8, 0.6, TD + 0.8, 0, 80.3, 0); b(M.trim, TW + 2.2, 1.3, TD + 2.2, 0, 81.25, 0); b(M.stone, TW + 0.6, 1.2, TD + 0.6, 0, 82.5, 0);
    for (const x of CX) { const o = Math.abs(x) > 8; b(M.dark, o ? 3 : 2.2, 0.9, TD + 1.2, x + (o ? Math.sign(x) * 0.3 : 0), 83, 0); b(M.steel, 0.9, 0.45, 5.2, x, 83.62, 0); b(M.steel, 0.6, 0.2, TD + 1.6, x, 83.55, 0); }
    put(a, M.steel, new T.CylinderGeometry(0.09, 0.09, 7, 6).translate(0, 86.6, tz));
  }
  /* the flags */
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = 60; c.height = 32; const g = c.getContext('2d')!; for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#f0ece4' : '#b03a2e'; g.fillRect(0, i * 5, 60, 5); } g.fillStyle = '#2c3a6e'; g.fillRect(0, 0, 26, 18); g.fillStyle = '#f0ece4'; for (let r = 0; r < 4; r++) for (let q = 0; q < 5; q++) g.fillRect(3 + q * 5, 2 + r * 4, 2, 2);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const m = new T.MeshStandardMaterial({ map: t, side: T.DoubleSide, roughness: 0.9 });
    for (const tz of [-HALF, HALF]) { const f = new T.PlaneGeometry(3.6, 1.9, 14, 1), P = f.attributes.position; for (let i = 0; i < P.count; i++) { const u = (P.getX(i) + 1.8) / 3.6; P.setZ(i, Math.sin(u * 7) * 0.22 * u); } f.computeVertexNormals(); const o = new T.Mesh(f, m); o.position.set(1.85, 89, tz); group.add(o); }
  }
  /* anchorages */
  for (const s of [-1, 1]) {
    const a = 'a' + s, z = s * ANCH, b = (m: T.MeshStandardMaterial, w: number, y0: number, y1: number, d: number, x = 0, zz = 0) => box(a, m, w, y1 - y0, d, x, (y0 + y1) / 2, z + zz), top = DECK - FLOOR - 0.6;
    b(M.dark, 40.3, GROUND - 6, GROUND + 2.5, ALEN + 4); b(M.stone, 37.3, GROUND + 2.5, GROUND + 15.5, ALEN + 1); b(M.dark, 37.9, GROUND + 15.5, GROUND + 16.3, ALEN + 1.6); b(M.stone, 36.3, GROUND + 16.3, top, ALEN - 1.5); b(M.dark, 38.3, top - 0.3, top + 0.6, ALEN + 0.5);
    for (const f of [-1, 1]) { for (const q of [-11, 0, 11]) b(M.dark, 0.6, GROUND + 2.5, GROUND + 14.5, 7, f * 18.7, q); b(M.stone, 5.2, top + 0.6, top + 4, ALEN, f * 15.55); }
    for (const x of CX) { const w = Math.abs(x) > 8 ? 1.5 : 1; b(M.stone, w, top, DECK + 2.9, 7, x, -s * (ALEN / 2 - 3)); b(M.dark, w + 0.3, DECK + 2.9, DECK + 3.25, 7.3, x, -s * (ALEN / 2 - 3)); }
  }
  /* cables, the bands that clamp them, suspenders, stays */
  const hang: T.Matrix4[] = [], bands: T.Matrix4[] = [], chord = (x: number) => (Math.abs(x) > 8 ? OUT_TOP + 0.3 : IN_TOP + 0.25);
  for (const x of CX) {
    for (const [z0, z1, n] of [[-HALF, HALF, 96], [-FRONT - 1.5, -HALF, 40], [HALF, FRONT + 1.5, 40]]) { const pts: T.Vector3[] = []; for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n; pts.push(V(x, cableY(z), z)); } put('c', M.cable, new T.TubeGeometry(new T.CatmullRomCurve3(pts), n, 0.2, high && !p.far ? 14 : 8, false)); }
    const drop = (z: number) => { const y = cableY(z), b = DECK + chord(x); if (y - b < 1.5) return; hang.push(rod(V(x, b, z), V(x, y - 0.2, z))); if (!p.far) { const g = cableY(z + 0.2) - cableY(z - 0.2); bands.push(rod(V(x, y - g / 2, z - 0.2), V(x, y + g / 2, z + 0.2))); } };
    const n = Math.floor((HALF - TD / 2 - 4) * 2 / PANEL); for (let i = 0; i <= n; i++) drop((i - n / 2) * PANEL);
    for (let z = HALF + TD / 2 + 4; z < FRONT; z += PANEL) { drop(z); drop(-z); }
  }
  many(new T.CylinderGeometry(p.far ? 0.07 : 0.05, p.far ? 0.07 : 0.05, 1, 5), M.rope, hang, !p.far);
  if (bands.length) many(new T.CylinderGeometry(0.255, 0.255, 1, 12), M.steel, bands, true);
  const stays: T.Matrix4[] = [];
  for (const tz of [-HALF, HALF]) for (const x of CX) for (const d of [-1, 1]) for (let i = 0; i < 22; i++) stays.push(rod(V(x, 82.4 - i * 0.07, tz + d * (TD / 2 + 0.9)), V(x, DECK + chord(x), tz + d * ((Math.abs(x) > 8 ? 12 : 15) + i * 6.2))));
  many(new T.CylinderGeometry(p.far ? 0.045 : 0.028, p.far ? 0.045 : 0.028, 1, 5), M.rope, stays, false);

  /* deck, roadways, trusses */
  const run = (m: T.MeshStandardMaterial, x: number, y: number, w: number, h: number, z0 = -FRONT, z1 = FRONT, cast = true) => { const n = Math.ceil((z1 - z0) / 260), l = (z1 - z0) / n; for (let i = 0; i < n; i++) box('d' + i, m, w, h, l, x, DECK + y, z0 + l * (i + 0.5), cast); };
  run(M.slab, 0, -FLOOR / 2, 25.9, FLOOR, -END, END); run(M.road, 0, 0.015, 24.7, 0.03, -END, END, false);
  for (const s of [-1, 1]) {
    run(M.truss, s * OUT, OUT_TOP, 0.6, 0.6); run(M.truss, s * OUT, 0.35 - FLOOR, 0.7, 0.7); run(M.truss, s * OUT, 0.15, 0.4, 0.5); run(M.rail, s * (OUT - 0.4), 1.1, 0.12, 0.12); run(M.truss, s * IN, IN_TOP, 0.45, 0.5); run(M.truss, s * IN, 0.35 - FLOOR, 0.5, 0.7);
    run(M.stone, s * 12.65, 0.6, 0.6, 1.2, ANCH, END); run(M.stone, s * 12.65, 0.6, 0.6, 1.2, -END, -ANCH);
  }
  run(M.dark, 6, 0.45, 0.3, 0.9); run(M.rail, 6, 0.95, 0.08, 0.1);
  const posts: T.Matrix4[] = [], braces: T.Matrix4[] = [], beams: T.Matrix4[] = [], inTower = (a: number, b: number) => [-HALF, HALF].some((t) => b > t - TD / 2 - 0.5 && a < t + TD / 2 + 0.5), nP = Math.floor(2 * FRONT / PANEL);
  for (let i = 0; i <= nP; i++) {
    const z = -FRONT + i * PANEL, z2 = z + 2 * PANEL; if (inTower(z, z)) continue; if (!p.far) beams.push(new T.Matrix4().makeTranslation(0, DECK + PROM - 0.9, z));
    for (const x of [-OUT, -IN, IN, OUT]) { const y0 = DECK - FLOOR, y1 = DECK + chord(x); posts.push(new T.Matrix4().compose(V(x, (y0 + y1) / 2, z), one, V(1, y1 - y0, 1))); if (z2 > FRONT || inTower(z, z2)) continue; braces.push(rod(V(x, y0, z), V(x, y1, z2)), rod(V(x, y1, z), V(x, y0, z2))); }
  }
  many(new T.BoxGeometry(0.34, 1, 0.34), M.truss, posts, !p.far); many(new T.BoxGeometry(0.2, 1, 0.2), M.truss, braces, !p.far); if (beams.length) many(new T.BoxGeometry(2 * IN, 0.45, 0.3), M.truss, beams, false);
  /* the promenade, and the landings that carry it round the middle leg through both arches */
  run(M.wood, 0, PROM, 5.5, 0.35, -END, END); run(M.truss, 0, PROM - 0.45, 5.9, 0.5, -END, END);
  const L = TD / 2 + 6, posts2: T.Matrix4[] = [], bits = [[-END, -HALF - L], [-HALF + L, HALF - L], [HALF + L, END]];
  for (const tz of [-HALF, HALF]) {
    box('l' + tz, M.wood, 13.2, 0.36, 2 * L, 0, DECK + PROM, tz); for (const x of [-6.4, 6.4]) box('l' + tz, M.truss, 0.35, 0.55, 2 * L, x, DECK + PROM - 0.45, tz); for (let z = -L; z <= L + 0.01; z += 2 * L / 6) box('l' + tz, M.truss, 13.1, 0.4, 0.3, 0, DECK + PROM - 0.4, tz + z);
    for (const s of [-1, 1]) { for (const y of [0.72, 1.27]) { box('l' + tz, M.rail, 0.1, 0.1, 2 * L, s * 6.5, DECK + PROM + y, tz); for (const e of [-1, 1]) box('l' + tz, M.rail, 3.8, 0.1, 0.1, s * 4.6, DECK + PROM + y, tz + e * L); } for (let z = -L; z <= L + 0.01; z += 2 * L / 11) posts2.push(new T.Matrix4().makeTranslation(s * 6.5, DECK + PROM + 0.72, tz + z)); for (const e of [-1, 1]) for (const x of [2.7, 4, 5.3]) posts2.push(new T.Matrix4().makeTranslation(s * x, DECK + PROM + 0.72, tz + e * L)); }
  }
  for (const [z0, z1] of bits) for (const s of [-1, 1]) { run(M.rail, s * 2.7, PROM + 1.25, 0.12, 0.12, z0, z1); run(M.rail, s * 2.7, PROM + 0.7, 0.08, 0.08, z0, z1); if (!p.far) for (let z = z0 + 1.3; z < z1; z += 2.6) posts2.push(new T.Matrix4().makeTranslation(s * 2.7, DECK + PROM + 0.72, z)); }
  many(new T.BoxGeometry(0.08, 1.1, 0.08), M.rail, posts2, !p.far);
  for (const b of parts.values()) { const g = b.g.length > 1 ? mergeGeometries(b.g)! : b.g[0]; if (b.g.length > 1) b.g.forEach((q) => q.dispose()); const o = new T.Mesh(g, b.m); o.castShadow = b.cast && high; o.receiveShadow = high; group.add(o); }
  group.name = 'brooklynBridge'; k.add(group);
  return { group, skin: M, at: (x: number, y: number, z: number) => group.localToWorld(new T.Vector3(x, y, z)) };
}
