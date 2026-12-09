// Exact closest point on the car's triangles from the CPU, in double precision. Pure module (no DOM, no
// three.js): used by the metrics and fission workers and by Node tests.
//
//   closestOnTri(px, py, pz, P, o, out) -> squared distance; out <- closest point on triangle P[o..o+8]
//                                          (Ericson, Real-Time Collision Detection 5.1.5)
//   buildTriGrid(pos, T, cell, { count })  hashed uniform grid of triangles: every triangle is listed in each
//                                          cell of its bounding box whose centre lies within half a cell
//                                          diagonal of the triangle's plane. Counting sort, O(T + E) for E entries.
//   closestOnMesh(g, x, y, z, rMax, out) -> distance to the nearest triangle if it is within rMax, else Infinity;
//                                          out <- [qx, qy, qz, triangle]. Visits the cells within rMax: O(1) for
//                                          a fixed rMax / cell.

export function closestOnTri(px, py, pz, P, o, out) {
  const ax = P[o], ay = P[o + 1], az = P[o + 2], bx = P[o + 3], by = P[o + 4], bz = P[o + 5], cx = P[o + 6], cy = P[o + 7], cz = P[o + 8];
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let qx, qy, qz;
  done: {
    if (d1 <= 0 && d2 <= 0) { qx = ax; qy = ay; qz = az; break done; }
    const bpx = px - bx, bpy = py - by, bpz = pz - bz;
    const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) { qx = bx; qy = by; qz = bz; break done; }
    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); qx = ax + v * abx; qy = ay + v * aby; qz = az + v * abz; break done; }
    const cpx = px - cx, cpy = py - cy, cpz = pz - cz;
    const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
    if (d6 >= 0 && d5 <= d6) { qx = cx; qy = cy; qz = cz; break done; }
    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); qx = ax + w * acx; qy = ay + w * acy; qz = az + w * acz; break done; }
    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); qx = bx + w * (cx - bx); qy = by + w * (cy - by); qz = bz + w * (cz - bz); break done; }
    const s = va + vb + vc;
    if (!(s > 0)) { qx = ax; qy = ay; qz = az; break done; } // degenerate triangle (zero area): use a vertex
    const v = vb / s, w = vc / s;
    qx = ax + abx * v + acx * w; qy = ay + aby * v + acy * w; qz = az + abz * v + acz * w;
  }
  out[0] = qx; out[1] = qy; out[2] = qz;
  const dx = px - qx, dy = py - qy, dz = pz - qz;
  return dx * dx + dy * dy + dz * dz;
}

const key = (x, y, z, mask) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & mask;

// pos: Float32Array(9T) world-space triangle soup; cell: grid spacing (m); count: use the first `count` triangles
export function buildTriGrid(pos, T, cell, { count = T } = {}) {
  const t0 = now();
  const n = Math.min(T, count), inv = 1 / cell, half = 0.8660254 * cell;
  let cap = 1; while (cap < 2 * n) cap <<= 1;
  const mask = cap - 1, start = new Int32Array(cap + 1);
  // the cells of triangle t (bounding box cells near its plane) are visited twice: count, then fill
  const visit = (t, fn) => {
    const o = 9 * t;
    const ax = pos[o], ay = pos[o + 1], az = pos[o + 2], bx = pos[o + 3], by = pos[o + 4], bz = pos[o + 5], cx = pos[o + 6], cy = pos[o + 7], cz = pos[o + 8];
    const x0 = Math.floor(Math.min(ax, bx, cx) * inv), x1 = Math.floor(Math.max(ax, bx, cx) * inv);
    const y0 = Math.floor(Math.min(ay, by, cy) * inv), y1 = Math.floor(Math.max(ay, by, cy) * inv);
    const z0 = Math.floor(Math.min(az, bz, cz) * inv), z1 = Math.floor(Math.max(az, bz, cz) * inv);
    if (x0 === x1 && y0 === y1 && z0 === z1) { fn(key(x0, y0, z0, mask)); return; }
    let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const nl = Math.hypot(nx, ny, nz);
    if (nl > 0) { nx /= nl; ny /= nl; nz /= nl; }
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (nl > 0) {
        const d = nx * ((x + 0.5) * cell - ax) + ny * ((y + 0.5) * cell - ay) + nz * ((z + 0.5) * cell - az);
        if (d > half || d < -half) continue;
      }
      fn(key(x, y, z, mask));
    }
  };
  for (let t = 0; t < n; t++) visit(t, (k) => { start[k + 1]++; });
  for (let k = 0; k < cap; k++) start[k + 1] += start[k];
  const E = start[cap], items = new Int32Array(E), fill = start.slice(0, cap);
  for (let t = 0; t < n; t++) visit(t, (k) => { items[fill[k]++] = t; });
  return { pos, T: n, cell, inv, mask, start, items, entries: E, ms: now() - t0 };
}

const tmp = [0, 0, 0];
export function closestOnMesh(g, x, y, z, rMax, out) {
  const inv = g.inv, P = g.pos;
  const x0 = Math.floor((x - rMax) * inv), x1 = Math.floor((x + rMax) * inv);
  const y0 = Math.floor((y - rMax) * inv), y1 = Math.floor((y + rMax) * inv);
  const z0 = Math.floor((z - rMax) * inv), z1 = Math.floor((z + rMax) * inv);
  let best = rMax * rMax, bt = -1, qx = 0, qy = 0, qz = 0;
  for (let cz = z0; cz <= z1; cz++) for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const k = key(cx, cy, cz, g.mask);
    for (let e = g.start[k], f = g.start[k + 1]; e < f; e++) {
      const t = g.items[e];
      const d = closestOnTri(x, y, z, P, 9 * t, tmp);
      if (d <= best) { best = d; bt = t; qx = tmp[0]; qy = tmp[1]; qz = tmp[2]; }
    }
  }
  if (bt < 0) return Infinity;
  if (out) { out[0] = qx; out[1] = qy; out[2] = qz; out[3] = bt; }
  return Math.sqrt(best);
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
