// verify/archopen.mjs: how open the near (Brooklyn, z = +243) tower's two arches read from candidate river cameras.
// For each camera, casts rays through a grid of points inside each pointed opening (near face, y 47 to 74) and counts
//   clear: the ray reaches the opening without hitting a stay, suspender, cable or deck member, and passes right through the tower
//   sky:   clear, and nothing behind either (open sky, not skyline)
// Also reports whether the promenade (timber walking strip, y ~46.5) is the first thing hit for rays aimed at it.
// usage: node verify/archopen.mjs '<json list of {name,pos}>'   or   node verify/archopen.mjs grid
import { createRequire } from 'module';
import path from 'path'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
let list = [];
const spec = process.argv[2] || 'grid';
if (spec === 'grid'){
  for (const h of [6, 10, 15, 20, 30, 45]) for (const a of [12, 15, 18, 21, 24, 27, 30]) for (const D of [180, 200, 215, 260, 320]){
    const r = a * Math.PI / 180, pos = [D * Math.sin(r), h, 243 + D * Math.cos(r)];
    list.push({ name: `h${h}_a${a}_d${D}`, pos });
  }
} else list = JSON.parse(spec);
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 400, height: 225 } });
await page.goto('file://' + path.join(root, 'index.html') + '?shot=1&cam=river&preset=day');
await page.waitForFunction(() => window.__BB_READY === true, null, { timeout: 60000 });
const res = await page.evaluate((list) => {
  const BB = window.BB, T = THREE, G = BB.G;
  BB.scene.updateMatrixWorld(true);
  const rc = new T.Raycaster();
  const OPEN = [[-13.75, -3.45], [3.45, 13.75]], SPRING = 58.5, APEX = 77, FZ = 243 + 16.3 / 2;
  function inLancet(x, y, o){
    if (y <= SPRING) return x > o[0] + 0.3 && x < o[1] - 0.3;
    const w = o[1] - o[0], rise = APEX - SPRING, R = (w*w/4 + rise*rise) / w;
    const dl = Math.hypot(x - (o[0] + R), y - SPRING), dr = Math.hypot(x - (o[1] - R), y - SPRING);
    return dl < R - 0.4 && dr < R - 0.4;
  }
  const near = [G.cables, G.deck], all = BB.scene.children.filter(o => o.visible && o.type !== 'Camera' && !o.isLight
    && !(o.isMesh && o.geometry.type === 'SphereGeometry' && o.material.type === 'ShaderMaterial'));   /* not the sky dome */
  const towers = G.towers;
  return list.map(c => {
    const o = new T.Vector3(...c.pos), out = { name: c.name, pos: c.pos };
    OPEN.forEach((op, ai) => {
      let n = 0, clear = 0, sky = 0;
      for (let y = 47; y <= 74; y += 1.5) for (let x = op[0]; x <= op[1]; x += 0.8){
        if (!inLancet(x, y, op)) continue;
        n++;
        const p = new T.Vector3(x, y, FZ), d = p.clone().sub(o), L = d.length(); d.normalize();
        rc.set(o, d); rc.far = L - 0.05;
        if (rc.intersectObjects(near, true).length) continue;
        rc.far = L + 40;
        if (rc.intersectObject(towers, true).length) continue;
        clear++;
        rc.set(p.clone().addScaledVector(d, 30), d); rc.far = 6000;
        if (!rc.intersectObjects(all, true).length) sky++;
      }
      out[ai ? 'archE' : 'archW'] = { clear: +(clear / n).toFixed(2), sky: +(sky / n).toFixed(2) };
    });
    // promenade: aim at the walking surface centre and the railings at a few z on the main span and side span
    let pv = 0, pn = 0;
    for (const z of [-150, -60, 30, 120, 300, 380]) for (const [x, y] of [[0, 46.55], [2.7, 47.55], [-2.7, 47.55]]){
      const yy = y + (BB.deckY(z) - 41);
      const p = new T.Vector3(x, yy, z), d = p.clone().sub(o), L = d.length(); d.normalize();
      rc.set(o, d); rc.far = L + 0.3; pn++;
      const h = rc.intersectObjects(all, true)[0];
      if (h && Math.abs(h.distance - L) < 0.6) pv++;
    }
    out.prom = +(pv / pn).toFixed(2);
    return out;
  });
}, list);
for (const r of res) console.log(r.name.padEnd(16), JSON.stringify(r.pos.map(v => +v.toFixed(1))).padEnd(22),
  'W', r.archW.clear, r.archW.sky, ' E', r.archE.clear, r.archE.sky, ' prom', r.prom);
await browser.close();
