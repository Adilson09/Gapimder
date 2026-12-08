// Browser harness: serves the site with a viewer-like CSP, maps the three.js CDN to a local copy,
// and checks every page for errors, sideways overflow and working interactions on both backends.
// Usage: THREE_DIR=/path/to/three-0.181.0/package node tests/e2e.js   (screenshots go to tests/out)
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const OUT = process.env.OUT || path.join(__dirname, 'out');
const THREE_DIR = process.env.THREE_DIR;
const QUICK = !!process.env.QUICK;
fs.mkdirSync(OUT, { recursive: true });

const CSP = ["default-src 'self'", "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://unpkg.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob:", "connect-src 'self'", "worker-src 'self' blob:"].join('; ');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'content-security-policy': CSP });
  fs.createReadStream(p).pipe(res);
});

const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail: detail || '' }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const KNOWN = /Device Lost|Device was destroyed|Instance dropped|ERR_FAILED/; // D1: headless SwiftShader WebGPU teardown
async function open(browser, base, file, { width, height, scheme, init, arg }) {
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: scheme });
  const page = await ctx.newPage();
  const errors = [], blocked = [];
  page.on('pageerror', e => { if (!KNOWN.test(e.message)) errors.push(e.message); });
  page.on('console', m => { if (m.type() === 'error' && !KNOWN.test(m.text())) errors.push(m.text().slice(0, 200)); });
  page.on('requestfailed', r => { if (!/fonts\.g/.test(r.url())) blocked.push(r.url()); });
  await page.route('https://fonts.googleapis.com/**', r => r.abort());
  await page.route('https://fonts.gstatic.com/**', r => r.abort());
  await page.route('https://cdn.jsdelivr.net/npm/three@0.181.0/**', r => {
    const f = r.request().url().split('three@0.181.0/')[1];
    if (!THREE_DIR) return r.abort();
    r.fulfill({ path: path.join(THREE_DIR, f), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
  });
  if (init) await page.addInitScript(init, arg);
  await page.goto(base + '/' + file);
  return { ctx, page, errors, blocked };
}
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

(async () => {
  await new Promise(r => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-features=Vulkan'] });
  const pages = ['index.html', 'enterprise.html', 'play.html', 'theory.html', 'research.html', 'notes.html'];
  const sizes = QUICK ? [[1280, 900]] : [[1280, 900], [720, 900], [390, 844]];

  for (const file of pages) for (const [w, h] of sizes) for (const scheme of (QUICK ? ['light'] : ['light', 'dark'])) {
    const { ctx, page, errors, blocked } = await open(browser, base, file, { width: w, height: h, scheme, init: () => { try { localStorage.setItem('auri-text', 'true'); } catch (e) {} } });
    await sleep(file === 'notes.html' ? 1500 : 800);
    const ov = await overflow(page);
    check(`${file} ${w}px ${scheme}: no sideways overflow`, ov <= 0, ov > 0 ? `${ov}px` : '');
    check(`${file} ${w}px ${scheme}: no page errors`, !errors.length, errors.join(' | '));
    check(`${file} ${w}px ${scheme}: nothing blocked`, !blocked.length, blocked.join(' '));
    await page.screenshot({ path: path.join(OUT, `${file.replace('.html', '')}-${w}-${scheme}.png`), fullPage: w !== 1280 ? false : true });
    await ctx.close();
  }

  // Play: budget before each month, statements only at the close, executives, the whole year, worker counterfactuals.
  {
    const { ctx, page, errors } = await open(browser, base, 'play.html', { width: 1280, height: 900, scheme: 'light' });
    await page.waitForSelector('#run');
    check('play: no journal or trial balance on the board', await page.evaluate(() => !document.getElementById('jr') && !/trial balance|journal/i.test(document.querySelector('main').innerText)));
    check('play: opening position only before month 1', await page.evaluate(() => document.getElementById('per').options.length === 1 && /Opening/.test(document.getElementById('bsh1').textContent) && /Appears at the close/.test(document.getElementById('is').textContent)));
    const b0 = await page.textContent('#budis');
    check('play: the CFO shows a budget for month 1', /Budgeted net income/.test(b0) && /Budget for month 1/.test(await page.textContent('#budh')), b0.slice(0, 60));
    await page.waitForSelector('.pop', { timeout: 5000 }).catch(() => {});
    check('play: executives pop in at the start', (await page.$$('.pop')).length > 0 && (await page.$$('#feed li')).length === 3);
    await page.selectOption('#ot', 'Wing hall');
    await page.check('#bay');
    await page.click('#hi\\+');
    const say = await page.textContent('#budsay');
    check('play: the budget responds to decisions', /Against doing nothing/.test(say) && /capital/.test(say), say.slice(0, 120));
    await page.click('#run'); await sleep(300);
    const fs1 = await page.evaluate(() => ({ per: document.getElementById('per').value, is: document.getElementById('is').innerText, h: document.getElementById('ish').textContent }));
    check('play: month 1 statements show actual against budget', fs1.per === '1' && /Net income/.test(fs1.is) && /month 1/.test(fs1.h), fs1.h);
    const feed = await page.textContent('#feed');
    check('play: COO, chief of staff and CFO report after the month', /Daniel Okafor/.test(feed) && /Margaux Bélanger/.test(feed) && /Month 1 is closed/.test(feed));
    for (let i = 1; i < 12; i++) await page.click('#run');
    await page.waitForFunction(() => /Worker|main thread/.test(document.getElementById('cfnote').textContent), null, { timeout: 30000 });
    const note = await page.textContent('#cfnote'), rows = await page.$$eval('#cf tr', r => r.length);
    check('play: year completes and counterfactuals run in a Web Worker', /Web Worker/.test(note), note.slice(0, 90));
    check('play: six policies compared, including the player', rows === 6, `${rows} rows`);
    const yr = await page.evaluate(() => {
      const num = t => { t = t.trim(); const n = +t.replace(/[(),]/g, ''); return /^\(/.test(t) ? -n : n; };
      const bs = [...document.querySelectorAll('#bs tr')].map(r => [r.cells[0].textContent, r.cells[1] && r.cells[1].textContent]);
      const get = l => { const x = bs.find(r => r[0] === l); return x ? num(x[1]) : NaN; };
      return { per: document.getElementById('per').value, assets: get('Total assets'), le: get('Liabilities and equity'), budget: /Budget/.test(document.querySelector('#is').closest('table').tHead.textContent) };
    });
    check('play: annual statements after the year-end close balance', yr.per === 'year' && Math.abs(yr.assets - yr.le) < 0.15 && yr.budget, JSON.stringify(yr));
    check('play: replay fingerprint identical', /identical/.test(await page.textContent('#replay')));
    await page.reload(); await sleep(600);
    check('play: versioned save restores month 12', /Month 12 of 12/.test(await page.textContent('#month')));
    await page.click('#undo'); await sleep(200);
    check('play: undo returns to month 11', /Month 11 of 12/.test(await page.textContent('#month')));
    check('play: no page errors during play', !errors.length, errors.join(' | '));
    await page.screenshot({ path: path.join(OUT, 'play-debrief.png'), fullPage: true });
    await ctx.close();
  }
  // Play on a phone: one pop-in at a time, nothing overflows after a few months.
  {
    const { ctx, page, errors } = await open(browser, base, 'play.html', { width: 390, height: 844, scheme: 'dark' });
    await page.waitForSelector('#run');
    for (let i = 0; i < 3; i++) await page.click('#run');
    await sleep(2600);
    const vis = await page.$$eval('.pop', p => p.filter(x => getComputedStyle(x).display !== 'none').length);
    check('play 390px: at most one pop-in visible', vis <= 1, `${vis} visible`);
    const ov = await overflow(page);
    check('play 390px: no sideways overflow after three months', ov <= 0, ov > 0 ? `${ov}px` : '');
    check('play 390px: no page errors', !errors.length, errors.join(' | '));
    await page.screenshot({ path: path.join(OUT, 'play-390-month3.png') });
    await ctx.close();
  }
  // Theory: events first, statements only after the close.
  {
    const { ctx, page, errors } = await open(browser, base, 'theory.html', { width: 1280, height: 900, scheme: 'dark' });
    await page.click('#reset');
    for (let i = 0; i < 11; i++) await page.click('#post');
    check('theory: all events recorded, statements still closed', /Close the month/.test(await page.textContent('#post')) && !!(await page.$('#closed .open')) && !(await page.$('#revRec')));
    await page.click('#post');
    const tb = await page.textContent('#tb');
    check('theory: the close produces balanced statements with one adjusting entry', /one of them an adjusting entry/.test(tb) && /Assets equal/.test(tb) && /explains the change in cash/.test(tb), tb.slice(0, 120));
    check('theory: revenue recognised is less than cash received', await page.evaluate(() => {
      const n = s => +document.getElementById(s).textContent.replace(/[^0-9.]/g, ''); return n('revRec') < n('cashIn');
    }));
    check('theory: every derived entry names its event', await page.evaluate(() => [...document.querySelectorAll('#jr tr.memo')].every(r => /from E\d+/.test(r.textContent))));
    check('theory: no page errors', !errors.length, errors.join(' | '));
    await page.screenshot({ path: path.join(OUT, 'theory-closed.png'), fullPage: true });
    await ctx.close();
  }
  // Research: maintenance moves condition and market value, not the ledger's numbers.
  {
    const { ctx, page, errors } = await open(browser, base, 'research.html', { width: 1280, height: 900, scheme: 'light' });
    await sleep(300);
    const k = () => page.$$eval('#fiveK b', b => b.map(x => x.textContent));
    const before = await k(); await page.click('#f-pm'); await sleep(100); const after = await k();
    check('research: maintenance changes wear and market value only', before[1] !== after[1] && before[4] !== after[4] && before[2] === after[2] && before[3] === after[3], `${before.join(' ')} → ${after.join(' ')}`);
    await page.locator('#c-money svg').scrollIntoViewIfNeeded();
    const bx = await page.locator('#c-money svg').boundingBox();
    await page.mouse.move(bx.x + bx.width * 0.6, bx.y + bx.height * 0.5); await sleep(150);
    check('research: chart crosshair shows every series', /Historical cost.*Carrying amount.*Market value/s.test(await page.textContent('#c-money .tip')) && (await page.$$('#c-wear .cross line')).length === 1);
    check('research: thirteen papers and thirteen scholars', (await page.$$('#pap tr')).length === 13 && (await page.$$('#sch tr')).length === 13);
    check('research: no page errors', !errors.length, errors.join(' | '));
    await ctx.close();
  }
  // Explore: telemetry advances on its own clock.
  {
    const { ctx, page, errors } = await open(browser, base, 'enterprise.html', { width: 1280, height: 900, scheme: 'light' });
    await sleep(2500);
    const rate = await page.textContent('#t-rate'), speed = +(await page.textContent('#t-speed'));
    check('explore: telemetry physics runs near 240 Hz', /Physics 2[2-4]\d Hz/.test(rate), rate);
    check('explore: test-lap script drives the car', speed > 0, speed + ' km/h');
    await page.fill('#c-bays', '7').catch(() => {});
    await page.evaluate(() => { const e = document.getElementById('c-bays'); e.value = 7; e.dispatchEvent(new Event('input')); });
    check('explore: capacity planner updates', /153\.3/.test(await page.textContent('#c-cap')), await page.textContent('#c-cap'));
    check('explore: no page errors', !errors.length, errors.join(' | '));
    await ctx.close();
  }
  // Notes: both backends, text-only, step-down and the benchmark.
  if (THREE_DIR) {
    for (const compat of [false, true]) {
      const label = compat ? 'WebGL 2' : 'WebGPU';
      const { ctx, page, errors } = await open(browser, base, 'notes.html', { width: 1280, height: 900, scheme: 'light', init: c => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('auri-compat', JSON.stringify(c)); localStorage.removeItem('auri-tier'); localStorage.removeItem('auri-text'); } } catch (e) {} }, arg: compat });
      await page.waitForFunction(() => /fps/.test(document.getElementById('stat').textContent), null, { timeout: 30000 }).catch(() => {});
      const be = await page.textContent('#be');
      check(`notes ${label}: chip names the backend`, be.trim() === label, be);
      const f1 = await page.textContent('#stat'); await sleep(2500); const f2 = await page.textContent('#stat');
      check(`notes ${label}: frames advance`, /\d+ fps/.test(f2) && !/ 0 fps/.test(f2), `${f1} → ${f2}`);
      await page.screenshot({ path: path.join(OUT, `notes-hero-${compat ? 'webgl2' : 'webgpu'}.png`) });
      if (compat) {
        await sleep(9000);
        const st = await page.textContent('#stat');
        check('notes WebGL 2: steps down to low under 24 fps', /^Low/.test(st), st);
        await page.screenshot({ path: path.join(OUT, 'notes-hero-webgl2-low.png') });
      }
      await page.click('#text3d'); await sleep(500);
      check(`notes ${label}: text-only mode removes the canvas`, (await page.$$('#stage canvas')).length === 0);
      await page.click('#text3d'); await sleep(2500);
      check(`notes ${label}: 3D comes back`, (await page.$$('#stage canvas')).length === 1);
      if (!compat && !QUICK) {
        await page.click('#b-run');
        await page.waitForFunction(() => /^Done/.test(document.getElementById('b-msg').textContent), null, { timeout: 120000 }).catch(() => {});
        const rows = await page.$$eval('#b-tab tr', r => r.map(x => x.textContent));
        check('notes: benchmark completes on both backends', rows.length === 6 && rows.some(r => r.startsWith('WebGPU')) && rows.some(r => r.startsWith('WebGL 2')), rows.join(' / ').slice(0, 200));
        await page.locator('#bench').screenshot({ path: path.join(OUT, 'notes-benchmark.png') });
      }
      check(`notes ${label}: no page errors`, !errors.length, errors.join(' | '));
      await ctx.close();
    }
  } else console.log('SKIP  notes 3D checks: set THREE_DIR to a local three@0.181.0 package');

  await browser.close(); server.close();
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
  const failed = results.filter(r => !r.ok);
  console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
