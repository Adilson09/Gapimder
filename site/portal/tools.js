/* GAAPMinder Investment Tools. Every chart is drawn with TechanJS 0.8.0 (Andre Dumas) on D3 v4.
   Data: /securities (catalogue search), /prices (Compustat daily OHLCV per security), /industries (SIC portfolios),
   /index-catalog and /index-series (monthly index closes). All licensed data is served only to signed-in users. */
(function () {
'use strict';
const $ = (s) => document.querySelector(s);
const track = (e, p) => { try { window.track && window.track(e, p); } catch (err) {} };
const fmtN = d3.format(',.2f'), fmtV = d3.format(',.0f'), fmtD = d3.timeFormat('%Y-%m-%d'), fmtP = d3.format('+.2%');

const state = {
  kind: 'security', period: 'daily', years: 3, plot: 'candlestick', adjusted: true, log: false,
  raw: null,           // { name, bars:[{date,open,high,low,close,volume,ajex,trf,closeOnly}], closeOnly, volumeLabel, currency }
  bars: [],            // aggregated bars at the chosen period, full history
  view: [],            // bars within the chosen range (indicators are computed on the full history then sliced)
  overlays: new Set(['sma20', 'sma50']), panels: new Set(['volume', 'macd', 'rsi']),
  drawMode: null, trendlines: [], levels: [], trades: [], pendingTrend: null,
  zoomTransform: null,
};
const PARAMS = { sma20: 20, sma50: 50, sma200: 200, ema12: 12, ema26: 26 };

// ---------- instrument pickers ----------
let searchSerial = 0, searchTimer = null;
$('#q').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(search, 220); });
async function search() {
  const q = $('#q').value.trim(); const n = ++searchSerial;
  if (q.length < 2) { $('#results').innerHTML = ''; return; }
  const r = await fetch('/securities?q=' + encodeURIComponent(q) + '&limit=40');
  if (n !== searchSerial) return;
  if (r.status === 401) { $('#results').innerHTML = '<li><a href="/tools">Sign in to search covered securities</a></li>'; return; }
  const rows = await r.json();
  track('tools_search', { q: q.slice(0, 40), hits: rows.length });
  $('#results').innerHTML = rows.map((s, i) => `<li role="option" data-i="${i}" aria-selected="false"><span><b>${esc(s.conm)}</b> <small>${esc(s.tic || '')} · ${esc(s.cur || '')}${s.fic ? ' · ' + esc(s.fic) : ''}${s.sic ? ' · SIC ' + esc(s.sic) : ''}</small></span><small>${s.first_date.slice(0, 4)}–${s.last_date.slice(0, 4)} · ${fmtV(s.n)} days · GVKEY ${s.gvkey}${s.iid !== '01' ? ' / ' + esc(s.iid) : ''}</small></li>`).join('') || '<li><small>No covered security matches.</small></li>';
  $('#results').querySelectorAll('li[data-i]').forEach(li => li.onclick = () => {
    $('#results').querySelectorAll('li').forEach(x => x.setAttribute('aria-selected', 'false')); li.setAttribute('aria-selected', 'true');
    loadSecurity(rows[+li.dataset.i]);
  });
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

document.querySelectorAll('.tabs [data-kind]').forEach(b => b.onclick = () => {
  document.querySelectorAll('.tabs [data-kind]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
  state.kind = b.dataset.kind;
  $('#pickSecurity').hidden = state.kind !== 'security'; $('#pickIndustry').hidden = state.kind !== 'industry'; $('#pickIndex').hidden = state.kind !== 'index';
  if (state.kind === 'industry' && !$('#sic').options.length) loadIndustryCatalogue();
  if (state.kind === 'index' && !$('#idx').options.length) loadIndexCatalogue();
  track('tools_kind', { kind: state.kind });
});

async function loadIndustryCatalogue() {
  $('#sicNote').textContent = 'Loading the industry catalogue…';
  const r = await fetch('/industries?freq=daily');
  if (r.status === 401) { $('#sicNote').innerHTML = '<a href="/tools">Sign in</a> to load SIC industry portfolios.'; return; }
  if (!r.ok) { $('#sicNote').textContent = 'Industry portfolios are not available right now.'; return; }
  const cat = await r.json();
  for (const i of cat.industries) $('#sic').add(new Option(`SIC ${i.sic} · ${i.name} (${i.firms} firms, ${i.first.slice(0, 4)}–${i.last.slice(0, 4)})`, i.sic));
  $('#sicNote').textContent = `${cat.industries.length} industries with daily portfolio returns. ${cat.method || ''}`;
  $('#sic').onchange = () => loadIndustry($('#sic').value, $('#sic').selectedOptions[0].textContent);
  if (cat.industries.some(i => i.sic === '7372')) $('#sic').value = '7372';
  $('#sic').onchange();
}
async function loadIndexCatalogue() {
  const r = await fetch('/index-catalog');
  if (r.status === 401) { status('Sign in to load index histories.', true); return; }
  const rows = await r.json();
  for (const i of rows.sort((a, b) => a.name.localeCompare(b.name))) $('#idx').add(new Option(i.name + ' · ' + i.ticker, i.id));
  $('#idx').onchange = () => loadIndex($('#idx').value, $('#idx').selectedOptions[0].textContent);
  $('#idx').onchange();
}

// ---------- loaders ----------
function status(text, bad) { const s = $('#status'); s.textContent = text; if (bad) s.dataset.bad = '1'; else delete s.dataset.bad; }

async function loadSecurity(s) {
  const t0 = performance.now(); status(`Loading ${s.conm}…`);
  const r = await fetch(`/prices?gvkey=${encodeURIComponent(s.gvkey)}&iid=${encodeURIComponent(s.iid)}`);
  if (r.status === 401) { status('Sign in to load security prices.', true); return; }
  if (!r.ok) { status('Prices could not be loaded: ' + (await r.text()).slice(0, 160), true); return; }
  const d = await r.json();
  let missingOHL = 0, missingOpen = 0, prev = null;
  const bars = d.rows.map(row => {
    const [date, o, h, l, c, v, ajex, trf] = row; const miss = h == null || l == null; if (miss) missingOHL++; if (o == null) missingOpen++;
    const open = o != null ? o : prev != null ? prev : c; prev = c;   // an absent open is carried from the previous close
    const high = h != null ? h : Math.max(open, c), low = l != null ? l : Math.min(open, c);
    return { date: new Date(date + 'T00:00:00Z'), open, high: Math.max(high, open, c), low: Math.min(low, open, c), close: c, volume: v == null ? 0 : v, ajex: ajex == null ? 1 : ajex, trf: trf, closeOnly: miss };
  });
  state.raw = { name: `${d.conm} (${d.tic || 'no ticker'}, GVKEY ${d.gvkey}/${d.iid})`, bars, closeOnly: missingOHL > bars.length * 0.5, volumeLabel: 'Volume (shares)', currency: d.cur, source: 'Compustat daily security prices (WRDS)', kindLabel: 'security', id: d.gvkey + '/' + d.iid, missingOHL };
  if (state.period === 'quarterly') setPeriod('daily');
  rebuild();
  status(`${state.raw.name}: ${fmtV(bars.length)} trading days from ${fmtD(bars[0].date)} to ${fmtD(bars[bars.length - 1].date)} in ${d.cur || 'local currency'}${missingOHL ? `; ${fmtV(missingOHL)} days carry a close only` : ''}${missingOpen > missingOHL ? `; ${fmtV(missingOpen - missingOHL)} early days have no open, so the previous close is used` : ''}. Loaded in ${Math.round(performance.now() - t0)} ms.`);
  track('tools_load', { kind: 'security', id: state.raw.id, bars: bars.length, ms: Math.round(performance.now() - t0) });
}

async function loadIndustry(sic, label) {
  const t0 = performance.now(); status(`Loading SIC ${sic}…`);
  const r = await fetch(`/industries?freq=daily&sic=${encodeURIComponent(sic)}`);
  if (r.status === 401) { status('Sign in to load industry portfolios.', true); return; }
  if (!r.ok) { status('The portfolio could not be loaded.', true); return; }
  const d = await r.json(); let level = 100;
  const bars = d.dates.map((date, i) => { level *= 1 + d.values[i] / 100; return { date: new Date(date + 'T00:00:00Z'), open: level, high: level, low: level, close: level, volume: d.firms[i], closeOnly: true }; });
  state.raw = { name: `SIC ${d.sic} ${d.name} portfolio (${d.firms_total} firms)`, bars, closeOnly: true, volumeLabel: 'Firms in portfolio', currency: d.currency, source: d.source, kindLabel: 'industry', id: d.sic };
  if (state.period === 'quarterly') setPeriod('daily');
  rebuild();
  status(`${state.raw.name}: ${fmtV(bars.length)} daily levels, rebased to 100 at ${fmtD(bars[0].date)}. Daily bars carry a close only; weekly or coarser bars carry open, high and low. Loaded in ${Math.round(performance.now() - t0)} ms.`);
  track('tools_load', { kind: 'industry', id: sic, bars: bars.length, ms: Math.round(performance.now() - t0) });
}

async function loadIndex(id, label) {
  const t0 = performance.now(); status(`Loading ${label}…`);
  const r = await fetch('/index-series/' + encodeURIComponent(id));
  if (r.status === 401) { status('Sign in to load index histories.', true); return; }
  if (!r.ok) { status('The index history could not be loaded.', true); return; }
  const pts = await r.json();
  const bars = pts.map(p => ({ date: new Date(p[0] + 'T00:00:00Z'), open: p[1], high: p[1], low: p[1], close: p[1], volume: 0, closeOnly: true }));
  state.raw = { name: label, bars, closeOnly: true, volumeLabel: null, currency: '', source: 'Compustat index extract', kindLabel: 'index', id };
  if (state.period === 'daily' || state.period === 'weekly') setPeriod('monthly');
  rebuild();
  status(`${label}: ${fmtV(bars.length)} monthly closes from ${fmtD(bars[0].date)} to ${fmtD(bars[bars.length - 1].date)}. Monthly bars carry a close only; quarterly bars carry open, high and low. Loaded in ${Math.round(performance.now() - t0)} ms.`);
  track('tools_load', { kind: 'index', id, bars: bars.length, ms: Math.round(performance.now() - t0) });
}

// ---------- adjustment and aggregation ----------
function adjust(bars) {
  if (!state.adjusted || state.raw.kindLabel !== 'security') return bars.map(b => Object.assign({}, b));
  const last = bars[bars.length - 1]; const haveTrf = last.trf != null && last.trf > 0;
  return bars.map(b => {
    const price = last.ajex / b.ajex * (haveTrf && b.trf != null && b.trf > 0 ? b.trf / last.trf : 1);
    const vol = b.ajex / last.ajex;
    return { date: b.date, open: b.open * price, high: b.high * price, low: b.low * price, close: b.close * price, volume: b.volume * vol, closeOnly: b.closeOnly };
  });
}
const periodKey = { daily: d => d.date.getTime(), weekly: d => d3.utcMonday.floor(d.date).getTime(), monthly: d => d3.utcMonth.floor(d.date).getTime(), quarterly: d => Date.UTC(d.date.getUTCFullYear(), Math.floor(d.date.getUTCMonth() / 3) * 3, 1) };
function aggregate(bars, period) {
  if (period === 'daily' || (state.raw.kindLabel === 'index' && period === 'monthly')) return bars;
  const key = periodKey[period]; const out = []; let cur = null, k = null;
  for (const b of bars) {
    const kk = key(b);
    if (kk !== k) { k = kk; cur = { date: b.date, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume, n: 1, closeOnly: false }; out.push(cur); }
    else { cur.date = b.date; cur.high = Math.max(cur.high, b.high); cur.low = Math.min(cur.low, b.low); cur.close = b.close; cur.volume += b.volume; cur.n++; }
  }
  if (state.raw.kindLabel === 'industry') out.forEach(b => b.volume = Math.round(b.volume / b.n));
  return out;
}
function rebuild() {
  if (!state.raw) return;
  state.bars = aggregate(adjust(state.raw.bars), state.period);
  const closeOnly = state.raw.closeOnly && (state.period === 'daily' || (state.raw.kindLabel === 'index' && state.period === 'monthly'));
  document.querySelectorAll('#plots [data-plot]').forEach(b => { b.disabled = closeOnly && b.dataset.plot !== 'close'; });
  if (closeOnly && state.plot !== 'close') setPlot('close', true);
  const last = state.bars[state.bars.length - 1].date;
  state.view = state.years ? state.bars.filter(b => b.date >= new Date(Date.UTC(last.getUTCFullYear() - state.years, last.getUTCMonth(), last.getUTCDate()))) : state.bars;
  state.zoomTransform = null; state.trendlines = []; state.levels = []; state.trades = []; state.pendingTrend = null;
  draw();
}

// ---------- controls ----------
function pressGroup(sel, attr, value) { document.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', b.dataset[attr] === String(value) ? 'true' : 'false')); }
function setPeriod(p) { state.period = p; pressGroup('#periods [data-period]', 'period', p); }
function setPlot(p, auto) { state.plot = p; pressGroup('#plots [data-plot]', 'plot', p); if (!auto) track('tools_plot', { plot: p }); }
document.querySelectorAll('#periods [data-period]').forEach(b => b.onclick = () => { setPeriod(b.dataset.period); track('tools_period', { period: b.dataset.period }); rebuild(); });
document.querySelectorAll('#ranges [data-years]').forEach(b => b.onclick = () => { state.years = +b.dataset.years; pressGroup('#ranges [data-years]', 'years', state.years); track('tools_range', { years: state.years }); rebuild(); });
document.querySelectorAll('#plots [data-plot]').forEach(b => b.onclick = () => { setPlot(b.dataset.plot); draw(); });
$('#adjusted').onchange = () => { state.adjusted = $('#adjusted').checked; track('tools_adjusted', { on: state.adjusted }); rebuild(); };
$('#logscale').onchange = () => { state.log = $('#logscale').checked; track('tools_log', { on: state.log }); draw(); };
$('#overlays').addEventListener('change', e => { if (e.target.checked) state.overlays.add(e.target.value); else state.overlays.delete(e.target.value); track('tools_overlay', { name: e.target.value, on: e.target.checked }); draw(); });
$('#panels').addEventListener('change', e => { if (e.target.checked) state.panels.add(e.target.value); else state.panels.delete(e.target.value); track('tools_panel', { name: e.target.value, on: e.target.checked }); draw(); });
const drawButtons = { drawTrend: 'trendline', drawLevel: 'level', drawBuy: 'buy', drawSell: 'sell' };
for (const [id, mode] of Object.entries(drawButtons)) $('#' + id).onclick = () => {
  state.drawMode = state.drawMode === mode ? null : mode; state.pendingTrend = null;
  for (const [i2, m2] of Object.entries(drawButtons)) $('#' + i2).setAttribute('aria-pressed', state.drawMode === m2 ? 'true' : 'false');
  track('tools_drawmode', { mode: state.drawMode || 'off' }); draw();
};
$('#clearDraw').onclick = () => { state.trendlines = []; state.levels = []; state.trades = []; state.pendingTrend = null; track('tools_clear', {}); draw(); };
$('#resetZoom').onclick = () => { state.zoomTransform = null; track('tools_zoom', { reset: true }); draw(); };
$('#exportCsv').onclick = exportCsv;
let resizeTimer; addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(draw, 150); });

// ---------- chart ----------
let computed = {};
function compute(bars) {
  const ind = techan.indicator; const out = {};
  for (const k of state.overlays) {
    if (k.startsWith('sma')) out[k] = ind.sma().period(PARAMS[k])(bars);
    else if (k.startsWith('ema')) out[k] = ind.ema().period(PARAMS[k])(bars);
    else if (k === 'bollinger') out[k] = ind.bollinger()(bars);
    else if (k === 'ichimoku') out[k] = ind.ichimoku()(bars);
    else if (k === 'vwap') { if (state.raw.kindLabel === 'security') out[k] = ind.vwap()(bars); }   // needs traded volume
    else if (k === 'atrstop') out[k] = ind.atrtrailingstop()(bars);
  }
  for (const k of state.panels) {
    if (k === 'macd') out[k] = ind.macd()(bars);
    else if (k === 'rsi') out[k] = ind.rsi()(bars);
    else if (k === 'atr') out[k] = ind.atr()(bars);
    else if (k === 'stochastic') out[k] = ind.stochastic()(bars);
    else if (k === 'williams') out[k] = ind.williams()(bars);
    else if (k === 'aroon') out[k] = ind.aroon()(bars);
    else if (k === 'adx') out[k] = ind.adx()(bars);
  }
  if (state.plot === 'heikinashi') out.heikinashi = ind.heikinashi()(bars);
  return out;
}
const since = (rows, from) => rows.filter(r => r.date >= from);

function draw() {
  const svgEl = $('#chart'); const wrap = $('#chartWrap');
  if (!state.view.length) return;
  const full = compute(state.bars); const from = state.view[0].date; computed = {};
  for (const k in full) computed[k] = since(full[k], from);
  if (state.log) {   // a logarithmic axis cannot place bands or stops at or below zero
    if (computed.bollinger) computed.bollinger = computed.bollinger.filter(r => r.lowerBand > 0);
    if (computed.atrstop) computed.atrstop = computed.atrstop.filter(r => r.up > 0 && r.down > 0);
  }
  const data = state.plot === 'heikinashi' ? computed.heikinashi : state.view;
  const hasVolume = !!state.raw.volumeLabel; const panels = [...state.panels].filter(p => p !== 'volume' || hasVolume);
  const vwapBox = document.querySelector('#overlays input[value=vwap]'); vwapBox.disabled = state.raw.kindLabel !== 'security'; vwapBox.parentNode.title = vwapBox.disabled ? 'VWAP needs traded volume, which only securities carry' : '';
  document.querySelector('#panels input[value=volume]').disabled = !hasVolume;
  const margin = { top: 16, right: 64, bottom: 28, left: 56 };
  const width = Math.max(320, wrap.clientWidth) - margin.left - margin.right;
  const mainH = Math.min(440, Math.max(260, Math.round(width * 0.42))), panelH = 110, gap = 36;
  const height = mainH + panels.length * (panelH + gap);
  svgEl.setAttribute('height', height + margin.top + margin.bottom); svgEl.setAttribute('width', width + margin.left + margin.right);
  const svg = d3.select(svgEl); svg.selectAll('*').remove();
  const defs = svg.append('defs'); defs.append('clipPath').attr('id', 'clipMain').append('rect').attr('width', width).attr('height', mainH);
  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  // scales: TechanJS financetime on x with its zoomable companion, linear or log on y
  const x = techan.scale.financetime().range([0, width]);
  x.domain(data.map(d => d.date));
  const zoomableInit = x.zoomable().clamp(false).copy();
  if (state.zoomTransform) x.zoomable().domain(state.zoomTransform.rescaleX(zoomableInit).domain());
  const y = (state.log ? d3.scaleLog() : d3.scaleLinear()).range([mainH, 0]);
  const yVolume = d3.scaleLinear().range([mainH, mainH * 0.72]);
  const xAxis = d3.axisBottom(x), yAxis = d3.axisLeft(y).ticks(8, state.log ? ',.4s' : undefined), yAxisRight = d3.axisRight(y).ticks(8, state.log ? ',.4s' : undefined);

  // plots
  const plots = techan.plot;
  const price = { candlestick: plots.candlestick, ohlc: plots.ohlc, heikinashi: plots.heikinashi, close: plots.close }[state.plot]().xScale(x).yScale(y);
  const accessor = price.accessor();
  const volumeInMain = hasVolume && !state.panels.has('volume');
  const overlayPlots = {};
  for (const k of state.overlays) {
    if (!computed[k]) continue;
    if (k.startsWith('sma')) overlayPlots[k] = plots.sma().xScale(x).yScale(y);
    else if (k.startsWith('ema')) overlayPlots[k] = plots.ema().xScale(x).yScale(y);
    else if (k === 'bollinger') overlayPlots[k] = plots.bollinger().xScale(x).yScale(y);
    else if (k === 'ichimoku') overlayPlots[k] = plots.ichimoku().xScale(x).yScale(y);
    else if (k === 'vwap') overlayPlots[k] = plots.vwap().xScale(x).yScale(y);
    else if (k === 'atrstop') overlayPlots[k] = plots.atrtrailingstop().xScale(x).yScale(y);
  }
  const trendline = plots.trendline().xScale(x).yScale(y).on('drag', d => draw()).on('dragend', () => track('tools_trendline_drag', {}));
  const supstance = plots.supstance().xScale(x).yScale(y).on('drag', d => draw()).on('dragend', () => track('tools_level_drag', {}));
  const tradearrow = plots.tradearrow().xScale(x).yScale(y).orient(d => d.type === 'buy' ? 'up' : 'down').on('mouseenter', d => readout(`${d.type === 'buy' ? 'Buy' : 'Sell'} mark ${fmtD(d.date)} at ${fmtN(d.price)}`)).on('mouseout', () => readout(''));
  const ohlcAnnotation = plots.axisannotation().axis(yAxis).orient('left').format(state.log ? d3.format(',.2f') : fmtN);
  const timeAnnotation = plots.axisannotation().axis(xAxis).orient('bottom').format(fmtD).width(78).translate([0, mainH]);
  const crosshair = plots.crosshair().xScale(x).yScale(y).xAnnotation(timeAnnotation).yAnnotation([ohlcAnnotation, plots.axisannotation().axis(yAxisRight).orient('right').format(fmtN).translate([width, 0])]).on('move', onMove).on('out', () => readout(''));

  const main = g.append('g').attr('class', 'main');
  main.append('g').attr('class', 'grid').call(d3.axisLeft(y).ticks(8).tickSize(-width).tickFormat(''));
  main.append('g').attr('class', 'x axis').attr('transform', `translate(0,${mainH})`);
  main.append('g').attr('class', 'y axis');
  main.append('g').attr('class', 'y axis right').attr('transform', `translate(${width},0)`);
  const clipped = main.append('g').attr('clip-path', 'url(#clipMain)');
  if (volumeInMain) clipped.append('g').attr('class', 'volume');
  clipped.append('g').attr('class', state.plot === 'close' ? 'close' : state.plot);
  const olist = Object.keys(overlayPlots).map((k, i) => ({ k, cls: k.startsWith('sma') ? `sma s${['sma20', 'sma50', 'sma200'].indexOf(k)}` : k.startsWith('ema') ? `ema e${['ema12', 'ema26'].indexOf(k)}` : k === 'atrstop' ? 'atrtrailingstop' : k }));
  for (const o of olist) clipped.append('g').attr('class', 'indicator ' + o.cls);
  clipped.append('g').attr('class', 'supstance'); clipped.append('g').attr('class', 'trendline'); clipped.append('g').attr('class', 'tradearrow');
  main.append('text').attr('class', 'title').attr('x', 6).attr('y', 14).text(`${state.raw.name} · ${state.period} ${state.plot === 'heikinashi' ? 'Heikin-Ashi' : state.plot} bars${state.adjusted && state.raw.kindLabel === 'security' ? ' · adjusted' : ''}${state.log ? ' · log' : ''}`);
  main.append('g').attr('class', 'crosshair');

  // indicator panels
  const panelDefs = {
    volume: { title: state.raw.volumeLabel, plot: () => plots.volume().accessor(accessor), scale: (d, sc) => sc.domain(techan.scale.plot.volume(d, accessor.v).domain()), data: () => data },
    macd: { title: 'MACD 12, 26, 9', plot: () => plots.macd(), scale: (d, sc) => sc.domain(techan.scale.plot.macd(d).domain()) },
    rsi: { title: 'RSI 14', plot: () => plots.rsi(), scale: (d, sc) => sc.domain(techan.scale.plot.rsi(d).domain()) },
    atr: { title: 'ATR 14', plot: () => plots.atr(), scale: (d, sc) => sc.domain(techan.scale.plot.atr(d).domain()) },
    stochastic: { title: 'Stochastic 14, 3', plot: () => plots.stochastic(), scale: (d, sc) => sc.domain(techan.scale.plot.stochastic(d).domain()) },
    williams: { title: 'Williams %R 14', plot: () => plots.williams(), scale: (d, sc) => sc.domain(techan.scale.plot.williams(d).domain()) },
    aroon: { title: 'Aroon 25', plot: () => plots.aroon(), scale: (d, sc) => sc.domain(techan.scale.plot.aroon(d).domain()) },
    adx: { title: 'ADX 14', plot: () => plots.adx(), scale: (d, sc) => sc.domain(techan.scale.plot.adx(d).domain()) },
  };
  const panelState = [];
  panels.forEach((k, i) => {
    const top = mainH + gap + i * (panelH + gap); const def = panelDefs[k];
    const sc = d3.scaleLinear().range([panelH, 0]); const pd = def.data ? def.data() : computed[k]; if (!pd || !pd.length) return;
    const plot = def.plot().xScale(x).yScale(sc);
    const pg = g.append('g').attr('class', 'panel ' + k).attr('transform', `translate(0,${top})`);
    defs.append('clipPath').attr('id', 'clip' + k).append('rect').attr('width', width).attr('height', panelH);
    pg.append('text').attr('class', 'title').attr('x', 6).attr('y', -10).text(def.title);
    pg.append('g').attr('class', 'grid').call(d3.axisLeft(sc).ticks(3).tickSize(-width).tickFormat(''));
    pg.append('g').attr('clip-path', `url(#clip${k})`).append('g').attr('class', 'indicator ' + k);
    pg.append('g').attr('class', 'y axis'); pg.append('g').attr('class', 'x axis').attr('transform', `translate(0,${panelH})`);
    const ann = plots.axisannotation().axis(d3.axisLeft(sc)).orient('left').format(k === 'volume' ? d3.format(',.3s') : fmtN);
    const ch = plots.crosshair().xScale(x).yScale(sc).xAnnotation(plots.axisannotation().axis(d3.axisBottom(x)).orient('bottom').format(fmtD).width(78).translate([0, panelH])).yAnnotation(ann).on('move', onMove).on('out', () => readout(''));
    pg.append('g').attr('class', 'crosshair');
    panelState.push({ k, sc, plot, pg, pd, def, ch });
  });

  function visibleRange() { const dom = x.domain(); return [dom[0], dom[dom.length - 1]]; }
  function render() {
    const [d0, d1] = visibleRange(); const vis = data.filter(d => d.date >= d0 && d.date <= d1);
    const dom = techan.scale.plot.ohlc(vis.length ? vis : data, accessor).domain();
    for (const k of ['bollinger', 'ichimoku', 'atrstop']) if (computed[k] && state.overlays.has(k)) {
      const rows = computed[k].filter(r => r.date >= d0 && r.date <= d1);
      const vals = rows.flatMap(r => k === 'bollinger' ? [r.upperBand, r.lowerBand] : k === 'ichimoku' ? [r.tenkanSen, r.kijunSen, r.senkouSpanA, r.senkouSpanB, r.chikouSpan] : [r.up, r.down]).filter(v => v != null && isFinite(v));
      if (vals.length) { dom[0] = Math.min(dom[0], d3.min(vals)); dom[1] = Math.max(dom[1], d3.max(vals)); }
    }
    if (state.log) dom[0] = Math.max(dom[0], 1e-6);
    y.domain(dom);
    main.select('g.x.axis').call(xAxis); main.select('g.y.axis').call(yAxis); main.select('g.y.axis.right').call(yAxisRight);
    main.select('g.grid').call(d3.axisLeft(y).ticks(8).tickSize(-width).tickFormat(''));
    if (volumeInMain) { yVolume.domain(techan.scale.plot.volume(vis.length ? vis : data, accessor.v).domain()); main.select('g.volume').datum(data).call(plots.volume().accessor(accessor).xScale(x).yScale(yVolume)); }
    main.select('g.' + (state.plot === 'close' ? 'close' : state.plot)).datum(data).call(price);
    for (const o of olist) main.select('g.indicator.' + o.cls.split(' ').join('.')).datum(computed[o.k]).call(overlayPlots[o.k]);
    main.select('g.supstance').datum(state.levels).call(supstance).call(supstance.drag);
    main.select('g.trendline').datum(state.pendingTrend ? state.trendlines.concat([state.pendingTrend]) : state.trendlines).call(trendline).call(trendline.drag);
    main.select('g.tradearrow').datum(state.trades).call(tradearrow);
    main.select('g.crosshair').call(crosshair);
    for (const p of panelState) {
      const pv = p.pd.filter(d => d.date >= d0 && d.date <= d1); p.def.scale(pv.length ? pv : p.pd, p.sc);
      p.pg.select('g.indicator.' + p.k).datum(p.pd).call(p.plot);
      p.pg.select('g.y.axis').call(d3.axisLeft(p.sc).ticks(3, p.k === 'volume' ? ',.3s' : undefined)); p.pg.select('g.x.axis').call(d3.axisBottom(x).tickFormat(''));
      p.pg.select('g.grid').call(d3.axisLeft(p.sc).ticks(3).tickSize(-width).tickFormat(''));
      p.pg.select('g.crosshair').call(p.ch);
    }
  }
  render();

  // zoom and pan on the time axis through the financetime zoomable scale
  const zoom = d3.zoom().scaleExtent([1, Math.max(2, data.length / 12)]).on('zoom', () => {
    state.zoomTransform = d3.event.transform; x.zoomable().domain(d3.event.transform.rescaleX(zoomableInit).domain()); render();
  }).on('end', () => track('tools_zoom', { k: Math.round((state.zoomTransform || { k: 1 }).k * 100) / 100, bars: x.domain().length }));
  // the crosshair group owns the pointer-capturing rect, so zoom listens there and both behaviours share the pane
  const pane = main.select('g.crosshair').style('cursor', state.drawMode ? 'crosshair' : 'move');
  pane.call(zoom).on('dblclick.zoom', null);
  if (state.zoomTransform) pane.call(zoom.transform, state.zoomTransform);

  // drawing: capture clicks on the main pane while a tool is active
  pane.on('click', () => {
    if (!state.drawMode) return;
    const m = d3.mouse(main.node()); const date = x.invert(m[0]), value = y.invert(m[1]);
    if (!date) return;
    if (state.drawMode === 'trendline') {
      if (!state.pendingTrend) state.pendingTrend = { start: { date, value }, end: { date, value } };
      else { state.pendingTrend.end = { date, value }; state.trendlines.push(state.pendingTrend); state.pendingTrend = null; track('tools_trendline', { n: state.trendlines.length }); }
    } else if (state.drawMode === 'level') { const dom = data.map(d => d.date); state.levels.push({ start: dom[0], end: dom[dom.length - 1], value }); track('tools_level', { n: state.levels.length }); }
    else { state.trades.push({ date, type: state.drawMode, price: value }); track('tools_trade', { type: state.drawMode, n: state.trades.length }); }
    draw();
  }).on('mousemove.pending', () => { if (state.pendingTrend) { const m = d3.mouse(main.node()); state.pendingTrend.end = { date: x.invert(m[0]) || state.pendingTrend.end.date, value: y.invert(m[1]) }; main.select('g.trendline').datum(state.trendlines.concat([state.pendingTrend])).call(trendline); } });

  function onMove(coords) {
    const d = data.find(b => +b.date === +coords.x); if (!d) return;
    const parts = [`${fmtD(d.date)}  O ${fmtN(d.open)}  H ${fmtN(d.high)}  L ${fmtN(d.low)}  C ${fmtN(d.close)}${hasVolume ? '  ' + (state.raw.kindLabel === 'industry' ? 'firms' : 'V') + ' ' + fmtV(d.volume) : ''}`];
    const i = data.indexOf(d); if (i > 0) parts[0] += `  Δ ${fmtP(d.close / data[i - 1].close - 1)}`;
    const at = (rows, f) => { const r = rows && rows.find(r => +r.date === +d.date); return r ? f(r) : null; };
    const line = [];
    for (const k of state.overlays) {
      const v = k.startsWith('sma') || k.startsWith('ema') || k === 'vwap' ? at(computed[k], r => `${k.toUpperCase()} ${fmtN(r.value)}`)
        : k === 'bollinger' ? at(computed[k], r => `BB ${fmtN(r.lowerBand)} / ${fmtN(r.middleBand)} / ${fmtN(r.upperBand)}`)
        : k === 'ichimoku' ? at(computed[k], r => `Ichimoku T ${r.tenkanSen == null ? '–' : fmtN(r.tenkanSen)} K ${r.kijunSen == null ? '–' : fmtN(r.kijunSen)}`)
        : k === 'atrstop' ? at(computed[k], r => `ATR stop ${fmtN(r.up)} / ${fmtN(r.down)}`) : null;
      if (v) line.push(v);
    }
    for (const k of panels) {
      const v = k === 'macd' ? at(computed[k], r => `MACD ${fmtN(r.macd)} sig ${fmtN(r.signal)} hist ${fmtN(r.difference)}`)
        : k === 'rsi' ? at(computed[k], r => `RSI ${fmtN(r.rsi)}`) : k === 'atr' ? at(computed[k], r => `ATR ${fmtN(r.value)}`)
        : k === 'stochastic' ? at(computed[k], r => `%K ${fmtN(r.stochasticK)} %D ${fmtN(r.stochasticD)}`) : k === 'williams' ? at(computed[k], r => `%R ${fmtN(r.williams)}`)
        : k === 'aroon' ? at(computed[k], r => `Aroon ↑ ${fmtN(r.up)} ↓ ${fmtN(r.down)}`) : k === 'adx' ? at(computed[k], r => `ADX ${fmtN(r.adx)} +DI ${fmtN(r.plusDi)} −DI ${fmtN(r.minusDi)}`) : null;
      if (v) line.push(v);
    }
    readout(parts[0] + (line.length ? '\n' + line.join('   ') : ''));
  }
  legend(olist, panels);
}
function readout(t) { $('#readout').textContent = t || 'Move the pointer over the chart to read values.'; }
function legend(olist, panels) {
  const colours = { 'sma s0': '#1f77b4', 'sma s1': '#ff7f0e', 'sma s2': '#9467bd', 'ema e0': '#2ca02c', 'ema e1': '#d62728', bollinger: '#1f77b4', ichimoku: '#9fc9bf', vwap: '#8c564b', atrtrailingstop: '#217169' };
  const names = { sma20: 'SMA 20', sma50: 'SMA 50', sma200: 'SMA 200', ema12: 'EMA 12', ema26: 'EMA 26', bollinger: 'Bollinger 20, 2σ', ichimoku: 'Ichimoku 9, 26, 52', vwap: 'VWAP', atrstop: 'ATR trailing stop 14, 3' };
  $('#legend').innerHTML = [`<span><i style="background:#217169"></i> up bar</span><span><i style="background:#b7362c"></i> down bar</span>`]
    .concat(olist.map(o => `<span><i style="background:${colours[o.cls] || '#172d31'}"></i> ${names[o.k]}</span>`))
    .concat(panels.length ? [`<span>Panels: ${panels.join(', ')}</span>`] : [])
    .concat([`<span>Source: ${esc(state.raw.source)}${state.raw.currency ? ' · ' + esc(state.raw.currency) : ''}</span>`]).join('');
}

function exportCsv() {
  if (!state.view.length) return;
  const keys = Object.keys(computed).filter(k => k !== 'heikinashi'); const rows = [['date', 'open', 'high', 'low', 'close', 'volume']];
  const cols = []; for (const k of keys) { const s = computed[k][0] || {}; for (const f of Object.keys(s)) if (f !== 'date' && f !== 'parameters' && typeof s[f] !== 'object') cols.push([k, f]); }
  rows[0].push(...cols.map(c => c[0] + '_' + c[1]));
  const index = {}; for (const k of keys) { index[k] = new Map(computed[k].map(r => [+r.date, r])); }
  for (const b of state.view) { const r = [fmtD(b.date), b.open, b.high, b.low, b.close, b.volume]; for (const c of cols) { const v = index[c[0]].get(+b.date); r.push(v && v[c[1]] != null ? v[c[1]] : ''); } rows.push(r); }
  const blob = new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' }); const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `gaapminder-${state.raw.kindLabel}-${String(state.raw.id).replace(/[^\w.-]+/g, '_')}-${state.period}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  track('tools_export', { kind: state.raw.kindLabel, rows: rows.length - 1, cols: rows[0].length });
}

track('tools_view', { d3: typeof d3 !== 'undefined' ? d3.version : 'none', techan: typeof techan !== 'undefined' ? techan.version : 'none' });
if (typeof techan === 'undefined') { status('The charting library did not load. Reload the page.', true); }
else if (location.hash) { const m = location.hash.match(/^#(security|industry|index)=([^&]+)(?:&iid=([^&]+))?/); if (m) { if (m[1] === 'security') fetch('/securities?q=' + encodeURIComponent(m[2]) + '&limit=5').then(r => r.json()).then(rows => { const s = rows.find(r => r.gvkey === m[2] && (!m[3] || r.iid === m[3])) || rows[0]; if (s) loadSecurity(s); }); else document.querySelector(`.tabs [data-kind="${m[1]}"]`).click(); } }
else { $('#q').value = 'Microsoft'; search(); }
})();
