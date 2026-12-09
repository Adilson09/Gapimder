const { chromium } = require('playwright');
const fs = require('fs');
const ORIGIN = process.argv[2] || 'https://mathematical-index.ample.run';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({viewport: {width: 1280, height: 900}});
  const CDN = '/tmp/claude-0/s/770039394836/scratchpad/cdn/';
  await ctx.route('https://cdn.jsdelivr.net/**', route => { const m = route.request().url().match(/npm\/(three@0\.181\.0|vue@3\.5\.13)\/(.*)$/);
    if (!m) return route.fulfill({status: 204, body: ''}); const dir = m[1].startsWith('three') ? 'three-0.181.0' : 'vue-3.5.13'; const f = CDN + dir + '/package/' + m[2];
    if (!fs.existsSync(f)) return route.fulfill({status: 404, body: 'missing ' + m[2]}); route.fulfill({status: 200, body: fs.readFileSync(f), contentType: 'application/javascript'}); });
  const pages = new Map(); // url(no hash) -> {ids, links, status}
  const queue = [ORIGIN + '/']; const res = new Map(); // resource url -> status
  const norm = u => { const x = new URL(u); x.hash = ''; if (x.pathname.endsWith('/')) x.pathname += 'index.html'; return x.href; };
  const isPage = u => { const p = new URL(u).pathname; return /\.html?$/.test(p) || p.endsWith('/'); };
  const consoleErr = {};
  while (queue.length) {
    const url = norm(queue.shift()); if (pages.has(url)) continue;
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push('console: ' + m.text()));
    p.on('response', r => { if (r.url().startsWith(ORIGIN) && r.status() >= 400) errs.push(`${r.status()} ${r.url()}`); });
    let status = 0;
    try { const r = await p.goto(url, {waitUntil: 'networkidle', timeout: 45000}); status = r ? r.status() : 0; await p.waitForTimeout(800); } catch (e) { errs.push('load: ' + e.message.split('\n')[0]); }
    const info = status && status < 400 ? await p.evaluate(() => ({
      ids: [...document.querySelectorAll('[id],a[name]')].map(e => e.id || e.getAttribute('name')),
      links: [...document.querySelectorAll('a[href],area[href]')].map(a => ({u: a.href, raw: a.getAttribute('href'), t: (a.textContent || '').trim().slice(0, 50), live: a.dataset.live || null})),
      res: [...document.querySelectorAll('img[src],script[src],link[href],iframe[src],source[src],video[src],audio[src]')].map(e => e.src || e.href),
    })) : {ids: [], links: [], res: []};
    pages.set(url, {status, ...info, errs}); consoleErr[url] = errs;
    for (const l of info.links) {
      if (!/^https?:/.test(l.u)) continue;
      if (l.u.startsWith(ORIGIN) && isPage(l.u) && !pages.has(norm(l.u))) queue.push(l.u);
      if (l.live) queue.push(new URL(l.live, url).href);
    }
    await p.close();
    process.stderr.write(`${status} ${url} (${info.links.length} links)\n`);
  }
  // check non-page internal targets and resources
  const req = ctx.request; const targets = new Set(); const ext = new Map();
  for (const [pg, i] of pages) {
    for (const l of i.links) { if (!/^https?:/.test(l.u)) continue; if (l.u.startsWith(ORIGIN)) { if (!isPage(l.u)) targets.add(norm(l.u)); } else (ext.get(l.u.split('#')[0]) || ext.set(l.u.split('#')[0], new Set()).get(l.u.split('#')[0])).add(pg); }
    for (const r of i.res) if (r.startsWith(ORIGIN)) targets.add(norm(r));
  }
  for (const t of targets) { try { res.set(t, (await req.get(t, {timeout: 30000})).status()); } catch (e) { res.set(t, 'ERR ' + e.message.split('\n')[0]); } }
  // report
  const broken = [];
  for (const [pg, i] of pages) {
    if (!i.status || i.status >= 400) broken.push({page: pg, problem: 'page status ' + i.status});
    for (const l of i.links) {
      if (!/^https?:/.test(l.u) || !l.u.startsWith(ORIGIN)) continue;
      const tgt = norm(l.u), hash = new URL(l.u).hash.slice(1);
      const tp = pages.get(tgt); const st = tp ? tp.status : res.get(tgt);
      if (!st || st >= 400 || typeof st === 'string') { broken.push({page: pg, link: l.raw, text: l.t, problem: 'status ' + st}); continue; }
      if (hash && tp && !tp.ids.includes(decodeURIComponent(hash)) && hash !== 'top') broken.push({page: pg, link: l.raw, text: l.t, problem: 'missing anchor #' + hash});
    }
  }
  for (const [t, s] of res) if (typeof s === 'string' || s >= 400) broken.push({resource: t, problem: 'status ' + s});
  fs.writeFileSync('report2.json', JSON.stringify({pages: [...pages].map(([u, i]) => ({u, status: i.status, links: i.links.length, errs: i.errs})), broken, external: [...ext].map(([u, s]) => ({u, from: [...s]}))}, null, 1));
  console.log('pages', pages.size, 'internal resources', res.size, 'broken', broken.length, 'external', ext.size);
  await b.close();
})();
