// film_rig.mjs: renders a list of frames frame exact through window.__film (app.js, ?film=1).
// usage: node tools/film_rig.mjs frames.json outdir [W H]
// frames.json: [{ "name": "f_00012", "time": 12.5, "min": 620, "p": [x,y,z], "t": [x,y,z], "fov": 55 }, ...]
// Frames already on disk are skipped, so a run can be resumed.
import { createRequire } from 'module';
import fs from 'fs'; import path from 'path';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/degens/Tools/abx-cli/node_modules/playwright-core');
const [spec, out, Ws, Hs] = process.argv.slice(2);
const W = +(Ws || 1920), H = +(Hs || 1080);
const frames = JSON.parse(fs.readFileSync(spec, 'utf8'));
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage();
const errs = []; page.on('pageerror', e => errs.push(String(e)));
const url = (process.env.SEAPORT_URL || 'http://127.0.0.1:8317/index.html') + '?film=1&labels=0&tier=full' + (process.env.FILM_Q || '');
await page.goto(url);
await page.waitForFunction(() => window.__BB_READY === true, null, { timeout: 180000 });
// the stage fills the viewport so the canvas renders at W x H
await page.addStyleTag({ content: '#stage{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:9999;border-radius:0!important}' });
await page.waitForTimeout(300);
let n = 0, t0 = Date.now();
for (const f of frames) {
  const file = path.join(out, f.name + '.jpg');
  if (fs.existsSync(file)) continue;
  const data = await page.evaluate(o => window.__film(o), f);
  fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  if (++n % 25 === 0) console.log(n, 'frames', ((Date.now() - t0) / n / 1000).toFixed(2), 's each');
}
console.log('done', n, 'frames');
if (errs.length) console.log('ERRORS:\n' + [...new Set(errs)].slice(0, 20).join('\n'));
await browser.close();
