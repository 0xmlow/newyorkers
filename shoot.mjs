// shoot.mjs: renders cameras x presets at desktop and/or mobile size to shots/<label>/<device>_<cam>_<preset>.png
// usage: node shoot.mjs <label> [presets=day,dusk,night] [cams=fulton,pier16] [devices=desktop,mobile] [extra query]
import { createRequire } from 'module';
import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/degens/Tools/abx-cli/node_modules/playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url));
const label = process.argv[2] || 'scratch';
const presets = (process.argv[3] || 'day,dusk,night').split(',');
const cams = (process.argv[4] || 'fulton,pier16').split(',');
const devices = (process.argv[5] || 'desktop,mobile').split(',');
const extra = process.argv[6] ? '&' + process.argv[6] : '';
const out = path.join(here, 'shots', label); fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const SIZES = { desktop: { width: 1600, height: 900, deviceScaleFactor: 1 }, mobile: { width: 375, height: 812, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
const errs = [];
for (const dev of devices) {
  const s = SIZES[dev];
  const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.deviceScaleFactor, isMobile: !!s.isMobile, hasTouch: !!s.hasTouch });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(dev + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(dev + ' ' + m.type() + ': ' + m.text()); });
  for (const pr of presets) for (const cam of cams) {
    const url = (process.env.SEAPORT_URL || 'http://127.0.0.1:8317/index.html') + `?shot=1&cam=${cam}&preset=${pr}${extra}`;
    const t0 = Date.now();
    await page.goto(url);
    await page.waitForFunction(() => window.__BB_READY === true, null, { timeout: 120000 });
    await page.waitForTimeout(400);
    const err = await page.evaluate(() => { const e = document.getElementById('err'); return e && e.style.display === 'block' ? e.textContent : null; });
    if (err) errs.push(`${dev}/${cam}/${pr}: ${err}`);
    const f = path.join(out, `${dev}_${cam}_${pr}.png`);
    if (dev === 'mobile') await page.screenshot({ path: f, fullPage: false }); else await page.screenshot({ path: f });
    console.log(f, ((Date.now() - t0) / 1000).toFixed(1) + 's');
  }
  await ctx.close();
}
if (errs.length) console.log('ERRORS:\n' + [...new Set(errs)].slice(0, 40).join('\n'));
await browser.close();
