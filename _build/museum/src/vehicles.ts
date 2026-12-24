/* Every road vehicle in the museum (round 9, 2026-12-23).
   A room draws a plain stand in and says what it is: `vehicle(o)` on a group, a mesh or an instanced fleet, or `parkCars(k, spots)`
   for cars that never move. Half a second in, the kit calls swapVehicles once: every stand in hides and a real car takes its path.
   The models are MLow's own five cab types (Tripo from his street photos), made whole again: one closed skin, flat glass,
   modelled wheels, and separate paint, glass, lamp, tyre, trim and metal (assets/museum/vehicles_r9/SOURCES.txt). The cabs keep his
   livery and his toppers; the private cars are the same bodies without the cab lettering, painted in the colours of New York traffic.
   One pool per model for the whole room, three levels of detail, packed each frame, so a street costs less than the old fleet did. */
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Kit } from './kit';

export const CAB = 0xf3b81c;
type Kind = 'suv' | 'sedan' | 'cross' | 'van' | 'mini';
type Big = 'bus' | 'truck' | 'engine' | 'tractor' | 'loader' | 'truck50' | 'old29' | 'old50' | 'old73';
export type VehicleTag = {
  /* other objects that ride with the stand in (wheels, glass, lamps) and hide with it */
  riders?: (T.Object3D | undefined | null)[];
  /* what it is, when the box cannot say: a cab, a private car, a delivery van, a box truck, a city bus, a fire engine, a highway
     tractor, a wheel loader */
  as?: 'cab' | 'car' | 'van' | 'truck' | 'bus' | 'engine' | 'tractor' | 'loader';
  /* its nose is where the stand in points (+z, or +x for one drawn along x) even while it backs up */
  nose?: boolean;
  /* false: leave it at the height its room holds it (a car on a lift) */
  ground?: boolean;
};
export function vehicle<O extends T.Object3D>(o: O, p: VehicleTag = {}): O { o.userData.vehicle = p; return o; }
/* cars at the kerb: x, height of the road, z, heading (0 looks down +z), paint; CAB makes a taxi */
export type Spot = [number, number, number, number, number, VehicleTag['as']?];
export function parkCars(k: Kit, spots: Spot[]) { ((k.scene.userData.parkedCars ??= []) as Spot[]).push(...spots); }

const LEN: Record<Kind | Big, number> = { suv: 4.6, sedan: 4.88, cross: 4.6, van: 4.4, mini: 5.17, bus: 12.2, truck: 7.2, engine: 9.8, tractor: 6.5, loader: 5.6, truck50: 6, old29: 3.9, old50: 5.1, old73: 5.6 };
/* a room set in a dated year says so (`k.scene.userData.era = '1929'`): its street then carries the cars of that year, no cab livery and no
   toppers. The colours are what those years sold. */
export type Era = '1929' | '1950' | '1973';
const ERA: Record<Era, { kind: Big; coats: number[] }> = {
  '1929': { kind: 'old29', coats: [0x111214, 0x15231c, 0x111214, 0x2c1114, 0x161d30, 0x3a3226, 0x111214] },
  '1950': { kind: 'old50', coats: [0x111214, 0x1f332c, 0x6f7a78, 0x35131a, 0x111214, 0xb9b09a, 0x1c2740] },
  '1973': { kind: 'old73', coats: [0x5c4a30, 0xb8ad92, 0x2c3f33, 0x7a2f1f, 0x24364f, 0xd2cec2, 0x3a2a20] },
};
const WORK = new Set<string>(['bus', 'truck', 'engine', 'tractor', 'loader', 'truck50']), TINTED = new Set<string>(['truck', 'tractor', 'truck50', 'old29', 'old50', 'old73']);
/* width of the shade under each, and how far its middle sits from the model's origin */
const GIRTH: Partial<Record<Kind | Big, number>> = { bus: 2.55, truck: 2.3, engine: 2.5, tractor: 2.45, loader: 2.6, truck50: 2.05, old29: 1.65, old73: 1.95 }, MIDDLE: Partial<Record<Kind | Big, number>> = { tractor: -1.12, loader: -0.35 };
const CABS: Kind[] = ['suv', 'cross', 'van', 'mini', 'sedan'];
const PRIVATE: Kind[] = ['sedan', 'suv', 'cross', 'sedan', 'suv', 'mini', 'cross'];
const COACH: Partial<Record<Kind | Big, 1>> = { suv: 1, sedan: 1, cross: 1, van: 1, mini: 1 };   // the kinds that come as a cab or a private car
const NEAR = 24, FAR = 85;

/* ---------- models ---------- */
type Model = { key: string; near: T.BufferGeometry; far: T.BufferGeometry; tiny: T.BufferGeometry; map: T.Texture; orm: T.Texture; panes: T.Matrix4[] | null; roof: { y: number; z: number; len: number } };
/* round 10: near to, the reflections in a car's windows still rippled, because each corner of the skin leans its own way. A pane is one gentle curve: the
   windscreen, the back window and the side glass each get the smooth curve that fits their corners best, and the shader reads that instead. */
function fitPanes(g: T.BufferGeometry, orm: T.Texture): T.Matrix4[] | null {
  const im = orm.image as CanvasImageSource & { width: number; height: number } | undefined; if (!im || typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x2 = c.getContext('2d', { willReadFrequently: true }); if (!x2) return null; x2.drawImage(im, 0, 0, 256, 256);
  const px = x2.getImageData(0, 0, 256, 256).data, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, out: T.Matrix4[] = [];
  for (const side of [0, 1, 2]) {
    const A = Array.from({ length: 4 }, () => new Float64Array(7)); let n = 0;
    for (let i = 0; i < P.count; i++) {
      const u = Math.min(255, Math.floor(U.getX(i) * 256)), v = Math.min(255, Math.floor(U.getY(i) * 256)), q = (v * 256 + u) * 4; if (px[q] < 112 || px[q] > 170 || px[q + 1] > 26 || px[q + 2] > 30) continue;
      const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), sx = P.getX(i) < 0 ? -1 : 1, s = Math.abs(nx) > Math.abs(nz) ? 0 : nz > 0 ? 1 : 2; if (s !== side || ny > 0.95) continue;
      const b = side ? [1, P.getX(i), P.getY(i), P.getZ(i)] : [1, P.getX(i) * sx, P.getY(i), P.getZ(i)], r = side ? [nx, ny, nz] : [nx * sx, ny, nz]; n++;
      for (let a = 0; a < 4; a++) { for (let k = 0; k < 4; k++) A[a][k] += b[a] * b[k]; for (let k = 0; k < 3; k++) A[a][4 + k] += b[a] * r[k]; }
    }
    if (n < 24) return null;
    for (let a = 0; a < 4; a++) A[a][a] += a ? n * 0.02 : 1e-6;   // lean toward a flat pane where the corners say little
    for (let a = 0; a < 4; a++) { let p = a; for (let r = a + 1; r < 4; r++) if (Math.abs(A[r][a]) > Math.abs(A[p][a])) p = r; [A[a], A[p]] = [A[p], A[a]]; for (let r = 0; r < 4; r++) if (r !== a) { const f = A[r][a] / A[a][a]; for (let k = a; k < 7; k++) A[r][k] -= f * A[a][k]; } }
    const w = (r: number, k: number) => A[r][4 + k] / A[r][r];
    out.push(new T.Matrix4().set(w(1, 0), w(2, 0), w(3, 0), w(0, 0), w(1, 1), w(2, 1), w(3, 1), w(0, 1), w(1, 2), w(2, 2), w(3, 2), w(0, 2), 0, 0, 0, 1));
  }
  return out;
}
const loader = new GLTFLoader(), models = new Map<string, Promise<Model | null>>();
function model(key: string): Promise<Model | null> {
  let p = models.get(key);
  if (!p) {
    p = new Promise((res) => loader.load(`assets/museum/vehicles_r9/${key}.glb`, (g) => {
      const at = (n: string) => (g.scene.getObjectByName(n) as T.Mesh);
      const near = at('near'), m = near.material as T.MeshStandardMaterial;
      m.map!.anisotropy = 8;
      /* the middle of the roof, for the ad frame: the high points near the centre line, an aerial left out */
      const a = near.geometry.attributes.position, ys: [number, number][] = [];
      let top = 0; for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i)) < 0.35 && a.getY(i) > top) top = a.getY(i);
      for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i)) < 0.35 && a.getY(i) > top - 0.3) ys.push([a.getY(i), a.getZ(i)]);
      ys.sort((p1, p2) => p1[0] - p2[0]);
      const y = ys[Math.floor(ys.length * 0.9)][0], on = ys.filter((q) => q[0] > y - 0.1).map((q) => q[1]).sort((p1, p2) => p1 - p2);
      const z0 = on[Math.floor(on.length * 0.05)], z1 = on[Math.floor(on.length * 0.95)];
      res({ key, near: near.geometry, far: at('far').geometry, tiny: at('tiny').geometry, map: m.map!, orm: m.roughnessMap!, panes: COACH[key.split('_')[1] as Kind] ? fitPanes(near.geometry, m.roughnessMap!) : null, roof: { y, z: (z0 + z1) / 2, len: z1 - z0 } });
    }, undefined, () => res(null)));
    models.set(key, p);
  }
  return p;
}
/* the paint takes the car's own colour where the finish map says paint; lamps burn on moving cars after dark */
const uNight = { value: 0 };
function finishOf(m: Model, tinted: boolean, high: boolean) {
  const p = { map: m.map, roughnessMap: m.orm, metalnessMap: m.orm, metalness: 0, roughness: 1 };
  const mat = high ? new T.MeshPhysicalMaterial({ ...p, clearcoat: 1, clearcoatRoughness: 0.05, clearcoatMap: m.orm }) : new T.MeshStandardMaterial(p);
  mat.envMapIntensity = 1.15;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNightV = uNight; const flat = high && !!m.panes; if (flat) sh.uniforms.uPane = { value: m.panes };
    sh.vertexShader = 'attribute float aLit;\nvarying float vLit;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLit = aLit;');
    sh.fragmentShader = 'uniform float uNightV;\nvarying float vLit;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', tinted ? `
  { float pm = smoothstep( .64, .78, texture2D( roughnessMap, vRoughnessMapUv ).r ); diffuseColor.rgb *= mix( vec3( 1. ), vColor.rgb * 1.26, pm ); }` : '')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = texture2D( metalnessMap, vMetalnessMapUv ).b;')
      .replace('#include <emissivemap_fragment>', `
  { vec3 tx = texture2D( map, vMapUv ).rgb; vec3 fo = texture2D( roughnessMap, vRoughnessMapUv ).rgb;
    float lens = step( .42, fo.r ) * step( fo.r, .66 ) * step( .06, fo.g ) * step( fo.g, .2 );
    float red = lens * smoothstep( .12, .3, tx.r - tx.g * 2. ), wht = lens * smoothstep( .05, .2, tx.b ) * ( 1. - red );
    totalEmissiveRadiance += ( vec3( 1.9, .06, .03 ) * red + vec3( 3.4, 3.2, 2.8 ) * wht ) * vLit * ( .06 + uNightV ); }`);
    if (flat) {
      sh.vertexShader = 'varying vec3 vCarP; flat varying mat3 vCarN;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vCarP = position; { mat3 cr = mat3( modelViewMatrix );
#ifdef USE_INSTANCING
  cr = cr * mat3( instanceMatrix );
#endif
  vCarN = cr; }`);
      sh.fragmentShader = 'varying vec3 vCarP; flat varying mat3 vCarN; uniform mat4 uPane[ 3 ];\n' + sh.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
  { vec3 go = texture2D( roughnessMap, vRoughnessMapUv ).rgb; float pane = smoothstep( .44, .5, go.r ) * ( 1. - smoothstep( .62, .68, go.r ) ) * ( 1. - smoothstep( .08, .12, go.g ) );
    vec3 on = transpose( vCarN ) * normal; float sx = vCarP.x < 0. ? -1. : 1.; vec3 pn = abs( on.x ) > abs( on.z ) ? ( uPane[ 0 ] * vec4( vCarP.x * sx, vCarP.yz, 1. ) ).xyz * vec3( sx, 1., 1. ) : ( uPane[ on.z > 0. ? 1 : 2 ] * vec4( vCarP, 1. ) ).xyz;
    normal = normalize( mix( normal, normalize( vCarN * pn ), pane ) ); nonPerturbedNormal = normal; }`);
    }
  };
  mat.customProgramCacheKey = () => 'vehicle10' + (tinted ? 'T' : 'C') + (high ? 'H' : 'L') + (high && m.panes ? 'P' : '');
  return mat;
}

/* ---------- toppers: MLow's screens on the cab roofs ---------- */
const SLOTS = 12;
const slotAt = (i: number): [number, number] => [(i % 2) * 0.5, 1 - (Math.floor(i / 2) + 1) / 6];
const pickScreen = (h: number) => (h % 5 < 2 ? 0 : 1 + (h % (SLOTS - 1)));   // slot 0 the MLOW mark, the rest his paintings
let screens: T.MeshBasicMaterial | null = null;
function screenMaterial(shared: (t: T.Texture) => void) {
  if (screens) return screens;
  const tex = new T.TextureLoader().load('assets/museum/taxi/screens.jpg');
  tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; shared(tex);
  const m = new T.MeshBasicMaterial({ map: tex, toneMapped: false });
  m.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute vec2 aSlot;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n  vMapUv = vec2(uv.x * 0.5 + aSlot.x, uv.y / 6.0 + aSlot.y);'); };
  m.customProgramCacheKey = () => 'topperscreen';
  return (screens = m);
}
const TH = 0.38, TT = 0.18;
function frameGeometry() {
  const b = new T.BoxGeometry(TT, TH, 1).translate(0, 0.1 + TH / 2, 0), l = [-0.3, 0.3].map((z) => new T.BoxGeometry(0.5, 0.1, 0.05).translate(0, 0.05, z));
  return mergeGeometries([b, ...l])!;
}
function screenGeometry() {
  return mergeGeometries([-1, 1].map((s) => new T.PlaneGeometry(0.95, TH * 0.86).rotateY((s * Math.PI) / 2).translate(s * (TT / 2 + 0.004), 0.1 + TH / 2, 0)))!;
}

/* ---------- the shade under a car: soft beneath the body, dark where each tyre meets the road ---------- */
let shadeTex: T.CanvasTexture | null = null;
function shadeTexture() {
  if (shadeTex) return shadeTex;
  const W = 128, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!, im = g.createImageData(W, H);
  const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    /* the card is 1.36 cars wide and 1.18 long; u and v run 1 at the body's own edge */
    const u = Math.abs(((i + 0.5) / W) * 2 - 1) * 1.36, v = Math.abs(((j + 0.5) / H) * 2 - 1) * 1.18;
    const body = (1 - ss(0.62, 1.3, u)) * (1 - ss(0.8, 1.15, v)) * 0.8;
    const du = (u - 0.84) / 0.24, dv = (v - 0.6) / 0.12, tyre = Math.exp(-(du * du + dv * dv)) * 0.95;
    im.data[(j * W + i) * 4 + 3] = Math.round(255 * (1 - (1 - body) * (1 - tyre)) * (1 - ss(1.2, 1.36, u)) * (1 - ss(1.08, 1.18, v)));
  }
  g.putImageData(im, 0, 0);
  shadeTex = new T.CanvasTexture(c); shadeTex.generateMipmaps = true;
  return shadeTex;
}

/* ---------- colours ---------- */
/* what drives in New York: white, black, greys, silver, a dark blue, now and then a dark red. A room's bright green or gold box
   becomes the quiet colour nearest its lightness; blues and reds keep their family */
const COAT: Record<string, number> = { white: 0xe9eaea, silver: 0xaeb3b8, grey: 0x5b6067, slate: 0x33383e, black: 0x101114, blue: 0x16233f, red: 0x5c1015 };
function coat(c: T.Color, h: number) {
  const s = { h: 0, s: 0, l: 0 }; c.clone().getHSL(s, T.SRGBColorSpace);
  if (s.s > 0.25 && s.h > 0.5 && s.h < 0.72 && s.l < 0.6) return COAT.blue;
  if (s.s > 0.35 && (s.h < 0.04 || s.h > 0.94) && s.l < 0.6) return h % 3 ? COAT.red : COAT.black;
  return s.l > 0.8 ? COAT.white : s.l > 0.55 ? (h % 2 ? COAT.silver : COAT.white) : s.l > 0.33 ? (h % 2 ? COAT.grey : COAT.silver) : s.l > 0.17 ? (h % 2 ? COAT.slate : COAT.grey) : COAT.black;
}
export function isCabYellow(c: T.Color) {
  const h = { h: 0, s: 0, l: 0 }; c.clone().getHSL(h, T.SRGBColorSpace);
  return h.h > 0.1 && h.h < 0.17 && h.s > 0.55 && h.l > 0.3 && h.l < 0.7;
}
const mix = (a: number, b: number) => { let h = Math.imul(a + 0x9e37, 0x85ebca6b) ^ Math.imul(b + 0x51ed, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return (h ^ (h >>> 15)) >>> 0; };

/* ---------- finding the stand ins ---------- */
/* a car sized box in the world: 3 to 6.5 m by 1.2 to 2.7, under 2.5 high */
function carLike(s: T.Vector3) { const L = Math.max(s.x, s.z), W = Math.min(s.x, s.z); return L > 3 && L < 6.5 && W > 1.2 && W < 2.7 && s.y > 0.4 && s.y < 2.5; }
const colorOf = (m: T.Material | T.Material[] | undefined) => { const q = (Array.isArray(m) ? m[0] : m) as T.MeshStandardMaterial | undefined; return q?.color ?? null; };
type Src = { o: T.Object3D; im?: T.InstancedMesh; tag: VehicleTag };
type Car = {
  src?: T.Object3D; at: number;                  // its stand in, and which one of a fleet
  read: (into: T.Matrix4) => boolean;            // the stand in's world matrix now; false while its room hides it
  c: T.Vector3; along: boolean; len: number;     // the box's own frame: middle of its underside, whether it lies along x, its length
  cab: boolean; paint: number; h: number; kind: Kind | Big; pool: number; tag: VehicleTag;
  start: T.Vector3; parked: boolean; seen: boolean; sign: number; prev: T.Vector3; drop: number;
  side: number; yaw: number;                     // a parked car: how far it moves over to its kerb, and how far off straight it stands
  m: T.Matrix4; was: T.Matrix4; band: number; slot: number; move: number;
};
/* called as the room is batched: tagged stand ins must stay out of the static merge, and where they stand now tells a parked
   car from a moving one half a second later */
export function readyVehicles(k: Kit) {
  const mine = new Set<T.Object3D>();
  k.scene.traverse((o) => { if (o.userData.vehicle || o.userData.car) { mine.add(o); for (const r of (o.userData.vehicle as VehicleTag | undefined)?.riders ?? []) if (r) mine.add(r); } });
  if (!mine.size) return;
  k.scene.updateMatrixWorld(true);
  const m = new T.Matrix4();
  mine.forEach((o) => { o.userData.vehicleAt = o instanceof T.InstancedMesh ? Array.from({ length: o.count }, (_, i) => { o.getMatrixAt(i, m); return m.premultiply(o.matrixWorld).toArray(); }) : [o.matrixWorld.toArray()]; });
  mine.forEach((o) => k.dynamic.add(o));
  const keep = k.objects.filter((o) => !mine.has(o)); k.objects.length = 0; k.objects.push(...keep);
}
function collect(k: Kit) {
  const out: Src[] = [], taken = new Set<T.Object3D>(), box = new T.Box3(), size = new T.Vector3(), m = new T.Matrix4(), c = new T.Color(), loose: T.InstancedMesh[] = [];
  k.scene.traverse((o) => {
    if (o.userData.vehicle) { out.push({ o, im: o instanceof T.InstancedMesh ? o : undefined, tag: o.userData.vehicle as VehicleTag }); o.traverse((q) => taken.add(q)); }
  });
  for (const s of out) for (const r of s.tag.riders ?? []) r?.traverse((q) => taken.add(q));
  /* rooms that only ever drew a cab yellow box (or the older `car` flag) are still found by colour and size */
  k.scene.traverse((o) => {
    if (taken.has(o) || o.userData.cab || !(o instanceof T.Mesh)) return;
    const col = colorOf(o.material); if (!col) return;
    if (o instanceof T.InstancedMesh) {
      if (o.userData.leaf !== undefined) return;
      loose.push(o);
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      let hit = false;
      for (let i = 0; i < o.count && !hit; i++) {
        c.copy(col); if (o.instanceColor) { const ic = new T.Color(); o.getColorAt(i, ic); c.multiply(ic); }
        if (!o.userData.car && !isCabYellow(c)) continue;
        o.getMatrixAt(i, m); hit = carLike(box.copy(o.geometry.boundingBox!).applyMatrix4(m).applyMatrix4(o.matrixWorld).getSize(size));
      }
      if (hit) { out.push({ o, im: o, tag: {} }); taken.add(o); }
      return;
    }
    if (!isCabYellow(col) && !o.userData.car) return;
    const g = o.parent && o.parent !== k.scene && o.parent.type === 'Group' ? o.parent : o;
    if (taken.has(g) || !carLike(box.setFromObject(g).getSize(size))) return;
    out.push({ o: g, tag: {} }); g.traverse((q) => taken.add(q));
  });
  /* what rides with an untagged fleet: any other fleet of the same parent with one or more pieces per car, standing with the first car */
  const a = new T.Vector3(), b = new T.Vector3();
  for (const s of out) if (s.im && !s.tag.nose) {
    s.im.getMatrixAt(0, m); a.setFromMatrixPosition(m);
    const more = loose.filter((q) => { if (taken.has(q) || q.parent !== s.im!.parent || q.count % s.im!.count || q.count / s.im!.count > 4) return false; q.getMatrixAt(0, m); return b.setFromMatrixPosition(m).distanceTo(a) < 2.5; });
    more.forEach((q) => taken.add(q)); s.tag = { ...s.tag, riders: [...(s.tag.riders ?? []), ...more] };
  }
  return out;
}
/* the road under a point: the highest flat surface from a metre under the stand in to a hand above its underside */
function roadUnder(k: Kit, skip: Set<T.Object3D>) {
  const box = new T.Box3(), list: { o: T.Mesh; b: T.Box3 }[] = [];
  k.scene.traverseVisible((o) => {
    if (!(o instanceof T.Mesh) || o instanceof T.InstancedMesh || o instanceof T.SkinnedMesh || skip.has(o) || o.userData.cast || o.userData.cab) return;
    const mt = (Array.isArray(o.material) ? o.material[0] : o.material) as T.Material | undefined; if (!mt || !mt.visible || (mt.transparent && !mt.depthWrite)) return;
    if (!o.geometry.attributes.position) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    list.push({ o, b: box.clone().copy(o.geometry.boundingBox!).applyMatrix4(o.matrixWorld) });
  });
  const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), from = new T.Vector3(), n = new T.Vector3(), nm = new T.Matrix3();
  return (x: number, y: number, z: number): number | null => {
    const near = list.filter(({ b }) => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.min.y < y + 0.36 && b.max.y > y - 1.1).map((q) => q.o);
    if (!near.length) return null;
    ray.set(from.set(x, y + 0.36, z), down); ray.far = 1.46; ray.near = 0;
    for (const h of ray.intersectObjects(near, false)) { if (!h.face) continue; n.copy(h.face.normal).applyMatrix3(nm.getNormalMatrix(h.object.matrixWorld)); if (Math.abs(n.y) > 0.9) return h.point.y; }
    return null;
  };
}

/* ---------- the swap ---------- */
type Pool = { model: Model; tinted: boolean; cars: Car[]; im: T.InstancedMesh[]; lit: T.InstancedBufferAttribute[]; order: string[] };
export async function swapVehicles(k: Kit, shared: (t: T.Texture) => void) {
  const scene = k.scene, high = k.o.quality === 'high', phone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  scene.updateMatrixWorld(true);
  const srcs = collect(k), spots = (scene.userData.parkedCars ?? []) as Spot[];
  if (!srcs.length && !spots.length) return;
  const era = ERA[scene.userData.era as Era] as (typeof ERA)[Era] | undefined;
  const cars: Car[] = [], hidden = new Set<T.Object3D>(), undo: T.Object3D[] = [];
  const add = (p: Pick<Car, 'src' | 'at' | 'read' | 'c' | 'along' | 'len' | 'cab' | 'h' | 'tag' | 'parked'>, col: T.Color) => {
    const last = cars[cars.length - 1], as = p.tag.as, bag = p.cab ? CABS : PRIVATE;
    let kind: Kind | Big = as && WORK.has(as) ? (era && as === 'truck' ? 'truck50' : (as as Big)) : era ? era.kind : as === 'van' ? 'van' : bag[p.h % bag.length];
    const own = as === 'truck' || as === 'tractor';
    if (last && last.kind === kind && last.cab === p.cab && !as && !era) kind = bag[(bag.indexOf(kind as Kind) + 1 + (p.h >>> 8) % 2) % bag.length];   // never the same car twice in a row
    cars.push({ ...p, kind, pool: -1, cab: p.cab && !era, paint: own ? col.getHex() : era ? (p.cab ? 0xe0a21c : era.coats[(p.h >>> 4) % era.coats.length]) : as === 'van' ? COAT.white : coat(col, p.h >>> 4), start: new T.Vector3(), seen: false, sign: 1, prev: new T.Vector3(), drop: 0, side: 0, yaw: 0, m: new T.Matrix4(), was: new T.Matrix4(), band: -1, slot: -1, move: 0 });
  };
  const shown = (o: T.Object3D | null) => { for (let p = o; p; p = p.parent) if (!p.visible && !hidden.has(p)) return false; return true; };
  srcs.forEach((s, si) => {
    const o = s.o, w = new T.Vector3().setFromMatrixPosition(o.matrixWorld), seed = mix(Math.round(w.x * 7), Math.round(w.z * 7) + si * 131);
    if (s.im) {
      const im = s.im, g = im.geometry; if (!g.boundingBox) g.computeBoundingBox();
      const b = g.boundingBox!, sz = b.getSize(new T.Vector3()), base = colorOf(im.material) ?? new T.Color(1, 1, 1), M0 = new T.Matrix4(), S0 = new T.Vector3();
      for (let i = 0; i < im.count; i++) {
        const c = base.clone(); if (im.instanceColor) { const ic = new T.Color(); im.getColorAt(i, ic); c.multiply(ic); }
        im.getMatrixAt(i, M0); S0.setFromMatrixScale(M0.premultiply(im.matrixWorld));
        const X = sz.x * S0.x, Z = sz.z * S0.z;
        add({ src: im, at: i, read: (into) => { im.getMatrixAt(i, into); if (Math.abs(into.determinant()) < 1e-9 || !shown(im)) return false; into.premultiply(im.matrixWorld); return true; }, c: new T.Vector3((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2), along: X > Z, len: Math.max(X, Z), cab: s.tag.as ? s.tag.as === 'cab' : isCabYellow(c), h: mix(seed, i), tag: s.tag, parked: false }, c);
      }
    } else {
      const inv = new T.Matrix4().copy(o.matrixWorld).invert(), b = new T.Box3(), one = new T.Box3(), M = new T.Matrix4(); let col: T.Color | null = null, vol = 0;
      o.traverse((q) => {
        if (!(q instanceof T.Mesh)) return;
        if (!q.geometry.boundingBox) q.geometry.computeBoundingBox();
        one.copy(q.geometry.boundingBox!).applyMatrix4(M.multiplyMatrices(inv, q.matrixWorld)); b.union(one);
        const v = one.getSize(new T.Vector3()), n = v.x * v.y * v.z, qc = colorOf(q.material); if (qc && n > vol) { vol = n; col = qc; }   // the biggest part carries the paint
      });
      const sz = b.getSize(new T.Vector3()), c = (col ?? new T.Color(0x202226)) as T.Color;
      add({ src: o, at: 0, read: (into) => { if (!shown(o)) return false; into.copy(o.matrixWorld); return true; }, c: new T.Vector3((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2), along: sz.x > sz.z, len: Math.max(sz.x, sz.z), cab: s.tag.as ? s.tag.as === 'cab' : isCabYellow(c), h: seed, tag: s.tag, parked: false }, c);
    }
    for (const r of [o, ...(s.tag.riders ?? [])]) r?.traverse((q) => { if (q instanceof T.Mesh && q.visible) { hidden.add(q); undo.push(q); } });
  });
  spots.forEach(([x, y, z, ry, paint, as], i) => {
    const h = mix(Math.round(x * 13), Math.round(z * 13) + i), c = new T.Color(paint);
    /* nobody parks dead straight */
    const big = as && WORK.has(as) ? 0 : 1, M = new T.Matrix4().makeRotationY(ry + big * (((h >>> 6) % 100) / 100 - 0.5) * 0.05).setPosition(x + big * (((h >>> 13) % 100) / 100 - 0.5) * 0.1, y, z + big * (((h >>> 20) % 100) / 100 - 0.5) * 0.1);
    add({ at: 0, read: (into) => { into.copy(M); return true; }, c: new T.Vector3(), along: false, len: big ? 4.6 : LEN[as as Big], cab: as ? as === 'cab' : paint === CAB || isCabYellow(c), h, tag: { as }, parked: true }, c);
  });
  /* the stand in hides before its car has loaded, so no box ever waits in the street; it comes back if the model never arrives */
  undo.forEach((q) => { q.visible = false; });
  const keys = cars.map((c) => (!(c.kind in COACH) ? c.kind : `${c.cab ? 'cab' : 'car'}_${c.kind}`));
  const names = [...new Set(keys)], got = await Promise.all(names.map(model));
  if (!k.live) return;
  if (got.every((g) => !g)) { undo.forEach((q) => { q.visible = true; }); return; }
  got.forEach((g) => { if (g) { shared(g.map); shared(g.orm); } });
  const spare = got.find((g) => g)!;
  const pools: Pool[] = names.map((n, i) => ({ model: got[i] ?? spare, tinted: n.startsWith('car') || TINTED.has(n), cars: [], im: [], lit: [], order: ['', '', ''] }));
  cars.forEach((c, i) => { c.pool = names.indexOf(keys[i]); pools[c.pool].cars.push(c); });

  /* where the wheels go: ask the road under each car; a fleet shares one answer so it never bobs */
  scene.updateMatrixWorld(true);
  const stood = (c: Car) => { const a = c.src?.userData.vehicleAt as number[][] | undefined; if (!a) return !c.src; const w = a[c.at]; if (!w) return false; const e = M.elements; return Math.hypot(e[12] - w[12], e[13] - w[13], e[14] - w[14]) < 1e-4; };
  const road = roadUnder(k, new Set([...hidden])), M = new T.Matrix4(), P = new T.Vector3(), fleet = new Map<VehicleTag, { n: number; d: number[] }>();
  for (const c of cars) {
    if (!c.read(M)) continue;
    P.copy(c.c).applyMatrix4(M); c.start.copy(P);
    if (c.tag.ground === false) continue;
    const f = fleet.get(c.tag) ?? { n: 0, d: [] }; fleet.set(c.tag, f);
    if (f.n++ > 4) continue;
    const y = road(P.x, P.y, P.z); if (y !== null) { c.drop = y - P.y; f.d.push(c.drop); }
  }
  /* a car that has stood still since the room was built is parked: bring it in to 0.18 to 0.36 m off the kerb if there is one within
     reach on either side, a degree or so off straight */
  let asked = 0;
  for (const c of cars) {
    if (c.tag.ground === false || k.o.reduced || !c.read(M) || !stood(c)) continue;
    c.parked = true;
    if (c.src) c.yaw = (((c.h >>> 6) % 100) / 100 - 0.5) * 0.05;
    if (WORK.has(c.kind) || asked++ > 40) continue;   // a truck keeps its place: its room letters its side
    P.copy(c.c).applyMatrix4(M);
    const lx = M.elements[c.along ? 0 : 8], lz = M.elements[c.along ? 2 : 10], l = Math.hypot(lx, lz) || 1, fx = lx / l, fz = lz / l, half = 0.93, y0 = P.y + c.drop;
    const kerb = (s: number, along: number) => { for (let d = half - 0.4; d < half + 0.95; d += 0.05) { const y = road(P.x + fz * s * d + fx * along, P.y, P.z - fx * s * d + fz * along); if (y !== null && y - y0 > 0.06 && y - y0 < 0.3) return d; } return null; };
    for (const s of [1, -1]) {
      const a = kerb(s, -1.4), b = a === null ? null : kerb(s, 1.4); if (a === null || b === null || Math.abs(a - b) > 0.12) continue;
      c.side = s * (Math.min(a, b) - half - 0.18 - ((c.h >>> 13) % 100) / 100 * 0.18); break;
    }
  }
  for (const c of cars) { const f = fleet.get(c.tag); if (f && f.n > 1 && f.d.length) c.drop = f.d.slice().sort((a, b) => a - b)[Math.floor(f.d.length / 2)]; }

  const put = (o: T.InstancedMesh) => { o.frustumCulled = false; o.userData.cab = true; o.count = 0; scene.add(o); k.dynamic.add(o); return o; };
  const inst = (g: T.BufferGeometry, m: T.Material, n: number) => { const o = put(new T.InstancedMesh(g.clone(), m, n)); o.instanceMatrix.setUsage(T.DynamicDrawUsage); return o; };
  for (const p of pools) {
    const mat = finishOf(p.model, p.tinted, high), n = p.cars.length;
    for (const g of [p.model.near, p.model.far, p.model.tiny]) {
      const o = inst(g, mat, n); o.castShadow = false; o.receiveShadow = high; o.name = `vehicle_${p.model.key}`;
      const lit = new T.InstancedBufferAttribute(new Float32Array(n), 1); o.geometry.setAttribute('aLit', lit); p.lit.push(lit);
      if (p.tinted) o.setColorAt(0, new T.Color(1, 1, 1));
      p.im.push(o);
    }
  }
  const cabs = cars.filter((c) => c.cab).length;
  const frames = cabs ? inst(frameGeometry(), new T.MeshStandardMaterial({ color: 0x24272a, metalness: 0.5, roughness: 0.4 }), cabs) : null, faces = cabs ? inst(screenGeometry(), screenMaterial(shared), cabs) : null;
  const slot = new T.InstancedBufferAttribute(new Float32Array(Math.max(1, cabs) * 2), 2); if (faces && frames) { faces.geometry.setAttribute('aSlot', slot); frames.castShadow = faces.castShadow = false; }
  shared(shadeTexture());
  const shade = inst(new T.PlaneGeometry(1.36, 1.18).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x000000, map: shadeTexture(), transparent: true, opacity: 0.86, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), cars.length);
  shade.castShadow = false; shade.renderOrder = 1; shade.userData.noAO = true; shade.name = 'vehicle_shade';
  /* the sun's shadow of a car is thrown by its smallest body, drawn nowhere else: 650 triangles a car instead of 14,000 */
  const cast = high ? pools.map((p) => { const o = inst(p.model.tiny, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), p.cars.length); o.userData.cab = false; o.userData.keepShadow = true; o.userData.noAO = true; o.userData.noProbe = true; o.castShadow = true; o.name = 'vehicle_cast'; return o; }) : [];

  const cam = () => (window as unknown as { __museum?: { camera?: T.PerspectiveCamera } }).__museum?.camera;
  const nearR = high && !phone ? NEAR : 9, farR = high && !phone ? FAR : 34;
  const dir = new T.Vector3(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), sc = new T.Vector3(1, 1, 1), eye = new T.Vector3(), look = new T.Vector3(), loc = new T.Matrix4(), tmp = new T.Matrix4(), col = new T.Color();
  const flat = new T.Vector3(), lists: Car[][] = [[], [], []];
  let age = 0;
  const step = (_t = 0, dt = 0.016) => {
    age += dt;
    uNight.value = k.authoredNight && !k.o.dynamic ? 1 : Math.max(k.night, k.dusk * 0.7);
    for (const s of srcs) s.o.updateWorldMatrix(true, false);
    const cm = cam(); if (cm) { eye.setFromMatrixPosition(cm.matrixWorld); look.setFromMatrixColumn(cm.matrixWorld, 2).negate(); }
    const wide = cm ? Math.cos(Math.min(1.5, Math.atan(Math.tan(((cm.fov ?? 50) * Math.PI) / 360) * Math.hypot(1, cm.aspect ?? 1.8)) + 0.12)) : -1;
    for (const c of cars) {
      if (!c.read(M)) { c.band = -1; continue; }
      P.copy(c.c).applyMatrix4(M);
      dir.setFromMatrixColumn(M, c.along ? 0 : 2); dir.y = 0; dir.normalize();
      if (c.seen) { const dx = P.x - c.prev.x, dz = P.z - c.prev.z, d2 = dx * dx + dz * dz; if (d2 > 1e-6 && d2 < 9) { c.sign = c.tag.nose || dx * dir.x + dz * dir.z >= 0 ? 1 : -1; c.move = 1; } }
      c.prev.copy(P); c.seen = true; P.y += c.drop;
      if (c.side && c.parked) { P.x += dir.z * c.side; P.z -= dir.x * c.side; }
      const yaw = Math.atan2(dir.x * c.sign, dir.z * c.sign) + (c.parked ? c.yaw : 0);
      if (!c.move && !c.parked && age > 1) c.parked = true;
      else if (c.move && c.parked && c.tag.ground !== false) c.parked = false;
      if (c.tag.ground === false) c.parked = true;
      const r = c.len / (LEN[c.kind]); const s = WORK.has(c.kind) || (r > 0.7 && r < 1.45) ? 1 : r; sc.set(s, s, s);   // cars are their own real size; only a toy or a giant is scaled
      c.was.copy(c.m); c.m.compose(P, q.setFromAxisAngle(up, yaw), sc);
      flat.copy(P).sub(eye); const d = flat.length(), h = c.band < 0 ? 1 : 1.1;
      let band = !cm ? 1 : d < nearR * (c.band === 0 ? h : 1) ? 0 : d < farR * (c.band >= 0 && c.band < 2 ? h : 1) ? 1 : 2;
      const seenBy = !cm || d < 9 || flat.dot(look) > (d * wide) - 4;
      if (!seenBy) band = d < 45 ? 2 : -1;   // behind you: the small body, for mirrors and probes
      c.band = band;
    }
    pools.forEach((p, pi) => {
      lists.forEach((l) => { l.length = 0; });
      for (const c of p.cars) if (c.band >= 0) lists[c.band].push(c);
      lists.forEach((l, b) => {
        const im = p.im[b], key = l.map((c) => c.h).join(), changed = key !== p.order[b], A = im.geometry.attributes, i0 = A.iPrev0;
        im.count = l.length;
        l.forEach((c, i) => { im.setMatrixAt(i, c.m); p.lit[b].array[i] = c.parked ? 0 : 1; if (changed && p.tinted) im.setColorAt(i, col.set(c.paint)); });
        /* the motion pass keeps last frame's places by slot: when the pack is redealt, deal those again too */
        if (changed && i0) { l.forEach((c, i) => { for (let a = 0; a < 4; a++) (A['iPrev' + a] as T.InstancedBufferAttribute).array.set(c.was.elements.slice(a * 4, a * 4 + 4), i * 4); }); for (let a = 0; a < 4; a++) A['iPrev' + a].needsUpdate = true; }
        if (l.length) { im.instanceMatrix.needsUpdate = true; p.lit[b].needsUpdate = true; if (changed && im.instanceColor) im.instanceColor.needsUpdate = true; }
        p.order[b] = key;
      });
      const o = cast[pi];
      if (o) { let n = 0; for (const c of p.cars) if (c.seen && c.prev.distanceTo(eye) < 70) { o.setMatrixAt(n++, tmp.copy(c.m).scale(dir.set(0.93, 0.95, 0.96))); } o.count = n; o.instanceMatrix.needsUpdate = true; }
    });
    let n = 0, t = 0;
    for (const c of cars) {
      if (c.band < 0) continue;
      const L = LEN[c.kind], W = GIRTH[c.kind] ?? 1.86;
      if (c.tag.ground !== false && c.prev.distanceTo(eye) < 160) shade.setMatrixAt(n++, tmp.copy(c.m).multiply(loc.makeScale(W, 1, L).setPosition(0, 0.014, MIDDLE[c.kind] ?? 0)));
      if (c.cab && frames && faces && c.band < 2) {
        const rf = pools[c.pool].model.roof, TL = Math.min(1.2, Math.max(0.8, rf.len * 0.7));
        tmp.copy(c.m).multiply(loc.makeScale(1, 1, TL).setPosition(0, rf.y - 0.01, rf.z)); frames.setMatrixAt(t, tmp); faces.setMatrixAt(t, tmp);
        const [u, v] = slotAt(pickScreen(c.h >>> 3)); slot.array[t * 2] = u; slot.array[t * 2 + 1] = v; t++;
      }
    }
    shade.count = n; shade.instanceMatrix.needsUpdate = true;
    if (frames && faces) { frames.count = faces.count = t; frames.instanceMatrix.needsUpdate = faces.instanceMatrix.needsUpdate = slot.needsUpdate = true; }
  };
  step();
  (scene.userData as Record<string, unknown>).vehicles = { cars, pools };
  if (k.o.reduced) { const id = setInterval(() => { if (!k.live) { clearInterval(id); return; } step(0, 0.25); }, 250); } else k.ticks.push(step);
}
