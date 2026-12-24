/* NEIGHBOURS (round 8, 2026-12-23). GPT 6.3 Astra named six famous buildings that stood alone on an empty plain with a white horizon
   behind them. A New York building has a party wall on each side. This lays a real row along x: brick, brownstone and limestone
   fronts with cornices, sills, lintels, shop fronts and awnings. Every window is instanced, so a whole row is under a dozen draws. */
import * as T from 'three';
import type { Kit } from '../kit';
import * as X from '../textures';
import { terrace } from '../facades';
export function rowX(k: Kit, p: { x0: number; x1: number; z: number; face: 1 | -1; depth?: number; h?: [number, number]; seed?: number; shops?: boolean }) {
  const { x0, x1, z, face, depth = 12, h = [15, 24], seed = 1, shops = true } = p;
  terrace(k, { u0: x0, u1: x1, line: z, face, h, depth, seed, shops: shops ? 0.85 : 0 });
  k.block(x0, x1, face > 0 ? z - depth : z - 0.2, face > 0 ? z + 0.2 : z + depth);
}
