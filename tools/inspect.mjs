// inspect.mjs: render named inspection views to shots/<label>/<name>.png in one browser session.
// usage: node tools/inspect.mjs <label> name:preset:px,py,pz:tx,ty,tz[:fov][:w x h] ...
// e.g.   node tools/inspect.mjs check row:day:40,1.7,-60:55,12,-40
import { createRequire } from 'module';
import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/degens/Tools/abx-cli/node_modules/playwright-core');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const [label, ...views] = process.argv.slice(2);
const out = path.join(root, 'shots', label); fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errs = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', e => errs.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
for (const v of views) {
  const [name, preset, cp, ct, fov, extra] = v.split(':');
  const url = (process.env.SEAPORT_URL || 'http://127.0.0.1:8317/index.html') + `?shot=1&labels=0&preset=${preset}&cp=${cp}&ct=${ct}&fov=${fov || 55}${extra ? '&' + extra : ''}`;
  await page.goto(url);
  await page.waitForFunction(() => window.__BB_READY === true, null, { timeout: 120000 });
  await page.waitForTimeout(500);
  const err = await page.evaluate(() => { const e = document.getElementById('err'); return e && e.style.display === 'block' ? e.textContent : null; });
  if (err) errs.push(name + ': ' + err);
  await page.screenshot({ path: path.join(out, name + '.png') });
  console.log(name);
}
if (errs.length) console.log('ERRORS:\n' + [...new Set(errs)].slice(0, 30).join('\n'));
await browser.close();
