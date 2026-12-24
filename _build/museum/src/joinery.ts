/* joinery.ts: what finishes a room (round 10, 2026-12-23): casings, skirting, panel mouldings, curtains, banquettes, hung ceilings and the
   fittings in them, wire carts, stair strings. Everything here is a plain eased box or one instanced draw, so a whole room of it costs little. */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry } from './textures';
import { bevelBox } from './wear';
import { mat } from './dress';
import type { Kit } from './kit';

const PI = Math.PI, flat = (g: T.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
const join = (g: T.BufferGeometry[]) => mergeGeometries(g.map(flat))!;
const paintEach = (im: T.InstancedMesh, n: number, f: (i: number) => T.ColorRepresentation) => { const c = new T.Color(); for (let i = 0; i < n; i++) im.setColorAt(i, c.set(f(i))); if (im.instanceColor) im.instanceColor.needsUpdate = true; };

/** a cased opening in a wall that runs along x: lining, two stiles and a head on both faces, a threshold on the floor */
export function casing(k: Kit, x0: number, x1: number, y: number, top: number, z: number, thick: number, m: T.Material, sill?: T.Material, face = 0.13) {
  const w = x1 - x0, cx = (x0 + x1) / 2, h = top - y;
  for (const [x, s] of [[x0, -1], [x1, 1]] as const) { k.box(0.03, h, thick + 0.03, x - s * 0.012, y + h / 2, z, m); for (const f of [-1, 1]) k.box(face, h + face, 0.035, x + s * (face / 2 - 0.025), y + (h + face) / 2, z + f * (thick / 2 + 0.018), m); }
  k.box(w, 0.03, thick + 0.03, cx, top - 0.012, z, m);
  for (const f of [-1, 1]) { k.box(w + face * 2 - 0.05, face, 0.036, cx, top + face / 2 - 0.02, z + f * (thick / 2 + 0.019), m); k.box(w + face * 2 + 0.03, 0.035, 0.07, cx, top + face - 0.005, z + f * (thick / 2 + 0.034), m); }
  if (sill) k.box(w, 0.025, thick + 0.1, cx, y + 0.012, z, sill);
}
/** skirting with its shoe and cap: runs of [x0, z0, x1, z1] along either axis; side is which way the room lies */
export function skirting(k: Kit, runs: [number, number, number, number, number][], y: number, h: number, m: T.Material) {
  for (const [x0, z0, x1, z1, side] of runs) { const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, put = (t: number, hh: number, yy: number) => (alongX ? k.box(L, hh, t, cx, yy, cz + side * t / 2, m) : k.box(t, hh, L, cx + side * t / 2, yy, cz, m)); put(0.022, h, y + h / 2); put(0.034, 0.028, y + h - 0.012); put(0.036, 0.03, y + 0.015); }
}
/** picture mouldings planted on a wall: [x, y, z, width, height, which way the wall faces] */
export function panels(k: Kit, at: [number, number, number, number, number, number][], m: T.Material, t = 0.05) {
  const g: T.BufferGeometry[] = [], q = new T.Matrix4();
  for (const [x, y, z, w, h, r] of at) { q.makeRotationY(r).setPosition(x, y, z); for (const s of [-1, 1]) { g.push(bevelBox(w, t, 0.026, 0.009).translate(0, s * h / 2, 0.013).applyMatrix4(q), bevelBox(t, h - t, 0.026, 0.009).translate(s * (w - t) / 2, 0, 0.013).applyMatrix4(q), bevelBox(w - 0.17, 0.014, 0.012, 0.004).translate(0, s * (h / 2 - 0.085), 0.006).applyMatrix4(q), bevelBox(0.014, h - 0.18, 0.012, 0.004).translate(s * (w / 2 - 0.085), 0, 0.006).applyMatrix4(q)); } }
  if (g.length) return k.mesh(join(g), m, 0, 0, 0);
}
/** a hung curtain in deep folds, facing its own +z; x is its middle */
export function curtain(k: Kit, w: number, h: number, x: number, y: number, z: number, m: T.Material, rotY = 0, seed = 1, fold = 0.17) {
  const r = mulberry(seed), nx = Math.max(24, Math.round(w / 0.024)), ny = 10, g = new T.PlaneGeometry(w, h, nx, ny), p = g.attributes.position, ph: number[] = [];
  let a = 0; for (let i = 0; i <= nx; i++) { ph.push(a); a += (w / nx / fold) * PI * 2 * (0.75 + r() * 0.5); }
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const n = j * (nx + 1) + i, d = j / ny, s = Math.sin(ph[i]), f = Math.sign(s) * Math.pow(Math.abs(s), 0.7); p.setXYZ(n, p.getX(n) + 0.02 * Math.cos(ph[i] * 1.3) * d, p.getY(n) - (j === ny ? 0.008 * Math.sin(ph[i] * 0.37) : 0), 0.02 + f * (0.03 + 0.035 * d) + 0.02 * Math.sin(ph[i] * 0.21 + d * 1.4)); }
  g.computeVertexNormals(); const o = k.mesh(g, m, x, y + h / 2, z); o.rotation.y = rotY; return o;
}
/** a run of upholstered bench against a wall, from a to b, its seats facing n */
export function banquette(k: Kit, a: T.Vector3, b: T.Vector3, n: T.Vector3, seat: T.Material, base: T.Material) {
  const L = a.distanceTo(b), c = Math.max(1, Math.round(L / 1.15)), w = L / c, ry = Math.atan2(n.x, n.z), S: T.Matrix4[] = [], B: T.Matrix4[] = [], P: T.Matrix4[] = [], D: T.Matrix4[] = [];
  for (let i = 0; i < c; i++) { const p = a.clone().lerp(b, (i + 0.5) / c), at = (f: number, y: number, tilt = 0) => mat(p.x + n.x * f, p.y + y, p.z + n.z * f, ry, 1, tilt); S.push(at(0.3, 0.4)); B.push(at(0.09, 0.72, -0.12)); P.push(at(0.25, 0.16)); for (const [dx, y] of [[-0.3, 0.8], [0, 0.8], [0.3, 0.8], [-0.15, 0.64], [0.15, 0.64]]) D.push(mat(p.x + n.x * (0.158 - (y - 0.72) * 0.12) + n.z * dx * w, p.y + y, p.z + n.z * (0.158 - (y - 0.72) * 0.12) - n.x * dx * w, ry)); }
  k.instances(bevelBox(w - 0.008, 0.15, 0.54, 0.035), seat, S); k.instances(bevelBox(w - 0.008, 0.52, 0.12, 0.04), seat, B); k.instances(new T.BoxGeometry(w, 0.32, 0.44), base, P); k.instances(new T.SphereGeometry(0.011, 6, 4), seat, D).castShadow = false;
}
/** sprinkler heads, smoke detectors and square grilles on a ceiling: each list is [x, y, z] of the ceiling's face */
export function ceilingFittings(k: Kit, o: { sprinklers?: number[][]; smoke?: number[][]; grilles?: number[][]; pipe?: T.Material }) {
  const white = k.flat(0xd9d6cc, 0, 0.55);
  if (o.sprinklers?.length) k.instances(join([new T.CylinderGeometry(0.034, 0.038, 0.008, 14).translate(0, -0.004, 0), new T.CylinderGeometry(0.009, 0.009, 0.05, 8).translate(0, -0.03, 0), new T.CylinderGeometry(0.019, 0.019, 0.004, 12).translate(0, -0.06, 0), new T.BoxGeometry(0.03, 0.03, 0.004).translate(0, -0.043, 0)]), k.flat(0xb9b6ae, 0.8, 0.35), o.sprinklers.map(([x, y, z]) => mat(x, y, z))).castShadow = false;
  if (o.smoke?.length) k.instances(join([new T.CylinderGeometry(0.062, 0.062, 0.018, 20).translate(0, -0.009, 0), new T.CylinderGeometry(0.05, 0.036, 0.024, 20).translate(0, -0.03, 0)]), white, o.smoke.map(([x, y, z]) => mat(x, y, z))).castShadow = false;
  if (o.grilles?.length) { const g: T.BufferGeometry[] = [new T.BoxGeometry(0.6, 0.012, 0.04).translate(0, -0.006, 0.28), new T.BoxGeometry(0.6, 0.012, 0.04).translate(0, -0.006, -0.28), new T.BoxGeometry(0.04, 0.012, 0.6).translate(0.28, -0.006, 0), new T.BoxGeometry(0.04, 0.012, 0.6).translate(-0.28, -0.006, 0)]; for (let i = -4; i <= 4; i++) g.push(new T.BoxGeometry(0.52, 0.004, 0.034).rotateX(0.6).translate(0, -0.006, i * 0.056)); const M = o.grilles.map(([x, y, z, r]) => mat(x, y, z, r ?? 0)); k.instances(join(g), white, M).castShadow = false; k.instances(new T.BoxGeometry(0.54, 0.004, 0.54).translate(0, -0.002, 0), k.flat(0x23221f, 0, 0.95), M).castShadow = false; }
}
/** a hung ceiling of 60 by 120 cm board in a metal grid; a few boards are off colour or stained, as they always are. skip leaves out a board */
export function hungCeiling(k: Kit, x0: number, x1: number, z0: number, z1: number, y: number, board: T.Color, bar: T.Material, seed: number, skip: (x: number, z: number) => boolean = () => false, glow = 0) {
  const r = mulberry(seed), nx = Math.round((x1 - x0) / 1.2), nz = Math.round((z1 - z0) / 0.6), w = (x1 - x0) / nx, d = (z1 - z0) / nz, M: T.Matrix4[] = [], C: T.Color[] = [], bx: T.Matrix4[] = [], bz: T.Matrix4[] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = x0 + (i + 0.5) * w, z = z0 + (j + 0.5) * d; if (skip(x, z)) continue; M.push(mat(x, y + 0.012 + r() * 0.003, z, 0, 1, (r() - 0.5) * 0.006, (r() - 0.5) * 0.004)); const s = 0.93 + r() * 0.09, st = r(); C.push(board.clone().multiplyScalar(s).multiply(st < 0.03 ? new T.Color(0.8, 0.68, 0.5) : st < 0.1 ? new T.Color(0.95, 0.91, 0.82) : new T.Color(1, 1, 1))); bx.push(mat(x, y, z - d / 2)); bz.push(mat(x - w / 2, y, z)); }
  const m = k.flat(0xffffff, 0, 0.97, glow ? { emissive: board.clone().multiplyScalar(glow) as unknown as number, emissiveIntensity: 1 } : {}), im = k.instances(new T.BoxGeometry(w - 0.006, 0.02, d - 0.006), m, M); paintEach(im, M.length, (i) => C[i]); im.castShadow = false;
  k.instances(new T.BoxGeometry(w, 0.012, 0.024), bar, bx).castShadow = false; k.instances(new T.BoxGeometry(0.024, 0.012, d), bar, bz).castShadow = false;
}
/** outlets and switches: [x, y, z, which way the wall faces, 1 for a switch] */
export function plates(k: Kit, at: number[][], color = 0xd8d2c2) {
  if (!at.length) return; const M = at.map(([x, y, z, r]) => mat(x, y, z, r)); k.instances(bevelBox(0.075, 0.118, 0.007, 0.003), k.flat(color, 0, 0.45), M).castShadow = false;
  k.instances(join([new T.BoxGeometry(0.03, 0.03, 0.002).translate(0, 0.024, 0.0045), new T.BoxGeometry(0.03, 0.03, 0.002).translate(0, -0.024, 0.0045)]), k.flat(0x8d887b, 0, 0.6), M).castShadow = false;
}
/** a cast iron radiator, n sections long, standing on y with its back to the wall */
export function radiators(k: Kit, at: [number, number, number, number][], n: number, m: T.Material) {
  const g: T.BufferGeometry[] = []; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.062; for (const z of [-0.052, 0.052]) g.push(new T.CapsuleGeometry(0.021, 0.5, 3, 8).translate(x, 0.36, z)); g.push(bevelBox(0.05, 0.07, 0.17, 0.02).translate(x, 0.63, 0), bevelBox(0.05, 0.06, 0.17, 0.02).translate(x, 0.1, 0)); if (i === 0 || i === n - 1) for (const z of [-0.06, 0.06]) g.push(new T.CylinderGeometry(0.014, 0.022, 0.09, 8).translate(x, 0.045, z)); }
  g.push(new T.CylinderGeometry(0.013, 0.013, 0.16, 8).translate(((n - 1) / 2) * 0.062 + 0.07, 0.08, 0), new T.CylinderGeometry(0.024, 0.024, 0.02, 10).translate(((n - 1) / 2) * 0.062 + 0.07, 0.17, 0), new T.CylinderGeometry(0.012, 0.012, 0.09, 8).rotateZ(PI / 2).translate(((n - 1) / 2) * 0.062 + 0.045, 0.11, 0));
  k.instances(join(g), m, at.map(([x, y, z, r]) => mat(x, y, z, r)));
}
/** a laundry cart: welded wire basket on a tube frame with casters, a rail over it for shirts. Long side along z */
export function wireCart(rail = true) {
  const g: T.BufferGeometry[] = [], rod = (a: [number, number, number], b: [number, number, number], r = 0.0022, s = 4) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), c = new T.CylinderGeometry(r, r, d.length(), s, 1, true); c.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); const m = A.add(B).multiplyScalar(0.5); g.push(c.translate(m.x, m.y, m.z)); };
  const W = 0.3, D = 0.44, y0 = 0.34, y1 = 0.92, i0 = 0.86, X = (t: number) => W * (i0 + (1 - i0) * t), Z = (t: number) => D * (i0 + (1 - i0) * t);
  for (let i = -6; i <= 6; i++) for (const s of [-1, 1]) rod([(i / 6) * X(0), y0, s * Z(0)], [(i / 6) * X(1), y1, s * Z(1)]);
  for (let i = -9; i <= 9; i++) for (const s of [-1, 1]) rod([s * X(0), y0, (i / 9) * Z(0)], [s * X(1), y1, (i / 9) * Z(1)]);
  for (let j = 0; j <= 7; j++) { const t = j / 7, y = y0 + (y1 - y0) * t, r = j === 7 ? 0.007 : 0.0025; for (const s of [-1, 1]) { rod([-X(t), y, s * Z(t)], [X(t), y, s * Z(t)], r, j === 7 ? 6 : 4); rod([s * X(t), y, -Z(t)], [s * X(t), y, Z(t)], r, j === 7 ? 6 : 4); } }
  for (let i = -5; i <= 5; i++) rod([(i / 5) * X(0), y0, -Z(0)], [(i / 5) * X(0), y0, Z(0)]);
  const F = 0.24, G = 0.36, fy = 0.13; for (const s of [-1, 1]) { rod([-F, fy, s * G], [F, fy, s * G], 0.011, 8); rod([s * F, fy, -G], [s * F, fy, G], 0.011, 8); for (const q of [-1, 1]) rod([s * F, fy, q * G], [s * F, y0, q * G], 0.011, 8); }
  if (rail) { for (const s of [-1, 1]) rod([0, y0, s * D], [0, 1.78, s * D], 0.011, 8); rod([0, 1.78, -D], [0, 1.78, D], 0.011, 8); }
  const wheels: T.BufferGeometry[] = []; for (const s of [-1, 1]) for (const q of [-1, 1]) wheels.push(new T.CylinderGeometry(0.05, 0.05, 0.026, 14).rotateZ(PI / 2).translate(s * F, 0.05, q * G), new T.BoxGeometry(0.036, 0.07, 0.05).translate(s * F, 0.1, q * G));
  return { frame: join(g), wheels: join(wheels) };
}
/** a heap of cloth: a soft lump with creases, about 1 across */
export function heap(seed: number) {
  const g = new T.IcosahedronGeometry(0.5, 4), p = g.attributes.position, a = seed * 1.7, u = new T.Vector3();
  for (let i = 0; i < p.count; i++) { u.fromBufferAttribute(p, i).normalize(); const f = 1 + 0.16 * Math.sin(u.x * 5 + a) * Math.sin(u.z * 4 + a * 2) + 0.09 * Math.abs(Math.sin(u.x * 9 + u.y * 7 + a)) + 0.05 * Math.sin(u.z * 17 + u.x * 11 + a); u.multiplyScalar(0.5 * f); if (u.y < -0.12) u.y = -0.12; p.setXYZ(i, u.x, u.y * 0.7, u.z); }
  g.computeVertexNormals(); const n = mergeGeometries([g.deleteAttribute('uv')])!; n.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(p.count * 2), 2)); return n;
}
/** a band that follows a rising line, h tall and t thick: the string of a stair, a ramp's edge */
export function band(pts: T.Vector3[], up: number, down: number, out: (p: T.Vector3) => T.Vector3, t: number) {
  const pos: number[] = [], idx: number[] = [], uv: number[] = [], n = pts.length;
  pts.forEach((p, i) => { const o = out(p).multiplyScalar(t); for (const [s, y] of [[0, up], [1, up], [1, -down], [0, -down]]) { pos.push(p.x + o.x * s, p.y + y, p.z + o.z * s); uv.push(i / 8, y); } });
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + ((j + 1) % 4), c = a + 4, d = b + 4; idx.push(a, c, b, b, c, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}
/** upright bars from [x, y, z], all of one height */
export function bars(k: Kit, at: number[][], h: number, r: number, m: T.Material, square = false) { if (at.length) return k.instances((square ? new T.BoxGeometry(r * 2, h, r * 2) : new T.CylinderGeometry(r, r, h, 7)).translate(0, h / 2, 0), m, at.map(([x, y, z]) => mat(x, y, z))); }
