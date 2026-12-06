// verify/camsweep.mjs: river camera search. Renders a grid of candidate river cameras around the Brooklyn tower
// (z = +243), seen from the +x side, and writes shots/camsweep/<label>/*.png plus a contact sheet (via python PIL)
// and ground.json (what lies under each camera: water, pier, land, roof, and its height).
// usage: node verify/camsweep.mjs <label> '<json list of {name,pos,target,fov}>'   (explicit list)
//    or: node verify/camsweep.mjs <label> grid                                    (angle x distance x height grid)
import { createRequire } from 'module';
import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const label = process.argv[2] || 'grid';
const spec = process.argv[3] || 'grid';
const preset = process.argv[4] || 'day';
const W = +(process.env.W || 800), Hh = +(process.env.H || 450);
let list = [];
if (spec === 'grid'){
  const TZ = 243;
  for (const h of [8, 25, 45, 60]) for (const D of [150, 220, 300, 400]) for (const a of [8, 14, 20, 26, 32]){
    const r = a * Math.PI / 180;
    const pos = [D * Math.sin(r), h, TZ + D * Math.cos(r)];
    list.push({ name: `h${h}_d${D}_a${a}`, pos, target: [0, 55, 150], fov: 45 });
  }
} else list = JSON.parse(spec);
const out = path.join(root, 'shots', 'camsweep', label); fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: W, height: Hh }, deviceScaleFactor: 1 });
const errs = [];
page.on('pageerror', e => errs.push(String(e)));
await page.goto('file://' + path.join(root, 'index.html') + `?shot=1&cam=river&preset=${preset}`);
await page.waitForFunction(() => window.__BB_READY === true, null, { timeout: 60000 });
const ground = {};
for (const c of list){
  const g = await page.evaluate(async (c) => {
    const BB = window.BB, T = THREE;
    BB.CAMS.__sweep = c; BB.setCam('__sweep');
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))));
    // what is under the camera, and is the camera inside anything (up ray hits a back face)
    const rc = new T.Raycaster();
    rc.set(new T.Vector3(...c.pos), new T.Vector3(0, -1, 0)); rc.far = 500;
    const hit = rc.intersectObjects([BB.G.water, BB.G.towers, BB.G.deck, BB.G.cables].concat(BB.scene.children.filter(o => !Object.values(BB.G).includes(o))), true)
      .filter(h => h.object.visible)[0];
    return hit ? { y: +hit.point.y.toFixed(2), mesh: hit.object.name || hit.object.geometry.type, mat: (hit.object.material && hit.object.material.name) || '' } : null;
  }, c);
  ground[c.name] = g;
  await page.locator('#view').screenshot({ path: path.join(out, c.name + '.png') });
  console.log(c.name, JSON.stringify(c.pos.map(v => +v.toFixed(1))), JSON.stringify(g));
}
fs.writeFileSync(path.join(out, 'ground.json'), JSON.stringify({ list, ground }, null, 1));
if (errs.length) console.log('ERRORS:\n' + errs.join('\n'));
await browser.close();
// contact sheet: 5 per row, labelled
const py = `
import sys, os, glob
from PIL import Image, ImageDraw
d = sys.argv[1]; names = sys.argv[2:]
cols = 5; tw, th = 400, 225
for k in range(0, len(names), 20):
    chunk = names[k:k+20]
    rows = (len(chunk) + cols - 1) // cols
    sheet = Image.new('RGB', (cols*tw, rows*th), 'black')
    for i, n in enumerate(chunk):
        im = Image.open(os.path.join(d, n + '.png')).convert('RGB').resize((tw, th))
        dr = ImageDraw.Draw(im); dr.rectangle([0, 0, 150, 14], fill='black'); dr.text((3, 1), n, fill='yellow')
        sheet.paste(im, ((i % cols)*tw, (i // cols)*th))
    sheet.save(os.path.join(d, '_sheet%02d.png' % (k // 20)))
`;
execFileSync('python3', ['-c', py, out, ...list.map(c => c.name)]);
console.log(out);
