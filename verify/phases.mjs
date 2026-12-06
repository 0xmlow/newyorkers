// verify/phases.mjs: loads index.html (no ?shot), clicks each phase button, screenshots, reports #err and console errors.
import { createRequire } from 'module';
import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const out = path.join(root, 'shots', 'verify_phases'); fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = [];
page.on('pageerror', e => errs.push('pageerror: ' + e));
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
await page.goto('file://' + path.join(root, 'index.html'));
await page.waitForFunction(() => window.__BB_READY === true, null, { timeout: 60000 });
for (const p of [1, 2, 3, 5, 4]) {
  await page.click(`.phase-btn[data-phase="${p}"]`);
  await page.waitForTimeout(2500);
  const st = await page.evaluate(() => ({ err: (e => e && e.style.display === 'block' ? e.textContent : null)(document.getElementById('err')),
    title: document.getElementById('phaseTitle').textContent, pressed: document.querySelector('.phase-btn[aria-pressed="true"]').dataset.phase }));
  await page.screenshot({ path: path.join(out, `phase${p}.png`) });
  console.log(p, JSON.stringify(st));
}
// visible copy check: em/en dashes and arrows
const txt = await page.evaluate(() => document.body.innerText);
const bad = [...txt.matchAll(/.{0,30}[–—←-⇿▶◀➡].{0,30}/g)].map(m => m[0]);
console.log('dash/arrow in visible copy:', JSON.stringify(bad));
console.log('errors:', JSON.stringify(errs));
await browser.close();
