/* NEIGHBOURS (round 8, 2026-12-23). GPT 6.3 Astra named six famous buildings that stood alone on an empty plain with a white horizon
   behind them. A New York building has a party wall on each side. This lays a real row along x: brick, brownstone and limestone
   fronts with cornices, sills, lintels, shop fronts and awnings. Every window is instanced, so a whole row is under a dozen draws. */
import * as T from 'three';
import type { Kit } from '../kit';
import * as X from '../textures';
export function rowX(k: Kit, p: { x0: number; x1: number; z: number; face: 1 | -1; depth?: number; h?: [number, number]; seed?: number; shops?: boolean }) {
  const { x0, x1, z, face, depth = 12, h = [15, 24], seed = 1, shops = true } = p, r = X.mulberry(seed * 53 + 11);
  const walls = [k.pbr('nxRed', X.brick(0x7d4a3a, 61), 0.3, { roughness: 0.9 }), k.pbr('nxBrown', X.brick(0x5c3f33, 62), 0.3, { roughness: 0.9 }), k.pbr('nxBuff', X.brick(0xb59a78, 63), 0.3, { roughness: 0.9 }), k.pbr('nxStone', X.ashlar(0xbdb19a, 64, 3), 0.22, { roughness: 0.88 })];
  const trim = k.pbr('nxTrim', X.plaster(0xcdc2ac, 65), 0.6, { roughness: 0.85 }), dark = k.flat(0x1c2127, 0.4, 0.5), glass = k.flat(0x39495a, 0.55, 0.16), lit = k.pane(), tank = k.pbr('nxTank', X.planks(0x5a4430, 6, 66), 0.8);
  const awn = [0x1f4a3a, 0x6b1f26, 0x1b2f5e].map((c) => k.flat(c, 0, 0.85));
  const at = { g: [] as T.Matrix4[], l: [] as T.Matrix4[], s: [] as T.Matrix4[], t: [] as T.Matrix4[], m: [] as T.Matrix4[] };
  const M = (x: number, y: number, o: number, sx = 1, sy = 1) => new T.Matrix4().makeTranslation(x, y, z + face * o).scale(new T.Vector3(sx, sy, 1));
  for (let x = x0, n = 0; x < x1 - 3; n++) {
    const w = Math.min(x1 - x, 6.4 + r() * 3.4), c = x + w / 2, H = h[0] + r() * (h[1] - h[0]), wall = walls[Math.floor(r() * 4)], g0 = shops ? 4.4 : 1.4;
    k.box(w - 0.04, H, depth, c, H / 2, z - (face * depth) / 2, wall);
    k.box(w + 0.1, 0.5, 0.9, c, H - 0.1, z + face * 0.25, trim); k.box(w, 0.28, 0.5, c, H - 0.75, z + face * 0.15, trim);
    k.box(w, 0.3, 0.3, c, g0 - 0.15, z + face * 0.1, trim);
    const cols = Math.max(2, Math.round(w / 2.3)), step = w / cols, fl = Math.floor((H - g0 - 1.6) / 3.3), rise = (H - g0 - 1.4) / fl;
    for (let f = 0; f < fl; f++) for (let i = 0; i < cols; i++) {
      const wx = x + step * (i + 0.5), wy = g0 + rise * (f + 0.52);
      (r() < 0.3 ? at.l : at.g).push(M(wx, wy, 0.02)); at.s.push(M(wx, wy - 1.05, 0.12)); at.t.push(M(wx, wy + 1.08, 0.08)); at.m.push(M(wx, wy, 0.06, 1, 0.06), M(wx, wy, 0.06, 0.05, 1));
    }
    if (shops) {
      k.box(w - 0.5, 3.3, 0.16, c, 1.9, z + face * 0.06, r() < 0.55 ? lit : glass); k.box(w - 0.3, 0.7, 0.3, c, 3.75, z + face * 0.14, dark);
      for (const s of [-0.5, -0.12, 0.2, 0.5]) k.box(0.12, 3.4, 0.24, c + s * (w - 0.5), 1.8, z + face * 0.12, dark);
      if (r() < 0.6) { const a = k.box(w - 0.7, 0.07, 1.7, c, 3.25, z + face * 0.95, awn[Math.floor(r() * 3)]); a.rotation.x = face * 0.36; }
    } else { k.box(1.5, 2.8, 0.2, c, 1.4, z + face * 0.08, dark); k.box(2.1, 0.3, 0.6, c, 3, z + face * 0.25, trim); for (let i = 0; i < 4; i++) k.box(2, 0.2, 0.34 * (4 - i), c, 0.1 + i * 0.2, z + face * 0.17 * (4 - i), trim); }
    if (r() < 0.45) { const tx = c + (r() - 0.5) * w * 0.4, tz = z - face * (depth * 0.45); for (const s of [-1, 1]) for (const q of [-1, 1]) k.box(0.12, 1.8, 0.12, tx + s * 0.8, H + 0.9, tz + q * 0.8, dark); k.cyl(1.25, 2.6, tx, H + 3.1, tz, tank, 1.25, 14); k.mesh(new T.ConeGeometry(1.4, 0.9, 14), dark, tx, H + 4.8, tz); }
    k.block(x, x + w, face > 0 ? z - depth : z - 0.2, face > 0 ? z + 0.2 : z + depth);
    x += w;
  }
  const pane = new T.BoxGeometry(1.15, 1.9, 0.08);
  if (at.g.length) k.instances(pane, glass, at.g); if (at.l.length) k.instances(pane, lit, at.l);
  k.instances(new T.BoxGeometry(1.5, 0.16, 0.3), trim, at.s); k.instances(new T.BoxGeometry(1.45, 0.26, 0.2), trim, at.t); k.instances(new T.BoxGeometry(1.15, 1.9, 0.06), dark, at.m);
}
