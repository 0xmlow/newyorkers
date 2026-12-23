/* CARVED STONE (round 7, 2026-12-23). MLow: the rooms have to look like the real places. What most of them were missing is
   ornament: a real frieze, wreath or coffer is carved, and a flat box is not. Each painter below draws a HEIGHT picture (white
   is proud, black is cut back) once per room. The material uses it twice: as a bump map with a real depth in metres, and as the
   dirt that sits in the cuts. Geometry carries the big shapes, these carry the chisel. */
import * as T from 'three';

const PI = Math.PI;
type G = CanvasRenderingContext2D;
export type Carver = (g: G, w: number, h: number) => void;

/* A rounded lump: bright in the middle, falling to the ground around it. */
export function lump(g: G, x: number, y: number, rx: number, ry: number, rot = 0, hi = 255) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(rx, ry);
  const q = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  q.addColorStop(0, `rgba(${hi},${hi},${hi},1)`); q.addColorStop(0.65, `rgba(${hi * 0.86 | 0},${hi * 0.86 | 0},${hi * 0.86 | 0},0.95)`); q.addColorStop(0.92, 'rgba(90,90,90,0.8)'); q.addColorStop(1, 'rgba(60,60,60,0)');
  g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, PI * 2); g.fill(); g.restore();
}
export function leaf(g: G, x: number, y: number, len: number, wid: number, rot: number) {
  lump(g, x + Math.cos(rot) * len * 0.5, y + Math.sin(rot) * len * 0.5, len * 0.55, wid, rot, 245);
  g.save(); g.strokeStyle = 'rgba(70,70,70,0.7)'; g.lineWidth = Math.max(1, wid * 0.16); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(rot) * len * 0.95, y + Math.sin(rot) * len * 0.95); g.stroke(); g.restore();
}
export function wreath(g: G, x: number, y: number, r: number, n = 26) {
  for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2, dir = a + (Math.cos(a) > 0 ? -1 : 1) * PI / 2; for (const o of [-0.45, 0, 0.45]) leaf(g, x + Math.cos(a) * r * (1 + o * 0.22), y + Math.sin(a) * r * (1 + o * 0.22), r * 0.3, r * 0.085, dir + o); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2 + 0.3; lump(g, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.07, r * 0.07); }
}
export function rosette(g: G, x: number, y: number, r: number, petals = 8) {
  for (let i = 0; i < petals; i++) leaf(g, x, y, r, r * 0.26, (i / petals) * PI * 2);
  for (let i = 0; i < petals; i++) leaf(g, x, y, r * 0.6, r * 0.18, ((i + 0.5) / petals) * PI * 2);
  lump(g, x, y, r * 0.2, r * 0.2);
}
export function star(g: G, x: number, y: number, r: number) {
  g.save(); g.fillStyle = 'rgb(235,235,235)'; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -PI / 2 + (i / 10) * PI * 2, q = i % 2 ? r * 0.42 : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath(); g.fill(); g.restore();
}
export function ground(g: G, w: number, h: number, v = 96) { g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, 0, w, h); }
export function frame(g: G, x: number, y: number, w: number, h: number, t: number) {
  for (let i = 0; i < 4; i++) { const c = [225, 130, 240, 80][i], q = t * (1 - i * 0.24); g.strokeStyle = `rgb(${c},${c},${c})`; g.lineWidth = q * 0.5; const o = t * i * 0.5 + q * 0.25; g.strokeRect(x + o, y + o, w - o * 2, h - o * 2); }
}

/* --- the ornaments --- */
/* a frieze: wreaths and stars tied together by hanging swags (repeats sideways) */
export const frieze: Carver = (g, w, h) => {
  ground(g, w, h); const n = 4, s = w / n;
  for (let i = -1; i <= n; i++) {
    const cx = (i + 0.5) * s;
    for (let j = 0; j < 22; j++) { const u = j / 21, x = cx + u * s, y = h * 0.3 + Math.sin(u * PI) * h * 0.34; lump(g, x, y, h * 0.085, h * 0.085); leaf(g, x, y, h * 0.16, h * 0.045, PI / 2 + (u - 0.5)); }
    if ((i + 4) % 2) wreath(g, cx, h * 0.5, h * 0.32, 22); else { star(g, cx, h * 0.5, h * 0.3); for (let q = 0; q < 14; q++) { const a = (q / 14) * PI * 2; lump(g, cx + Math.cos(a) * h * 0.39, h * 0.5 + Math.sin(a) * h * 0.39, h * 0.04, h * 0.04); } }
  }
};
/* a trophy panel: a big wreath, a shield behind it, oak and laurel above and below */
export const trophy: Carver = (g, w, h) => {
  ground(g, w, h, 88); frame(g, w * 0.03, h * 0.03, w * 0.94, h * 0.94, w * 0.05);
  for (const s of [-1, 1]) for (let j = 0; j < 9; j++) { const u = j / 8; leaf(g, w / 2 + s * u * w * 0.1, h * (0.3 - u * 0.14), w * 0.13, w * 0.03, -PI / 2 + s * (0.5 + u * 0.9)); leaf(g, w / 2 + s * u * w * 0.12, h * (0.72 + u * 0.12), w * 0.15, w * 0.034, PI / 2 - s * (0.4 + u * 0.9)); }
  for (const s of [-1, 1]) { g.save(); g.translate(w / 2, h / 2); g.rotate(s * 0.62); g.fillStyle = 'rgb(205,205,205)'; g.fillRect(-w * 0.018, -h * 0.4, w * 0.036, h * 0.8); g.restore(); lump(g, w / 2 + s * Math.sin(0.62) * h * 0.4, h / 2 - Math.cos(0.62) * h * 0.4, w * 0.04, w * 0.07, s * 0.62); }
  lump(g, w / 2, h / 2, w * 0.27, w * 0.27, 0, 190); wreath(g, w / 2, h / 2, w * 0.27, 30); rosette(g, w / 2, h / 2, w * 0.15);
};
/* a winged Victory for a right hand spandrel: head to the keystone, wing filling the outer corner, robe trailing down the ring */
export const victory: Carver = (g, w, h) => {
  ground(g, w, h, 100); const L = (x: number, y: number, rx: number, ry: number, r = 0, c = 240) => lump(g, x * w, y * h, rx * w, ry * w, r, c);
  for (let i = 0; i < 15; i++) { const u = i / 14, a = -1.75 + u * 1.75; leaf(g, w * (0.6 + u * 0.06), h * (0.4 + u * 0.05), w * (0.34 + Math.sin(u * PI) * 0.1), w * 0.024, a); }
  for (let i = 0; i < 10; i++) { const u = i / 9; leaf(g, w * (0.6 + u * 0.05), h * (0.41 + u * 0.04), w * 0.19, w * 0.026, -1.7 + u * 1.7); }
  for (let i = 0; i < 9; i++) { const u = i / 8; g.strokeStyle = i % 2 ? 'rgb(225,225,225)' : 'rgb(120,120,120)'; g.lineWidth = w * 0.02; g.beginPath(); g.moveTo(w * (0.55 + u * 0.09), h * 0.5); g.bezierCurveTo(w * (0.62 + u * 0.12), h * 0.66, w * (0.74 + u * 0.1), h * 0.74, w * (0.84 + u * 0.12), h * (0.98 - u * 0.12)); g.stroke(); }
  L(0.66, 0.6, 0.12, 0.06, 0.8, 215); L(0.54, 0.44, 0.09, 0.06, 0.7); L(0.45, 0.3, 0.038, 0.045, -0.3, 255); L(0.48, 0.285, 0.03, 0.03, 0, 235);
  L(0.4, 0.42, 0.1, 0.02, 0.35); L(0.28, 0.35, 0.09, 0.017, 0.25); L(0.6, 0.38, 0.09, 0.018, -0.9); wreath(g, w * 0.17, h * 0.27, w * 0.06, 18);
};
/* a coffer with its rosette (repeats both ways) */
export const coffer: Carver = (g, w, h) => {
  ground(g, w, h, 226); const m = w * 0.1;
  for (const [i, c] of [170, 215, 120, 60].entries()) { const o = m + i * w * 0.045; g.fillStyle = `rgb(${c},${c},${c})`; g.fillRect(o, o, w - o * 2, h - o * 2); }
  rosette(g, w / 2, h / 2, w * 0.24);
};
/* egg and dart between two beads (repeats sideways) */
export const eggDart: Carver = (g, w, h) => {
  ground(g, w, h, 110); const n = 8, s = w / n; g.fillStyle = 'rgb(225,225,225)'; g.fillRect(0, 0, w, h * 0.14); g.fillRect(0, h * 0.88, w, h * 0.12);
  for (let i = 0; i <= n; i++) { lump(g, (i + 0.5) * s, h * 0.48, s * 0.3, h * 0.3); g.fillStyle = 'rgb(205,205,205)'; g.beginPath(); g.moveTo(i * s - s * 0.1, h * 0.2); g.lineTo(i * s + s * 0.1, h * 0.2); g.lineTo(i * s, h * 0.8); g.fill(); }
};
/* oak leaf and medallion work, the plaster of Grand Central's lunettes */
export const oakwork: Carver = (g, w, h) => {
  ground(g, w, h, 104); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, a = r() * PI * 2; for (let j = -2; j <= 2; j++) leaf(g, x, y, w * 0.055, w * 0.013, a + j * 0.5); lump(g, x, y, w * 0.012, w * 0.012); }
  for (const [x, y] of [[0.25, 0.5], [0.75, 0.5]]) { lump(g, x * w, y * h, w * 0.1, w * 0.1, 0, 175); wreath(g, x * w, y * h, w * 0.1, 24); rosette(g, x * w, y * h, w * 0.055); }
  g.fillStyle = 'rgb(220,220,220)'; g.fillRect(0, 0, w, h * 0.05); g.fillRect(0, h * 0.95, w, h * 0.05);
};
/* pierced tracery in a round headed panel, the blind arches of Bethesda */
export const tracery: Carver = (g, w, h) => {
  ground(g, w, h, 105); g.strokeStyle = 'rgb(225,225,225)'; g.lineWidth = w * 0.02; const s = w / 6;
  g.save(); g.beginPath(); g.moveTo(w * 0.08, h * 0.97); g.lineTo(w * 0.08, w * 0.5); g.arc(w / 2, w * 0.5, w * 0.42, PI, 0); g.lineTo(w * 0.92, h * 0.97); g.closePath(); g.lineWidth = w * 0.05; g.stroke(); g.clip(); g.lineWidth = w * 0.02;
  for (let y = h * 0.34; y < h; y += s) for (let x = 0; x <= w; x += s) { g.beginPath(); g.arc(x, y, s * 0.62, 0, PI * 2); g.stroke(); lump(g, x, y, s * 0.16, s * 0.16); }
  g.fillStyle = 'rgb(105,105,105)'; g.fillRect(0, 0, w, h * 0.33); wreath(g, w / 2, h * 0.19, w * 0.17, 22); rosette(g, w / 2, h * 0.19, w * 0.1); for (const q of [-1, 1]) for (let i = 0; i < 6; i++) leaf(g, w / 2 + q * w * 0.24, h * 0.24, w * 0.12, w * 0.028, -PI / 2 + q * (i * 0.4 - 0.4)); g.restore();
};
/* cut letters: dark, sunk in smooth stone */
export const cut = (lines: string[], size: number): Carver => (g, w, h) => {
  ground(g, w, h, 205); frame(g, w * 0.008, h * 0.04, w * 0.984, h * 0.92, h * 0.05);
  g.fillStyle = 'rgb(40,40,40)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${size}px "Trajan Pro", "Times New Roman", serif`;
  lines.forEach((l, i) => g.fillText(l, w / 2, h * (0.5 + (i - (lines.length - 1) / 2) * (0.72 / Math.max(2, lines.length))), w * 0.92));
};

/* The material. `depth` is how deep the cutting is, in metres; `rx`, `ry` repeat the picture. */
export function carved(w: number, h: number, paint: Carver, color: number, depth = 0.06, rx = 1, ry = 1, extra: Partial<T.MeshStandardMaterialParameters> = {}) {
  const p: T.MeshStandardMaterialParameters = { color, roughness: 0.72, metalness: 0, ...extra };
  if (typeof document === 'undefined') return new T.MeshStandardMaterial(p);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; paint(g, w, h);
  const bump = new T.CanvasTexture(c);
  const d = document.createElement('canvas'); d.width = w; d.height = h; const q = d.getContext('2d')!;
  q.fillStyle = 'rgb(255,250,242)'; q.fillRect(0, 0, w, h); q.globalCompositeOperation = 'multiply'; q.globalAlpha = 0.52; q.drawImage(c, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over';
  const map = new T.CanvasTexture(d); map.colorSpace = T.SRGBColorSpace;
  for (const t of [bump, map]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; }
  const m = new T.MeshStandardMaterial({ ...p, map, bumpMap: bump, bumpScale: depth * 12 });
  m.userData.carved = true;
  return m;
}
/* A band that follows a curve, front face or soffit: pairs of points, u along it. */
export function ribbon(a: T.Vector3[], b: T.Vector3[], repeat: number) {
  const g = new T.BufferGeometry(), pos: number[] = [], uv: number[] = [], ix: number[] = [], n = a.length;
  for (let i = 0; i < n; i++) { pos.push(...a[i].toArray(), ...b[i].toArray()); const u = (i / (n - 1)) * repeat; uv.push(u, 0, u, 1); if (i < n - 1) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}

/* herringbone tile, light joints (repeats both ways): the green vaults of Guastavino at the Boathouse */
export function herringbone(colour: string, joint: string, w = 512, h = 512) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.fillStyle = joint; g.fillRect(0, 0, w, h);
  const n = 8, u = w / n, q = u * 0.5; let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let x = -1; x <= n; x++) for (let y = -2; y <= n * 2 + 2; y++) { const d = x % 2 ? 1 : -1, x0 = x * u, y0 = y * q, l = 0.86 + r() * 0.22; g.fillStyle = colour; g.globalAlpha = l > 1 ? 1 : l; g.beginPath(); const a = q * 0.09, e = q * 0.41; g.moveTo(x0 + 2, y0 + (d > 0 ? 0 : u * 0.5) + a); g.lineTo(x0 + u - 2, y0 + (d > 0 ? u * 0.5 : 0) + a); g.lineTo(x0 + u - 2, y0 + (d > 0 ? u * 0.5 : 0) + e * 2); g.lineTo(x0 + 2, y0 + (d > 0 ? 0 : u * 0.5) + e * 2); g.closePath(); g.fill(); }
  g.globalAlpha = 1; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
}
