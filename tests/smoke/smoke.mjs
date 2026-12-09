// Browser smoke test for the three pages: they load offline, draw with WebGL 2 (and with whatever the browser
// offers without ?gl, falling back from WebGPU when it must), raise no errors, and the game closes months
// with balanced books. Usage: node tests/smoke/smoke.mjs   (needs Playwright with Chromium)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// CommonJS resolution honours NODE_PATH, where a globally installed Playwright lives.
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = resolve(fileURLToPath(new URL('../../site/', import.meta.url)));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
  const file = join(ROOT, path || 'index.html');
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  try { const body = await readFile(file); res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(body); }
  catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const launchArgs = process.env.CI ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ args: launchArgs });
let failures = 0;
const fail = (msg) => { failures++; console.error('FAIL', msg); };

async function visit(page, url, ready) {
  const errors = [], external = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.push(r.url()); });
  await page.goto(base + url, { waitUntil: 'load' });
  await page.waitForFunction(ready, null, { timeout: 90000 });
  return { errors, external };
}

try {
  for (const q of ['?gl', '']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    const r = await visit(page, 'index.html' + q, () => (window.__atc && window.__atc.ready) || document.querySelector('.gfx-fail'));
    const backend = await page.evaluate(() => window.__atc?.backend ?? 'failed');
    console.log(`index.html${q}: renderer ${backend}, ${await page.evaluate(() => window.__atc?.parts().length ?? 0)} parts`);
    if (backend === 'failed') fail(`index.html${q} did not start 3D`);
    if (q && backend !== 'WebGL 2') fail('?gl must force WebGL 2');
    if (r.errors.length) fail(`index.html${q} errors: ${r.errors.join(' | ')}`);
    if (r.external.length) fail(`index.html${q} fetched from outside: ${r.external.join(', ')}`);
    await ctx.close();
  }

  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    const r = await visit(page, 'fab.html?gl', () => (window.__fab && window.__fab.ready) || document.querySelector('.gfx-fail'));
    const info = await page.evaluate(() => ({ ready: !!window.__fab, tags: window.__fab?.tags, figs: [...document.querySelectorAll('[data-k]')].filter((e) => !e.textContent.trim()).length, rows: document.querySelectorAll('#cost-table tr').length }));
    console.log(`fab.html: ${info.tags} labels, cost table ${info.rows} rows, empty figures ${info.figs}`);
    if (!info.ready) fail('fab.html did not start 3D');
    if (info.figs) fail(`fab.html has ${info.figs} empty computed figures`);
    for (const id of ['litho', 'probe', 'economics']) { await page.evaluate((id) => document.getElementById(id).scrollIntoView(), id); await page.waitForTimeout(600); }
    if (r.errors.length) fail(`fab.html errors: ${r.errors.join(' | ')}`);
    if (r.external.length) fail(`fab.html fetched from outside: ${r.external.join(', ')}`);
    await ctx.close();
  }

  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    page.on('dialog', (d) => { fail(`browser dialog used: ${d.message()}`); d.dismiss(); });
    const r = await visit(page, 'game.html?gl', () => window.__game && window.__game.ready);
    for (const t of ['reports', 'products', 'design', 'fab', 'market', 'dc', 'finance', 'rules', 'briefing']) { await page.click(`#tabs a[data-tab=${t}]`); await page.waitForTimeout(200); }
    await page.click('#tabs a[data-tab=design]');
    await page.click('button[data-act="preset:Data-centre accelerator"]');
    await page.click('button[data-act=design]');
    for (let i = 0; i < 3; i++) { await page.click('#close-btn'); await page.waitForTimeout(200); }
    const g = await page.evaluate(() => { const s = window.__game.state, h = s.history.at(-1); return { month: s.month, gap: h.bs.totalAssets - h.bs.totalLE, cash: h.cf.end - h.bs.cash, designs: s.products.filter((p) => p.status === 'design').length }; });
    console.log(`game.html: month ${g.month}, balance-sheet gap ${g.gap.toExponential(1)}, designs ${g.designs}`);
    if (g.month !== 3) fail('the game did not close three months');
    if (Math.abs(g.gap) > 1e-6 || Math.abs(g.cash) > 1e-6) fail('the books do not balance');
    if (g.designs !== 1) fail('the queued design did not start');
    await page.reload(); await page.waitForFunction(() => window.__game && window.__game.ready);
    if ((await page.evaluate(() => window.__game.state.month)) !== 3) fail('the game was not saved in the browser');
    await page.click('#menu > summary'); await page.click('#new-form button[type=submit]');
    await page.waitForSelector('#ask[open]'); await page.click('#ask-no');
    if ((await page.evaluate(() => window.__game.state.month)) !== 3) fail('cancelling the dialog still started a new game');
    await page.click('#new-form button[type=submit]'); await page.waitForSelector('#ask[open]'); await page.click('#ask-ok');
    await page.waitForFunction(() => window.__game.state.month === 0, null, { timeout: 5000 }).catch(() => fail('confirming the dialog did not start a new game'));
    if (r.errors.length) fail(`game.html errors: ${r.errors.join(' | ')}`);
    if (r.external.length) fail(`game.html fetched from outside: ${r.external.join(', ')}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
if (failures) { console.error(`${failures} smoke check(s) failed`); process.exit(1); }
console.log('smoke checks passed');
