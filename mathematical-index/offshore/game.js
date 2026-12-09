// The operations game. Six stations in a chain, five buffers between them.
// Profit is revenue from what the tankers carry away, less running costs that rise with the
// square of each station's pace. The aim is the longest run of clean days: no loss, no break,
// no spoilage, and the refinery still standing. All figures are notional.

const NAMES = [['Wells', 'choke'], ['Separation', 'train'], ['Export pipeline', 'pumps'], ['Terminal', 'transfer'], ['Refinery', 'charge'], ['Tanker offtake', 'berth']];
const BUF = [['Platform surge drums', 60], ['Export line pack', 80], ['Crude tank farm', 600], ['Refinery feed drums', 120], ['Product tanks', 400]];
const CAP = 100, FIXED = 1.5, VAR = 0.6, DAY = 1.5;
const fmt = (n, d = 1) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Barnaby Rivet, business development, Steel Works.
const REP = {
  hello: [
    'Barnaby Rivet, Steel Works. Quick one: are your steel needs being met?',
    'I was in the neighbourhood. Well, the ocean. Are your steel needs being met?',
    'Saw your derrick from the helicopter. Lovely derrick. All steel, I noticed. Are your needs being met?',
    'Our blast furnaces asked after you. They worry. Are your steel needs being met?',
    'Just calling to say steel is still heavy, still strong and still for sale. Needs being met?',
    'I brought a sample. It is a girder. It is in your lobby. Are your steel needs being met?',
    'Your pipeline is several hundred kilometres of steel and I have never once been invited to the christening. Needs met?',
    'Barnaby again. I have a new tie and a new price list. Only one of them is negotiable. Steel needs?',
    'Mr. Carnegie sends his regards and, more to the point, his ingots. Are your steel needs being met?',
    'Do you know what floats your platform? Engineering. Do you know what engineering is made of? Steel needs, met?',
  ],
  afterBreak: [
    'I felt that on our seismograph in Pittsburgh. Are your steel needs being met, or are they being spilled?',
    'Something of yours appears to have come apart. I happen to sell the thing that holds things together.',
    'I am not saying I told you so. I am saying I have a barge.',
  ],
  lowSteel: [
    'Your steel yard echoes. I can hear it from here. Shall I send a barge?',
    'I counted your spare pipe from the supply boat. It took four seconds. Needs being met?',
  ],
  met: [
    'Wonderful. Wonderful. I will call back Tuesday.',
    'Splendid. I will put you down as "met, for now".',
    'Of course. I will just leave my card in your blowout preventer.',
    'Marvellous. I will be in the supply boat, should anything bend.',
    'Delighted to hear it. My furnaces will be less delighted, but they will cope.',
  ],
  ordered: [
    'Two hundred tonnes on the next barge. Pleasure doing business. I will check your needs are still being met shortly.',
    'Done. Pipe, plate and a complimentary hard hat with my name on it.',
    'Excellent. The rolling mill is already blushing.',
  ],
  ignored: [
    'You did not answer, so I will assume you are thinking about it.',
    'I will take that silence as a firm maybe.',
  ],
  boom: 'Ah. I will put you down as "needs steel".',
  broke: 'I hear the bank has your platform now. I wonder if the bank needs steel.',
};
const pick = a => a[Math.floor(Math.random() * a.length)];

export function createGame(root, field, rig, hooks = {}) {
  const $ = s => root.querySelector(s);
  let g;
  function fresh() {
    return { day: 0, acc: 0, paused: false, speed: 1, over: null,
      pace: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9], q: [90, 90, 90, 90, 90, 90], wear: [0.1, 0.12, 0.08, 0.05, 0.1, 0.06], down: [0, 0, 0, 0, 0, 0], why: ['', '', '', '', '', ''],
      buf: [20, 30, 260, 50, 150], treasury: 60, crude: 78, shock: 0, revenue: 0, output: 0, cumRev: 0, profit: 0, streak: 0, best: 0, losses: 0, breaks: 0, spoiled: 0,
      steel: 300, incoming: [], cum: 0, waterCut: 0, heat: 0.3, storm: 0, flaring: 0.15, spillT: 0, drill: 0, log: [], rep: { next: 6, shown: false, ignored: 0, cause: '' }, reds: [] };
  }
  g = fresh();

  // ── markup ──
  root.innerHTML = `
    <div class="ops-head"><p class="kick">Operations desk</p><h2>${esc(rig.name)}</h2><p class="mini">Keep every station turning and every day in profit. One bad day ends the clean run.</p></div>
    <div class="tiles" id="tiles"></div>
    <div class="price" id="price"></div>
    <div class="bars" id="bars"></div>
    <div class="stations" id="stations">${NAMES.map(([n, v], i) => `
      <div class="st" data-i="${i}"><div class="st-top"><b>${i + 1}. ${n}</b><span class="pill" id="pill${i}">running</span></div>
        <label class="st-row"><span class="vis">${n} ${v}</span><input type="range" min="0" max="150" step="5" value="90" id="pace${i}" aria-label="${n} pace, percent of nameplate"><output id="pv${i}">90%</output></label>
        <div class="st-row small"><span class="wear"><i id="wear${i}"></i></span><span id="wtxt${i}">wear 10%</span><button type="button" class="svc" data-svc="${i}">Service (20 t)</button></div></div>`).join('')}</div>
    <div class="ops-btns">
      <button type="button" id="steady" class="primary">Steady best rate</button>
      <button type="button" id="order">Order 200 t of steel</button>
      <button type="button" id="drill">Drill an infill well</button>
      <button type="button" id="pause" aria-pressed="false">Pause</button>
      <button type="button" id="speed" aria-pressed="false">Speed ×3</button>
      <button type="button" id="restart">Restart</button>
    </div>
    <p class="steel" id="steel"></p>
    <ol class="log" id="log" aria-live="polite"></ol>
    <p class="note">Illustrative model. Barrels, dollars and tonnes are notional. Running a station past 100% earns more but wears it out; mismatched stations fill the buffers between them.</p>`;
  NAMES.forEach((_, i) => { $(`#pace${i}`).addEventListener('input', e => { g.pace[i] = +e.target.value / 100; $(`#pv${i}`).textContent = e.target.value + '%'; }); });
  root.addEventListener('click', e => { const b = e.target.closest('[data-svc]'); if (b) service(+b.dataset.svc); });
  $('#steady').addEventListener('click', steady); $('#order').addEventListener('click', () => order('desk')); $('#drill').addEventListener('click', drill);
  $('#pause').addEventListener('click', e => { g.paused = !g.paused; e.currentTarget.setAttribute('aria-pressed', g.paused); e.currentTarget.textContent = g.paused ? 'Resume' : 'Pause'; });
  $('#speed').addEventListener('click', e => { g.speed = g.speed === 1 ? 3 : 1; e.currentTarget.setAttribute('aria-pressed', g.speed === 3); });
  $('#restart').addEventListener('click', restart);

  const log = (t, cls = '') => { g.log.unshift([g.day, t, cls]); g.log.length = Math.min(g.log.length, 7); };
  const product = () => g.crude + 12;
  const bestRate = () => Math.max(0.4, Math.min(1, Math.round(product() / 72 * 20) / 20));
  function steady() { const p = bestRate(); g.pace = g.pace.map(() => p); NAMES.forEach((_, i) => { $(`#pace${i}`).value = Math.round(p * 100); $(`#pv${i}`).textContent = Math.round(p * 100) + '%'; }); log(`Every station set to ${Math.round(p * 100)}%: the most profitable common pace at today's price.`); }
  function service(i) { if (g.over || g.down[i]) return; if (g.steel < 20) { log(`Not enough steel to service ${NAMES[i][0].toLowerCase()}.`, 'bad'); repSoon('lowSteel'); return; } g.steel -= 20; g.down[i] = 1; g.why[i] = 'service'; g.wear[i] = 0; log(`${NAMES[i][0]} taken down for a day of planned service.`); }
  function order(src) { if (g.over) return; const cost = 0.22; if (g.treasury < cost) { log('The treasury cannot pay for steel.', 'bad'); return; } g.treasury -= cost; g.incoming.push([g.day + 3, 200]); log('200 t of steel ordered from Steel Works. Arrives in 3 days.'); if (src !== 'rep') repSay(pick(REP.ordered), 6); }
  function drill() { if (g.over || g.drill) return; if (g.steel < 150 || g.treasury < 3) { log('An infill well needs 150 t of steel and $3.0M.', 'bad'); return; } g.steel -= 150; g.treasury -= 3; g.drill = 8; log('Drilling an infill well into the oil column. Eight days to completion.'); }
  function restart() { g = fresh(); field.reset(); NAMES.forEach((_, i) => { $(`#pace${i}`).value = 90; $(`#pv${i}`).textContent = '90%'; }); hideModal(); log('A new operating year begins.'); render(); }

  // ── one operating day ──
  function day() {
    g.day++;
    // market: mean-reverting crude with occasional shocks
    if (Math.random() < 0.018) { g.shock = (Math.random() < 0.55 ? -1 : 1) * (14 + Math.random() * 16); log(g.shock < 0 ? `Price shock: crude falls to about $${Math.round(g.crude + g.shock)}.` : `Price spike: crude climbs to about $${Math.round(g.crude + g.shock)}.`, g.shock < 0 ? 'bad' : ''); }
    g.shock *= 0.97; g.crude += (78 + g.shock - g.crude) * 0.25 + (Math.random() - 0.5) * 3; g.crude = Math.max(30, g.crude);
    if (!g.storm && Math.random() < 0.02) { g.storm = 3 + Math.floor(Math.random() * 4); log('Storm: tankers load at 40% until it passes. Throttle back or the tanks will fill.', 'bad'); } else if (g.storm) g.storm--;
    // steel arrivals
    g.incoming = g.incoming.filter(([d, t]) => { if (d <= g.day) { g.steel += t; log(`${t} t of Steel Works steel delivered by the supply boat.`); return false; } return true; });
    // capacities
    const avail = i => g.down[i] ? 0 : 1, cap = g.pace.map((p, i) => CAP * p * avail(i));
    cap[5] *= g.storm ? 0.4 : 1;
    const res = Math.max(0.35, 1 - g.waterCut);
    let spoil = 0, broke = false;
    const q = [cap[0] * res];
    for (let i = 1; i < 6; i++) { const have = g.buf[i - 1] + q[i - 1]; q[i] = Math.min(cap[i], have); g.buf[i - 1] = have - q[i]; }
    // buffers that overflow
    if (g.buf[0] > BUF[0][1]) { const x = g.buf[0] - BUF[0][1]; spoil += x; g.buf[0] = BUF[0][1]; g.flaring = 1; log(`Surge drums full: ${fmt(x, 0)} kbbl sent to the flare.`, 'bad'); } else g.flaring += (0.15 - g.flaring) * 0.5;
    if (g.buf[1] > BUF[1][1]) { const x = g.buf[1] - BUF[1][1]; g.buf[1] = BUF[1][1];
      if (g.down[2]) { spoil += x; g.flaring = 1; log(`Export line shut in: ${fmt(x, 0)} kbbl flared at the platform.`, 'bad'); }
      else { g.wear[2] += 0.12; log('Export line over pressure: the pipe is straining.', 'bad'); } }
    if (g.buf[2] > BUF[2][1]) { const x = g.buf[2] - BUF[2][1]; spoil += x; g.buf[2] = BUF[2][1]; g.spillT = 4; log(`Tank farm overflowed: ${fmt(x, 0)} kbbl spilled.`, 'bad'); }
    if (g.buf[3] > BUF[3][1]) { g.heat += 0.06; g.buf[3] = BUF[3][1]; log('Refinery feed drums full: the heaters are running hot.', 'bad'); }
    if (g.buf[4] > BUF[4][1]) { const x = g.buf[4] - BUF[4][1]; spoil += x; g.buf[4] = BUF[4][1]; log(`Product tanks full: ${fmt(x, 0)} kbbl spoiled to slops.`, 'bad'); }
    // wear, breaks, repairs
    for (let i = 0; i < 6; i++) {
      if (g.down[i]) { if (g.why[i] === 'awaiting steel') { const need = i === 2 ? 120 : 80; if (g.steel >= need) { g.steel -= need; g.down[i] = i === 2 ? 3 : 2; g.why[i] = 'repair'; log(`Steel in hand: ${NAMES[i][0].toLowerCase()} repair under way.`); } }
        else if (--g.down[i] <= 0) { g.down[i] = 0; if (g.why[i] !== 'service') log(`${NAMES[i][0]} back in service.`); g.why[i] = ''; } continue; }
      g.wear[i] += 0.004 + 0.06 * Math.max(0, g.pace[i] - 1) ** 1.3 + (g.pace[i] > 0 ? 0.0015 * g.pace[i] : 0);
      if (g.wear[i] >= 1) { broke = true; g.breaks++; g.wear[i] = 0.35; const need = i === 2 ? 120 : 80;
        if (g.steel >= need) { g.steel -= need; g.down[i] = i === 2 ? 3 : 2; g.why[i] = 'repair'; } else { g.down[i] = 99; g.why[i] = 'awaiting steel'; }
        log(i === 2 ? 'The export pipeline ruptured on the seabed. Crude is reaching the surface.' : `${NAMES[i][0]} broke down.`, 'bad'); repSoon('afterBreak'); }
    }
    // refinery heat
    g.heat += (g.pace[4] * avail(4) - 1.08) * 0.09 + (g.wear[4] > 0.85 ? 0.01 : 0); g.heat = Math.max(0.25, g.heat);
    if (g.heat >= 1) return detonate();
    if (g.heat > 0.75 && g.heat - (g.pace[4] - 1.08) * 0.09 <= 0.75) log('Refinery heaters past 75%. Cut the charge rate.', 'bad');
    // reservoir and drilling
    g.cum += q[0]; g.waterCut = Math.max(0, Math.min(0.6, (g.cum - 4000) / 20000));
    if (g.drill) { if (--g.drill === 0) { g.cum = Math.max(0, g.cum - 6000); log('Infill well on stream. Water cut falls.'); } }
    // money
    const sold = q[5], rev = sold * product() / 1000, opex = FIXED + g.pace.reduce((s, p, i) => s + (g.down[i] ? 0.2 : VAR * p * p), 0) + spoil * 0.12;
    g.profit = rev - opex; g.revenue = rev; g.output = sold; g.cumRev += rev; g.treasury += g.profit; g.q = q; g.spoiled += spoil;
    const loss = g.profit < 0; if (loss) g.losses++;
    if (loss || broke || spoil > 0) { if (g.streak > 4) log(`Clean run ends at ${g.streak} days.`, 'bad'); g.streak = 0; } else { g.streak++; g.best = Math.max(g.best, g.streak); }
    if (g.spillT) g.spillT--;
    if (g.treasury < 0) return insolvent();
    if (g.steel < 120 && !g.rep.cause) repSoon('lowSteel');
    if (g.day >= g.rep.next && !g.rep.shown) repShow();
  }
  function detonate() { g.over = 'boom'; field.detonate(performance.now() / 1000); log('The refinery detonated.', 'bad'); repSay(REP.boom, 30);
    showModal('The refinery detonated', `On day ${g.day} the heaters ran past their limit. Before that you ran ${g.best} clean days in a row and earned $${fmt(g.cumRev)}M.`); }
  function insolvent() { g.over = 'broke'; log('The treasury is empty.', 'bad'); repSay(REP.broke, 30); showModal('The treasury is empty', `On day ${g.day} the company could no longer pay its costs. Best clean run: ${g.best} days. Revenue earned: $${fmt(g.cumRev)}M.`); }

  // ── Barnaby ──
  const card = hooks.repCard;
  function repSoon(cause) { if (g.rep.shown) return; g.rep.cause = cause; g.rep.next = Math.min(g.rep.next, g.day + 1); }
  function repShow() {
    g.rep.shown = true; const line = pick(REP[g.rep.cause] || REP.hello); g.rep.cause = '';
    card.querySelector('.rep-line').textContent = line; card.querySelector('.rep-acts').hidden = false; card.hidden = false; card.classList.remove('leaving');
    clearTimeout(g.rep.timer); g.rep.timer = setTimeout(() => { if (!card.hidden && !card.querySelector('.rep-acts').hidden) { g.rep.ignored++; repSay(pick(REP.ignored), 5, 10 + Math.random() * 8); } }, 16000);
  }
  function repSay(line, secs, nextIn) { card.querySelector('.rep-line').textContent = line; card.querySelector('.rep-acts').hidden = true; card.hidden = false; clearTimeout(g.rep.timer);
    g.rep.timer = setTimeout(() => { card.hidden = true; g.rep.shown = false; g.rep.next = g.day + (nextIn || 18 + Math.floor(Math.random() * 16)); }, secs * 1000); }
  card.querySelector('[data-rep=order]').onclick = () => { order('rep'); repSay(pick(REP.ordered), 6); };
  card.querySelector('[data-rep=met]').onclick = () => repSay(pick(REP.met), 5);
  card.querySelector('[data-rep=close]').onclick = () => { g.rep.ignored++; repSay(pick(REP.ignored), 4, 8); };

  // ── modal ──
  const modal = hooks.modal;
  function showModal(h, p) { modal.querySelector('h3').textContent = h; modal.querySelector('p').textContent = p; modal.hidden = false; }
  function hideModal() { modal.hidden = true; }
  modal.querySelector('[data-again]').onclick = restart;

  // ── drawing the desk ──
  const tile = (k, v, cls = '') => `<div class="tile ${cls}"><span>${k}</span><b>${v}</b></div>`;
  const bar = (k, f, warn, txt) => `<div class="bar ${f >= warn ? 'warn' : ''}"><span>${k}</span><i><em style="width:${Math.round(Math.min(1, f) * 100)}%"></em></i><small>${txt}</small></div>`;
  let lastHTML = '';
  function render() {
    $('#tiles').innerHTML = tile('Output', `${fmt(g.output, 0)} <small>kbbl/d</small>`) + tile('Revenue', `$${fmt(g.revenue)}M <small>/day</small>`) + tile('Profit', `${g.profit < 0 ? '−' : ''}$${fmt(Math.abs(g.profit))}M`, g.profit < 0 ? 'bad' : 'good')
      + tile('Treasury', `$${fmt(g.treasury)}M`) + tile('Clean days', `${g.streak}`, 'good') + tile('Best run', `${g.best} <small>days</small>`);
    $('#price').innerHTML = `Day <b>${g.day}</b> · crude <b>$${fmt(g.crude, 0)}</b> · products <b>$${fmt(product(), 0)}</b>${g.storm ? ' · <b class="badtxt">storm</b>' : ''} · water cut <b>${Math.round(g.waterCut * 100)}%</b>${g.drill ? ` · drilling, ${g.drill} days left` : ''}`;
    $('#bars').innerHTML = BUF.map(([k, c], i) => bar(k, g.buf[i] / c, 0.85, `${fmt(g.buf[i], 0)} / ${c}`)).join('') + bar('Refinery heat', g.heat, 0.75, `${Math.round(g.heat * 100)}%`);
    for (let i = 0; i < 6; i++) { const p = $(`#pill${i}`), w = g.wear[i];
      const st = g.down[i] ? (g.why[i] === 'service' ? 'service' : g.why[i] === 'awaiting steel' ? 'needs steel' : `repair ${g.down[i]}d`) : w > 0.85 ? 'worn' : g.pace[i] > 1 ? 'over 100%' : 'running';
      p.textContent = st; p.className = 'pill ' + (g.down[i] ? 'down' : w > 0.85 ? 'warn' : g.pace[i] > 1 ? 'hot' : 'ok');
      $(`#wear${i}`).style.width = Math.round(Math.min(1, w) * 100) + '%'; $(`#wear${i}`).className = w > 0.85 ? 'warn' : ''; $(`#wtxt${i}`).textContent = `wear ${Math.round(Math.min(1, w) * 100)}%`; }
    $('#steel').innerHTML = `Steel on hand <b>${g.steel} t</b>${g.incoming.length ? ` · ${g.incoming.reduce((s, x) => s + x[1], 0)} t on the way` : ''} · all steel from <a href="steelworks.html">Steel Works</a>`;
    const h = g.log.map(([d, t, c]) => `<li class="${c}"><b>Day ${d}</b> ${esc(t)}</li>`).join(''); if (h !== lastHTML) { $('#log').innerHTML = h; lastHTML = h; }
  }

  // feed the picture every frame
  function push() {
    const S = field.S;
    for (let i = 0; i < 6; i++) { S.rates[i] = g.over === 'boom' && i >= 3 ? 0 : (g.q[i] || 0) / CAP; S.state[i] = g.down[i] ? 'broken' : g.wear[i] > 0.85 ? 'alarm' : 'ok'; }
    S.tank = g.buf[2] / BUF[2][1]; S.prod = g.buf[4] / BUF[4][1]; S.heat = g.heat; S.flaring = Math.min(1, g.flaring); S.owc = -185 + 22 * Math.min(1, g.cum / 24000) - (g.drill ? 0 : 0);
    S.drilling = g.drill > 0 || g.over == null; S.storm = g.storm ? 1 : 0; S.steelOnBoat = g.incoming.reduce((s, x) => s + x[1], 0); S.ruptured = g.down[2] > 0 && g.why[2] !== 'service';
    S.spilling = g.spillT > 0; S.alarm = g.heat > 0.75; S.tankerRate = (g.q[5] || 0) / CAP;
  }

  render(); log(`You take charge of ${rig.name}. Mr. Rivet of Steel Works will be in touch.`); render();
  return {
    tick(dt) { push(); if (g.over || g.paused) return; g.acc += dt * g.speed; let n = 0; while (g.acc >= DAY && n < 4) { g.acc -= DAY; day(); n++; } if (n) render(); },
    get state() { return g; },
    dispose() { clearTimeout(g.rep.timer); card.hidden = true; modal.hidden = true; },
  };
}
