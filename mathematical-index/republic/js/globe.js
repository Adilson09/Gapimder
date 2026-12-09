// The Republic · the globe. A D3 orthographic projection of the TopoJSON world (Natural Earth 1:50m via world-atlas),
// drawn on canvas: drag to rotate, scroll to zoom, click a country. The eight modelled polities glow; choosing one
// turns the globe to it and selects its constitution. d3 and topojson are vendored globals (see vendor/LICENSES.md).
const d3 = window.d3, topojson = window.topojson;

// ISO 3166-1 numeric codes of the modelled polities (Athens is placed in Greece).
export const POLITY_ISO = { athens: '300', uk: '826', canada: '124', australia: '036', usa: '840', france: '250', germany: '276', switzerland: '756' };
const ISO_POLITY = Object.fromEntries(Object.entries(POLITY_ISO).map(([k, v]) => [v, k]));

export async function createGlobe(canvas, { onSelect, onHover, labels = {}, url = 'vendor/countries-50m.json' } = {}) {
  const world = await (await fetch(url)).json();
  const countries = topojson.feature(world, world.objects.countries).features;
  const borders = topojson.mesh(world, world.objects.countries, (a, b) => a !== b);
  const land = topojson.feature(world, world.objects.land || world.objects.countries);
  const ctx = canvas.getContext('2d');
  const projection = d3.geoOrthographic().clipAngle(90).precision(0.4);
  const path = d3.geoPath(projection, ctx);
  const graticule = d3.geoGraticule10();
  let W = 0, H = 0, dpr = 1, scale = 1, selected = null, hover = null, spinning = true, last = performance.now();
  const rotation = [-10, -30, 0];

  function resize() {
    const r = canvas.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    draw();
  }
  function fit() { projection.translate([W / 2, H / 2]).scale(Math.min(W, H) * 0.46 * scale).rotate(rotation); }

  function draw(t = performance.now()) {
    if (!W) return; fit();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const [cx, cy] = projection.translate(), R = projection.scale();
    // atmosphere and ocean
    const halo = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.18);
    halo.addColorStop(0, 'rgba(70,170,210,.35)'); halo.addColorStop(1, 'rgba(70,170,210,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 1.18, 0, 2 * Math.PI); ctx.fill();
    const sea = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R);
    sea.addColorStop(0, '#123047'); sea.addColorStop(1, '#06121d');
    ctx.fillStyle = sea; ctx.beginPath(); path({ type: 'Sphere' }); ctx.fill();
    ctx.beginPath(); path(graticule); ctx.strokeStyle = 'rgba(120,200,230,.08)'; ctx.lineWidth = 0.6; ctx.stroke();
    // land
    ctx.beginPath(); path(land); ctx.fillStyle = '#1c4a5e'; ctx.fill();
    // modelled polities
    for (const f of countries) {
      const pid = ISO_POLITY[f.id]; if (!pid) continue;
      ctx.beginPath(); path(f);
      ctx.fillStyle = pid === selected ? 'rgba(126,232,255,.85)' : pid === hover ? 'rgba(126,232,255,.6)' : 'rgba(90,200,230,.38)'; ctx.fill();
    }
    if (hover && !ISO_POLITY[hover]) { const f = countries.find(c => c.id === hover); if (f) { ctx.beginPath(); path(f); ctx.fillStyle = 'rgba(126,232,255,.18)'; ctx.fill(); } }
    // borders with a glow
    ctx.beginPath(); path(borders); ctx.strokeStyle = 'rgba(126,232,255,.25)'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.strokeStyle = 'rgba(160,236,255,.75)'; ctx.lineWidth = 0.55; ctx.stroke();
    ctx.beginPath(); path({ type: 'Sphere' }); ctx.strokeStyle = 'rgba(126,232,255,.5)'; ctx.lineWidth = 1; ctx.stroke();
    // labels and a pulsing ring on the selected polity
    ctx.font = '600 13px "IBM Plex Sans", system-ui, sans-serif'; ctx.textAlign = 'center';
    for (const [pid, iso] of Object.entries(POLITY_ISO)) {
      const f = countries.find(c => c.id === iso); if (!f) continue;
      const centroid = pid === 'usa' ? [-98, 39] : pid === 'canada' ? [-100, 56] : pid === 'france' ? [2.4, 46.6] : pid === 'athens' ? [23.7, 38] : d3.geoCentroid(f);
      const rot = projection.rotate(); const dist = d3.geoDistance(centroid, [-rot[0], -rot[1]]); if (dist > Math.PI / 2 - 0.05) continue;
      const [x, y] = projection(centroid);
      if (pid === selected) {
        const p = (t / 900) % 1;
        ctx.beginPath(); ctx.arc(x, y, 6 + p * 18, 0, 2 * Math.PI); ctx.strokeStyle = `rgba(230,250,255,${1 - p})`; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, 5, 0, 2 * Math.PI); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      } else { ctx.beginPath(); ctx.arc(x, y, 3, 0, 2 * Math.PI); ctx.fillStyle = '#bff3ff'; ctx.fill(); }
      const text = labels[pid] || pid;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(4,14,22,.85)'; ctx.strokeText(text, x, y - 10); ctx.fillStyle = pid === selected ? '#ffffff' : '#cdefff'; ctx.fillText(text, x, y - 10);
    }
  }

  // interaction: drag rotates (versor-free, simple lon/lat drag), wheel zooms, click selects
  let dragging = false, moved = 0, start = null;
  canvas.addEventListener('pointerdown', e => { dragging = true; moved = 0; spinning = false; start = [e.clientX, e.clientY, rotation[0], rotation[1]]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (dragging) {
      const k = 75 / projection.scale(); moved += Math.abs(e.movementX) + Math.abs(e.movementY);
      rotation[0] = start[2] + (e.clientX - start[0]) * k * 2; rotation[1] = Math.max(-80, Math.min(80, start[3] - (e.clientY - start[1]) * k * 2)); draw(); return;
    }
    const f = pick(e); const id = f?.id || null; if (id !== hover) { hover = id; onHover?.(f ? { name: f.properties.name, polity: ISO_POLITY[f.id] || null } : null); draw(); }
    canvas.style.cursor = f ? 'pointer' : 'grab';
  });
  canvas.addEventListener('pointerup', e => { dragging = false; if (moved < 5) { const f = pick(e); if (f) { const pid = ISO_POLITY[f.id]; onSelect?.({ name: f.properties.name, polity: pid || null }); if (pid) select(pid); } } });
  canvas.addEventListener('pointerleave', () => { hover = null; onHover?.(null); draw(); });
  canvas.addEventListener('wheel', e => { e.preventDefault(); scale = Math.max(0.7, Math.min(6, scale * Math.exp(-e.deltaY * 0.0012))); draw(); }, { passive: false });
  function pick(e) {
    const r = canvas.getBoundingClientRect(); const ll = projection.invert([e.clientX - r.left, e.clientY - r.top]);
    if (!ll || d3.geoDistance(ll, [-projection.rotate()[0], -projection.rotate()[1]]) > Math.PI / 2) return null;
    return countries.find(f => d3.geoContains(f, ll)) || null;
  }
  // turn the globe to a polity with an eased transition
  function select(pid, { animate = true } = {}) {
    selected = pid; spinning = false; const f = countries.find(c => c.id === POLITY_ISO[pid]); if (!f) return;
    const c = pid === 'usa' ? [-98, 39] : pid === 'canada' ? [-100, 56] : pid === 'france' ? [2.4, 46.6] : pid === 'athens' ? [23.7, 38] : d3.geoCentroid(f);
    const from = [...rotation], to = [-c[0], -c[1] * 0.85, 0];
    if (to[0] - from[0] > 180) from[0] += 360; if (from[0] - to[0] > 180) from[0] -= 360;
    if (!animate) { rotation.splice(0, 3, ...to); draw(); return; }
    const t0 = performance.now(), dur = 1100;
    const step = now => { const u = Math.min(1, (now - t0) / dur), e = d3.easeCubicInOut(u); for (let i = 0; i < 3; i++) rotation[i] = from[i] + (to[i] - from[i]) * e; draw(now); if (u < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  // idle spin and the pulse on the selected polity
  const loop = now => { const dt = now - last; last = now; if (spinning && !dragging) rotation[0] += dt * 0.006; if (spinning || selected) draw(now); raf = requestAnimationFrame(loop); };
  let raf = requestAnimationFrame(loop);
  new ResizeObserver(resize).observe(canvas); resize();
  return { select, countries: countries.length, stop: () => cancelAnimationFrame(raf) };
}
