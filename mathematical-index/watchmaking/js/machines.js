// One builder per machine. Each draws into a group whose origin is the centre
// of the machine's footprint and whose +z points at the person using it.
import { THREE, M, T, texMat, box, cyl, sph, plane, rod, group } from './kit.js';

// Things the render loop animates.
export const FX = { spin: [], flicker: [], smoke: [], sparks: [], swing: [], balance: [] };

const lit = t => new THREE.MeshBasicMaterial({ map: t });
const legs = (g, w, d, h, m = M.enamelDark, t = 0.05) =>
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(g, t, h, t, m, a * (w / 2 - t / 2), 0, b * (d / 2 - t / 2), { noEdge: true }));
const stand = (g, w, d, h, m = M.enamelDark, top = m) => { legs(g, w, d, h - 0.04, m); box(g, w, 0.04, d, top, 0, h - 0.04, 0); box(g, w - 0.04, 0.02, d - 0.04, m, 0, h * 0.28, 0, { soft: true }); };
const cabinet = (g, w, d, h, body = M.enamel, top = M.enamelDark) => { box(g, w - 0.03, h - 0.04, d - 0.03, body, 0, 0, 0); box(g, w, 0.04, d, top, 0, h - 0.04, 0); };
const wheel = (g, r, x, y, z, axis = 'z', m = M.steel) => { cyl(g, r, 0.014, m, x, y, z, { axis, seg: 18 }); cyl(g, r * 0.25, 0.03, M.black, x, y, z, { axis, seg: 8, noEdge: true }); };
const jar = (g, r, h, liquid, x, y, z) => { cyl(g, r * 0.9, h * 0.6, liquid, x, y, z, { noEdge: true, noCast: true, seg: 14 }); cyl(g, r, h, M.glassDome, x, y, z, { noCast: true, seg: 14, soft: true }); cyl(g, r * 1.02, 0.015, M.black, x, y + h, z, { seg: 14, noEdge: true }); };
const dome = (g, r, x, y, z, sy = 1.25) => sph(g, r, M.glassDome, x, y, z, { t1: Math.PI / 2, s: [1, sy, 1], noCast: true });
const fireLight = (g, x, y, z, k, dist, color = 0xff7a2a) => { const l = new THREE.PointLight(color, k, dist, 1.6); l.position.set(x, y, z); g.add(l); FX.flicker.push({ light: l, base: k }); return l; };
const anchor = (g, x, y, z, list, extra = {}) => { const a = new THREE.Object3D(); a.position.set(x, y, z); g.add(a); list.push({ at: a, ...extra }); };
const mound = (g, r, m, x, y, z, sy = 0.5) => sph(g, r, m, x, y, z, { t1: Math.PI / 2, s: [1, sy, 1], seg: 10, rows: 5 });

export const BUILD = {
  // ───────── A. Bench room ─────────
  bench(g0) {
    const g = group(g0, 0, 0, 0, Math.PI); // undo the turn: +z is the glass, -z the watchmaker
    const W = 1.5, Dp = 0.7, Ht = 0.98;
    for (const s of [-1, 1]) {
      box(g, 0.38, Ht - 0.05, Dp - 0.06, M.beech, s * (W / 2 - 0.19), 0, 0);
      for (let i = 0; i < 5; i++) { box(g, 0.32, 0.135, 0.014, M.wood, s * (W / 2 - 0.19), 0.1 + i * 0.165, -Dp / 2 + 0.025, { soft: true }); cyl(g, 0.012, 0.02, M.brass, s * (W / 2 - 0.19), 0.168 + i * 0.165, -Dp / 2 + 0.01, { axis: 'z', noEdge: true, seg: 8 }); }
    }
    box(g, W, 0.05, Dp, M.beech, 0, Ht - 0.05, 0);
    box(g, W, 0.07, 0.02, M.wood, 0, Ht, Dp / 2 - 0.01); box(g, 0.02, 0.07, Dp, M.wood, -W / 2 + 0.01, Ht, 0); box(g, 0.02, 0.07, Dp, M.wood, W / 2 - 0.01, Ht, 0);
    box(g, 0.66, 0.05, 0.3, M.wood, 0, Ht - 0.15, -0.33);                 // catch drawer, pulled out
    box(g, 0.6, 0.004, 0.24, M.white, 0, Ht - 0.1, -0.34, { noEdge: true, noCast: true });
    for (const s of [-1, 1]) box(g, 0.2, 0.03, 0.1, M.leather, s * 0.36, Ht, -0.29, { soft: true }); // arm rests
    box(g, 0.56, 0.006, 0.36, M.mat, 0, Ht, -0.12, { noEdge: true });     // bench mat
    // The movement in its holder
    const hold = group(g, 0, Ht + 0.006, -0.14);
    cyl(hold, 0.036, 0.028, M.black, 0, 0, 0, { seg: 24 });
    cyl(hold, 0.029, 0.007, M.brass, 0, 0.028, 0, { seg: 28 });
    box(hold, 0.03, 0.004, 0.016, M.gold, -0.008, 0.035, 0.008, { noEdge: true }); box(hold, 0.018, 0.004, 0.022, M.gold, 0.012, 0.035, -0.008, { noEdge: true });
    [[0.004, 0.016], [-0.016, -0.004], [0.016, 0.006], [-0.004, -0.018]].forEach(([x, z]) => sph(hold, 0.0028, M.ruby, x, 0.04, z, { noCast: true, seg: 8, rows: 6 }));
    const bal = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0014, 6, 20), M.gold); bal.rotation.x = Math.PI / 2; bal.position.set(-0.012, 0.041, 0.012); hold.add(bal);
    const arm = box(hold, 0.016, 0.001, 0.002, M.gold, -0.012, 0.0405, 0.012, { noEdge: true, noCast: true });
    FX.balance.push(bal, arm); g0.userData.holder = hold;
    // Parts tray, on his right
    box(g, 0.2, 0.012, 0.13, M.white, -0.27, Ht, -0.1);
    for (let i = 1; i < 4; i++) box(g, 0.002, 0.014, 0.13, M.sill, -0.37 + i * 0.05, Ht, -0.1, { noEdge: true, noCast: true });
    [[-0.34, -0.12, M.steel], [-0.3, -0.08, M.brass], [-0.24, -0.13, M.brass], [-0.2, -0.07, M.bluedSteel], [-0.29, -0.14, M.ruby]].forEach(([x, z, m]) => cyl(g, 0.007, 0.004, m, x, Ht + 0.012, z, { noEdge: true, seg: 10 }));
    // Screwdriver stand, oil cups, dust covers, pith and pegwood
    cyl(g, 0.05, 0.03, M.woodDark, -0.44, Ht, 0.14, { seg: 16 });
    ['#c0392b', '#2e6f9e', '#d6a72c', '#3c8d5a', '#7b4ea3', '#3a3a3a', '#d98a2b', '#8f9aa0'].forEach((c, i) => { const a = i / 8 * 6.283; cyl(g, 0.004, 0.1, M.steel, -0.44 + Math.cos(a) * 0.034, Ht + 0.03, 0.14 + Math.sin(a) * 0.034, { noEdge: true, seg: 6 }); cyl(g, 0.007, 0.022, new THREE.MeshLambertMaterial({ color: c }), -0.44 + Math.cos(a) * 0.034, Ht + 0.13, 0.14 + Math.sin(a) * 0.034, { noEdge: true, seg: 8 }); });
    box(g, 0.12, 0.016, 0.04, M.black, -0.2, Ht, 0.14); [-0.04, 0, 0.04].forEach(x => { cyl(g, 0.012, 0.01, M.white, -0.2 + x, Ht + 0.016, 0.14, { noEdge: true, seg: 10 }); cyl(g, 0.006, 0.002, M.amber, -0.2 + x, Ht + 0.026, 0.14, { noEdge: true, seg: 8 }); });
    cyl(g, 0.055, 0.01, M.white, 0.2, Ht, 0.16, { seg: 18 }); dome(g, 0.052, 0.2, Ht + 0.01, 0.16); cyl(g, 0.02, 0.006, M.brass, 0.2, Ht + 0.012, 0.16, { noEdge: true, seg: 14 });
    cyl(g, 0.045, 0.01, M.white, 0.34, Ht, 0.2, { seg: 18 }); dome(g, 0.043, 0.34, Ht + 0.01, 0.2); cyl(g, 0.013, 0.005, M.steel, 0.34, Ht + 0.012, 0.2, { noEdge: true, seg: 12 });
    cyl(g, 0.022, 0.03, M.cream, 0.3, Ht, -0.02, { seg: 12 });           // pith
    rod(g, [0.14, Ht + 0.006, -0.02], [0.24, Ht + 0.006, 0.04], 0.003, M.wood);
    // The watch itself, cased, resting on a cushion
    cyl(g, 0.045, 0.02, M.leather, 0.44, Ht, -0.1, { seg: 18 }); cyl(g, 0.024, 0.01, M.steel, 0.44, Ht + 0.02, -0.1, { seg: 22 }); cyl(g, 0.02, 0.002, M.blue, 0.44, Ht + 0.03, -0.1, { seg: 22, noEdge: true });
    // Bench lamp
    cyl(g, 0.06, 0.02, M.black, -0.62, Ht, 0.24, { seg: 16 });
    rod(g, [-0.62, Ht + 0.02, 0.24], [-0.56, Ht + 0.4, 0.2], 0.008, M.steelDark); rod(g, [-0.56, Ht + 0.4, 0.2], [-0.16, Ht + 0.44, 0.0], 0.008, M.steelDark);
    const head = group(g, -0.13, Ht + 0.425, -0.02); head.rotation.z = -0.25;
    box(head, 0.22, 0.03, 0.08, M.black, 0, 0, 0); box(head, 0.2, 0.006, 0.066, M.lampLit, 0, -0.006, 0, { noEdge: true, noCast: true });
    const spot = new THREE.SpotLight(0xfff0cf, 9, 2.2, 0.75, 0.6, 1.4); spot.position.set(-0.13, Ht + 0.42, -0.02); spot.target.position.set(0, Ht, -0.16); g.add(spot, spot.target);
  },
  timing(g) {
    box(g, 0.2, 0.13, 0.14, M.cream, 0.03, 0, 0.02);
    plane(g, 0.17, 0.1, lit(T.screenTrace()), 0.03, 0.068, 0.092, { rx: -0.0 });
    cyl(g, 0.035, 0.012, M.black, -0.09, 0, -0.06, { seg: 14 }); rod(g, [-0.09, 0.012, -0.06], [-0.09, 0.09, -0.04], 0.006, M.steel);
    box(g, 0.06, 0.03, 0.05, M.steelDark, -0.09, 0.08, -0.02, { rx: 0.5 }); cyl(g, 0.018, 0.008, M.brass, -0.09, 0.115, 0.0, { seg: 14, rx: 0.5 });
    box(g, 0.1, 0.045, 0.07, M.blue, -0.08, 0, 0.09); cyl(g, 0.006, 0.006, M.red, -0.05, 0.045, 0.09, { noEdge: true, seg: 8 });
  },
  staking(g) {
    cyl(g, 0.1, 0.03, M.woodDark, -0.08, 0, 0, { seg: 24 });
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; cyl(g, 0.004, 0.07, M.steel, -0.08 + Math.cos(a) * 0.082, 0.03, Math.sin(a) * 0.082, { noEdge: true, seg: 6 }); }
    cyl(g, 0.045, 0.014, M.steel, -0.08, 0.03, 0.01, { seg: 24 }); box(g, 0.03, 0.14, 0.03, M.steelDark, -0.08, 0.03, -0.045); box(g, 0.03, 0.03, 0.07, M.steelDark, -0.08, 0.15, -0.02); cyl(g, 0.006, 0.12, M.steel, -0.08, 0.06, 0.01, { noEdge: true, seg: 8 });
    dome(g, 0.105, -0.08, 0.03, 0, 1.9);
    box(g, 0.1, 0.02, 0.14, M.black, 0.13, 0, 0); box(g, 0.03, 0.17, 0.03, M.steelDark, 0.13, 0.02, -0.05); box(g, 0.03, 0.03, 0.09, M.steelDark, 0.13, 0.17, -0.02);
    cyl(g, 0.012, 0.07, M.steel, 0.13, 0.2, 0.015, { seg: 12 }); cyl(g, 0.018, 0.02, M.black, 0.13, 0.27, 0.015, { seg: 12 }); cyl(g, 0.006, 0.09, M.steel, 0.13, 0.08, 0.015, { noEdge: true, seg: 8 });
    rod(g, [0.145, 0.19, -0.02], [0.2, 0.26, 0.1], 0.006, M.steel); sph(g, 0.012, M.black, 0.2, 0.26, 0.1);
  },
  microscope(g) {
    box(g, 0.2, 0.02, 0.26, M.white, 0, 0, 0); box(g, 0.08, 0.004, 0.08, M.black, 0, 0.02, 0.03, { noEdge: true });
    cyl(g, 0.014, 0.34, M.steel, 0, 0.02, -0.1, { seg: 12 }); box(g, 0.07, 0.08, 0.1, M.white, 0, 0.24, -0.04);
    cyl(g, 0.03, 0.06, M.black, 0, 0.18, 0.02, { seg: 14 }); cyl(g, 0.04, 0.012, M.lampLit, 0, 0.17, 0.02, { seg: 16, noEdge: true });
    for (const s of [-1, 1]) rod(g, [s * 0.02, 0.31, -0.02], [s * 0.035, 0.42, 0.06], 0.014, M.black, { seg: 10 });
  },
  poising(g) {
    box(g, 0.14, 0.012, 0.09, M.steelDark, -0.1, 0.02, 0.04); for (const [x, z] of [[-0.16, 0.0], [-0.04, 0.0], [-0.1, 0.085]]) cyl(g, 0.01, 0.022, M.brass, x, 0, z, { seg: 10, noEdge: true });
    for (const s of [-1, 1]) box(g, 0.004, 0.035, 0.08, M.ruby, -0.1 + s * 0.02, 0.032, 0.04, { noEdge: true });
    const b = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.003, 6, 20), M.gold); b.rotation.y = Math.PI / 2; b.position.set(-0.1, 0.082, 0.04); g.add(b); FX.swing.push({ obj: b, axis: 'x', amp: 0.5, speed: 0.7 });
    rod(g, [-0.13, 0.082, 0.04], [-0.07, 0.082, 0.04], 0.0015, M.steel);
    box(g, 0.15, 0.06, 0.15, M.woodDark, 0.12, 0, -0.02); dome(g, 0.07, 0.12, 0.06, -0.02, 1.5); cyl(g, 0.03, 0.004, M.gold, 0.12, 0.085, -0.02, { seg: 18, noEdge: true });
    cyl(g, 0.005, 0.2, M.steel, 0.2, 0.06, -0.1, { seg: 8, noEdge: true }); rod(g, [0.2, 0.25, -0.1], [0.12, 0.25, -0.02], 0.004, M.steel);
    rod(g, [-0.02, 0.01, -0.12], [0.06, 0.01, -0.16], 0.004, M.steel); rod(g, [-0.02, 0.01, -0.14], [0.06, 0.01, -0.1], 0.004, M.steel);
  },
  cabinet(g) {
    box(g, 1.0, 1.9, 0.5, M.cream, 0, 0.08, 0); box(g, 0.96, 0.08, 0.46, M.woodDark, 0, 0, 0, { soft: true });
    plane(g, 0.94, 1.5, texMat(T.drawers(5, 12)), 0, 1.2, 0.252);
    box(g, 0.94, 0.3, 0.012, M.glass, 0, 0.1, 0.25, { noCast: true }); box(g, 1.04, 0.03, 0.54, M.woodDark, 0, 1.98, 0);
    cyl(g, 0.05, 0.012, M.white, 0.36, 2.01, 0.1, { seg: 16, rx: 0 }); // hygrometer puck
  },
  hood(g) {
    cabinet(g, 1.0, 0.6, 0.9, M.white, M.steel);
    for (const s of [-1, 1]) box(g, 0.015, 0.85, 0.56, M.glass, s * 0.49, 0.9, 0, { noCast: true });
    box(g, 1.0, 0.85, 0.015, M.white, 0, 0.9, -0.29); box(g, 1.0, 0.3, 0.6, M.white, 0, 1.75, 0);
    plane(g, 0.9, 0.5, texMat(T.grille()), 0, 1.748, 0, { rx: Math.PI / 2 }); box(g, 0.9, 0.012, 0.3, M.lampLit, 0, 1.735, 0.1, { noEdge: true, noCast: true });
    box(g, 1.0, 0.25, 0.012, M.glass, 0, 1.5, 0.29, { noCast: true });
    cyl(g, 0.05, 0.022, M.leather, -0.15, 0.9, 0.05, { seg: 16 }); cyl(g, 0.026, 0.012, M.steel, -0.15, 0.922, 0.05, { seg: 20 });
    box(g, 0.16, 0.012, 0.1, M.white, 0.2, 0.9, 0.08); cyl(g, 0.04, 0.05, M.steelDark, 0.3, 0.9, -0.12, { seg: 14 });
  },
  desk(g) {
    legs(g, 1.0, 0.56, 0.86, M.woodDark, 0.04); box(g, 1.0, 0.02, 0.5, M.woodDark, 0, 0.4, 0, { soft: true });
    const b = group(g, 0, 0.9, 0.02); b.rotation.x = 0.32; box(b, 1.04, 0.025, 0.62, M.beech, 0, 0, 0); plane(b, 0.78, 0.5, texMat(T.drawing()), -0.06, 0.027, 0, { rx: -Math.PI / 2 });
    box(b, 0.5, 0.006, 0.03, M.steel, -0.05, 0.028, 0.2, { noEdge: true });
    box(g, 1.08, 0.03, 0.24, M.woodDark, 0, 1.5, -0.18); plane(g, 1.02, 0.26, texMat(T.books()), 0, 1.66, -0.07);
    box(g, 1.04, 0.26, 0.2, M.woodDark, 0, 1.53, -0.19, { noEdge: true }); box(g, 0.05, 0.3, 0.19, M.copper, 0.2, 1.53, -0.1, { soft: true });
    cyl(g, 0.16, 0.05, M.leather, 0.1, 0.5, 0.5, { seg: 18 }); cyl(g, 0.02, 0.5, M.steelDark, 0.1, 0, 0.5, { seg: 8, noEdge: true });
  },
  air(g) {
    box(g, 1.5, 0.36, 0.28, M.white, 0, 0, 0); plane(g, 1.36, 0.2, texMat(T.grille()), 0, -0.002, 0.03, { rx: Math.PI / 2 });
    plane(g, 1.0, 0.16, texMat(T.grille()), -0.18, 0.2, 0.142);
    cyl(g, 0.11, 0.5, M.steel, 0.5, 0.36, -0.02, { seg: 16 }); cyl(g, 0.15, 0.04, M.steelDark, 0.5, 0.86, -0.02, { seg: 16 });
    cyl(g, 0.075, 0.02, M.white, 0.56, 0.18, 0.15, { axis: 'z', seg: 20 }); plane(g, 0.13, 0.13, texMat(T.clock()), 0.56, 0.18, 0.162);
    anchor(g, 0, -0.05, 0.1, FX.smoke, { kind: 'supply' });
  },

  // ───────── B. Wash & inspection lock ─────────
  wash(g) {
    cabinet(g, 1.3, 0.6, 0.9, M.white, M.steel);
    box(g, 0.34, 0.2, 0.26, M.steel, -0.42, 0.9, 0.04); box(g, 0.3, 0.012, 0.22, M.solvent, -0.42, 1.09, 0.04, { noEdge: true, noCast: true }); box(g, 0.1, 0.05, 0.012, M.black, -0.42, 0.95, 0.176, { noEdge: true });
    cyl(g, 0.19, 0.05, M.cream, 0.1, 0.9, 0.02, { seg: 24 });
    [[0, M.solvent], [1, M.liquidBrine], [2, M.solvent], [3, M.amber]].forEach(([i, m]) => { const a = i / 4 * 6.283 + 0.8; jar(g, 0.055, 0.13, m, 0.1 + Math.cos(a) * 0.115, 0.95, 0.02 + Math.sin(a) * 0.115); });
    cyl(g, 0.022, 0.42, M.steel, 0.1, 0.95, 0.02, { seg: 10 }); box(g, 0.2, 0.07, 0.08, M.cream, 0.15, 1.36, 0.06);
    const basket = cyl(g, 0.035, 0.05, M.brass, 0.215, 1.22, 0.1, { seg: 12 }); rod(g, [0.215, 1.27, 0.1], [0.215, 1.36, 0.1], 0.005, M.steel); FX.spin.push({ obj: basket, axis: 'y', speed: 9 });
    box(g, 0.26, 0.02, 0.3, M.steelDark, 0.47, 0.9, 0.04); rod(g, [0.47, 0.9, -0.14], [0.47, 1.08, -0.14], 0.01, M.steel); rod(g, [0.47, 1.08, -0.14], [0.47, 1.06, -0.02], 0.01, M.steel);
    [-0.56, -0.2, 0.34, 0.56].forEach((x, i) => cyl(g, 0.03, 0.13, [M.solvent, M.amber, M.liquidBrine, M.white][i], x, 0.9, -0.2, { seg: 10, soft: true }));
  },
  plate(g) {
    box(g, 0.42, 0.06, 0.32, M.granite, 0, 0, -0.04); box(g, 0.08, 0.03, 0.06, M.steelDark, -0.1, 0.06, -0.06); cyl(g, 0.01, 0.32, M.steel, -0.1, 0.09, -0.08, { seg: 8 });
    box(g, 0.05, 0.04, 0.03, M.black, -0.1, 0.26, -0.06); rod(g, [-0.08, 0.27, -0.05], [0.02, 0.2, 0.0], 0.004, M.steel);
    cyl(g, 0.03, 0.012, M.brass, 0.08, 0.06, 0.02, { seg: 20 });
    box(g, 0.1, 0.02, 0.08, M.black, 0.1, 0, 0.18); rod(g, [0.1, 0.02, 0.18], [0.1, 0.1, 0.18], 0.008, M.steel);
    const mic = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.006, 6, 14, Math.PI), M.steelDark); mic.position.set(0.1, 0.1, 0.18); mic.rotation.z = Math.PI; g.add(mic);
    cyl(g, 0.008, 0.07, M.steel, 0.165, 0.1, 0.18, { axis: 'x', seg: 8, noEdge: true });
  },
  projector(g) {
    box(g, 0.34, 0.14, 0.4, M.enamel, 0, 0, 0); box(g, 0.2, 0.02, 0.16, M.steel, 0, 0.14, 0.1); cyl(g, 0.035, 0.1, M.black, 0, 0.18, 0.1, { seg: 14 });
    box(g, 0.34, 0.46, 0.18, M.enamel, 0, 0.14, -0.11); const s = plane(g, 0.3, 0.3, lit(T.shadowScreen()), 0, 0.42, -0.001); s.material.transparent = true;
    cyl(g, 0.16, 0.016, M.enamelDark, 0, 0.42, -0.012, { axis: 'z', seg: 28 }); wheel(g, 0.03, 0.18, 0.12, 0.12, 'x');
  },
  hardness(g) {
    box(g, 0.24, 0.05, 0.34, M.enamelDark, 0, 0, 0); box(g, 0.12, 0.5, 0.12, M.enamel, 0, 0.05, -0.1); box(g, 0.14, 0.14, 0.26, M.enamel, 0, 0.5, -0.03);
    cyl(g, 0.012, 0.08, M.steel, 0, 0.42, 0.06, { seg: 8 }); cyl(g, 0.03, 0.16, M.steel, 0, 0.05, 0.06, { seg: 12 }); cyl(g, 0.05, 0.015, M.steel, 0, 0.21, 0.06, { seg: 16 });
    wheel(g, 0.055, 0, 0.1, 0.06, 'y'); cyl(g, 0.06, 0.02, M.white, 0, 0.58, 0.105, { axis: 'z', seg: 20 }); plane(g, 0.1, 0.1, texMat(T.clock()), 0, 0.58, 0.117);
  },

  // ───────── C. Machine room ─────────
  lathe(g) {
    cabinet(g, 1.15, 0.56, 0.78, M.enamel, M.enamelDark); box(g, 1.1, 0.03, 0.5, M.steelDark, 0, 0.78, 0, { soft: true });
    box(g, 0.9, 0.09, 0.14, M.enamelDark, 0.08, 0.81, 0); box(g, 0.24, 0.26, 0.24, M.enamel, -0.38, 0.9, 0);
    const ch = cyl(g, 0.055, 0.06, M.steel, -0.23, 1.02, 0, { axis: 'x', seg: 20 }); FX.spin.push({ obj: ch, axis: 'x', speed: 14 });
    cyl(g, 0.012, 0.16, M.brass, -0.13, 1.02, 0, { axis: 'x', seg: 10, noEdge: true });
    box(g, 0.14, 0.1, 0.22, M.enamelDark, 0.06, 0.9, 0.02); box(g, 0.06, 0.05, 0.08, M.steel, 0.06, 1.0, 0.04); wheel(g, 0.035, 0.06, 0.95, 0.16, 'z'); wheel(g, 0.03, 0.15, 0.93, 0.03, 'x');
    box(g, 0.12, 0.16, 0.14, M.enamel, 0.42, 0.9, 0); cyl(g, 0.014, 0.12, M.steel, 0.33, 1.02, 0, { axis: 'x', seg: 8 }); wheel(g, 0.04, 0.5, 1.02, 0, 'x');
    box(g, 0.2, 0.34, 0.3, M.enamelDark, -0.42, 0.9, -0.2); rod(g, [0.3, 0.9, -0.22], [0.3, 1.4, -0.2], 0.008, M.steelDark); rod(g, [0.3, 1.4, -0.2], [0.05, 1.32, 0], 0.008, M.steelDark); cyl(g, 0.045, 0.06, M.black, 0.03, 1.27, 0.02, { rt: 0.02, seg: 12 });
  },
  jig(g) {
    box(g, 0.72, 0.7, 0.7, M.enamel, 0, 0, 0); box(g, 0.76, 0.05, 0.74, M.enamelDark, 0, 0.7, 0);
    box(g, 0.3, 1.15, 0.26, M.enamel, 0, 0.75, -0.22); box(g, 0.26, 0.3, 0.46, M.enamel, 0, 1.55, 0.02); cyl(g, 0.07, 0.16, M.enamelDark, 0, 1.85, 0.12, { seg: 16 });
    cyl(g, 0.035, 0.2, M.steel, 0, 1.35, 0.14, { seg: 14 }); const sp = cyl(g, 0.012, 0.1, M.steel, 0, 1.25, 0.14, { seg: 8, noEdge: true }); FX.spin.push({ obj: sp, axis: 'y', speed: 20 });
    box(g, 0.56, 0.08, 0.32, M.enamelDark, 0, 0.75, 0.12); box(g, 0.48, 0.05, 0.26, M.steel, 0.02, 0.83, 0.12); box(g, 0.14, 0.02, 0.1, M.brass, 0.02, 0.88, 0.12, { noEdge: true });
    wheel(g, 0.055, 0.31, 0.8, 0.12, 'x'); wheel(g, 0.055, 0.02, 0.8, 0.3, 'z'); wheel(g, 0.045, 0.15, 1.62, 0.02, 'x');
    rod(g, [-0.14, 1.75, 0.1], [-0.2, 1.62, 0.3], 0.014, M.black, { seg: 10 });
  },
  rose(g) {
    legs(g, 0.96, 0.56, 0.78, M.woodDark, 0.06); box(g, 1.0, 0.05, 0.6, M.woodDark, 0, 0.78, 0); box(g, 0.9, 0.03, 0.5, M.woodDark, 0, 0.2, 0, { soft: true });
    for (const x of [-0.3, 0.12]) box(g, 0.05, 0.3, 0.16, M.iron, x, 0.83, -0.05);
    const barrel = group(g, -0.09, 1.08, -0.05);
    cyl(barrel, 0.02, 0.62, M.steel, 0.05, 0, 0, { axis: 'x', seg: 10 });
    [0.1, 0.085, 0.1, 0.075, 0.095, 0.08].forEach((r, i) => cyl(barrel, r, 0.022, M.brass, -0.15 + i * 0.045, 0, 0, { axis: 'x', seg: 22 }));
    cyl(barrel, 0.06, 0.05, M.steel, 0.32, 0, 0, { axis: 'x', seg: 18 }); cyl(barrel, 0.045, 0.006, M.gold, 0.35, 0, 0, { axis: 'x', seg: 22, noEdge: true });
    FX.spin.push({ obj: barrel, axis: 'x', speed: 0.6 });
    const crank = group(g, -0.44, 1.08, -0.05); cyl(crank, 0.16, 0.025, M.iron, 0, 0, 0, { axis: 'x', seg: 24 }); cyl(crank, 0.012, 0.08, M.wood, -0.05, 0.12, 0, { axis: 'x', seg: 8 }); FX.spin.push({ obj: crank, axis: 'x', speed: 0.6 });
    box(g, 0.2, 0.08, 0.26, M.iron, 0.3, 0.83, 0.12); box(g, 0.08, 0.14, 0.08, M.steelDark, 0.28, 0.91, 0.1); rod(g, [0.28, 1.06, 0.1], [0.27, 1.08, -0.02], 0.006, M.steel); wheel(g, 0.04, 0.3, 0.87, 0.27, 'z');
    rod(g, [0.36, 0.83, 0.2], [0.36, 1.34, 0.12], 0.008, M.steelDark); cyl(g, 0.03, 0.06, M.black, 0.32, 1.3, 0.08, { seg: 12, rx: 0.6 });
  },
  press(g) {
    box(g, 0.36, 0.8, 0.44, M.enamelDark, 0, 0, 0); box(g, 0.3, 0.06, 0.34, M.iron, 0, 0.8, 0);
    box(g, 0.1, 0.5, 0.12, M.iron, 0, 0.86, -0.12); box(g, 0.12, 0.1, 0.3, M.iron, 0, 1.3, -0.03); cyl(g, 0.025, 0.36, M.steel, 0, 1.06, 0.08, { seg: 12 }); box(g, 0.08, 0.06, 0.08, M.steelDark, 0, 1.0, 0.08);
    const armG = group(g, 0, 1.46, 0.08); rod(armG, [-0.3, 0, 0], [0.3, 0, 0], 0.012, M.steel); sph(armG, 0.055, M.iron, -0.3, -0.02, 0); sph(armG, 0.055, M.iron, 0.3, -0.02, 0);
    rod(armG, [0.18, 0, 0], [0.18, -0.26, 0.02], 0.008, M.steel); sph(armG, 0.02, M.woodDark, 0.18, -0.27, 0.02); armG.rotation.y = 0.5;
    box(g, 0.14, 0.03, 0.14, M.steel, 0, 0.86, 0.08);
  },
  wheelcut(g) {
    box(g, 0.36, 0.05, 0.3, M.iron, 0, 0, 0); cyl(g, 0.16, 0.012, texMat(T.indexPlate()), -0.02, 0.1, 0, { seg: 40, noEdge: true }); cyl(g, 0.16, 0.012, M.brass, -0.02, 0.088, 0, { seg: 40 });
    cyl(g, 0.016, 0.26, M.steel, -0.02, 0.05, 0, { seg: 10 }); const blank = cyl(g, 0.045, 0.006, M.brass, -0.02, 0.3, 0, { seg: 30 }); FX.swing.push({ obj: blank, axis: 'y', amp: 0.2, speed: 0.5 });
    box(g, 0.06, 0.3, 0.06, M.iron, 0.14, 0.05, -0.1); box(g, 0.16, 0.05, 0.05, M.iron, 0.08, 0.3, -0.08);
    const cut = cyl(g, 0.022, 0.006, M.steel, 0.045, 0.31, 0.0, { axis: 'z', seg: 14 }); FX.spin.push({ obj: cut, axis: 'z', speed: 30 });
    rod(g, [-0.16, 0.11, 0.1], [0.0, 0.11, 0.13], 0.005, M.steel); wheel(g, 0.05, 0.19, 0.2, -0.1, 'x'); wheel(g, 0.03, 0.08, 0.36, -0.08, 'y', M.black);
  },
  wlathe(g) {
    box(g, 0.34, 0.02, 0.14, M.woodDark, -0.08, 0, 0.02); box(g, 0.05, 0.1, 0.05, M.steelDark, -0.08, 0.02, 0.02);
    cyl(g, 0.012, 0.32, M.steel, -0.08, 0.13, 0.02, { axis: 'x', seg: 10 }); box(g, 0.07, 0.07, 0.05, M.steel, -0.19, 0.12, 0.02);
    const pul = cyl(g, 0.03, 0.03, M.brass, -0.245, 0.155, 0.02, { axis: 'x', seg: 16, rt: 0.02 }); FX.spin.push({ obj: pul, axis: 'x', speed: 18 });
    cyl(g, 0.008, 0.05, M.brass, -0.13, 0.155, 0.02, { axis: 'x', seg: 8, noEdge: true }); box(g, 0.035, 0.06, 0.04, M.steel, 0.02, 0.12, 0.02); box(g, 0.05, 0.004, 0.02, M.steel, -0.09, 0.16, 0.05, { noEdge: true }); rod(g, [-0.09, 0.13, 0.05], [-0.09, 0.16, 0.05], 0.004, M.steel);
    cyl(g, 0.04, 0.07, M.enamelDark, -0.24, 0.06, -0.14, { axis: 'x', seg: 14 }); rod(g, [-0.245, 0.155, 0.02], [-0.245, 0.06, -0.14], 0.002, M.leather);
    box(g, 0.2, 0.02, 0.07, M.woodDark, 0.18, 0, -0.06); cyl(g, 0.01, 0.2, M.steel, 0.18, 0.07, -0.06, { axis: 'x', seg: 8 }); box(g, 0.03, 0.05, 0.03, M.steel, 0.12, 0.045, -0.06); box(g, 0.03, 0.05, 0.03, M.steel, 0.24, 0.045, -0.06); cyl(g, 0.022, 0.012, M.brass, 0.18, 0.07, -0.06, { axis: 'x', seg: 14 });
    box(g, 0.16, 0.015, 0.1, M.wood, 0.16, 0, 0.1); for (let i = 0; i < 5; i++) rod(g, [0.1 + i * 0.03, 0.02, 0.06], [0.1 + i * 0.03, 0.02, 0.15], 0.004, M.steel);
  },
  drill(g) {
    box(g, 0.2, 0.03, 0.26, M.iron, 0, 0, 0); cyl(g, 0.018, 0.5, M.steel, 0, 0.03, -0.08, { seg: 10 }); box(g, 0.14, 0.02, 0.14, M.steel, 0, 0.16, 0.03);
    box(g, 0.1, 0.12, 0.24, M.enamel, 0, 0.4, -0.02); cyl(g, 0.045, 0.12, M.enamelDark, 0, 0.52, -0.1, { seg: 14 });
    const sp = cyl(g, 0.008, 0.1, M.steel, 0, 0.3, 0.06, { seg: 8, noEdge: true }); FX.spin.push({ obj: sp, axis: 'y', speed: 30 }); cyl(g, 0.014, 0.03, M.steelDark, 0, 0.37, 0.06, { seg: 10 });
    rod(g, [0.05, 0.45, 0.02], [0.14, 0.38, 0.1], 0.005, M.steel); sph(g, 0.012, M.black, 0.14, 0.38, 0.1);
  },
  roll(g) {
    box(g, 0.3, 0.03, 0.2, M.iron, 0, 0, 0); for (const s of [-1, 1]) box(g, 0.04, 0.3, 0.14, M.red, s * 0.1, 0.03, 0);
    cyl(g, 0.035, 0.16, M.steel, 0, 0.14, 0, { axis: 'x', seg: 18 }); const r2 = cyl(g, 0.035, 0.16, M.steel, 0, 0.215, 0, { axis: 'x', seg: 18 }); FX.spin.push({ obj: r2, axis: 'x', speed: 0.8 });
    box(g, 0.26, 0.03, 0.12, M.red, 0, 0.33, 0); for (const s of [-1, 1]) { cyl(g, 0.01, 0.08, M.steel, s * 0.1, 0.36, 0, { seg: 8 }); cyl(g, 0.03, 0.012, M.steel, s * 0.1, 0.44, 0, { seg: 12 }); }
    const cr = group(g, 0.14, 0.18, 0); cyl(cr, 0.03, 0.03, M.steel, 0.01, 0, 0, { axis: 'x', seg: 12 }); rod(cr, [0.03, 0, 0], [0.03, 0.14, 0], 0.008, M.steel); cyl(cr, 0.012, 0.08, M.wood, 0.07, 0.14, 0, { axis: 'x', seg: 8 }); FX.spin.push({ obj: cr, axis: 'x', speed: 0.8 });
    box(g, 0.18, 0.012, 0.05, M.steel, -0.02, 0, 0.16); rod(g, [-0.1, 0.02, 0.2], [0.08, 0.02, 0.19], 0.003, M.brass);
  },
  vice(g) {
    box(g, 0.14, 0.03, 0.12, M.iron, -0.1, 0, 0); box(g, 0.1, 0.1, 0.04, M.blue, -0.1, 0.03, -0.03); box(g, 0.1, 0.1, 0.04, M.blue, -0.1, 0.03, 0.05); box(g, 0.1, 0.02, 0.1, M.steel, -0.1, 0.13, 0.01, { noEdge: true });
    rod(g, [-0.1, 0.08, 0.07], [-0.1, 0.08, 0.16], 0.008, M.steel); rod(g, [-0.15, 0.08, 0.16], [-0.05, 0.08, 0.16], 0.005, M.steel);
    box(g, 0.07, 0.025, 0.2, M.wood, 0.1, 0.0, 0.26);                       // bench pin, over the edge
    const saw = group(g, 0.1, 0.05, 0.3); saw.rotation.x = -0.3; rod(saw, [0, 0, 0], [0, 0.16, 0], 0.004, M.steel); rod(saw, [0, 0.16, 0], [0, 0.16, -0.1], 0.004, M.steel); rod(saw, [0, 0.16, -0.1], [0, 0, -0.1], 0.004, M.steel); rod(saw, [0, 0, 0], [0, -0.08, 0], 0.009, M.woodDark); rod(saw, [0, 0.005, 0], [0, 0.005, -0.1], 0.001, M.steel);
    box(g, 0.2, 0.06, 0.05, M.woodDark, 0.12, 0, -0.14); for (let i = 0; i < 6; i++) rod(g, [0.04 + i * 0.03, 0.06, -0.14], [0.04 + i * 0.03, 0.24 - (i % 3) * 0.03, -0.16], 0.005, i % 2 ? M.steelDark : M.steel);
  },

  // ───────── D. Finishing bay ─────────
  polish(g) {
    stand(g, 0.8, 0.56, 0.85, M.enamelDark, M.steelDark);
    cyl(g, 0.075, 0.24, M.enamel, 0, 0.99, 0, { axis: 'x', seg: 18 }); box(g, 0.2, 0.07, 0.16, M.enamel, 0, 0.85, 0);
    for (const s of [-1, 1]) { const mop = cyl(g, 0.085, 0.04, M.cream, s * 0.24, 0.99, 0, { axis: 'x', seg: 22 }); FX.spin.push({ obj: mop, axis: 'x', speed: 26 * s }); cyl(g, 0.012, 0.14, M.steel, s * 0.17, 0.99, 0, { axis: 'x', seg: 8, noEdge: true });
      box(g, 0.2, 0.26, 0.02, M.steelDark, s * 0.25, 0.86, -0.13); box(g, 0.2, 0.02, 0.24, M.steelDark, s * 0.25, 1.12, -0.02); box(g, 0.02, 0.26, 0.24, M.steelDark, s * 0.36, 0.86, -0.02, { soft: true }); }
    box(g, 0.74, 0.12, 0.12, M.steel, 0, 1.14, -0.2); rod(g, [-0.3, 1.26, -0.2], [-0.42, 1.5, -0.2], 0.05, M.steel, { seg: 12 });
    box(g, 0.08, 0.05, 0.04, M.amber, -0.12, 0.85, 0.2, { soft: true }); box(g, 0.08, 0.05, 0.04, M.red, 0.02, 0.85, 0.2, { soft: true }); box(g, 0.08, 0.05, 0.04, M.white, 0.16, 0.85, 0.2, { soft: true });
  },
  extractor(g) {
    legs(g, 0.42, 0.44, 0.66, M.enamelDark, 0.04); cyl(g, 0.2, 0.74, M.enamel, 0, 0.66, 0, { seg: 20 });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.05, 0.36, 20), M.enamel); cone.position.set(0, 0.48, 0); cone.castShadow = true; g.add(cone);
    cyl(g, 0.11, 0.22, M.steelDark, 0, 0.08, 0, { seg: 14 }); cyl(g, 0.12, 0.16, M.enamelDark, 0, 1.4, 0, { seg: 16 });
    cyl(g, 0.07, 1.9, M.steel, 0, 1.56, -0.04, { seg: 14 }); cyl(g, 0.12, 0.03, M.steelDark, 0, 3.5, -0.04, { rt: 0.02, seg: 14 });
    rod(g, [0.18, 1.15, 0], [0.3, 1.5, -0.06], 0.05, M.steel, { seg: 12 });
    anchor(g, 0, 3.55, -0.04, FX.smoke, { kind: 'exhaust' });
  },
  lap(g) {
    stand(g, 0.8, 0.6, 0.9, M.woodDark, M.beech);
    [[-0.26, M.steelDark, 'zinc'], [0, M.steel, 'tin'], [0.26, M.glass, 'glass']].forEach(([x, m], i) => {
      box(g, 0.2, 0.025, 0.2, i === 2 ? M.white : m, x, 0.9, 0.08); if (i === 2) box(g, 0.19, 0.008, 0.19, M.glassDome, x, 0.925, 0.08, { noCast: true });
      box(g, 0.22, 0.07, 0.22, M.glassDome, x, 0.9, 0.08, { noCast: true, soft: true });
      cyl(g, 0.022, 0.035, [M.cream, M.white, M.sill][i], x, 0.9, -0.16, { seg: 12 }); cyl(g, 0.023, 0.008, [M.red, M.blue, M.black][i], x, 0.935, -0.16, { seg: 12, noEdge: true });
    });
    cyl(g, 0.02, 0.014, M.steel, 0.0, 0.925, 0.08, { seg: 3 });
  },
  grinder(g) {
    cyl(g, 0.16, 0.03, M.iron, -0.06, 0, 0, { seg: 16 }); cyl(g, 0.045, 0.85, M.enamelDark, -0.06, 0.03, 0, { seg: 12 }); box(g, 0.2, 0.03, 0.16, M.iron, -0.06, 0.88, 0);
    cyl(g, 0.065, 0.16, M.enamel, -0.06, 0.99, 0, { axis: 'x', seg: 16 });
    for (const s of [-1, 1]) { const w = cyl(g, 0.075, 0.025, s < 0 ? M.slag : M.white, -0.06 + s * 0.12, 0.99, 0, { axis: 'x', seg: 22 }); FX.spin.push({ obj: w, axis: 'x', speed: 40 }); box(g, 0.04, 0.1, 0.17, M.enamelDark, -0.06 + s * 0.12, 1.03, -0.03, { soft: true }); box(g, 0.05, 0.05, 0.004, M.glassDome, -0.06 + s * 0.12, 1.1, 0.07, { noCast: true, rx: -0.6 }); }
    box(g, 0.16, 0.14, 0.16, M.enamel, 0.16, 0, -0.1, { soft: true }); anchor(g, -0.18, 0.96, 0.08, FX.sparks, { dir: [0, -0.3, 1], rate: 0.35 });
  },

  // ───────── E. Breezeway ─────────
  stock(g) {
    for (const x of [-0.45, 0.45]) { box(g, 0.05, 1.8, 0.05, M.iron, x, 0, -0.18); box(g, 0.05, 0.05, 0.44, M.iron, x, 0, 0); for (let i = 0; i < 5; i++) rod(g, [x, 0.34 + i * 0.32, -0.18], [x, 0.4 + i * 0.32, 0.2], 0.015, M.iron); }
    const bars = [[M.steel, 0.016], [M.steel, 0.012], [M.steelDark, 0.02], [M.steel, 0.009], [M.brass, 0.016], [M.brass, 0.011], [M.copper, 0.013], [M.gold, 0.007]];
    for (let lvl = 0; lvl < 5; lvl++) for (let k = 0; k < 4; k++) { const [m, r] = bars[(lvl * 3 + k) % (lvl < 3 ? 4 : 8)]; const z = -0.1 + k * 0.075, y = 0.36 + lvl * 0.32 + (z + 0.18) * 0.16 + r; cyl(g, r, 1.06, m, 0, y, z, { axis: 'x', seg: 8, noEdge: true }); }
    for (let lvl = 0; lvl < 5; lvl++) box(g, 0.05, 0.07, 0.003, M.copper, 0.3 - lvl * 0.14, 0.3 + lvl * 0.32, 0.22, { soft: true });
    box(g, 0.5, 0.12, 0.3, M.brass, -0.1, 0.02, 0.02, { soft: true });
    plane(g, 0.3, 0.38, texMat(T.card('HEAT No.', 6, '#19333d')), 0, 1.5, -0.2);
  },
  fuel(g) {
    box(g, 0.44, 0.5, 0.5, M.woodDark, -0.26, 0, 0); mound(g, 0.2, M.coal, -0.26, 0.48, 0, 0.45);
    for (const [x, m] of [[0.12, M.red], [0.34, M.blue]]) { cyl(g, 0.085, 1.1, m, x, 0.03, -0.04, { seg: 14 }); cyl(g, 0.03, 0.1, M.steelDark, x, 1.13, -0.04, { seg: 8 }); sph(g, 0.085, m, x, 1.13, -0.04, { t1: Math.PI / 2, s: [1, 0.5, 1] }); }
    for (const x of [0.0, 0.46]) for (const z of [-0.18, 0.12]) box(g, 0.02, 1.4, 0.02, M.iron, x, 0, z, { noEdge: true });
    box(g, 0.48, 0.02, 0.32, M.iron, 0.23, 1.4, -0.03, { soft: true }); box(g, 0.48, 0.02, 0.02, M.iron, 0.23, 0.7, 0.12, { noEdge: true });
    cyl(g, 0.06, 0.36, M.red, -0.44, 0.52, 0.2, { seg: 12 }); cyl(g, 0.1, 0.2, M.red, 0.1, 0, 0.2, { rt: 0.12, seg: 12 }); cyl(g, 0.11, 0.01, M.cream, 0.1, 0.19, 0.2, { seg: 12, noEdge: true });
  },

  // ───────── F. Hot shop ─────────
  crucible(g) {
    for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; box(g, 0.05, 0.2, 0.05, M.iron, -0.08 + Math.cos(a) * 0.24, 0, -0.06 + Math.sin(a) * 0.24, { noEdge: true }); }
    cyl(g, 0.3, 0.56, M.iron, -0.08, 0.2, -0.06, { seg: 24 }); cyl(g, 0.31, 0.04, M.steelDark, -0.08, 0.74, -0.06, { seg: 24 }); cyl(g, 0.2, 0.02, M.firebrick, -0.08, 0.77, -0.06, { seg: 20, noEdge: true });
    cyl(g, 0.13, 0.03, M.fire, -0.08, 0.78, -0.06, { seg: 18, noEdge: true, noCast: true }); cyl(g, 0.1, 0.06, M.clay, -0.08, 0.76, -0.06, { seg: 14, open: true });
    const lid = group(g, 0.26, 0.82, -0.2); lid.rotation.z = -1.0; cyl(lid, 0.24, 0.05, M.steelDark, 0, 0, 0, { seg: 20 }); cyl(lid, 0.18, 0.03, M.firebrick, 0, -0.03, 0, { seg: 18, noEdge: true });
    cyl(g, 0.04, 0.3, M.steel, -0.44, 0.34, 0.08, { axis: 'x', seg: 10 }); box(g, 0.14, 0.16, 0.14, M.enamelDark, -0.5, 0.26, 0.2); cyl(g, 0.012, 0.4, M.copper, -0.3, 0.16, 0.3, { axis: 'z', seg: 6, noEdge: true });
    box(g, 0.2, 0.3, 0.14, M.iron, 0.26, 0, 0.22); box(g, 0.14, 0.02, 0.05, M.hot, 0.26, 0.3, 0.22, { noEdge: true, noCast: true });
    rod(g, [0.34, 0, 0.0], [0.3, 0.8, -0.2], 0.008, M.iron); rod(g, [0.38, 0, 0.0], [0.32, 0.8, -0.18], 0.008, M.iron);
    fireLight(g, -0.08, 1.05, -0.06, 5, 4.5); anchor(g, -0.08, 0.85, -0.06, FX.sparks, { dir: [0, 1, 0], rate: 0.5 }); anchor(g, -0.08, 1.0, -0.06, FX.smoke, { kind: 'heat' });
  },
  forge(g) {
    box(g, 1.1, 0.8, 0.86, texMat(T.bricks()), 0, 0, 0); box(g, 1.14, 0.06, 0.9, M.iron, 0, 0.8, 0); box(g, 0.5, 0.05, 0.44, M.soot, 0, 0.82, 0.02, { noEdge: true });
    for (let i = 0; i < 14; i++) sph(g, 0.035 + (i % 3) * 0.012, i % 3 ? M.ember : M.coal, -0.16 + (i * 37 % 10) * 0.035, 0.87 + (i % 2) * 0.02, -0.1 + (i * 53 % 10) * 0.026, { noCast: true, seg: 7, rows: 5 });
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.72, 0.6, 4, 1, true), M.iron); hood.rotation.y = Math.PI / 4; hood.position.set(0, 1.85, -0.04); hood.material.side = THREE.DoubleSide; hood.castShadow = true; g.add(hood);
    box(g, 0.34, 2.3, 0.34, texMat(T.bricks('#8f5a46')), 0, 2.1, -0.1); box(g, 0.42, 0.06, 0.42, M.iron, 0, 4.4, -0.1);
    for (const x of [-0.5, 0.5]) box(g, 0.04, 0.7, 0.04, M.iron, x, 0.86, 0.36, { noEdge: true });
    cyl(g, 0.14, 0.1, M.iron, -0.66, 0.5, 0.2, { axis: 'x', seg: 18 }); rod(g, [-0.6, 0.5, 0.2], [-0.4, 0.6, 0.1], 0.03, M.iron); const cr = group(g, -0.73, 0.5, 0.2); rod(cr, [0, 0, 0], [0, 0.12, 0], 0.008, M.steel); cyl(cr, 0.012, 0.07, M.wood, -0.04, 0.12, 0, { axis: 'x', seg: 6 }); FX.spin.push({ obj: cr, axis: 'x', speed: 3 });
    rod(g, [0.3, 0.86, 0.3], [0.5, 0.9, -0.1], 0.007, M.iron); rod(g, [0.34, 0.86, 0.3], [0.52, 0.9, -0.06], 0.007, M.iron);
    fireLight(g, 0, 1.25, 0.1, 7, 5.5); anchor(g, 0, 0.92, 0, FX.sparks, { dir: [0, 1, 0], rate: 0.8 }); anchor(g, 0, 4.5, -0.1, FX.smoke, { kind: 'smoke' });
  },
  anvil(g) {
    cyl(g, 0.2, 0.5, M.woodDark, -0.08, 0, 0, { seg: 16 }); box(g, 0.24, 0.06, 0.16, M.iron, -0.08, 0.5, 0); box(g, 0.14, 0.12, 0.1, M.iron, -0.08, 0.56, 0); box(g, 0.38, 0.09, 0.13, M.iron, -0.06, 0.68, 0);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.2, 12), M.iron); horn.rotation.z = Math.PI / 2; horn.position.set(-0.35, 0.72, 0); horn.castShadow = true; g.add(horn);
    box(g, 0.2, 0.012, 0.03, M.hot, 0.0, 0.77, 0.0, { noEdge: true, noCast: true });
    rod(g, [0.12, 0.79, 0.04], [0.1, 0.79, 0.34], 0.01, M.wood); box(g, 0.05, 0.05, 0.1, M.iron, 0.12, 0.765, 0.04, { ry: 1.57 });
    box(g, 0.08, 0.9, 0.08, M.woodDark, 0.32, 0, -0.1); box(g, 0.12, 0.12, 0.04, M.iron, 0.32, 0.9, -0.08); box(g, 0.12, 0.12, 0.04, M.iron, 0.32, 0.9, 0.0); rod(g, [0.32, 0.9, 0.0], [0.32, 0.02, 0.02], 0.012, M.iron); rod(g, [0.24, 0.95, 0.04], [0.4, 0.95, 0.04], 0.006, M.steel);
  },
  muffle(g) {
    stand(g, 0.7, 0.56, 0.75, M.enamelDark, M.steelDark);
    box(g, 0.46, 0.44, 0.48, M.cream, -0.1, 0.75, -0.02); box(g, 0.26, 0.24, 0.03, M.iron, -0.1, 0.85, 0.235); box(g, 0.08, 0.05, 0.012, M.fire, -0.1, 0.95, 0.255, { noEdge: true, noCast: true });
    rod(g, [-0.24, 0.97, 0.26], [-0.24, 0.9, 0.3], 0.008, M.steel); cyl(g, 0.03, 0.3, M.steel, -0.1, 1.19, -0.12, { seg: 10 });
    box(g, 0.16, 0.3, 0.3, M.enamel, 0.24, 0.75, -0.04); plane(g, 0.11, 0.06, new THREE.MeshBasicMaterial({ color: 0xff5a2a }), 0.24, 0.96, 0.112); box(g, 0.12, 0.08, 0.004, M.black, 0.24, 0.92, 0.108, { noEdge: true });
    rod(g, [0.24, 1.05, -0.1], [-0.02, 1.22, -0.14], 0.004, M.copper);
    plane(g, 0.26, 0.32, texMat(T.curve()), -0.1, 0.42, 0.275);
    fireLight(g, -0.1, 0.95, 0.5, 1.6, 2.2); anchor(g, -0.1, 1.5, -0.12, FX.smoke, { kind: 'heat' });
  },
  quench(g) {
    for (const [x, m, lid] of [[-0.15, M.liquidOil, 1], [0.16, M.liquidBrine, 0]]) { cyl(g, 0.14, 0.6, M.steelDark, x, 0, 0, { seg: 18 }); cyl(g, 0.125, 0.01, m, x, 0.585, 0, { seg: 18, noEdge: true, noCast: true }); cyl(g, 0.15, 0.02, M.steel, x, 0.6, 0, { seg: 18, open: true }); if (lid) { const l = group(g, x - 0.02, 0.62, -0.19); l.rotation.x = -1.2; cyl(l, 0.15, 0.015, M.steelDark, 0, 0, 0, { seg: 18 }); } }
    rod(g, [0.16, 0.9, 0.0], [0.16, 0.5, 0.0], 0.003, M.steel); cyl(g, 0.05, 0.06, M.steel, 0.16, 0.5, 0, { seg: 10, open: true });
    rod(g, [-0.3, 0, -0.2], [-0.3, 0.95, -0.2], 0.012, M.iron); rod(g, [-0.3, 0.95, -0.2], [0.2, 0.95, -0.05], 0.01, M.iron);
  },
  temper(g) {
    stand(g, 0.86, 0.54, 0.9, M.enamelDark, M.steel);
    cyl(g, 0.035, 0.05, M.glassDome, -0.22, 0.9, 0.04, { seg: 12, noCast: true }); cyl(g, 0.03, 0.03, M.solvent, -0.22, 0.9, 0.04, { seg: 12, noEdge: true }); const fl = sph(g, 0.016, M.fire, -0.22, 0.98, 0.04, { s: [1, 1.9, 1], noCast: true }); FX.flicker.push({ mesh: fl });
    for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; rod(g, [-0.22 + Math.cos(a) * 0.07, 0.9, 0.04 + Math.sin(a) * 0.07], [-0.22 + Math.cos(a) * 0.04, 1.03, 0.04 + Math.sin(a) * 0.04], 0.004, M.steel); }
    box(g, 0.16, 0.02, 0.1, M.brass, -0.22, 1.03, 0.04); box(g, 0.14, 0.006, 0.08, M.gold, -0.22, 1.05, 0.04, { noEdge: true });
    [[-0.26, 0.02], [-0.22, 0.05], [-0.18, 0.03], [-0.2, 0.07]].forEach(([x, z]) => cyl(g, 0.006, 0.006, M.bluedSteel, x, 1.056, z, { seg: 8, noEdge: true }));
    rod(g, [-0.3, 1.04, 0.04], [-0.48, 1.08, 0.1], 0.005, M.wood);
    box(g, 0.3, 0.24, 0.3, M.cream, 0.2, 0.9, -0.04); box(g, 0.2, 0.14, 0.012, M.black, 0.2, 0.94, 0.112, { noEdge: true }); cyl(g, 0.02, 0.02, M.black, 0.3, 1.1, 0.115, { axis: 'z', seg: 10 });
    const sw = tSwatch(); plane(g, 0.3, 0.08, sw, 0.0, 0.92, 0.2, { rx: -Math.PI / 2 });
  },
  braze(g) {
    stand(g, 0.6, 0.56, 0.8, M.iron, M.steelDark);
    cyl(g, 0.2, 0.03, M.iron, -0.04, 0.8, -0.02, { seg: 20 }); box(g, 0.26, 0.06, 0.2, M.firebrick, -0.04, 0.83, -0.02); box(g, 0.26, 0.2, 0.06, M.firebrick, -0.04, 0.89, -0.13); box(g, 0.06, 0.16, 0.16, M.firebrick, -0.16, 0.89, -0.02);
    box(g, 0.1, 0.03, 0.08, M.coal, -0.02, 0.89, 0.0); cyl(g, 0.018, 0.012, M.hot, -0.02, 0.92, 0.0, { seg: 12, noEdge: true, noCast: true });
    rod(g, [0.14, 0.86, 0.18], [0.04, 0.98, 0.06], 0.012, M.brass); rod(g, [0.14, 0.86, 0.18], [0.24, 0.3, 0.26], 0.006, M.red);
    cyl(g, 0.07, 0.1, M.cream, 0.2, 0.8, -0.14, { seg: 14 }); cyl(g, 0.06, 0.006, M.liquidBrine, 0.2, 0.895, -0.14, { seg: 14, noEdge: true }); cyl(g, 0.03, 0.05, M.white, 0.22, 0.8, 0.02, { seg: 10 });
    fireLight(g, -0.02, 1.0, 0.05, 1.2, 1.8, 0xffa040);
  },

  // ───────── G. Smelting yard ─────────
  bloomery(g) {
    cyl(g, 0.34, 0.14, texMat(T.bricks('#8a7a68')), -0.05, 0, 0, { seg: 16 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.3, 1.05, 18, 1, true), M.clay); shaft.position.set(-0.05, 0.66, 0); shaft.castShadow = true; shaft.material.side = THREE.DoubleSide; g.add(shaft);
    cyl(g, 0.21, 0.04, M.soot, -0.05, 1.17, 0, { seg: 18, open: true }); cyl(g, 0.17, 0.02, M.fire, -0.05, 1.12, 0, { seg: 16, noEdge: true, noCast: true });
    box(g, 0.16, 0.14, 0.1, M.soot, -0.05, 0.14, 0.26); box(g, 0.1, 0.03, 0.3, M.ember, -0.05, 0.02, 0.44, { noEdge: true, noCast: true });
    rod(g, [0.2, 0.34, 0.0], [0.42, 0.3, 0.0], 0.03, M.clay, { seg: 10 });
    const bel = group(g, 0.56, 0.3, 0); box(bel, 0.28, 0.03, 0.22, M.woodDark, 0.06, -0.09, 0); const topb = box(bel, 0.28, 0.03, 0.22, M.woodDark, 0.06, 0.05, 0); box(bel, 0.24, 0.12, 0.18, M.leather, 0.06, -0.06, 0, { soft: true }); FX.swing.push({ obj: topb, axis: 'z', amp: 0.12, speed: 2.2 });
    sph(g, 0.1, M.soot, -0.5, 0.1, 0.34, { s: [1.2, 0.7, 1] }); sph(g, 0.05, M.ember, -0.5, 0.13, 0.34, { noCast: true });
    rod(g, [-0.4, 0, -0.3], [-0.36, 1.0, -0.4], 0.012, M.wood); box(g, 0.14, 0.07, 0.07, M.iron, -0.36, 1.0, -0.4);
    fireLight(g, -0.05, 1.5, 0, 5, 4.5); anchor(g, -0.05, 1.2, 0, FX.sparks, { dir: [0, 1, 0], rate: 0.7 }); anchor(g, -0.05, 1.3, 0, FX.smoke, { kind: 'smoke' });
  },
  ore(g) {
    for (const [x, m] of [[-0.4, M.ore], [0, M.coal], [0.4, M.slag]]) { box(g, 0.36, 0.5, 0.03, M.woodDark, x, 0, -0.3); box(g, 0.03, 0.5, 0.62, M.woodDark, x - 0.18, 0, 0); mound(g, 0.17, m, x, 0.02, -0.05, 0.9); }
    box(g, 0.03, 0.5, 0.62, M.woodDark, 0.58, 0, 0);
    rod(g, [0.5, 0, 0.3], [0.3, 0.9, 0.2], 0.012, M.wood); box(g, 0.16, 0.02, 0.2, M.iron, 0.52, 0, 0.36, { rx: 0.3 });
  },
};

// Temper colours, straw to blue, as a strip on the bluing bench.
function tSwatch() {
  const t = T.card('', 0);
  const c = t.image.getContext('2d'), w = t.image.width, h = t.image.height;
  const g = c.createLinearGradient(0, 0, w, 0);
  [['#e8d9a0', 0], ['#d9b25c', 0.25], ['#a8672f', 0.45], ['#7a3f78', 0.6], ['#3a4fa8', 0.8], ['#7fa9c9', 1]].forEach(([col, s]) => g.addColorStop(s, col));
  c.fillStyle = g; c.fillRect(0, 0, w, h); t.needsUpdate = true;
  return new THREE.MeshLambertMaterial({ map: t });
}
