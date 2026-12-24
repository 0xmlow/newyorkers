/* Rooms 52 to 56: Belvedere Castle, the High Bridge, Arthur Avenue, Wave Hill, Gantry Plaza. */
import { vehicle } from '../vehicles';
import * as T from 'three';
import * as X from '../textures';
import { v } from '../kit';
import type { Kit, Mount } from '../kit';
import type { RoomDef } from './types';
import { street, blockFront } from './f';
import { hero } from './heroes';
import { glbs, anamorph, backdropMat } from './a';

const PI = Math.PI;

/* ---------- THE BIG UPGRADE, wave 3c (2026-11-24): helpers for rooms 52, 53, 55 and 56 ----------
   Poly Haven scans (CC0) that wear a sensible colour until their maps land, boards painted in the house fonts,
   and Firefly plates that appear when their file does. Safe in node: the audits build rooms with no DOM. */
const HAS_DOM = typeof window !== 'undefined' && typeof document !== 'undefined' && typeof HTMLImageElement !== 'undefined';
const texL = HAS_DOM ? new T.TextureLoader() : null;
const scans = new Map<string, { s: X.Surface; ready: Promise<unknown> }>();
/* A scan from assets/museum/tex/<room>/<id>_{c,n,r}.webp, world UVs at true size (`metres` is one tile of the photo).
   Until all three maps arrive the surface wears `wait`, about the colour the scan reads as. */
function scan(k: Kit, room: string, id: string, metres: number, paint: () => X.Surface, p: Partial<T.MeshStandardMaterialParameters> & { normal?: number } = {}, wait = 0x888888) {
  if (!texL) return k.pbr(`w3c-${room}-${id}`, paint(), 1 / metres, p);
  let e = scans.get(`${room}/${id}`);
  if (!e) {
    const low = k.o.quality !== 'high', waits: Promise<unknown>[] = [];
    const one = (suf: string, srgb: boolean) => {
      let done: () => void = () => {};
      waits.push(new Promise<void>((r) => (done = r)));
      const t = texL.load(`assets/museum/tex/${room}/${id}_${suf}.webp`, () => done(), undefined, () => done());
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = 8;
      if (srgb) t.colorSpace = T.SRGBColorSpace;
      return t as unknown as T.CanvasTexture;
    };
    const s: X.Surface = { map: one('c', true), normalMap: one('n', false), roughnessMap: low ? undefined : one('r', false) };
    e = { s, ready: Promise.all(waits) };
    scans.set(`${room}/${id}`, e);
  }
  k.pending.push(e.ready);
  const m = k.pbr(`w3c-${room}-${id}`, e.s, 1 / metres, p);
  if (!m.userData.w3c) {
    m.userData.w3c = true;
    const maps = { map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap }, tint = m.color.clone();
    m.map = m.normalMap = m.roughnessMap = null;
    m.color.set(wait);
    void e.ready.then(() => { Object.assign(m, maps); m.color.copy(tint); m.needsUpdate = true; });
  }
  return m;
}
const FONTS = ['900 40px "Archivo"', '800 40px "Archivo Expanded"', '700 40px "JetBrains Mono"', '400 40px "Permanent Marker"'];
/* A painted board: `draw` gets a canvas sized to the board and runs again once the house fonts have loaded. */
function board(k: Kit, w: number, h: number, x: number, y: number, z: number, rotY: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, o: { px?: number; lit?: boolean; double?: boolean } = {}) {
  const W = o.px ?? 1024, H = Math.max(32, Math.round((W * h) / w));
  let m: T.Material;
  if (!HAS_DOM) m = k.flat(0x777777);
  else {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d')!;
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    const paint = () => { g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g, W, H); t.needsUpdate = true; };
    paint();
    if (document.fonts) void Promise.all(FONTS.map((f) => document.fonts.load(f))).then(paint).catch(() => undefined);
    const side = o.double ? T.DoubleSide : T.FrontSide;
    m = o.lit ? new T.MeshBasicMaterial({ map: t, side }) : new T.MeshStandardMaterial({ map: t, roughness: 0.75, side });
  }
  const p = k.mesh(new T.PlaneGeometry(w, h), m, x, y, z, true);
  p.rotation.y = rotY;
  return p;
}
/* Lines of type centred on a board: [text, font size as a share of the board height, font, colour]. */
function lines(g: CanvasRenderingContext2D, W: number, H: number, bg: string, rows: [string, number, string, string][], rule?: string) {
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  if (rule) { g.strokeStyle = rule; g.lineWidth = Math.max(3, H * 0.025); g.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12); }
  const tot = rows.reduce((a, r) => a + r[1] * 1.25, 0);
  let y = H / 2 - (tot * H) / 2;
  for (const [t, s, f, c] of rows) {
    let px = s * H;
    g.font = `${f.replace('PX', String(Math.round(px)))}`;
    while (px > 8 && g.measureText(t).width > W * 0.9) { px -= 2; g.font = f.replace('PX', String(Math.round(px))); }
    g.fillStyle = c; y += s * H * 0.625; g.fillText(t, W / 2, y); y += s * H * 0.625;
  }
}
const ARCH = '900 PXpx "Archivo", sans-serif', EXP = '800 PXpx "Archivo Expanded", "Archivo", sans-serif', MONO = '700 PXpx "JetBrains Mono", monospace', MARK = '400 PXpx "Permanent Marker", cursive';
/* A Firefly plate that does not exist yet (FIREFLY_QUEUE.md): hidden until the file lands, then it shows. */
function ffPlate(k: Kit, url: string, w: number, h: number, x: number, y: number, z: number, rotY: number, lit = true) {
  const o = k.mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: 0x000000 }), x, y, z, true);
  o.rotation.y = rotY;
  o.visible = false;
  texL?.load(url, (t) => {
    if (!k.live) { t.dispose(); return; }
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    o.material = lit ? (w >= 100 ? backdropMat(k, t, false) : new T.MeshBasicMaterial({ map: t, fog: false })) : new T.MeshStandardMaterial({ map: t, roughness: 0.85 });
    o.visible = true;
  }, undefined, () => undefined);
  return o;
}
/* A rough mound: a tapered cylinder whose rim is pushed in and out by a seeded noise, so a rock reads as rock. */
function mound(r0: number, r1: number, h: number, seed: number, amp = 0.16, tile = 8) {
  const g = new T.CylinderGeometry(r0, r1, h, 40, 8), p = g.attributes.position, rnd = X.mulberry(seed);
  const ph = [rnd() * 6, rnd() * 6, rnd() * 6];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z);
    if (r < 0.01) continue;
    const a = Math.atan2(z, x), t = (y / h) + 0.5;
    const n = Math.sin(a * 3 + ph[0]) * 0.5 + Math.sin(a * 7 + t * 4 + ph[1]) * 0.3 + Math.sin(a * 13 + t * 9 + ph[2]) * 0.2;
    const f = 1 + amp * n * (0.4 + 0.6 * Math.sin(t * PI));
    p.setX(i, x * f); p.setZ(i, z * f);
    if (Math.abs(y - h / 2) > 0.01) p.setY(i, y + Math.sin(a * 5 + ph[2]) * h * 0.04);
  }
  /* its own wrapped UVs at true size (the batch's world projection smears on slopes), so it is added as dynamic */
  const uv = g.attributes.uv, rm = (r0 + r1) / 2;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); uv.setXY(i, ((a + PI) * rm) / tile, (p.getY(i) + h / 2 + Math.hypot(p.getX(i), p.getZ(i)) * 0.4) / tile); }
  g.computeVertexNormals();
  return g;
}

/* ---------------- 52 BELVEDERE CASTLE ---------------- */
export const belvedere: RoomDef = {
  id: 'belvedere',
  name: 'The castle on the rock',
  area: 'BELVEDERE CASTLE',
  mood: 'October afternoon',
  color: '#9ab088',
  description: 'Vista Rock, the little castle and its terraces over Turtle Pond and the Great Lawn, the towers of the west side beyond, the works on the ramparts.',
  signatures: 'The granite and schist folly with its tower, the two terraces at different heights, the pond below with turtles and the Delacorte stage, the Great Lawn and the twin towered skyline of Central Park West.',
  build(k, ctx) {
    k.sky({ top: 0x6f9ad8, horizon: 0xdcdfd8, ground: 0x4a5a3a, fog: 0.0013, sun: { az: 4.2, el: 0.45, color: 0xffe6c0, size: 14 }, env: 0.95 });
    k.hemi(0xf2f0e8, 0x3a4a2a, 0.9);
    k.sun(0xffe0b8, 2.2, -50, 46, 40, true, 110);
    /* 2026-11-24 wave 3c: Poly Haven scans (CC0) at true size: Manhattan schist in slate courses for the walls, granite
       blocks for the trim, a real rock face for Vista Rock, stone paths and leafy grass */
    const schist = scan(k, 'belvedere', 'castle_wall_slates', 2.6, () => X.ashlar(0x7a7268, 116, 2), { roughness: 0.9, color: 0xc8c0b8 }, 0x6e6860),
      granite = scan(k, 'belvedere', 'medieval_blocks_02', 2.2, () => X.ashlar(0xa8a090, 117, 3), { color: 0xe0dcd4 }, 0x9a958a),
      lawn = scan(k, 'belvedere', 'lawn', 3.5, () => X.grass(0x5a7a3a, 58), { color: 0x8ec46a }, 0x4e6a34),
      pathM = scan(k, 'belvedere', 'grey_stone_path', 3, () => X.cobble(0xa39a86, 59), {}, 0x8a8478),
      rock = scan(k, 'belvedere', 'rock_wall_10', 8, () => X.ashlar(0x8a847a, 118, 1), { roughness: 0.95, color: 0xc8c4bc, normal: 1.4 }, 0x6a655e),
      iron = k.flat(0x1f242a, 0.7, 0.45),
      wood = k.pbr('bvStage', X.planks(0x6a5a45, 6, 119), 1.0);
    // the park: lawn, the rock outcrop the castle stands on, the pond, the lawn beyond, the west side towers
    k.box(300, 0.4, 300, 0, -0.2, 0, lawn);
    const RY = 9;
    k.mesh(mound(19, 26, RY, 52), rock, 0, RY / 2 - 0.2, 6, true);
    k.water({ y: 0.2, color: 0x2e5a4e, w: 70, d: 44, x: 4, z: -40, amp: 0.4 });
    k.block(-31, 39.5, -62.5, -17.5);
    k.box(70, 0.1, 44, 4, 0.02, -40, k.flat(0x24382c, 0, 0.9));
    k.box(140, 0.3, 120, 0, 0.05, -120, k.pbr('bvGreat', X.grass(0x6a8a3a, 60), 0.06));
    k.skyline({ z: -250, count: 30, spacing: 10, scale: 2.6, base: -1, seed: 120, lit: 0.25, glow: 0.5, tint: 0x8a7a6e, rows: 1, spires: true });
    for (const x of [-40, 60]) { for (const s of [-1, 1]) k.box(10, 40, 10, x + s * 9, 20, -250, k.pbr('bvTwin', X.windows(121, 0.3, 0x9a8a7a, true), 0.12, { emissive: 0xffffff, emissiveIntensity: 0.4, stretch: 0.42 })); k.box(28, 26, 12, x, 13, -250, k.pbr('bvTwin', X.windows(121, 0.3, 0x9a8a7a, true), 0.12, { emissive: 0xffffff, emissiveIntensity: 0.4, stretch: 0.42 })); }
    const rnd = X.mulberry(52);
    for (let i = 0; i < 70; i++) { const a = rnd() * PI * 2, r = 40 + rnd() * 100; const x = Math.cos(a) * r, z = 8 + Math.sin(a) * r; if (z < -20 && z > -64 && Math.abs(x - 4) < 38) continue; if (z < -70) continue; if (Math.hypot(x, z - 40) < 18 || (Math.abs(x - 7) < 7 && z > 10 && z < 44)) continue; k.tree(x, 0, z, { kind: rnd() > 0.7 ? 'column' : 'round', h: 5 + rnd() * 5, r: 2.4 + rnd() * 2.2, leaf: [0x6a8a3a, 0xc88a3a, 0xb8602a, 0x8a7a2a][Math.floor(rnd() * 4)], seed: i, species: (['elm', 'oak', 'maple', 'oak', 'elm', 'linden'] as const)[i % 6] }); }
    // the Delacorte: a ring of seats and a stage by the pond
    for (let i = 0; i < 6; i++) k.mesh(new T.RingGeometry(12 + i * 2, 13.6 + i * 2, 40, 1, PI * 1.15, PI * 0.7), wood, -30, 0.3 + i * 0.6, -40).rotation.x = -PI / 2;
    k.mesh(new T.CylinderGeometry(10, 10, 0.6, 32), wood, -30, 0.3, -40);
    // the castle: the main block on the rock, the tower, the two terraces, the parapets
    const CY = RY, CX = 0, CZ = 12;
    k.box(12, 8, 10, CX, CY + 4, CZ, schist);
    k.box(13, 0.6, 11, CX, CY + 8.2, CZ, granite);
    // the tower stands at the east end (the planned western tower was never built), on the north corner over the pond
    const TWX = CX + 7, TWZ = CZ - 6;
    k.cyl(3.4, 16, TWX, CY + 8, TWZ, schist, 3.4, 12);
    k.mesh(new T.ConeGeometry(3.9, 4.5, 12), scan(k, 'belvedere', 'roof_slates_02', 1.6, () => X.ashlar(0x4a4e58, 131, 4), { roughness: 0.7, color: 0x9aa0aa }, 0x4a4e58), TWX, CY + 18.2, TWZ);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; k.box(0.7, 0.9, 0.7, TWX + Math.cos(a) * 3.3, CY + 16.4, TWZ + Math.sin(a) * 3.3, granite); }
    k.block(TWX - 3.3, TWX + 3.3, TWZ - 3.3, TWZ + 2.6);
    /* round 7, from photographs: the castle is a long low pile with the tower at one end, on a wall that grows out of the cliff.
       A west wing, a stair turret, corbels and slit windows, the retaining wall with its arches, broken rock and trees at its foot. */
    { const WX = CX - 10, WZ = CZ + 1; k.box(8, 5.4, 8, WX, CY + 2.7, WZ, schist); k.box(8.6, 0.45, 8.6, WX, CY + 5.5, WZ, granite); k.block(WX - 4.3, WX + 4.3, WZ - 4.3, WZ + 4.3);
      for (let i = 0; i < 5; i++) k.box(0.8, 0.8, 0.8, WX - 3.8 + i * 1.9, CY + 6.1, WZ - 3.9, granite); for (let i = 0; i < 6; i++) k.box(0.8, 0.8, 0.8, CX - 5.4 + i * 2.1, CY + 8.9, CZ - 5.1, granite);
      const dk = k.flat(0x14130f, 0, 1); for (const x of [WX - 2, WX + 2]) { k.arch(1.8, 3.2, 0.3, x, CY, WZ - 4.05, granite, true, 0.4); k.box(1.7, 2.6, 0.06, x, CY + 1.3, WZ - 4.02, dk); }
      k.cyl(1.3, 20, TWX - 3.2, CY + 10, TWZ - 1.6, schist, 1.3, 12); k.mesh(new T.ConeGeometry(1.7, 3, 12), k.flat(0x4a4e58, 0, 0.7), TWX - 3.2, CY + 21.4, TWZ - 1.6);
      k.torus(3.5, 0.28, TWX, CY + 15.6, TWZ, granite, 24).rotation.x = PI / 2; k.torus(3.45, 0.18, TWX, CY + 8, TWZ, granite, 24).rotation.x = PI / 2;
      for (const y of [4.5, 10, 13]) for (const a of [-PI / 2, -PI / 2 + 0.9, -PI / 2 - 0.9]) { const w = k.box(0.7, 1.9, 0.12, TWX + Math.cos(a) * 3.38, CY + y, TWZ + Math.sin(a) * 3.38, dk); w.rotation.y = -a + PI / 2; }
      k.box(27, 6, 1.2, CX, CY - 3.2, CZ - 19.2, schist); k.box(27.6, 0.4, 1.6, CX, CY - 0.1, CZ - 19.2, granite); for (const x of [-9, 0, 9]) { k.arch(3, 4.4, 0.4, CX + x, CY - 6, CZ - 19.9, granite, true, 0.5); k.box(2.9, 3.8, 0.06, CX + x, CY - 4.1, CZ - 19.84, dk); }
      const rr = X.mulberry(701); for (let i = 0; i < 9; i++) { const x = -20 + i * 5; k.mesh(mound(2.2 + rr() * 1.6, 4.6 + rr() * 2, 4.5 + rr() * 3, 710 + i), rock, x, 1.6 + rr(), -11 - rr() * 3 + Math.abs(x) * 0.32, true); }
      for (let i = 0; i < 30; i++) { const s = i % 2 ? 1 : -1, x = s * (21 + rr() * 26), z = -12 + rr() * 26; if (x < -27 && z < -8) continue; k.tree(x, 0, z, { kind: 'round', h: 9 + rr() * 7, r: 3.4 + rr() * 2.4, leaf: [0x4f7a34, 0x62883a, 0x7a8a3a][i % 3], seed: 720 + i }); } }
    // the weather instruments on the tower: a mast with the flag, the wind vane and the cup anemometer
    k.cyl(0.07, 5, TWX, CY + 22.9, TWZ, iron, 0.07, 6);
    const vane = k.box(1.4, 0.35, 0.05, TWX + 0.6, CY + 24.6, TWZ, iron);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2; k.box(0.5, 0.04, 0.04, TWX + Math.cos(a) * 0.25, CY + 25.3, TWZ + Math.sin(a) * 0.25, iron).rotation.y = -a; }
    k.box(1.6, 0.9, 0.03, TWX + 0.85, CY + 23.4, TWZ, k.flat(0xe8e4dc, 0, 0.8));
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.box(0.8, 0.8, 0.8, CX + s * 6.2, CY + 8.8, CZ - 4.5 + i * 1.8, granite);
    k.arch(2.4, 4, 1.2, CX, CY, CZ - 5, granite, true, 0.8);
    k.arch(2.4, 4, 1.2, CX + 6, CY, CZ, granite, true, 0.8).rotation.y = PI / 2;
    for (const [x, z] of [[CX - 3, CZ - 5.1], [CX + 3, CZ - 5.1]]) { k.box(1.2, 2.4, 0.3, x, CY + 3.6, z, granite); k.box(0.8, 1.8, 0.1, x, CY + 3.6, z - 0.1, k.glass(0xffe0b0, 0.3, 0.1)); }
    k.block(CX - 6.4, CX - 1.4, CZ - 5.4, CZ + 5.4); k.block(CX + 1.4, CX + 6.4, CZ - 5.4, CZ + 5.4);
    k.block(CX - 1.4, CX + 1.4, CZ - 2, CZ + 5.4);
    // the upper terrace on the rock in front of the castle (north, toward the pond) and the lower terrace to the west
    k.box(26, 0.4, 14, CX, CY - 0.2, CZ - 12, granite);
    k.rail(CX, CZ - 18.8, 26, iron, 1.05, 'x', 1.6);
    for (const s of [-1, 1]) k.rail(CX + s * 12.8, CZ - 12, 14, iron, 1.05, 'z', 1.6);
    for (let i = 0; i < 13; i++) k.box(0.9, 1.2, 0.9, CX - 12 + i * 2, CY + 0.6, CZ - 19, granite);
    const LY = RY - 4, LX = -18;
    k.box(14, 0.4, 20, LX, LY - 0.2, CZ - 4, granite);
    k.mesh(mound(9, 12, 6, 53, 0.12), rock, LX, LY - 3.2, CZ - 4, true);
    k.rail(LX - 6.8, CZ - 4, 20, iron, 1.05, 'z', 1.6);
    k.rail(LX, CZ - 13.8, 14, iron, 1.05, 'x', 1.6);
    for (let i = 0; i < 10; i++) k.box(2.4, 0.4, 1.0, CX - 12 + -0.4, CY - 0.2 - (i + 1) * 0.4, CZ - 6 - i * 0.2 + 0, granite);
    for (let i = 0; i < 10; i++) k.box(2.4, 0.4, 1.0, LX + 7 - 0.4, LY - 0.2 + (i + 1) * 0.4, CZ - 10 + i * 0.6, granite);
    // the path up the rock from the lawn: a switchback of steps on the south side
    for (let i = 0; i < 26; i++) k.box(3, 0.35, 1.2, CX + 9 - i * 0.2, 0.17 + i * 0.35, CZ + 12 + 12 - i * 0.9, pathM);
    k.box(3, 0.3, 8, CX + 9 - 5.2, RY - 0.1, CZ + 4, pathM);
    k.box(40, 0.3, 4, 0, 0.05, CZ + 30, pathM);
    // 2026-11-24: the park's own cast iron lamps and benches as models (our Central Park kit), not lathes and boxes
    glbs(k, 'belvedere/cp_gaslamp', { height: 3.6 }, [[-16, 0, CZ + 28, 0], [16, 0, CZ + 28, 0], [CX - 12.4, CY, CZ - 17.6, 0], [CX + 12.4, CY, CZ - 17.6, 0], [LX - 5.6, LY, CZ - 12.6, 0]]);
    for (const [x, y, z] of [[-16, 0, CZ + 28], [16, 0, CZ + 28], [CX - 12.4, CY, CZ - 17.6], [CX + 12.4, CY, CZ - 17.6], [LX - 5.6, LY, CZ - 12.6]]) { k.point(x, y + 3.5, z, 0xffe6c8, 14, 14); k.keepOut.push({ x, z, r: 0.4 }); }
    glbs(k, 'r9/park_bench', { box: [2.0, 0.86, 0.66] }, [[-6, 0, CZ + 32, PI], [6, 0, CZ + 32, PI], [CX - 8, CY, CZ - 7.6, 0], [CX + 8, CY, CZ - 7.6, 0]]);
    for (const [x, z] of [[-6, CZ + 32], [6, CZ + 32], [CX - 8, CZ - 7.6], [CX + 8, CZ - 7.6]]) k.block(x - 1, x + 1, z - 0.35, z + 0.35);
    k.prop('lantern', CX + 12, CY, CZ - 6, { height: 0.9 });
    k.prop('lantern', CX - 12, CY, CZ - 6, { height: 0.9 });
    const turtles: T.Mesh[] = [];
    for (let i = 0; i < 8; i++) { const t = k.mesh(new T.SphereGeometry(0.35, 8, 6), k.flat(0x3a4a2a, 0, 0.9), -10 + i * 4, 0.35, -36 + (i % 3) * 5, true); t.scale.y = 0.4; turtles.push(t); }
    if (!ctx.reduced) k.ticks.push((t) => turtles.forEach((m, i) => { m.position.x += Math.sin(t * 0.3 + i) * 0.004; m.position.z += Math.cos(t * 0.2 + i) * 0.004; }));
    // the open painted wood pavilion on the west, built in place of the western tower Tammany cut in 1870
    { const PX = LX + 3, PZ = CZ + 1.5;
      for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { k.box(0.22, 3, 0.22, PX + dx, LY + 1.5, PZ + dz, wood); k.keepOut.push({ x: PX + dx, z: PZ + dz, r: 0.3 }); }
      for (const dz of [-2, 2]) k.box(4.4, 0.25, 0.25, PX, LY + 2.9, PZ + dz, wood);
      for (const dx of [-2, 2]) k.box(0.25, 0.25, 4.4, PX + dx, LY + 2.9, PZ, wood);
      k.mesh(new T.ConeGeometry(3.6, 1.8, 4), k.pbr('bvSlate', X.ashlar(0x4a4e58, 131, 4), 0.3, { roughness: 0.7 }), PX, LY + 3.95, PZ).rotation.y = PI / 4;
      k.egg(v(PX, LY + 2.4, PZ), { id: 'belvedere-west-tower', title: 'The tower that was never built', year: '1870', text: 'The 1867 plans gave the castle two turreted stone towers, a larger one at the east end and a smaller one at the west. Under Tammany Hall the plan was cut back in November 1870 to save money, the western tower was never built, and the lookout was finished as an open painted wood pavilion. Its two half timbered pavilions rotted away before 1900 and were rebuilt in the 1980s.', clue: 'Stand under the wooden pavilion on the lower terrace.', source: { name: 'Belvedere Castle, Wikipedia', url: 'https://en.wikipedia.org/wiki/Belvedere_Castle' } }, { r: 1.6 }); }
    k.egg(v(CX, CY + 4.4, CZ - 5.4), { id: 'belvedere-cockatrice', title: 'The cockatrice over the door', text: 'Jacob Wrey Mould, the architect who designed the castle with Calvert Vaux, put a bronze cockatrice into the transom over one of its doorways. The name Belvedere is Italian for beautiful view.', clue: 'Look up at the top of the arched door onto the terrace.', source: { name: 'Belvedere Castle, Wikipedia', url: 'https://en.wikipedia.org/wiki/Belvedere_Castle' } }, { r: 1.4 });
    k.egg(vane, { id: 'belvedere-anemometer', title: 'The park\'s official wind', year: '1919', text: 'The castle has been Central Park\'s official weather station since 1919. The wind vane and anemometer on the main tower still record the official wind speed and direction for the park. Temperature and rainfall are measured mostly from equipment in a fenced area just south of the building.', clue: 'Look to the top of the tower, above the cone.', source: { name: 'Belvedere Castle, Central Park Conservancy', url: 'https://www.centralparknyc.org/locations/belvedere-castle' } }, { r: 2.2 });
    k.egg(v(CX - 3, CY + 3.6, CZ - 5.4), { id: 'belvedere-no-windows', title: 'A castle with no windows', text: 'The castle was built as an open air lookout, with no windows or doors at all. In 1919 the U.S. Weather Bureau turned it into a weather station and added the windows, doors and offices. After the bureau left in the 1960s it fell into disrepair until the Conservancy restored it in 1983.', clue: 'Find the glazed windows beside the terrace door.', source: { name: 'Belvedere Castle, Central Park Conservancy', url: 'https://www.centralparknyc.org/locations/belvedere-castle' } }, { r: 1.4 });
    k.egg(v(4, 0.8, -30), { id: 'belvedere-turtle-pond', title: 'Released pets', year: '1987', text: 'The pond under the castle was called Belvedere Lake until it was renamed Turtle Pond in 1987. It sits where the old Croton Aqueduct receiving reservoir of 1842 once was. Most of the park\'s turtles live here, and many of them are former pets released into the park.', clue: 'Look down from the parapet at the turtles in the pond.', source: { name: 'Turtle Pond, Wikipedia', url: 'https://en.wikipedia.org/wiki/Turtle_Pond_(Central_Park)' } }, { r: 3 });
    k.egg(v(CX + 11, 3.5, CZ + 16), { id: 'belvedere-vista-rock', title: 'The fire tower before it', text: 'The castle caps Vista Rock, a 130 foot outcrop of schist and the second highest natural point in the park, after Summit Rock near 83rd Street. A fire tower run by the Croton Aqueduct board already stood on the rock and was demolished to make room for the castle. The sunken transverse road was tunneled through the same rock.', clue: 'Touch the bare rock beside the steps on the way up.', source: { name: 'Belvedere Castle, Wikipedia', url: 'https://en.wikipedia.org/wiki/Belvedere_Castle' } }, { r: 1.8 });
    k.censusWall({ x: CX, y: CY + 2.6, z: CZ + 5.2, rotY: PI, cols: 16, rows: 3, tile: 0.55, gap: 0.05, start: ctx.wallStart(200, 48), pieces: ctx.all, backing: iron });
    k.sign('BELVEDERE  ·  1869  ·  THE WEATHER STATION', 8, 0.6, CX, CY + 4.8, CZ + 5.2, 'transparent', '#e8e0c8', 70, PI);
    /* ---- 2026-11-24 wave 3c ---- */
    // Vista Rock breaks out of the lawn as boulders round its foot (Poly Haven boulder_01, CC0), clear of the steps and the west terrace
    { const at: [number, number, number, number][] = [], r2 = X.mulberry(5201);
      for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2 + r2() * 0.2, r = 24.5 + r2() * 2.5, x = Math.cos(a) * r, z = 6 + Math.sin(a) * r;
        if (x > 0 && x < 14 && z > 8) continue; if (x < -6 && z > -14 && z < 22) continue; if (z < -14 && Math.abs(x) < 14) continue;
        at.push([x, -0.4, z, r2() * 6.3]); k.keepOut.push({ x, z, r: 1.6 }); }
      glbs(k, 'belvedere/ph_boulder_01', { height: 2.4 }, at); }
    // the doors: a real oak and iron door in the terrace arch and the east arch (Poly Haven large_castle_door, CC0)
    glbs(k, 'belvedere/ph_large_castle_door', { height: 3.1 }, [[CX, CY, CZ - 4.75, 0], [CX + 5.75, CY, CZ, PI / 2]]);
    // crenellations along the front and back parapets, a granite string course, arrow slits in the tower
    for (const zf of [CZ - 5.2, CZ + 5.2]) for (let i = -5; i <= 5; i += 2) k.box(0.9, 0.95, 0.7, CX + i, CY + 8.98, zf, granite);
    k.box(12.3, 0.35, 10.3, CX, CY + 6.1, CZ, granite);
    const slitM = k.flat(0x14161a, 0, 0.9);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + 0.3, y = CY + 10 + (i % 2) * 2.6; const sl = k.box(0.12, 1.3, 0.28, TWX + Math.cos(a) * 3.42, y, TWZ + Math.sin(a) * 3.42, slitM); sl.rotation.y = -a; }
    k.cyl(3.6, 0.4, TWX, CY + 15.7, TWZ, granite, 3.6, 12);
    // the Parks sign at the foot of the steps, in the house type on Parks green
    k.box(0.12, 2.4, 0.12, CX + 12.9, 1.2, CZ + 30, iron); k.box(0.12, 2.4, 0.12, CX + 15.1, 1.2, CZ + 30, iron);
    board(k, 2.6, 1.5, CX + 14, 1.75, CZ + 30.08, 0, (g, W, H) => lines(g, W, H, '#1f4a2e', [['BELVEDERE CASTLE', 0.17, EXP, '#ffffff'], ['VISTA ROCK  ·  130 FT', 0.11, MONO, '#d8e8d0'], ['WEATHER STATION SINCE 1919', 0.09, MONO, '#d8e8d0'], ['CENTRAL PARK', 0.12, ARCH, '#ffffff']], '#ffffff'));
    k.block(CX + 12.7, CX + 15.3, CZ + 29.8, CZ + 30.2);
    // the trick: stand in the terrace door and the words on the terrace stand up off the stone (anamorphic floor type)
    anamorph(k, 'BEAUTIFUL VIEW', CX, CZ - 6.4, CY + 1.7, CY + 0.01, 2.6, 2.2, 0.9, '#f4ead2', 150);
    k.egg(v(CX, CY + 0.3, CZ - 10.5), { id: 'belvedere-beautiful-view', title: 'Read it from the door', text: 'Belvedere is Italian for beautiful view, and the castle was built as a lookout with nothing to do but frame one. The letters painted on the terrace are stretched so that, from one spot in the doorway, they stand up off the stone as if printed on the air.', clue: 'Stand in the castle door and look out over the terrace.', source: { name: 'Belvedere Castle, Wikipedia', url: 'https://en.wikipedia.org/wiki/Belvedere_Castle' } }, { r: 2 });
    // Firefly (FIREFLY_QUEUE.md): the Great Lawn and the twin towers of Central Park West as one painted plate past the code skyline
    ffPlate(k, 'assets/museum/tex/belvedere/ff_cpw_backdrop.webp', 640, 160, 10, 62, -300, 0);
    // the works: the parapet screens on the upper terrace, the lower terrace, the castle walls, the lawn path
    const mounts: Mount[] = [];
    for (let i = 0; i < 6; i++) { const x = CX - 10 + i * 4; k.box(3.2, 2.2, 0.16, x, CY + 1.5, CZ - 18.5, iron); mounts.push({ position: v(x, CY + 1.6, CZ - 18.4), rotation: 0, target: v(x, CY + 2, CZ - 12), width: 2.8, height: 1.7, style: 'steel', wash: false }); }
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const z = CZ - 15 + i * 5; k.box(0.16, 2.2, 3.2, CX + s * 12.5, CY + 1.5, z, iron); mounts.push({ position: v(CX + s * 12.4, CY + 1.6, z), rotation: s < 0 ? PI / 2 : -PI / 2, target: v(CX, CY + 2, z), width: 2.8, height: 1.7, style: 'steel', wash: false }); }
    for (let i = 0; i < 4; i++) { const z = CZ - 12 + i * 5; k.box(0.16, 2.2, 3.2, LX - 6.5, LY + 1.5, z, iron); mounts.push({ position: v(LX - 6.4, LY + 1.6, z), rotation: PI / 2, target: v(LX, LY + 2, z), width: 2.8, height: 1.7, style: 'steel', wash: false }); }
    for (const s of [-1, 1]) mounts.push(s < 0 ? { position: v(CX - 10, CY + 4.25, CZ - 3.12), rotation: PI, target: v(CX - 10, CY + 3, CZ - 8.4), width: 3.2, height: 1.8, style: 'gilt', wash: false } : { position: v(CX + 6.2, CY + 4, CZ), rotation: PI / 2, target: v(CX + 14, CY + 3, CZ), width: 3.4, height: 2.0, style: 'gilt', wash: false });
    for (let i = 0; i < 4; i++) { const x = -14 + i * 9.3; k.box(3.6, 2.6, 0.2, x, 1.6, CZ + 32.4, iron); mounts.push({ position: v(x, 1.7, CZ + 32.28), rotation: PI, target: v(x, 2, CZ + 26), width: 3.2, height: 1.9, style: 'steel', wash: false }); }
    return { mounts, /* round 7: the picture everyone knows is from across Turtle Pond, looking up at the castle on its rock */ spawn: v(20, 3, -67), look: v(CX + 2, CY + 5, CZ - 6), eye: 3, bounds: [-30, 52, -76, CZ + 44], style: 'steel', floorY: (x, z) => {
      // the switchback steps up the south face, the upper terrace and castle floor, the west stair, the lower terrace
      if (Math.abs(x - (CX + 9 - 2.6)) < 2.6 && z < CZ + 24.6 && z > CZ + 0.5) return Math.min(RY, ((CZ + 24.6 - z) / 22.5) * RY);
      if (Math.abs(x - (CX + 3.8)) < 1.6 && z <= CZ + 8 && z > CZ - 0.5) return RY;
      if (Math.abs(x - CX) < 13 && z < CZ - 5 && z > CZ - 19) return CY;
      if (Math.abs(x - CX) < 6.4 && z <= CZ + 5.4 && z >= CZ - 5.4) return CY;
      if (Math.abs(x - (LX + 6.6)) < 1.3 && z > CZ - 10.5 && z < CZ - 4) return LY + Math.min(4, ((z - (CZ - 10.5)) / 6.5) * 4);
      if (Math.abs(x - LX) < 7 && z > CZ - 14 && z < CZ + 6) return LY;
      return 0;
    } };
  },
};

/* ---------------- 53 THE HIGH BRIDGE ---------------- */
export const highbridge: RoomDef = {
  id: 'highbridge',
  name: 'The aqueduct walk',
  area: 'THE HIGH BRIDGE',
  mood: 'Blue hour',
  color: '#8898b8',
  description: 'The oldest bridge in the city, an aqueduct on stone arches across the Harlem River, the walk on top from the Bronx to the water tower on the Manhattan bluff.',
  signatures: 'The tall masonry arches on the Bronx bank and the steel arch over the river, the brick paved walkway with iron railings and lamps, the octagonal water tower on the Manhattan cliff, the river and the Deegan below.',
  build(k, ctx) {
    k.sky({ top: 0x223a6e, horizon: 0xc88a70, ground: 0x1a1e26, fog: 0.0022, sun: { az: 4.9, el: 0.02, color: 0xff9a60, size: 18 }, stars: 160, haze: 0.4, env: 0.7 });
    k.hemi(0xb8c8ee, 0x1a1e26, 0.6);
    k.sun(0xffb890, 1.2, -80, 10, -30, true, 90);
    /* 2026-11-24 wave 3c: scans (CC0) at true size: granite ashlar for the 1848 arches and piers, red brick parapets,
       the herringbone brick walk, a real rock face for the Manhattan cliff */
    const stone = scan(k, 'highbridge', 'granite_wall', 3.2, () => X.ashlar(0x8a8070, 122, 3), { roughness: 0.9, color: 0xd8d0c4 }, 0x7a7266),
      brickW = scan(k, 'highbridge', 'red_brick_03', 2.2, () => X.brick(0x8a5a48, 123), {}, 0x7a4a3a),
      pave = scan(k, 'highbridge', 'herringbone_brick', 1.6, () => X.brick(0x9a6a58, 124), { roughness: 0.8 }, 0x8a5a48),
      iron = k.flat(0x1f242a, 0.7, 0.45),
      steel = k.pbr('hbSteel', X.steel(0x4a5058, true, 125), 0.6, { metalness: 0.7, roughness: 0.45 }),
      lawn = k.pbr('hbLawn', X.grass(0x3a5a2a, 61), 0.06),
      asphalt = k.pbr('hbRoad', X.asphalt(0x2a2d31), 0.11),
      warm = k.glow(0xffd8a0);
    const DY = 36, RIVER = 0;
    /* The bridge runs along z: Manhattan (the bluff and the water tower) at -z, the Bronx at +z. The river, the
       Harlem River Drive, the Metro-North tracks, the Deegan and Sedgwick Avenue all run across it, along x. */
    const ZM = -120, ZB = 200, deckLen = ZB - ZM, ZC = (ZM + ZB) / 2;
    // the valley: the river under the steel arch, the Drive on the Manhattan shore, the cliff up to the bluff
    k.water({ y: RIVER, color: 0x24405a, w: 1400, d: 100, x: 0, z: -10, amp: 0.8 });
    k.box(1400, 0.4, 20, 0, 0.25, -70, asphalt);
    const cliff = scan(k, 'highbridge', 'rock_wall_10', 9, () => X.ashlar(0x5a5650, 126, 1), { roughness: 0.95, color: 0xa8a49c }, 0x55524c);
    for (let i = 0; i < 9; i++) { const z0 = -80 - i * 4, z1 = -220; k.box(1400, 4, z0 - z1, 0, 2 + i * 4, (z0 + z1) / 2, cliff); }
    k.box(1400, 0.4, 104, 0, DY - 0.15, -168, lawn);
    // the Bronx flats: the Hudson Line tracks, the Major Deegan, Sedgwick Avenue
    k.box(1400, 0.4, 200, 0, 0.2, 140, lawn);
    k.box(1400, 0.3, 12, 0, 0.3, 50, k.flat(0x4a443e, 0, 0.95));
    for (const z of [47, 48.5, 51.5, 53]) k.box(1400, 0.15, 0.12, 0, 0.5, z, iron);
    k.box(1400, 0.4, 24, 0, 0.3, 68, asphalt);
    k.box(1400, 0.4, 10, 0, 0.3, 122, asphalt);
    /* round 8: the Heights are six storey brick houses over a wooded bluff, not a row of needles, and the Harlem River is narrow */
    k.skyline({ z: -236, count: 40, spacing: 5.4, scale: 1.25, base: DY - 8, seed: 127, lit: 0.45, glow: 1.1, tint: 0x5a4a44, rows: 2, spires: false });
    { const wr = X.mulberry(1848); for (let i = 0; i < 84; i++) { const x = (wr() - 0.5) * 280, u = wr(); if (Math.abs(x) < 9) continue; k.tree(x, 2 + u * (DY - 4), -84 - u * 34 - wr() * 4, { h: 10 + wr() * 6, r: 6 + wr() * 2.4, kind: 'round', seed: i, leaf: [0x3a5a2e, 0x4a6430, 0x5a5a2c][i % 3] }); } }
    k.skyline({ z: 300, count: 22, spacing: 10, scale: 1.4, base: 0, seed: 128, lit: 0.4, glow: 0.9, tint: 0x4a4048, rows: 1 });
    const cars: T.Mesh[] = [];
    for (let i = 0; i < 20; i++) { const hrd = i < 8, d = i % 2 ? 1 : -1; const c = k.mesh(new T.BoxGeometry(4.2, 1.3, 1.8), k.flat([0xd8d0c0, 0x1a1a1a, 0xc62828][i % 3], 0.4, 0.4), -280 + i * 29, 1.1, (hrd ? -70 : 68) + d * 4, true); c.userData.d = d; vehicle(c); cars.push(c); const l = new T.Mesh(new T.BoxGeometry(0.1, 0.2, 1.4), warm); l.position.set(d * 2.1, 0, 0); c.add(l); }
    if (!ctx.reduced) k.ticks.push((_t, dt) => cars.forEach((c) => { c.position.x += c.userData.d * 16 * Math.min(dt, 0.1); if (c.position.x > 300) c.position.x = -300; if (c.position.x < -300) c.position.x = 300; }));
    // the bridge deck: herringbone brick walk, brick and granite parapets, iron rails, Victorian lamps
    k.box(9, 2.4, deckLen, 0, DY - 1.2, ZC, stone);
    k.box(6.4, 0.2, deckLen, 0, DY + 0.1, ZC, pave);
    for (const s of [-1, 1]) { k.box(1.3, 1.2, deckLen, s * 3.85, DY + 0.6, ZC, brickW); k.box(1.4, 0.16, deckLen, s * 3.85, DY + 1.28, ZC, stone); k.rail(s * 3.2, ZC, deckLen, iron, 1.1, 'z', 2.4); }
    k.block(-4.6, -3.1, ZM, ZB); k.block(3.1, 4.6, ZM, ZB);
    // 2026-11-24: the walk's cast iron lamp standards as a model (our own lamppost), instanced; one warm light each
    { const at: [number, number, number, number][] = [];
      for (let z = -100; z <= 180; z += 40) for (const s of [-1, 1]) { at.push([s * 2.75, DY + 0.2, z, s > 0 ? PI : 0]); k.point(s * 2.6, DY + 4.3, z, 0xffd9a8, 22, 16); k.keepOut.push({ x: s * 2.75, z, r: 0.4 }); }
      glbs(k, 'highbridge/lamppost', { height: 4.4 }, at); }
    // the steel arch of 1928 over the river, on two big piers
    const arcPts: T.Vector3[] = []; for (let i = 0; i <= 24; i++) { const t = i / 24; arcPts.push(v(0, RIVER + 4 + Math.sin(t * PI) * (DY - 10), -60 + t * 100)); }
    for (const s of [-1, 1]) { k.curve(arcPts.map((p) => v(p.x + s * 4, p.y, p.z)), 0.6, steel, 24); for (let i = 1; i < 24; i++) k.beam(arcPts[i].clone().setX(s * 4), v(s * 4, DY - 2.4, arcPts[i].z), 0.14, steel, 4); }
    for (let i = 0; i <= 24; i += 2) k.beam(arcPts[i].clone().setX(-4), arcPts[i].clone().setX(4), 0.14, steel, 4);
    for (const z of [-62, 42]) k.box(12, DY - 2, 8, 0, (DY - 2) / 2, z, stone);
    // the surviving 1848 masonry arches: one on the Manhattan side over the Drive, ten on the Bronx side
    const SP = (ZB - 46) / 10;
    for (let j = 1; j <= 10; j++) { const z = 46 + j * SP; if (j < 10) k.box(9, DY - 2, 3.6, 0, (DY - 2) / 2, z, stone); k.arch(SP - 4.2, 29.7, 9, -4.5, 0, z - SP / 2, stone, false, 0.62).rotation.y = PI / 2; }
    k.arch(12, 29.7, 9, -4.5, 0, -74, stone, false, 0.62).rotation.y = PI / 2;
    k.box(9, DY - 2, 4, 0, (DY - 2) / 2, -84, stone);
    // the Bronx end: steps down to a landing on the abutment
    for (let i = 0; i < 12; i++) k.box(6, 0.34, 0.5, 0, DY - 0.17 - i * 0.34, ZB + 0.25 + i * 0.5, stone);
    k.box(30, DY - 4, 22, 0, (DY - 4) / 2, ZB + 17, stone);
    k.box(30, 0.4, 22, 0, DY - 4 + 0.05, ZB + 17, pave);
    // the water tower on the Manhattan bluff, at the bridge end, and its plaza
    const TX = -16, TZ = -142;
    k.mesh(new T.CylinderGeometry(4.6, 5.2, 48, 8), stone, TX, DY + 24, TZ);
    k.mesh(new T.CylinderGeometry(5.6, 4.6, 4, 8), stone, TX, DY + 50, TZ);
    const towerCap = k.mesh(new T.ConeGeometry(5.8, 6, 8), k.pbr('hbCopper', X.patina(0x5f9a8c), 0.6), TX, DY + 55, TZ);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; k.box(0.6, 2.2, 0.3, TX + Math.cos(a) * 4.9, DY + 44, TZ + Math.sin(a) * 4.9, warm).rotation.y = -a; }
    k.point(TX, DY + 46, TZ, 0xffd8a0, 120, 60);
    k.box(40, 0.4, 40, TX, DY + 0.05, TZ, pave);
    k.box(10, 0.4, 4, -2, DY + 0.05, ZM - 1.5, pave);
    k.block(TX - 5.3, TX + 5.3, TZ - 5.3, TZ + 5.3);
    k.crowd([v(-0.6, DY, -110), v(0.6, DY, -20), v(-0.6, DY, 80), v(0.6, DY, 190)], 24, { seed: 53, speed: 1.0, spread: 2.4, animate: !ctx.reduced });
    k.censusWall({ x: -3.22, y: DY + 1.9, z: -20, rotY: PI / 2, cols: 30, rows: 2, tile: 0.55, gap: 0.05, start: ctx.wallStart(1300, 60), pieces: ctx.all, backing: iron });
    k.sign('HIGH BRIDGE  ·  1848  ·  THE CROTON AQUEDUCT', 8, 0.6, 0, DY + 2.6, ZB + 1.5, '#1a1c22', '#e8dcc0', 70, PI, { border: true });
    /* ---- 2026-11-24 wave 3c: built detail on the masonry, benches, the borough line, the water tower dressed ---- */
    // a corbelled cornice under both parapets the whole length, and a granite band at the deck line
    for (const s of [-1, 1]) { k.moulding([[0, 0], [0.5, 0], [0.5, 0.18], [0.32, 0.3], [0.2, 0.55], [0, 0.62]], deckLen, s * 4.5, DY - 0.95, ZC, stone, s > 0 ? 0 : PI); k.box(0.2, 0.4, deckLen, s * 4.55, DY - 2.2, ZC, stone); }
    { const corb: T.Matrix4[] = []; for (let z = ZM + 2; z < ZB; z += 2.4) for (const s of [-1, 1]) corb.push(new T.Matrix4().makeTranslation(s * 4.72, DY - 1.35, z)); k.instances(new T.BoxGeometry(0.42, 0.5, 0.5), stone, corb); }
    // cutwaters on the river face of each Bronx pier, and impost bands where the arches spring
    for (let j = 1; j < 10; j++) { const z = 46 + j * SP; for (const s of [-1, 1]) { const cw = k.mesh(new T.CylinderGeometry(0.01, 2.2, DY - 2, 4, 1), stone, s * 5.3, (DY - 2) / 2, z); cw.rotation.y = PI / 4; cw.scale.set(0.6, 1, 1); } k.box(10, 0.5, 4.2, 0, 29.7 * 0.62 - 0.2, z, stone); }
    // benches along the walk, against the parapet between the lamps (Poly Haven painted_wooden_bench, CC0)
    { const at: [number, number, number, number][] = []; for (let z = -80; z <= 160; z += 40) { const s = (Math.round(z / 40) % 2) ? 1 : -1; at.push([s * 2.55, DY + 0.2, z, s > 0 ? -PI / 2 : PI / 2]); k.keepOut.push({ x: s * 2.55, z, r: 0.9 }); }
      glbs(k, 'highbridge/ph_painted_wooden_bench', { width: 2.0 }, at); }
    // the borough line across the walk, over the river, with the two names
    k.box(6.2, 0.02, 0.18, 0, DY + 0.215, -12, k.flat(0xf4ead2, 0, 0.6));
    board(k, 3.0, 0.7, 3.18, DY + 1.55, -14.5, -PI / 2, (g, W, H) => lines(g, W, H, '#1f4a2e', [['MANHATTAN', 0.42, EXP, '#ffffff']], '#ffffff'));
    board(k, 3.0, 0.7, 3.18, DY + 1.55, -6, -PI / 2, (g, W, H) => lines(g, W, H, '#1f4a2e', [['THE BRONX', 0.42, EXP, '#ffffff']], '#ffffff'));
    board(k, 2.4, 1.3, 2.9, DY + 1.0, ZB - 6, -PI / 2, (g, W, H) => lines(g, W, H, '#1f4a2e', [['HIGH BRIDGE', 0.2, EXP, '#ffffff'], ['CROTON AQUEDUCT  ·  1848', 0.11, MONO, '#d8e8d0'], ['HARLEM RIVER  ·  140 FT BELOW', 0.1, MONO, '#d8e8d0']], '#ffffff'));
    // the water tower: a rusticated base, the arched belvedere openings, a cornice and the lantern on the copper cap
    k.mesh(new T.CylinderGeometry(6.2, 6.6, 3.2, 8), stone, TX, DY + 1.6, TZ);
    for (const y of [DY + 14, DY + 28, DY + 40]) k.mesh(new T.CylinderGeometry(5.05, 5.05, 0.6, 8), stone, TX, y, TZ);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2 + PI / 8; for (const y of [DY + 8, DY + 21, DY + 34]) { const w = k.box(0.25, 2.6, 1.1, TX + Math.cos(a) * 4.72, y, TZ + Math.sin(a) * 4.72, k.flat(0x1a1c22, 0.2, 0.6)); w.rotation.y = -a; } }
    k.mesh(new T.CylinderGeometry(6.0, 5.6, 0.8, 8), stone, TX, DY + 52.4, TZ);
    k.mesh(new T.CylinderGeometry(0.9, 1.1, 2.4, 8), k.pbr('hbCopper', X.patina(0x5f9a8c), 0.6), TX, DY + 59, TZ);
    k.mesh(new T.ConeGeometry(1.1, 2.2, 8), k.pbr('hbCopper', X.patina(0x5f9a8c), 0.6), TX, DY + 61.3, TZ);
    // the trick: from the borough line the word on the walk ahead stands up like a sign (anamorphic floor type)
    anamorph(k, 'MANHATTAN', 0, -12, DY + 1.9, DY + 0.22, 3.2, 1.6, 1.0, '#f4ead2', 170);
    k.egg(v(0, DY + 0.4, -19), { id: 'highbridge-borough-line', title: 'Standing in two boroughs', text: 'The Harlem River is the line between Manhattan and the Bronx, and the High Bridge is the oldest way across it still standing. From the painted line over the water the word on the walk ahead stands up off the bricks; take one step and it lies down flat again.', clue: 'Stand on the white line over the river and look toward the water tower.', source: { name: 'High Bridge (New York City), Wikipedia', url: 'https://en.wikipedia.org/wiki/High_Bridge_(New_York_City)' } }, { r: 2 });
    // Firefly (FIREFLY_QUEUE.md): the Harlem River valley at blue hour, behind the code skyline on both banks
    if (k.night > 0.5) ffPlate(k, 'assets/museum/tex/highbridge/ff_harlem_valley.webp', 620, 150, 0, 60, -280, 0);
    // the eggs
    k.egg(v(0, DY + 2.2, ZB - 2), { id: 'highbridge-oldest', title: 'The oldest bridge in the city', year: '1848', text: 'Water first flowed across the High Bridge on May 30, 1848, carrying the Croton Aqueduct into Manhattan. It is the oldest surviving major bridge in New York City, and is sometimes cited as the oldest bridge of any kind. It cost $963,427.80.', clue: 'Look up at the sign at the Bronx end of the walk.', source: { name: 'High Bridge (New York City), Wikipedia', url: 'https://en.wikipedia.org/wiki/High_Bridge_(New_York_City)' } }, { r: 1.8 });
    k.egg(v(7, DY - 1, -10), { id: 'highbridge-steel-arch', title: 'Five arches gone', year: '1928', text: 'The stone piers standing in the river were a hazard to boats, so the five mid river arches were taken out and replaced by a single steel arch, which began carrying water on April 15, 1928. The original bridge had 15 stone arches. None of the river piers remain.', clue: 'Lean over the parapet in the middle of the river and look down at the steel.', source: { name: 'High Bridge (New York City), Wikipedia', url: 'https://en.wikipedia.org/wiki/High_Bridge_(New_York_City)' } }, { r: 2.4 });
    k.egg(v(-2.6, DY + 0.6, 60), { id: 'highbridge-pipes', title: 'A walk on a water main', year: '1864', text: 'The walkway, finished in 1864, was an incidental feature: the bridge was built first to carry water. Two original pipes of about 33 to 36 inches ran inside it, and a third wrought iron tube about 90 inches across was added in 1861 and 1862. The water stopped for good in 1958.', clue: 'Look at the brick paving under your feet: the pipes run beneath it.', source: { name: 'High Bridge (New York City), Wikipedia', url: 'https://en.wikipedia.org/wiki/High_Bridge_(New_York_City)' } }, { r: 1.6 });
    k.egg(v(-3.85, DY + 1.6, 46 + SP * 2.5), { id: 'highbridge-hundred-feet', title: 'One hundred feet, by law', year: '1839', text: 'A state law passed in May 1839 ruled out a low bridge: the aqueduct had to cross the Harlem River on a bridge at least 100 feet high, or go through a tunnel under it. The deck stands about 140 feet above the river.', clue: 'Find the parapet above the tall stone arches on the Bronx side.', source: { name: 'High Bridge (New York City), Wikipedia', url: 'https://en.wikipedia.org/wiki/High_Bridge_(New_York_City)' } }, { r: 1.8 });
    k.egg(towerCap, { id: 'highbridge-water-tower', title: 'The flush toilet tower', year: '1872', text: 'The 200 foot octagonal water tower was designed by John B. Jervis and built from 1866 to 1872. Water was pumped up to a 47,000 gallon tank to raise the pressure, needed as flush toilets became more common. It left service in 1949, was damaged by arson in 1984, and was later restored.', clue: 'Look up at the top of the tower on the Manhattan bluff.', source: { name: 'High Bridge (New York City), Wikipedia', url: 'https://en.wikipedia.org/wiki/High_Bridge_(New_York_City)' } }, { r: 4 });
    k.egg(v(2.6, DY + 1.2, -40), { id: 'highbridge-circle-line', title: 'Closed for forty years', year: '2015', text: 'By around 1960, debris thrown from the bridge had injured four passengers on Circle Line tour boats passing underneath. The walk closed in the early 1970s and stayed shut until June 9, 2015. At the reopening it was called the only bridge for walkers alone linking Manhattan to the mainland.', clue: 'Stop at the railing above the river channel.', source: { name: 'High Bridge (New York City), Wikipedia', url: 'https://en.wikipedia.org/wiki/High_Bridge_(New_York_City)' } }, { r: 1.6 });
    // the works: panels on the parapets along the walk, on the tower plaza, at the Bronx landing
    const mounts: Mount[] = [];
    for (let i = 0; i < 12; i++) { const z = -100 + i * 18; const s = i % 2 ? 1 : -1; k.box(0.16, 2.0, 3.0, s * 3.4, DY + 1.9, z, iron); mounts.push({ position: v(s * 3.3, DY + 2.0, z), rotation: s < 0 ? PI / 2 : -PI / 2, target: v(0, DY + 2, z), width: 2.8, height: 1.7, style: 'steel', wash: false }); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; const x = TX + Math.cos(a) * 9, z = TZ + Math.sin(a) * 9; k.box(0.2, 3, 3.6, x, DY + 1.8, z, iron).rotation.y = -a + PI / 2; mounts.push({ position: v(x - Math.cos(a) * 0.14, DY + 2.0, z - Math.sin(a) * 0.14), rotation: -a + PI / 2, target: v(TX + Math.cos(a) * 15, DY + 2, TZ + Math.sin(a) * 15), width: 3.2, height: 1.9, style: 'steel', wash: false }); }
    for (let i = 0; i < 4; i++) { const x = -9 + i * 6; k.box(3.6, 2.6, 0.2, x, DY - 4 + 1.7, ZB + 27.6, iron); mounts.push({ position: v(x, DY - 4 + 1.8, ZB + 27.48), rotation: PI, target: v(x, DY - 2, ZB + 20), width: 3.2, height: 1.9, style: 'steel', wash: false }); }
    return { mounts, spawn: v(0.8, DY + 3, 41), look: v(TX * 0.6, DY + 9, TZ), eye: 3, bounds: [-37, 16, -163, ZB + 28], style: 'steel', floorY: (x, z) => { if (z >= ZB && z < ZB + 6 && Math.abs(x) < 3.2) return DY - Math.min(4, ((z - ZB) / 6) * 4); if (z >= ZB + 6) return DY - 4; return DY; } };
  },
};

/* ---------------- 54 ARTHUR AVENUE ---------------- */
export const arthuravenue: RoomDef = {
  id: 'arthuravenue',
  name: 'The market hall',
  area: 'ARTHUR AVENUE',
  mood: 'Saturday morning',
  color: '#c89a5a',
  description: 'The Belmont street of bakeries and butchers, then the covered retail market: stalls under one roof, hanging provolone and salami, the works over the counters.',
  signatures: 'The 1940 market hall with its skylit steel roof, the long aisles of stalls, cheeses and sausages hung from rails, crates of produce, cigar rollers by the door, the avenue of awnings outside.',
  build(k, ctx) {
    k.sky({ top: 0x6f9ad0, horizon: 0xeae8e0, ground: 0x6a6660, fog: 0.0022, sun: { az: 2.8, el: 0.7, color: 0xfff4e6, size: 12 }, env: 0.9 });
    k.hemi(0xf6f0e6, 0x4a4038, 0.85);
    k.sun(0xfff0d8, 1.8, 30, 60, 40, true, 70);
    const brick = k.pbr('aaBrick', X.brick(0x8a5a48, 129), 0.28),
      cream = k.pbr('aaCream', X.plaster(0xe8dcc0, 62), 0.3),
      floorC = k.pbr('aaFloor', X.concrete(0x9a948a, 63), 0.3, { roughness: 0.8 }),
      steel = k.pbr('aaSteel', X.steel(0x4a5058, true, 130), 0.6, { metalness: 0.7 }),
      glass = k.glass(0xffffff, 0.12, 0.05),
      wood = k.pbr('aaWood', X.planks(0x8a6a48, 5, 131), 1.0),
      crate = k.pbr('aaCrate', X.planks(0xb89a6a, 3, 132, 0.3), 0.8),
      green = k.flat(0x2e6a3a, 0, 0.7),
      redA = k.flat(0xb8202a, 0, 0.8),
      cheese = k.flat(0xe8d090, 0, 0.6),
      salami = k.flat(0x7a2a2a, 0, 0.7),
      dark = k.flat(0x1a1c20, 0.5, 0.6),
      warm = k.glow(0xffe0b0);
    // the avenue: a street of low brick buildings with awnings both sides, the market's brick front on the west
    street(k, { w: 16, len: 140, z: 40, x: 0 });
    blockFront(k, { x: 8, z0: 100, count: 12, face: -1, seed: 133, h: [10, 16] });
    for (let i = 0; i < 12; i++) { const z = 100 - i * 8; const m = i % 3 === 0 ? green : i % 3 === 1 ? redA : cream; const aw = k.box(2.6, 0.1, 6, 9.6, 3.6, z, m); aw.rotation.z = 0.25; for (let dz = -2.6; dz <= 2.6; dz += 1.3) k.box(0.05, 0.5, 0.06, 8.6, 3.05, z + dz, m); }
    const MX = -8, MZ = 6, MW = 30, MD = 44, MH = 9;
    k.box(0.6, MH, MD + 8, MX, MH / 2, MZ - MD / 2, brick);
    k.block(MX - 0.4, MX + 0.4, MZ - MD - 4, MZ - 7); k.block(MX - 0.4, MX + 0.4, MZ - 3, MZ + 4);
    k.box(6, 5, 0.8, MX, 2.5, MZ - 5, brick);
    k.arch(5, 4.6, 0.8, MX, 0, MZ - 5, cream, false, 0.8).rotation.y = PI / 2;
    k.box(8, 1.6, 1.2, MX + 0.2, 6.2, MZ - 5, cream);
    k.sign('ARTHUR AVENUE RETAIL MARKET', 7.4, 1.2, MX + 0.42, 6.2, MZ - 5, '#e8dcc0', '#8a2a1a', 90, PI / 2, { border: true });
    for (const s of [-1, 1]) { k.box(0.8, 0.8, 0.8, MX + 1.2, 0.4, MZ - 5 + s * 3.4, wood); k.box(0.6, 0.6, 0.6, MX + 1.2, 1.1, MZ - 5 + s * 3.4, crate); }
    // the hall: brick walls, a skylit steel roof with trusses, the concrete floor
    k.box(MW, 0.4, MD, MX - MW / 2, -0.2, MZ - MD / 2, floorC);
    k.box(MW, MH, 0.6, MX - MW / 2, MH / 2, MZ, brick);
    k.box(MW, MH, 0.6, MX - MW / 2, MH / 2, MZ - MD, brick);
    k.box(0.6, MH, MD, MX - MW, MH / 2, MZ - MD / 2, brick);
    k.block(MX - MW - 0.5, MX - MW + 0.5, MZ - MD, MZ); k.block(MX - MW, MX, MZ - 0.5, MZ + 0.5); k.block(MX - MW, MX, MZ - MD - 0.5, MZ - MD + 0.5);
    for (let z = MZ - 2; z > MZ - MD; z -= 6) { for (const x of [MX - 1, MX - MW + 1]) k.box(0.4, MH, 0.4, x, MH / 2, z, steel); k.box(MW, 0.4, 0.3, MX - MW / 2, MH - 0.2, z, steel); for (let i = 1; i < 6; i++) k.beam(v(MX - MW + i * 5, MH - 0.4, z), v(MX - MW + i * 5 - 2.5, MH + 1.6, z), 0.08, steel, 4), k.beam(v(MX - MW + i * 5, MH - 0.4, z), v(MX - MW + i * 5 + 2.5, MH + 1.6, z), 0.08, steel, 4); }
    const roof = k.box(MW + 1, 0.3, MD + 1, MX - MW / 2, MH + 2.4, MZ - MD / 2, glass); void roof;
    k.box(MW + 1, 0.3, 0.6, MX - MW / 2, MH + 2.4, MZ - MD / 2, steel);
    for (let z = MZ - 6; z > MZ - MD; z -= 12) k.point(MX - MW / 2, MH - 1.5, z, 0xfff0d8, 30, 24);
    // the stalls: two aisles of counters, produce crates, the cheese and salami rails, a cafe corner
    const stall = (x: number, z: number, len: number, kind: number) => {
      k.box(2.2, 1.0, len, x, 0.5, z, wood); k.box(2.4, 0.08, len + 0.2, x, 1.04, z, kind === 2 ? cheese : crate);
      k.block(x - 1.2, x + 1.2, z - len / 2, z + len / 2);
      k.box(2.6, 0.06, len + 0.4, x, 3.4, z, green);
      for (const dz of [-len / 2 + 0.3, len / 2 - 0.3]) k.box(0.06, 3.4, 0.06, x - 1.2, 1.7, z + dz, steel), k.box(0.06, 3.4, 0.06, x + 1.2, 1.7, z + dz, steel);
      k.point(x, 3.0, z, 0xffe6c0, 14, 8);
      const rnd = X.mulberry(54 + Math.round(x * 3 + z));
      if (kind === 0) for (let i = 0; i < len / 0.8; i++) { const cx = x + (rnd() - 0.5) * 1.4, cz = z - len / 2 + 0.4 + i * 0.8; k.box(0.7, 0.4, 0.5, cx, 1.3, cz, crate); for (let j = 0; j < 6; j++) k.sphere(0.1, cx - 0.25 + (j % 3) * 0.25, 1.56, cz - 0.12 + Math.floor(j / 3) * 0.24, [redA, green, k.flat(0xf1c531, 0, 0.6), k.flat(0xe87a2a, 0, 0.6)][Math.floor(rnd() * 4)], 6); }
      if (kind === 1) { k.box(0.04, 0.04, len, x, 3.0, z, steel); for (let i = 0; i < len / 0.5; i++) { const cz = z - len / 2 + 0.25 + i * 0.5; k.cyl(0.11, 0.7 + rnd() * 0.4, x + (i % 2 ? 0.4 : -0.4), 2.5, cz, salami, 0.09, 8); k.beam(v(x + (i % 2 ? 0.4 : -0.4), 3.0, cz), v(x + (i % 2 ? 0.4 : -0.4), 2.9, cz), 0.02, steel, 3); } }
      if (kind === 2) { k.box(0.04, 0.04, len, x, 3.0, z, steel); for (let i = 0; i < len / 0.8; i++) { const cz = z - len / 2 + 0.4 + i * 0.8; k.mesh(new T.SphereGeometry(0.3, 10, 8), cheese, x, 2.4, cz).scale.set(1, 1.5, 1); k.cyl(0.02, 0.5, x, 2.95, cz, steel, 0.02, 4); } for (let i = 0; i < len / 0.7; i++) k.cyl(0.26, 0.2, x + 0.5, 1.2, z - len / 2 + 0.35 + i * 0.7, cheese, 0.26, 12); }
    };
    stall(MX - 6, MZ - 12, 12, 0); stall(MX - 6, MZ - 30, 14, 1); stall(MX - 15, MZ - 12, 12, 2); stall(MX - 15, MZ - 30, 14, 0); stall(MX - 24, MZ - 12, 12, 1); stall(MX - 24, MZ - 30, 14, 2);
    for (let i = 0; i < 4; i++) { const x = MX - 4 - i * 2.6, z = MZ - 40; k.cyl(0.05, 0.7, x, 0.35, z, steel, 0.05, 8); k.cyl(0.4, 0.05, x, 0.72, z, wood, 0.4, 14); k.keepOut.push({ x, z, r: 0.6 }); }
    k.box(3, 1.1, 1.4, MX - 3, 0.55, MZ - 2.6, wood); k.block(MX - 4.5, MX - 1.5, MZ - 3.3, MZ - 1.9);
    k.crowd([v(MX + 2, 0, MZ - 5), v(MX - 4, 0, MZ - 5), v(MX - 10, 0, MZ - 8), v(MX - 10.5, 0, MZ - 24), v(MX - 19.5, 0, MZ - 34), v(MX - 19.5, 0, MZ - 10), v(MX - 28, 0, MZ - 8)], 22, { seed: 54, speed: 0.5, spread: 1.4, animate: !ctx.reduced });
    k.crowd([v(0, 0, 100), v(-1, 0, 40), v(0, 0, -20)], 24, { seed: 55, speed: 1.0, spread: 4, animate: !ctx.reduced });
    k.censusWall({ x: MX - MW + 0.34, y: 4.6, z: MZ - MD / 2, rotY: PI / 2, cols: 40, rows: 5, tile: 0.55, gap: 0.05, start: ctx.wallStart(6500, 200), pieces: ctx.all, backing: dark });
    k.sign('BELMONT  ·  THE MARKET  ·  SINCE 1940', 8, 0.6, MX - MW + 0.34, 7.8, MZ - MD / 2, 'transparent', '#e8dcc0', 70, PI / 2);
    // the works: over the stalls on hanging boards, the end walls, the awnings outside
    const mounts: Mount[] = [];
    for (const [x, z] of [[MX - 6, MZ - 12], [MX - 6, MZ - 30], [MX - 15, MZ - 12], [MX - 15, MZ - 30], [MX - 24, MZ - 12], [MX - 24, MZ - 30]]) { for (const s of [-1, 1]) { k.box(0.1, 1.6, 2.4, x + s * 1.35, 4.6, z, dark); mounts.push({ position: v(x + s * 1.3, 4.6, z), rotation: s < 0 ? PI / 2 : -PI / 2, target: v(x + s * 6, 3, z), width: 2.2, height: 1.4, style: 'oak', wash: false }); } }
    for (let i = 0; i < 4; i++) { const x = MX - 4 - i * 7; mounts.push({ position: v(x, 4.4, MZ - MD + 0.34), rotation: 0, target: v(x, 3, MZ - MD + 8), width: 3.6, height: 2.1, style: 'oak', wash: true }); }
    for (let i = 0; i < 3; i++) { const x = MX - 10 - i * 7; mounts.push({ position: v(x, 4.4, MZ - 0.34), rotation: PI, target: v(x, 3, MZ - 8), width: 3.6, height: 2.1, style: 'oak', wash: true }); }
    for (let i = 0; i < 3; i++) { const z = 30 + i * 16; k.box(0.14, 2.4, 3.4, 7.9, 1.7, z, dark); mounts.push({ position: v(7.8, 1.8, z), rotation: PI / 2, target: v(0, 2, z), width: 3.0, height: 1.8, style: 'black', wash: false }); }
    return { mounts, spawn: v(2, 3, 20), look: v(MX, 4, MZ - 6), eye: 3, bounds: [MX - MW + 1, 7, MZ - MD + 1, 60], style: 'oak' };
  },
};

/* ---------------- 55 WAVE HILL ---------------- */
export const wavehill: RoomDef = {
  id: 'wavehill',
  name: 'The pergola over the river',
  area: 'WAVE HILL',
  mood: 'Late light on the Palisades',
  color: '#a8c8a0',
  description: 'The garden estate in Riverdale: the great lawn, the pergola on the terrace edge, the conservatory, and across the Hudson the cliffs of the Palisades catching the last sun.',
  signatures: 'The long timber pergola on the terrace edge, the flower garden with its rustic fence, the glass conservatory, the fieldstone house, the lawn falling to the river and the wall of the Palisades beyond.',
  build(k, ctx) {
    k.sky({ top: 0x5f8fd0, horizon: 0xf4d6a8, ground: 0x3a4a34, fog: 0.0016, sun: { az: 4.8, el: 0.16, color: 0xffc888, size: 20 }, haze: 0.35, env: 0.9 });
    k.hemi(0xfff0dc, 0x2a3a24, 0.8);
    k.sun(0xffd0a0, 2.2, -80, 26, 10, true, 100);
    /* 2026-11-24 wave 3c: scans (CC0) at true size: the fieldstone of the house and terrace walls, weathered timber for
       the pergola, gravel walks, leafy lawn */
    const lawn = scan(k, 'wavehill', 'lawn', 3.5, () => X.grass(0x4a7a3a, 64), { color: 0x8ec46a }, 0x4a6a34),
      stone = scan(k, 'wavehill', 'stacked_stone_wall', 2.6, () => X.ashlar(0x7a7268, 134, 2), { roughness: 0.9 }, 0x7a7064),
      timber = scan(k, 'wavehill', 'weathered_planks', 2.0, () => X.planks(0x8a7a5a, 4, 135, 0.3), { color: 0xd8c8b0 }, 0x7a6a52),
      gravel = scan(k, 'wavehill', 'gravel_floor_02', 2.4, () => X.cobble(0xa39a86, 65), { color: 0xb4aa98 }, 0x9a9282),
      glass = k.glass(0xdcecf6, 0.12, 0.04),
      white = k.flat(0xe9e6df, 0.05, 0.6),
      iron = k.flat(0x1f242a, 0.7, 0.45),
      cliff = k.pbr('palisades', X.ashlar(0x6a5a50, 136, 1), 0.06, { roughness: 0.95 }),
      bloom = [k.flat(0xd83a6a, 0, 0.8), k.flat(0xf1c531, 0, 0.8), k.flat(0xe8e2f0, 0, 0.8), k.flat(0x8a3ad8, 0, 0.8), k.flat(0xe87a2a, 0, 0.8)];
    // the estate slope, the river far below, the Palisades across
    k.box(240, 0.4, 200, 0, -0.2, 0, lawn);
    for (let i = 0; i < 12; i++) k.box(240, 3, 12, 0, -1.6 - i * 3, -70 - i * 12, lawn);
    k.water({ y: -40, color: 0x2e4a5c, w: 600, d: 400, z: -320, amp: 1.2 });
    k.box(600, 90, 60, 0, 5, -520, cliff);
    for (let i = 0; i < 20; i++) k.box(30, 90 + (i % 3) * 8, 30, -300 + i * 31, 6 + (i % 3) * 4, -530 + (i % 2) * 14, cliff);
    k.box(600, 3, 80, 0, 50, -540, k.pbr('whWoods', X.grass(0x2a4a2a, 66), 0.05));
    const rnd = X.mulberry(55);
    for (let i = 0; i < 50; i++) { const x = (rnd() - 0.5) * 220, z = 20 + rnd() * 80; if (Math.abs(x) < 26 && z < 60) continue; k.tree(x, 0, z, { kind: rnd() > 0.6 ? 'column' : 'round', h: 6 + rnd() * 6, r: 2.8 + rnd() * 2.6, leaf: [0x4a7a3a, 0x6a8a3a, 0xb8702a][Math.floor(rnd() * 3)], seed: i, species: (['oak', 'elm', 'maple', 'linden', 'oak', 'pine'] as const)[i % 6] }); }
    for (let i = 0; i < 12; i++) { const x = -110 + i * 20; k.tree(x, -6, -74, { kind: 'round', h: 5 + rnd() * 3, r: 3 + rnd() * 2, leaf: 0x3a6a2a, seed: 100 + i, species: i % 2 ? 'oak' : 'maple' }); }
    // the terrace and the pergola along its edge: stone piers, timber beams, climbing vines and hanging flowers
    const PZ = -60, PL = 60;
    k.box(PL + 10, 0.6, 10, 0, 0.3, PZ + 2, gravel);
    k.box(PL + 10, 1.4, 0.8, 0, 0.7, PZ - 3, stone);
    k.block(-PL / 2 - 5, PL / 2 + 5, PZ - 3.6, PZ - 2.4);
    for (let i = 0; i <= 10; i++) { const x = -PL / 2 + i * (PL / 10); for (const dz of [0, 5]) { k.box(0.9, 3.4, 0.9, x, 2.0, PZ - 2 + dz, stone); k.keepOut.push({ x, z: PZ - 2 + dz, r: 0.7 }); } k.box(0.3, 0.3, 6.4, x, 3.9, PZ + 0.5, timber); }
    k.box(PL + 1, 0.3, 0.4, 0, 3.9, PZ - 2, timber); k.box(PL + 1, 0.3, 0.4, 0, 3.9, PZ + 3, timber);
    for (let x = -PL / 2 + 0.6; x < PL / 2; x += 1.2) k.box(0.16, 0.24, 7, x, 4.15, PZ + 0.5, timber);
    /* round 7: the vines were forty green balls. Keep the seeded numbers, then hang real leaf: scanned shrub laid along the
       beams and fern spilling between them, with wisteria racemes of small flowers under the timber. */
    { const at: [number, number, number, number][] = [], spill: [number, number, number, number][] = [];
      for (let i = 0; i < 40; i++) { const x = -PL / 2 + rnd() * PL, z = PZ - 2 + rnd() * 6; rnd(); rnd(); const hang = rnd() > 0.5; if (hang) rnd();
        if (i % 2) at.push([x, 4.12, z, i * 1.3]); else spill.push([x, 4.2, z, i * 0.9]);
        if (hang) { const m: T.Matrix4[] = []; for (let j = 0; j < 26; j++) { const f = j / 26, a = j * 2.4, r = 0.15 * (1 - f); m.push(new T.Matrix4().compose(v(x + Math.cos(a) * r, 3.95 - f * 0.75, z + Math.sin(a) * r), new T.Quaternion(), v(1, 0.8, 1).multiplyScalar(1 - f * 0.55))); } k.instances(new T.IcosahedronGeometry(0.045, 0), k.flat([0x9a86c8, 0xb9a9dc, 0xe6e0f0][i % 3], 0, 0.8), m); } }
      glbs(k, 'wavehill/ph_shrub_02', { length: 3.0 }, at); glbs(k, 'wavehill/ph_fern_02', { width: 2.6 }, spill); }
    // the benches under the pergola (Poly Haven painted_wooden_bench, CC0), facing the river
    glbs(k, 'wavehill/ph_painted_wooden_bench', { width: 2.0 }, [[-20, 0.6, PZ + 1.4, PI], [0, 0.6, PZ + 1.4, PI], [20, 0.6, PZ + 1.4, PI]]);
    for (const x of [-20, 0, 20]) k.block(x - 1, x + 1, PZ + 1.05, PZ + 1.75);
    // the flower garden inside a rustic fence, the conservatory, the fieldstone house
    const GZ = -20;
    for (let i = 0; i < 60; i++) { const x = -18 + rnd() * 36, z = GZ - 10 + rnd() * 20; k.box(0.9, 0.5, 0.9, x, 0.25, z, k.flat(0x3a6a2a, 0, 0.9)); for (let j = 0; j < 5; j++) k.sphere(0.12, x + (rnd() - 0.5) * 0.8, 0.6 + rnd() * 0.3, z + (rnd() - 0.5) * 0.8, bloom[Math.floor(rnd() * 5)], 5); }
    for (const s of [-1, 1]) { k.box(40, 0.06, 0.06, 0, 0.9, GZ + s * 11, timber); for (let x = -20; x <= 20; x += 2) k.box(0.1, 1.0, 0.1, x, 0.5, GZ + s * 11, timber); k.box(0.06, 0.06, 22, s * 20, 0.9, GZ, timber); }
    k.block(-20.5, 20.5, GZ - 11.5, GZ - 10.5); k.block(-20.5, 20.5, GZ + 10.5, GZ + 11.5); k.block(-20.5, -19.5, GZ - 11, GZ + 11); k.block(19.5, 20.5, GZ - 11, GZ + 11);
    k.box(2.4, 0.3, 24, 0, 0.1, GZ, gravel);
    const CX = 34, CZ = -30;
    k.box(14, 0.4, 10, CX, 0.2, CZ, stone);
    for (let i = 0; i < 8; i++) { const a = -PI / 2 + (i / 7) * PI; for (let j = 0; j <= 10; j++) { const z = CZ - 5 + j; k.box(0.08, 0.08, 1.0, CX + Math.cos(a) * 6, 0.4 + Math.sin(a) * 6 + 0.4, z, white); } }
    k.mesh(new T.CylinderGeometry(6, 6, 10, 16, 1, true, 0, PI), glass, CX, 0.8, CZ).rotation.set(PI / 2, 0, PI / 2);
    k.block(CX - 6.4, CX + 6.4, CZ - 5.4, CZ + 5.4);
    for (let i = 0; i < 12; i++) k.mesh(new T.SphereGeometry(0.5 + rnd() * 0.4, 7, 5), k.flat(0x3a7a3a, 0, 0.9), CX - 5 + rnd() * 10, 0.8, CZ - 4 + rnd() * 8);
    k.box(24, 8, 14, -40, 4, -20, stone);
    k.mesh(new T.ConeGeometry(15, 5, 4), scan(k, 'wavehill', 'roof_slates_02', 1.6, () => X.steel(0x3a3a40, false, 137), { color: 0xa8acb4 }, 0x4a4c52), -40, 10.5, -20).rotation.y = PI / 4;
    for (let i = 0; i < 4; i++) { k.box(1.2, 1.8, 0.2, -48 + i * 5.3, 3.2, -12.9, k.glass(0xffe0b0, 0.3, 0.1)); k.box(1.2, 1.8, 0.2, -48 + i * 5.3, 6.0, -12.9, k.glass(0xffe0b0, 0.3, 0.1)); }
    k.block(-52, -28, -27, -13);
    k.box(6, 0.3, 40, -40, 0.05, 6, gravel);
    /* ---- 2026-11-24 wave 3c ---- */
    // Wave Hill's own lawn chairs, set out on the grass facing the river and the Palisades (Poly Haven gallinera_chair, CC0)
    { const at: [number, number, number, number][] = [];
      for (const [x, z, r] of [[-30, 6, 0.3], [-27, 7.5, -0.2], [-12, 12, 0.1], [-9.5, 13, -0.3], [26, 4, 0.2], [29, 5.5, -0.1], [40, 14, 0.4], [43, 13, -0.2]]) { at.push([x, 0, z, PI + r]); k.keepOut.push({ x, z, r: 0.5 }); }
      glbs(k, 'wavehill/ph_gallinera_chair', { height: 1.0 }, at); }
    // the palms of the Palm House and the potted collection on the conservatory steps and the terrace (CC0 and our Central Park kit)
    glbs(k, 'wavehill/cp_palm', { height: 5.2 }, [[CX - 3, 0.4, CZ - 1.5, 0], [CX + 3, 0.4, CZ + 1.5, 1.4], [CX, 0.4, CZ + 3.2, 2.2]]);
    glbs(k, 'wavehill/ph_potted_plant_01', { height: 1.5 }, [[CX - 8, 0, CZ - 4.6, 0], [CX - 8, 0, CZ + 4.6, 1], [-PL / 2 - 3, 0.6, PZ + 4.5, 2], [PL / 2 + 3, 0.6, PZ + 4.5, 0.5]]);
    glbs(k, 'wavehill/ph_potted_plant_02', { height: 1.0 }, [[CX - 7.6, 0, CZ - 2, 0], [CX - 7.6, 0, CZ + 2, 2], [-PL / 2 - 4.4, 0.6, PZ + 4.5, 1], [PL / 2 + 4.4, 0.6, PZ + 4.5, 3]]);
    { const at: [number, number, number, number][] = []; for (let i = 0; i < 10; i++) at.push([CX - 7.2, 0.42, CZ - 4.5 + i, i * 0.7]); glbs(k, 'wavehill/ph_planter_pot_clay', { height: 0.34 }, at); }
    glbs(k, 'wavehill/ph_fern_02', { width: 1.6 }, [[CX - 4, 0.4, CZ + 2.5, 0], [CX + 4, 0.4, CZ - 2.5, 2], [CX + 1, 0.4, CZ - 3.6, 4]]);
    glbs(k, 'wavehill/ph_watering_can_metal_01', { length: 0.45 }, [[CX - 7.3, 0, CZ + 0.4, 0.6]]);
    // the flower garden's borders as real shrubs (Poly Haven shrub_02, CC0) along both long sides inside the cedar fence
    glbs(k, 'wavehill/ph_shrub_02', { length: 2.2 }, [[-12, 0, GZ - 8.6, 0], [12, 0, GZ - 8.6, 0], [-12, 0, GZ + 8.6, PI], [12, 0, GZ + 8.6, PI]]);
    // the house dressed: window frames with depth, a cornice, two chimneys
    { const frame = k.flat(0xe8e4da, 0, 0.6); for (let i = 0; i < 4; i++) for (const y of [3.2, 6.0]) { const x = -48 + i * 5.3; k.box(1.5, 0.12, 0.3, x, y - 1.0, -12.85, frame); k.box(1.5, 0.12, 0.3, x, y + 1.0, -12.85, frame); for (const dx of [-0.66, 0.66]) k.box(0.12, 2.0, 0.3, x + dx, y, -12.85, frame); k.box(1.24, 0.06, 0.24, x, y, -12.84, frame); k.box(1.8, 0.16, 0.42, x, y - 1.12, -12.8, stone); }
      k.box(24.6, 0.4, 14.6, -40, 8.2, -20, frame);
      for (const x of [-47, -33]) k.box(1.4, 4, 1.4, x, 11.5, -22, stone);
    }
    // signs in the house type: the gate board and the conservatory plaque
    board(k, 2.8, 1.4, -PL / 2 - 6.6, 1.7, PZ + 6.2, PI / 2, (g, W, H) => lines(g, W, H, '#2a3a2a', [['WAVE HILL', 0.24, EXP, '#f4ead2'], ['PUBLIC GARDEN AND CULTURAL CENTER', 0.08, MONO, '#d8e0c8'], ['RIVERDALE  ·  THE BRONX', 0.1, ARCH, '#f4ead2']], '#c8b890'));
    k.box(0.14, 2.6, 0.14, -PL / 2 - 6.66, 1.3, PZ + 5.0, iron); k.box(0.14, 2.6, 0.14, -PL / 2 - 6.66, 1.3, PZ + 7.4, iron); k.block(-PL / 2 - 6.8, -PL / 2 - 6.5, PZ + 4.8, PZ + 7.6);
    board(k, 2.6, 0.7, CX - 6.45, 3.3, CZ, -PI / 2, (g, W, H) => lines(g, W, H, '#f4ead2', [['MARCO POLO STUFANO', 0.26, EXP, '#2a3a2a'], ['CONSERVATORY', 0.22, MONO, '#2a3a2a']], '#2a3a2a'));
    // the trick: stand at the end of the walk and the word on the lawn stands up against the river (anamorphic type)
    anamorph(k, 'THE HUDSON', 0, 12, 1.7, 0.02, 2.4, 2.0, 0.8, '#f4ead2', 170);
    k.egg(v(0, 0.3, 6), { id: 'wavehill-the-hudson', title: 'Words on the grass', text: 'Wave Hill sits on a ridge over the Hudson, with the cliffs of the Palisades across the water in New Jersey. The words mown into this lawn are stretched so that from one spot, at the end of the gravel walk, they stand upright like a sign hung over the river.', clue: 'Stand at the end of the gravel walk south of the flower garden and look north.', source: { name: 'Wave Hill, Wikipedia', url: 'https://en.wikipedia.org/wiki/Wave_Hill' } }, { r: 2 });
    // Firefly (FIREFLY_QUEUE.md): the Palisades at sunset as a painted plate on the cliff wall across the river
    ffPlate(k, 'assets/museum/tex/wavehill/ff_palisades.webp', 620, 120, 0, 18, -488, 0);
    // the great American elm on the lawn, older than the estate
    k.tree(14, 0, 14, { h: 17, r: 8, species: 'elm', seed: 211 });
    k.egg(v(14, 6, 14), { id: 'wavehill-elm', title: 'Older than the estate', year: '1985', text: 'An American elm on the grounds predates the development of the estate itself. It was named a Great Tree of New York City in 1985. Dutch elm disease severely reduced the species in the twentieth century.', clue: 'Find the biggest tree on the lawn and look up into it.', source: { name: 'Wave Hill, Wikipedia', url: 'https://en.wikipedia.org/wiki/Wave_Hill' } }, { r: 3 });
    k.egg(v(-40, 6, -12.6), { id: 'wavehill-tenants', title: 'Roosevelt, Twain, Toscanini', year: '1901', text: 'The fieldstone house was built in 1843 by the lawyer William Lewis Morris. Theodore Roosevelt\'s family rented it for the summers of 1870 and 1871, Mark Twain leased it from 1901 to 1903, and the conductor Arturo Toscanini lived here from 1942 to 1945. From 1950 to 1956 it housed the chief members of the British delegation to the United Nations.', clue: 'Look at the upper windows of the stone house.', source: { name: 'Wave Hill, Wikipedia', url: 'https://en.wikipedia.org/wiki/Wave_Hill' } }, { r: 2 });
    k.egg(v(-52.2, 3, -20), { id: 'wavehill-armor-hall', title: 'A hall built for armor', text: 'The ichthyologist Bashford Dean, who leased the house, built Armor Hall, a stone addition he used as a private museum. Today paid concerts are held in Armor Hall on some Sunday afternoons.', clue: 'Walk round to the far end wall of the house.', source: { name: 'Wave Hill, Wikipedia', url: 'https://en.wikipedia.org/wiki/Wave_Hill' } }, { r: 2 });
    k.egg(v(-28, 0.6, 12), { id: 'wavehill-bowling', title: 'Bowling under the lawn', year: '1910', text: 'George Walbridge Perkins, a partner of J.P. Morgan, bought Wave Hill in 1903. In 1910 he added an underground recreation building with a bowling alley. His family deeded the estate to the city in 1960, and it was called Perkins Garden until 1987.', clue: 'Stand on the lawn south of the house and look at the ground.', source: { name: 'Wave Hill, Wikipedia', url: 'https://en.wikipedia.org/wiki/Wave_Hill' } }, { r: 1.8 });
    k.egg(v(CX, 4, CZ), { id: 'wavehill-conservatory', title: 'Greenhouses since Huxley', text: 'The publisher William Henry Appleton, who owned the house from 1866 to 1903, added greenhouses and gardens, and Thomas Henry Huxley, who helped bring Darwin\'s theory of evolution to public attention, visited in those years. Today the Marco Polo Stufano Conservatory holds the Palm House, the Tropical House and a Cactus and Succulent House with more than 1,100 container grown plants.', clue: 'Look up into the glass of the conservatory.', source: { name: 'Wave Hill, Wikipedia', url: 'https://en.wikipedia.org/wiki/Wave_Hill' } }, { r: 2.4 });
    k.egg(v(0, 1.1, GZ + 11), { id: 'wavehill-flower-garden', title: 'Once a rose garden', year: '1969', text: 'The Flower Garden, enclosed by a rustic cedar fence, was a formal rose garden until a transformation began in 1969. It was remade in the Arts and Crafts style popular in the late nineteenth and early twentieth centuries, with each bed given its own subtle colour theme and a symmetry best seen from above.', clue: 'Look at the rustic fence around the flower beds.', source: { name: 'Flower Garden, Wave Hill', url: 'https://www.wavehill.org/discover/gardens/flower-garden' } }, { r: 1.6 });
    k.censusWall({ x: -40, y: 3.0, z: -12.7, rotY: 0, cols: 16, rows: 2, tile: 0.55, gap: 0.05, start: ctx.wallStart(1000, 32), pieces: ctx.all, backing: iron });
    k.crowd([v(-40, 0, 24), v(-30, 0, -4), v(-10, 0, -8), v(10, 0, -8), v(20, 0, -34), v(0, 0, -57), v(-24, 0, -57)], 14, { seed: 56, speed: 0.6, spread: 2, animate: !ctx.reduced });
    // the works: between the pergola piers facing the terrace, in the garden on easels, the conservatory, the house wall
    const mounts: Mount[] = [];
    for (let i = 0; i < 10; i++) { const x = -PL / 2 + PL / 20 + i * (PL / 10); mounts.push({ position: v(x, 2.0, PZ - 2.6), rotation: 0, target: v(x, 2, PZ + 4), width: 2.8, height: 1.7, style: 'white', wash: false }); k.box(3.2, 2.2, 0.16, x, 2.0, PZ - 2.7, white); }
    for (let i = 0; i < 6; i++) { const x = -15 + i * 6, z = GZ + 12.6; for (const dx of [-0.7, 0.7]) k.beam(v(x + dx, 0, z + 0.4), v(x, 2.6, z), 0.05, timber, 4); k.beam(v(x, 0, z - 0.7), v(x, 2.6, z), 0.05, timber, 4); mounts.push({ position: v(x, 1.7, z - 0.1), rotation: PI, target: v(x, 2, z - 6), width: 2.4, height: 1.8, style: 'oak', wash: false }); }
    for (let i = 0; i < 3; i++) { const z = CZ - 3 + i * 3; mounts.push({ position: v(CX - 6.6, 1.9, z), rotation: -PI / 2, target: v(CX - 10.5, 2, z), width: 2.4, height: 1.4, style: 'white', wash: false }); k.box(0.12, 1.8, 2.8, CX - 6.5, 1.9, z, white); }
    for (let i = 0; i < 3; i++) { const x = -48 + i * 8; mounts.push({ position: v(x, 1.8, -12.8), rotation: 0, target: v(x, 2, -4), width: 3.2, height: 1.9, style: 'oak', wash: false }); }
    return { mounts, spawn: v(-PL / 2 + 0.6, 3, PZ + 0.6), look: v(PL / 2, 3.2, PZ + 0.6), eye: 3, bounds: [-70, 60, PZ - 2, 60], style: 'white' };
  },
};

/* ---------------- 56 GANTRY PLAZA ---------------- */
export const gantry: RoomDef = {
  id: 'gantry',
  name: 'The gantries',
  area: 'GANTRY PLAZA',
  mood: 'Neon on the water',
  color: '#e05a5a',
  description: 'The Long Island City waterfront: the two iron transfer gantries, the piers reaching into the East River, the great neon sign, the whole Midtown skyline across the water at night.',
  signatures: 'The pair of black riveted gantry frames with their lettering, four long piers with benches and lounge chairs, the red neon bottle sign on its frame, the towers of Midtown mirrored in the river.',
  daylit: false,
  build(k, ctx) {
    k.sky({ top: 0x0e1630, horizon: 0x4a4a6a, ground: 0x0a0c14, fog: 0.0016, stars: 320, env: 0.6 });
    k.hemi(0xb8c8ee, 0x0e1018, 0.5);
    k.sun(0xc8d0ff, 0.4, 60, 50, -40, true, 90);
    /* 2026-11-24 wave 3c: scans (CC0): the gantries in rusted and blacked steel plate, real decking on the piers,
       concrete pavers on the esplanade */
    const iron = scan(k, 'gantry', 'rust_coarse_01', 2.4, () => X.steel(0x1e2024, true, 138), { metalness: 0.45, roughness: 0.65, color: 0x9a8a80 }, 0x3a3430),
      deck = scan(k, 'gantry', 'wood_floor_deck', 2.5, () => X.boardwalk(0x6a5a48), {}, 0x5a4a3a),
      pave = scan(k, 'gantry', 'concrete_pavers', 2.5, () => X.pavers(0x7a7a76, 67), {}, 0x6a6a66),
      lawn = k.pbr('gpLawn', X.grass(0x2e4a2a, 68), 0.06),
      steel = k.flat(0x8c98a4, 0.9, 0.3),
      neon = k.glow(0xff3a3a),
      warm = k.glow(0xffe0b0),
      dark = k.flat(0x111216, 0.5, 0.6),
      glassT = k.pbr('gpGlass', X.windows(139, 0.55, 0x3a4a6a, false), 0.11, { emissive: 0xffffff, emissiveIntensity: 1.2, roughness: 0.3, metalness: 0.5, stretch: 0.42 });
    // the river, and Midtown across it as the real towers in their real order from Long Island City (2026-10-28):
    // the UN Secretariat dead ahead with Trump World Tower beside it, Chrysler, One Vanderbilt and the Empire State
    // to the south (left), Citicorp and 432 Park to the north (right). A dim generic row behind fills the gaps.
    k.water({ y: -1.6, color: 0x14243a, w: 700, d: 500, z: -200, amp: 0.8 });
    k.skyline({ z: -600, count: 60, spacing: 9, scale: 4.6, base: -1.6, seed: 141, lit: 0.4, glow: 0.9, tint: 0x232a38, rows: 1, spires: false });
    k.skyline({ z: -520, count: 30, spacing: 12, scale: 3.4, base: -1.6, seed: 143, lit: 0.45, glow: 1.0, tint: 0x1e2434, rows: 1, spires: false, x: -40 });
    const facade = (seed: number, lit: number, tint: number, warm = true, glow = 1.15) => k.pbr('gpT' + seed, X.windows(seed, lit, tint, warm), 0.11, { emissive: 0xffffff, emissiveIntensity: glow, roughness: 0.35, metalness: 0.45, stretch: 0.42 });
    const roofDark = k.flat(0x14171d, 0.3, 0.7), crownW = k.glow(0xe8eeff), crownG = k.glow(0xffe2a0), crownR = k.glow(0xff5a4a), spireM = k.flat(0x9aa4b0, 0.8, 0.3);
    const LS = 0.5; // the towers at half size: at this distance true size reads as next door
    const tower = (x: number, z: number, tiers: number[][], m: T.Material) => { let y = -1.6; for (const [w0, d0, h0] of tiers) { const w = w0 * LS, d = d0 * LS, h = h0 * LS; k.box(w, h, d, x, y + h / 2, z, m); k.box(w + 0.6, 0.6, d + 0.6, x, y + h, z, roofDark); y += h; } return y; };
    // the UN Secretariat: the green glass slab broadside to Queens, and Trump World Tower beside it
    tower(-8, -340, [[87, 22, 156]], facade(201, 0.32, 0x2a4a54, false, 1.0));
    k.box(87.4 * LS, 1.5, 22.4 * LS, -8, 156 * LS - 1.6, -340, roofDark);
    tower(46, -350, [[42, 42, 262]], facade(202, 0.3, 0x3a3428, true, 1.0));
    // Chrysler: setbacks, the stacked sunburst arches lit white, the needle
    const cy = tower(-62, -430, [[58, 58, 160], [46, 46, 40], [38, 38, 30]], facade(203, 0.42, 0x2a2e38));
    for (let i = 0; i < 7; i++) { const r0 = (17 - i * 2.3) * LS; k.cyl(r0, 6 * LS, -62, cy + (3 + i * 6) * LS, -430, i % 2 ? crownW : spireM, r0 - 2.2 * LS, 4); }
    k.cyl(0.6, 40 * LS, -62, cy + 62 * LS, -430, spireM, 0.12, 6);
    // One Vanderbilt: four tapering tiers and its spire
    const vy = tower(-98, -462, [[56, 56, 150], [48, 48, 130], [38, 38, 80], [26, 26, 50]], facade(204, 0.38, 0x2c3442, false));
    k.cyl(0.8, 20 * LS, -98, vy + 10 * LS, -462, spireM, 0.15, 6);
    // the Empire State Building: the setback base, the shaft, the lit crown and the mast
    const ey = tower(-180, -545, [[130, 62, 26], [96, 54, 60], [66, 44, 230], [36, 30, 40]], facade(205, 0.45, 0x2e2c30));
    for (let i = 0; i < 3; i++) k.box((30 - i * 6) * LS, 8 * LS, (24 - i * 5) * LS, -180, ey + (4 + i * 8) * LS, -545, i === 1 ? crownR : crownG);
    k.cyl(1.5, 18 * LS, -180, ey + 33 * LS, -545, crownG, 1, 8);
    k.cyl(0.5, 60 * LS, -180, ey + 72 * LS, -545, spireM, 0.15, 6);
    // Citicorp: the square tower and its 45 degree crown, lit, facing south
    const ty = tower(104, -440, [[48, 48, 230]], facade(206, 0.4, 0x30343c, false));
    const wedge = new T.Shape(); wedge.moveTo(-12, 0); wedge.lineTo(12, 0); wedge.lineTo(12, 24); wedge.closePath();
    const wg = new T.ExtrudeGeometry(wedge, { depth: 24, bevelEnabled: false }); wg.translate(0, 0, -12);
    k.mesh(wg, k.flat(0xd8dde6, 0.2, 0.5, { emissive: 0xc8d4ff, emissiveIntensity: 0.55 }), 104, ty, -440);
    // 432 Park: the thin square grid, the tallest thing in the view
    tower(168, -515, [[30, 30, 425]], facade(207, 0.35, 0x2a2e36, true, 0.9));
    // Long Island City behind the park
    for (const [x, z, w, h] of [[-60, 70, 26, 110], [-20, 90, 30, 140], [30, 80, 24, 100], [70, 70, 28, 120]]) k.box(w as number, h as number, w as number, x as number, (h as number) / 2, z as number, glassT);
    k.box(300, 0.4, 120, 0, -0.2, 40, lawn);
    k.box(300, 0.3, 30, 0, 0.05, -4, pave);
    // the piers: four long decks on piles with benches, lounge chairs on the last one
    for (let i = 0; i < 4; i++) { const x = -60 + i * 40; const len = 50 + (i % 2) * 20; k.box(8, 0.5, len, x, 0.3, -18 - len / 2, deck); for (let z = -22; z > -18 - len; z -= 6) for (const s of [-1, 1]) k.cyl(0.4, 6, x + s * 3.4, -3, z, iron, 0.4, 8); k.rail(x - 3.9, -18 - len / 2, len, steel, 1.05, 'z', 2); k.rail(x + 3.9, -18 - len / 2, len, steel, 1.05, 'z', 2); k.rail(x, -18 - len + 0.1, 8, steel, 1.05, 'x', 2); for (let z = -30; z > -18 - len + 6; z -= 12) k.bench(x - 2.4, z, PI / 2, deck, steel, 2.0); for (let z = -26; z > -18 - len; z -= 10) k.lamp(x + 3.2, z, 3.6, dark, 0xffe0b0, 16); }
    // the lounge chairs out on pier 4 as a model (Poly Haven mid_century_lounge_chair, CC0), turned to Midtown
    { const at: [number, number, number, number][] = []; for (let i = 0; i < 6; i++) { const x = 60 - 3 + (i % 2) * 5, z = -40 - Math.floor(i / 2) * 6; at.push([x, 0.55, z, (i % 2 ? -0.2 : 0.2)]); k.keepOut.push({ x, z, r: 0.9 }); }
      glbs(k, 'gantry/ph_mid_century_lounge_chair', { height: 1.0 }, at); }
    // the gantries: two black riveted frames, lettered, over the old float bridges
    for (const gx of [-30, 10]) {
      for (const s of [-1, 1]) for (const dz of [-6, 6]) k.box(1.4, 24, 1.4, gx + s * 9, 12, -14 + dz, iron);
      for (const dz of [-6, 6]) k.box(20, 2.4, 1.4, gx, 24, -14 + dz, iron);
      for (const s of [-1, 1]) { k.box(1.4, 2.4, 14, gx + s * 9, 24, -14, iron); for (let y = 4; y < 22; y += 4) k.beam(v(gx + s * 9, y, -20), v(gx + s * 9, y + 4, -8), 0.14, iron, 4), k.beam(v(gx + s * 9, y + 4, -20), v(gx + s * 9, y, -8), 0.14, iron, 4); }
      for (let y = 4; y < 22; y += 4) for (const dz of [-6, 6]) k.beam(v(gx - 9, y, -14 + dz), v(gx + 9, y + 4, -14 + dz), 0.14, iron, 4), k.beam(v(gx - 9, y + 4, -14 + dz), v(gx + 9, y, -14 + dz), 0.14, iron, 4);
      k.sign('LONG ISLAND', 16, 1.8, gx, 24, -20.8, '#0e0e10', '#f4f0e8', 120, PI, { border: true });
      k.box(14, 0.4, 14, gx, 0.2, -14, deck);
      k.block(gx - 9.8, gx - 8.2, -21, -7); k.block(gx + 8.2, gx + 9.8, -21, -7);
      for (const s of [-1, 1]) k.point(gx + s * 6, 20, -14, 0xffe0b0, 30, 24);
    }
    // the neon sign: moved from inland to the north end of the waterfront (2026-10-28), where it really stands, on its
    // steel frame at real size (about 36 by 18 m), turned toward the park so it reads in the opening frame. Script in
    // red neon italic (the sign helper takes Helvetica or Georgia, so no script face) over an open lattice, a glow behind it, its light on the water, a slow flicker.
    // Every piece is placed in world space: static meshes are merged at build time by their own world matrix, so a
    // parent group's turn would be lost (it was, once: the frame stood unturned in front of the letters).
    const SX = 126, SZ = -4, RY = 1.15, cR = Math.cos(RY), sR = Math.sin(RY);
    const P = (lx: number, y: number, lz: number) => v(SX + lx * cR + lz * sR, y, SZ - lx * sR + lz * cR);
    const place = (m: T.Mesh, lx: number, y: number, lz: number, rot = 0) => { m.position.copy(P(lx, y, lz)); m.rotation.y = RY + rot; return m; };
    for (const dx of [-17, -6, 6, 17]) place(k.box(0.7, 22, 0.7, 0, 0, 0, iron), dx, 11, 0.6);
    for (let y = 6; y <= 22; y += 4) place(k.box(35, 0.35, 0.35, 0, 0, 0, iron), 0, y, 0.6);
    for (let i = 0; i < 8; i++) { const x0 = -17 + i * 4.25; k.beam(P(x0, 6, 0.6), P(x0 + 4.25, 22, 0.6), 0.1, iron, 4); }
    place(k.mesh(new T.PlaneGeometry(36, 13), k.glow(0xff2a2a, 0.06), 0, 0, 0, true), 0, 15, -0.1, PI);
    const script = place(k.sign('Pepsi-Cola', 34, 11, 0, 0, 0, 'transparent', '#ff3b30', 250, 0, { font: 'italic 800' }) as T.Mesh, 0, 15, -0.3, PI);
    const tubes: T.Mesh[] = [];
    for (const [w, h, x, y] of [[35, 0.22, 0, 21.2], [35, 0.22, 0, 8.8], [0.22, 12.6, -17.4, 15], [0.22, 12.6, 17.4, 15]]) tubes.push(place(k.mesh(new T.BoxGeometry(w, h, 0.22), k.glow(0xff3a3a), 0, 0, 0, true), x, y, -0.35));
    const signLight = k.point(SX - 16, 12, SZ - 6, 0xff3a30, 160, 70), waterLight = k.point(SX - 20, 1, SZ - 22, 0xff2a20, 60, 40);
    tubes.forEach((m) => ((m.material as T.MeshBasicMaterial).transparent = true));
    (script.material as T.MeshBasicMaterial).transparent = true;
    if (!ctx.reduced) k.ticks.push((t) => { const flick = Math.sin(t * 0.6) > -0.93 ? 1 : 0.25; const hum = 0.92 + 0.08 * Math.sin(t * 9.7) * Math.sin(t * 2.3); const on = flick * hum; tubes.forEach((m) => ((m.material as T.MeshBasicMaterial).opacity = on)); (script.material as T.MeshBasicMaterial).opacity = 0.35 + 0.65 * on; signLight.intensity = 160 * on; waterLight.intensity = 60 * on; });
    for (const dx of [-17, -6, 6, 17]) { const q = P(dx, 0, 0.6); k.keepOut.push({ x: q.x, z: q.z, r: 1.2 }); }
    const ferry = new T.Group(); const hull = new T.Mesh(new T.BoxGeometry(8, 3, 26), k.flat(0xe6e2da, 0.2, 0.6)); hull.position.y = 1.2; ferry.add(hull); const cab = new T.Mesh(new T.BoxGeometry(6, 3, 16), k.flat(0x2b4a8a, 0.2, 0.6)); cab.position.y = 4; ferry.add(cab); for (let i = -6; i <= 6; i += 2) { const w = new T.Mesh(new T.PlaneGeometry(1.4, 1), warm); w.position.set(3.05, 4, i); w.rotation.y = PI / 2; ferry.add(w); } k.add(ferry);
    /* 2026-10-28: the box ferry becomes the hero ferry (h_ferry, nose to +z as k.rider points it); a failed load keeps the box */
    void hero(k, 'h_ferry', { length: 26 }).then((h) => { if (!h) return; for (const m of ferry.children) m.visible = false; h.position.y = -0.9; ferry.add(h); });
    { const route = k.spline([v(-200, -1.2, -100), v(0, -1.2, -80), v(200, -1.2, -110), v(0, -1.2, -140)], true); if (!ctx.reduced) k.rider(ferry, route, 5, 0); else ferry.position.copy(route.getPointAt(0.2)); } // reduced motion: on the river, not at the park's origin
    k.crowd([v(-100, 0, -4), v(-40, 0, -6), v(0, 0, -4), v(50, 0, -6), v(100, 0, -4)], 30, { seed: 57, speed: 0.9, spread: 5, animate: !ctx.reduced });
    /* ---- 2026-11-24 wave 3c: the gantries' working parts, the esplanade furnished, the river marked ---- */
    for (const gx of [-30, 10]) {
      // the hoist: sheave wheels on the top beams, wire ropes down to the apron, the counterweight boxes on the legs
      for (const s of [-1, 1]) for (const dz of [-6, 6]) { const w = k.torus(1.1, 0.16, gx + s * 6, 25.6, -14 + dz, iron, 20); w.rotation.y = PI / 2; k.beam(v(gx + s * 6, 24.6, -14 + dz), v(gx + s * 6, 1.6, -14 + dz * 0.6), 0.05, k.flat(0x2a2a2a, 0.8, 0.4), 4); }
      for (const s of [-1, 1]) k.box(2.2, 4, 2.2, gx + s * 9, 16, -21.8, iron);
      // the apron: the float bridge deck running down from under the frame toward the water
      const ap = k.box(10, 0.4, 14, gx, -0.6, -27, iron); ap.rotation.x = -0.08;
      k.sign('LONG ISLAND', 16, 1.8, gx, 24, -7.2, '#0e0e10', '#f4f0e8', 120, 0, { border: true });
    }
    // the esplanade's wooden seating (Poly Haven modular_street_seating, CC0) and the cleats and life rings on the piers
    glbs(k, 'gantry/ph_modular_street_seating', { width: 4.3 }, [-100, -84, -58, -48, 38, 84, 100].map((x) => [x, 0.2, -9, 0] as [number, number, number, number]));
    for (const x of [-100, -84, -58, -48, 38, 84, 100]) k.block(x - 2.2, x + 2.2, -9.45, -8.55);
    /* round 10, 2026-12-23: the way in was bare paving. Granite edged beds of shrubs with honey locusts between the works, a long bed
       behind the four lit boxes, and dark granite bands across the pavers as the real esplanade has */
    { const curb = k.pbr('gpCurb', X.concrete(0x9a9a96, 71), 0.6, { roughness: 0.8 }), band = k.pbr('gpBand', X.concrete(0x55565a, 72), 0.6, { roughness: 0.75 }), soil = k.pbr('bark', X.bark(), 0.7, { roughness: 1 }), shrub = k.leafy(0x46643a), low = k.leafy(0x6a7a4e), R = X.mulberry(410);
      for (let x = -105; x <= 105; x += 10) k.box(0.42, 0.02, 29.6, x, 0.205, -4, band);
      const bed = (cx: number, cz: number, w: number, d: number, trees: number[]) => {
        for (const s of [-1, 1]) { k.box(w, 0.42, 0.3, cx, 0.41, cz + s * (d / 2 - 0.15), curb); k.box(0.3, 0.42, d - 0.6, cx + s * (w / 2 - 0.15), 0.41, cz, curb); } k.box(w - 0.6, 0.3, d - 0.6, cx, 0.37, cz, soil); k.block(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2);
        for (let x = -w / 2 + 0.65; x < w / 2 - 0.5; x += 0.62) for (const s of [-1, 0, 1]) { if (Math.abs(s) * 0.62 > d / 2 - 0.55 || trees.some((t) => Math.abs(t - x) < 0.45 && !s) || R() < 0.16) continue; const g = new T.IcosahedronGeometry(1, 1), h = 0.24 + R() * 0.2; g.scale(0.36 + R() * 0.12, h, 0.34 + R() * 0.1); k.mesh(g, R() < 0.35 ? low : shrub, cx + x + (R() - 0.5) * 0.2, 0.5 + h * 0.75, cz + s * 0.62); }
        for (const t of trees) k.tree(cx + t, 0.52, cz, { h: 5.2 + R() * 1.4, r: 2.1 + R() * 0.5, species: 'locust', seed: Math.floor(R() * 900), leaf: 0x5a7a3e });
      };
      for (const x of [-95, -35, 25, 55, 85]) bed(x, 9.4, 13, 2.4, [-3.6, 3.6]); bed(-43, 5.6, 21, 1.9, []); }
    { const at: [number, number, number, number][] = []; for (let i = 0; i < 4; i++) { const x = -60 + i * 40, len = 50 + (i % 2) * 20; for (const s of [-1, 1]) at.push([x + s * 3.6, 0.55, -18 - len * 0.5, s > 0 ? PI / 2 : -PI / 2]); }
      glbs(k, 'gantry/cleat', { length: 0.5 }, at); }
    glbs(k, 'gantry/life_ring', { height: 0.8 }, [-60, -20, 20, 60].map((x, i) => [x + 3.95, 0.6, -24 - (i % 2) * 4, PI / 2] as [number, number, number, number]));
    glbs(k, 'gantry/ph_lateral_sea_marker', { height: 6.8 }, [[-110, -2.4, -120, 0]]);
    k.point(-110, 6.6, -120, 0x3aff6a, 30, 30);
    // the park sign at the way in, in the house type
    board(k, 3.4, 1.6, -66, 1.9, 13.6, PI, (g, W, H) => lines(g, W, H, '#1f4a2e', [['GANTRY PLAZA', 0.2, EXP, '#ffffff'], ['STATE PARK', 0.13, ARCH, '#ffffff'], ['LONG ISLAND CITY  ·  QUEENS', 0.09, MONO, '#d8e8d0']], '#ffffff'), { lit: true });
    k.box(0.14, 2.8, 0.14, -67.5, 1.4, 13.7, iron); k.box(0.14, 2.8, 0.14, -64.5, 1.4, 13.7, iron); k.block(-67.8, -64.2, 13.4, 14);
    // the trick: from the land end of the first pier the river's name stands up on the deck (anamorphic type)
    anamorph(k, 'EAST RIVER', -60, -20, 1.75, 0.57, 3.0, 2.4, 0.7, '#f4ead2', 170);
    k.egg(v(-60, 0.8, -25), { id: 'gantry-east-river', title: 'A river that is not a river', text: 'The water in front of the gantries is the East River, which is not a river at all but a tidal strait between Long Island Sound and New York Harbor, running both ways with the tide. From the land end of the first pier the name on the deck stands up like a sign.', clue: 'Stand where the first pier leaves the esplanade and look out along it.', source: { name: 'East River, Wikipedia', url: 'https://en.wikipedia.org/wiki/East_River' } }, { r: 2 });
    // Firefly (FIREFLY_QUEUE.md): Midtown at night across the water, a painted plate behind the code towers
    if (k.night > 0.5) ffPlate(k, 'assets/museum/tex/gantry/ff_midtown_night.webp', 1100, 260, -20, 118, -640, 0);
    // the fish cleaning table on the fishing pier
    const fishTable = k.box(0.8, 0.9, 1.8, 62.4, 0.95, -61, steel);
    const W = 'https://en.wikipedia.org/wiki/Gantry_Plaza_State_Park', WN = 'Gantry Plaza State Park, Wikipedia';
    k.egg(v(-30, 18, -14), { id: 'gantry-transfer-bridges', title: 'Railcars on barges', year: '1925', text: 'The gantries lifted and lowered contained apron transfer bridges, built in 1925 to the James B. French patent. Freight railcars rolled off the Long Island Rail Road onto car floats, barges that carried them across the river between Queens and Manhattan.', clue: 'Look up into the frame of the first gantry.', source: { name: WN, url: W } }, { r: 3 });
    k.egg(v(SX - 10, 14, SZ - 6), { id: 'gantry-pepsi-sign', title: 'Moved off the roof', year: '1939', text: 'The neon sign is 120 feet long and 60 feet high, made in 1939 by the General Outdoor Advertising Company and rebuilt in 1993 by Artkraft Strauss. It stood on top of the Pepsi bottling plant until it was moved into the park in 2009, and became a city landmark on April 12, 2016.', clue: 'Look at the red neon on its steel frame.', source: { name: WN, url: W } }, { r: 3.5 });
    k.egg(v(-20, 1.6, -86.4), { id: 'gantry-final-scenes', title: 'Two final scenes', year: '2005', text: 'Two films from 2005 end here. The last scene of Munich was shot on the park with the pier and the sign in view, and The Interpreter used the same spot for its closing goodbye. The park also turns up in The Olsen Gang in a Fix of 1969.', clue: 'Walk to the end of the longest pier and turn round.', source: { name: WN, url: W } }, { r: 2 });
    k.egg(fishTable, { id: 'gantry-fishing-pier', title: 'The cleaning table', text: 'Of the park\'s four piers, one is a fishing pier with its own fish cleaning table. Fishing and crabbing are allowed at pier 4, under state conservation rules, and the park runs a program called Fishing at the Gantries.', clue: 'Find the steel table out on the pier with the lounge chairs.', source: { name: 'Gantry Plaza State Park, New York State Parks', url: 'https://parks.ny.gov/parks/gantryplaza/details.aspx' } }, { r: 1.4 });
    k.egg(v(-30, 0.6, 0), { id: 'gantry-freight-branch', title: 'The buried railroad', text: 'The car floats served Long Island industry through the Long Island Rail Road\'s North Shore Freight Branch. It ran below street level along the south side of 48th Avenue, now part of Hunter\'s Point Park, and was filled in during the early 2000s.', clue: 'Stand on the esplanade at the land end of the first gantry.', source: { name: WN, url: W } }, { r: 1.6 });
    k.egg(v(SX - 7, 1.2, SZ + 7), { id: 'gantry-bottling-plant', title: 'A bottling plant before', year: '1998', text: 'The park opened in May 1998 on a former dockyard and manufacturing area, designed by the landscape architects Thomas Balsley and Lee Weintraub with the architect Richard Sullivan. Its northern section was part of a PepsiCo bottling plant that closed in 1999. In 2014 it had 905,450 visitors.', clue: 'Walk to the north end of the esplanade, under the sign.', source: { name: WN, url: W } }, { r: 1.6 });
    k.censusWall({ x: 0, y: 3.4, z: 12.34, rotY: PI, cols: 40, rows: 4, tile: 0.55, gap: 0.05, start: ctx.wallStart(7000, 160), pieces: ctx.all, backing: dark });
    k.box(24, 7, 0.6, 0, 3.5, 12.6, dark);
    for (const x of [-9, 9]) k.point(x, 5, 9, 0xffe0b0, 20, 14);
    // the works: light boxes along the esplanade, on the pier ends, on the gantry legs
    const mounts: Mount[] = [];
    for (let i = 0; i < 8; i++) { const x = -110 + i * 30; if (Math.abs(x) < 14) continue; k.box(4.6, 3.2, 0.4, x, 2.0, 12.6, dark); mounts.push({ position: v(x, 2.1, 12.36), rotation: PI, target: v(x, 2, 4), width: 4.2, height: 2.5, style: 'black', wash: true }); }
    for (let i = 0; i < 4; i++) { const x = -60 + i * 40; const len = 50 + (i % 2) * 20; const z = -18 - len + 0.6; k.box(6, 3, 0.3, x, 2.0, z, dark); mounts.push({ position: v(x, 2.1, z + 0.18), rotation: 0, target: v(x, 2, z + 8), width: 4.6, height: 2.6, style: 'black', wash: true }); }
    for (const gx of [-30, 10]) for (const s of [-1, 1]) { k.box(0.2, 2.8, 4, gx + s * 8.2, 2.2, -14, dark); mounts.push({ position: v(gx + s * 8.05, 2.3, -14), rotation: s < 0 ? PI / 2 : -PI / 2, target: v(gx, 2, -14), width: 3.6, height: 2.1, style: 'black', wash: false }); }
    // the procession (2026-10-28): four lit boxes on the esplanade, angled to the river and the way in, so the first
    // thing a visitor sees past the plaque is the art, then the gantries, then Midtown and the sign
    for (const x of [-56, -46, -38, -30]) {
      const z = 1.5, r = -2.27, fx = Math.sin(r), fz = Math.cos(r);
      const box = k.box(4.8, 3.2, 0.5, x, 2.2, z, dark); box.rotation.y = r;
      for (const s2 of [-1, 1]) { const leg = k.box(0.18, 0.6, 0.18, x + s2 * 2 * Math.cos(r), 0.3, z - s2 * 2 * Math.sin(r), iron); void leg; }
      mounts.push({ position: v(x + fx * 0.27, 2.25, z + fz * 0.27), rotation: r, target: v(x + fx * 4, 2, z + fz * 4), width: 4.4, height: 2.6, style: 'black', wash: true });
      k.keepOut.push({ x, z, r: 2 });
    }
    return { mounts, spawn: v(-66, 3, 10), look: v(34, 13, -30), eye: 3, bounds: [-120, 120, -90, 40], style: 'black' };
  },
};
