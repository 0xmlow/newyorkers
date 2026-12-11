import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
await page.goto('http://127.0.0.1:8916/nyse/?shot=1&people=0');
await page.waitForFunction(() => window.__NY_READY === true, null, { timeout: 120000 });
const r = await page.evaluate(process.argv[2] || `(() => {
  const out = [];
  NY.scene.traverse(m => { if (!m.isMesh || !m.geometry.attributes.position) return; const a = m.geometry.attributes.position.array; let nan = 0, big = 0;
    for (let i = 0; i < a.length; i++){ if (!Number.isFinite(a[i])) nan++; else if (Math.abs(a[i]) > 3000) big++; }
    if (nan || big) out.push({ name: m.material.name || m.material.type, parent: m.parent && m.parent.name, nan, big, n: a.length / 3 }); });
  return out; })()`);
console.log(JSON.stringify(r, null, 1));
await browser.close();
