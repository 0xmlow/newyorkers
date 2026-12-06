// verify/viewcheck.mjs (round 4): for candidate river cameras, per arch: share of rays through the upper opening
// (y 58 to 75, above the trusses) that a stay crosses, and share that reach open sky; promenade walking strip
// visibility on the main span (far, z -150..120) and the near side span (z 300..400) separately.
// usage: node verify/viewcheck.mjs '[{"name":"a","pos":[68,48,462],"target":[-14,55,110]}]'
import { createRequire } from 'module';
import path from 'path'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const list = JSON.parse(process.argv[2]);
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 400, height: 225 } });
await page.goto('file://' + path.join(root, 'index.html') + '?shot=1&cam=river&preset=day');
await page.waitForFunction(() => window.__BB_READY === true, null, { timeout: 90000 });
const res = await page.evaluate((list) => {
  const BB = window.BB, T = THREE, G = BB.G;
  BB.scene.updateMatrixWorld(true);
  const rc = new T.Raycaster();
  const OPEN = [[-13.75, -3.45], [3.45, 13.75]], SPRING = 58.5, APEX = 77, FZ = 243 + 16.3 / 2;
  function inLancet(x, y, o){
    if (y <= SPRING) return x > o[0] + 0.3 && x < o[1] - 0.3;
    const w = o[1] - o[0], rise = APEX - SPRING, R = (w*w/4 + rise*rise) / w;
    return Math.hypot(x - (o[0] + R), y - SPRING) < R - 0.4 && Math.hypot(x - (o[1] - R), y - SPRING) < R - 0.4;
  }
  const all = BB.scene.children.filter(o => o.visible && o.type !== 'Camera' && !o.isLight && !(o.isMesh && o.material && o.material.type === 'ShaderMaterial'));
  return list.map(c => {
    const o = new T.Vector3(...c.pos), out = { name: c.name };
    OPEN.forEach((op, ai) => {
      let n = 0, stay = 0, sky = 0;
      for (let y = 58; y <= 75; y += 1) for (let x = op[0]; x <= op[1]; x += 0.5){
        if (!inLancet(x, y, op)) continue; n++;
        const p = new T.Vector3(x, y, FZ), d = p.clone().sub(o), L = d.length(); d.normalize();
        rc.set(o, d); rc.far = L;
        // thick test for stays: widen by sampling 3 parallel rays 0.3 m apart (a stay reads at ~1 px)
        let hitStay = false;
        for (const dx of [-0.3, 0, 0.3]){ rc.set(o.clone().add(new T.Vector3(dx, 0, 0)), d); if (rc.intersectObject(BB.H.stays, false).length){ hitStay = true; break; } }
        if (hitStay) stay++;
        rc.set(o, d); rc.far = L + 40;
        if (rc.intersectObject(G.towers, true).length) continue;
        rc.set(p.clone().addScaledVector(d, 30), d); rc.far = 6000;
        if (!rc.intersectObjects(all, true).length) sky++;
      }
      out[ai ? 'E' : 'W'] = 'stay ' + (stay / n).toFixed(2) + ' sky ' + (sky / n).toFixed(2);
    });
    const prom = zs => { let v = 0, k = 0; for (const z of zs) for (const x of [-1.5, 0, 1.5]){
      const p = new T.Vector3(x, BB.deckY(z) + 5.53, z), d = p.clone().sub(o), L = d.length(); d.normalize();
      rc.set(o, d); rc.far = L + 0.3; k++;
      const h = rc.intersectObjects([G.deck, G.towers, G.water], true).filter(h => !(h.object.isInstancedMesh && h.object.geometry.type === 'CapsuleGeometry'))[0];
      if (h && Math.abs(h.distance - L) < 0.5) v++; } return +(v / k).toFixed(2); };
    out.promMain = prom([-200, -150, -100, -50, 0, 50, 100, 150, 200]);
    out.promSide = prom([290, 320, 350, 380, 410]);
    return out;
  });
}, list);
for (const r of res) console.log(JSON.stringify(r));
await browser.close();
