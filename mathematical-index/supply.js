/* The supply desk of Carnegie Steel: a problem–solution system for running the works as a steel supplier.
   Every month the desk ships what the works can make, then a problem arrives. Each problem is handled the way a real
   quality system handles it (containment, corrective action, preventive action): contain it now, correct it, or put a
   system in place so that it cannot hurt the business again. A problem slows the station it belongs to, so the works
   on screen shows it, and the board's treasury (board.js) pays for every choice.
   desk({ sim, board, open, top, foot }) → { toggle(), clear() }
     sim:   the simulator from foundry.js (setPace, go, stations)
     board: the board from board.js (cash, adjust); optional
     top, foot: functions returning the page's header and footer, so the panel sits between them */

const CSS = `
.sd-panel{position:fixed;z-index:50;right:10px;top:var(--sd-top,72px);bottom:var(--sd-bottom,64px);width:min(27rem,calc(100vw - 20px));overflow:auto;overscroll-behavior:contain;background:rgba(255,255,255,.97);color:#151a24;border:1px solid rgba(31,58,138,.3);border-radius:4px;box-shadow:0 14px 40px rgba(0,0,0,.18);padding:14px 16px 18px;font:14px/1.5 var(--sans,system-ui,sans-serif)}
.sd-panel[hidden]{display:none}
.sd-panel h2{margin:0 0 4px;font:600 24px/1.1 var(--serif,Georgia,serif)}
.sd-panel h3{margin:2px 0 6px;font:600 20px/1.2 var(--serif,Georgia,serif)}
.sd-panel h4{margin:18px 0 6px;font:500 12px/1.4 var(--mono,ui-monospace,monospace);letter-spacing:.06em;text-transform:uppercase;color:#1f3a8a}
.sd-panel p{margin:0 0 10px}.sd-kick{margin:0 0 2px!important;font:500 12px/1.4 var(--mono,ui-monospace,monospace);letter-spacing:.06em;color:#1f3a8a}
.sd-top{display:flex;align-items:flex-start;gap:8px}.sd-top>div{flex:1}
.sd-x{font:500 13px/1 var(--sans,system-ui,sans-serif);border:1px solid rgba(31,58,138,.35);background:#fff;color:#1f3a8a;border-radius:3px;padding:6px 9px;cursor:pointer}
.sd-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:10px 0 12px}
.sd-stats div{border:1px solid rgba(31,58,138,.18);border-radius:3px;padding:5px 7px;font:11px/1.35 var(--mono,ui-monospace,monospace);color:#56606e}
.sd-stats b{display:block;font:600 16px/1.2 var(--serif,Georgia,serif);color:#151a24;font-variant-numeric:lining-nums tabular-nums}
.sd-stats b.low{color:#a3263b}
.sd-card{border:1px solid rgba(31,58,138,.25);border-left:3px solid #c2384d;border-radius:3px;padding:10px 12px;margin:4px 0 8px;background:#fff}
.sd-card.ok{border-left-color:#1f6b3a}
.sd-card details{margin:0 0 10px;font-size:13.5px}.sd-card summary{cursor:pointer;color:#1f3a8a}.sd-card ol{margin:6px 0 0;padding-left:20px}
.sd-panel button.sd-opt,.sd-panel button.sd-go{display:block;width:100%;text-align:left;margin:6px 0 0;padding:9px 11px;border-radius:3px;border:1px solid #1f3a8a;background:#fff;color:#151a24;font:600 14px/1.3 var(--sans,system-ui,sans-serif);cursor:pointer}
.sd-panel button.sd-opt small{display:block;margin-top:2px;font:400 12.5px/1.4 var(--sans,system-ui,sans-serif);color:#56606e}
.sd-panel button.sd-opt em{font-style:normal;font:500 11px/1 var(--mono,ui-monospace,monospace);letter-spacing:.05em;text-transform:uppercase;color:#1f3a8a;margin-right:6px}
.sd-panel button.sd-go{background:#1f3a8a;color:#fff;text-align:center}
.sd-panel button.sd-link{border:0;background:none;padding:0;color:#1f3a8a;font:500 13px/1.4 var(--sans,system-ui,sans-serif);text-decoration:underline;cursor:pointer}
.sd-panel button:focus-visible{outline:2px solid #86bbd8;outline-offset:2px}
.sd-sys{list-style:none;margin:0;padding:0}.sd-sys li{display:flex;gap:10px;align-items:center;padding:6px 0;border-bottom:1px solid rgba(31,58,138,.12)}
.sd-sys li div{flex:1;min-width:0}.sd-sys b{font-weight:600}.sd-sys small{display:block;color:#56606e;font-size:12.5px;line-height:1.35}
.sd-sys button{flex:none;font:500 12.5px/1.2 var(--sans,system-ui,sans-serif);border:1px solid #1f3a8a;background:#fff;color:#1f3a8a;border-radius:3px;padding:6px 8px;cursor:pointer}
.sd-sys span.in{flex:none;font:500 11px/1 var(--mono,ui-monospace,monospace);letter-spacing:.05em;color:#1f6b3a}
.sd-log{margin:0;padding:0;list-style:none;font:12px/1.45 var(--mono,ui-monospace,monospace);color:#3d4552}.sd-log li{padding:4px 0;border-bottom:1px dotted rgba(31,58,138,.2)}
.sd-small{font-size:12.5px;color:#56606e}
@media (max-width:640px){.sd-panel{left:8px;right:8px;width:auto;top:auto!important;bottom:8px!important;max-height:62vh}.sd-stats{grid-template-columns:repeat(2,1fr)}}`;

// Prevention systems: name, what it is, cost in treasury units (one unit is $4.8 million on the board), what it guards against
const SYS = {
  ore: ['Own ore', 'A stake in a Mesabi Range mine and a winter stockpile', 24, 'ore supply'],
  coke: ['Own coke ovens', 'Coke made at the works, as Carnegie did with Frick', 26, 'coke shortages and price spikes'],
  rail: ['Own railroad', 'A line of your own to the lake port', 28, 'freight rates and car shortages'],
  power: ['Own power plant', 'Generation and standby turbines at the works', 26, 'grid faults'],
  pm: ['Preventive maintenance', 'Condition monitoring and planned relines', 22, 'breakdowns in furnaces, casters and mills'],
  lab: ['Metallurgical laboratory', 'Chemistry and tests on every heat, charted on Shewhart control charts', 20, 'quality claims'],
  dual: ['Second suppliers', 'A qualified second source for every critical input', 16, 'single-supplier failures'],
  buffer: ['Safety stock and planning', 'Finished coils held in reserve, and a monthly sales and operations plan', 18, 'late deliveries when demand rises or a station slips'],
  credit: ['Credit control', 'Credit limits on every customer, and trade-credit insurance', 12, 'customer defaults'],
  contracts: ['Long-term contracts', 'Multi-year contracts with price escalators', 14, 'price wars and dumped imports'],
  costacct: ['Cost accounting', 'Cost per tonne by department every month, after Carnegie’s voucher system', 12, 'unexplained costs; containment and correction cost 20% less']
};
const ST = ['Stockyard', 'Blast furnaces', 'Converters', 'Casters', 'Rolling mill', 'Coil yard'], CAM = [/Ore Stockyard/i, /Blast Furnaces/i, /Robotic Steel Factory/i, /Casting Line/i, /Strip Mill/i, /Gantry Crane/i];
// A problem: station (-1 for the market), how far it slows that station, or a cash loss or price cut; the system that prevents it;
// what you see; the five whys; and three answers: [kind, action, cost, share restored, months the remainder lasts, note]
const P = [
  { st: 0, hit: .7, sys: 'ore', title: 'Ore freighters iced in on the Great Lakes', see: 'The stockyard is running down and the furnaces are short of ore.',
    why: ['The furnaces are short of ore because the boats stopped.', 'The boats stopped because the shipping season closed early.', 'Ore comes by one route only: lake boats from one port.', 'No winter stockpile was planned.', 'Root cause: a single supply route with no buffer.'],
    opts: [['contain', 'Buy spot ore and bring it by rail', 8, 1, 2, 'Full supply now, at a premium, for two months.'], ['correct', 'Blend in lower-grade ore from the pile', 3, .6, 3, 'Cheap, but the furnaces run slower for three months.'], ['prevent', 'Buy a stake in a Mesabi mine and stockpile for winter']] },
  { st: 1, hit: .7, sys: 'pm', title: 'A blast furnace hearth nears the end of its campaign', see: 'Hot spots show on the hearth shell, and the furnace is held at reduced blast.',
    why: ['The shell is hot because the lining has worn thin.', 'The lining wore thin because the furnace ran hard for years.', 'The wear was noticed, never measured.', 'Maintenance waits for things to fail.', 'Root cause: no condition monitoring and no planned relines.'],
    opts: [['contain', 'Hold reduced blast and water-cool the shell', 2, .4, 4, 'Cheap but risky: output stays down for four months.'], ['correct', 'Reline the hearth now', 12, 1, 0, 'Back to full blast, at full cost.'], ['prevent', 'Start preventive maintenance with hearth thermocouples']] },
  { st: 1, hit: .8, sys: 'coke', title: 'The price of coke doubles', see: 'The furnaces are banked down to stretch the coke on hand.',
    why: ['The furnaces are short of coke because the price doubled.', 'The price doubled because the outside supplier’s ovens failed.', 'All coke is bought from that one supplier.', 'It is bought at spot prices, with no contract.', 'Root cause: a critical input bought on the spot market.'],
    opts: [['contain', 'Pay the spot price', 9, 1, 0, 'Full output; the margin pays for it.'], ['correct', 'Inject pulverised coal to cut the coke rate', 5, .7, 3, 'Saves coke; output is a little lower for three months.'], ['prevent', 'Build coke ovens of your own']] },
  { st: 2, hit: .65, sys: 'power', title: 'The oxygen plant trips on a power dip', see: 'The converters are waiting for oxygen, and heats are delayed.',
    why: ['The converters wait because there is no oxygen.', 'There is no oxygen because the compressors stopped.', 'They stopped on a dip in grid voltage.', 'The works has no supply of its own to fall back on.', 'Root cause: the whole works depends on one outside grid.'],
    opts: [['contain', 'Truck in liquid oxygen', 6, 1, 1, 'The converters run at once, at a high price, for a month.'], ['correct', 'Repair and restart the compressors', 4, .5, 2, 'A slow recovery over two months.'], ['prevent', 'Build a power plant with standby turbines']] },
  { st: 3, hit: .65, sys: 'pm', title: 'Breakout at the caster: liquid steel breaks through the shell', see: 'One strand is down and covered in steel.',
    why: ['The strand is down because liquid steel broke through.', 'It broke through because the shell was too thin leaving the mould.', 'The shell was thin because the casting speed ran too high.', 'Mould temperatures were not watched.', 'Root cause: no breakout prediction.'],
    opts: [['contain', 'Clean up and restart the strand', 7, 1, 0, 'Back at full speed this month.'], ['correct', 'Slow the casting speed', 2, .6, 3, 'Safe, but the caster runs slower for three months.'], ['prevent', 'Install mould thermocouples and breakout prediction']] },
  { st: 4, hit: .65, sys: 'pm', title: 'A work-roll bearing seizes in the strip mill', see: 'The mill is stopped while the stand is opened.',
    why: ['The mill stopped because a bearing seized.', 'It seized because its lubrication failed.', 'The failing bearing ran hot for weeks.', 'No one measured bearing temperature or vibration.', 'Root cause: maintenance runs equipment to failure.'],
    opts: [['contain', 'Swap in the spare roll set', 5, 1, 0, 'Running again this month.'], ['correct', 'Run the mill slower until a rebuild', 2, .6, 3, 'Little cost now; slower rolling for three months.'], ['prevent', 'Start preventive maintenance with vibration monitoring']] },
  { st: 5, hit: .75, sys: 'lab', title: 'A carmaker rejects coils that fail the bend test', see: 'Coils are coming back to the yard and shipments have stopped while they are inspected.',
    why: ['The coils cracked because the steel was too hard.', 'It was too hard because carbon ran high in a series of heats.', 'The drift went unnoticed for weeks.', 'No one charts the chemistry heat by heat.', 'Root cause: no statistical process control.'],
    opts: [['contain', 'Replace the coils at your cost', 9, 1, 0, 'The customer is satisfied this month.'], ['correct', 'Regrade the lot and sell it for construction', 4, .8, 2, 'A lower price on the lot, and shipments recover over two months.'], ['prevent', 'Build a metallurgical laboratory with control charts']] },
  { st: 5, hit: .75, sys: 'rail', title: 'The railroad raises its freight rates', see: 'Coils are piling up in the yard, waiting for cars.',
    why: ['The coils wait because cars are scarce and dear.', 'They are dear because the railroad raised its rates.', 'It can, because only one railroad serves the works.', 'Root cause: a single carrier with the power to set prices.'],
    opts: [['contain', 'Pay the new rates', 8, 1, 0, 'Shipping goes on; the margin pays for it.'], ['correct', 'Send part of the output by lake boat and truck', 4, .7, 3, 'Cheaper, but slower shipping for three months.'], ['prevent', 'Build a railroad of your own to the lake port']] },
  { st: 2, hit: .7, sys: 'dual', title: 'The only refractory supplier misses its delivery', see: 'A converter cannot be relined and is out of service.',
    why: ['The converter is down because its lining is worn out.', 'It cannot be relined because the bricks did not arrive.', 'The supplier’s kiln failed.', 'There is no second supplier qualified.', 'Root cause: critical spares bought from a single source.'],
    opts: [['contain', 'Fly in bricks from Europe', 7, 1, 0, 'The converter is relined this month.'], ['correct', 'Patch the lining with gunning mix', 3, .6, 2, 'Short campaigns for two months.'], ['prevent', 'Qualify a second supplier for every critical input']] },
  { st: 4, hit: .7, sys: 'power', title: 'Grid brownouts slow the strip mill motors', see: 'The mill drives trip and restart, and strip speed falls.',
    why: ['Strip speed falls because the drives keep tripping.', 'They trip because grid voltage sags at peak hours.', 'The works buys all its power from the grid.', 'Root cause: no generation of its own.'],
    opts: [['contain', 'Buy firm power at peak rates', 6, 1, 1, 'Steady voltage for a month, at a high price.'], ['correct', 'Move rolling to night shifts', 2, .7, 2, 'Little cost; lower output for two months.'], ['prevent', 'Build a power plant with standby turbines']] },
  { st: 5, hit: .8, sys: 'buffer', title: 'Orders outrun what the works can ship', see: 'The order book is full, deliveries are late, and customers are calling.',
    why: ['Deliveries are late because orders came faster than output.', 'The surge was not planned for.', 'Sales and production plan separately.', 'There is no stock to cover a peak.', 'Root cause: no safety stock and no sales and operations plan.'],
    opts: [['contain', 'Run every station on overtime', 6, 1, 0, 'Deliveries catch up this month.'], ['correct', 'Allocate output to the best customers', 1, .7, 2, 'Cheap; some customers wait two months.'], ['prevent', 'Hold safety stock and plan sales with operations']] },
  { st: -1, cash: 8, sys: 'credit', title: 'A large customer goes bankrupt owing you money', see: 'An invoice of about $38 million will not be paid.',
    why: ['The money is lost because the customer is bankrupt.', 'It was owed because the customer bought on open credit.', 'Its credit had never been reviewed.', 'Root cause: no credit control.'],
    opts: [['contain', 'Write it off', 0, 0, 0, 'The whole loss falls on the treasury.'], ['correct', 'Pursue it through the courts', 3, .5, 0, 'Legal costs, and about half is recovered.'], ['prevent', 'Set credit limits and insure your receivables']] },
  { st: -1, price: .85, sys: 'contracts', title: 'Imported steel undercuts your price', see: 'Customers ask for 15% off, or they will switch suppliers.',
    why: ['Customers want a lower price because imports are cheaper.', 'Imports are cheap because of a surplus abroad.', 'Your customers can leave at any time.', 'Every sale is at the spot price.', 'Root cause: no long-term contracts.'],
    opts: [['contain', 'Match the price', 0, 0, 3, 'You keep the customers, at 15% less, for three months.'], ['correct', 'Shift the mix to specialty grades', 5, .6, 3, 'A smaller price cut for three months.'], ['prevent', 'Sign long-term contracts with price escalators']] },
  { st: -1, cash: 6, sys: 'costacct', title: 'Costs rise and nobody can say where', see: 'The treasury falls faster than the works explains.',
    why: ['Money leaks because costs are rising somewhere.', 'No one can say where.', 'Costs are known only in total, once a year.', 'No department sees its own cost per tonne.', 'Root cause: no cost accounting.'],
    opts: [['contain', 'Cut every budget by ten per cent', 0, .5, 0, 'Half the leak is stopped, crudely.'], ['correct', 'Hire auditors for a one-off review', 3, .8, 0, 'Most of the leak is found and stopped.'], ['prevent', 'Introduce cost accounting by department']] }
];
const KIND = { contain: 'Contain', correct: 'Correct', prevent: 'Prevent' };
const usd = u => '$' + Math.round(u * 4.8).toLocaleString('en-US') + ' million';
const pct = v => Math.round(v * 100) + '%';

export function desk({ sim, board, open = false, top, foot } = {}) {
  if (!document.getElementById('sd-css')) { const s = document.createElement('style'); s.id = 'sd-css'; s.textContent = CSS; document.head.append(s); }
  const el = document.createElement('aside'); el.className = 'sd-panel'; el.setAttribute('aria-label', 'Supply desk'); el.hidden = !open; document.body.append(el);
  const S = { month: 0, own: new Set(), dist: [], price: [], cur: null, last: null, log: [], otif: [], absorbed: 0, faced: 0 };
  const paces = () => { const p = [1, 1, 1, 1, 1, 1]; for (const d of S.dist) p[d.st] *= d.f; return p; };
  const apply = () => { const p = paces(); sim.setPace(p.some(v => v < .999) ? p : null); };
  const priceIdx = () => S.price.reduce((a, x) => a * x.f, 1);
  const pay = u => { if (board && board.adjust && u) board.adjust(-u); };
  const cash = () => board && board.cash ? board.cash() : null;
  const place = () => { const t = top && top(), f = foot && foot(); if (t) el.style.setProperty('--sd-top', Math.round(t.getBoundingClientRect().bottom + 6) + 'px'); if (f) el.style.setProperty('--sd-bottom', Math.round(f.offsetHeight + 4) + 'px'); };
  addEventListener('resize', place);

  function draw() { const w = P.map(p => S.own.has(p.sys) ? .3 : 1); let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < P.length; i++) { r -= w[i]; if (r <= 0) return P[i]; } return P[P.length - 1]; }
  function month() {
    if (S.cur) return; S.month++;
    const line = Math.min(...paces()), otif = Math.min(1, line + (S.own.has('buffer') ? .15 : 0)), pr = priceIdx(), earn = 7 * otif * pr - 5 - .12 * S.own.size;
    pay(-earn); S.otif.push(otif); S.last = { otif, pr, earn, kt: Math.round(250 * line) };
    S.dist = S.dist.filter(d => --d.n > 0); S.price = S.price.filter(x => --x.n > 0);
    if (S.month % 12 === 0) { const y = S.otif.slice(-12), a = y.reduce((s, v) => s + v, 0) / y.length; S.log.unshift({ m: S.month, t: `Year ${S.month / 12} closed`, a: `on time in full ${pct(a)}, ${S.own.size} of 11 systems in place`, c: 0 }); }
    if (Math.random() < .85) { const q = draw(); S.faced++;
      if (S.own.has(q.sys)) { S.absorbed++; pay(1); S.cur = { q, absorbed: true }; if (q.st >= 0) S.dist.push({ st: q.st, f: 1 - (1 - q.hit) * .2, n: 1 }); }
      else { S.cur = { q }; if (q.st >= 0) S.dist.push({ st: q.st, f: q.hit, n: 99, open: true }); } }
    apply(); render();
  }
  function choose(i) {
    const { q } = S.cur, o = q.opts[i], prevent = o[0] === 'prevent', cost = prevent ? SYS[q.sys][2] : o[2] * (S.own.has('costacct') ? .8 : 1),
      restore = prevent ? (q.cash ? .8 : 1) : o[3], months = prevent ? 0 : o[4], lost = q.cash ? q.cash * (1 - restore) : 0;
    pay(cost + lost);
    if (q.st >= 0) { const d = S.dist.find(d => d.open); if (d) { d.open = false; d.f = 1 - (1 - q.hit) * (1 - restore); d.n = months; if (d.n <= 0 || d.f > .999) S.dist.splice(S.dist.indexOf(d), 1); } }
    if (q.price && months) { const f = 1 - (1 - q.price) * (1 - restore); if (f < .999) S.price.push({ f, n: months }); }
    if (prevent) S.own.add(q.sys);
    S.log.unshift({ m: S.month, t: q.title, a: KIND[o[0]] + ': ' + o[1].toLowerCase(), c: cost + lost });
    S.cur = null; apply(); render();
  }
  function invest(k) { if (S.own.has(k)) return; pay(SYS[k][2]); S.own.add(k); S.log.unshift({ m: S.month, t: 'Planned investment', a: SYS[k][0].toLowerCase(), c: SYS[k][2] }); render(); }
  function see() { const q = S.cur && S.cur.q; if (!q || q.st < 0) return; const n = sim.stations(), i = n.findIndex(s => CAM[q.st].test(s)); if (i >= 0) sim.go(i); }
  function csv() { const rows = [['Month', 'Problem', 'Action', 'Cost (USD million)']].concat(S.log.slice().reverse().map(r => [r.m, r.t, r.a, Math.round(r.c * 4.8)])), text = rows.map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\n'), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = 'problem-register.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

  function render() {
    const c = cash(), avg = S.otif.length ? S.otif.slice(-6).reduce((s, v) => s + v, 0) / Math.min(6, S.otif.length) : 1, q = S.cur && S.cur.q;
    let body = '';
    if (q && S.cur.absorbed) body = `<div class="sd-card ok"><p class="sd-kick">Absorbed · ${SYS[q.sys][0]}</p><h3>${q.title}</h3><p>Your ${SYS[q.sys][0].toLowerCase()} took the shock. It cost ${usd(1)}, and the works barely noticed.</p><button class="sd-go" data-a="ok">Noted</button></div>`;
    else if (q) body = `<div class="sd-card"><p class="sd-kick">Problem · ${q.st >= 0 ? ST[q.st] : 'the market'}</p><h3>${q.title}</h3><p>${q.see}</p>
      <details><summary>Ask why, five times</summary><ol>${q.why.map(w => `<li>${w}</li>`).join('')}</ol></details>${q.st >= 0 ? '<button class="sd-link" data-a="see">Show me the station</button>' : ''}
      ${q.opts.map((o, i) => { const prevent = o[0] === 'prevent', cost = prevent ? SYS[q.sys][2] : o[2] * (S.own.has('costacct') ? .8 : 1);
        return `<button class="sd-opt" data-a="opt" data-i="${i}"><em>${KIND[o[0]]}</em>${o[1]}<small>${cost ? usd(cost) : 'No cost now'}. ${prevent ? 'Puts ' + SYS[q.sys][0].toLowerCase() + ' in place: ' + SYS[q.sys][3] + ' are absorbed from now on.' : o[5]}</small></button>`; }).join('')}</div>`;
    else body = `${S.last ? `<p class="sd-small">Last month: ${S.last.kt.toLocaleString('en-US')} thousand tonnes made, ${pct(S.last.otif)} shipped on time in full, ${S.last.earn >= 0 ? 'earning' : 'losing'} ${usd(Math.abs(S.last.earn))}.</p>` : `<p>Run the works as a supplier of steel. Each month the desk ships what the works can make, and then a problem arrives. Contain it, correct it, or prevent it for good. Every problem slows a station you can see, and the board’s treasury pays for every answer.</p>`}<button class="sd-go" data-a="month">Run month ${S.month + 1}</button>`;
    el.innerHTML = `<div class="sd-top"><div><p class="sd-kick">Supply desk · month ${S.month}</p><h2>Carnegie Steel, supplier</h2></div><button class="sd-x" data-a="close" aria-label="Close the supply desk">Close</button></div>
      <div class="sd-stats"><div>Treasury<b class="${c != null && c < 30 ? 'low' : ''}">${c == null ? '—' : usd(Math.max(0, c))}</b></div><div>On time<b class="${avg < .9 ? 'low' : ''}">${pct(avg)}</b></div><div>Price<b class="${priceIdx() < .99 ? 'low' : ''}">${pct(priceIdx())}</b></div><div>Robust<b>${S.own.size} of 11</b></div></div>
      ${body}
      <h4>Prevention systems</h4><ul class="sd-sys">${Object.entries(SYS).map(([k, s]) => `<li><div><b>${s[0]}</b><small>${s[1]}. Guards against ${s[3]}.</small></div>${S.own.has(k) ? '<span class="in">IN PLACE</span>' : `<button data-a="invest" data-k="${k}" ${q && !S.cur.absorbed ? 'disabled' : ''}>Invest ${usd(s[2])}</button>`}</li>`).join('')}</ul>
      <h4>Problem register</h4>${S.log.length ? `<ul class="sd-log">${S.log.slice(0, 8).map(r => `<li>M${r.m} · ${r.t} · ${r.a}${r.c ? ' · ' + usd(r.c) : ''}</li>`).join('')}</ul><p class="sd-small" style="margin-top:8px">${S.faced} problems faced, ${S.absorbed} absorbed by systems. <button class="sd-link" data-a="csv">Download the register</button></p>` : '<p class="sd-small">Every problem you face, and what you did about it, is recorded here.</p>'}
      <p class="sd-small" style="margin-top:14px">A game. The problems are typical of an integrated steel works; costs and probabilities are notional. One unit on the board is $4.8 million.</p>`;
  }
  el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a;
    if (a === 'month') month(); else if (a === 'opt') choose(+b.dataset.i); else if (a === 'ok') { S.cur = null; render(); } else if (a === 'invest') invest(b.dataset.k); else if (a === 'see') see(); else if (a === 'csv') csv(); else if (a === 'close') api.toggle(false); });
  setInterval(() => { if (!el.hidden && board) { const t = el.querySelector('.sd-stats b'); const c = cash(); if (t && c != null) { t.textContent = usd(Math.max(0, c)); t.className = c < 30 ? 'low' : ''; } } }, 1000);
  const api = { toggle(v) { el.hidden = v === undefined ? !el.hidden : !v; if (!el.hidden) { place(); render(); el.querySelector('button').focus(); } }, clear() { S.dist = []; S.price = []; S.cur = null; apply(); render(); } };
  if (open) { place(); render(); }
  return api;
}
