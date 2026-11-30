const { chromium } = require('playwright');
const S = '/tmp/claude-0/-home-user-Gapimder/d4a28678-38cc-566f-8da0-13b910397175/scratchpad';
const U = process.env.U || 'http://127.0.0.1:8790';
(async () => {
  const proxy = process.env.U ? (process.env.HTTPS_PROXY || process.env.https_proxy) : null;
  const b = await chromium.launch({ proxy: proxy ? { server: proxy } : undefined });
  const ctx = await b.newContext({ viewport: { width: 1400, height: 1100 }, ignoreHTTPSErrors: true, acceptDownloads: true });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  pg.on('console', m => { if (m.type() === 'error' && !/401|403|Failed to load resource/.test(m.text())) errs.push('CONSOLE ' + m.text()); });
  const t0 = Date.now();
  let r = await pg.goto(U + '/tools', { waitUntil: 'load' });
  console.log('[/tools] status', r.status(), 'title', await pg.title());
  if (!process.env.U) {
    // local harness: sign in through the lab form with next=/tools
    await pg.goto(U + '/lab?next=/tools');
    console.log('  signin form next =', await pg.getAttribute('input[name=next]', 'value'));
    await pg.fill('input[name=username]', 'tester'); await pg.fill('input[name=password]', 'secret');
    await Promise.all([pg.waitForNavigation(), pg.click('button')]);
    console.log('  after sign-in at', new URL(pg.url()).pathname);
  }
  console.log('  libraries:', await pg.evaluate(() => ({ d3: d3.version, techan: techan.version, plots: Object.keys(techan.plot).length, indicators: Object.keys(techan.indicator).length })));
  const count = sel => pg.$$eval(sel, n => n.length);
  const waitChart = async (label) => {
    await pg.waitForFunction(() => /Loaded in \d+ ms/.test(document.getElementById('status').textContent), undefined, { timeout: 180000 });
    await pg.waitForTimeout(300);
    const st = await pg.textContent('#status');
    console.log('[' + label + '] ' + st.slice(0, 200));
    console.log('   candles', await count('#chart path.candle'), '| ohlc', await count('#chart path.ohlc'), '| lines', await count('#chart path.line'), '| panels', await count('#chart g.panel'), '| crosshairs', await count('#chart g.crosshair'), '| svg height', await pg.getAttribute('#chart', 'height'));
  };
  // default: Microsoft search, candlestick daily 3Y with SMA20/50, volume, MACD, RSI
  await pg.waitForFunction(() => document.querySelectorAll('#results li[data-i]').length > 0, undefined, { timeout: 120000 });
  console.log('  search hits:', await count('#results li[data-i]'), '| first:', (await pg.textContent('#results li[data-i]')).slice(0, 80));
  await pg.click('#results li[data-i]');
  await waitChart('security daily');
  await pg.screenshot({ path: S + '/tools-security.png', clip: { x: 0, y: 0, width: 1400, height: 1100 } });
  // crosshair readout
  const chartBox = async () => { const el = await pg.$('#chart'); await el.scrollIntoViewIfNeeded(); await pg.waitForTimeout(100); return el.boundingBox(); };
  let box = await chartBox();
  await pg.mouse.move(box.x + 500, box.y + 150); await pg.mouse.move(box.x + 520, box.y + 160);
  console.log('  readout:', (await pg.textContent('#readout')).replace(/\n/g, ' | ').slice(0, 200));
  // every overlay and every panel on, OHLC plot, weekly bars
  for (const v of ['sma200', 'ema12', 'ema26', 'bollinger', 'ichimoku', 'vwap', 'atrstop']) await pg.check(`#overlays input[value=${v}]`);
  for (const v of ['atr', 'stochastic', 'williams', 'aroon', 'adx']) await pg.check(`#panels input[value=${v}]`);
  await pg.click('#plots [data-plot=ohlc]'); await pg.click('#periods [data-period=weekly]');
  await waitChart('security weekly, all overlays and panels, OHLC');
  console.log('   ichimoku', await count('#chart g.ichimoku path'), '| bollinger', await count('#chart g.bollinger path'), '| adx', await count('#chart g.panel.adx path.adx'), '| aroon', await count('#chart g.panel.aroon path.aroon'), '| stochastic', await count('#chart g.panel.stochastic path.stochastic'), '| volume', await count('#chart g.panel.volume path.volume'));
  await pg.screenshot({ path: S + '/tools-full.png', fullPage: true });
  // Heikin-Ashi + log scale + 10Y
  await pg.click('#plots [data-plot=heikinashi]'); await pg.check('#logscale'); await pg.click('#ranges [data-years="10"]');
  await waitChart('heikin-ashi log 10Y weekly');
  // zoom with wheel, then reset
  box = await chartBox();
  await pg.mouse.move(box.x + 600, box.y + 200); await pg.mouse.wheel(0, -600); await pg.waitForTimeout(300);
  const after = await pg.evaluate(() => document.querySelectorAll('#chart path.candle.body').length);
  await pg.click('#resetZoom'); await pg.waitForTimeout(200);
  console.log('  candles after wheel zoom', after, '| after reset', await count('#chart path.candle.body'));
  // drawings: trendline (two clicks), level (one click), buy and sell marks
  box = await chartBox();
  await pg.click('#drawTrend'); box = await chartBox(); await pg.mouse.click(box.x + 300, box.y + 200); await pg.mouse.click(box.x + 700, box.y + 120);
  await pg.click('#drawLevel'); box = await chartBox(); await pg.mouse.click(box.x + 500, box.y + 250);
  await pg.click('#drawBuy'); box = await chartBox(); await pg.mouse.click(box.x + 400, box.y + 300);
  await pg.click('#drawSell'); box = await chartBox(); await pg.mouse.click(box.x + 800, box.y + 100);
  await pg.waitForTimeout(300);
  console.log('  trendlines', await count('#chart g.trendline g.trendline'), '| levels', await count('#chart g.supstance g.supstance'), '| trade arrows', await count('#chart g.tradearrow path.tradearrow'));
  await (await pg.$('#chart')).screenshot({ path: S + '/tools-drawings.png' });
  // CSV export
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#exportCsv')]);
  const csv = require('fs').readFileSync(await dl.path(), 'utf8').split('\n');
  console.log('  csv', dl.suggestedFilename(), 'rows', csv.length - 1, '| header:', csv[0].slice(0, 160));
  // industry portfolios
  await pg.click('.tabs [data-kind=industry]');
  await pg.waitForFunction(() => document.querySelectorAll('#sic option').length > 0, undefined, { timeout: 180000 });
  await waitChart('industry daily (close only)');
  await pg.click('#periods [data-period=daily]'); await pg.waitForTimeout(400);
  console.log('   daily: plot buttons disabled:', await pg.$$eval('#plots button', b => b.filter(x => x.disabled).map(x => x.dataset.plot).join(',')), '| close lines', await count('#chart g.close path.line'), '| candles', await count('#chart path.candle'));
  await pg.click('#periods [data-period=monthly]');
  await pg.click('#plots [data-plot=candlestick]');
  await waitChart('industry monthly candles');
  await pg.screenshot({ path: S + '/tools-industry.png', clip: { x: 0, y: 0, width: 1400, height: 1100 } });
  // indices
  await pg.click('.tabs [data-kind=index]');
  await pg.waitForFunction(() => document.querySelectorAll('#idx option').length > 0, undefined, { timeout: 120000 });
  await waitChart('index monthly');
  await pg.click('#periods [data-period=quarterly]'); await pg.click('#plots [data-plot=candlestick]'); await pg.waitForTimeout(400);
  console.log('   quarterly candles', await count('#chart path.candle'), '| volume panel present', await count('#chart g.panel.volume'));
  await (await pg.$('#chart')).screenshot({ path: S + '/tools-index.png' });
  // phone
  const ph = await ctx.newPage(); await ph.setViewportSize({ width: 400, height: 800 });
  await ph.goto(U + '/tools'); await ph.waitForFunction(() => document.querySelectorAll('#results li[data-i]').length > 0, undefined, { timeout: 120000 });
  await ph.click('#results li[data-i]'); await ph.waitForFunction(() => /Loaded in/.test(document.getElementById('status').textContent), undefined, { timeout: 120000 }); await ph.waitForTimeout(400);
  console.log('  phone overflow', await ph.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), '| svg width', await ph.getAttribute('#chart', 'width'));
  await ph.screenshot({ path: S + '/tools-phone.png' });
  await pg.evaluate(() => window.trackFlush && window.trackFlush()); await pg.waitForTimeout(500);
  console.log('total', Date.now() - t0, 'ms | errors', errs.length); errs.forEach(e => console.log(e));
  await b.close();
})().catch(e => { console.error('FAILED', e.message); process.exit(1); });
