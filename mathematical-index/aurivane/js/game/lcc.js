// Lambert conformal conic projection (spherical form) used for the Bespoke Cars Canada map.
// Defaults follow the Statistics Canada Lambert: standard parallels 49° N and 77° N, origin 63.390675° N, 91.866667° W.
// Pure: no DOM. tools/make-canada.mjs uses it to build data/canada.json; js/game/map.js projects cities with it.
const R = Math.PI / 180;

export const STATCAN_LCC = { lat1: 49, lat2: 77, lat0: 63.390675, lon0: -91.866667 };

// makeLcc(params) → project([lon, lat]) → [x, y] on the unit sphere, y north-up.
export function makeLcc({ lat1, lat2, lat0, lon0 } = STATCAN_LCC) {
  const p1 = lat1 * R, p2 = lat2 * R, p0 = lat0 * R;
  const t = (p) => Math.tan(Math.PI / 4 + p / 2);
  const n = Math.log(Math.cos(p1) / Math.cos(p2)) / Math.log(t(p2) / t(p1));
  const F = (Math.cos(p1) * Math.pow(t(p1), n)) / n;
  const rho0 = F / Math.pow(t(p0), n);
  return ([lon, lat]) => {
    const rho = F / Math.pow(t(Math.max(-89.9, Math.min(89.9, lat)) * R), n);
    const th = n * (lon - lon0) * R;
    return [rho * Math.sin(th), rho0 - rho * Math.cos(th)];
  };
}

// Screen projection stored in data/canada.json: x' = (x - minX) * k + pad, y' = (maxY - y) * k + pad (SVG y down).
export function makeScreen(fit, params = STATCAN_LCC) {
  const lcc = makeLcc(params);
  return (lon, lat) => {
    const [x, y] = lcc([lon, lat]);
    return [(x - fit.minX) * fit.k + fit.pad, (fit.maxY - y) * fit.k + fit.pad];
  };
}
