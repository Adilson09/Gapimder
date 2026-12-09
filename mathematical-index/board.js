/* The board of Carnegie Steel. Shared by the Index section and the full-screen Steel Works page.
   It turns the simulator's pace readings into a treasury. Bad management drains it; when it is empty the board meets
   and asks the player to take the company over by merger and acquisition, or to let it fail.
   Letting it fail ends the game in the Crater Maker (crater/index.html#ending).
   board({ line, run, takt, crater }) → { update(state), reset() }
     line:  element that shows the treasury line (optional)
     run:   run(true|false) resumes or holds the simulator while the board meets
     takt:  puts every station back on takt after a takeover
     crater: address of the ending */

const CSS = `
.bd-line{margin:6px 0 0;font:12px/1.45 var(--mono,ui-monospace,monospace);color:var(--soft,#4f4841)}
.bd-line b{font-weight:600;color:var(--ink,#262321)}.bd-line.low b{color:#a3263b}
.bd-sheet{position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:16px;background:rgba(17,22,34,.46)}
.bd-sheet[hidden]{display:none}
.bd-card{max-width:30rem;width:100%;max-height:calc(100vh - 32px);overflow:auto;background:#fff;color:#151a24;border:1px solid rgba(31,58,138,.35);border-radius:4px;padding:22px 22px 18px;box-shadow:0 18px 50px rgba(0,0,0,.25);font:15px/1.55 var(--sans,system-ui,sans-serif)}
.bd-card .bd-kick{margin:0 0 6px;font:500 12px/1.4 var(--mono,ui-monospace,monospace);letter-spacing:.06em;color:#1f3a8a}
.bd-card h2{margin:0 0 10px;font:600 26px/1.15 var(--serif,Georgia,serif)}
.bd-card p{margin:0 0 12px}
.bd-card dl{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;margin:4px 0 14px;font-size:14px}
.bd-card dt{font:500 12px/1.6 var(--mono,ui-monospace,monospace);color:#1f3a8a}.bd-card dd{margin:0}
.bd-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}
.bd-row button{font:600 14px/1.2 var(--sans,system-ui,sans-serif);padding:10px 14px;border-radius:3px;border:1px solid #1f3a8a;background:#fff;color:#1f3a8a;cursor:pointer}
.bd-row button.bd-go{background:#1f3a8a;color:#fff}
.bd-row button:focus-visible{outline:2px solid #86bbd8;outline-offset:2px}
.bd-small{font-size:12.5px;color:#56606e}
@media (prefers-reduced-motion:reduce){.bd-sheet *{transition:none!important}}`;

const money = m => '$' + Math.round(m).toLocaleString('en-US') + ' million';

export function board(o = {}) {
  if (!document.getElementById('bd-css')) { const s = document.createElement('style'); s.id = 'bd-css'; s.textContent = CSS; document.head.append(s); }
  const sheet = document.createElement('div'); sheet.className = 'bd-sheet'; sheet.hidden = true;
  sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-labelledby', 'bd-h');
  const card = document.createElement('div'); card.className = 'bd-card'; sheet.append(card); document.body.append(sheet);

  let cash = 100, last = 0, open = false, deals = 0, owner = 'Carnegie Steel', sum = 0, n = 0, before = null, lastCost = 100;
  const lineEl = () => typeof o.line === 'function' ? o.line() : o.line;
  const price = () => 480 * Math.pow(1.25, deals), named = () => owner.replace(/^The /, 'the ');

  function show(html, buttons) {
    card.innerHTML = html;
    const row = document.createElement('div'); row.className = 'bd-row';
    for (const [label, fn, main] of buttons) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (main) b.className = 'bd-go'; b.onclick = fn; row.append(b); }
    card.append(row);
    if (!open) { before = document.activeElement; open = true; sheet.hidden = false; if (o.run) o.run(false); }
    row.firstChild.focus();
  }
  function close() { open = false; sheet.hidden = true; last = 0; if (o.run) o.run(true); if (before && before.focus) before.focus(); }

  function meet() {
    const avg = n ? sum / n : lastCost;
    show(`<p class="bd-kick">Board of directors · emergency session</p>
      <h2 id="bd-h">${owner} is failing</h2>
      <p>Cost per tonne has run at <b>${Math.round(avg)}</b> against a best of 100. The treasury is empty and the creditors want an answer tonight.</p>
      <p><b>Do you want to take the company over through a merger and acquisition?</b></p>`,
      [['Yes, make an offer', offer, true], ['No, let it fail', fail]]);
  }
  function offer() {
    const p = price();
    show(`<p class="bd-kick">Mergers and acquisitions · offer to buy</p>
      <h2 id="bd-h">Buy ${named()}</h2>
      <p>You form a holding company and offer to buy the works outright, as J.P. Morgan did with Carnegie Steel in 1901.</p>
      <dl><dt>Price</dt><dd>${money(p)} in bonds and stock</dd>
      <dt>Lead lender</dt><dd>J.P. Morgan &amp; Co. · ${money(p * .6)}</dd>
      <dt>Co-lender</dt><dd>Bank of Jamaica · ${money(p * .4)}</dd>
      <dt>Condition</dt><dd>The new board puts every station back on takt.</dd></dl>
      <p class="bd-small">A game. Prices and lenders’ shares are notional and rise with each rescue.</p>`,
      [['Sign the offer', accept, true], ['Back', meet]]);
  }
  function accept() {
    deals++; owner = deals === 1 ? 'The consolidated works' : 'The consolidated works (rescue ' + deals + ')';
    show(`<p class="bd-kick">Offer accepted</p>
      <h2 id="bd-h">The works is yours</h2>
      <p>J.P. Morgan &amp; Co. and the Bank of Jamaica fund the purchase. Every station returns to takt and the treasury is restored.</p>
      <p>Run it badly again and the board will meet again, at a higher price.</p>`,
      [['Run the works', () => { cash = 100; sum = n = 0; if (o.takt) o.takt(); close(); paint(100); }, true]]);
  }
  function fail() {
    show(`<p class="bd-kick">No buyer · the end of the game</p>
      <h2 id="bd-h">The works falls</h2>
      <p>No one buys ${named()}. Mismanaged, unpaid and abandoned, the plant goes the way of every failed works.</p>`,
      [['Go to the ending', () => { location.href = o.crater || 'crater/index.html#ending'; }, true], ['Back', meet]]);
  }

  function paint(cost) {
    const el = lineEl(); if (!el) return;
    el.className = 'bd-line' + (cash < 30 ? ' low' : '');
    el.innerHTML = `${owner} · treasury <b>${money(Math.max(0, cash) * 4.8)}</b> · cost per tonne ${Math.round(cost)}` + (cash < 30 ? ' · <b>the board is watching</b>' : '');
  }

  return {
    update(st) {
      if (open || !st || !st.pace) return;
      const now = performance.now(), dt = last ? Math.min(1, (now - last) / 1000) : 0; last = now;
      const line = Math.max(.05, st.line), energy = st.pace.reduce((a, p) => a + p * p, 0), cost = (6 + energy) / line / 12 * 100; lastCost = cost;
      if (dt) { cash = Math.min(100, cash + (103 - cost) * .03 * dt); if (cost > 104) { sum += cost; n++; } }
      paint(cost);
      if (cash <= 0) meet();
    },
    reset() { cash = 100; sum = n = 0; paint(100); },
    /* for the supply desk (supply.js): read the treasury, and pay into or out of it */
    cash() { return cash; },
    adjust(d) { if (open) return; cash = Math.min(100, cash + d); paint(lastCost); if (cash <= 0) meet(); }
  };
}
