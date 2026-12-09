// Aurivane Fjord Campus: discrete-event production simulation. Pure logic: no DOM, no three, no imports.
//
// API
//   const sim = createSim({ stations, aircraft, clients, seed = 7, shifts = 2, rates = null, warmupDays = 420,
//                           openDate = '2026-10-01', wipCap = null, overtimeCostPerDay = 0.6 })
//     stations  STATIONS from js/data/brand.js ({ id, name, short, bays, days: [Nordet, Suroît, Special mission] })
//     aircraft  AIRCRAFT ({ id, name, family, priceUSDm, ratePerYear })
//     clients   CLIENTS ({ name, city, orders: { modelId: count } })
//     rates     { modelId: aircraft per year } (default: each aircraft.ratePerYear)
//     openDate  calendar date (UTC, 'YYYY-MM-DD') of the moment the warm-up ends, i.e. when the page opens
//     wipCap    most airframes allowed inside the line at once (CONWIP release; default round(1.25 × total bays)).
//               Orders beyond it wait in the order book (station -1), so an overloaded line grows its order book
//               and the queue in front of its bottleneck instead of flooding every hall.
//   sim.step(days)          advance the clock by `days` (float). Cheap: 3 simulated years run in a few ms.
//   sim.day                 current simulation day (float; 0 = start of warm-up, warmupDays = page open)
//   sim.jobs                active jobs (order book + line), oldest first. Delivered jobs leave this list
//                           at the end of the step() that delivers them; see sim.delivered.
//   sim.events              readable log, newest last, last 200: { day, type, text, serial?, station? }
//                           type: 'order' | 'start' | 'delivery' | 'supplier' | 'quality' | 'weather' | 'plan'
//   sim.delivered           recent deliveries (last ~400 days), newest last:
//                           { id, serial, model, client, orderDay, startDay, dueDay, day, onTime, priceUSDm }
//   sim.kpis()              { day, date, year, wip, orderBook, wipByStation[], queueByStation[], busyByStation[],
//                             utilisation[] (occupied-bay fraction, rolling 60 days), load[] (demand ÷ capacity at
//                             the current rates, shifts and overtime), deliveredYTD, deliveredByModel{} (YTD),
//                             deliveredTotal, deliveredLast30, avgCycleDays (start→delivery, last 365 days),
//                             onTimePct (last 365 days), backlog (orders not yet delivered), revenueUSDmYTD,
//                             overtimeCostUSDmYTD, bottleneck (station id with the longest queue; ties and empty
//                             queues fall back to the highest utilisation), shifts, overtime, rates{} }
//   sim.capacity()          per station { id, load, bays, capacityPerYear } at the current settings (no randomness)
//   sim.setRate(id, perYear) Poisson order rate for one model (0 stops orders)
//   sim.setShifts(n)        1, 2 or 3 shifts: processing time × 1.6, × 1, × 0.72 (in-process work rescales)
//   sim.setOvertime(bool)   processing time × 0.88 while on, at overtimeCostPerDay (US$ M per day at 2 shifts)
//   sim.snapshot() / sim.restore(s)   plain JSON-safe copy of the entire state (RNG included)
//   sim.date(day?)          { iso, y, m, d, label } calendar date of a sim day (default: now)
//   sim.familyIndex(modelId) 0 Nordet, 1 Suroît, 2 Special mission
//
// Job: { id, serial ('N15-0123'), model (id), client (index into clients), station (index; -1 in the order book;
//        'done' once delivered), bay (index while in a bay, -1 while queued or in the order book),
//        progress 0..1 at the current station, orderDay, startDay (entered the line; null in the order book),
//        dueDay (contract delivery day), rework (count), history [{ station, in, start, out }] }
//   A job at a station with bay -1 is queued there (FIFO) waiting for a free bay.
//
// Model: orders arrive per model by a Poisson process; each gets a client weighted by that client's orders for the
// model. Jobs visit every station in order; processing time is triangular(0.8m, m, 1.35m), m = station days for the
// job's family, scaled by shifts and overtime. Disruptions: supplier late (adds days at fabrication or wing),
// quality escape (rework at the station), weather (flight test pauses; more often in winter). Seeded Park–Miller
// RNG: a seed reproduces a run exactly. The line is pre-seeded near steady state and then warmed up.

const FAMILIES = ['Nordet', 'Suroît', 'Special mission'];
const SHIFT_FACTOR = { 1: 1.6, 2: 1, 3: 0.72 };
const OVERTIME_FACTOR = 0.88;
const DAY_MS = 86400000;
const UTIL_WINDOW = 60;
const RING = 64;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const SUPPLIER_PARTS = ['titanium wing fittings', 'machined spar caps', 'flap-track forgings', 'composite fairing panels', 'fuel-tank sealant', 'fastener kits', 'skin panels', 'slat actuators'];
const QUALITY = {
  fab: ['a spar cap with a machining step', 'porosity in a composite fairing', 'fastener holes out of position'],
  wing: ['sealant voids in the wing box', 'a fuel-probe harness chafing', 'a gap on the flap track'],
  fuse: ['skin step at a barrel join', 'a floor beam drilled oversize', 'a frame clip missing fasteners'],
  fal: ['a wing-to-body fairing gap', 'an engine mount torque record missing', 'a gear door rigging error'],
  sys: ['a harness continuity fault', 'an avionics software load mismatch', 'a hydraulic leak at a fitting'],
  int: ['a veneer grain mismatch', 'a galley fit out of tolerance', 'a seat track misaligned'],
  pnt: ['a paint run on the tail band', 'orange peel in the clearcoat', 'a cheat-line edge out of tolerance'],
  flt: ['a cabin pressure controller fault', 'an autopilot gain out of tolerance'],
  dlv: ['a missing logbook entry'],
};
const WEATHER_WINTER = ['freezing fog over the runway', 'snow squalls', 'low ceilings', 'blowing snow on the runway', 'freezing drizzle'];
const WEATHER_SUMMER = ['low ceilings', 'gusty crosswinds over the runway', 'thunderstorms', 'fog rolling in from the fjord'];

function familyOf(a) {
  const f = FAMILIES.indexOf(a.family);
  return f < 0 ? 0 : f;
}

export function createSim({ stations, aircraft, clients, seed = 7, shifts = 2, rates = null, warmupDays = 420,
  openDate = '2026-10-01', wipCap = null, overtimeCostPerDay = 0.6 } = {}) {
  if (!stations || !aircraft || !clients) throw new Error('createSim needs stations, aircraft and clients');
  const NS = stations.length;
  const NM = aircraft.length;
  const fam = aircraft.map(familyOf);
  const modelIndex = Object.fromEntries(aircraft.map((a, i) => [a.id, i]));
  const totalBays = stations.reduce((s, x) => s + x.bays, 0);
  const cap = wipCap || Math.round(totalBays * 1.25);
  const od = /^(\d{4})-(\d{2})-(\d{2})$/.exec(openDate) || [0, 2026, 10, 1];
  const epochMs = Date.UTC(+od[1], +od[2] - 1, +od[3]) - warmupDays * DAY_MS;

  // Client weights per model (by firm orders); fallback uniform.
  const clientWeights = aircraft.map((a) => clients.map((c) => (c.orders && c.orders[a.id]) || 0));
  // Quoted lead time per model: mean flow at two shifts plus a planning margin.
  const quoteLead = aircraft.map((a, i) => Math.round(stations.reduce((s, st) => s + st.days[fam[i]], 0) * 1.05 * 1.25 + 60));

  let S = null; // the whole state (plain data so snapshot/restore is a structured copy)

  // ── RNG (Park–Miller minimal standard) ──
  const rand = () => (S.rng = (S.rng * 16807) % 2147483647) / 2147483647;
  const tri = (m) => {
    const a = 0.8 * m, c = m, b = 1.35 * m, u = rand();
    return u < (c - a) / (b - a) ? a + Math.sqrt(u * (b - a) * (c - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - c));
  };
  const expo = (mean) => -Math.log(1 - rand()) * mean;
  const pick = (arr) => arr[Math.min(arr.length - 1, Math.floor(rand() * arr.length))];
  const weighted = (w) => {
    let tot = 0;
    for (const x of w) tot += x;
    if (tot <= 0) return Math.min(w.length - 1, Math.floor(rand() * w.length));
    let u = rand() * tot;
    for (let i = 0; i < w.length; i++) { u -= w[i]; if (u < 0) return i; }
    return w.length - 1;
  };

  // ── Event heap (time, then insertion order) ──
  const less = (a, b) => a.t < b.t || (a.t === b.t && a.s < b.s);
  function push(t, k, a, v) {
    const h = S.heap, e = { t, k, a, v, s: S.evSeq++ };
    h.push(e);
    let i = h.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (!less(h[i], h[p])) break; [h[i], h[p]] = [h[p], h[i]]; i = p; }
  }
  function pop() {
    const h = S.heap, top = h[0], last = h.pop();
    if (h.length) {
      h[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < h.length && less(h[l], h[m])) m = l;
        if (r < h.length && less(h[r], h[m])) m = r;
        if (m === i) break;
        [h[i], h[m]] = [h[m], h[i]]; i = m;
      }
    }
    return top;
  }

  // ── Calendar ──
  function date(day = S.day) {
    const dt = new Date(epochMs + Math.floor(day + 1e-6) * DAY_MS);
    const y = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1, d = dt.getUTCDate();
    return { iso: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, y, m, d, label: `${d} ${MONTHS[m - 1]} ${y}` };
  }
  const yearOf = (day) => new Date(epochMs + Math.floor(day + 1e-6) * DAY_MS).getUTCFullYear();
  const timeFactor = () => (SHIFT_FACTOR[S.shifts] || 1) * (S.overtime ? OVERTIME_FACTOR : 1);

  // ── Log ──
  function log(type, text, extra) {
    S.events.push(Object.assign({ day: +S.day.toFixed(2), type, text }, extra));
    if (S.events.length > 200) S.events.splice(0, S.events.length - 200);
  }

  const jobById = new Map();
  const job = (id) => jobById.get(id);
  const stName = (i) => stations[i].name;
  const clientLabel = (ci) => clients[ci] ? `${clients[ci].name}${clients[ci].city ? ', ' + clients[ci].city : ''}` : 'a client';

  function newJob(mi, orderDay) {
    const a = aircraft[mi];
    const n = (S.serialNext[a.id] = (S.serialNext[a.id] || 1) + 1) - 1;
    const j = {
      id: S.nextId++, serial: `${a.id.toUpperCase()}-${String(n).padStart(4, '0')}`, model: a.id,
      client: weighted(clientWeights[mi]), station: -1, bay: -1, progress: 0,
      orderDay: +orderDay.toFixed(2), startDay: null, dueDay: Math.round(orderDay + quoteLead[mi]), rework: 0,
      history: [], _mi: mi, _t0: 0, _p0: 0, _t1: 0, _v: 0,
    };
    S.jobs.push(j);
    jobById.set(j.id, j);
    return j;
  }

  // progress of a job in a bay at time t
  function progAt(j, t) {
    if (j.bay < 0) return 0;
    if (t <= j._t0) return j._p0;
    if (j._t1 <= j._t0) return 1;
    return Math.min(1, j._p0 + (1 - j._p0) * (t - j._t0) / (j._t1 - j._t0));
  }

  function lineWip() {
    let n = 0;
    for (const j of S.jobs) if (typeof j.station === 'number' && j.station >= 0) n++;
    return n;
  }

  // ── Flow ──
  function enqueue(j, s, t) {
    j.station = s; j.bay = -1; j.progress = 0;
    j.history.push({ station: s, in: +t.toFixed(2), start: null, out: null });
    S.queues[s].push(j.id);
  }

  function startAt(s, b, j, t) {
    S.bays[s][b] = j.id;
    j.bay = b;
    const h = j.history[j.history.length - 1];
    h.start = +t.toFixed(2);
    const st = stations[s];
    let dur = tri(st.days[fam[j._mi]]) * timeFactor();
    if ((st.id === 'fab' || st.id === 'wing') && rand() < 0.06) {
      const extra = 2 + Math.floor(rand() * 8);
      dur += extra;
      log('supplier', `Supplier late: ${pick(SUPPLIER_PARTS)} for ${j.serial}. ${st.short || st.name} adds ${extra} days.`, { serial: j.serial, station: st.id });
    }
    let t0 = t;
    if (st.id === 'flt' && S.pausedUntil > t) t0 = S.pausedUntil;
    j._t0 = t0; j._p0 = 0; j._t1 = t0 + dur; j._v++;
    j.progress = 0;
    push(j._t1, 'fin', j.id, j._v);
  }

  function fill(s, t) {
    const q = S.queues[s], bays = S.bays[s];
    for (let b = 0; b < bays.length && q.length; b++) {
      if (bays[b] === null) startAt(s, b, job(q.shift()), t);
    }
  }

  function release(t) {
    let wip = lineWip();
    while (S.orderBook.length && wip < cap) {
      const j = job(S.orderBook.shift());
      j.startDay = +t.toFixed(2);
      enqueue(j, 0, t);
      wip++;
    }
    fill(0, t);
  }

  function finish(j, t) {
    const s = j.station, st = stations[s];
    // Quality escape: rework in the same bay.
    if (j._rw !== true && rand() < 0.025) {
      const m = st.days[fam[j._mi]];
      const d = Math.max(1, m * (0.15 + rand() * 0.25) * timeFactor());
      j.rework++; j._rw = true;
      j._t0 = t; j._p0 = 0.82; j._t1 = t + d; j._v++;
      push(j._t1, 'fin', j.id, j._v);
      log('quality', `Quality escape at ${st.short || st.name}: ${pick(QUALITY[st.id] || QUALITY.fal)} on ${j.serial}. Rework adds ${Math.round(d)} day${Math.round(d) === 1 ? '' : 's'}.`, { serial: j.serial, station: st.id });
      return;
    }
    j._rw = false;
    S.bays[s][j.bay] = null;
    j.history[j.history.length - 1].out = +t.toFixed(2);
    j.progress = 1;
    if (s === NS - 1) deliver(j, t);
    else { enqueue(j, s + 1, t); fill(s + 1, t); }
    fill(s, t);
  }

  function deliver(j, t) {
    j.station = 'done'; j.bay = -1;
    const a = aircraft[j._mi];
    const rec = { id: j.id, serial: j.serial, model: j.model, client: j.client, orderDay: j.orderDay, startDay: j.startDay,
      dueDay: j.dueDay, day: +t.toFixed(2), onTime: t <= j.dueDay + 0.5, priceUSDm: a.priceUSDm || 0, history: j.history };
    S.delivered.push(rec);
    S.deliveredTotal++;
    S.deliveredByModelTotal[j.model] = (S.deliveredByModelTotal[j.model] || 0) + 1;
    const y = yearOf(t);
    const Y = (S.years[y] = S.years[y] || { count: 0, byModel: {}, revenue: 0, ot: 0 });
    Y.count++; Y.byModel[j.model] = (Y.byModel[j.model] || 0) + 1; Y.revenue += rec.priceUSDm;
    S.doneIds.push(j.id);
    log('delivery', `Delivered ${j.serial}, ${a.name}, to ${clientLabel(j.client)}.`, { serial: j.serial, station: stations[NS - 1].id });
    release(t);
  }

  function weather(t) {
    const month = date(t).m;
    const winter = month >= 11 || month <= 3;
    if (rand() < 0.8) {
      const d = 1 + Math.floor(rand() * (winter ? 3 : 2));
      const fs = stations.findIndex((x) => x.id === 'flt');
      if (fs >= 0) {
        const from = Math.max(S.pausedUntil, t);
        for (const id of S.bays[fs]) {
          if (id === null) continue;
          const j = job(id);
          if (j._t0 >= t) { j._t0 += d; j._t1 += d; }
          else { j._p0 = progAt(j, t); j._t0 = t + d; j._t1 += d; }
          j._v++;
          push(j._t1, 'fin', j.id, j._v);
        }
        S.pausedUntil = from + d;
        log('weather', `Weather: ${pick(winter ? WEATHER_WINTER : WEATHER_SUMMER)}. Flight test paused ${d} day${d > 1 ? 's' : ''}.`, { station: 'flt' });
      }
    }
    push(t + expo(winter ? 9 : 24), 'wx', 0, 0);
  }

  function scheduleArrival(mi, t) {
    const r = S.rates[aircraft[mi].id] || 0;
    S.arrV[mi]++;
    if (r > 0) push(t + expo(365 / r), 'arr', mi, S.arrV[mi]);
  }

  function arrival(mi, t) {
    const j = newJob(mi, t);
    S.orderBook.push(j.id);
    log('order', `New order: ${aircraft[mi].name} for ${clientLabel(j.client)}.`, { serial: j.serial });
    release(t);
    scheduleArrival(mi, t);
  }

  // ── Time integration for utilisation and overtime cost ──
  function integrate(t) {
    while (S.lastT < t) {
      const d = Math.floor(S.lastT + 1e-9);
      const end = Math.min(t, d + 1);
      const dt = end - S.lastT;
      const k = d % RING;
      if (S.ringDay[k] !== d) { S.ringDay[k] = d; S.ringTime[k] = 0; for (let s = 0; s < NS; s++) S.ringBusy[s][k] = 0; }
      S.ringTime[k] += dt;
      for (let s = 0; s < NS; s++) {
        let busy = 0;
        for (const id of S.bays[s]) if (id !== null) busy++;
        S.ringBusy[s][k] += busy * dt;
      }
      if (S.overtime) {
        const y = yearOf(S.lastT);
        const Y = (S.years[y] = S.years[y] || { count: 0, byModel: {}, revenue: 0, ot: 0 });
        Y.ot += overtimeCostPerDay * (S.shifts / 2) * dt;
      }
      S.lastT = end;
    }
  }

  function updateProgress() {
    for (const j of S.jobs) if (typeof j.station === 'number' && j.station >= 0) j.progress = +progAt(j, S.day).toFixed(4);
  }

  function step(days) {
    if (!(days > 0)) { updateProgress(); return api; }
    const tEnd = S.day + days;
    while (S.heap.length && S.heap[0].t <= tEnd) {
      const e = pop();
      integrate(e.t);
      S.day = e.t;
      if (e.k === 'fin') { const j = job(e.a); if (j && j._v === e.v && j.bay >= 0) finish(j, e.t); }
      else if (e.k === 'arr') { if (S.arrV[e.a] === e.v) arrival(e.a, e.t); }
      else if (e.k === 'wx') weather(e.t);
    }
    integrate(tEnd);
    S.day = tEnd;
    if (S.doneIds.length) {
      const done = new Set(S.doneIds);
      S.jobs = S.jobs.filter((j) => !done.has(j.id));
      for (const id of S.doneIds) jobById.delete(id);
      S.doneIds = [];
    }
    // Keep about 400 days of delivery records for rolling KPIs.
    const cut = S.day - 400;
    let k = 0;
    while (k < S.delivered.length && (S.delivered[k].day < cut || S.delivered.length - k > 3000)) k++;
    if (k) S.delivered.splice(0, k);
    updateProgress();
    return api;
  }

  // Rescale remaining processing time of every job in a bay (shift and overtime changes).
  function rescale(ratio) {
    const t = S.day;
    for (let s = 0; s < NS; s++) {
      for (const id of S.bays[s]) {
        if (id === null) continue;
        const j = job(id);
        if (j._t0 > t) { j._t1 = j._t0 + (j._t1 - j._t0) * ratio; }
        else { const p = progAt(j, t); const rem = Math.max(0, j._t1 - t); j._p0 = p; j._t0 = t; j._t1 = t + rem * ratio; }
        j._v++;
        push(j._t1, 'fin', j.id, j._v);
      }
    }
  }

  function setShifts(n) {
    n = Math.max(1, Math.min(3, Math.round(n)));
    if (n === S.shifts) return api;
    const before = timeFactor();
    S.shifts = n;
    rescale(timeFactor() / before);
    log('plan', `Campus moves to ${n} shift${n > 1 ? 's' : ''}.`);
    return api;
  }

  function setOvertime(on) {
    on = !!on;
    if (on === S.overtime) return api;
    const before = timeFactor();
    S.overtime = on;
    rescale(timeFactor() / before);
    log('plan', on ? 'Overtime authorized across the campus.' : 'Overtime ends.');
    return api;
  }

  function setRate(id, perYear) {
    const mi = modelIndex[id];
    if (mi === undefined) return api;
    perYear = Math.max(0, +perYear || 0);
    if (perYear === S.rates[id]) return api;
    S.rates[id] = perYear;
    scheduleArrival(mi, S.day); // memoryless: resample the next order at the new rate
    log('plan', `${aircraft[mi].name} order rate set to ${Math.round(perYear * 10) / 10} a year.`);
    return api;
  }

  function capacity() {
    const tf = timeFactor();
    return stations.map((st, s) => {
      let demand = 0; // bay-days per year
      for (let mi = 0; mi < NM; mi++) demand += (S.rates[aircraft[mi].id] || 0) * st.days[fam[mi]] * 1.05 * tf;
      const total = Object.values(S.rates).reduce((a, b) => a + b, 0) || 1;
      const meanDays = demand / total;
      return { id: st.id, bays: st.bays, load: +(demand / (st.bays * 365)).toFixed(3), capacityPerYear: Math.round(st.bays * 365 / Math.max(0.01, meanDays)) };
    });
  }

  function kpis() {
    const day = S.day, cal = date(day), Y = S.years[cal.y] || { count: 0, byModel: {}, revenue: 0, ot: 0 };
    const wipByStation = new Array(NS).fill(0), queueByStation = new Array(NS).fill(0), busyByStation = new Array(NS).fill(0);
    let wip = 0;
    for (const j of S.jobs) {
      if (typeof j.station !== 'number' || j.station < 0) continue;
      wip++; wipByStation[j.station]++;
      if (j.bay < 0) queueByStation[j.station]++; else busyByStation[j.station]++;
    }
    const utilisation = stations.map((st, s) => {
      let busy = 0, time = 0;
      for (let k = 0; k < RING; k++) {
        const d = S.ringDay[k];
        if (d === -1 || d <= day - UTIL_WINDOW - 1 || d > day) continue;
        busy += S.ringBusy[s][k]; time += S.ringTime[k];
      }
      return time > 0 ? +(busy / (time * st.bays)).toFixed(3) : 0;
    });
    let last30 = 0, n365 = 0, cyc = 0, onTime = 0;
    for (const r of S.delivered) {
      if (r.day > day - 30) last30++;
      if (r.day > day - 365) { n365++; cyc += r.day - r.startDay; if (r.onTime) onTime++; }
    }
    let bn = 0;
    for (let s = 1; s < NS; s++) {
      if (queueByStation[s] > queueByStation[bn] || (queueByStation[s] === queueByStation[bn] && utilisation[s] > utilisation[bn])) bn = s;
    }
    return {
      day: +day.toFixed(2), date: cal.iso, dateLabel: cal.label, year: cal.y,
      wip, orderBook: S.orderBook.length, wipByStation, queueByStation, busyByStation, utilisation,
      load: capacity().map((c) => c.load),
      deliveredYTD: Y.count, deliveredByModel: Object.fromEntries(aircraft.map((a) => [a.id, Y.byModel[a.id] || 0])),
      deliveredTotal: S.deliveredTotal, deliveredLast30: last30,
      avgCycleDays: n365 ? +(cyc / n365).toFixed(1) : 0,
      onTimePct: n365 ? +(100 * onTime / n365).toFixed(1) : 100,
      backlog: S.jobs.length, revenueUSDmYTD: +Y.revenue.toFixed(1), overtimeCostUSDmYTD: +Y.ot.toFixed(1),
      bottleneck: stations[bn].id, shifts: S.shifts, overtime: S.overtime, rates: { ...S.rates },
    };
  }

  function snapshot() {
    const copy = typeof structuredClone === 'function' ? structuredClone(S) : JSON.parse(JSON.stringify(S));
    return copy;
  }

  function restore(s) {
    S = typeof structuredClone === 'function' ? structuredClone(s) : JSON.parse(JSON.stringify(s));
    jobById.clear();
    for (const j of S.jobs) jobById.set(j.id, j);
    return api;
  }

  // ── Initial state: pre-seed the line near steady state, then warm up ──
  function init() {
    S = {
      day: 0, lastT: 0, rng: ((seed % 2147483647) + 2147483647) % 2147483647 || 1, evSeq: 0, nextId: 1,
      shifts: Math.max(1, Math.min(3, Math.round(shifts))), overtime: false,
      rates: Object.fromEntries(aircraft.map((a) => [a.id, rates && rates[a.id] !== undefined ? +rates[a.id] : (a.ratePerYear || 0)])),
      serialNext: {}, jobs: [], orderBook: [], queues: stations.map(() => []), bays: stations.map((st) => new Array(st.bays).fill(null)),
      heap: [], arrV: new Array(NM).fill(0), delivered: [], deliveredTotal: 0, deliveredByModelTotal: {}, years: {}, doneIds: [],
      ringDay: new Array(RING).fill(-1), ringTime: new Array(RING).fill(0), ringBusy: stations.map(() => new Array(RING).fill(0)),
      events: [], pausedUntil: 0,
    };
    for (let i = 0; i < 6; i++) rand();
    // Mature programme: serials continue from earlier production.
    aircraft.forEach((a, mi) => { S.serialNext[a.id] = 1 + Math.round((a.ratePerYear || 4) * 3.5) + mi * 3; });
    // Pre-seed: occupy bays in proportion to steady-state load, latest stations first (older serials).
    const load = capacity();
    const totalRate = Object.values(S.rates).reduce((a, b) => a + b, 0);
    const rw = aircraft.map((a) => S.rates[a.id] || 0);
    if (totalRate > 0) {
      for (let s = NS - 1; s >= 0; s--) {
        const st = stations[s];
        const n = Math.min(st.bays, Math.round(st.bays * Math.min(0.92, load[s].load)));
        for (let b = 0; b < n; b++) {
          const mi = weighted(rw.map((r, i) => r * st.days[fam[i]]));
          const u = rand();
          // Synthesise the path so far, ending at day 0 partway through station s.
          let t = -u * st.days[fam[mi]];
          const path = [];
          for (let k = s - 1; k >= 0; k--) {
            const d = stations[k].days[fam[mi]];
            path.unshift({ station: k, in: +(t - d - 1).toFixed(2), start: +(t - d).toFixed(2), out: +t.toFixed(2) });
            t -= d + 1;
          }
          const j = newJob(mi, t - 20);
          j.startDay = +t.toFixed(2);
          j.history = path;
          j.history.push({ station: s, in: +(-u * st.days[fam[mi]]).toFixed(2), start: +(-u * st.days[fam[mi]]).toFixed(2), out: null });
          j.station = s; j.bay = b; S.bays[s][b] = j.id;
          const rem = tri(st.days[fam[mi]]) * timeFactor() * (1 - u);
          j._t0 = 0; j._p0 = u; j._t1 = rem; j._v = 1; j.progress = u;
          push(rem, 'fin', j.id, 1);
        }
      }
      // Older jobs first in the list, like the order book.
      S.jobs.sort((a, b) => a.orderDay - b.orderDay);
    }
    for (let mi = 0; mi < NM; mi++) scheduleArrival(mi, 0);
    push(expo(14), 'wx', 0, 0);
    if (warmupDays > 0) step(warmupDays);
    // The warm-up's log is history; keep it but mark the opening.
    log('plan', `Fjord Campus on ${date().label}: ${lineWip()} airframes in work, ${S.shifts} shift${S.shifts > 1 ? 's' : ''}.`);
  }

  const api = {
    step, kpis, capacity, setRate, setShifts, setOvertime, snapshot, restore, date,
    familyIndex: (id) => fam[modelIndex[id]] ?? 0,
    get day() { return S.day; },
    get jobs() { return S.jobs; },
    get events() { return S.events; },
    get delivered() { return S.delivered; },
    get stations() { return stations; },
    get wipCap() { return cap; },
  };
  init();
  return api;
}
