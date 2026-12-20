// THE LOST AND FOUND: ten chambers, none of them a box. Mapped with GPT-6 Astra on FLORA (work/astra_brief.json),
// surfaces and vistas by GPT Image 2.5 on FLORA, models from the ON LOCATION, MARKS and museum shelves.
import * as THREE from 'three';

const TAU = Math.PI * 2;
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const std = (o) => new THREE.MeshStandardMaterial(o);
const brass = () => std({ color: 0xc9a24a, metalness: 1, roughness: 0.28 });
const glow = (c, i = 2) => std({ color: 0x111111, emissive: c, emissiveIntensity: i });
function hemi(g, sky, ground, i) { const h = new THREE.HemisphereLight(sky, ground, i); g.add(h); return h; }
function point(g, x, y, z, c, i, d = 20, shadow = false) { const l = new THREE.PointLight(c, i, d, 1.8); l.position.set(x, y, z); if (shadow) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.002; } g.add(l); return l; }
function spot(g, x, y, z, tx, ty, tz, c, i, ang = 0.7) { const l = new THREE.SpotLight(c, i, 60, ang, 0.5, 1.4); l.position.set(x, y, z); l.target.position.set(tx, ty, tz); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0015; g.add(l, l.target); return l; }
// stand a thing on the inside of a tube: feet on the wall, head to the axis
function tubePut(o, R, th, z, yaw = 0) { o.position.set(R * Math.sin(th), -R * Math.cos(th), z); o.rotation.set(0, 0, 0); o.rotateZ(th); o.rotateY(yaw); return o; }
// the outline or the fill of a glyph as points in a unit square
function glyphPts(ch, n, edge, font = 'bold 170px Helvetica, Arial, sans-serif') {
  const N = 220, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, N / 2, N / 2 + 8);
  const d = x.getImageData(0, 0, N, N).data; const on = (i, j) => i >= 0 && j >= 0 && i < N && j < N && d[(j * N + i) * 4 + 3] > 100; const pts = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (on(i, j) && (!edge || !on(i - 1, j) || !on(i + 1, j) || !on(i, j - 1) || !on(i, j + 1))) pts.push([(i - N / 2) / (N / 2), -(j - N / 2) / (N / 2)]);
  const out = [], st = Math.max(1, pts.length / n); for (let k = 0; k * st < pts.length && out.length < n; k++) out.push(pts[Math.floor(k * st)]); return out;
}
// anamorphosis: pieces thrown through the room that close into one picture from one pair of footprints
function anamorph(g, pts, V, yaw, D, S, lift, geo, mat, inside, seed = 7, base = 0.16) {
  const r = rng(seed), m = new THREE.InstancedMesh(geo, mat, pts.length), o = new THREE.Object3D(), eye = new THREE.Vector3(V[0], V[1], V[2]);
  const c = new THREE.Vector3(V[0] - Math.sin(yaw) * D, V[1] + lift, V[2] - Math.cos(yaw) * D), rx = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  pts.forEach((p, i) => {
    const q = c.clone().addScaledVector(rx, p[0] * S).add(new THREE.Vector3(0, p[1] * S, 0)); let s = 1, pos = q, k = 0;
    do { s = 0.35 + r() * 1.5; pos = eye.clone().lerp(q, s); } while (!inside(pos) && ++k < 30);
    if (k >= 30) { s = 0.5; pos = eye.clone().lerp(q, s); }
    o.position.copy(pos); o.scale.setScalar(base * s); o.lookAt(eye); o.rotateZ(r() * 6); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
  });
  m.castShadow = false; g.add(m); return m;
}
function footprints(K, g, x, z, yaw) {
  const t = K.canvas(256, 256, (c) => { c.clearRect(0, 0, 256, 256); c.fillStyle = '#2962ff'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(128 + s * 44, 110, 26, 62, s * 0.12, 0, TAU); c.fill(); c.beginPath(); c.ellipse(128 + s * 40, 208, 22, 26, 0, 0, TAU); c.fill(); } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.set(-Math.PI / 2, 0, yaw); m.position.set(x, 0.012, z); g.add(m); return m;
}
const ringDoor = (R, a) => ({ p: [R * Math.sin(a), 0, -R * Math.cos(a)], ry: -a });

export const ORDER = ['token', 'automat', 'penn', 'club', 'checker', 'payphone', 'elephant', 'mail', 'sandwich', 'departures'];
const EG = {
  token: ['Exact nostalgia only.', 'This entrance owes you nothing.', 'Somebody definitely swallowed one.'],
  automat: ['Pie does not validate parking.', 'Management regrets the future.', 'Your grandmother understood this interface.'],
  penn: ['Arrivals were once an occasion.', 'Please admire before demolition.', 'Air rights include this sigh.'],
  club: ['Soap is an opening act.', 'Everybody here almost made it.', 'Your band can load in yesterday.'],
  checker: ['Off duty, spiritually.', 'The meter remembers traffic.', 'Yes, that airport costs extra.'],
  payphone: ['Incoming calls accepted. Explanations are not.', 'Please deposit one quarter century.', 'Your battery was not involved.'],
  elephant: ['No, the elephant was not subtle then either.', 'Your room is in the organ.', 'Trunk storage is literal.'],
  mail: ['Priority was a pressure setting.', 'In 1897 they sent a cat through. The cat was fine. The cat was furious.', 'Your parcel has entered municipal circulation.'],
  sandwich: ['The portion was a zoning violation.', 'The pickle is load bearing.', 'It is not a sandwich. We checked.'],
  departures: ['Unclaimed opinions will be retained.', 'Nothing here was lost politely.', 'The city kept the curve.'],
};
const egg = (K, id, n) => K.found(id + n);
const reg = (K, id) => EG[id].forEach((l, i) => { K.egg(new THREE.Object3D(), id + (i + 1), l); });

export const CHAMBERS = {};
const def = (c) => { CHAMBERS[c.id] = c; };

// ============================================================ 1. THE TOKEN (the hub)
const HUB_R = 13, DOOR_R = 12.2;
def({
  id: 'token', tone: [110, 'sine', 0.02, 400], name: 'The Token', years: '1953 to 2003', door: 'token',
  lost: 'The subway token, 1953 to May 4, 2003.', kicker: 'A small piece of metal that used to get you somewhere.',
  bg: 0x0a0806, fog: [0x0a0806, 0.012], env: 'golden', envI: 0.7, bloom: 0.45, spawn: [0, 0, 6.5, 0],
  doors: ORDER.slice(1).map((id, i) => ({ to: id, ...ringDoor(DOOR_R, (i + 0.5) / 9 * TAU) })),
  arrive: Object.fromEntries(ORDER.slice(1).map((id, i) => { const a = (i + 0.5) / 9 * TAU; return [id, [8.6 * Math.sin(a), 0, -8.6 * Math.cos(a), Math.PI - a]]; })),
  walk: (x, z) => { const r = Math.hypot(x, z); return r < 12.5 && r > 1.2 ? 0 : null; },
  build(g, K, C) {
    reg(K, 'token');
    { const ped = K.mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.7, 24), std({ color: 0x5a1220, roughness: 0.95 })); ped.position.set(-2.6, 0.35, 3.6); g.add(ped); const tt = K.mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.004, 20), brass()); tt.position.set(-2.6, 0.704, 3.6); g.add(tt); const ts2 = K.sign('ACTUAL SIZE OF YOUR\nREMAINING BALANCE', { width: 0.7, bg: '#0d0d0d', glow: 0.5 }); ts2.position.set(-2.6, 1.15, 3.6); ts2.lookAt(0, 1.15, 7.5); g.add(ts2); K.click(ped, () => K.say('One fare. Nonrefundable since 2003.')); }
    hemi(g, 0xf2ece4, 0x16181e, 0.45);   /* neutral sky, ink ground: the brass stops reading as mustard (audit 2026-12-19) */ spot(g, 0, 15, 0, 0, 0, 0, 0xffd9a0, 420, 0.85); point(g, 0, 3.2, 0, 0xffc070, 30, 22);
    const floor = K.mesh(new THREE.CircleGeometry(HUB_R + 0.4, 96), K.pbr('marble', 7, 7, { color: 0x3a342c, roughness: 0.32, metalness: 0.2 })); floor.rotation.x = -Math.PI / 2; g.add(floor);
    const inlay = K.mesh(new THREE.CircleGeometry(6.2, 96), std({ map: K.tex('tex/token_face.jpg'), metalness: 0.9, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -1 })); inlay.rotation.x = -Math.PI / 2; inlay.position.y = 0.006; g.add(inlay);
    const wall = K.mesh(new THREE.CylinderGeometry(HUB_R, HUB_R, 9, 96, 1, true), K.paper('w_token', 5, 1, { metalness: 0.55, roughness: 0.4, side: THREE.BackSide })); wall.position.y = 4.5; g.add(wall);
    // the milled rim of the coin, twice, and the dome
    for (const y of [0.25, 9]) { const t = K.mesh(new THREE.TorusGeometry(HUB_R - 0.1, 0.32, 14, 120), brass()); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); }
    const dome = K.mesh(new THREE.SphereGeometry(HUB_R, 64, 24, 0, TAU, 0, Math.PI / 2), K.paper('w_token', 6, 2, { metalness: 0.6, roughness: 0.45, side: THREE.BackSide })); dome.scale.y = 0.62; dome.position.y = 9; g.add(dome);
    // the Y is the skylight
    const ys = new THREE.Shape(); const yw = 0.9; ys.moveTo(-yw, -4); ys.lineTo(yw, -4); ys.lineTo(yw, 0); ys.lineTo(3.6, 3.6); ys.lineTo(2.2, 4.6); ys.lineTo(0, 1.9); ys.lineTo(-2.2, 4.6); ys.lineTo(-3.6, 3.6); ys.lineTo(-yw, 0); ys.lineTo(-yw, -4);
    const sky = new THREE.Mesh(new THREE.ShapeGeometry(ys), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.7, 2.0), side: THREE.DoubleSide })); sky.rotation.x = Math.PI / 2; sky.position.y = 16.6; g.add(sky);
    // the big one, turning
    const coin = new THREE.Group(); const faceM = std({ map: K.tex('tex/token_face.jpg'), metalness: 0.95, roughness: 0.3 });
    const cm = K.mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.22, 72), [brass(), faceM, faceM]); cm.rotation.x = Math.PI / 2; coin.add(cm); coin.position.set(0, 4.6, 0); g.add(coin); C.coin = coin;
    K.click(cm, () => egg(K, 'token', 3));
    const plinth = K.mesh(new THREE.CylinderGeometry(1.0, 1.25, 0.9, 48), K.pbr('marble', 2, 1, { color: 0x1a1612, roughness: 0.25 })); plinth.position.y = 0.45; g.add(plinth);
    const stem = K.mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 12), brass()); stem.position.y = 1.9; g.add(stem);
    // tokens falling down the light, for ever
    const rain = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.09, 0.016, 20), brass(), 140); g.add(rain); C.rain = rain; const r = rng(3);
    C.drops = [...Array(140)].map(() => ({ a: r() * TAU, d: 0.6 + r() * 4.2, y: r() * 16, v: 0.5 + r() * 0.9, s: r() * 6 }));
    // the turnstile that started all of this
    K.glb('turnstile', 1.15).then((t) => { t.position.set(0, 0, 3.4); g.add(t); K.click(t, () => { K.beep(180, 0.09, 'square'); egg(K, 'token', 2); K.say('PLEASE DEPOSIT ONE TOKEN. We stopped making them in 2003. ' + EG.token[1]); }); });
    // the Y that only one pair of feet can see
    const V = [0, 1.62, 9.4]; footprints(K, g, V[0], V[2], 0); C.V = V;
    anamorph(g, glyphPts('Y', 170, false), V, 0, 9.4, 2.7, 5.6, new THREE.BoxGeometry(1, 1, 0.12), std({ color: 0x397acc, roughness: 0.35, metalness: 0.1, emissive: 0x2962ff, emissiveIntensity: 0.5 }), (p) => Math.hypot(p.x, p.z) < 11.5 && p.y > 2.6 && p.y < 13, 11, 0.2);
    // New Yorkers between the doors
    const cast = K.cast('token'); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; K.art(g, cast[i], 12.82 * Math.sin(a), 2.15, -12.82 * Math.cos(a), -a, 1.25); }
    const title = K.sign('THE LOST AND FOUND', { width: 7, w: 2048, h: 256, bg: '#0d0d0d', glow: 0.7, rule: false }); title.position.set(0, 7.6, -12.6); g.add(title);
  },
  tick(t, dt, P, K) {
    const C = this, o = C._o || (C._o = new THREE.Object3D()); C.coin.rotation.y = t * 0.5;
    C.drops.forEach((d, i) => { d.y -= d.v * dt; if (d.y < 0) d.y = 16; o.position.set(Math.cos(d.a) * d.d, d.y, Math.sin(d.a) * d.d); o.rotation.set(t * d.v + d.s, d.s, t * 0.7 * d.v); o.updateMatrix(); C.rain.setMatrixAt(i, o.matrix); }); C.rain.instanceMatrix.needsUpdate = true;
    if (!C.seen && Math.hypot(P.x - C.V[0], P.z - C.V[2]) < 0.45 && Math.abs(Math.sin(P.yaw / 2)) < 0.12) { C.seen = 1; egg(K, 'token', 1); }
  },
});

// ============================================================ 2. THE AUTOMAT
const AU = { R: 9, r0: 5.6, pitch: 4.5, turns: 4 }; AU.top = AU.pitch * AU.turns;
def({
  id: 'automat', tone: [220, 'triangle', 0.012, 900], name: 'The Automat', years: '1912 to 1991', door: 'automat',
  lost: 'The last Automat in New York, Third Avenue and 42nd Street, closed in 1991.', kicker: 'The pie was behind glass. So was the social contract.',
  bg: 0x1c160e, fog: [0x1c160e, 0.028], env: 'golden', envI: 0.7, bloom: 0.3, spawn: [-3.4, 0, -2.2, -2.2],
  doors: [{ to: 'token', p: [0, 0, -8.1], ry: 0, h: 3.0, w: 2.2 }, { to: 'penn', p: [7.25, AU.top, -0.9], ry: Math.PI, hidden: false, test: (P) => P.y > AU.top - 0.25 }],
  walk(x, z, y) {
    const r = Math.hypot(x, z); if (r > 8.65 || r < 1.75) return null;
    let th = Math.atan2(z, x); if (th < 0) th += TAU; let best = null;
    if (r >= AU.r0) {
      for (let n = 0; n <= AU.turns; n++) { const h = AU.pitch * (th / TAU + n); if (h <= AU.top + 0.02 && h <= y + 0.7 && h >= y - 1.5 && (best == null || h > best)) best = h; }
      const h0 = AU.pitch * th / TAU; if (best == null && y < 0.8) return h0 > 0.7 && h0 < 2.2 ? null : 0;
      if (best != null && best < 0.7 && y < 0.8) return best;
      return best != null ? best : (y < 0.8 ? 0 : null);
    }
    return y < 0.9 ? 0 : null;
  },
  build(g, K, C) {
    reg(K, 'automat');
    hemi(g, 0xffe8c0, 0x2a2014, 0.5); for (let i = 0; i < 4; i++) point(g, Math.cos(i * 2.1) * 4, 3.4 + i * 6, Math.sin(i * 2.1) * 4, 0xffd9a0, 15, 18, i === 0);
    const floor = K.mesh(new THREE.CircleGeometry(AU.R, 72), K.pbr('terrazzo', 5, 5, { color: 0xd8ccb0, roughness: 0.3 })); floor.rotation.x = -Math.PI / 2; g.add(floor);
    const wm = K.paper('w_automat', 8, 14, { side: THREE.BackSide, roughness: 0.3, metalness: 0.35, emissive: 0xffffff, emissiveIntensity: 0.27 }); wm.emissiveMap = wm.map;
    const wall = K.mesh(new THREE.CylinderGeometry(AU.R, AU.R, 56, 96, 1, true), wm); wall.position.y = 28; g.add(wall); C.wall = wall; wall.castShadow = false;
    // the ramp: one marble ribbon, four turns
    const seg = 64 * AU.turns, pos = [], uv = [], idx = [];
    for (let i = 0; i <= seg; i++) { const a = i / 64 * TAU, h = AU.pitch * i / 64; for (const [rr, u] of [[AU.r0, 0], [AU.R, 1]]) { pos.push(Math.cos(a) * rr, h, Math.sin(a) * rr); uv.push(u, i / 8); } if (i < seg) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); rg.setIndex(idx); rg.computeVertexNormals();
    const ramp = K.mesh(rg, K.pbr('marble', 1, 1, { side: THREE.DoubleSide, roughness: 0.3, color: 0xe8dcc4 })); g.add(ramp);
    const pts = []; for (let i = 0; i <= seg; i += 2) { const a = i / 64 * TAU; pts.push(new THREE.Vector3(Math.cos(a) * AU.r0, AU.pitch * i / 64 + 1.0, Math.sin(a) * AU.r0)); }
    const curve = new THREE.CatmullRomCurve3(pts); g.add(K.mesh(new THREE.TubeGeometry(curve, seg, 0.05, 8), brass()));
    const edge = K.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y - 1.06, p.z))), seg, 0.09, 8), brass()); g.add(edge);
    // the column of pie
    const col = new THREE.Group(); g.add(col); C.col = col;
    const pie = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.2, 0.92, 0.2, 40), std({ color: 0xc4b8a4, metalness: 0.7, roughness: 0.4 }), 60); const top = new THREE.InstancedMesh(new THREE.SphereGeometry(1.13, 40, 8, 0, TAU, 0, 0.5).translate(0, -0.99, 0).scale(1, 0.9, 1), std({ color: 0xffffff, roughness: 0.42 }), 60);
    const crustI = new THREE.InstancedMesh(new THREE.TorusGeometry(1.26, 0.1, 10, 48).rotateX(Math.PI / 2), std({ color: 0xd6a662, roughness: 0.85 }), 60), lat = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.035, 0.1), std({ color: 0xd8a45c, roughness: 0.8 }), 120), Ml = new THREE.Matrix4(), q0 = new THREE.Quaternion(); let ln = 0; const o = new THREE.Object3D(), r = rng(5);
    const fill = [0xf2dc9a, 0x7a1e2c, 0xe8b23a, 0x4a2a5a, 0xf4f0e0, 0x5a3418];
    for (let i = 0; i < 60; i++) { o.position.set((r() - 0.5) * 0.25, 1.0 + i * 0.78, (r() - 0.5) * 0.25); o.rotation.set((r() - 0.5) * 0.6, r() * 6, (r() - 0.5) * 0.6); o.updateMatrix(); pie.setMatrixAt(i, o.matrix); o.position.y += 0.17; o.updateMatrix(); top.setMatrixAt(i, o.matrix); crustI.setMatrixAt(i, o.matrix); top.setColorAt(i, new THREE.Color(i % 3 === 0 ? 0x4a0e1e : fill[i % 6]));
      if (i % 3 === 0) for (let k = 0; k < 6; k++) { const off = (k % 3 - 1) * 0.5, len = 2 * Math.sqrt(1.12 * 1.12 - off * off); q0.setFromAxisAngle(new THREE.Vector3(0, 1, 0), k < 3 ? 0 : Math.PI / 2); Ml.compose(new THREE.Vector3(k < 3 ? 0 : off, 0.1, k < 3 ? off : 0), q0, new THREE.Vector3(len, 1, 1)); lat.setMatrixAt(ln++, new THREE.Matrix4().multiplyMatrices(o.matrix, Ml)); } }
    lat.count = ln; col.add(crustI, lat);
    col.add(pie, top); const pole = K.mesh(new THREE.CylinderGeometry(0.09, 0.09, 56, 12), std({ color: 0xdddddd, metalness: 1, roughness: 0.15 })); pole.position.y = 28; g.add(pole);
    const base = K.mesh(new THREE.CylinderGeometry(1.6, 1.7, 0.8, 48), std({ color: 0xe6e6e6, metalness: 1, roughness: 0.2 })); base.position.y = 0.4; g.add(base);
    K.click(pie, () => egg(K, 'automat', 3));
    // the slice that comes to you
    const sl = new THREE.Group(); sl.add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 24, 1, false, 0, 0.8), std({ color: 0x7a1e2c, roughness: 0.45 })), new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.02, 24, 1, false, 0, 0.8), std({ color: 0xd8a04c, roughness: 0.7 })));
    sl.children[1].position.y = 0.06; sl.visible = false; g.add(sl); C.slice = sl; C.pies = 0; C.spin = 0;
    K.click(wall, (hit) => { if (C.busy) return; C.busy = 1; C.spin = 1.4; C.from = hit.point.clone(); C.tSlice = 0; K.beep(1500, 0.05, 'square'); });
    K.glb('nyb_batteries_piecase', 1.7).then((m) => { m.position.set(-4.2, 0, 2.6); m.rotation.y = 2.2; g.add(m); });
    for (const [x, z, ry] of [[-4.6, -1.2, 1.5], [3.2, -3.6, -0.6], [-2.2, 4.3, 2.6], [4.4, 1.9, -1.9]]) K.glb('lf_urn', 1.7).then((m) => { m.position.set(x, 0, z); m.rotation.y = ry; g.add(m); K.click(m, () => K.say('Coffee, five cents, from the mouth of a dolphin. 1912 to 1991.')); });
    { const a = 2.75, sh = K.mesh(new THREE.BoxGeometry(0.5, 0.04, 0.3), brass()); sh.position.set(Math.cos(a) * 8.75, 1.3, Math.sin(a) * 8.75); sh.lookAt(0, 1.3, 0); g.add(sh); const tp = K.mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.03, 20), std({ color: 0xc98f4a, roughness: 0.8 })); tp.position.set(Math.cos(a) * 8.72, 1.335, Math.sin(a) * 8.72); g.add(tp); const ip = K.sign('INSTALLMENT PLAN', { width: 0.5, bg: '#7a1e2c', glow: 0.5 }); ip.position.set(Math.cos(a) * 8.9, 1.62, Math.sin(a) * 8.9); ip.lookAt(0, 1.62, 0); g.add(ip); K.click(tp, () => K.say('One twelfth of a pie now. The rest in eleven easy nickels.')); }
    const s = K.sign('ONE NICKEL\nPRESS ANY LITTLE DOOR', { width: 2.6, bg: '#7a1e2c', glow: 0.5 }); s.position.set(-3.6, 2.9, -3.8); s.rotation.y = 0.75; g.add(s);
  },
  tick(t, dt, P, K, cam) {
    const C = this; C.col.rotation.y = t * 0.12;
    if (C.spin > 0.002) { const d = C.spin * Math.min(1, dt * 2.2); C.wall.rotation.y += d; C.spin -= d; if (Math.floor((C.spin + d) * 12) !== Math.floor(C.spin * 12)) K.beep(240, 0.03, 'square', 0.04); }
    if (C.busy) {
      C.tSlice += dt; const sl = C.slice; sl.visible = true; const tgt = new THREE.Vector3(0, -0.22, -0.8).applyMatrix4(cam.matrixWorld); const k = Math.min(1, C.tSlice / 1.6); const e = k * k * (3 - 2 * k);
      sl.position.lerpVectors(C.from, tgt, e); sl.rotation.y = t * 2; sl.scale.setScalar(0.6 + e * 0.5);
      if (C.tSlice > 4.2) { sl.visible = false; C.busy = 0; C.pies++; egg(K, 'automat', 1); K.say(`PIE No. ${C.pies}. ${EG.automat[(C.pies - 1) % 3]}`); }
    }
    if (P.y > AU.top - 1.2) egg1(K, C, 'automat', 2);
  },
});
function egg1(K, C, id, n) { if (C['_e' + n]) return; C['_e' + n] = 1; egg(K, id, n); }

// ============================================================ 3. PENN STATION, UNROLLED
const PN = { R: 11, z0: -40, z1: 40 };
def({
  id: 'penn', tone: [82, 'sine', 0.03, 300], name: 'Penn Station, Unrolled', years: '1910 to 1963', door: 'penn', mode: 'tube', R: PN.R, z0: PN.z0, z1: PN.z1,
  lost: 'Pennsylvania Station opened in 1910. They started tearing it down in 1963.', kicker: 'They improved the real estate. The arriving suffered.',
  bg: 0x9aa39c, fog: [0x9aa39c, 0.0075], env: 'day', envI: 0.6, bloom: 0.22, exposure: 0.8, spawn: [0, 30, 0], speed: 5.2,
  doors: [{ to: 'token', hidden: true, test: (P) => P.tz > PN.z1 - 0.8 }, { to: 'club', hidden: true, test: (P) => P.tz < PN.z0 + 0.8 }],
  build(g, K, C) {
    reg(K, 'penn');
    hemi(g, 0xdce8f2, 0xb8b4a8, 0.8); for (const z of [-30, -10, 10, 30]) point(g, 0, 0, z, 0xfff0d8, 38, 30, z === 10);
    const wm = K.paper('w_penn', 5, 12, { side: THREE.BackSide, roughness: 0.55, emissive: 0xc8d0cd, emissiveIntensity: 0.05 }); wm.emissiveMap = wm.map;
    const tube = K.mesh(new THREE.CylinderGeometry(PN.R, PN.R, 80, 96, 1, true), wm); tube.rotation.x = Math.PI / 2; g.add(tube); tube.castShadow = false;
    const ribs = new THREE.InstancedMesh(new THREE.TorusGeometry(PN.R - 0.16, 0.15, 10, 96), std({ color: 0x625f58, metalness: 0.4, roughness: 0.9 }), 13); const o = new THREE.Object3D();
    for (let i = 0; i < 13; i++) { o.position.set(0, 0, -40 + i * 80 / 12); o.updateMatrix(); ribs.setMatrixAt(i, o.matrix); } g.add(ribs);
    const str = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 80, 6).rotateX(Math.PI / 2), std({ color: 0x6f7268, metalness: 0.6, roughness: 0.6 }), 24); for (let i = 0; i < 24; i++) { const a = (i + 0.5) / 24 * TAU; o.position.set(Math.sin(a) * (PN.R - 0.12), -Math.cos(a) * (PN.R - 0.12), 0); o.updateMatrix(); str.setMatrixAt(i, o.matrix); } g.add(str);
    const paper = K.mesh(new THREE.BoxGeometry(0.42, 0.03, 0.3), std({ color: 0xe8e2d0, roughness: 0.9 })); tubePut(paper, PN.R - 0.5, Math.PI, 24, 0.4); g.add(paper); K.click(paper, () => K.say('October 28, 1963. Demolition begins. Page one, below the fold.'));
    // both ends look down the concourse that was there
    for (const [z, ry, label] of [[PN.z0, 0, 'TO THE BATHROOM AT THE CLUB'], [PN.z1, Math.PI, 'TO THE TOKEN']]) {
      const cap = new THREE.Mesh(new THREE.CircleGeometry(PN.R, 64), K.vista('penn', { span: 0.55, vs: 0.9, yaw: ry, gain: 0.85 })); cap.position.z = z; cap.rotation.y = ry; g.add(cap);
      for (let k = 0; k < 3; k++) { const s = K.sign(label, { width: 5, bg: '#0d0d0d', glow: 0.8 }); tubePut(s, PN.R - 3.4, k / 3 * TAU, z + (ry ? -1.2 : 1.2), ry); g.add(s); }
    }
    // the clock at the middle of gravity: four faces, the real time
    const face = K.canvas(512, 512, () => {}); C.face = face; const fm = new THREE.MeshBasicMaterial({ map: face });
    const clock = new THREE.Group(); for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), fm); f.rotation.z = k * Math.PI / 2; f.rotateX(Math.PI / 2); f.translateZ(1.2); clock.add(f); }
    const body = K.mesh(new THREE.BoxGeometry(2.38, 2.38, 2.38), brass()); clock.add(body); clock.position.set(0, 0, 0); g.add(clock); C.clock = clock; K.click(body, () => egg(K, 'penn', 2));
    point(g, 0, 0, 3, 0xf3d7ad, 60, 12); point(g, 0, 0, -3, 0xf3d7ad, 60, 12);
    [[0.5, -14, 0.3], [2.6, 12, -0.4], [4.4, -26, 0.2]].forEach(([th, z, yw]) => { const b = K.sign('DELAYED SINCE 1963', { width: 2.6, bg: '#0d0d0d', fg: '#ffb020', glow: 0.8 }); tubePut(b, PN.R - 4.2, th, z, yw); g.add(b); const w1 = K.mesh(new THREE.CylinderGeometry(0.012, 0.012, 4.2, 5), std({ color: 0x222222 })); tubePut(w1, PN.R - 2.1, th, z); g.add(w1); });
    // lamps, benches, luggage and people, all the way round
    const r = rng(21);
    for (let i = 0; i < 16; i++) { const th = i / 16 * TAU + r(), z = -34 + r() * 68; K.glb('lamppost', 4.6).then((m) => { tubePut(m, PN.R, th, z); g.add(m); }); const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), glow(0xffe2a8, 2)); tubePut(l, PN.R - 4.5, th, z); g.add(l); }
    for (let i = 0; i < 14; i++) { const th = r() * TAU, z = -34 + r() * 68; K.glb('ph_painted_wooden_bench', 1.9).then((m) => { tubePut(m, PN.R, th, z, r() * 3); g.add(m); }); }
    for (let i = 0; i < 16; i++) { const th = r() * TAU, z = -34 + r() * 68; K.glb('ph_vintage_suitcase', 0.75).then((m) => { tubePut(m, PN.R, th, z, r() * 6); g.add(m); if (i === 0) K.click(m, () => egg(K, 'penn', 3)); else K.click(m, () => K.say('Unattended since 1963.')); }); }
    ['clerk', 'writer', 'editor', 'gown', 'maitre', 'cabbie', 'workgirl', 'wiseguy'].forEach((n, i) => { for (let k = 0; k < 2; k++) { const th = r() * TAU, z = -32 + r() * 64, yw = r() * 6; K.glb(n, 1.78).then((m) => { tubePut(m, PN.R, th, z, yw); g.add(m); }); } });
    // your own footprints, kept
    const fp = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.34), new THREE.MeshBasicMaterial({ color: 0x2962ff, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -3, side: THREE.DoubleSide }), 900); fp.count = 0; fp.frustumCulled = false; g.add(fp); C.fp = fp; C.fpn = 0; C.last = [0, 30];
  },
  enter(P) { this.th0 = P.th; },
  tick(t, dt, P, K) {
    const C = this, x = C.face.userData.x, d = new Date(), tt = d.getHours() % 12 + d.getMinutes() / 60, mm = d.getMinutes() + d.getSeconds() / 60;
    if (Math.floor(t * 2) !== C._ft) { C._ft = Math.floor(t * 2); x.fillStyle = '#f4efe2'; x.fillRect(0, 0, 512, 512); x.strokeStyle = '#111'; x.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; x.lineWidth = 10; x.beginPath(); x.moveTo(256 + Math.sin(a) * 200, 256 - Math.cos(a) * 200); x.lineTo(256 + Math.sin(a) * 232, 256 - Math.cos(a) * 232); x.stroke(); } for (const [a, l, w] of [[tt / 12 * TAU, 120, 16], [mm / 60 * TAU, 190, 10]]) { x.lineWidth = w; x.beginPath(); x.moveTo(256, 256); x.lineTo(256 + Math.sin(a) * l, 256 - Math.cos(a) * l); x.stroke(); } C.face.needsUpdate = true; }
    C.clock.rotation.z = t * 0.1;
    const dz = P.tz - C.last[1], ds = (P.th - C.last[0]) * PN.R; if (Math.hypot(dz, ds) > 0.62 && C.fpn < 900) {
      const o = C._o || (C._o = new THREE.Object3D()), side = C.fpn % 2 ? 0.13 : -0.13; tubePut(o, PN.R - 0.02, P.th + side / PN.R * Math.cos(P.yaw), P.tz - side * Math.sin(P.yaw), P.yaw); o.rotateX(-Math.PI / 2); o.updateMatrix(); C.fp.setMatrixAt(C.fpn++, o.matrix); C.fp.count = C.fpn; C.fp.instanceMatrix.needsUpdate = true; C.last = [P.th, P.tz];
    }
    if (Math.abs(P.th - C.th0) > Math.PI * 0.98) egg1(K, C, 'penn', 1);
  },
});

// ============================================================ 4. THE BATHROOM AT THE CLUB
const CL = { R: 2.7, z0: -22, z1: 22 };
def({
  id: 'club', tone: [55, 'sawtooth', 0.02, 180], name: 'The Bathroom at the Club', years: '1973 to 2006', door: 'club', mode: 'tube', R: CL.R, z0: CL.z0, z1: CL.z1,
  lost: 'The club at 315 Bowery, 1973 to 2006. People still describe the bathroom.', kicker: 'The acoustics were terrible. The room had other qualifications.',
  bg: 0x050404, fog: [0x070605, 0.03], env: 'room', envI: 0.35, bloom: 0.8, spawn: [0, 17, 0], speed: 3.6,
  doors: [{ to: 'token', hidden: true, test: (P) => P.tz > CL.z1 - 0.5 }, { to: 'checker', hidden: true, test: (P) => P.tz < CL.z0 + 0.5 }],
  build(g, K, C) {
    reg(K, 'club');
    hemi(g, 0xd8e8c8, 0x181410, 0.35);
    C.lamps = []; for (let i = 0; i < 6; i++) { const z = -19 + i * 7.6, th = i * 2.1; const l = new THREE.PointLight(0xd8efbd, 4.5, 9, 1.8); tubePut(l, CL.R - 0.5, th, z); g.add(l); const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 1.3), glow(0xd8efbd, 2.5)); tubePut(b, CL.R - 0.08, th, z); g.add(b); C.lamps.push([l, b]); }
    const tube = K.mesh(new THREE.CylinderGeometry(CL.R, CL.R, 44, 64, 1, true), K.paper('w_club', 3, 15, { side: THREE.BackSide, roughness: 0.6, bumpScale: 1.2 })); tube.rotation.x = Math.PI / 2; g.add(tube); tube.castShadow = false;
    // porcelain, on every side of you
    const por = std({ color: 0xe8e4d8, roughness: 0.18 }); const r = rng(9); C.flush = [];
    const prof = [[0.0, 0], [0.16, 0], [0.2, 0.1], [0.19, 0.3], [0.24, 0.4], [0.25, 0.44], [0.21, 0.44], [0.19, 0.36], [0.0, 0.2]].map((p) => new THREE.Vector2(p[0], p[1]));
    for (let i = 0; i < 12; i++) {
      const t = new THREE.Group(); const bowl = K.mesh(new THREE.LatheGeometry(prof, 24), por); bowl.scale.z = 1.3; const tank = K.mesh(new THREE.BoxGeometry(0.46, 0.4, 0.2), por); tank.position.set(0, 0.62, -0.34); const lev = K.mesh(new THREE.BoxGeometry(0.12, 0.03, 0.03), std({ color: 0xcccccc, metalness: 1, roughness: 0.2 })); lev.position.set(-0.16, 0.74, -0.23);
      t.add(bowl, tank, lev); const th = r() * TAU, z = -18 + i * 3.1 + r(); tubePut(t, CL.R, th, z, r() * 6); g.add(t); K.click(t, () => { if (C.wave == null) { C.wave = z; K.beep(90, 0.9, 'sawtooth', 0.09); egg(K, 'club', 1); } });
    }
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), std({ color: 0xffffff, metalness: 1, roughness: 0.06 })); const th = r() * TAU, z = -16 + i * 8; tubePut(m, CL.R - 0.06, th, z); m.rotateX(-Math.PI / 2); g.add(m); K.click(m, () => egg(K, 'club', 2)); }
    for (let i = 0; i < 6; i++) { const b = new THREE.Group(); const bowl = K.mesh(new THREE.SphereGeometry(0.27, 24, 12, 0, TAU, Math.PI / 2, Math.PI / 2), std({ color: 0xe8e4d8, roughness: 0.18, side: THREE.DoubleSide })); bowl.scale.set(1, 0.6, 0.8); bowl.position.y = 0.86; const ped = K.mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.7, 12), por); ped.position.y = 0.35; const tap = K.mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 12, Math.PI), std({ color: 0xcccccc, metalness: 1, roughness: 0.2 })); tap.position.set(0, 0.9, -0.2); tap.rotation.y = Math.PI / 2; b.add(bowl, ped, tap); tubePut(b, CL.R, r() * TAU, -17 + i * 6.4, r() * 6); g.add(b); K.click(b, () => K.say('The tap has been running since 1977.')); }
    // loose flyers that lift when the pipes go
    const n = 320, fl = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.3).translate(0, 0.15, 0), std({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide }), n); C.fl = fl; C.fly = [];
    const cols = [0xf4f0e0, 0xf2a0b8, 0xf2e070, 0xa8e0c0, 0xf4f0e0, 0xe86a4a];
    for (let i = 0; i < n; i++) { C.fly.push({ th: r() * TAU, z: -21 + r() * 42, yw: r() * 6, a: 0 }); fl.setColorAt(i, new THREE.Color(cols[i % 6])); } g.add(fl); C.dirty = true; C.wave = null;
    // the amp you leave through
    const cav = new THREE.Mesh(new THREE.SphereGeometry(9, 48, 32), std({ color: 0x0c0c0c, roughness: 0.95, side: THREE.BackSide })); cav.position.z = CL.z0 - 8.4; g.add(cav);
    const ct = K.canvas(64, 256, (x) => { for (let i = 0; i < 256; i++) { const v = 96 + Math.round(26 * Math.sin(i * 0.55) + 10 * Math.sin(i * 0.13)); x.fillStyle = `rgb(${v},${v - 4},${v - 10})`; x.fillRect(0, i, 64, 1); } });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(6.2, 3.4, 64, 8, true), std({ map: ct, bumpMap: ct, bumpScale: 2, roughness: 0.9, side: THREE.DoubleSide })); { const fl2 = new THREE.PointLight(0xffe8d0, 50, 16, 1.5); fl2.position.set(-2.6, 2.4, CL.z0 - 7.6); g.add(fl2); } cone.rotation.x = Math.PI / 2; cone.position.z = CL.z0 - 12.5; g.add(cone); C.cone = cone;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.7, 32, 16), std({ color: 0x111111, roughness: 0.3, metalness: 0.4 })); cap.position.z = CL.z0 - 13.6; g.add(cap); C.cap = cap;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6.3, 0.5, 14, 80), std({ color: 0x0e0e0e, roughness: 0.85 })); ring.position.z = CL.z0 - 10.8; g.add(ring); C.ring = ring;
    { const roll = K.mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.5, 28), std({ color: 0xa8a49a, roughness: 1 })); roll.rotation.z = Math.PI / 2; roll.position.set(3.1, 3.9, CL.z0 - 10.0); g.add(roll); const strip = K.mesh(new THREE.PlaneGeometry(1.1, 6.5, 1, 12), std({ color: 0xa8a49a, roughness: 1, side: THREE.DoubleSide })); strip.position.set(3.1, 0.6, CL.z0 - 9.3); strip.rotation.x = 0.08; g.add(strip); C.strip = strip; K.click(roll, () => K.say('The only thing in here that was ever replaced.')); const xl = new THREE.PointLight(0xb7c2a4, 40, 14, 1.6); xl.position.set(4, 3, CL.z0 - 7); g.add(xl); }
    const pl = new THREE.PointLight(0xff5a38, 60, 30, 1.4); pl.position.z = CL.z0 - 5; g.add(pl); C.pl = pl;
    const back = new THREE.Mesh(new THREE.CircleGeometry(CL.R, 48), K.vista('club', { span: 0.6, gain: 0.9, yaw: Math.PI })); back.position.z = CL.z1; back.rotation.y = Math.PI; g.add(back);
    const s = K.sign('EXIT THROUGH THE AMP', { width: 2.2, bg: '#922f35', glow: 0.9 }); tubePut(s, CL.R - 0.05, Math.PI, CL.z0 + 3); s.rotateX(-Math.PI / 2); g.add(s);
    const s2 = K.sign('EXIT THROUGH THE AMP', { width: 2.2, bg: '#922f35', glow: 0.9 }); tubePut(s2, CL.R - 0.05, 0, CL.z0 + 5); s2.rotateX(-Math.PI / 2); g.add(s2);
  },
  tick(t, dt, P, K, cam) {
    const C = this, beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2.2)), 8);
    C.cone.scale.z = 1 + beat * 0.14; C.cap.position.z = CL.z0 - 13.6 + beat * 0.5; C.pl.intensity = 30 + beat * 45; C.strip.rotation.x = 0.08 + beat * 0.07 + Math.sin(t * 1.3) * 0.03;
    C.lamps.forEach(([l, b], i) => { const f = Math.sin(t * 31 + i * 7) > 0.92 - (i === 2 ? 0.7 : 0) ? 0.25 : 1; l.intensity = 4.5 * f; b.material.emissiveIntensity = 2.5 * f; });
    if (C.wave != null) { C.wave -= dt * 13; C.dirty = true; if (C.wave < CL.z0 - 4) { C.wave = null; K.beep(55, 0.5, 'sawtooth', 0.12); } }
    if (C.dirty) { const o = C._o || (C._o = new THREE.Object3D()); C.fly.forEach((f, i) => { const d = C.wave == null ? 9 : Math.abs(f.z - C.wave); f.a = Math.max(0, 1 - d / 1.6); tubePut(o, CL.R - 0.03, f.th, f.z, f.yw); o.rotateX(-Math.PI / 2 + 0.06 + f.a * 1.25); o.updateMatrix(); C.fl.setMatrixAt(i, o.matrix); }); C.fl.instanceMatrix.needsUpdate = true; C.dirty = C.wave != null; }
    if (P.tz < -15) egg1(K, C, 'club', 3);
    if (P.tz < -12) cam.position.x += (Math.random() - 0.5) * beat * 0.03;
  },
});

// ============================================================ 5. THE LAST CHECKER
const CK = { R: 14, cy: 9 };
def({
  id: 'checker', tone: [98, 'triangle', 0.018, 500], name: 'The Last Checker', years: '1922 to 1999', door: 'checker',
  lost: 'The last licensed Checker cab in New York retired on July 26, 1999.', kicker: 'Enough legroom for a person and their entire opinion.',
  bg: 0x0a0806, fog: [0x1a1208, 0.012], env: 'golden', envI: 0.8, bloom: 0.75, spawn: [0, 0, 3.5, 0],
  doors: [{ to: 'token', p: [-4.6, 0, 0], ry: Math.PI / 2, w: 1.9, h: 2.9 }, { to: 'payphone', p: [4.6, 0, 0], ry: -Math.PI / 2, w: 1.9, h: 2.9 }],
  walk: (x, z) => (Math.hypot(x, z) < 5.6 ? 0 : null),
  build(g, K, C) {
    reg(K, 'checker');
    hemi(g, 0xffc880, 0x1a1410, 0.5); spot(g, 0, 12, 0, 0, 0, 0, 0xffd090, 240, 0.6);
    const rm = K.paper('w_road', 8, 8, { side: THREE.BackSide, roughness: 0.42, bumpScale: 1.5, emissive: 0xffffff, emissiveIntensity: 0.1 }); rm.emissiveMap = rm.map;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(CK.R, 96, 64), rm); ball.rotation.z = Math.PI / 2; ball.position.y = CK.cy; g.add(ball); ball.receiveShadow = true;
    // the island
    const isl = K.mesh(new THREE.CylinderGeometry(6, 5.6, 0.5, 64), K.pbr('concrete', 4, 4, { color: 0xb8b0a0 })); isl.position.y = -0.25; g.add(isl);
    const curb = K.mesh(new THREE.TorusGeometry(5.95, 0.12, 8, 80), std({ color: 0xe5b523, roughness: 0.5 })); curb.rotation.x = Math.PI / 2; curb.position.y = 0.02; g.add(curb);
    const stemI = K.mesh(new THREE.CylinderGeometry(0.5, 0.9, 6, 20), std({ color: 0x1a1a1a, roughness: 0.6 })); stemI.position.y = -3.4; g.add(stemI);
    K.glb('lamppost', 4.8).then((m) => { m.position.set(-2.2, 0, -3.6); g.add(m); K.click(m, () => egg(K, 'checker', 3)); }); point(g, -2.2, 4.6, -3.6, 0xffd9a0, 40, 14);
    K.glb('ph_fire_hydrant', 0.8).then((m) => { m.position.set(3.2, 0, -3.1); g.add(m); });
    const ts = K.sign('TAXI STAND\nRAISE YOUR HAND', { width: 1.5, bg: '#e5b523', fg: '#0d0d0d', glow: 0.5 }); ts.position.set(0, 2.5, -4.9); g.add(ts); const tp = K.mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 8), std({ color: 0x555555, metalness: 1, roughness: 0.3 })); tp.position.set(0, 1.3, -4.92); g.add(tp);
    const cone = K.mesh(new THREE.ConeGeometry(0.2, 0.62, 16), std({ color: 0xe8541a, roughness: 0.55 })); cone.position.set(-3.4, 0.31, 2.4); cone.rotation.z = 0.08; g.add(cone); const cb = K.mesh(new THREE.BoxGeometry(0.5, 0.04, 0.5), std({ color: 0x1a1a1a, roughness: 0.8 })); cb.position.set(-3.4, 0.02, 2.4); g.add(cb);
    for (const [x, z, rz] of [[2.6, 2.9, 0], [2.9, 3.1, 1.5], [-1.2, 4.4, 1.5], [1.4, -4.2, 0]]) { const cup = K.mesh(new THREE.CylinderGeometry(0.045, 0.032, 0.12, 12), std({ color: 0x2a4a9a, roughness: 0.6 })); cup.position.set(x, rz ? 0.045 : 0.06, z); cup.rotation.z = rz; g.add(cup); K.click(cup, () => K.say('WE ARE HAPPY TO SERVE YOU. The cup outlived the cab.')); }
    // the meter
    const mt = K.canvas(512, 256, () => {}); C.mt = mt; const meter = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.75, 0.3), [0, 0, 0, 0, 1, 1].map((f) => (f ? new THREE.MeshBasicMaterial({ map: mt }) : std({ color: 0x1a1a1a, roughness: 0.4, metalness: 0.6 })))); meter.position.set(0, 3.3, 0); g.add(meter); C.meter = meter; K.click(meter, () => egg(K, 'checker', 2));
    // the cabs: loops over your head, round the axis the lane lines run about
    C.cabs = []; const loops = [[-11.3, 1], [-8.2, -1], [-3.4, 1], [3.4, -1], [8.2, 1], [11.3, -1]];
    loops.forEach(([x0, dir], li) => { const rad = Math.sqrt(CK.R * CK.R - x0 * x0) - 0.03, n = rad > 12 ? 4 : 3; for (let k = 0; k < n; k++) { const cab = { x0, dir, rad, ph: k / n * TAU + li, v: 1, o: new THREE.Group() }; g.add(cab.o); C.cabs.push(cab);
      K.glb('checker', 5.2).then((m) => { const tint = new THREE.Color([0xffffff, 0xf2e6c8, 0xe0c890, 0xfff4d8, 0xd0c098][C.cabs.indexOf(cab) % 5]); m.traverse((q) => { if (q.isMesh && q.material && q.material.color) { q.material = q.material.clone(); q.material.color.multiply(tint); } }); cab.o.add(m); for (const [sx, col] of [[1, 0xfff2c0], [-1, 0xff2010]]) for (const sz of [-0.7, 0.7]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), glow(col, 6)); b.position.set(sx * 2.56, 0.75, sz); cab.o.add(b); } const roof = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.22), glow(0xffe890, 3)); roof.position.set(0, 1.82, 0); cab.o.add(roof); cab.roof = roof; }); } });
    { const sg = new THREE.Group(); sg.add(K.mesh(new THREE.BoxGeometry(0.5, 0.5, 1.5), std({ color: 0xe5b523, roughness: 0.5 }))); C.sig = [0xff2010, 0xffb020, 0x30ff60].map((c, i) => { const l = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), glow(c, 0.2)); l.rotation.x = Math.PI / 2; l.position.set(0, -0.26, (i - 1) * 0.46); sg.add(l); return l; }); const wire = K.mesh(new THREE.CylinderGeometry(0.02, 0.02, 3.2, 6), std({ color: 0x111111 })); wire.position.y = 1.85; sg.add(wire); sg.position.set(0, CK.cy + CK.R - 3.4, 0); g.add(sg); }
    C.stop = 0; C.fare = 2.0;
  },
  poke(P, K) { const C = this; if (C.stop > 0) return; C.stop = 5; egg(K, 'checker', 1); K.beep(392, 0.25, 'square', 0.05); setTimeout(() => K.beep(330, 0.4, 'square', 0.05), 260); K.say('Every cab stops. The one beside you goes off duty.'); let best = null, bd = 1e9; C.cabs.forEach((c) => { const d = c.o.position.distanceTo(new THREE.Vector3(P.x, 1.6, P.z)); if (d < bd) { bd = d; best = c; } }); C.off = best; if (best && best.roof) best.roof.material.emissiveIntensity = 0; },
  tick(t, dt, P, K) {
    const C = this; C.stop -= dt; if (C.stop <= 0 && C.off) { if (C.off.roof) C.off.roof.material.emissiveIntensity = 3; C.off = null; }
    const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
    const ph = t % 18, red = ph > 12, amb = ph > 10.5 && !red; C.sig[0].material.emissiveIntensity = red ? 7 : 0.2; C.sig[1].material.emissiveIntensity = amb ? 7 : 0.2; C.sig[2].material.emissiveIntensity = red || amb ? 0.2 : 7;
    C.cabs.forEach((c) => { const top = Math.cos(c.ph) < -0.55; const want = C.stop > 0 ? (c === C.off ? 2.6 : 0) : (red && Math.abs(c.x0) < 4 && top ? 0 : 1); c.v += (want - c.v) * Math.min(1, dt * 2.5); c.ph += c.dir * c.v * dt * 7.5 / c.rad; const s = Math.sin(c.ph), k = Math.cos(c.ph);
      c.o.position.set(c.x0, CK.cy - c.rad * k, c.rad * s); Y.set(-c.x0 / CK.R * 0, k, -s); X.set(0, s, k).multiplyScalar(c.dir); Z.crossVectors(X, Y); M.makeBasis(X, Y, Z); c.o.quaternion.setFromRotationMatrix(M); });
    C.fare += dt * 0.011 * (C.stop > 0 ? 0 : 1); if (Math.floor(t * 4) !== C._mt) { C._mt = Math.floor(t * 4); const x = C.mt.userData.x; x.fillStyle = '#0a0a0a'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#ff3a1a'; x.font = '700 120px JetBrains Mono, Courier New, monospace'; x.textAlign = 'center'; x.fillText('$ ' + C.fare.toFixed(2), 256, 150); x.font = '700 34px JetBrains Mono, Courier New, monospace'; x.fillStyle = '#ffb020'; x.fillText(C.stop > 0 ? 'OFF DUTY' : 'FARE   RATE 1   EXTRAS .50', 256, 215); x.fillText('WAITING SINCE 1999', 256, 50); C.mt.needsUpdate = true; }
    C.meter.rotation.y = t * 0.3;
  },
});

// ============================================================ 6. THE PAYPHONE FOREST
const PF = { G: 5.6, N: 27 };
const cellHash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const cellPos = (i, j) => [i * PF.G + (cellHash(i, j) - 0.5) * 3.4, j * PF.G + (cellHash(j + 31, i - 17) - 0.5) * 3.4];
def({
  id: 'payphone', tone: [350, 'sine', 0.008, 800], name: 'The Payphone Forest', years: '1905 to 2022', door: 'payphone',
  lost: 'The city took its last public street payphone off Seventh Avenue in May 2022.', kicker: 'Someone is calling a place instead of a person.',
  bg: 0x0a1320, fog: [0x070c14, 0.024], env: 'room', envI: 0.5, bloom: 0.5, exposure: 1.1, spawn: [0, 0, 0, 0],
  doors: [{ to: 'token', p: [-3, 0, 5], ry: Math.PI, w: 1.5, h: 2.6, r: 0.9 }, { to: 'elephant', p: [3, 0, 5], ry: Math.PI, w: 1.5, h: 2.6, r: 0.9 }],
  walk: () => 0,
  build(g, K, C) {
    reg(K, 'payphone');
    hemi(g, 0x4a8a9a, 0x0a0c10, 0.6); const moon = new THREE.DirectionalLight(0xa8c4ff, 0.8); moon.position.set(-30, 60, 20); g.add(moon); C.follow = new THREE.Group(); g.add(C.follow);
    const gm = K.pbr('asphalt', 220, 220, { color: 0x242830, roughness: 0.95, metalness: 0 }); gm.roughnessMap = null; const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), gm); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; C.follow.add(ground);
    const hz = K.horizon(C.follow, 'payphone', 420, 330, 1.6, 1.0, '#0a1320'); C.hz = hz;
    const n = PF.N * PF.N; C.parts = []; C.o = new THREE.Object3D();
    K.parts('nyb_payphone', 1.75).then((parts) => { parts.forEach((p) => { const im = new THREE.InstancedMesh(p.geometry, p.material, n); im.frustumCulled = false; g.add(im); C.parts.push(im); }); C.cell = null; });
    // beyond three cells a phone is a dark box: the real model 729 times was nine million triangles
    const far = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 1.7, 0.42).translate(0, 0.85, 0), std({ color: 0x1c1e22, metalness: 0.6, roughness: 0.5 }), n); far.frustumCulled = false; g.add(far); C.far = far;
    const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.07, 1.0, 8).translate(0, 0.5, 0), std({ color: 0x8a9298, metalness: 1, roughness: 0.35 }), n); post.frustumCulled = false; g.add(post); C.post = post;
    const lamp = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.07, 0.34), glow(0xbfe0ff, 0.55), n); lamp.frustumCulled = false; g.add(lamp); C.lamp = lamp;
    const pud = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), std({ color: 0x0a0e14, roughness: 0.08, metalness: 0.3 }), n); pud.frustumCulled = false; g.add(pud); C.pud = pud;
    // the one that rings
    C.ringCell = [2, -5]; C.answered = 0; C.turn = 0;
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), glow(0xffb020, 8)); g.add(bl); C.blink = bl; const rl = new THREE.PointLight(0xffa020, 0, 16, 1.6); g.add(rl); C.rl = rl;
    const hitbox = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3, 1.2), new THREE.MeshBasicMaterial({ visible: false })); g.add(hitbox); C.hitbox = hitbox;
    K.click(hitbox, () => {
      C.answered++; const k = Math.min(3, C.answered); egg(K, 'payphone', k); if (C.answered > 3) K.say(['It is for you. It is always for you.', 'Nobody there. Just your own footsteps.', 'Please hang up and try 1987 again.'][C.answered % 3]);
      C.turn = 5; K.beep(350, 0.6, 'sine', 0.05); K.beep(440, 0.6, 'sine', 0.05); const a = Math.random() * TAU, d = 5 + Math.floor(Math.random() * 4); C.ringCell = [Math.round(P_.x / PF.G + Math.cos(a) * d), Math.round(P_.z / PF.G + Math.sin(a) * d)];
    });
    K.glb('nyb_payphone', 0.3).then((m) => { m.position.set(1.9, 0.25, -2.6); m.rotation.y = -0.5; g.add(m); const pp = K.mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.25, 8), std({ color: 0x8a9298, metalness: 1, roughness: 0.35 })); pp.position.set(1.9, 0.125, -2.6); g.add(pp); const ls = K.sign('LOCAL CALLS ONLY', { width: 0.34, bg: '#0d0d0d', glow: 0.6 }); ls.position.set(1.9, 0.66, -2.6); ls.rotation.y = -0.5; g.add(ls); K.click(m, () => K.say('For ants. The rate was still a quarter.')); });
    // two glass booths: out, and on
    C.booths = this.doors.map((d) => { const b = new THREE.Group(); const fr = std({ color: 0x9aa4aa, metalness: 1, roughness: 0.3 }); for (const [x, z] of [[-0.9, -0.5], [0.9, -0.5], [-0.9, 0.9], [0.9, 0.9]]) { const c = K.mesh(new THREE.BoxGeometry(0.08, 3.1, 0.08), fr); c.position.set(x, 1.55, z); b.add(c); } const roof = K.mesh(new THREE.BoxGeometry(2.0, 0.3, 1.6), glow(0xd8ecff, 0.7)); roof.position.set(0, 3.2, 0.2); b.add(roof); K.glb('lf_booth', 2.7).then((m) => { m.position.set(2.1, 0, 0.2); b.add(m); }); g.add(b); return b; });
  },
  enter(P) { P_ = P; this.cell = null; this.place(P, true); },
  place(P, force) { // the way out keeps up with you
    const C = this; const d0 = C.doors[0]; if (!force && Math.hypot(P.x - d0.p[0], P.z - d0.p[2]) < 70) return;
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw); C.doors.forEach((d, i) => { const s = i ? 3 : -3; d.p = [P.x - fx * 6 + fz * s, 0, P.z - fz * 6 - fx * s]; d.ry = P.yaw + Math.PI; if (d.obj) { d.obj.position.set(...d.p); d.obj.rotation.y = d.ry; } const b = C.booths[i]; b.position.set(...d.p); b.rotation.y = d.ry; });
  },
  tick(t, dt, P, K) {
    const C = this; P_ = P; C.follow.position.set(P.x, 0, P.z); C.place(P, false);
    const ci = Math.round(P.x / PF.G), cj = Math.round(P.z / PF.G); C.turn -= dt;
    if (C.parts.length && (C.turn > 0 || !C.cell || C.cell[0] !== ci || C.cell[1] !== cj)) {
      C.cell = [ci, cj]; const o = C.o, h = (PF.N - 1) / 2; let k = 0, kn = 0;
      for (let i = -h; i <= h; i++) for (let j = -h; j <= h; j++) { const a = ci + i, b = cj + j, [x, z] = cellPos(a, b); const near = Math.hypot(x - P.x, z - P.z) < 1.2; o.position.set(x, near ? -50 : 1.0, z); o.rotation.set(0, C.turn > 0 ? Math.atan2(P.x - x, P.z - z) : cellHash(a + 7, b) * TAU, 0); o.scale.setScalar(1); o.updateMatrix(); const nearT = Math.abs(i) <= 3 && Math.abs(j) <= 3; if (nearT) { C.parts.forEach((im) => im.setMatrixAt(kn, o.matrix)); kn++; } else { C.far.setMatrixAt(k, o.matrix); } if (nearT) { o.position.y = -50; o.updateMatrix(); C.far.setMatrixAt(k, o.matrix); } o.position.y = near ? -50 : 0; o.updateMatrix(); C.post.setMatrixAt(k, o.matrix); o.position.y = near ? -50 : 2.85; o.updateMatrix(); C.lamp.setMatrixAt(k, o.matrix); o.position.set(x + 2.3, cellHash(a + 3, b + 9) > 0.5 ? 0.006 : -50, z + 1.6); o.rotation.set(0, cellHash(b, a) * 6, 0); o.scale.set(0.35 + cellHash(a, b + 5) * 0.7, 1, 0.25 + cellHash(b + 2, a) * 0.5); o.updateMatrix(); C.pud.setMatrixAt(k, o.matrix); k++; }
      C.parts.forEach((im) => { im.count = kn; im.instanceMatrix.needsUpdate = true; }); C.far.instanceMatrix.needsUpdate = true; C.post.instanceMatrix.needsUpdate = true; C.lamp.instanceMatrix.needsUpdate = true; C.pud.instanceMatrix.needsUpdate = true;
    }
    const [rx, rz] = cellPos(C.ringCell[0], C.ringCell[1]); const on = (t % 3) < 1.6 && Math.sin(t * 40) > 0; C.blink.position.set(rx, 3.15, rz); C.blink.visible = on; C.rl.position.set(rx, 3, rz); C.rl.intensity = on ? 30 : 0; C.hitbox.position.set(rx, 1.5, rz);
    const d = Math.hypot(rx - P.x, rz - P.z); if ((t % 3) < 1.6 && Math.floor(t * 12) % 2 === 0 && Math.floor(t * 12) !== C._rb) { C._rb = Math.floor(t * 12); K.beep(1250, 0.05, 'square', Math.min(0.07, 0.6 / (d + 4))); }
  },
});
let P_ = { x: 0, z: 0 };

// ============================================================ 7. INSIDE THE ELEPHANT
const EL = { a: 9, b: 6.5, c: 14, cy: 4.5 };
const elIn = (p, m = 0.9) => (p.x / (EL.a * m)) ** 2 + ((p.y - EL.cy) / (EL.b * m)) ** 2 + (p.z / (EL.c * m)) ** 2 < 1;
def({
  id: 'elephant', tone: [65, 'sine', 0.03, 250], name: 'Inside the Elephant', years: '1885 to 1896', door: 'elephant',
  lost: 'The Elephantine Colossus, a hotel shaped like an elephant, Coney Island, 1885. Burned 1896.', kicker: 'An elephant hotel. The normal hotels were too subtle.',
  bg: 0x0a0604, fog: [0x140c06, 0.014], env: 'golden', envI: 0.55, bloom: 0.85, spawn: [0, 0, 6.5, 0],
  doors: [{ to: 'token', p: [0, 0, 9.2], ry: Math.PI, w: 2, h: 3 }, { to: 'mail', p: [0, 0, -9.2], ry: 0, w: 2, h: 2.6, rim: 0x8a6a4a }],
  walk: (x, z) => ((x / 6.1) ** 2 + (z / 9.6) ** 2 < 1 && Math.hypot(x, z + 1) > 0.9 ? 0 : null),
  build(g, K, C) {
    reg(K, 'elephant');
    hemi(g, 0xffc890, 0x1a0e06, 0.4); point(g, 0, 7.6, 0, 0xffb060, 55, 26, true); point(g, 1.5, 2.6, 1.2, 0xfff0d8, 14, 6); point(g, -5, 4.6, 2, 0xffa040, 26, 14); point(g, 5, 4.6, -3, 0xffa040, 26, 14); point(g, 0, 3, -7, 0xffd0a0, 40, 14);
    const belly = new THREE.Group(); g.add(belly); C.belly = belly;
    const skin = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 48), K.paper('w_elephant', 7, 3, { side: THREE.BackSide, roughness: 0.7, bumpScale: 1.4 })); skin.scale.set(EL.a, EL.b, EL.c); skin.position.y = EL.cy; skin.receiveShadow = true; belly.add(skin);
    for (let i = -5; i <= 5; i++) { const z = i * 2.4, k = Math.sqrt(1 - (z / EL.c) ** 2); const rib = K.mesh(new THREE.TorusGeometry(1, 0.022, 8, 72), std({ color: 0x3a2414, roughness: 0.6 })); rib.scale.set(EL.a * k * 0.985, EL.b * k * 0.985, 8); rib.position.set(0, EL.cy, z); belly.add(rib); }
    const floor = K.mesh(new THREE.CircleGeometry(1, 72), K.pbr('planks', 5, 8, { color: 0x9a7248, roughness: 0.45 })); floor.scale.set(6.5, 10.1, 1); floor.rotation.x = -Math.PI / 2; g.add(floor);
    const rug = K.mesh(new THREE.CircleGeometry(1, 48), std({ color: 0x6a1e24, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 })); rug.scale.set(3, 5.4, 1); rug.rotation.x = -Math.PI / 2; rug.position.y = 0.01; g.add(rug);
    // the eyes: Luna Park, which also burned
    for (const s of [-1, 1]) { const e = new THREE.Group(); const gl = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), K.vista('elephant', { span: 0.5, vs: 0.8, off: -0.04, gain: 1.5 })); const rim = K.mesh(new THREE.TorusGeometry(1.5, 0.14, 12, 60), brass()); const lid = K.mesh(new THREE.TorusGeometry(1.5, 0.42, 12, 40, Math.PI), std({ color: 0x1c120c, roughness: 0.8 })); lid.position.z = 0.1; const bl = new THREE.PointLight(0x6fa8ff, 22, 9, 1.8); bl.position.z = 1.2; e.add(gl, rim, lid, bl); e.position.set(s * 3.1, 4.3, -11.35); e.lookAt(0, 3.4, 0); belly.add(e); K.click(gl, () => { egg(K, 'elephant', 2); C.trump = 1.6; }); }
    // bulbs through the belly: from the footprints they are an elephant
    const V = [0, 1.62, 3.2]; footprints(K, g, V[0], V[2], 0); C.V = V;
    C.bulbs = anamorph(g, glyphPts('\u{1F418}', 240, true, '150px Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif'), V, 0, 8, 2.7, 3.3, new THREE.SphereGeometry(0.42, 10, 8), glow(0xffd070, 1.4), (p) => elIn(p, 0.86) && p.y > 0.5, 5, 0.18);
    K.glb('lf_elephant', 2.1).then((m) => { m.position.set(0, 0.9, -1); m.rotation.y = 0.6; g.add(m); K.click(m, () => egg(K, 'elephant', 3)); });
    C.herd = []; for (let i = 0; i < 11; i++) K.glb('ph_carved_wooden_elephant', 0.5).then((m) => { g.add(m); C.herd.push([m, i]); K.click(m, () => K.say('Seeing the elephant: what you said in 1885 when you had been to Coney Island and did not want to discuss it.')); });
    K.glb('ph_vintage_suitcase', 0.2).then((m) => { g.add(m); C.herd.push([m, 11.2]); }); { const hs = K.sign('HOTEL', { width: 0.6, bg: '#3a2414', fg: '#edbe71', glow: 0.8 }); hs.position.set(0, 3.25, -1); hs.rotation.y = 0.6; g.add(hs); }
    const pl = K.mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.9, 32), K.pbr('marble', 2, 1, { color: 0x2a2018 })); pl.position.set(0, 0.45, -1); g.add(pl);
    K.glb('ph_sofa_02', 2.2).then((m) => { m.position.set(-4.1, 0, 2); m.rotation.y = Math.PI / 2; g.add(m); }); K.glb('ph_vintage_grandfather_clock_01', 2.3).then((m) => { m.position.set(4.6, 0, 1); m.rotation.y = -Math.PI / 2; g.add(m); });
    K.glb('ph_Chandelier_03', 2.4).then((m) => { m.position.set(0, 7.2, 0); g.add(m); });
    const s = K.sign('31 ROOMS · CIGARS IN THE FRONT LEG\nTELESCOPES IN THE EYES', { width: 3.4, bg: '#3a2414', fg: '#edbe71', glow: 0.5 }); s.position.set(0, 3.9, 9.3); s.rotation.y = Math.PI; g.add(s);
    C.trump = 0;
  },
  tick(t, dt, P, K) {
    const C = this, br = 1 + Math.sin(t * 0.9) * 0.012; C.herd.forEach(([m, i]) => { const a = t * 0.22 - i * 0.17; m.position.set(Math.cos(a) * 2.6, 0.01 + Math.abs(Math.sin(t * 4 + i)) * 0.03, -1 + Math.sin(a) * 4.6); m.rotation.y = -a + Math.PI; }); C.belly.scale.set(br, 1 + Math.sin(t * 0.9) * 0.02, 1);
    C.bulbs.material.emissiveIntensity = 1.3 + Math.sin(t * 3) * 0.25;
    if (C.trump > 0) { if (C.trump === 1.6) { try { K.beep(220, 0.5, 'sawtooth', 0.08); setTimeout(() => K.beep(330, 0.9, 'sawtooth', 0.09), 200); } catch (e) {} } C.trump -= dt; C.belly.scale.x = br + Math.sin(C.trump * 30) * 0.01; }
    if (Math.hypot(P.x - C.V[0], P.z - C.V[2]) < 0.45 && Math.abs(Math.sin(P.yaw / 2)) < 0.14) egg1(K, C, 'elephant', 1);
  },
});

// ============================================================ 8. PLEASE DO NOT FOLD THE CITY (the pneumatic mail)
def({
  id: 'mail', tone: [48, 'sawtooth', 0.02, 160], name: 'Please Do Not Fold the City', years: '1897 to 1953', door: 'mail',
  lost: 'Twenty seven miles of pneumatic mail tubes under New York, 1897 to 1953.', kicker: 'We put the mail underground. It still had somewhere to be.',
  bg: 0x050607, fog: [0x06080a, 0.02], env: 'room', envI: 0.6, bloom: 0.35, spawn: [0, 0, 1.5, 0],
  doors: [{ to: 'token', p: [0, 0, 5.3], ry: Math.PI, w: 1.7, h: 2.5, r: 0.95 }, { to: 'sandwich', p: [0, 0, -5.3], ry: 0, w: 1.7, h: 2.5, r: 0.95 }],
  walk: (x, z) => (Math.abs(x) < 1.55 && Math.abs(z) < 5.0 ? 0 : null),
  build(g, K, C) {
    reg(K, 'mail');
    hemi(g, 0xffe0b0, 0x101418, 0.5); point(g, 0, 2.9, 2.5, 0xffc880, 9, 9, true); point(g, 0, 2.9, -2.5, 0xffc880, 9, 9);
    // the carrier: a brass and leather can you can stand in, open above the waist
    const shell = K.mesh(new THREE.CylinderGeometry(2.6, 2.6, 11, 48, 1, true, Math.PI * 0.62, Math.PI * 0.76), K.paper('w_mail', 1, 2, { side: THREE.DoubleSide, metalness: 0.7, roughness: 0.4 })); shell.rotation.x = Math.PI / 2; shell.rotation.y = 0; shell.position.y = 1.9; g.add(shell);
    const deck = K.mesh(new THREE.BoxGeometry(3.3, 0.08, 10.6), K.pbr('planks', 2, 6, { color: 0x6a4a2a })); deck.position.y = -0.04; g.add(deck);
    for (let i = 0; i < 6; i++) { const rb = K.mesh(new THREE.TorusGeometry(2.6, 0.09, 10, 64), i % 3 ? std({ color: 0x7a8084, metalness: 0.75, roughness: 0.5 }) : brass()); rb.position.set(0, 1.9, -5.4 + i * 2.16); g.add(rb); }
    for (const z of [-5.5, 5.5]) { const seal = K.mesh(new THREE.TorusGeometry(2.75, 0.3, 12, 64), std({ color: 0x3a2618, roughness: 0.85 })); seal.position.set(0, 1.9, z); g.add(seal); }
    // the tube outside, and the rings that go by
    const om = K.paper('w_mail', 6, 40, { side: THREE.BackSide, metalness: 0.6, roughness: 0.5 }); const outer = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 400, 48, 1, true), om); outer.rotation.x = Math.PI / 2; outer.position.y = 1.9; g.add(outer); C.om = om;
    const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(5.0, 0.09, 8, 64), std({ color: 0x7a8084, metalness: 0.75, roughness: 0.5 }), 50);
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 8), glow(0xffd9a0, 3), 10); bulbs.frustumCulled = false; g.add(bulbs); C.bulbs = bulbs;
    const car = new THREE.Group(); const cbody = K.mesh(new THREE.CapsuleGeometry(0.55, 2.2, 8, 20), brass()); cbody.rotation.x = Math.PI / 2; car.add(cbody); for (const z of [-0.9, 0.9]) { const sl = K.mesh(new THREE.TorusGeometry(0.58, 0.09, 8, 24), std({ color: 0x1a1410, roughness: 0.9 })); sl.position.z = z; car.add(sl); } const env = K.mesh(new THREE.PlaneGeometry(0.3, 0.2), std({ color: 0xf4efe2, roughness: 0.9, side: THREE.DoubleSide })); env.position.set(0.3, 0.52, 0.9); env.rotation.set(0.4, 0.3, 0.9); car.add(env); g.add(car); C.car = car;
    const red = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), glow(0xff2010, 4)); red.position.set(1.15, 1.02, -0.9); g.add(red); C.red = red; rings.frustumCulled = false; g.add(rings); C.rings = rings; C.off = 0; C.v = 0; C.go = 0;
    const letters = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.24, 0.16), std({ color: 0xf4efe2, roughness: 0.9, side: THREE.DoubleSide }), 120); letters.frustumCulled = false; g.add(letters); C.letters = letters; const r = rng(4); C.lt = [...Array(120)].map(() => ({ a: r() * TAU, d: 3.2 + r() * 1.6, z: -100 + r() * 200, s: r() * 6 }));
    // the handle
    const h = new THREE.Group(); const arm = K.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 10), brass()); arm.position.y = 0.45; const knob = K.mesh(new THREE.SphereGeometry(0.1, 16, 12), std({ color: 0x922f35, roughness: 0.3 })); knob.position.y = 0.92; h.add(arm, knob); h.position.set(1.15, 0.9, -1.2); h.rotation.x = -0.5; g.add(h); C.handle = h;
    const hb = K.mesh(new THREE.BoxGeometry(0.4, 0.9, 0.5), brass()); hb.position.set(1.15, 0.45, -1.2); g.add(hb);
    const pull = () => { if (C.go > 0) return; C.go = 11; egg(K, 'mail', 1); K.beep(70, 2.5, 'sawtooth', 0.08); K.say('DISPATCHED. You are not moving. Tell your stomach.'); };
    K.click(h, pull); K.click(hb, pull);
    const s = K.sign('PULL TO DISPATCH\n35 MILES PER HOUR', { width: 1.2, bg: '#4b514b', fg: '#e8d8a8', glow: 0.5 }); s.position.set(1.52, 1.9, -1.2); s.rotation.y = -Math.PI / 2; g.add(s);
    K.glb('cat', 0.55).then((m) => { m.position.set(-1.0, 0, -2.6); m.rotation.y = 1.2; g.add(m); K.click(m, () => { egg(K, 'mail', 2); K.beep(700, 0.18, 'triangle'); }); });
    const sack = std({ color: 0xb8a888, roughness: 0.95 }); for (const [x, z, sc] of [[-1.1, 3.2, 1], [-0.9, 2.2, 0.8], [1.0, 3.6, 0.9], [-1.15, -0.4, 0.7]]) { const m = K.mesh(new THREE.SphereGeometry(0.42, 16, 12), sack); m.scale.set(sc, sc * 1.25, sc); m.position.set(x, 0.42 * sc, z); g.add(m); K.click(m, () => egg(K, 'mail', 3)); }
    { const big = K.sign('RETURN TO SENDER\nA CITY THAT NO LONGER EXISTS', { width: 1.9, bg: '#d8d2c2', fg: '#b0201a', glow: 0.05 }); big.position.set(0, 3.55, -2.4); big.rotation.set(0.55, 0, 0.14); g.add(big); C.big = big; K.click(big, () => K.say('Addressee unknown. Forwarding order expired 1953.')); }
    C.cam0 = 68;
  },
  leave() { const c = window.__cam; c.fov = c.userData.fov0 || 68; c.updateProjectionMatrix(); },
  tick(t, dt, P, K, cam) {
    const C = this; if (C.go > 0) { C.go -= dt; const want = C.go > 3 ? 70 : 0; C.v += (want - C.v) * Math.min(1, dt * (C.go > 3 ? 0.6 : 1.2)); C.handle.rotation.x = 0.5; } else { C.v *= 0.97; C.handle.rotation.x = -0.5; }
    C.off += C.v * dt; const o = C._o || (C._o = new THREE.Object3D());
    for (let i = 0; i < 50; i++) { let z = ((i * 8 + C.off) % 400 + 400) % 400 - 200; o.position.set(0, 1.9, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); C.rings.setMatrixAt(i, o.matrix); if (i % 5 === 0) { o.position.set(0, 1.9 + 4.85, z); o.updateMatrix(); C.bulbs.setMatrixAt(i / 5, o.matrix); } } C.rings.instanceMatrix.needsUpdate = true; C.bulbs.instanceMatrix.needsUpdate = true;
    C.big.position.y = 3.55 + Math.sin(t * 0.7) * 0.08; C.big.rotation.z = 0.14 + Math.sin(t * 0.5) * 0.05;
    C.car.position.set(-3.7, 2.6, ((t * 9 - C.off * 0.35) % 120 + 120) % 120 - 60); C.red.material.emissiveIntensity = C.go > 0 ? 6 : 1.2 + Math.sin(t * 5);
    C.lt.forEach((l, i) => { const z = ((l.z + C.off * 0.8) % 200 + 200) % 200 - 100; o.position.set(Math.cos(l.a) * l.d, 1.9 + Math.sin(l.a) * l.d, z); o.rotation.set(t + l.s, l.s, t * 0.6 + l.s); o.updateMatrix(); C.letters.setMatrixAt(i, o.matrix); }); C.letters.instanceMatrix.needsUpdate = true;
    C.om.map.offset.y = -C.off / 10; const f = (cam.userData.fov0 || 68) + Math.min(22, C.v * 0.32); if (Math.abs(cam.fov - f) > 0.05) { cam.fov = f; cam.updateProjectionMatrix(); }
    if (C.v > 5) { cam.position.x += (Math.random() - 0.5) * 0.0006 * C.v; cam.position.y += (Math.random() - 0.5) * 0.0006 * C.v; }
  },
});

// ============================================================ 9. THE SANDWICH
const SW = { a: 13.2, b: 8.4 };
const PICK = [[-7, -3], [6.5, 3.4], [-3, 4.6], [8.6, -2.6], [2.5, -5], [-9.6, 2.2]];
def({
  id: 'sandwich', tone: [147, 'triangle', 0.012, 500], name: 'The Sandwich', years: '1937 to 2016', door: 'sandwich',
  lost: 'The delicatessen on Seventh Avenue, 1937 to December 30, 2016. The pastrami came by the pound, per sandwich.', kicker: 'The portion was a zoning violation.',
  bg: 0x1a1008, fog: [0x2a1a0c, 0.008], env: 'golden', envI: 0.9, bloom: 0.4, spawn: [0, 0, 5.6, 0],
  doors: [{ to: 'token', p: [-11.4, 0, 0], ry: Math.PI / 2, w: 2, h: 3 }, { to: 'departures', p: [11.4, 0, 0], ry: -Math.PI / 2, w: 2, h: 3 }],
  walk: (x, z) => ((x / SW.a) ** 2 + (z / SW.b) ** 2 < 0.94 && !PICK.some((p) => Math.hypot(x - p[0], z - p[1]) < 0.85) ? 0 : null),
  build(g, K, C) {
    reg(K, 'sandwich');
    hemi(g, 0xffe0a0, 0x3a2410, 0.75); spot(g, 3, 16, 6, 0, 0, 0, 0xffd9a0, 700, 0.9); point(g, -6, 3, 0, 0xffc070, 30, 16); point(g, 6, 3, 0, 0xffc070, 30, 16);
    K.horizon(g, 'sandwich', 60, 44, 16, 0.85);
    const rye = () => std({ map: K.tex('tex/rye.jpg', 7, 4.5), bumpMap: K.tex('tex/rye.jpg', 7, 4.5), bumpScale: 2.5, roughness: 0.92 });
    const crust = std({ color: 0x6a3c18, roughness: 0.8 });
    const slab = (y, flip) => { const s = new THREE.Group(); const f = K.mesh(new THREE.CircleGeometry(1, 96), rye()); f.scale.set(SW.a + 0.9, SW.b + 0.9, 1); f.rotation.x = flip ? Math.PI / 2 : -Math.PI / 2; const c = K.mesh(new THREE.TorusGeometry(1, 0.045, 12, 96), crust); c.scale.set(SW.a + 0.9, SW.b + 0.9, 9); c.rotation.x = Math.PI / 2; c.position.y = flip ? 0.4 : -0.4; const body = K.mesh(new THREE.CylinderGeometry(1, 1, 0.8, 96), rye()); body.scale.set(SW.a + 0.9, 1, SW.b + 0.9); body.position.y = flip ? 0.41 : -0.41; s.add(f, c, body); s.position.y = y; g.add(s); return s; };
    slab(0, false); C.lid = slab(7.5, true); C.lidY = 7.5;
    // the meat: a folded curtain all the way round, and two folds you walk between
    const ribbon = (a0, a1, rx, rz, h, amp, freq, rep) => { const n = 220, pos = [], uv = [], idx = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, w = 1 + amp * Math.sin(a * freq) + amp * 0.5 * Math.sin(a * freq * 2.3 + 1); for (const [y, v] of [[0, 0], [h, 1]]) { const lean = y ? 1 + 0.03 * Math.sin(a * 5) : 1; pos.push(Math.cos(a) * rx * w * lean, y, Math.sin(a) * rz * w * lean); uv.push(i / n * rep, v); } if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bg.setIndex(idx); bg.computeVertexNormals(); return K.mesh(bg, K.paper('w_sandwich', 1, 1, { side: THREE.DoubleSide, roughness: 0.38, bumpScale: 1.6 })); };
    g.add(ribbon(0.16, Math.PI - 0.16, SW.a, SW.b, 4.4, 0.035, 26, 5), ribbon(Math.PI + 0.16, TAU - 0.16, SW.a, SW.b, 4.4, 0.035, 26, 5));
    const f1 = ribbon(0.5, 2.4, 5.2, 3.2, 3.2, 0.06, 14, 3); f1.position.set(-1, 0, -3.5); g.add(f1);
    // pickles hold the roof up
    const pk = std({ color: 0x566426, roughness: 0.3, bumpMap: K.tex('tex/rye.jpg', 3, 6), bumpScale: 3 }); pk.roughness = 0.55; const wart = std({ color: 0x5c7a28, roughness: 0.3 }), pr = rng(33), wo = new THREE.Object3D(); C.picks = PICK.map(([x, z], i) => { const p = new THREE.Group(); const b = K.mesh(new THREE.SphereGeometry(1, 28, 36), pk); b.scale.set(0.78, 3.95, 0.72); b.position.y = 3.8; p.add(b); const w = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), wart, 60); for (let k = 0; k < 60; k++) { const v = 0.25 + pr() * 2.6, u = pr() * TAU; wo.position.set(Math.sin(v) * Math.cos(u) * 0.78, 3.8 + Math.cos(v) * 3.95, Math.sin(v) * Math.sin(u) * 0.72); wo.scale.set(1, 1.5, 0.6).multiplyScalar(0.35 + pr() * 0.4); wo.updateMatrix(); w.setMatrixAt(k, wo.matrix); } p.add(w); p.position.set(x, 0, z); p.rotation.set((pr() - 0.5) * 0.2, pr() * 6, (pr() - 0.5) * 0.2); g.add(p); K.click(b, () => egg(K, 'sandwich', 2)); return p; });
    const fm = K.paper('w_sandwich', 1, 1, { side: THREE.DoubleSide, roughness: 0.38, bumpScale: 1.6 }); for (let i = 0; i < 34; i++) { const a = i / 34 * TAU + pr() * 0.1; if (Math.abs(Math.sin(a)) < 0.16) continue; const f = K.mesh(new THREE.TorusGeometry(0.95, 0.3, 8, 18, Math.PI), fm); f.scale.set(0.8 + pr() * 0.7, 0.35 + pr() * 0.3, 1.3 + pr()); f.position.set(Math.cos(a) * SW.a * 0.99, 4.3 + pr() * 0.2, Math.sin(a) * SW.b * 0.99); f.rotation.y = -a + Math.PI / 2 + (pr() - 0.5) * 0.5; g.add(f); }
    // mustard, moving
    const mt = K.canvas(64, 256, (x) => { const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#d8a010'); gr.addColorStop(0.5, '#f0c020'); gr.addColorStop(1, '#d8a010'); x.fillStyle = gr; x.fillRect(0, 0, 64, 256); }); mt.wrapS = mt.wrapT = THREE.RepeatWrapping; mt.repeat.set(1, 6); C.mt = mt;
    const mc = new THREE.CatmullRomCurve3([-12, -8, -4, 0, 4, 8, 12].map((x, i) => new THREE.Vector3(x, 0, Math.sin(i * 1.3) * 2.2 + 1.5))); const mus = K.mesh(new THREE.TubeGeometry(mc, 120, 0.5, 14), std({ map: mt, roughness: 0.12, metalness: 0.05 })); mus.scale.y = 0.22; mus.position.y = 0.02; g.add(mus);
    // the plate, and the toothpick through everything
    const plate = K.mesh(new THREE.CylinderGeometry(1.35, 1.1, 0.07, 48), std({ color: 0xf4f2ec, roughness: 0.12 })); plate.position.y = 0.035; g.add(plate);
    const pick = K.mesh(new THREE.CylinderGeometry(0.05, 0.05, 30, 10), std({ color: 0xd8b888, roughness: 0.6 })); pick.position.set(0, 15, -1.6); g.add(pick);
    const olive = K.mesh(new THREE.SphereGeometry(0.5, 24, 16), std({ color: 0x6a7a2a, roughness: 0.25 })); olive.position.set(0, 0.6, -1.6); olive.scale.y = 1.2; g.add(olive);
    K.glb('hotdog', 1.6).then((m) => { m.position.set(5, 0, -3); m.rotation.y = -0.6; g.add(m); K.click(m, () => egg(K, 'sandwich', 3)); });
    K.glb('lf_sandwich', 2.8).then((m) => { m.position.set(-6.2, 0, 1.6); m.rotation.y = 0.8; g.add(m); K.click(m, () => K.say('A scale model of the room you are standing in. Serves one.')); });
    { const tk = K.sign('NEXT: 1937', { width: 0.9, bg: '#f4efe2', fg: '#b0201a', glow: 0.35 }); tk.position.set(0.06, 3.5, -1.6); tk.rotation.set(0, 0.5, 0.12); g.add(tk); K.click(tk, () => K.say('Now serving 1937. Please hold your ticket for seventy nine years.')); }
    const s = K.sign('STAND ON THE PLATE', { width: 1.6, bg: '#667239', glow: 0.5 }); s.position.set(0, 2.4, -1.75); g.add(s);
  },
  tick(t, dt, P, K) {
    const C = this; const on = Math.hypot(P.x, P.z) < 1.2; const want = on ? 2.12 : 7.5; C.lidY += (want - C.lidY) * Math.min(1, dt * (on ? 1.1 : 0.7)); C.lid.position.y = C.lidY; { const sy = C.lidY / 7.5, k = Math.min(1.75, 1 / Math.sqrt(sy)); C.picks.forEach((p) => p.scale.set(k, sy, k)); } C.mt.offset.y = -t * 0.25;
    if (on && C.lidY < 2.3) egg1(K, C, 'sandwich', 1);
  },
});

// ============================================================ 10. THE DEPARTURES BOARD (City Hall loop)
const DP = { R: 18, r: 6.5 }; let APT = false;   // press the board and the last row boards
const ROWS = [['SUBWAY TOKEN', '2003'], ['THE AUTOMAT', '1991'], ['PENN STATION', '1963'], ['THE CLUB AT 315 BOWERY', '2006'], ['CHECKER CAB', '1999'], ['STREET PAYPHONE', '2022'], ['ELEPHANT HOTEL', '1896'], ['PNEUMATIC MAIL', '1953'], ['THE DELI ON SEVENTH', '2016'], ['CITY HALL STATION', '1945'], ['YOUR OLD APARTMENT', '????']];
def({
  id: 'departures', tone: [73, 'sine', 0.028, 300], name: 'The Departures Board', years: '1904 to 1945', door: 'departures',
  lost: 'City Hall station, 1904, closed to passengers December 31, 1945. The 6 train still turns round in it.', kicker: 'The station survived. Getting off there did not.',
  bg: 0x040806, fog: [0x061008, 0.014], env: 'room', envI: 0.45, bloom: 0.4, spawn: [0, 0, 19.5, Math.PI / 2],
  doors: [{ to: 'token', p: [0, 0, 22.4], ry: Math.PI, w: 2.2, h: 3.2 }, { to: 'token', p: [0, 0, -22.4], ry: 0, w: 2.2, h: 3.2 }, { to: 'apartment', hidden: true, test: () => APT }],
  walk: (x, z) => { const r = Math.hypot(x, z); return r > 16.0 && r < 23.0 && !(Math.abs(Math.atan2(z, x)) < 0.2 && r < 17.6) ? 0 : null; },
  build(g, K, C) {
    reg(K, 'departures');
    hemi(g, 0xc8f0d8, 0x0a140e, 0.4);
    const vm = K.paper('w_departures', 28, 10, { side: THREE.BackSide, roughness: 0.3, bumpScale: 1.0 }); const vault = new THREE.Mesh(new THREE.TorusGeometry(DP.R, DP.r, 32, 128), vm); vault.rotation.x = Math.PI / 2; vault.receiveShadow = true; g.add(vault);
    const plat = K.mesh(new THREE.RingGeometry(15.6, 24.6, 128, 1), K.pbr('terrazzo', 22, 22, { color: 0xc8c0a8, roughness: 0.35 })); plat.rotation.x = -Math.PI / 2; g.add(plat);
    const edge = K.mesh(new THREE.CylinderGeometry(15.6, 15.6, 1.1, 128, 1, true), K.pbr('concrete', 30, 1, { side: THREE.BackSide })); edge.position.y = -0.55; g.add(edge);
    const yel = K.mesh(new THREE.RingGeometry(15.65, 16.0, 128, 1), std({ color: 0xe5b523, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1 })); yel.rotation.x = -Math.PI / 2; yel.position.y = 0.004; g.add(yel);
    const bed = K.mesh(new THREE.RingGeometry(11.4, 15.6, 128, 1), std({ color: 0x14100c, roughness: 0.9 })); bed.rotation.x = -Math.PI / 2; bed.position.y = -1.1; g.add(bed);
    for (const rr of [13.0, 14.45]) { const rail = K.mesh(new THREE.TorusGeometry(rr, 0.05, 6, 160), std({ color: 0x9aa0a0, metalness: 1, roughness: 0.25 })); rail.rotation.x = Math.PI / 2; rail.position.y = -1.0; g.add(rail); }
    const basew = K.mesh(new THREE.TorusGeometry(24.42, 0.14, 8, 160), std({ color: 0x14180f, roughness: 0.6 })); basew.rotation.x = Math.PI / 2; basew.position.y = 0.08; g.add(basew);
    { const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, 0.1, 0.22), std({ color: 0x2a2018, roughness: 0.9 }), 150), so = new THREE.Object3D(); for (let i = 0; i < 150; i++) { const a = i / 150 * TAU; so.position.set(Math.cos(a) * 13.72, -1.07, Math.sin(a) * 13.72); so.rotation.y = -a; so.updateMatrix(); sl.setMatrixAt(i, so.matrix); } g.add(sl); }
    // skylights and chandeliers round the loop
    const sk = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.2, 3.2), glow(0xffe1ab, 0.45), 12), o = new THREE.Object3D(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.26; o.position.set(Math.cos(a) * DP.R, DP.r - 0.06, Math.sin(a) * DP.R); o.rotation.order = 'YXZ'; o.rotation.set(Math.PI / 2, -a, 0); o.updateMatrix(); sk.setMatrixAt(i, o.matrix); } g.add(sk);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; const x = Math.cos(a) * 19.4, z = Math.sin(a) * 19.4; point(g, x, 4.2, z, 0xffd9a0, 16, 16, i === 1); K.glb('ph_Chandelier_03', 1.7).then((m) => { m.position.set(x, 4.3, z); g.add(m); }); }
    // the board: a curve of flaps over the track
    const bt = K.canvas(2048, 1024, () => {}); C.bt = bt; const span = 1.0; const board = new THREE.Mesh(new THREE.CylinderGeometry(15.5, 15.5, 2.8, 64, 1, true, Math.PI / 2 - span / 2, span), new THREE.MeshBasicMaterial({ map: bt, side: THREE.FrontSide })); board.position.y = 4.55; g.add(board);   // out over the platform edge and above the roof of the train, which used to hide it
    const bb = new THREE.Mesh(new THREE.CylinderGeometry(15.42, 15.42, 2.95, 64, 1, true, Math.PI / 2 - span / 2 - 0.012, span + 0.024), std({ color: 0x0a0a0a, roughness: 0.5, side: THREE.DoubleSide })); bb.position.y = 4.55; g.add(bb);
    for (const sa of [-0.42, 0, 0.42]) { const rod = K.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), std({ color: 0x222222, metalness: 0.8, roughness: 0.4 })); rod.position.set(Math.cos(sa) * 15.46, 6.2, Math.sin(sa) * 15.46); g.add(rod); }
    K.click(board, () => { if (APT) return; K.say('YOUR OLD APARTMENT is now boarding. Mind the gap between then and now.'); K.beep(660, 0.3, 'sine', 0.06); setTimeout(() => { APT = true; }, 1600); });
    C.rows = ROWS.map((r) => ({ a: r[0], y: r[1], s: r[1] === '????' ? 'NOW BOARDING. PRESS ME' : 'DEPARTED', cur: '' })); C.flip = 1; C.status = 'DEPARTED';
    // the Lost and Found desk
    const desk = K.mesh(new THREE.CylinderGeometry(17.4, 17.4, 1.05, 48, 1, false, -0.2, 0.4), K.pbr('planks', 3, 1, { color: 0x5a3a1c, roughness: 0.4 })); desk.geometry.dispose(); desk.geometry = new THREE.RingGeometry(16.3, 17.5, 32, 1, -0.2, 0.4); desk.rotation.x = -Math.PI / 2; desk.position.y = 1.05; g.add(desk);
    const front = K.mesh(new THREE.CylinderGeometry(17.5, 17.5, 1.05, 32, 1, true, Math.PI / 2 - 0.2, 0.4), K.pbr('planks', 3, 1, { color: 0x4a2e14, roughness: 0.45, side: THREE.DoubleSide })); front.position.y = 0.525; g.add(front);
    const ds = K.sign('LOST AND FOUND\nRETURN YOUR TOKEN HERE', { width: 2.4, bg: '#285548', fg: '#e0d5b9', glow: 0.7 }); ds.position.set(17.56, 0.55, 0); ds.rotation.y = Math.PI / 2; g.add(ds);
    const slot = K.mesh(new THREE.BoxGeometry(0.3, 0.06, 0.5), brass()); slot.position.set(17.0, 1.09, 0); g.add(slot);
    K.click(slot, () => { C.status = C.status === 'DEPARTED' ? 'STILL TALKING ABOUT IT' : 'DEPARTED'; C.rows.forEach((r) => { if (r.y !== '????') r.s = C.status; }); C.flip = 1; egg(K, 'departures', 1); K.beep(900, 0.06, 'square'); });
    const bell = K.mesh(new THREE.SphereGeometry(0.11, 20, 12, 0, TAU, 0, Math.PI / 2), brass()); bell.position.set(16.9, 1.06, 1.4); g.add(bell); K.click(bell, () => { K.beep(1760, 0.5, 'sine', 0.08); egg(K, 'departures', 2); });
    [['nyb_payphone', 0.7, 2.3], ['ph_Television_01', 0.6, -1.6], ['nyb_llewyn_records', 0.6, -2.8], ['ph_vintage_suitcase', 0.6, 3.0]].forEach(([n, s, z]) => K.glb(n, s).then((m) => { m.position.set(16.9, 1.06, z); m.rotation.y = Math.PI / 2 + z; g.add(m); }));
    // the 6, which still comes through and does not stop
    C.train = new THREE.Group(); g.add(C.train); C.cars = [];
    for (let k = 0; k < 3; k++) K.glb('h_subway_car', 15.5).then((m) => { const b = new THREE.Box3().setFromObject(m), sz = b.getSize(new THREE.Vector3()); const w = new THREE.Group(); if (sz.x > sz.z) m.rotation.y = Math.PI / 2; m.traverse((q) => { if (q.isMesh && q.material) { q.material = q.material.clone(); q.material.metalness = Math.min(q.material.metalness, 0.75); q.material.roughness = Math.max(q.material.roughness, 0.42); } }); w.add(m); C.train.add(w); C.cars.push([w, k]); const hl = new THREE.PointLight(0xfff0c0, 6, 12, 1.6); hl.position.y = 2; w.add(hl); if (k === 0) { const ds2 = K.sign('NOT EVEN THE LAST STOP', { width: 2.6, bg: '#0d0d0d', fg: '#ffb020', glow: 0.9 }); ds2.position.set(1.75, 3.1, 0); ds2.rotation.y = Math.PI / 2; w.add(ds2); } });
    // New Yorkers along the outer wall
    const cast = K.cast('departures'); for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU + 0.13; if (Math.abs(Math.sin(a)) > 0.985) continue; K.art(g, cast[i], Math.cos(a) * 23.9, 2.1, Math.sin(a) * 23.9, -a - Math.PI / 2, 1.3); }
    C.lap = 0; C.la = null; C.ta = 0; C.tv = 1; C.all = false;
  },
  tick(t, dt, P, K) {
    const C = this; C.tv += ((C.all ? 0 : 1) - C.tv) * Math.min(1, dt * 0.5); C.ta += dt * 0.34 * C.tv;
    if (C.all && !C._fin && C.tv < 0.05) { C._fin = 1; K.say('The 6 stops. First time since December 31, 1945. It is for you.'); K.beep(523, 0.5, 'sine', 0.07); setTimeout(() => K.beep(415, 0.9, 'sine', 0.07), 420); }
    C.cars.forEach(([w, k]) => { const a = -C.ta + k * 1.16; w.position.set(Math.cos(a) * 13.72, -1.05, Math.sin(a) * 13.72); w.rotation.y = -a; });
    if (Math.floor(t * 14) !== C._bt && (C.flip > 0 || Math.floor(t) % 9 === 0)) {
      C._bt = Math.floor(t * 14); const x = C.bt.userData.x, AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ?'; let moving = false;
      x.fillStyle = '#0b0b0b'; x.fillRect(0, 0, 2048, 1024); x.font = '700 50px JetBrains Mono, Courier New, monospace'; x.textBaseline = 'middle'; x.textAlign = 'center';
      x.fillStyle = '#e5b523'; x.fillText('DEPARTURES', 300, 44); x.fillText('LAST SEEN', 1090, 44); x.fillText('STATUS', 1620, 44);
      const found = (JSON.parse(localStorage.getItem('lostfound_eggs') || '[]')).length; C.all = found >= (window.EGG_N || 30); const rows = C.rows.concat([{ a: 'YOU', y: 'NOW', s: C.all ? 'CLAIM YOURSELF AT DESK' : `FOUND ${found} OF ${window.EGG_N || 30}`, cur: C.you || '' }]);
      rows.forEach((r, i) => { const tgt = (r.a.padEnd(24) + r.y.padEnd(6) + r.s.padEnd(22)).slice(0, 52); let cur = (r.cur || '').padEnd(52); let out = ''; for (let k = 0; k < 52; k++) { if (cur[k] === tgt[k]) out += tgt[k]; else { moving = true; out += Math.random() < 0.3 ? tgt[k] : AB[Math.floor(Math.random() * AB.length)]; } } r.cur = out; if (r.a === 'YOU') C.you = out;
        for (let k = 0; k < 52; k++) { const cx = 40 + k * 38 + (k >= 24 ? 14 : 0) + (k >= 30 ? 14 : 0), cy = 96 + i * 76; x.fillStyle = '#1c1c1c'; x.fillRect(cx, cy, 34, 64); x.fillStyle = '#000'; x.fillRect(cx, cy + 31, 34, 2); x.fillStyle = k >= 30 ? (r.s === 'DEPARTED' ? '#ff5a3a' : '#7dffb0') : '#f4f0e0'; x.fillText(out[k], cx + 17, cy + 34); } });
      C.bt.needsUpdate = true; if (moving) { if (Math.random() < 0.6) K.beep(2400 + Math.random() * 800, 0.012, 'square', 0.012); } else C.flip = 0;
    }
    const a = Math.atan2(P.z, P.x); if (C.la != null) { let d = a - C.la; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; C.lap += d; } C.la = a; if (Math.abs(C.lap) > TAU * 0.97) egg1(K, C, 'departures', 3);
  },
});

// ============================================================ 11. YOUR OLD APARTMENT (not on the map: press the departures board)
const APL = ['The door is 26 centimetres tall. You are not.', 'Someone else lives here now. They kept your shelf.', 'The radiator still does the thing.', 'Your name is still on the buzzer. Nobody has the heart.', 'The light in the kitchen is on. You always left it on.'];
def({
  id: 'apartment', tone: [130, 'sine', 0.02, 400], name: 'Your Old Apartment', years: 'then to now', door: 'payphone',
  lost: 'Your old apartment. You know the one.', kicker: 'Rent stabilized, in the sense that it only goes one direction.',
  bg: 0x04050a, fog: [0x04050a, 0.02], env: 'room', envI: 0.35, bloom: 0.6, spawn: [0, 0, 4.2, 0],
  doors: [{ to: 'token', p: [0, 0, 5.7], ry: Math.PI, w: 1.6, h: 2.6 }],
  walk: (x, z) => { const r = Math.hypot(x, z); return r < 6 && r > 0.95 ? 0 : null; },
  build(g, K, C) {
    hemi(g, 0x8090b0, 0x0a0a10, 0.25); spot(g, 0, 9, 2, 0, 1.4, 0, 0xffe6c0, 160, 0.42);
    const floor = K.mesh(new THREE.CircleGeometry(6.2, 64), K.pbr('planks', 4, 4, { color: 0x8a6a48, roughness: 0.5 })); floor.rotation.x = -Math.PI / 2; g.add(floor);
    const ped = K.mesh(new THREE.CylinderGeometry(0.55, 0.65, 1.0, 40), K.pbr('marble', 2, 1, { color: 0xd8d0c0 })); ped.position.y = 0.5; g.add(ped);
    // the building: a walk up, fourth floor rear, at the scale you remember it
    const b = new THREE.Group(); b.position.y = 1.0; g.add(b); C.b = b;
    const body = K.mesh(new THREE.BoxGeometry(0.8, 1.3, 0.6), std({ color: 0x7a3b2a, roughness: 0.9, bumpMap: K.tex('tex/rye.jpg', 3, 4), bumpScale: 1.2 })); body.position.y = 0.65; b.add(body);
    const corn = K.mesh(new THREE.BoxGeometry(0.88, 0.07, 0.68), std({ color: 0x3a2a22, roughness: 0.8 })); corn.position.y = 1.33; b.add(corn);
    C.win = []; const r = rng(77);
    for (let fl = 0; fl < 4; fl++) for (let k = 0; k < 3; k++) { const lit = r() > 0.35 || (fl === 3 && k === 1); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.19), glow(fl === 3 && k === 1 ? 0xffd9a0 : (r() > 0.8 ? 0x8ab4ff : 0xffc878), lit ? 1.3 : 0.05)); m.position.set((k - 1) * 0.24, 0.3 + fl * 0.29, 0.302); b.add(m); if (fl === 3 && k === 1) C.mine = m; else if (lit) C.win.push(m); }
    const door = K.mesh(new THREE.BoxGeometry(0.11, 0.26, 0.02), std({ color: 0x1f3a2a, roughness: 0.5 })); door.position.set(0.28, 0.13, 0.305); b.add(door); const knob = K.mesh(new THREE.SphereGeometry(0.008, 8, 6), brass()); knob.position.set(0.31, 0.13, 0.32); b.add(knob);
    const fe = std({ color: 0x111111, metalness: 0.8, roughness: 0.5 }); for (let fl = 1; fl < 4; fl++) { const pl = K.mesh(new THREE.BoxGeometry(0.5, 0.012, 0.09), fe); pl.position.set(-0.06, 0.2 + fl * 0.29, 0.35); b.add(pl); const rl = K.mesh(new THREE.BoxGeometry(0.5, 0.008, 0.008), fe); rl.position.set(-0.06, 0.29 + fl * 0.29, 0.392); b.add(rl); const ld = K.mesh(new THREE.BoxGeometry(0.012, 0.31, 0.012), fe); ld.position.set(-0.26 + (fl % 2) * 0.4, 0.05 + fl * 0.29, 0.38); ld.rotation.z = (fl % 2 ? 1 : -1) * 0.5; b.add(ld); }
    const tank = K.mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 16), std({ color: 0x5a4030, roughness: 0.9 })); tank.position.set(-0.2, 1.5, -0.1); b.add(tank); const hat = K.mesh(new THREE.ConeGeometry(0.1, 0.07, 16), std({ color: 0x3a2a22, roughness: 0.8 })); hat.position.set(-0.2, 1.605, -0.1); b.add(hat);
    for (const sx of [-0.16, -0.24, -0.2]) { const lg = K.mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.1, 5), fe); lg.position.set(sx, 1.4, sx === -0.2 ? -0.04 : -0.14); b.add(lg); }
    point(g, 0, 2.2, 1.2, 0xffd9a0, 5, 5);
    C.n = 0; K.click(body, () => { K.say(APL[C.n++ % APL.length]); K.beep(880, 0.06, 'sine', 0.04); });
    K.click(door, () => K.say('You knock. A stranger says: who is it? You say: nobody. You are both right.'));
    // the rent
    const rt = K.canvas(512, 256, () => {}); C.rt = rt; C.rent = 4800; const rs = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.85), new THREE.MeshBasicMaterial({ map: rt })); rs.position.set(0, 3.25, 0); g.add(rs); C.rs = rs;
    // everything you owned, still in transit
    const bx = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.34, 0.34), std({ color: 0xb08a5a, roughness: 0.9 }), 170); bx.frustumCulled = false; g.add(bx); C.bx = bx; C.orb = [...Array(170)].map(() => ({ r: 7.5 + r() * 11, y: -3 + r() * 13, a: r() * TAU, v: (0.03 + r() * 0.07) * (r() > 0.5 ? 1 : -1), s: 0.6 + r() * 1.2, w: r() * 6 }));
    C.stuff = []; [['ph_sofa_02', 2.2, 8.2, 2.4, 0.05], ['ph_Television_01', 0.8, 7.6, 4.1, -0.07], ['ph_vintage_suitcase', 0.8, 8.8, 0.9, 0.09], ['cat', 0.5, 7.2, 3.0, -0.045], ['ph_vintage_grandfather_clock_01', 2.2, 9.6, 1.2, 0.035]].forEach(([n, sc, rr, y, v], i) => K.glb(n, sc).then((m) => { g.add(m); C.stuff.push({ m, rr, y, v, a: i * 1.3 }); if (n === 'cat') K.click(m, () => K.say('The cat went with the apartment. The cat is fine. The cat does not ask about you.')); }));
    const s = K.sign('NO PETS · NO SUBLETS · NO GOING BACK', { width: 3.2, bg: '#0d0d0d', glow: 0.5 }); s.position.set(0, 0.5, -5.9); g.add(s);
  },
  enter() { APT = false; },
  tick(t, dt, P, K) {
    const C = this, o = C._o || (C._o = new THREE.Object3D());
    C.b.rotation.y = Math.sin(t * 0.15) * 0.25; C.mine.material.emissiveIntensity = 1.6 + Math.sin(t * 9) * 0.2 + (Math.sin(t * 0.7) > 0.97 ? -1.4 : 0);
    C.orb.forEach((q, i) => { const a = q.a + t * q.v; o.position.set(Math.cos(a) * q.r, q.y + Math.sin(t * 0.3 + q.w) * 0.4, Math.sin(a) * q.r); o.rotation.set(t * 0.1 + q.w, q.w, t * 0.07); o.scale.setScalar(q.s); o.updateMatrix(); C.bx.setMatrixAt(i, o.matrix); }); C.bx.instanceMatrix.needsUpdate = true;
    C.stuff.forEach((q) => { const a = q.a + t * q.v; q.m.position.set(Math.cos(a) * q.rr, q.y + Math.sin(t * 0.4 + q.a) * 0.3, Math.sin(a) * q.rr); q.m.rotation.set(Math.sin(t * 0.2 + q.a) * 0.4, t * 0.15 + q.a, Math.cos(t * 0.17 + q.a) * 0.4); });
    C.rent += dt * (Math.hypot(P.x, P.z) < 2.6 ? 37 : 5); C.rs.rotation.y = Math.atan2(P.x, P.z);
    if (Math.floor(t * 5) !== C._rt) { C._rt = Math.floor(t * 5); const x = C.rt.userData.x; x.fillStyle = '#0d0d0d'; x.fillRect(0, 0, 512, 256); x.textAlign = 'center'; x.fillStyle = '#f0f4f8'; x.font = '700 34px Archivo, Helvetica Neue, sans-serif'; x.fillText('YOUR OLD APARTMENT · NOW', 256, 62); x.fillStyle = '#2962ff'; x.font = '700 104px JetBrains Mono, Courier New, monospace'; x.fillText('$' + Math.floor(C.rent).toLocaleString('en-US'), 256, 170); x.fillStyle = '#f0f4f8'; x.font = '500 18px Archivo, Helvetica Neue, sans-serif'; x.fillText('A MONTH. IT GOES UP FASTER THE CLOSER YOU GET.', 256, 220); C.rt.needsUpdate = true; }
  },
});
