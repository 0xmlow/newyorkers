/* beyond.ts: the city past the edge of a room (round 10, 2026-12-23). Both audits put the same thing first: a room was a model on an empty
   plane, its road cut off in the air and a white void round it. This reads what a room has already built, carries its own roads on past
   where they stopped, and fills the ground nobody used with New York blocks: lots back to back, streets between, roofs with bulkheads and
   tanks on them. Every far wall is in one mesh with the shared facade skin, so it costs a handful of draws.
   A room joins by having a line in BEYOND. Parks get trees, and `clear` keeps water and open views open. MLow, N3W YORKERS. */
import * as T from 'three';
import type { Kit } from './kit';
import * as X from './textures';
import { Walls, WALL, KIND, faceFor, skin, building, type Face } from './facades';
import { CAB, parkCars } from './vehicles';

type Rect = [number, number, number, number];   // x0, x1, z0, z1
export type Beyond = {
  c?: [number, number]; reach?: number; y?: number; h?: [number, number]; tall?: number; th?: [number, number]; seed?: number;
  sea?: number; clear?: Rect[]; park?: Rect[]; bare?: boolean; roads?: false; near?: number; cars?: false; over?: boolean | number; lit?: number; brick?: number; hole?: Rect[]; grid?: [number, number]; u?: number;
};
export const BEYOND: Record<string, Beyond> = {
  fourfreedoms: { c: [0, -40], reach: 440, y: 5, h: [18, 44], tall: 0.16, th: [60, 130], over: true, near: 0, cars: false, roads: false, clear: [[-262, 262, -480, 400]], grid: [74, 48] },
  intrepid: { c: [0, 330], reach: 330, y: 0, h: [16, 34], tall: 0.3, th: [60, 170], over: true, near: 0, clear: [[-330, 330, 0, 226]] },
  rockaway: { c: [0, 170], reach: 330, y: -0.05, h: [6, 11], tall: 0.05, th: [28, 42], near: 0, clear: [[-330, 330, -160, 30]], seed: 11 },
  rock: { c: [0, 0], reach: 3000, y: -260, u: 6, h: [22, 60], tall: 0.07, th: [80, 150], over: true, near: 0, roads: false, grid: [270, 180], clear: [[-1900, -1180, -3000, 3000], [1150, 1500, -3000, 3000]] },
  brooklynbridge: { c: [0, -330], reach: 330, y: -43.3, h: [18, 44], tall: 0.3, th: [60, 150], over: true, near: 0, cars: false, roads: false, clear: [[-330, 330, -128, 400], [-24, 24, -700, 0]], grid: [84, 54], seed: 21 },
  flatiron: { c: [0, 10], h: [30, 58], tall: 0.25, th: [70, 130] },
  bowery: { c: [0, -20], h: [15, 26], tall: 0.06, th: [40, 70] },
  deli: { near: 5, c: [0, 0], h: [15, 24], tall: 0.06, th: [36, 60] },
  doyers: { c: [0, -10], h: [14, 22], tall: 0.05, th: [36, 60], reach: 150 },
  queensboro: { c: [0, 10], h: [14, 30], tall: 0.14, th: [50, 120], clear: [[-420, -46, -270, 230]] },
  wallstreet: { c: [0, 20], h: [40, 90], tall: 0.4, th: [100, 200] },
  highbridge: { c: [0, 150], reach: 300, y: 0.4, h: [16, 25], tall: 0.05, th: [34, 48], over: true, near: 0, roads: false, clear: [[-450, 450, -300, 134]] },
  rucker: { c: [0, 60], h: [18, 24], tall: 0.12, th: [42, 60], clear: [[-200, 200, -240, -36]] },
  stonewall: { near: 5, c: [0, 0], h: [10, 18], tall: 0.05, th: [30, 50] },
  sangennaro: { c: [0, -10], h: [14, 21], tall: 0.04, th: [34, 50] },
  chelseahotel: { c: [0, 0], h: [15, 34], tall: 0.1, th: [44, 70], over: 2000, clear: [[-24, 24, -190, 110]] },
  washington: { c: [0, 0], h: [16, 36], tall: 0.12, th: [44, 70] },
  halloween: { c: [0, 0], h: [14, 26], tall: 0.08, th: [36, 60] },
  newmuseum: { h: [13, 22], tall: 0.05, th: [34, 54] },
  jewishmuseum: { h: [18, 40], tall: 0.15, th: [46, 90], park: [[20, 190, -190, 190]] },
  mad: { h: [34, 70], tall: 0.35, th: [80, 160] },
  arthuravenue: { h: [11, 18], tall: 0.04, th: [30, 46] },
  apollo: { h: [13, 22], tall: 0.05, th: [34, 54] },
  dakota: { h: [18, 40], tall: 0.15, th: [46, 90], park: [[24, 100, -150, 150]], bare: true },
  chelseablock: { h: [12, 28], tall: 0.1, th: [40, 70] },
  taxidispatch: { h: [8, 16], tall: 0.03, th: [28, 44] },
  garment: { h: [34, 70], tall: 0.35, th: [80, 160] },
  laundry: { h: [13, 22], tall: 0.05, th: [34, 54] },
  handball: { h: [13, 22], tall: 0.05, th: [34, 54] },
  astorhall: { h: [18, 40], tall: 0.15, th: [46, 90] },
  jefferson: { h: [13, 22], tall: 0.05, th: [34, 54] },
  columbuspark: { near: 5, h: [13, 22], tall: 0.05, th: [34, 54] },
  astorplace: { h: [18, 40], tall: 0.15, th: [46, 90] },
  nightmarket: { h: [13, 22], tall: 0.05, th: [34, 54] },
  huntspoint: { h: [7, 13], tall: 0.02, th: [20, 34] },
  unionsquare: { h: [18, 40], tall: 0.15, th: [46, 90] },
  bryantpark: { h: [34, 70], tall: 0.35, th: [80, 160] },
  parkeast: { h: [18, 40], tall: 0.15, th: [46, 90] },
  eldridge: { h: [13, 22], tall: 0.05, th: [34, 54] },
  gramercy: { h: [18, 40], tall: 0.15, th: [46, 90] },
  essexmarket: { h: [14, 26], tall: 0.12, th: [40, 80] },
  katz: { h: [13, 22], tall: 0.05, th: [34, 54] },
  barney: { h: [18, 40], tall: 0.15, th: [46, 90] },
  chabad770: { h: [8, 14], tall: 0.02, th: [22, 34] },
  templeemanuel: { h: [18, 40], tall: 0.15, th: [46, 90] },
  shearith: { h: [18, 40], tall: 0.15, th: [46, 90] },
  kehilathjeshurun: { h: [18, 40], tall: 0.15, th: [46, 90] },
  lunarnewyear: { h: [13, 22], tall: 0.05, th: [34, 54] },
  enginecompany: { h: [13, 22], tall: 0.05, th: [34, 54] },
  brooklyncentral: { h: [13, 22], tall: 0.05, th: [34, 54] },
  stpatricks: { h: [34, 70], tall: 0.35, th: [80, 160] },
  pennstation: { h: [34, 70], tall: 0.35, th: [80, 160] },
  strivers: { h: [13, 22], tall: 0.05, th: [34, 54] },
  greenacre: { h: [34, 70], tall: 0.35, th: [80, 160] },
  noguchi: { h: [8, 15], tall: 0.05, th: [28, 60] },
  ps1: { h: [10, 20], tall: 0.15, th: [50, 110] },
  safra: { h: [18, 40], tall: 0.15, th: [46, 90] },
  hamiltongrange: { h: [13, 22], tall: 0.05, th: [34, 54] },
  dykerheights: { h: [8, 14], tall: 0.02, th: [22, 34] },
  highline: { c: [0, 60], y: -9, h: [24, 40], tall: 0.25, th: [60, 110], near: 0, clear: [[-60, 60, -400, 14]] },
  armory: { c: [0, 30], h: [18, 40], tall: 0.15, th: [46, 80], near: 5 },
  greenwood: { c: [0, 60], reach: 200, h: [10, 18], tall: 0.03, th: [26, 36], near: 5, clear: [[-260, 260, -400, 30]] },
  manhattanhenge: { c: [40, 0], h: [30, 70], tall: 0.3, th: [80, 150], near: 5, clear: [[-400, 18, -400, 400]] },
  rosecenter: { c: [0, 60], h: [18, 40], tall: 0.15, th: [46, 80], near: 5, clear: [[-60, 60, -80, 30]] },
  studio8h: { c: [0, 50], h: [30, 60], tall: 0.35, th: [80, 160], near: 5 },
  cooperhewitt: { c: [0, 40], h: [18, 40], tall: 0.12, th: [44, 62], near: 5, bare: true },
  woolworth: { c: [0, 40], near: 5, h: [26, 60], tall: 0.3, th: [70, 150] },
  easternparkway: { c: [0, 60], reach: 230, h: [14, 22], tall: 0.04, th: [28, 40], over: true, hole: [[-62, 62, -60, 60]], park: [[70, 230, -170, 40]] },
  bronxmuseum: { c: [0, 40], h: [18, 27], tall: 0.05, th: [34, 48] },
  elmuseo: { near: 5, c: [0, 0], h: [18, 40], tall: 0.12, th: [44, 62], park: [[20, 190, -190, 190]], bare: true },
  times: { c: [0, -20], h: [30, 70], tall: 0.45, th: [80, 170] },
  balloons: { near: 5, c: [0, 0], h: [30, 52], tall: 0.15, th: [56, 80], park: [[20, 190, -190, 190]], bare: true },
  breuer: { near: 5, c: [0, 0], h: [16, 40], tall: 0.15, th: [50, 90] },
  brooklynmuseum: { c: [0, 20], h: [14, 22], tall: 0.06, th: [28, 44] },
};

const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const TONE = [0x8a5f4c, 0x76503f, 0x9c8d76, 0x6e4a3c, 0xa89a84, 0x7a5646, 0xb3a68e, 0x80503f, 0x8b8a86, 0x5e4438];
const COL = [CAB, 0x1a1c20, 0xe8e8e8, 0x5a6068, 0x2a3a5a, 0xa8acb0, 0x5c1015, 0x30343a];

export function beyond(k: Kit, room: string) {
  const p = BEYOND[room]; if (!p || typeof window === 'undefined' || /[?&](beyond=0|export)/.test(location.search)) return;
  const high = k.o.quality === 'high', U = p.u ?? 1, S = 3 * U, [cx, cz] = p.c ?? [0, 0], R = (p.reach ?? 190) * (high ? 1 : 0.7), N = Math.ceil((2 * R) / S), X0 = cx - R, Z0 = cz - R, Y = p.y ?? 0, seed = p.seed ?? 7;
  /* what is there: 1 ground, 2 something that stands */
  const G = new Uint8Array(N * N), put = (x0: number, x1: number, z0: number, z1: number, v: number) => {
    const a = Math.max(0, Math.floor((x0 - X0) / S)), b = Math.min(N - 1, Math.floor((x1 - X0 - 0.01) / S)), c = Math.max(0, Math.floor((z0 - Z0) / S)), d = Math.min(N - 1, Math.floor((z1 - Z0 - 0.01) / S));
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) G[j * N + i] |= v;
  };
  const free = (x0: number, x1: number, z0: number, z1: number, mask = 7) => {
    if (x0 < X0 || x1 > X0 + 2 * R || z0 < Z0 || z1 > Z0 + 2 * R) return false;
    const a = Math.floor((x0 - X0) / S), b = Math.min(N - 1, Math.floor((x1 - X0 - 0.01) / S)), c = Math.floor((z0 - Z0) / S), d = Math.min(N - 1, Math.floor((z1 - Z0 - 0.01) / S));
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) if (G[j * N + i] & mask) return false; return true;
  };
  type Road = { x: number; z: number; w: number; d: number; top: number; m: T.Material };
  const roads: Road[] = [], bb = new T.Box3(), v = new T.Vector3(), im = new T.Matrix4();
  k.scene.updateMatrixWorld(true);
  k.scene.traverse((o) => {
    const m = o as T.Mesh; if (!m.isMesh || !m.visible) return; const mat = m.material as T.Material & { uniforms?: unknown; side?: number }; if (mat.uniforms || m.userData.sea) return;
    const g = m.geometry; if (!g.attributes.position) return; if (!g.boundingBox) g.computeBoundingBox();
    const inst = m as T.InstancedMesh; if (inst.isInstancedMesh) { for (let i = 0; i < Math.min(inst.count, 3000); i++) { inst.getMatrixAt(i, im); im.premultiply(m.matrixWorld); bb.copy(g.boundingBox!).applyMatrix4(im); if (bb.min.y > Y + 30 || bb.max.x - bb.min.x > 60) continue; put(bb.min.x, bb.max.x, bb.min.z, bb.max.z, bb.max.y < Y + 0.7 ? 1 : 2); } return; }
    bb.copy(g.boundingBox!).applyMatrix4(m.matrixWorld); const w = bb.max.x - bb.min.x, d = bb.max.z - bb.min.z, flat = bb.max.y < Y + 0.7, square = Math.abs(Math.sin(2 * m.rotation.y)) < 0.01 && !m.rotation.x && !m.rotation.z;
    if (bb.min.y > Y + 30) return;
    if (flat && mat.userData.road && square && Math.min(w, d) >= 6 && Math.min(w, d) <= 46 && Math.max(w, d) > 40 && bb.max.y > Y - 0.4) roads.push({ x: (bb.min.x + bb.max.x) / 2, z: (bb.min.z + bb.max.z) / 2, w, d, top: bb.max.y, m: mat });
    if (flat && p.over && w * d > (p.over === true ? 20000 : p.over) && !mat.userData.road) return;   // a lawn the size of a neighbourhood is a place to build on
    if (square || w * d < 500) { put(bb.min.x, bb.max.x, bb.min.z, bb.max.z, flat ? 1 : 2); return; }
    const a = g.attributes.position, ix = g.index, n = ix ? ix.count : a.count;   // a big round or turned thing: corner by corner
    for (let i = 0; i < n; i += 3) { bb.makeEmpty(); for (let q = 0; q < 3; q++) bb.expandByPoint(v.fromBufferAttribute(a, ix ? ix.getX(i + q) : i + q).applyMatrix4(m.matrixWorld)); if (bb.max.x - bb.min.x < 60 && bb.max.z - bb.min.z < 60) put(bb.min.x, bb.max.x, bb.min.z, bb.max.z, flat ? 1 : 2); }
  });
  for (const r of p.hole ?? []) put(...r, 1);
  for (const r of p.clear ?? []) put(...r, 4);

  const asph = k.pbr('beyondRoad', X.asphalt(0x4a4c50), 0.22, { roughness: 0.9 }), walk = k.pbr('beyondWalk', X.pavers(0x8e8b84, 114), 0.5, { roughness: 0.92 }), yellow = k.flat(0xb8913a, 0, 0.8);
  /* ---- the room's own roads, carried on ---- */
  type Run = { along: 'x' | 'z'; at: number; half: number; a: number; b: number };
  const runs: Run[] = [], cars: Parameters<typeof parkCars>[1] = [];
  if (p.roads !== false) for (const r of roads) {
    const along = r.w > r.d ? 'x' : 'z', L = Math.max(r.w, r.d), W = Math.min(r.w, r.d); if (L < W * 1.4) continue;
    for (const s of [-1, 1]) {
      const at = along === 'x' ? r.z : r.x, e = (along === 'x' ? r.x : r.z) + s * L / 2, lim = (along === 'x' ? cx : cz) + s * R; let to = e;
      if ((lim - e) * s < 12) continue;
      const ok = (u: number) => { const a = Math.min(u, u + s * S), b = Math.max(u, u + s * S), h = W / 2 - 1; return along === 'x' ? free(a, b, at - h, at + h, 6) : free(at - h, at + h, a, b, 6); };
      if (roads.some((q) => q !== r && (along === 'x' ? Math.abs(e + s * 2 - q.x) < q.w / 2 && Math.abs(at - q.z) < q.d / 2 && q.w > q.d : Math.abs(e + s * 2 - q.z) < q.d / 2 && Math.abs(at - q.x) < q.w / 2 && q.d > q.w))) continue;
      while ((lim - to) * s > S && ok(to)) to += s * S;
      if (Math.abs(to - e) < 12) continue;
      const a = Math.min(e, to), b = Math.max(e, to), c = (a + b) / 2, len = b - a; if (runs.some((q) => q.along === along && Math.abs(q.at - at) < q.half + W / 2 && q.a < b && q.b > a)) continue;
      runs.push({ along, at, half: W / 2, a, b });
      const box = (o: number, w: number, h: number, y: number, m: T.Material) => { const q = along === 'x' ? k.box(len, h, w, c, y - h / 2, at + o, m) : k.box(w, h, len, at + o, y - h / 2, c, m); q.castShadow = false; return q; };
      box(0, W, 0.2, r.top, r.m); for (const t of [-1, 1]) box(t * (W / 2 + 2.3), 4.6, 0.3, r.top + 0.14, walk);
      if (W > 9) for (const t of [-0.14, 0.14]) box(t, 0.09, 0.02, r.top + 0.012, yellow);
      if (p.cars !== false && high) for (const t of [-1, 1]) for (let u = 5, i = 0; u < Math.min(len, 110); u += 6.6, i++) { const q = hash(at + t * 3 + i, e); if (q < 0.42) continue; const o = at + t * (W / 2 - 1.25), z = e + s * u; cars.push(along === 'x' ? [z, r.top, o, t > 0 ? Math.PI / 2 : -Math.PI / 2, COL[Math.floor(q * 97) % 8]] : [o, r.top, z, t > 0 ? Math.PI : 0, COL[Math.floor(q * 97) % 8]]); }
    }
  }
  for (const r of runs) { const h = r.half + 4.6; if (r.along === 'x') put(r.a, r.b, r.at - h, r.at + h, 1); else put(r.at - h, r.at + h, r.a, r.b, 1); }
  if (cars.length) parkCars(k, cars);

  /* ---- parks ---- */
  let trees = 0;
  for (const [a, b, c, d] of p.park ?? []) {
    const lawn = k.pbr('beyondLawn', X.grass(0x4a6a3a, 171), 0.25, { roughness: 0.96 }), put0: number[] = [];
    for (let z = c; z < d; z += 12) for (let x = a; x < b; x += 12) { const i = put0.length, r = hash(x * 0.31, z * 0.17 + i), X1 = x + (r - 0.5) * 9, Z1 = z + (hash(z, x) - 0.5) * 9, far = Math.hypot(X1 - cx, Z1 - cz); if (r < 0.25 || far > R * 0.8 || trees > (high ? 90 : 30) || !free(X1 - 1, X1 + 1, Z1 - 1, Z1 + 1, 2)) continue; if (far < 34) continue; k.tree(X1, Y, Z1, { h: 9 + 5 * r, r: 3.6 + 1.6 * r, kind: p.bare ? 'bare' : 'round', seed: Math.floor(r * 900) }); trees++; }
    fillGround(k, lawn, a, b, c, d, Y - 0.05, free, S);
    put(a, b, c, d, 1);
  }

  /* ---- the blocks ---- */
  const W = new Walls(), Q = new Quads(), bulk: T.Matrix4[] = [], tank: T.Matrix4[] = [], one = new T.Vector3(1, 1, 1), q0 = new T.Quaternion(); let nearN = 0;
  const [h0, h1] = p.h ?? [14, 24], [t0, t1] = p.th ?? [40, 90], lit = p.lit ?? 0.3;
  const lot = (x0: number, x1: number, z0: number, z1: number, along: 'x' | 'z', face: 1 | -1, id: number) => {
    if (!free(x0, x1, z0, z1)) return false;
    put(x0, x1, z0, z1, 2);
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, far = Math.hypot(mx - cx, mz - cz), r = hash(id, seed), tower = hash(id, seed + 3) < (p.tall ?? 0) * (far > 60 ? 1 : 0.4), h = tower ? t0 + (t1 - t0) * hash(id, 5) ** 1.5 : h0 + (h1 - h0) * r, w = x1 - x0, d = z1 - z0;
    Q.box(x0 - (along === 'z' ? 3 : 0), x1 + (along === 'z' ? 3 : 0), z0 - (along === 'x' ? 3 : 0), z1 + (along === 'x' ? 3 : 0), Y - 0.1, Y + 0.13);
    /* a house has windows front and back only, so it stands where its front is what you see; anything seen from the side is a block with windows all round */
    const toward = (along === 'x' ? cz - mz : cx - mx) * face, across = Math.abs(along === 'x' ? cx - mx : cz - mz);
    if (high && !tower && toward > 12 && toward > across * 2.4 && nearN < (p.near ?? 16) && far < 85 && h < 42) { nearN++; building(k, { u0: along === 'x' ? x0 : z0, u1: along === 'x' ? x1 : z1, line: along === 'x' ? (face > 0 ? z1 : z0) : face > 0 ? x1 : x0, face, along, h, depth: along === 'x' ? d : w, y: Y + 0.13, seed: 100 + Math.floor(r * 9000), ground: hash(id, 9) < 0.5 ? 'shop' : 'stoop', lit, detail: false }); return true; }
    const s = Math.floor(r * 9000) + 10, glass = tower && hash(id, 12) < 0.35, rgb = glass ? new T.Color(0x3a4e5a).lerp(new T.Color(0x5e6a6a), r) : new T.Color(TONE[Math.floor(hash(id, 13) * TONE.length)]).multiplyScalar(0.85 + 0.3 * hash(id, 14));
    const mass = (w: number, d: number, y: number, h: number, ground: boolean) => W.block(mx, mz, w, d, y, h, (fw) => { const f: Face = faceFor(fw, h, { seed: s, lit, tint: 0x8a6a58, warm: true, glass }, s, ground); f.seed = s; f.rgb = rgb; if (!glass) { if (f.kind === KIND.curtain) f.kind = KIND.office; f.wall = rgb.r > rgb.b * 1.7 ? WALL.brick : WALL.stone; } return f; });
    let top = h, tw = w; if (tower && !glass && h > 60) { const a = h * 0.55; mass(w - 0.1, d - 0.1, Y, a, true); mass(w * 0.76, d * 0.76, Y + a, h * 0.25, false); mass(w * 0.5, d * 0.5, Y + h * 0.8, h * 0.2, false); tw = w * 0.5; } else mass(w - 0.1, d - 0.1, Y, h, true);
    top += Y; bulk.push(new T.Matrix4().compose(v.set(mx + (r - 0.5) * tw * 0.4, top + 1.3, mz + (hash(id, 16) - 0.5) * 4), q0, one.clone().set(2.2 + tw * 0.12, 2.6, 3.2)));
    if (hash(id, 17) < 0.35 && !glass) tank.push(new T.Matrix4().makeTranslation(mx + (hash(id, 18) - 0.5) * tw * 0.5, top, mz + 2)); return true;
  };
  let id = 1;
  /* a row of lots down each side of every road that was carried on */
  for (const r of runs) for (const t of [-1, 1] as const) { let u = r.a, n = 0; while (u < r.b - 6) { if (n > 58) { u += 13; n = 0; continue; } const w = Math.min(r.b - u, 7.5 + 9 * hash(id, 21)), in0 = r.at + t * (r.half + 4.7), in1 = in0 + t * 15, a = Math.min(in0, in1), b = Math.max(in0, in1); const done = r.along === 'x' ? lot(u, u + w, a, b, 'x', -t as 1 | -1, id) : lot(a, b, u, u + w, 'z', -t as 1 | -1, id); id++; u += done ? w : 3; n += done ? w : 3; } }
  /* and blocks over the rest: two rows of lots back to back, a street on every side, nearest first so the far ones are hidden cheaply */
  const [gx, gz] = p.grid ?? [68, 44], bs: [number, number][] = []; for (let x = -Math.ceil(R / gx); x <= R / gx; x++) for (let z = -Math.ceil(R / gz); z <= R / gz; z++) bs.push([cx + x * gx, cz + z * gz]);
  bs.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cz) - Math.hypot(b[0] - cx, b[1] - cz));
  for (const [bx, bz] of bs) for (const row of [-1, 1] as const) { const st = 14 * Math.min(2, U); let u = bx - (gx - st) / 2; const end = bx + (gx - st) / 2; while (u < end - 5 * U) { const w = Math.min(end - u, (8 + 10 * hash(id, 22)) * U), a = row < 0 ? bz - 15 * U : bz, b = a + 15 * U; const done = lot(u, u + w, a, b, 'x', row, id) || lot(u, u + w, a + 2.5 * U, b - 2.5 * U, 'x', row, id); id++; u += done ? w : S; } }
  if (!W.empty) { const m = k.mesh(W.geometry(), skin(k)); m.castShadow = false; }
  if (!Q.empty) { const m = k.mesh(Q.geometry(), walk); m.castShadow = false; }
  /* streets between them, wherever the room had laid no ground */
  fillGround(k, asph, X0, X0 + 2 * R, Z0, Z0 + 2 * R, p.over ? Y + 0.03 : Y - 0.04, (a, b, c, d) => free(a, b, c, d, 5), S);
  /* the squares are three metres wide, so a room's own ground can stop part way across one: a lower strip closes the crack */
  fillGround(k, asph, X0, X0 + 2 * R, Z0, Z0 + 2 * R, Y - 0.14, (a, b, c, d) => !free(a, b, c, d, 1) && free(a, b, c, d, 6) && [[-S, 0], [S, 0], [0, -S], [0, S]].some(([i, j]) => free(a + i, b + i, c + j, d + j, 5)), S);
  const quiet = (g: T.BufferGeometry, m: T.Material, at: T.Matrix4[]) => { if (!at.length) return; const o = k.instances(g, m, at); o.castShadow = false; o.frustumCulled = false; };
  quiet(new T.BoxGeometry(1, 1, 1), k.flat(0x6a5f56, 0, 0.9), bulk);
  if (high) { const wood = new T.CylinderGeometry(1.5, 1.6, 3.4, 10).translate(0, 4, 0), cone = new T.ConeGeometry(1.75, 1.1, 10).translate(0, 6.2, 0), leg = new T.BoxGeometry(2, 2.3, 2).translate(0, 1.15, 0); quiet(wood, k.flat(0x54402f, 0, 0.92), tank); quiet(cone, k.flat(0x3a3532, 0, 0.9), tank); quiet(leg, k.flat(0x24282a, 0.3, 0.7), tank); }
}

/* flat ground in the free squares of a rectangle, joined into strips */
function fillGround(k: Kit, m: T.Material, x0: number, x1: number, z0: number, z1: number, y: number, free: (a: number, b: number, c: number, d: number) => boolean, S: number) {
  const P: number[] = [], add = (a: number, b: number, c: number, d: number) => { for (const [x, z] of [[a, d], [b, d], [b, c], [a, d], [b, c], [a, c]]) P.push(x, y, z); };
  for (let z = z0; z < z1 - 0.1; z += S) { let s = NaN; for (let x = x0; x <= x1; x += S) { const f = x < x1 - 0.1 && free(x + 0.05, x + S - 0.05, z + 0.05, z + S - 0.05); if (f && Number.isNaN(s)) s = x; if (!f && !Number.isNaN(s)) { add(s, x, z, z + S); s = NaN; } } }
  if (!P.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
  k.mesh(g, m).castShadow = false;
}
/* low slabs, tops and edges only, in one mesh */
class Quads {
  private p: number[] = []; private n: number[] = [];
  get empty() { return !this.p.length; }
  box(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number) {
    const f = (q: number[][], n: number[]) => { for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...q[i]); this.n.push(...n); } };
    f([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0]); f([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]); f([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1]); f([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0]); f([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0]);
  }
  geometry() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((this.p.length / 3) * 2), 2)); return g; }
}
