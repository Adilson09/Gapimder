const { chromium } = require('playwright');
const S = '/tmp/claude-0/-home-user-Gapimder/d4a28678-38cc-566f-8da0-13b910397175/scratchpad';
const U = 'http://127.0.0.1:8771';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 } }); const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push('PAGEERROR ' + e.message + ' @ ' + (e.stack || '').split('\n')[1])); pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 200)); });
  const count = s => pg.$$eval(s, n => n.length);
  const t0 = Date.now();
  // 1. company research handoff (date line chart through TechanJS)
  await pg.goto(U + '/investments/?company=012141#issuer', { waitUntil: 'load' });
  console.log('libs', await pg.evaluate(() => ({ d3v4: window.d3v4 && d3v4.version, d3: window.d3 && d3.version, techan: window.techan && techan.version })));
  await pg.waitForSelector('figure.viz.techan', { timeout: 240000 });
  await pg.waitForTimeout(500);
  console.log('[company] figures', await count('figure.viz.techan'), '| techan line groups', await count('figure.viz.techan g.line path.line'), '| crosshair rects', await count('figure.viz.techan g.crosshair rect'), '| title:', await pg.textContent('#title'));
  const fig = await pg.$('figure.viz.techan svg'); await fig.scrollIntoViewIfNeeded(); let box = await fig.boundingBox();
  await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await pg.mouse.move(box.x + box.width / 2 + 10, box.y + box.height / 2); await pg.waitForTimeout(200);
  console.log('   readout:', (await pg.textContent('figure.viz.techan .reading')).slice(0, 120));
  await pg.mouse.wheel(0, -400); await pg.waitForTimeout(300); console.log('   after zoom readout/ticks:', await count('figure.viz.techan g.x.axis .tick'));
  await fig.focus(); await pg.keyboard.press('ArrowLeft'); await pg.waitForTimeout(100); console.log('   keyboard readout:', (await pg.textContent('figure.viz.techan .reading')).slice(0, 80));
  await pg.screenshot({ path: S + '/inv-company.png', clip: { x: 0, y: 0, width: 1400, height: 1000 } });
  // 2. technical study tool: candlestick bars with indicators + TA-Lib study line
  await pg.goto(U + '/investments/#study:RelativeStrengthIndex', { waitUntil: 'load' });
  await pg.waitForSelector('figure.viz.bars', { timeout: 300000 }); await pg.waitForTimeout(800);
  console.log('[study] bars figure', await count('figure.viz.bars'), '| candles', await count('figure.viz.bars path.candle'), '| panels', await count('figure.viz.bars g.panel'), '| study figures', await count('figure.viz.techan:not(.bars)'), '| status:', (await pg.textContent('#status')).slice(0, 120));
  await pg.check('figure.viz.bars input[value=bollinger]'); await pg.check('figure.viz.bars input[value=adx]'); await pg.click('figure.viz.bars button[data-plot=ohlc]'); await pg.waitForTimeout(400);
  console.log('   after toggles: ohlc', await count('figure.viz.bars path.ohlc'), '| bollinger', await count('figure.viz.bars g.bollinger path'), '| adx panel', await count('figure.viz.bars g.panel.adx path.adx'));
  const sv = await pg.$('figure.viz.bars svg'); await sv.scrollIntoViewIfNeeded(); box = await sv.boundingBox();
  await pg.mouse.move(box.x + 500, box.y + 150); await pg.mouse.move(box.x + 520, box.y + 160); await pg.waitForTimeout(200);
  console.log('   readout:', (await pg.textContent('figure.viz.bars .reading')).replace(/\n/g, ' | ').slice(0, 160));
  await pg.click('figure.viz.bars button:has-text("Trendline")'); box = await sv.boundingBox(); await pg.mouse.click(box.x + 300, box.y + 200); await pg.mouse.click(box.x + 700, box.y + 120); await pg.waitForTimeout(300);
  console.log('   trendlines', await count('figure.viz.bars g.trendline g.trendline'));
  await pg.screenshot({ path: S + '/inv-study.png', fullPage: true });
  // 3. workspace overview (compact index chart) and the geographic map (d3 v3 must still work)
  await pg.goto(U + '/investments/#home', { waitUntil: 'load' }); await pg.waitForTimeout(4000);
  console.log('[home] mini charts', await count('figure.mini-viz.techan'), '| any figure', await count('figure.viz'));
  await pg.goto(U + '/investments/#map', { waitUntil: 'load' }); await pg.waitForTimeout(6000);
  console.log('[map] svg.chart paths', await count('svg.chart path'));
  await pg.screenshot({ path: S + '/inv-home.png', clip: { x: 0, y: 0, width: 1400, height: 1000 } });
  // 4. equity charts page
  await pg.goto(U + '/technical/?q=MSFT&study=MovingAverageConvergenceDivergence', { waitUntil: 'load' });
  await pg.waitForSelector('#prices figure.viz.bars', { timeout: 300000 }); await pg.waitForTimeout(800);
  console.log('[technical] candles', await count('#prices path.candle'), '| indicator lines', await count('#indicator g.line path.line'), '| legend:', (await pg.textContent('#legend')).slice(0, 80), '| basis:', (await pg.textContent('#basis')).slice(0, 100));
  await pg.waitForFunction(() => document.querySelectorAll('#stat-chart figure').length > 0, undefined, { timeout: 60000 }).catch(() => {});
  console.log('   observatory chart figures', await count('#stat-chart figure'), '| globe paths', await count('#earth path'));
  await pg.screenshot({ path: S + '/inv-technical.png', fullPage: true });
  console.log('total', Date.now() - t0, 'ms | errors', errs.length); errs.slice(0, 12).forEach(e => console.log(e));
  await b.close();
})().catch(e => { console.error('FAILED', e.message); process.exit(1); });
