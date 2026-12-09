// node site/js/model.test.mjs — checks the browser model against values pinned in models/test_gpu_model.py
import * as m from './model.js';
const close = (a, b, rel = 1e-6, what = '') => { if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a - b) > rel * Math.abs(b)) throw new Error(`${what}: ${a} != ${b}`); };

close(m.peakTflops(128, 128, 2.5), 81.92, 1e-9, 'peak');
close(m.bandwidthGBs(384, 24), 1152, 1e-9, 'bw');
close(m.ridge(81.92, 1152), 71.1111111, 1e-6, 'ridge');
close(m.frameBudgetGflop(81.92, 0.8, 1020), 64.2509804, 1e-6, 'frame');
close(m.roofline(100, 2000, 8), 16, 1e-9, 'roof');
close(m.roofline(100, 2000, 32), 64, 1e-9, 'roof4');
close(m.yieldNegbin(600, 0.1), 1.2 ** -3, 1e-9, 'negbin');
close(m.yieldHarvested(600, 0.1, 144, 128, 2.6), 0.80451, 1e-4, 'harvest');
if (m.dieGrid(24.5, 24.5).length !== 93) throw new Error('dieGrid 600');
if (m.dieGrid(6.5, 6.5, 200).length !== 626) throw new Error('dieGrid ATC-1');
const r = m.evaluate({ clusters: 128, spare: 16, lanes: 128, ghz: 2.5, bus: 384, gbps: 28, area: 600, d0: 0.1, wafer: 20000, util: 0.8, fps: 1000, board: 357 });
close(r.dieCost, 267.3098, 1e-5, 'dieCost');
close(r.cardCost, 762.3609, 1e-5, 'cardCost');
close(r.ridge, 60.952381, 1e-6, 'ridge P');
console.log('site model matches python model');

if (m.evaluate({ clusters: 256, spare: 0, lanes: 128, ghz: 2.5, bus: 384, gbps: 28, area: 10, d0: 0.1, wafer: 20000, util: 0.8, fps: 1000, board: 357 }).fits) throw new Error('impossible fit');
if (Number.isFinite(m.unitCost(100, 0, 0.5).finished)) throw new Error('zero dies');

// Revision B / audit corrections mirrored from models/test_gpu_model.py
close(m.xmbPayloadMBs(16), 88.888889, 1e-6, 'xmb16');
close(m.xmbPayloadMBs(1), 33.333333, 1e-6, 'xmb1');
close(m.energyPerFlop('adapt'), 22.10528, 1e-5, 'E adapt');
close(m.energyPerFlop('cgpu'), 33.0018, 1e-5, 'E cgpu');
if (m.dieGrid(3.93, 5.12, 200).length !== 1329) throw new Error('split die sites');
{
  const dies = m.dieGrid(3.93, 5.12, 300); let g = 0, n = 0;
  for (let s = 0; s < 20; s++) for (const ok of m.clusteredGood(dies, 3.93, 20.1216, 0.5, 3, 30, s)) { g += ok; n++; }
  close(g / n, m.yieldNegbin(20.1216, 0.5), 0.01, 'clustered mean');
  const r = m.costRange({ clusters: 128, spare: 16, lanes: 128, ghz: 2.5, bus: 384, gbps: 28, area: 600, d0: 0.1, wafer: 20000, util: 0.8, fps: 1000, board: 357, pkg: 120, test: 8 });
  if (!(r.p10 < 762.36 && 762.36 < r.p90)) throw new Error('cost range ' + JSON.stringify(r));
}
console.log('revision B checks passed');
