// Saves assets/3d/<id>.webp by rendering tools/stills/index.html in headless Chromium.
// Needs a local server at the repo root: python3 -m http.server 8000
const { chromium } = require('playwright'); // NODE_PATH may point at a global install
const { writeFileSync, mkdirSync } = require('node:fs');
(async () => {
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ deviceScaleFactor: 2, viewport: { width: 1300, height: 900 } });
p.on('console', m => console.log('page:', m.text()));
p.on('pageerror', e => console.log('pageerror:', e.message));
await p.goto('http://localhost:8000/tools/stills/index.html');
await p.waitForFunction(() => window.__ready, null, { timeout: 30000 });
await p.waitForTimeout(500);
const urls = await p.evaluate(() => window.__stills());
mkdirSync('assets/3d', { recursive: true });
for (const [id, u] of Object.entries(urls)) {
  const buf = Buffer.from(u.split(',')[1], 'base64');
  writeFileSync(`assets/3d/${id}.webp`, buf); console.log(id, (buf.length / 1024).toFixed(1) + ' KB');
}
await p.screenshot({ path: process.env.SHOT || '/tmp/stills.png' });
await b.close();
})();
