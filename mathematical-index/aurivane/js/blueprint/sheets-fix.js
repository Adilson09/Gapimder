// Load-time corrections to data/sheets.json (the file belongs to the Blender agent and stays read-only here).
// fixSheets(doc) -> { doc, fixes: [string] }. Pure: no DOM, no three.js.
//
// 1. An exploded panel whose explode axis runs along its line of sight shows no separation (the parts move
//    toward the camera). Such a panel is turned to the three-quarter view on the same side.
// 2. B08 callouts may name a variant in `only`; the other toggle state keeps the label without a leader.
//    Missing byVariant entries fall back to `nodes`.

export const VIEW_DIRS = {
  side: [0, 0, -1], top: [0, 1, 0], bottom: [0, -1, 0], front: [1, 0, 0], rear: [-1, 0, 0],
  'iso-fl': [1, 0.62, -1], 'iso-fr': [1, 0.62, 1], 'iso-rl': [-1, 0.62, -1], 'iso-rr': [-1, 0.62, 1],
};

export function fixSheets(doc) {
  const fixes = [];
  const sheets = (doc && doc.sheets) || [];
  for (const sh of sheets) {
    for (const p of sh.panels || []) {
      p.include = p.include || []; p.hide = p.hide || []; p.callouts = p.callouts || [];
      if (!VIEW_DIRS[p.view]) { fixes.push(`${p.id}: unknown view "${p.view}", drawn as iso-fl`); p.view = 'iso-fl'; }
      const e = p.explode;
      if (e && e.mode === 'axis' && Array.isArray(e.axis)) {
        const v = VIEW_DIRS[p.view], a = e.axis;
        const lv = Math.hypot(...v), la = Math.hypot(...a) || 1;
        const cos = Math.abs(v[0] * a[0] + v[1] * a[1] + v[2] * a[2]) / (lv * la);
        if (cos > 0.9) {
          // Look from the side the parts move toward, from the front quarter, and from above.
          const side = a[2] > 0.5 ? 'r' : 'l';
          const end = a[0] < -0.5 ? 'r' : 'f';
          const nv = a[1] !== 0 && Math.abs(a[1]) > 0.9 ? 'iso-fl' : `iso-${end}${side}`;
          fixes.push(`${p.id}: explode axis [${a.join(', ')}] runs along the "${p.view}" line of sight, so the parts would move toward the camera; drawn from ${nv} instead`);
          p.view = nv;
        }
      }
      for (const c of p.callouts) {
        c.nodes = c.nodes || [];
        if (c.byVariant) for (const k of Object.keys(c.byVariant)) if (!Array.isArray(c.byVariant[k])) c.byVariant[k] = c.nodes;
      }
    }
  }
  return { doc, fixes };
}
