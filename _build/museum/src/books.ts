/* books.ts: shelves of real books (round 9, 2026-12-23). Every library in the museum used one strip of painted spines repeated as wallpaper.
   Here eight lengths of shelf are laid out once, book by book: thickness, height, depth, a gap, a book leaning into it, a pile lying flat.
   From that one layout come both the solid books (near) and the picture of them (far, and on phones), so the change between the two is not seen.
   One mesh and one material a bookcase. */
import * as T from 'three';
import { mulberry } from './textures';
import { wear } from './wear';
import type { Kit } from './kit';

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElementNS === 'function' && typeof HTMLCanvasElement !== 'undefined';
export type BookStyle = 'shop' | 'leather' | 'cloth';
/** a shelf of books: x, y, z is the middle of the shelf's top at the face of the spines; rot turns the face, which looks along +z */
export type Row = { x: number; y: number; z: number; rot: number; len: number; h: number };
type Book = { x: number; y: number; w: number; h: number; d: number; back: number; tilt: number; flat: boolean; c: string; kind: number; word: string; dust: number };
const RUN = 2.4, TALL = 0.36, N = 8;
const PAL: Record<BookStyle, string[]> = {
  shop: ['#e8e4da', '#f1eee6', '#dcd6c8', '#1c1d20', '#27303a', '#8e2a26', '#b4483a', '#2c4a66', '#5d7f97', '#34523f', '#77876a', '#c9b48e', '#7a5a43', '#4b3a4e', '#d9c7b4', '#93A3a8', '#e9ddc6', '#3a3a3c', '#a85f3c', '#ece9e2'],
  leather: ['#5b3524', '#6b4330', '#7a5238', '#8b6546', '#4a2b20', '#5c2622', '#4a2024', '#2f3a30', '#28333f', '#3b2d26', '#a58a66', '#c2ab86', '#231d1b', '#6a3a2a', '#51402f', '#7d5a45'],
  cloth: ['#5a2c28', '#6c3a2e', '#2b3a4c', '#33483a', '#4a3a2c', '#6f5a3e', '#33322f', '#4b2f3a', '#7b6a50', '#38504f', '#5e4a35', '#26303d', '#8d8068', '#40302a', '#b3a487', '#55606a'],
};
const WORDS = 'HARBOR RIVER ATLAS WINTER LETTERS BRIDGES GARDENS STREETS THE CITY POEMS ESSAYS HISTORY TIDES MAPS A LIFE NIGHTS STATIONS PIGEONS CORNERS ROOFTOPS STOOPS FERRIES LIGHT WEATHER ISLANDS CLOCKS'.split(' ');
const layouts = new Map<BookStyle, Book[][]>();
function layout(style: BookStyle) {
  let L = layouts.get(style); if (L) return L; L = [];
  const r = mulberry(style === 'shop' ? 9101 : style === 'leather' ? 9203 : 9307), pal = PAL[style], pick = <A,>(a: A[]) => a[Math.floor(r() * a.length)];
  for (let v = 0; v < N; v++) {
    const row: Book[] = []; let x = 0.004;
    const one = (o: Partial<Book>): Book => ({ x, y: 0, w: 0.03, h: 0.25, d: 0.17, back: 0.006, tilt: 0, flat: false, c: pick(pal), kind: Math.floor(r() * 5), word: pick(WORDS), dust: r(), ...o });
    while (x < RUN - 0.07) {
      const q = r();
      /* a set: the same binding several times over. More of them where the books are leather */
      if (q < (style === 'shop' ? 0.07 : 0.3)) { const n = 3 + Math.floor(r() * 7), w = 0.028 + r() * 0.02, h = 0.21 + r() * 0.1, c = pick(pal), kind = Math.floor(r() * 5), word = pick(WORDS), d = 0.15 + r() * 0.06; for (let i = 0; i < n && x + w < RUN - 0.01; i++) { row.push(one({ w, h: h + (r() - 0.5) * 0.004, c, kind, word, d, back: 0.004 + r() * 0.012 })); x += w + 0.0006; } continue; }
      if (q > 0.965 && x < RUN - 0.36) { const wide = 0.2 + r() * 0.07; let y = 0; const n = 2 + Math.floor(r() * 4); for (let i = 0; i < n; i++) { const th = 0.02 + r() * 0.028, len = wide - r() * 0.04; row.push(one({ x: x + (wide - len) * r(), y, w: len, h: th, d: 0.15 + r() * 0.05, flat: true, back: r() * 0.02 })); y += th; } x += wide + 0.012; continue; }
      const tall = r(), w = style === 'shop' ? 0.012 + r() * r() * 0.05 : 0.02 + r() * 0.036, h = tall < 0.12 ? 0.3 + r() * 0.04 : tall < 0.5 ? 0.235 + r() * 0.035 : 0.19 + r() * 0.04;
      if (x + w > RUN - 0.006) break;
      row.push(one({ w, h, d: 0.12 + h * 0.2 + r() * 0.03, back: 0.003 + r() * r() * 0.045 })); x += w + 0.0008 + r() * 0.001;
      /* a gap, and the next book leaning over it onto the one before */
      if (r() < 0.055 && x < RUN - 0.2) { const lh = 0.2 + r() * 0.05, a = 0.1 + r() * 0.17, lw = 0.018 + r() * 0.018; row.push(one({ x: x + Math.sin(a) * lh, w: lw, h: lh, tilt: a, back: 0.012 })); x += Math.sin(a) * lh + lw / Math.cos(a) + 0.002; if (r() < 0.35) x += 0.03 + r() * 0.09; }
    }
    L.push(row);
  }
  layouts.set(style, L); return L;
}
/* ---- the picture ---- */
const PXW = 2048, RH = 256, S = PXW / RUN;
const texs = new Map<BookStyle, T.CanvasTexture>();
function picture(style: BookStyle) {
  let t = texs.get(style); if (t || !HAS_DOM) return t ?? null;
  const c = document.createElement('canvas'); c.width = PXW; c.height = RH * N; const g = c.getContext('2d')!, r = mulberry(77), gilt = 'rgba(206,178,122,';
  const SY = RH / TALL;
  layout(style).forEach((row, v) => {
    g.save(); g.beginPath(); g.rect(0, v * RH, PXW, RH); g.clip(); g.fillStyle = '#0d0a08'; g.fillRect(0, v * RH, PXW, RH);
    for (const b of row) {
      g.save(); g.translate(b.x * S, (v + 1) * RH - b.y * SY); g.scale(1, SY / S); g.rotate(-b.tilt); g.scale(S, S);
      /* drawn in metres, x along the shelf and up is minus y; a flat book is an upright one laid on its side */
      let w = b.w, h = b.h; if (b.flat) { g.translate(0, 0); g.rotate(Math.PI / 2); g.translate(-b.h, 0); w = b.h; h = b.w; }
      g.fillStyle = b.c; g.fillRect(0, -h, w, h);
      const lum = parseInt(b.c.slice(1, 3), 16) + parseInt(b.c.slice(3, 5), 16) > 270, ink = lum ? 'rgba(40,34,30,' : style === 'shop' ? 'rgba(240,234,222,' : gilt;
      const u = 1 / S; g.globalAlpha = 1;
      if (style === 'shop') {
        if (b.kind === 0) { g.fillStyle = ink + '.8)'; g.fillRect(0, -h, w, h * 0.17); } else if (b.kind === 1) { g.fillStyle = 'rgba(150,50,40,.8)'; g.fillRect(0, -h * 0.3, w, h * 0.3); }
        g.fillStyle = ink + '.85)'; g.fillRect(w * 0.25, -h * 0.06, w * 0.5, w * 0.35);
      } else {
        g.fillStyle = gilt + '.75)'; for (const f of b.kind < 2 ? [0.06, 0.2, 0.36, 0.52, 0.68, 0.9] : b.kind < 4 ? [0.08, 0.1, 0.88, 0.9] : [0.14, 0.82]) g.fillRect(w * 0.06, -h * (1 - f), w * 0.88, u * 1.6);
        if (b.kind === 1 || b.kind === 3) { g.fillStyle = b.kind === 1 ? 'rgba(70,20,18,.9)' : 'rgba(24,26,30,.85)'; g.fillRect(w * 0.06, -h * 0.79, w * 0.88, h * 0.14); }
      }
      if (w > 0.017) { const px = Math.min(w * 0.58, 0.021); g.save(); g.translate(w / 2, -h * (style === 'shop' ? 0.52 : 0.5)); g.rotate(Math.PI / 2); g.scale(px / 20, px / 20); g.font = style === 'shop' && b.kind > 1 ? '700 20px "Archivo", sans-serif' : '600 19px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink + '.9)'; g.fillText(b.word, 0, 1, (h * 0.55 * 20) / px); g.restore(); }
      /* rubbed at head and tail, darker down in the joints, sun on some and dust on others */
      const e = g.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'rgba(0,0,0,.42)'); e.addColorStop(0.16, 'rgba(0,0,0,.06)'); e.addColorStop(0.42, 'rgba(255,248,236,.09)'); e.addColorStop(0.84, 'rgba(0,0,0,.08)'); e.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = e; g.fillRect(0, -h, w, h);
      g.fillStyle = `rgba(190,176,152,${0.06 + b.dust * 0.14})`; g.fillRect(0, -h, w, h); g.fillStyle = 'rgba(225,208,180,.35)'; g.fillRect(0, -h, w, u * 1.5); g.fillRect(0, -u * 1.5, w, u * 1.5);
      for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '20,14,10' : '230,214,190'},${0.05 + r() * 0.1})`; g.fillRect(r() * w, -r() * h, w * 0.3 * r(), h * 0.2 * r()); }
      g.restore();
    }
    g.restore();
  });
  t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.wrapS = T.RepeatWrapping; texs.set(style, t); return t;
}
const mats = new Map<string, T.MeshStandardMaterial>();
function material(style: BookStyle, solid: boolean, high: boolean) {
  const key = style + solid + high; let m = mats.get(key);
  if (!m) { const map = picture(style); m = new T.MeshStandardMaterial({ map, color: map ? 0xffffff : 0x5a4030, roughness: style === 'leather' ? 0.62 : 0.78, vertexColors: solid }); m.name = 'books-' + style; if (high && HAS_DOM) wear(m); mats.set(key, m); }
  return m;
}
/* ---- the books ---- */
type Buf = { p: number[]; n: number[]; u: number[]; c: number[]; i: number[] };
const geo = (b: Buf, col: boolean) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2)); if (col) g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i); return g; };
const mod = (a: number, n: number) => ((a % n) + n) % n;
function solid(b: Buf, bk: Book, v: number, k: number, place: (x: number, y: number, z: number) => void, turn: (x: number, y: number, z: number) => void, x0: number, left: boolean, right: boolean) {
  const ct = Math.cos(bk.tilt), st = Math.sin(bk.tilt), z1 = -bk.back, z0 = z1 - bk.d, bow = Math.min(0.005, Math.min(bk.w, bk.h) * 0.16);
  const P = (x: number, y: number, z: number) => place(x0 + (bk.x + x * ct - y * st) * k, (bk.y + x * st + y * ct) * k, z);
  const UV = (x: number, y: number) => { b.u.push((bk.x + x * ct - y * st) / RUN, 1 - (v + 1 - (bk.y + x * st + y * ct) / TALL) / N); };
  const quad = (q: [number, number, number][], nn: [number, number, number][], col: number[], face: boolean) => { const s = b.p.length / 3; q.forEach((a, i) => { P(a[0], a[1], a[2]); const n = nn[i % nn.length]; turn(n[0] * ct - n[1] * st, n[0] * st + n[1] * ct, n[2]); if (face) UV(a[0], a[1]); else UV(bk.w * 0.5, bk.h * 0.04); const l = face ? (a[1] < 0.01 ? 0.72 : 1) : a[2] === z0 ? 0.35 : 1; b.c.push(col[0] * l, col[1] * l, col[2] * l); }); b.i.push(s, s + 1, s + 2, s, s + 2, s + 3); };
  const { w, h } = bk, one = [1, 1, 1], page = [5.2, 4.9, 4.2];
  /* the back of the book is rounded, so it takes the light in a stripe */
  if (bk.flat) { quad([[0, 0, z1 - bow], [w, 0, z1 - bow], [w, h / 2, z1], [0, h / 2, z1]], [[0, -0.55, 0.83], [0, -0.55, 0.83], [0, 0, 1], [0, 0, 1]], one, true); quad([[0, h / 2, z1], [w, h / 2, z1], [w, h, z1 - bow], [0, h, z1 - bow]], [[0, 0, 1], [0, 0, 1], [0, 0.55, 0.83], [0, 0.55, 0.83]], one, true); }
  else { quad([[0, 0, z1 - bow], [w / 2, 0, z1], [w / 2, h, z1], [0, h, z1 - bow]], [[-0.55, 0, 0.83], [0, 0, 1], [0, 0, 1], [-0.55, 0, 0.83]], one, true); quad([[w / 2, 0, z1], [w, 0, z1 - bow], [w, h, z1 - bow], [w / 2, h, z1]], [[0, 0, 1], [0.55, 0, 0.83], [0.55, 0, 0.83], [0, 0, 1]], one, true); }
  quad([[0, h, z1 - bow], [w, h, z1 - bow], [w, h, z0], [0, h, z0]], [[0, 1, 0]], bk.flat ? one : page.map((a) => a * 0.55), false);
  if (left) quad([[0, 0, z0], [0, 0, z1 - bow], [0, h, z1 - bow], [0, h, z0]], [[-1, 0, 0]], bk.flat ? page.map((a) => a * 0.5) : [0.8, 0.8, 0.8], false);
  if (right) quad([[w, 0, z1 - bow], [w, 0, z0], [w, h, z0], [w, h, z1 - bow]], [[1, 0, 0]], bk.flat ? page.map((a) => a * 0.5) : [0.8, 0.8, 0.8], false);
}
/** Fill these shelves. Keep one call to one bookcase (six metres or so): each call swaps between books and picture by its own distance. */
export function shelve(k: Kit, rows: Row[], style: BookStyle, seed = 1, far = 8) {
  if (!rows.length) return;
  const high = k.o.quality === 'high', c = new T.Vector3(); for (const r of rows) c.add(new T.Vector3(r.x, r.y, r.z)); c.divideScalar(rows.length);
  const A: Buf = { p: [], n: [], u: [], c: [], i: [] }, B: Buf = { p: [], n: [], u: [], c: [], i: [] }, L = layout(style), rnd = mulberry(seed * 131 + 7);
  for (const r of rows) {
    const cs = Math.cos(r.rot), sn = Math.sin(r.rot), s = r.h / TALL; let x = -r.len / 2, v = Math.floor(rnd() * N);
    const at = (Q: Buf) => [(a: number, y: number, z: number) => { Q.p.push(r.x - c.x + a * cs + z * sn, r.y - c.y + y, r.z - c.z - a * sn + z * cs); }, (a: number, y: number, z: number) => { Q.n.push(a * cs + z * sn, y, -a * sn + z * cs); }] as const;
    while (x < r.len / 2 - 0.05) {
      const len = Math.min(RUN * s, r.len / 2 - x), from = 0, row = L[v];
      const [pf, tf] = at(B), base = B.p.length / 3; for (const [a, y] of [[0, 0], [len, 0], [len, r.h], [0, r.h]]) { pf(x + a, y, -0.012); tf(0, 0, 1); B.u.push((from + a / s) / RUN, 1 - (v + 1 - (y / r.h) * 0.985) / N); } B.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
      if (high) { const [ps, ts] = at(A); for (let i = 0; i < row.length; i++) { const b = row[i]; if ((b.x + (b.flat ? b.w : b.w + 0.01)) * s > len) continue; /* a side is drawn only where the next book leaves it in view */ const bare = (o: Book | undefined, gap: number) => !o || b.flat || o.flat || !!b.tilt || !!o.tilt || gap > 0.006 || o.h < b.h - 0.012 || o.back > b.back + 0.012, p = row[i - 1], n = row[i + 1]; solid(A, b, v, s, ps, ts, x, bare(p, p ? b.x - p.x - p.w : 1), bare(n, n ? n.x - b.x - b.w : 1)); } }
      x += RUN * s; v = mod(v + 1 + Math.floor(rnd() * (N - 1)), N);
    }
  }
  const pic = new T.Mesh(geo(B, false), material(style, false, high)); pic.receiveShadow = true;
  if (!high) { pic.position.copy(c); k.add(pic); return; }
  const lod = new T.LOD(), near = new T.Mesh(geo(A, true), material(style, true, high)); near.receiveShadow = true; near.castShadow = pic.castShadow = false;
  lod.addLevel(near, 0); lod.addLevel(pic, far, 0.05); /* the shelf behind has no more to add to the soft shadows than the books do */ lod.position.copy(c); lod.userData.flatSurface = true; k.add(lod); return lod;
}
