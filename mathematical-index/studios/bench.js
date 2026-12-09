// The bench: a turn-based trade game shared by the watch repair shop and the game studio. Each turn brings work in;
// you read the clues (some show only with tools you own), make a call at each stage, and see what a master would have
// done. Wrong diagnoses come back under warranty. A problem arrives between turns. Money and reputation keep score.
//   play(root, trade, plate)   trade: the data for one trade (see repair.html, studio.html); plate: the 3D room (plate.js)
const CSS = `
.bn{max-width:880px;margin:0 auto;padding:12px 14px 60px;font:15px/1.55 var(--sans,system-ui,sans-serif);color:#151a24}
.bn h2{font:600 22px/1.2 var(--serif,Georgia,serif);margin:16px 0 6px}.bn h3{font:500 12px/1.4 var(--mono,monospace);letter-spacing:.06em;text-transform:uppercase;color:#1f3a8a;margin:16px 0 6px}
.bn .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(104px,1fr));gap:6px;margin:6px 0 10px}
.bn .stats div{border:1px solid rgba(31,58,138,.25);border-radius:3px;padding:6px 9px;font:11.5px/1.35 var(--mono,monospace);color:#56606e}.bn .stats b{display:block;font:600 18px/1.2 var(--serif,Georgia,serif);color:#151a24;font-variant-numeric:lining-nums tabular-nums}.bn .stats b.low{color:#a3263b}
.bn .card{border:1px solid rgba(31,58,138,.25);border-radius:4px;padding:12px 14px;margin:8px 0;background:#fff}.bn .card.alert{border-left:4px solid #a3263b}.bn .card.good{border-left:4px solid #1f6b3a}
.bn .kick{font:500 11.5px/1.4 var(--mono,monospace);letter-spacing:.06em;color:#1f3a8a;margin:0 0 2px}.bn h4{font:600 19px/1.25 var(--serif,Georgia,serif);margin:0 0 6px}.bn p{margin:0 0 8px}
.bn .clues{margin:6px 0 10px;padding:0;list-style:none}.bn .clues li{padding:6px 10px;margin:4px 0;border-left:3px solid #1f3a8a;background:#f5f7fc;font-size:14px}.bn .clues li.locked{border-left-color:#c9ced8;background:#fafafa;color:#8a93a3}
.bn button{font:600 14px/1.3 var(--sans,system-ui,sans-serif);color:#151a24;background:#fff;border:1px solid #1f3a8a;border-radius:3px;padding:9px 12px;cursor:pointer;text-align:left}
.bn button.go{background:#1f3a8a;color:#fff;text-align:center}.bn button:disabled{opacity:.42;cursor:not-allowed}.bn button small{display:block;font:400 12.5px/1.4 var(--sans,system-ui,sans-serif);color:#56606e}.bn button.go small{color:#dfe6f7}
.bn button:focus-visible{outline:2px solid #86bbd8;outline-offset:2px}
.bn .row{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.bn .row button{flex:1 1 200px}.bn .grid{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))}
.bn .tools{list-style:none;margin:0;padding:0}.bn .tools li{display:flex;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid rgba(31,58,138,.12)}.bn .tools li div{flex:1}.bn .tools small{display:block;color:#56606e;font-size:12.5px}.bn .tools .in{font:500 11px/1 var(--mono,monospace);color:#1f6b3a;letter-spacing:.05em}
.bn .s{color:#56606e;font-size:13px}.bn .badges{display:flex;flex-wrap:wrap;gap:6px}.bn .badges span{font:500 12px/1 var(--mono,monospace);border:1px solid rgba(31,58,138,.25);border-radius:999px;padding:6px 10px;color:#56606e}.bn .badges span.on{border-color:#1f6b3a;color:#1f6b3a}
.bn .log{margin:0;padding-left:18px;font:12.5px/1.55 var(--mono,monospace);color:#56606e}.bn .why{font-size:13.5px;margin:4px 0 0;padding-left:18px}.bn .why li{margin:3px 0}`;

export function play(root, T, plate) {
  if (!document.getElementById('bn-css')) { const s = document.createElement('style'); s.id = 'bn-css'; s.textContent = CSS; document.head.append(s); }
  root.classList.add('bn');
  const R = Math.random, pick = a => a[Math.floor(R() * a.length)], usd = v => (v < 0 ? '−' : '') + '$' + Math.round(Math.abs(v)).toLocaleString('en-US');
  const fresh = () => ({ turn: 1, cash: T.start.cash, rep: T.start.rep, skill: T.start.skill, tools: 1, offers: [], cur: null, result: null, ev: null, back: [], log: [], done: 0, right: 0, over: false });
  let S = fresh();
  const say = t => { S.log.unshift(`${T.unit} ${S.turn}: ${t}`); S.log.length = Math.min(S.log.length, 10); };
  const toolName = n => T.tools[n - 1][0];
  function deal() { S.offers = []; const due = S.back.filter(b => b.turn <= S.turn); for (const b of due) { S.offers.push({ ...b.job, warranty: true }); S.back.splice(S.back.indexOf(b), 1); }
    const pool = T.jobs.filter(j => !j.minTools || S.tools >= j.minTools || R() < .3); while (S.offers.length < 3) { const j = pick(pool); if (S.offers.some(o => o.title === j.title)) continue; S.offers.push({ ...j, stages: j.stages.map(st => ({ ...st, options: st.options.map(o => [R(), o]).sort((a, b) => a[0] - b[0]).map(x => x[1]) })), client: pick(T.clients), price: Math.round(j.price[0] + R() * (j.price[1] - j.price[0])) }); } }
  function take(i) { const j = S.offers[i]; S.cur = { job: j, stage: 0, picks: [], spent: 0, hours: 0 }; S.offers = []; render(); }
  function choose(k) { const c = S.cur, st = c.job.stages[c.stage], o = st.options[k]; c.picks.push(k); c.spent += o.cost || 0; c.hours += o.hours || 0; S.cash -= o.cost || 0; c.stage++;
    if (c.stage >= c.job.stages.length) finish(); render(); }
  function finish() {
    const c = S.cur, j = c.job, oks = j.stages.map((st, i) => st.options[c.picks[i]].ok), wrongDx = j.stages.some((st, i) => st.diagnose && st.options[c.picks[i]].ok < 1);
    let q = oks.reduce((a, b) => a + b, 0) / oks.length; if (wrongDx) q *= .55; q = Math.min(1, q + S.skill / 500 + (S.tools - 1) * .02);
    const pay = j.warranty ? 0 : Math.round(j.price * (.4 + .8 * q)), late = c.hours > T.hoursPerTurn;
    S.cash += pay; S.rep = Math.max(0, Math.min(100, S.rep + Math.round((q - .62) * 12) - (late ? 1 : 0) + (j.warranty && !wrongDx ? 2 : 0))); S.skill = Math.min(100, S.skill + 2); S.done++; if (!wrongDx) S.right++;
    if (wrongDx && !j.warranty) S.back.push({ turn: S.turn + 2, job: { ...j } });
    S.result = { j, q, pay, wrongDx, late, picks: c.picks }; S.cur = null;
    say(`${j.warranty ? 'warranty return, ' + j.title.toLowerCase() : j.client + ', ' + j.title.toLowerCase()}: ${wrongDx ? 'the real fault was missed' : q >= .85 ? 'finished to a high standard' : 'done'}${pay ? ', ' + usd(pay) : ''}.`);
    if (plate) plate.verdict(!wrongDx && q >= .7); }
  function endTurn() { if (S.cur) return; S.result = null; S.cash -= T.overhead; S.ev = pick(T.events.filter(e => !e.when || e.when(S))); render(); }
  function solve(i) { const o = S.ev.o[i]; o[2](S); say(S.ev.t.toLowerCase() + ': ' + o[0].toLowerCase() + '.'); S.ev = null; S.rep = Math.max(0, Math.min(100, S.rep)); S.turn++;
    if (S.cash < -T.credit) { S.over = true; say(T.bust); } else deal(); render(); }
  function buy() { const n = T.tools[S.tools]; if (!n || S.cash - n[1] < -T.credit) return; S.cash -= n[1]; S.tools++; say('bought: ' + n[0].toLowerCase() + '.'); if (plate) plate.level(S.tools); render(); }

  const stat = (k, v, low) => `<div>${k}<b class="${low ? 'low' : ''}">${v}</b></div>`;
  function view() {
    const top = `<div class="stats">${stat(T.unit, S.turn)}${stat('Cash', usd(S.cash), S.cash < 0)}${stat('Reputation', S.rep, S.rep < 25)}${stat('Skill', S.skill)}${stat(T.toolsLabel, S.tools + ' of ' + T.tools.length)}${stat('Right first time', S.done ? Math.round(S.right / S.done * 100) + '%' : '—')}</div>`;
    if (S.over) return top + `<div class="card alert"><p class="kick">Closed</p><h4>${T.bustTitle}</h4><p>${T.bust} You lasted ${S.turn} ${T.unit.toLowerCase()}s and finished ${S.done} jobs.</p><div class="row"><button class="go" data-a="restart">Start again</button></div></div>`;
    if (S.ev) return top + `<div class="card alert"><p class="kick">Problem · ${T.unit.toLowerCase()} ${S.turn}</p><h4>${S.ev.t}</h4><p>${S.ev.d}</p><div class="row">${S.ev.o.map((o, i) => `<button data-a="solve" data-i="${i}">${o[0]}<small>${o[1]}</small></button>`).join('')}</div></div>`;
    if (S.cur) { const c = S.cur, j = c.job, st = j.stages[c.stage];
      return top + `<div class="card"><p class="kick">${j.warranty ? 'Back under warranty' : j.client} · ${j.item} · stage ${c.stage + 1} of ${j.stages.length}</p><h4>${j.title}</h4><p>${j.brief}</p>
        <h3>${st.q}</h3>${st.clues ? `<ul class="clues">${st.clues.map(([n, t]) => !n || S.tools >= n ? `<li>${t}</li>` : `<li class="locked">With the ${toolName(n).toLowerCase()}, you would see more here.</li>`).join('')}</ul>` : ''}
        <div class="row">${st.options.map((o, i) => { const locked = o.need && S.tools < o.need; return `<button data-a="pick" data-i="${i}" ${locked ? 'disabled' : ''}>${o.t}<small>${[o.cost ? usd(o.cost) + ' in parts' : '', o.hours ? o.hours + ' ' + (T.timeUnit || 'h') : '', locked ? 'needs the ' + toolName(o.need).toLowerCase() : ''].filter(Boolean).join(' · ') || '&nbsp;'}</small></button>`; }).join('')}</div></div>`; }
    let body = '';
    if (S.result) { const r = S.result;
      body = `<div class="card ${r.wrongDx || r.q < .6 ? 'alert' : 'good'}"><p class="kick">${r.wrongDx ? 'The fault was missed' : r.q >= .85 ? 'A master’s work' : 'Done'}</p><h4>${r.j.title}</h4><p>${r.wrongDx ? T.missed : r.q >= .85 ? T.praise : T.fair} ${r.pay ? 'Paid ' + usd(r.pay) + '.' : 'No charge under warranty.'}${r.late ? ' It ran over the ' + T.unit.toLowerCase() + ', and the client noticed.' : ''}</p>
        <h3>What a master would have done</h3><ul class="why">${r.j.stages.map((st, i) => { const best = st.options.reduce((b, o, k) => o.ok > st.options[b].ok ? k : b, 0), mine = r.picks[i]; return `<li><b>${st.q}</b> ${mine === best ? '✓ ' : ''}${st.options[best].t}. ${st.options[best].why}${mine !== best ? ` <i>You chose: ${st.options[mine].t.toLowerCase()}. ${st.options[mine].why}</i>` : ''}</li>`; }).join('')}</ul></div>
        <div class="row"><button class="go" data-a="end">${T.close}<small>Overheads of ${usd(T.overhead)} are paid, and a problem arrives.</small></button></div>`; }
    else body = `<p class="s">${T.intro}</p><h3>${T.offersLabel}</h3><div class="grid">${S.offers.map((o, i) => `<div class="card ${o.warranty ? 'alert' : ''}"><p class="kick">${o.warranty ? 'Back under warranty · no charge' : o.client + ' · ' + usd(o.price)}</p><h4>${o.title}</h4><p class="s">${o.brief}</p><button data-a="take" data-i="${i}">${T.takeLabel}</button></div>`).join('')}</div>
      <div class="row"><button data-a="end">${T.skip}<small>No work taken; overheads still run.</small></button></div>`;
    const next = T.tools[S.tools];
    return top + body + `<h3>${T.toolsLabel}</h3><ul class="tools">${T.tools.map((t, i) => `<li><div><b>${t[0]}</b><small>${t[2]}</small></div>${i < S.tools ? '<span class="in">OWNED</span>' : i === S.tools ? `<button data-a="buy" ${S.cash - t[1] < -T.credit ? 'disabled' : ''}>Buy ${usd(t[1])}</button>` : `<span class="s">${usd(t[1])}</span>`}</li>`).join('')}</ul>
      <h3>Titles</h3><div class="badges">${T.titles.map(t => `<span class="${t[1](S) ? 'on' : ''}">${t[0]}</span>`).join('')}</div>
      <h3>Day book</h3><ul class="log">${S.log.slice(0, 6).map(l => `<li>${l}</li>`).join('') || '<li>Nothing yet.</li>'}</ul><p class="s" style="margin-top:18px">${T.footnote}</p>`; }
  function render() { root.innerHTML = view(); if (plate) { plate.working(!!S.cur); plate.visitor(!S.cur && !S.result && !S.ev && S.offers.length > 0); } }
  root.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a, i = +b.dataset.i;
    if (a === 'take') take(i); else if (a === 'pick') choose(i); else if (a === 'end') endTurn(); else if (a === 'solve') solve(i); else if (a === 'buy') buy(); else if (a === 'restart') { S = fresh(); if (plate) plate.level(1); deal(); render(); } });
  deal(); render();
}
