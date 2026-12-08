/* Runs the bottleneck counterfactuals off the main thread. Same model file as the page. */
importScripts('models.js');
self.onmessage = function (e) {
  const d = e.data || {};
  try {
    const t0 = Date.now();
    const res = self.AurModels.bottleneck.compare(d.seed >>> 0, Math.min(1000, Math.max(1, d.runs | 0)), d.mine || []);
    self.postMessage({ ok: true, res: res, ms: Date.now() - t0 });
  } catch (err) {
    self.postMessage({ ok: false, err: String(err && err.message || err) });
  }
};
