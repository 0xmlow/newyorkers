// shoot.mjs: render the NYSE scene from named cameras and presets through the preview server (node preview.mjs first).
// usage: node shoot.mjs <outdir> [presets=Day,Dusk,Night] [cams=broad,federal,wall] [device=desktop|mobile] [extra query]
import { createRequire } from 'module';
import fs from 'fs'; import path from 'path';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const out = process.argv[2] || 'shots'; fs.mkdirSync(out, { recursive: true });
const presets = (process.argv[3] || 'Day,Dusk,Night').split(',');
const cams = (process.argv[4] || 'broad,federal,wall').split(',');
const device = process.argv[5] || 'desktop';
const extra = process.argv[6] || '';
const mobile = device === 'mobile';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(mobile ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
const errs = [];
page.on('pageerror', e => errs.push(String(e)));
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
for (const pr of presets) for (const cam of cams) {
  const url = `http://127.0.0.1:8916/nyse/?shot=1&cam=${cam}&preset=${pr}${extra ? '&' + extra : ''}`;
  await page.goto(url);
  try { await page.waitForFunction(() => window.__NY_READY === true, null, { timeout: 120000 }); } catch (e) { errs.push(cam + '/' + pr + ' timeout'); }
  await page.waitForTimeout(1200);
  const err = await page.evaluate(() => document.getElementById('err')?.textContent || '');
  if (err) errs.push(`${cam}/${pr}: ${err}`);
  const f = path.join(out, `${device}-${cam}-${pr.toLowerCase()}.jpg`);
  await page.screenshot({ path: f, type: 'jpeg', quality: 88 });
  console.log(f);
}
if (errs.length) console.log('ERRORS:\n' + [...new Set(errs)].join('\n'));
await browser.close();
