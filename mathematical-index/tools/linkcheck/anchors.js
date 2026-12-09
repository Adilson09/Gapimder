const { chromium } = require('playwright'); const fs = require('fs');
const r = JSON.parse(fs.readFileSync('report.json'));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({viewport: {width: 1280, height: 900}});
  const seen = new Map();
  for (const x of r.broken) { if (!x.link) continue; const u = new URL(x.link, x.page).href; if (!seen.has(u)) seen.set(u, []); seen.get(u).push(x.page.replace('https://mathematical-index.ample.run/', '')); }
  const out = [];
  for (const [u, from] of seen) {
    const p = await ctx.newPage(); await p.goto(u, {waitUntil: 'networkidle'}).catch(() => {}); await p.waitForTimeout(1200);
    const h = decodeURIComponent(new URL(u).hash.slice(1));
    const v = await p.evaluate(h => { const e = document.getElementById(h) || document.querySelector(`[name="${h}"]`);
      return {exists: !!e, visible: !!(e && e.getClientRects().length), y: scrollY, related: [...document.querySelectorAll('[id]')].map(e => e.id).filter(i => i.includes(h.split('-').slice(-1)[0])).slice(0, 5)}; }, h);
    out.push({u: u.replace('https://mathematical-index.ample.run/', ''), from: [...new Set(from)], ...v}); await p.close();
  }
  fs.writeFileSync('anchors.json', JSON.stringify(out, null, 1));
  for (const o of out) console.log(o.exists ? (o.visible ? 'OK ' : 'HID') : 'BAD', o.u, '| from', o.from.join(','), o.exists ? '' : '| similar ' + o.related.join(' '));
  await b.close();
})();
