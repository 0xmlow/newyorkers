// shoot_neon.mjs: renders Neon's single file (neon/index.html) at its own views x day/dusk/night to shots/<label>/
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'shots', process.argv[2] || 'neon'); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const views = [['default', '#resetBtn'], ['promenade', '#promBtn'], ['dumbo', '#dumboBtn']];
for (const light of ['dusk', 'day', 'night']) for (const [v, sel] of views) {
  await p.goto('file://' + path.join(root, 'neon/index.html')); await p.waitForTimeout(5000);
  await p.click(`[data-light="${light}"]`).catch(e => errs.push('light ' + e.message));
  await p.click(sel).catch(e => errs.push(v + ' ' + e.message));
  await p.waitForTimeout(3500);
  const f = path.join(out, `${v}_${light}.png`); await p.screenshot({ path: f }); console.log(f);
}
console.log(errs.length ? 'ERRORS:\n' + [...new Set(errs)].join('\n') : 'no errors'); await b.close();
