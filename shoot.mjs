// shoot.mjs: renders the 3 locked cameras x presets to shots/<label>/<cam>_<preset>.png
// usage: node shoot.mjs <label> [presets=dusk,day,night] [cams=river,tower,profile] [page=index.html]
import { createRequire } from 'module';
import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url));
const label = process.argv[2] || 'scratch';
const presets = (process.argv[3] || 'dusk,day,night').split(',');   /* a preset may carry sky params: dusk~date=2026-07-04~weather=rain */
const cams = (process.argv[4] || 'river,tower,profile').split(',');
const page_ = process.argv[5] || 'index.html';
const out = path.join(here, 'shots', label); fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
const errs = [];
page.on('pageerror', e => errs.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
for (const pr of presets) for (const cam of cams) {
  const url = 'file://' + path.join(here, page_) + `?shot=1&cam=${cam}&preset=${pr.split('~')[0]}` + pr.split('~').slice(1).map(x => '&' + x).join('');
  await page.goto(url);
  await page.waitForFunction(() => window.__BB_READY === true, null, { timeout: 60000 });
  await page.waitForTimeout(600);
  const err = await page.evaluate(() => { const e = document.getElementById('err'); return e && e.style.display === 'block' ? e.textContent : null; });
  if (err) errs.push(`${cam}/${pr}: ${err}`);
  const f = path.join(out, `${cam}_${pr.replace(/~/g, '_').replace(/[=:]/g, '')}.png`);
  await page.locator('#view').screenshot({ path: f });
  console.log(f);
}
if (errs.length) { console.log('ERRORS:\n' + errs.join('\n')); }
await browser.close();
