const { chromium } = require('playwright'); const fs = require('fs'); const O = 'https://mathematical-index.ample.run/';
(async () => { const b = await chromium.launch(); const p = await b.newPage();
  await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({status: 204, body: ''}));
  await p.goto(O + 'index.html', {waitUntil: 'networkidle'}); await p.waitForTimeout(1000);
  const titles = await p.evaluate(() => [...document.querySelectorAll('#choices .chip')].map(b => b.dataset.t));
  const out = {};
  for (const t of titles) {
    await p.evaluate(t => [...document.querySelectorAll('#choices .chip')].find(b => b.dataset.t === t).click(), t); await p.waitForTimeout(400);
    out[t] = await p.evaluate(() => [...document.querySelectorAll('#results a[href]')].filter(a => !a.closest('.live')).map(a => ({u: a.href, t: a.textContent.trim().slice(0, 70)})));
  }
  fs.writeFileSync('topiclinks.json', JSON.stringify(out, null, 1));
  console.log(titles.length, 'topics;', Object.values(out).reduce((a, x) => a + x.length, 0), 'links');
  await b.close(); })();
