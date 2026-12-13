'use strict';
/* GAAPMinder: competitors and industry relations inside every research-workstation simulation.
   Renders the `relations` blocks returned by the forecast, trade, validation, portfolio and CGE endpoints.
   Charts go through renderChart (TechanJS on D3 v4) when the page has loaded investment_charts.js. */
window.GaapRelations = (function () {
  const nf = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
  const cf = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
  const tidy = v => Math.abs(v) < 5e-5 ? 0 : v;
  const P = v => v == null || !isFinite(v) ? '—' : nf.format(tidy(v) * 100) + '%';
  const PP = v => v == null || !isFinite(v) ? '—' : (tidy(v) > 0 ? '+' : '') + nf.format(tidy(v) * 100) + ' pp';
  const N = v => v == null || !isFinite(v) ? '—' : nf.format(v);
  const C = v => v == null || !isFinite(v) ? '—' : cf.format(v);
  const track = (e, p) => { try { window.track && window.track(e, p) } catch (x) {} };

  function el(tag, text, parent, cls) { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; if (parent) parent.append(n); return n; }
  function section(parent, title, cls) { const s = el('section', null, parent, 'relations ' + (cls || '')); el('h3', title, s); return s; }
  function note(parent, text) { return el('p', text, parent, 'relations-note'); }
  function grid(parent, head, rows) {
    const wrap = el('div', null, parent, 'scroll relations-table'), t = el('table', null, wrap), h = t.createTHead().insertRow();
    head.forEach(v => { const th = document.createElement('th'); th.textContent = v; h.append(th); });
    const b = t.createTBody(); for (const r of rows) { const tr = b.insertRow(); r.forEach(v => { const td = tr.insertCell(); if (v instanceof Node) td.append(v); else td.textContent = v; }); }
    return t;
  }
  function chart(parent, series, opts) { if (typeof renderChart === 'function') return renderChart(series, Object.assign({ parent }, opts)); return null; }
  function errorBox(parent, rel) { if (!rel) { note(parent, 'Competitor and industry data are unavailable for this result.'); return true; } if (rel.error) { note(parent, rel.error); return true; } return false; }

  /* ---------- shared pieces ---------- */
  function groupLine(parent, g, level) {
    if (!g) return;
    note(parent, 'Competitor group: SIC ' + g.sic + ' (' + (level || 'four-digit SIC') + '), ' + g.firms + ' companies reporting in ' + g.currency + ', group revenue ' + C(g.revenue) + ' million. HHI ' + N(Math.round(g.hhi)) + ', ' + g.concentration + '. ' + (g.note || ''));
  }
  function linkTables(parent, links, upstream) {
    if (!links) { note(parent, 'This industry has no input-output link (unclassified SIC).'); return; }
    note(parent, links.name + ' (' + links.sector + ') in the ' + links.iso + ' ' + links.year + ' input-output table. Each unit of output uses ' + N(links.domestic_input_share) + ' units of domestic inputs; imports supply ' + P(links.import_share) + ' of this product; the output multiplier is ' + N(links.output_multiplier) + '.');
    const ind = upstream ? new Map(upstream.suppliers.map(s => [s.code, s])) : new Map();
    const head = ['Supplier industry', 'Input per unit of output', 'Share of domestic inputs', 'Total requirement (Leontief)'];
    if (upstream) head.push('Induced output from the scenario (' + (upstream.currency || 'same currency') + ' millions)');
    grid(parent, head, links.suppliers.map(s => { const r = [s.code + ' · ' + s.name, N(s.coefficient), P(s.share_of_inputs), N(s.total_requirement)]; if (upstream) r.push(N(ind.get(s.code)?.induced)); return r; }));
    const fd = links.final_demand || {};
    grid(parent, ['Customer', 'Share of domestic output'], links.customers.map(c => [c.code + ' · ' + c.name, P(c.share_of_output)])
      .concat([['Own industry (intermediate)', P(fd.own_industry)], ['Households', P(fd.households)], ['Government', P(fd.government)], ['Investment and inventories', P(fd.investment)], ['Exports', P(fd.exports)]]));
    if (upstream) note(parent, 'The scenario changes simulated revenue by ' + N(upstream.change) + ' million over ' + (upstream.horizon || '') + ' years; through the Leontief inverse that induces ' + N(upstream.total_induced) + ' million of output across supplier industries, including second-round effects inside the own industry. ' + upstream.method);
  }

  /* ---------- statement forecasts ---------- */
  function forecast(parent, rel, ctx) {
    const box = section(parent, 'Competitors and industry relations', 'forecast');
    if (errorBox(box, rel)) return;
    if (rel.structure) return economyStructure(box, rel.structure);
    const c = rel.competitors;
    if (c) {
      note(box, rel.definition + ' Competitor shock ' + P(c.rival_shock) + ', scenario shock ' + P(c.own_shock) + ' a year.');
      grid(box, ['Company', 'Country', 'Simulated', 'Opening revenue', 'Revenue in ' + (ctx.year + ctx.horizon), 'Opening share', 'Ending share', 'Change', 'Fitted log growth'],
        c.firms_table.map(f => [f.name + (f.ticker ? ' (' + f.ticker + ')' : ''), f.country || '—', f.simulated ? 'Scenario' : 'Competitor', N(f.revenue_open), N(f.revenue_end), P(f.share_open), P(f.share_end), PP(f.share_end - f.share_open), P(f.log_growth)]));
      const years = c.hhi_path.map((_, i) => ctx.year + i);
      chart(box, [{ label: 'HHI of SIC ' + c.sic, points: c.hhi_path.map((v, i) => [Date.UTC(years[i], 11, 31), v]) }], { ylabel: 'Herfindahl-Hirschman index, SIC ' + c.sic + ' (' + c.firms + ' companies)', height: 200 });
      const shown = c.firms_table.slice(0, 6);
      note(box, 'The HHI moves from ' + N(Math.round(c.hhi_path[0])) + ' (' + c.concentration_open + ') in ' + ctx.year + ' to ' + N(Math.round(c.hhi_path.at(-1))) + ' (' + c.concentration_end + ') in ' + (ctx.year + ctx.horizon) + '. ' + c.note);
      track('relations_forecast', { sic: c.sic, firms: c.firms, shown: shown.length });
    } else if (rel.definition) note(box, rel.definition);
    if (rel.links) { el('h4', 'Supply chain', box); linkTables(box, rel.links, rel.upstream); }
    note(box, rel.source);
  }
  function economyStructure(box, s) {
    note(box, s.definition);
    grid(box, ['Industry', 'Companies', 'Share of covered revenue', 'Revenue at horizon', 'Industry HHI', 'Largest company', 'Its share', 'Output multiplier', 'Listed revenue / national output'],
      s.sectors.map(r => [r.sector + ' · ' + r.name, r.firms, P(r.share_of_covered), N(r.revenue_end), N(Math.round(r.hhi)), r.leader, P(r.leader_share), N(r.output_multiplier), r.coverage == null ? '—' : P(r.coverage)]));
  }

  /* ---------- equity trade simulation ---------- */
  function trade(parent, rel, currency, main) {
    const box = section(parent, 'Competitors and industry baskets', 'trade');
    if (errorBox(box, rel)) return;
    groupLine(box, rel.group, rel.level);
    note(box, rel.definition);
    grid(box, ['Company', 'Revenue share', 'Rank', 'Net price return, same rule', 'Gross reinvested return', 'Buy and hold'],
      [[rel.firm.name + ' (simulated)', P(rel.firm.share), rel.firm.rank, P(main?.holding_period_return), P(main?.gross_reinvested_return), P(rel.own_buy_and_hold)]].concat(rel.peers.map(p => [p.name + (p.ticker ? ' (' + p.ticker + ')' : ''), P(p.share), p.rank, P(p.net_price_return), P(p.gross_reinvested_return), P(p.buy_and_hold)])));
    if (!rel.peers.length) note(box, 'No rival with daily prices in ' + currency + ' could run the same rule over these dates.');
    if (rel.baskets.length) {
      grid(box, ['Relation', 'Industry', 'Link strength', 'Basket return', 'Members'], rel.baskets.map(b => [b.relation === 'supplier' ? 'Supplier' : 'Customer', b.sector + ' · ' + b.name,
        b.relation === 'supplier' ? N(b.link_strength) + ' input per unit' : P(b.link_strength) + ' of output', P(b.return), b.members.map(m => (m.ticker || m.name) + ' ' + P(m.return)).join(', ') || 'No priced companies']));
    }
    if (rel.partial) note(box, 'Some rivals or baskets were skipped to stay within the request time limit.');
    linkTables(el('details', null, box), rel.links); box.querySelector('details')?.prepend(el('summary', 'Supplier and customer industries'));
    track('relations_trade', { peers: rel.peers.length, baskets: rel.baskets.length });
  }

  /* ---------- machine-learning validation ---------- */
  function validation(parent, rel) {
    const box = section(parent, 'Competitors under the same validation', 'validation');
    if (errorBox(box, rel)) return;
    note(box, rel.definition + ' Competitor level: ' + rel.level + '.');
    grid(box, ['Company', 'Labeled events', 'Mean fold accuracy', 'Mean majority baseline', 'Accuracy less baseline'], rel.peers.map(p => [p.name + (p.ticker ? ' (' + p.ticker + ')' : ''), p.events, P(p.accuracy), P(p.baseline), PP(p.accuracy - p.baseline)]));
    if (!rel.peers.length) note(box, 'No rival had enough priced sessions for the test.');
    if (rel.partial) note(box, 'Some rivals were skipped to stay within the request time limit.');
  }

  /* ---------- portfolio analysis ---------- */
  function portfolio(parent, rel, view, currency, rerun) {
    const box = section(parent, 'Competitors and supply chain of the holdings', 'portfolio');
    if (errorBox(box, rel)) return;
    note(box, rel.definition);
    grid(box, ['Holding', 'Weight', 'Industry', 'SIC', 'Revenue share', 'Rank of', 'Industry HHI', 'Largest rivals'], rel.holdings.map(h => [h.name || h.key, P(h.weight), h.sector ? h.sector + ' · ' + h.sector_name : '—', h.sic || '—', P(h.share), h.rank ? h.rank + ' of ' + h.group_firms : '—', h.hhi == null ? '—' : N(Math.round(h.hhi)), h.rivals.map(r => (r.ticker || r.name) + ' ' + P(r.share)).join(', ') || (h.error || '—')]));
    if (rel.overlap.length) note(box, 'Competitors held together: ' + rel.overlap.map(o => o.a + ' and ' + o.b + ' (SIC ' + o.sic + ', ' + P(o.combined_share) + ' of industry revenue, ' + P(o.combined_weight) + ' of the portfolio)').join('; ') + '.');
    if (rel.link_matrix && rel.sectors.length > 1) {
      el('h4', 'Input-output links between the holdings\' industries (' + rel.iso + ')', box);
      grid(box, ['Supplier ↓ / user →', ...rel.sectors.map(s => s.code)], rel.sectors.map((s, i) => [s.code + ' · ' + s.name, ...rel.link_matrix[i].map(v => N(v))]));
      note(box, 'Each cell is the domestic input from the row industry per unit of output of the column industry.');
    }
    if (rel.shock) {
      const s = rel.shock;
      el('h4', 'Industry demand shock', box);
      const form = el('div', null, box, 'relations-controls');
      const lab = el('label', 'Shocked industry ', form), sel = el('select', null, lab);
      for (const x of rel.sectors) sel.add(new Option(x.code + ' · ' + x.name, x.code));
      if (![...sel.options].some(o => o.value === s.sector)) sel.add(new Option(s.sector + ' · ' + s.name, s.sector));
      sel.value = s.sector;
      const lab2 = el('label', ' Final demand change (%) ', form), inp = el('input', null, lab2); inp.type = 'number'; inp.min = -50; inp.max = 50; inp.step = 1; inp.value = Math.round(s.final_demand_change * 100);
      const b = el('button', 'Recalculate', form); b.type = 'button'; b.onclick = () => rerun && rerun({ shock_sector: sel.value, shock_pct: inp.value });
      note(box, 'A ' + P(s.final_demand_change) + ' change in domestic final demand for ' + s.name + ' moves the portfolio\'s weighted industry output by ' + P(s.weighted_output_change) + '. ' + s.method);
      grid(box, ['Holding', 'Industry', 'Industry output change'], s.holdings.map(h => [h.name || h.key, h.sector, P(h.output_change)]));
      grid(box, ['Most affected industries', 'Output change'], s.largest_effects.map(e => [e.code + ' · ' + e.name, P(e.pct)]));
    }
    const k = rel.competitor_basket;
    if (k) {
      el('h4', 'Competitor basket', box);
      note(box, k.definition + ' Members: ' + k.members.map(m => (m.ticker || m.name) + ' for ' + m.replaces + ' (' + P(m.weight) + ')').join(', ') + '.');
      if (['simulation', 'goals'].includes(view) && k.projection) {
        const s = k.projection;
        note(box, 'Competitor basket: target reached in ' + P(s.probability) + ' of paths; ending below the starting value ' + P(s.loss) + '; median drawdown ' + P(s.median_drawdown) + '.');
        chart(box, [1, 2, 3].map((j, i) => ({ label: ['5th percentile', 'Median', '95th percentile'][i], points: s.paths.map(v => [v[0], v[j]]) })), { xlabel: 'Years', ylabel: 'Competitor basket · ' + currency });
      }
      if (['stress', 'performance', 'checkup', 'diagnostics'].includes(view) || !['simulation', 'goals', 'backtest'].includes(view)) grid(box, ['Historical interval', 'Competitor basket change'], k.stress.map(e => [e.event, P(e.impact)]));
      if (['backtest', 'watch-analysis', 'idea-analyze', 'performance'].includes(view) && k.history.length) chart(box, [{ label: 'Competitor basket', points: k.history.map(v => [Date.parse(v[0]), v[1]]) }], { ylabel: 'Competitor basket · ' + currency });
      if (k.partial) note(box, 'Some rivals were skipped to stay within the request time limit.');
    }
    note(box, rel.source);
    track('relations_portfolio', { view, holdings: rel.holdings.length, overlap: rel.overlap.length });
  }

  /* ---------- historical CGE pilot runs ---------- */
  function pilot(parent, data) {
    parent.replaceChildren();
    const box = section(parent, 'Listed companies in the run\'s sectors', 'pilot');
    if (errorBox(box, data)) return;
    note(box, data.definition);
    for (const s of data.sectors) {
      const label = { AGR: 'Agriculture', IND: 'Industry', SER: 'Services' }[s.sector] || s.sector;
      for (const g of s.currencies) {
        el('h4', label + ' · output volume ' + (s.output_change >= 0 ? '+' : '') + nf.format(s.output_change * 100) + '% · ' + g.firms + ' companies reporting in ' + g.currency, box);
        grid(box, ['Company', 'Industry', 'Latest revenue (millions)', 'Estimated revenue effect'], g.top.map(r => [r.name + (r.ticker ? ' (' + r.ticker + ')' : ''), r.sector + ' · ' + r.sector_name, N(r.revenue), N(r.estimated_revenue_effect)]));
      }
    }
  }

  /* ---------- page hooks ---------- */
  function hookPortfolio() {
    if (typeof window.renderPortfolio !== 'function' || window.renderPortfolio.__relations) return;
    const original = window.renderPortfolio;
    const wrapped = function (id, r) {
      original(id, r);
      if (!r || !r.legs || typeof api !== 'function' || typeof out === 'undefined') return;
      const host = el('div', null, out, 'relations-host');
      const load = async extra => {
        host.replaceChildren(); el('p', 'Loading competitors and industry links…', host, 'relations-note');
        try {
          const opts = typeof formVals === 'function' ? formVals() : {};
          const data = await api('/api/invest/portfolio', Object.assign({}, opts, { legs: JSON.stringify(r.legs.map(({ gvkey, iid, shares, basis }) => ({ gvkey, iid, shares, basis }))), cash: r.book.cash, currency: r.book.currency, relations: 'only' }, extra || {}));
          host.replaceChildren(); portfolio(host, data.relations, id, r.book.currency, load);
        } catch (e) { host.replaceChildren(); note(host, 'Competitor and industry data unavailable: ' + e.message); }
      };
      load();
    };
    wrapped.__relations = true;
    window.renderPortfolio = wrapped;
    try { renderPortfolio = wrapped; } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hookPortfolio); else hookPortfolio();

  return { forecast, trade, validation, portfolio, pilot, linkTables, hookPortfolio };
})();
