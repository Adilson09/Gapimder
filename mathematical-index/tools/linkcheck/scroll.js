const { chromium } = require('playwright'); const base = process.argv[2];
(async () => { const b = await chromium.launch(); const p = await b.newPage({viewport: {width: 1280, height: 900}});
  await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({status: 204, body: ''}));
  for (const h of ['', '#t-transistors', '#t-the-art-of-computer-programming', '#t-horology', '?topic=Game%20theory', '#nandtotetris']) {
    await p.goto(base + 'index.html' + h, {waitUntil: 'networkidle'}); await p.waitForTimeout(1200);
    console.log(h || '(none)', await p.evaluate(() => { const k = document.getElementById('knowledge').getBoundingClientRect().top; return `scrollY=${Math.round(scrollY)} knowledgeTop=${Math.round(k)} topic=${document.querySelector('#results h3')?.textContent}`; }));
    await p.goto('about:blank'); }
  await b.close(); })();
