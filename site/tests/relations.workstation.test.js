const { chromium } = require('playwright');
const S = '/tmp/claude-0/-home-user-Gapimder/d4a28678-38cc-566f-8da0-13b910397175/scratchpad';
const U = 'http://127.0.0.1:8771';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 } });
  const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', e => errs.push('PAGEERROR ' + e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 200)); });
  const count = s => pg.$$eval(s, n => n.length);
  const texts = s => pg.$$eval(s, n => n.map(x => x.textContent.replace(/\s+/g, ' ').trim().slice(0, 110)));
  // 1. statement forecasts: firm, industry, economy
  await pg.goto(U + '/forecast/', { waitUntil: 'load' });
  await pg.waitForFunction(() => document.querySelector('.relations.forecast'), undefined, { timeout: 120000 });
  console.log('[forecast firm] sections', await count('.relations.forecast'), '| tables', await count('.relations.forecast table'), '| charts', await count('.relations.forecast figure.viz'), '| first notes:', (await texts('.relations.forecast .relations-note')).slice(0, 2).join(' || '));
  await pg.fill('#rival_shock', '4'); await pg.fill('#shock', '-5'); await pg.click('#controls button');
  await pg.waitForFunction(() => /Competitor shock 4%/.test(document.querySelector('.relations.forecast')?.textContent || ''), undefined, { timeout: 60000 });
  console.log('   rows:', (await texts('.relations.forecast table:first-of-type tbody tr')).slice(0, 3).join(' || '));
  await pg.screenshot({ path: S + '/rel-forecast.png', fullPage: true });
  await pg.selectOption('#level', 'industry'); await pg.waitForTimeout(300);
  const sics = await pg.$$eval('#sic option', o => o.map(x => x.value)); await pg.selectOption('#sic', sics.includes('3711') ? '3711' : sics[0]);
  await pg.click('#controls button'); await pg.waitForFunction(() => /industry cohort|Industry forecast/.test(document.getElementById('result').textContent) && document.querySelector('.relations.forecast'), undefined, { timeout: 60000 });
  await pg.waitForTimeout(500);
  console.log('[forecast industry] tables', await count('.relations.forecast table'), '| induced column:', (await texts('.relations.forecast th')).filter(t => /Induced/.test(t)).join(''));
  await pg.selectOption('#level', 'economy'); await pg.click('#controls button');
  await pg.waitForFunction(() => /Output multiplier/.test(document.querySelector('.relations.forecast')?.textContent || ''), undefined, { timeout: 90000 });
  console.log('[forecast economy] sector rows', await count('.relations.forecast tbody tr'));
  // 2. technical page: trade simulation, validation, CGE pilot
  await pg.goto(U + '/technical/?q=MSFT', { waitUntil: 'load' });
  await pg.waitForSelector('#prices figure.viz.bars', { timeout: 120000 });
  await pg.click('#tradeform button'); await pg.waitForFunction(() => document.querySelector('#trade-relations .relations'), undefined, { timeout: 120000 });
  console.log('[trade] tables', await count('#trade-relations table'), '| rows:', (await texts('#trade-relations table:first-of-type tbody tr')).slice(0, 3).join(' || '));
  console.log('   baskets:', (await texts('#trade-relations .relations-table:nth-of-type(2) tbody tr')).slice(0, 4).join(' || '));
  await pg.click('#mlform button'); await pg.waitForFunction(() => document.querySelector('#ml-relations .relations'), undefined, { timeout: 120000 });
  console.log('[validation] rows:', (await texts('#ml-relations tbody tr')).join(' || '));
  await pg.waitForFunction(() => document.querySelector('#cge-firms .relations'), undefined, { timeout: 60000 }).catch(() => {});
  console.log('[cge pilot] headings:', (await texts('#cge-firms h4')).slice(0, 4).join(' || '));
  await pg.screenshot({ path: S + '/rel-technical.png', fullPage: true });
  // 3. investment workspace portfolio analyses
  await pg.goto(U + '/investments/#manage', { waitUntil: 'load' });
  await pg.evaluate(() => { const book = { name: 'Software and hardware', currency: 'USD', cash: 0, rows: [{ symbol: 'MSFT', shares: 10 }, { symbol: 'ORCL', shares: 20 }, { symbol: 'AAPL', shares: 15 }, { symbol: 'F', shares: 200 }] }; localStorage.setItem('gaap-portfolio-book', JSON.stringify(book)); });
  const keys = await pg.evaluate(() => Object.keys(localStorage)); console.log('storage keys', keys.join(','));
  for (const view of ['simulation', 'stress', 'backtest', 'performance']) {
    await pg.goto(U + '/investments/#' + view, { waitUntil: 'load' }); await pg.waitForTimeout(800);
    const run = await pg.$('button:has-text("Run analysis")'); if (run) await run.click();
    const ok = await pg.waitForFunction(() => document.querySelector('.relations.portfolio') || /unavailable/.test(document.querySelector('.relations-host')?.textContent || ''), undefined, { timeout: 120000 }).then(() => true).catch(() => false);
    console.log('[portfolio ' + view + '] panel', ok, '| tables', await count('.relations.portfolio table'), '| charts', await count('.relations.portfolio figure.viz'), '| status:', (await pg.textContent('#status')).slice(0, 90), '| host:', (await texts('.relations-host > p')).join(' '));
    if (view === 'simulation') await pg.screenshot({ path: S + '/rel-portfolio.png', fullPage: true });
  }
  console.log('errors', errs.length); errs.slice(0, 15).forEach(e => console.log(e));
  await b.close();
})().catch(e => { console.error('FAILED', e.message); process.exit(1); });
