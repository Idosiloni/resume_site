// Renders the social preview cards. Needs the site served at http://localhost:8000 (python3 -m http.server 8000).
// Run from the repo root: NODE_PATH=<dir with playwright> node tools/og/render.cjs
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (const [q, out] of [['', 'og.png'], ['?lang=he', 'og-he.png']]) {
    await p.goto('http://localhost:8000/tools/og/index.html' + q);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(__dirname, '..', '..', out) });
    console.log('wrote', out);
  }
  await b.close();
})();
