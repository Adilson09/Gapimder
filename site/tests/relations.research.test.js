const { chromium } = require('playwright');
const S = '/tmp/claude-0/-home-user-Gapimder/d4a28678-38cc-566f-8da0-13b910397175/scratchpad';
const U = process.env.U || 'http://127.0.0.1:8790';
const SIMS = ['markowitz', 'kelly', 'capm', 'apt', 'emh', 'vasicek', 'hedge', 'kyle', 'gm', 'as', 'pairs', 'overfit', 'beta-suite'];
(async () => {
  const proxy = process.env.U ? (process.env.HTTPS_PROXY || process.env.https_proxy) : null;
  const b = await chromium.launch({ proxy: proxy ? { server: proxy } : undefined });
  const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 }, ignoreHTTPSErrors: true });
  const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  pg.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/401|Failed to load resource/.test(m.text())) errs.push(m.type() + ' ' + m.text().slice(0, 160)); });
  if (!process.env.U) { await pg.goto(U + '/lab?next=/research'); await pg.fill('input[name=username]', 'tester'); await pg.fill('input[name=password]', 'secret'); await Promise.all([pg.waitForNavigation(), pg.click('button')]); console.log('after sign-in at', new URL(pg.url()).pathname); }
  await pg.goto(U + '/research#emh', { waitUntil: 'load' });
  await pg.waitForSelector('.relpanel', { timeout: 60000 });
  const before = await pg.$$eval('.controls input[type=range]', s => s.map(x => x.dataset.k + '=' + x.value).join(' '));
  await pg.fill('.relpanel input[type=search]', 'Microsoft');
  await pg.waitForSelector('.relhits button[data-i]', { timeout: 60000 }); await pg.click('.relhits button[data-i]');
  const t0 = Date.now();
  await pg.waitForFunction(() => /priced rivals shown/.test(document.querySelector('.relstatus').textContent) || /unavailable|sign in/i.test(document.querySelector('.relstatus').textContent), undefined, { timeout: 240000 });
  console.log('[emh] loaded in', Date.now() - t0, 'ms |', (await pg.textContent('.relstatus')).slice(0, 260));
  console.log('   sliders before:', before, '| after:', await pg.$$eval('.controls input[type=range]', s => s.map(x => x.dataset.k + '=' + x.value).join(' ')));
  for (const id of SIMS) {
    await pg.goto(U + '/research#' + id, { waitUntil: 'load' }); await pg.waitForSelector('.relpanel', { timeout: 30000 });
    await pg.waitForFunction(() => /priced rivals shown/.test(document.querySelector('.relstatus')?.textContent || ''), undefined, { timeout: 120000 }).catch(() => {});
    await pg.waitForTimeout(700);
    const sl = await pg.$$eval('.controls input[type=range]', s => s.map(x => x.dataset.k + '=' + (+x.value).toFixed(3)).join(' '));
    const rows = await pg.$$eval('.reltable tbody tr', r => r.length);
    const clamp = (await pg.textContent('.relstatus')).match(/Clamped to slider ranges: ([^.]*)/);
    console.log(('[' + id + ']').padEnd(13), 'sliders', sl, '| table rows', rows, clamp ? '| clamped: ' + clamp[1] : '');
    if (['markowitz', 'capm', 'pairs', 'vasicek', 'beta-suite'].includes(id)) await (await pg.$('.grid2 > div:first-child')).screenshot({ path: S + '/relatlas-' + id + '.png' });
  }
  console.log('errors', errs.length); errs.slice(0, 12).forEach(e => console.log(e));
  await b.close();
})().catch(e => { console.error('FAILED', e.message); process.exit(1); });
