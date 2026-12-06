// verify/measure.mjs: measures the built Brooklyn Bridge geometry from window.BB and compares to BRIEF.md ground truth.
// usage: node verify/measure.mjs  (writes verify/measure.json and prints a table)
import { createRequire } from 'module';
import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = [];
page.on('pageerror', e => errs.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto('file://' + path.join(root, 'index.html') + '?shot=1&cam=river&preset=day');
await page.waitForFunction(() => window.__BB_READY === true, null, { timeout: 60000 });

const m = await page.evaluate(() => {
  const BB = window.BB, S = BB.SPEC, G = BB.G, T = THREE;
  BB.scene.updateMatrixWorld(true);
  // raycast both faces so exits register (render is not used after this)
  BB.scene.traverse(o => { if (o.material) [].concat(o.material).forEach(mt => { mt.side = T.DoubleSide; }); });
  const r2 = v => Math.round(v * 100) / 100;
  const rc = new T.Raycaster();
  function hits(group, o, d, far){
    rc.set(new T.Vector3(...o), new T.Vector3(...d).normalize()); rc.far = far || 5000;
    return rc.intersectObject(group, true).map(h => ({ t: h.distance, p: h.point, obj: h.object }));
  }
  // solid intervals along a ray (first/last hit pairs), merging gaps < 0.05
  function extent(group, o, d, far){ const h = hits(group, o, d, far); if (!h.length) return null; return [h[0].t, h[h.length-1].t]; }
  const out = {};
  // ---- towers ----
  const tw = G.towers.children[0];             // Manhattan tower group (z=-243)
  const tb = new T.Box3().setFromObject(tw);
  const tz = tw.position.z;
  out.towerTopAll = tb.max.y;                 // includes flagpole
  // tower masonry top: highest stone mesh (exclude pole/flag/steel saddle)
  let masonTop = -1e9, saddleTop = -1e9;
  tw.children.forEach(c => { const b = new T.Box3().setFromObject(c);
    if (c.geometry && c.geometry.type === 'CylinderGeometry') return;
    if (c.geometry && c.geometry.type === 'PlaneGeometry') return;
    if (c.material === BB.MAT.steel) { saddleTop = Math.max(saddleTop, b.max.y); return; }
    masonTop = Math.max(masonTop, b.max.y); });
  out.towerMasonryTop = masonTop; out.saddleTop = saddleTop;
  out.towerMinY = tb.min.y;
  const dY = BB.deckY(0);
  // widths via rays through the tower (only tower group)
  function across(y, z){ const e = extent(G.towers, [-200, y, z], [1,0,0], 400); return e ? e[1]-e[0] : 0; }
  function along(y, x){ const e = extent(G.towers, [x, y, tz-200], [0,0,1], 400); return e ? e[1]-e[0] : 0; }
  // at the water, the masonry above the caisson (y=8) and the caisson (y=1)
  out.towerAcrossWater = across(8, tz); out.towerAlongWater = along(8, 0);
  out.caissonAcross = across(1, tz); out.caissonAlong = along(1, 0);
  out.towerAcrossRoad = across(S.DECK_Y + 1, tz + 0.01);    // includes the openings
  out.towerAlongRoad = along(S.DECK_Y + 1, -16);           // through the outer leg
  out.towerAcrossTop = across(79.5, tz);
  out.towerAlongTop = along(79.5, -16);
  // arch openings: gaps in the across ray at road+1 through tower centre plane
  const h = hits(G.towers, [-200, S.DECK_Y + 1, tz], [1,0,0], 400).map(x => x.p.x);
  out.acrossHitsRoad = h.map(r2);
  // find the openings: rays at x = opening centre upward from road
  // an opening column: a ray from the tower centre plane at road+1 going along z exits the tower face quickly only inside a leg;
  // inside an opening the along-z ray from outside passes straight through (no hit between road+0.5 and road+2)
  const opens = [];
  for (let x = -20; x <= 20; x += 0.1){
    const thr = hits(G.towers, [x, S.DECK_Y + 1, tz - 60], [0,0,1], 120).filter(q => Math.abs(q.p.z - tz) < 12);
    if (!thr.length) opens.push(x);
  }
  // group contiguous
  const groups = []; opens.forEach(x => { const g = groups[groups.length-1]; if (g && x - g[1] < 0.15) g[1] = x; else groups.push([x, x]); });
  out.openings = groups.map(g => ({ x0: r2(g[0]), x1: r2(g[1]), w: r2(g[1]-g[0]+0.1) }));
  out.archApex = groups.map(g => { const xc = (g[0]+g[1])/2; const up = hits(G.towers, [xc, S.DECK_Y + 0.5, tz], [0,1,0], 80); return up.length ? r2(up[0].p.y) : null; });
  // opening sill (where the deck meets the tower)
  out.archSill = groups.map(g => { const xc = (g[0]+g[1])/2; const dn = hits(G.towers, [xc, S.DECK_Y + 0.5, tz], [0,-1,0], 80); return dn.length ? r2(dn[0].p.y) : null; });
  // ---- deck ----
  function roadAt(x, z){ const d = hits(G.deck, [x, 200, z], [0,-1,0], 400).filter(q => !BB.H.cars.some(c => { let o=q.obj; while(o){ if(o===c) return true; o=o.parent;} return false; })); return d; }
  const lane = roadAt(-9.5, 1.7);  // traffic lane, avoiding truss posts
  out.roadY_mid = lane.length ? lane[0].p.y : null;
  out.deckUnderside_mid = lane.length ? lane[lane.length-1].p.y : null;
  const prom = roadAt(0, 1.7);
  out.promTop_mid = prom.length ? prom[0].p.y : null;
  const atT = roadAt(-9.5, tz + 20);
  const und = hits(G.deck, [-9.5, 0, 1.7], [0,1,0], 100); out.deckUnderside_mid = und.length ? und[0].p.y : null;
  out.roadY_nearTower = atT.length ? atT[0].p.y : null;
  out.roadY_fn = { mid: dY, tower: BB.deckY(tz), anch: BB.deckY(-523) };
  // deck width: across ray just below the road surface at midspan
  const dw = extent(G.deck, [-100, dY - 1.2, 1.7], [1,0,0], 200); out.deckWidth = dw ? dw[1]-dw[0] : null;
  // promenade width: across ray at the timber deck level
  const pw = hits(G.deck, [-100, out.promTop_mid - 0.1, 1.7], [1,0,0], 200).map(x => x.p.x).filter(x => Math.abs(x) < 6);
  out.promWidth = pw.length ? Math.max(...pw) - Math.min(...pw) : null;
  // truss depth: vertical extent at outer truss x
  const OUT_X = S.WIDTH/2 - 0.35;
  const tr = hits(G.deck, [-OUT_X, 200, 1.7], [0,-1,0], 400).map(x => x.p.y);
  out.trussTop = Math.max(...tr); out.trussBot = Math.min(...tr);
  // ---- cables ----
  const tubes = G.cables.children.filter(c => c.geometry && c.geometry.type === 'TubeGeometry');
  out.tubeCount = tubes.length;
  const main = tubes.filter(c => { const b = new T.Box3().setFromObject(c); return b.min.z < -200 && b.max.z > 200; });
  out.mainCableCount = main.length;
  out.cableX = main.map(c => r2(c.geometry.parameters.path.points[0].x));
  const c0 = main[0], pts = c0.geometry.parameters.path.points, rad = c0.geometry.parameters.radius;
  out.cableRadius = rad;
  // sample the tube surface: vertical ray through the tube at z = 0 and at the tower faces
  // centre line from the tube vertices: mean y of the vertex ring nearest z
  const pa = c0.geometry.attributes.position.array;
  function tubeY(z){ let best = 1e9, ys = []; for (let i=0;i<pa.length;i+=3){ const d = Math.abs(pa[i+2]-z); if (d < best - 1e-3){ best = d; ys = [pa[i+1]]; } else if (Math.abs(d-best) < 1e-3) ys.push(pa[i+1]); } return ys.reduce((a,b)=>a+b,0)/ys.length; }
  out.cableY_mid = tubeY(0); out.cableY_tower = tubeY(-242.9);
  const ends = [pts[0], pts[pts.length-1]];
  out.cableEnds = ends.map(p => [r2(p.y), r2(p.z)]);
  out.cableDiamMeasured = (() => { const hh = hits(c0, [pts[0].x, 300, 0], [0,-1,0], 400); return hh.length ? hh[0].p.y - hh[hh.length-1].p.y : null; })();
  // side span cable: end near anchorage
  const side = tubes.filter(c => !main.includes(c)).map(c => { const p = c.geometry.parameters.path.points; return [r2(p[0].z), r2(p[p.length-1].z), r2(p[p.length-1].y)]; });
  out.sideCables = side.slice(0, 2);
  // ---- spans / length ----
  out.towerZ = G.towers.children.map(t => t.position.z);
  const db = new T.Box3().setFromObject(G.deck); out.deckZ = [db.min.z, db.max.z];
  // anchorages: find stone boxes in water group near |z|=523
  const anch = G.water.children.filter(c => c.material === BB.MAT.stone && Math.abs(Math.abs(c.position.z) - 523) < 30).map(c => new T.Box3().setFromObject(c));
  out.anchFront = anch.length ? Math.min(...anch.filter(b => b.min.z > 0).map(b => b.min.z)) : null;
  // stays
  out.stayCount = BB.H.stays.count; out.suspCount = BB.H.suspenders.count;
  out.spec = S;
  return out;
});
await browser.close();
fs.writeFileSync(path.join(here, 'measure.json'), JSON.stringify(m, null, 1));
const r = v => v == null ? 'n/a' : (Math.round(v * 100) / 100).toString();
const rows = [];
function cmp(name, built, truth, note){ const pct = truth ? (built - truth) / truth * 100 : null;
  rows.push({ name, built: r(built), truth: r(truth), pct: pct == null ? '' : pct.toFixed(1) + '%', flag: pct != null && Math.abs(pct) > 2 ? 'MISS' : 'ok', note: note || '' }); }
const half = m.towerZ[1];
cmp('tower masonry top (m)', m.towerMasonryTop, 84.3, 'brief: 82.9 to 84.3');
cmp('tower top vs 82.9', m.towerMasonryTop, 82.9);
cmp('saddle (cable) top y', m.cableEnds[0][0], 84);
cmp('tower across @water (m)', m.towerAcrossWater, 42.7, 'geometry.js header, not in brief');
cmp('tower along @water (m)', m.towerAlongWater, 18.0, 'geometry.js header');
cmp('tower across @road (m)', m.towerAcrossRoad, 41.5);
cmp('tower along @road (m)', m.towerAlongRoad, 16.2);
m.openings.forEach((o, i) => cmp(`arch ${i+1} opening width`, o.w, 10.3, 'HAER 33.75 ft'));
m.archApex.forEach((a, i) => cmp(`arch ${i+1} apex above road`, a - m.roadY_fn.tower, 36));
cmp('roadway y midspan', m.roadY_mid, 41.15);
cmp('roadway y at tower', m.roadY_fn.tower, 41.15, 'brief gives centre only; real deck crowns ~1.5 m at centre');
cmp('deck width', m.deckWidth, 25.9);
cmp('truss depth (outer, chord to chord)', m.trussTop - m.trussBot, 10);
cmp('promenade width', m.promWidth, 5.5);
cmp('promenade above traffic', m.promTop_mid - m.roadY_mid, 5.5, 'brief has no number; real ~18 ft (5.5 m)');
cmp('deck underside clearance', m.deckUnderside_mid, 38.7);
cmp('main span tower to tower', 2 * half, 486.3);
cmp('side span (tower to anchorage centre)', 523 - half, 280);
cmp('total length (deck ends)', m.deckZ[1] - m.deckZ[0], 1833.7);
cmp('cable y at tower', m.cableY_tower, 84);
cmp('cable y at midspan', m.cableY_mid, 46);
cmp('main cable sag', m.cableY_tower - m.cableY_mid, 38);
cmp('cable diameter', m.cableDiamMeasured, 0.40, 'brief: TubeGeometry r 0.6 vs real 40 cm dia');
console.table(rows);
console.log(JSON.stringify({ openings: m.openings, archApex: m.archApex, archSill: m.archSill, cableX: m.cableX, tubes: m.tubeCount, mainCables: m.mainCableCount, sideCables: m.sideCables, anchFront: m.anchFront, stays: m.stayCount, susp: m.suspCount, trussTop: m.trussTop, trussBot: m.trussBot, promTop: m.promTop_mid, road: m.roadY_fn, towerTopAll: m.towerTopAll, caisson: [m.caissonAcross, m.caissonAlong], top: [m.towerAcrossTop, m.towerAlongTop] }, null, 1));
fs.writeFileSync(path.join(here, 'measure_table.json'), JSON.stringify(rows, null, 1));
if (errs.length) console.log('ERRORS:\n' + errs.join('\n'));
