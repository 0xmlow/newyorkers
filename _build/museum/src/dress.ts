/* dress.ts: the things people leave on and around furniture, and what grows in a bed (round 9, 2026-12-23) */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry } from './textures';
import { bevelBox } from './wear';
import type { Kit } from './kit';

const QQ = new T.Quaternion(), E = new T.Euler();
export const mat = (x: number, y: number, z: number, ry = 0, s = 1, rx = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), QQ.setFromEuler(E.set(rx, ry, rz, 'YXZ')), new T.Vector3(s, s, s));
/** a round table under a cloth: the drop falls in folds and swings a little out at the hem */
export function clothTable(k: Kit, x: number, z: number, r: number, h: number, m: T.Material, seed: number, drop = h - 0.05) {
  const rnd = mulberry(seed + 11), n = 72, folds = 7 + Math.floor(rnd() * 3), ph = rnd() * 6.3, pos: number[] = [], uv: number[] = [], idx: number[] = [], rows = 9;
  pos.push(0, h, 0); uv.push(0.5, 0.5);
  const rings: [number, number][] = [[r * 0.6, 0], [r * 0.985, 0]]; for (let j = 0; j <= rows; j++) rings.push([r + 0.006, 0.008 + (j / rows) * drop]);
  rings.forEach(([rr, d], j) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, t = Math.max(0, d - 0.02) / drop, f = Math.sin(a * folds + ph) * 0.5 + Math.sin(a * (folds * 2 - 3) + ph * 2.3) * 0.28 + Math.sin(a * 3 + ph) * 0.22, R = rr + (j > 1 ? t * 0.055 + f * 0.05 * Math.pow(t, 0.75) : 0); pos.push(Math.cos(a) * R, h - d + (j > 1 ? f * 0.006 * t : 0), Math.sin(a) * R); uv.push(i / n * 5, d); } });
  for (let i = 0; i < n; i++) idx.push(0, 1 + ((i + 1) % n), 1 + i);
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = 1 + j * n + i, b = 1 + j * n + ((i + 1) % n), c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return k.mesh(g, m, x, 0, z);
}
const L = (p: number[][], seg = 20) => new T.LatheGeometry(p.map(([a, b]) => new T.Vector2(a, b)), seg);
/** china, glass, cutlery and napkins, each a single instanced draw for the whole room. at: [x, y, z, the way the guest faces, 0..1 how used] */
export function placeSettings(k: Kit, at: [number, number, number, number, number][], o: { china?: number; band?: number; glass?: boolean; cup?: boolean } = {}) {
  if (!at.length) return;
  const china = k.flat(o.china ?? 0xf0ece3, 0, 0.24), silver = k.flat(0xc9c9c6, 1, 0.24), linen = k.flat(0xe9e4d8, 0, 0.92), tea = k.flat(0x6b3a1c, 0, 0.12), band = k.flat(o.band ?? 0x7f8f86, 0, 0.35);
  const P: T.Matrix4[] = [], R: T.Matrix4[] = [], C: T.Matrix4[] = [], D: T.Matrix4[] = [], F: T.Matrix4[] = [], N: T.Matrix4[] = [], G: T.Matrix4[] = [];
  at.forEach(([x, y, z, a, u], i) => {
    const j = (n: number) => (Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1, off = (dx: number, dz: number) => [x + Math.cos(a) * dx + Math.sin(a) * dz, z - Math.sin(a) * dx + Math.cos(a) * dz];
    const [px, pz] = off(j(1) * 0.02, j(2) * 0.02); P.push(mat(px, y, pz, j(3) * 3)); R.push(mat(px, y + 0.0005, pz));
    const [fx, fz] = off(-0.125 + j(4) * 0.012, 0.01); F.push(mat(fx, y + 0.003, fz, a + j(5) * 0.16)); const [kx, kz] = off(0.125 + j(6) * 0.012, 0.01); F.push(mat(kx, y + 0.003, kz, a + j(7) * 0.2));
    const [nx, nz] = u > 0.5 ? off(-0.2, -0.02) : off(0.01, 0.005); N.push(mat(nx, y + (u > 0.5 ? 0.007 : 0.018), nz, a + j(8) * (u > 0.5 ? 1.2 : 0.3), 1, j(9) * 0.05));
    if (o.cup !== false) { const [cx, cz] = off(0.13 + j(10) * 0.02, 0.15 + j(11) * 0.02); C.push(mat(cx, y, cz, a + 1 + j(12) * 2)); D.push(mat(cx, y + 0.052, cz)); }
    if (o.glass !== false) { const [gx, gz] = off(-0.02 + j(13) * 0.04, 0.19); G.push(mat(gx, y, gz)); }
  });
  k.instances(L([[0, 0.004], [0.07, 0.004], [0.072, 0.008], [0.103, 0.016], [0.1045, 0.0145], [0.074, 0.001], [0, 0]].reverse(), 28), china, P); k.instances(new T.TorusGeometry(0.0985, 0.0013, 4, 40).rotateX(Math.PI / 2).translate(0, 0.0158, 0), band, R);
  if (C.length) { const cup = mergeGeometries([L([[0, 0], [0.07, 0.01], [0.071, 0.012], [0.03, 0.006], [0.022, 0.014], [0.036, 0.034], [0.043, 0.062], [0.041, 0.062], [0.034, 0.036], [0, 0.02]], 24), new T.TorusGeometry(0.014, 0.0028, 6, 14).translate(0.052, 0.042, 0)])!; k.instances(cup, china, C); k.instances(new T.CircleGeometry(0.038, 20).rotateX(-Math.PI / 2), tea, D); }
  k.instances(mergeGeometries([new T.BoxGeometry(0.007, 0.003, 0.13).translate(0, 0, 0.03), new T.BoxGeometry(0.016, 0.003, 0.07).translate(0, 0.001, -0.06)])!, silver, F);
  const nap = new T.PlaneGeometry(0.1, 0.15, 6, 8).rotateX(-Math.PI / 2), np = nap.attributes.position; for (let i = 0; i < np.count; i++) np.setY(i, 0.006 * Math.sin(np.getX(i) * 60) + 0.004 * Math.cos(np.getZ(i) * 38)); nap.computeVertexNormals(); k.instances(nap, linen, N);
  if (G.length) k.instances(L([[0, 0], [0.032, 0.001], [0.033, 0.003], [0.004, 0.007], [0.0035, 0.07], [0.02, 0.085], [0.036, 0.115], [0.034, 0.16], [0.033, 0.16], [0.034, 0.116], [0.018, 0.089], [0, 0.082]], 18), k.glass(0xe8f0f2, 0.24, 0.04), G);
}
/** papers and shut books left on a table: [x, y, z, turn] */
export function papers(k: Kit, at: [number, number, number, number][]) {
  if (!at.length) return; const a: T.Matrix4[] = [], b: T.Matrix4[] = [], r = mulberry(51);
  for (const [x, y, z, t] of at) { const n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) a.push(mat(x + (r() - 0.5) * 0.1, y + 0.001 + i * 0.0012, z + (r() - 0.5) * 0.08, t + (r() - 0.5) * 0.7)); if (r() < 0.6) { const q = 1 + Math.floor(r() * 3); for (let i = 0; i < q; i++) b.push(mat(x + 0.26 + r() * 0.02, y + 0.018 + i * 0.034, z - 0.05, t + (r() - 0.5) * 0.5)); } }
  k.instances(new T.BoxGeometry(0.21, 0.001, 0.29), k.flat(0xe9e4d6, 0, 0.9), a);
  const im = k.instances(new T.BoxGeometry(0.17, 0.032, 0.24), k.flat(0xffffff, 0, 0.7), b), c = new T.Color(), pal = [0x5a2c28, 0x2b3a4c, 0x33483a, 0x6f5a3e, 0x33322f, 0xb3a487]; b.forEach((_, i) => im.setColorAt(i, c.set(pal[i % pal.length]))); if (im.instanceColor) im.instanceColor.needsUpdate = true;
}
/** a coat over the back of a chair: [x, y of the chair's top rail, z, the way the chair faces] */
export function coats(k: Kit, at: [number, number, number, number][], cols = [0x23262d, 0x4a3a2e, 0x5a5650, 0x2f3b34, 0x6e2e2e]) {
  if (!at.length) return; const g = new T.PlaneGeometry(0.44, 1.02, 14, 24), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 0.22, s = p.getY(i) / 1.02 + 0.5, a = Math.max(-1.35, Math.min(1.35, (s - 0.6) * 24)), low = s < 0.6 ? 0.6 - s : s - 0.6, w = 1 - 0.22 * Math.abs(u) * low + 0.03 * Math.sin(u * 9); p.setXYZ(i, 0.22 * u * w, -Math.max(0, low - 0.03) * 1.02 - 0.012 * u * u, (s < 0.6 ? -1 : 1) * (0.034 + low * 0.03) * Math.min(1, Math.abs(a)) + 0.013 * Math.sin(u * 8 + s * 3) * low * 2); } g.computeVertexNormals();
  const im = k.instances(g, k.flat(0xffffff, 0, 0.93, { side: T.DoubleSide }), at.map(([x, y, z, r]) => mat(x, y + 0.02, z, r))), c = new T.Color(); at.forEach((_, i) => im.setColorAt(i, c.set(cols[i % cols.length]))); if (im.instanceColor) im.instanceColor.needsUpdate = true;
}
/* one arching leaf: folded along its middle, wide at `belly` of its length */
function leaf(len: number, wide: number, rise: number, fall: number, belly: number, turn: number, base: number, seg = 6) {
  const pos: number[] = [], idx: number[] = [], col: number[] = [], c = Math.cos(turn), s = Math.sin(turn);
  for (let i = 0; i <= seg; i++) { const t = i / seg, out = base + len * (t - 0.18 * t * t), y = rise * Math.sin(t * Math.PI * 0.5) - fall * t * t, w = wide * Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(t * 0.97 + 0.02, belly))), 0.8); for (const q of [-1, 0, 1]) { const a = q * w; pos.push(out * c - a * s, y + (q ? w * 0.35 : 0), out * s + a * c); const l = 0.42 + 0.58 * t; col.push(l, l * (q ? 1 : 1.1), l * 0.9); } }
  for (let i = 0; i < seg; i++) for (const q of [0, 1]) { const a = i * 3 + q; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** a bed thick with planting: ferns, broad leaves, strap leaves, and flowers standing over them. The bed runs x0..x1, z0..z1, its soil at y */
export function planting(k: Kit, x0: number, x1: number, z0: number, z1: number, y: number, seed: number, o: { flower?: number[]; tall?: number } = {}) {
  const r = mulberry(seed), high = k.o.quality === 'high', step = high ? 0.42 : 0.5, kinds: T.Matrix4[][] = [[], [], []], blooms: T.Matrix4[] = [], c = new T.Color(), tall = o.tall ?? 1;
  const fern = mergeGeometries(Array.from({ length: 9 }, (_, i) => leaf(0.38 + (i % 3) * 0.06, 0.048, 0.28, 0.2, 0.7, i * 2.4, 0.01, 3)))!, broad = mergeGeometries(Array.from({ length: 8 }, (_, i) => leaf(0.22 + (i % 3) * 0.03, 0.07, 0.22, 0.13, 0.95, i * 2.4, 0.03, 3)))!, strap = mergeGeometries(Array.from({ length: 11 }, (_, i) => leaf(0.3 + (i % 4) * 0.05, 0.017, 0.42, 0.2, 0.6, i * 2.4, 0.01, 3)))!;
  for (let x = x0 + 0.12; x < x1 - 0.05; x += step) for (let z = z0 + 0.12; z < z1 - 0.05; z += step) { const px = x + (r() - 0.5) * step, pz = z + (r() - 0.5) * step, mid = 1 - Math.min(1, Math.abs(px - (x0 + x1) / 2) / ((x1 - x0) / 2)), patch = Math.sin(px * 1.7 + seed) + Math.sin(pz * 1.1 + seed * 2), q = patch > 0.6 ? 0 : patch < -0.5 ? 2 : 1; kinds[r() < 0.8 ? q : Math.floor(r() * 3)].push(mat(px, y, pz, r() * 6.3, (0.75 + r() * 0.5 + mid * 0.45) * tall, (r() - 0.5) * 0.2, (r() - 0.5) * 0.2)); if (r() < 0.3) for (let i = 0; i < 4; i++) blooms.push(mat(px + (r() - 0.5) * 0.2, y + (0.24 + r() * 0.14 + mid * 0.12) * tall, pz + (r() - 0.5) * 0.2, r() * 6.3, 0.8 + r() * 0.5, (r() - 0.5) * 0.9, (r() - 0.5) * 0.9)); }
  const m = k.flat(0xffffff, 0, 0.62, { side: T.DoubleSide, vertexColors: true }), cols = [[0x4c6b35, 0x5d7a3c, 0x3f5f33], [0x3d5f3b, 0x55754a, 0x2f5236], [0x51683a, 0x6b7f46, 0x465c36]];
  [fern, broad, strap].forEach((g, i) => { if (!kinds[i].length) return; const im = k.instances(g, m, kinds[i]); kinds[i].forEach((_, j) => im.setColorAt(j, c.set(cols[i][j % 3]))); if (im.instanceColor) im.instanceColor.needsUpdate = true; im.castShadow = false; });
  if (blooms.length) { const f = mergeGeometries(Array.from({ length: 5 }, (_, i) => leaf(0.034, 0.015, 0.012, 0.004, 0.9, (i / 5) * Math.PI * 2, 0.002, 2)))!, fc = f.attributes.color as T.BufferAttribute; for (let i = 0; i < fc.count; i++) fc.setXYZ(i, 1, 1, 1); const im = k.instances(f, m, blooms), pal = o.flower ?? [0xf2e9e4, 0xe3b8bf, 0xd7889a]; blooms.forEach((_, j) => im.setColorAt(j, c.set(pal[j % pal.length]))); if (im.instanceColor) im.instanceColor.needsUpdate = true; im.castShadow = false; }
}
/** a library armchair in oak: scooped seat, turned legs, spindles under a bent rail. It faces +z. One geometry, to be instanced */
export function oakChair() {
  const g: T.BufferGeometry[] = [], leg = (x: number, z: number, x2: number, z2: number) => { const b = new T.CylinderGeometry(0.019, 0.015, 0.45, 7); const d = new T.Vector3(x - x2, 0.45, z - z2).normalize(); b.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d)); b.translate((x + x2) / 2, 0.225, (z + z2) / 2); g.push(b); };
  const seat = new T.CylinderGeometry(0.235, 0.225, 0.034, 22, 1); seat.scale(1, 1, 0.94); seat.translate(0, 0.46, 0); g.push(seat);
  leg(-0.17, 0.15, -0.21, 0.2); leg(0.17, 0.15, 0.21, 0.2); leg(-0.16, -0.15, -0.19, -0.21); leg(0.16, -0.15, 0.19, -0.21);
  const arc = (y: number, r: number, t: number) => new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 + i / 12); return new T.Vector3(Math.cos(a) * r, y + 0.13 * Math.pow(Math.sin((i / 12) * Math.PI), 2), Math.sin(a) * r * 0.98 + 0.07 * (Math.abs(i - 6) / 6)); })), 20, t, 6);
  const rail = arc(0.7, 0.255, 0.021); rail.scale(1, 1, 1); g.push(rail);
  for (let i = 1; i < 12; i += 1) { const a = Math.PI * (1 + i / 12), y = 0.7 + 0.13 * Math.pow(Math.sin((i / 12) * Math.PI), 2) - 0.47, b = new T.CylinderGeometry(0.0075, 0.0085, y, 5); b.translate(Math.cos(a) * 0.235, 0.47 + y / 2, Math.sin(a) * 0.225 + 0.05 * (Math.abs(i - 6) / 6)); g.push(b); }
  for (const s of [-1, 1]) { const b = new T.CylinderGeometry(0.009, 0.009, 0.36, 5); b.rotateX(Math.PI / 2); b.translate(s * 0.18, 0.17, 0); g.push(b); } const b = new T.CylinderGeometry(0.009, 0.009, 0.36, 5); b.rotateZ(Math.PI / 2); b.translate(0, 0.17, 0); g.push(b);
  return mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q)))!;
}
/** someone in a seat far off: shoulders, and the open flower they all have for a head. The colour of the coat comes from the instance, the petals are a pale version of it */
export function seatedGuest(near = true) {
  const paint = (q: T.BufferGeometry, v: number[]) => { const n = q.index ? q.toNonIndexed() : q; n.deleteAttribute('uv'); n.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n.attributes.position.count }, () => v).flat(), 3)); return n; }, g: T.BufferGeometry[] = [];
  const body = new T.CapsuleGeometry(0.18, 0.24, 1, near ? 6 : 5); body.scale(1.08, 1, 0.72); body.translate(0, 0.27, 0); g.push(paint(body, [1, 1, 1])); if (!near) { const f = new T.CircleGeometry(0.17, 18), q = f.attributes.position; for (let i = 1; i < q.count; i += 3) q.setXY(i, q.getX(i) * 0.7, q.getY(i) * 0.7); f.translate(0, 0.68, 0); g.push(paint(f, [4.8, 4.6, 5])); return mergeGeometries(g)!; }
  const eye = new T.IcosahedronGeometry(0.07, 0); eye.scale(1, 1, 0.8); eye.translate(0, 0.68, -0.02); g.push(paint(eye, [3.4, 3.2, 3]));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, p = new T.CircleGeometry(0.08, 5, Math.PI / 2); p.scale(1.02, 1.1, 1); { const q = p.attributes.position; for (let j = 1; j < q.count; j++) q.setZ(j, -0.018); p.computeVertexNormals(); } p.translate(0, 0.095, i % 2 ? 0.012 : 0); p.rotateX(i % 2 ? 0.22 : -0.1); p.rotateZ(a); p.translate(0, 0.68, 0.01); g.push(paint(p, i % 2 ? [5.4, 5, 5.3] : [4.2, 4.1, 4.6])); }
  return mergeGeometries(g)!;
}
/** a theatre seat: a padded pan, a rolled back, arms */
export function theatreSeat() {
  const g = [new T.BoxGeometry(0.5, 0.13, 0.46).toNonIndexed().translate(0, 0.42, 0) as T.BufferGeometry, bevelBox(0.52, 0.56, 0.11, 0.045).translate(0, 0.76, 0.25), ...[-1, 1].map((s) => { const b = new T.BoxGeometry(0.05, 0.6, 0.44).toNonIndexed(); b.translate(s * 0.285, 0.32, 0.02); return b as T.BufferGeometry; })]; return mergeGeometries(g)!;
}
