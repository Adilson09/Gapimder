// Screenshot every graph and variant, using a local d3 (the CDN may be unreachable here).
// Usage: node blueprint/tools/shot.js [outDir]   (run `npm install` in blueprint/ once)
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const out = path.resolve(process.argv[2] || path.join(root, '.shots'));
fs.mkdirSync(out, { recursive: true });
const d3file = path.join(root, 'node_modules/d3/dist/d3.min.js');

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 1000 } });
  let errors = 0;
  p.on('pageerror', e => { errors++; console.log('PAGE ERROR', e.message); });
  await p.route('**/d3.min.js', r => r.fulfill({ path: d3file, contentType: 'text/javascript' }));
  await p.route('https://fonts.**', r => r.abort());
  await p.goto('file://' + path.join(root, 'index.html'));
  await p.waitForTimeout(400);
  const ids = await p.evaluate(() => Object.keys(BP.graphs));
  for (const id of ids) {
    await p.evaluate(h => { location.hash = h; }, id);
    await p.waitForTimeout(300);
    const n = await p.evaluate(() => document.querySelectorAll('#vars button').length) || 1;
    for (let i = 0; i < n; i++) {
      if (n > 1) await p.click(`#vars button:nth-child(${i + 1})`);
      await p.waitForTimeout(250);
      const f = path.join(out, `${id}-${i}.png`);
      await p.screenshot({ path: f });
      console.log(f);
    }
  }
  await b.close();
  process.exit(errors ? 1 : 0);
})();
