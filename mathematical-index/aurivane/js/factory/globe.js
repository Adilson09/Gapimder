// Aurivane Fjord Campus: the client globe. A dot globe (land as instanced dots), a thin fresnel atmosphere, the campus
// in red, one marker per client whose height grows with its total orders, and great-circle delivery arcs from the
// campus with an animated flow in the ice colour (static when the viewer prefers reduced motion).
//
// API
//   const globe = await createGlobe({ radius = 1, clients, campus, aircraft, T, root = '.' })
//     clients   CLIENTS from js/data/brand.js ({ name, city, lat, lon, orders: { modelId: n }, delivered })
//     campus    BRAND.campus ({ lat, lon })
//     aircraft  AIRCRAFT (used for order values in globe.info)
//     T         tier budget from createRenderer (T.instances scales the dot count: every k-th point is kept)
//     root      URL of the project root relative to the page (data/globe-dots.json and data/land-lines.json load from it)
//   globe.group                       THREE.Group, centred on the origin, north = +Y, longitude 0 faces +Z, east = +X.
//                                     Unlit (self-shaded) materials, so it looks the same in any scene. Keep it unrotated
//                                     or rotate the group: focus() and clientScreenPositions() use its world matrix.
//   globe.update(dt, t)               advance the arc flow and campus pulse (call every frame; dt in seconds)
//   globe.focus(lat, lon, distance?)  → { position: Vector3, target: Vector3 } world-space camera pose looking at that
//                                     point from above (distance from the centre, default 3.1 × radius)
//   globe.highlight(i | null)         brighten client i's marker and arc, dim the others; null clears
//   globe.clientScreenPositions(camera, w, h) → [{ i, x, y, visible }] CSS pixels of each marker tip;
//                                     visible = on the near side of the globe and inside the view
//   globe.latLonToVector(lat, lon, alt = 0) → Vector3 in group space (alt in units of radius above the surface)
//   globe.info                        [{ i, name, city, orders, valueUSDm }] per client
//   globe.setReducedMotion(bool)      force static arcs (also follows the prefers-reduced-motion media query)
//   globe.dispose()
import { THREE, reducedMotion } from '../core/gfx.js';
import {
  Fn, uniform, attribute, float, vec3, vec4, color, mix, smoothstep, fract, pow, max, clamp, abs, sin,
  normalView, positionViewDirection, positionLocal, instanceIndex, select, length, dot, normalize,
} from 'three/tsl';

const ICE = '#8fd3ea';
const RED = '#c81e2c';

export function latLonToVector(lat, lon, r = 1, out = new THREE.Vector3()) {
  const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180;
  return out.set(r * Math.cos(la) * Math.sin(lo), r * Math.sin(la), r * Math.cos(la) * Math.cos(lo));
}

async function loadJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}

export async function createGlobe({ radius = 1, clients = [], campus = { lat: 48.33, lon: -70.99 }, aircraft = [], T = { instances: 1 }, root = '.' } = {}) {
  const R = radius;
  const base = String(root).replace(/\/$/, '');
  const [dots, lines] = await Promise.all([
    loadJSON(`${base}/data/globe-dots.json`),
    loadJSON(`${base}/data/land-lines.json`).catch(() => null),
  ]);

  const group = new THREE.Group();
  group.name = 'globe';
  const disposables = [];
  const track = (...xs) => { disposables.push(...xs); return xs[0]; };

  const uTime = uniform(0);
  const uMotion = uniform(reducedMotion() ? 0 : 1);
  const uHi = uniform(-1);          // highlighted client index, -1 none
  const uHiOn = uniform(0);         // 1 while something is highlighted

  // Self-shading in view space: a soft key from upper left, so the globe reads as a sphere in any scene.
  const keyDir = vec3(-0.45, 0.55, 0.7).normalize();
  const lambert = () => clamp(dot(normalView, keyDir), 0, 1);
  const fresnel = () => float(1).sub(clamp(dot(normalView, positionViewDirection), 0, 1));

  // ── Ocean sphere ──
  const oceanMat = track(new THREE.MeshBasicNodeMaterial());
  oceanMat.colorNode = Fn(() => {
    const deep = color('#070c10'), lit = color('#122029');
    const c = mix(deep, lit, pow(lambert(), 1.4));
    const rim = pow(fresnel(), 4.0).mul(0.32);
    return c.add(color(ICE).mul(rim));
  })();
  const ocean = new THREE.Mesh(track(new THREE.SphereGeometry(R, 96, 64)), oceanMat);
  ocean.name = 'ocean';
  group.add(ocean);

  // ── Land dots (instanced) ──
  const total = dots.count;
  const frac = Math.max(0.15, Math.min(1, T && T.instances !== undefined ? T.instances : 1));
  const stride = Math.max(1, Math.round(1 / frac));
  const n = Math.floor(total / stride);
  const spacing = Math.sqrt((4 * Math.PI) / (dots.sphere || total / 0.29)) * R * Math.sqrt(stride);
  const dotGeo = track(new THREE.CircleGeometry(spacing * 0.3, 8));
  const dotMat = track(new THREE.MeshBasicNodeMaterial());
  dotMat.colorNode = Fn(() => {
    const dim = color('#2e434f'), lit = color('#b9cbd4');
    const c = mix(dim, lit, pow(lambert(), 0.9).mul(0.85).add(0.15));
    // Fade towards the limb for depth.
    const facing = clamp(dot(normalView, positionViewDirection), 0, 1);
    return c.mul(smoothstep(0.0, 0.45, facing).mul(0.75).add(0.25));
  })();
  const landDots = new THREE.InstancedMesh(dotGeo, dotMat, n);
  landDots.name = 'land';
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
    const zAxis = new THREE.Vector3(0, 0, 1), nrm = new THREE.Vector3();
    const sc = dots.scale || 100;
    for (let k = 0; k < n; k++) {
      const i = k * stride * 2;
      latLonToVector(dots.points[i] / sc, dots.points[i + 1] / sc, R * 1.0015, p);
      nrm.copy(p).normalize();
      q.setFromUnitVectors(zAxis, nrm);
      m.compose(p, q, s);
      landDots.setMatrixAt(k, m);
    }
    landDots.instanceMatrix.needsUpdate = true;
    landDots.computeBoundingSphere();
  }
  group.add(landDots);

  // ── Coastlines (faint) ──
  if (lines && lines.lines) {
    const pos = [];
    const sc = lines.scale || 100;
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    for (const L of lines.lines) {
      for (let i = 2; i < L.length; i += 2) {
        latLonToVector(L[i - 2] / sc, L[i - 1] / sc, R * 1.001, a);
        latLonToVector(L[i] / sc, L[i + 1] / sc, R * 1.001, b);
        pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
    }
    const g = track(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const lm = track(new THREE.LineBasicNodeMaterial({ transparent: true, depthWrite: false }));
    lm.colorNode = color('#6f97ab');
    lm.opacityNode = float(0.28);
    const coast = new THREE.LineSegments(g, lm);
    coast.name = 'coast';
    group.add(coast);
  }

  // ── Atmosphere: thin fresnel rim on a slightly larger back-face shell ──
  const atmoMat = track(new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  {
    const shell = 1.035;
    // Back faces: normalView points away from the viewer; |n.z| goes from ~0 at the shell's outer edge to ~0.42 at the
    // globe's limb. Glow peaks just outside the limb and falls off quickly outwards: a thin rim.
    const edge = Math.sqrt(1 - 1 / (shell * shell));
    atmoMat.colorNode = color(ICE);
    atmoMat.opacityNode = Fn(() => {
      const z = abs(dot(normalView, positionViewDirection));
      const t = clamp(z.div(edge), 0, 1);
      return pow(t, 2.4).mul(0.55);
    })();
    const atmo = new THREE.Mesh(track(new THREE.SphereGeometry(R * shell, 96, 64)), atmoMat);
    atmo.name = 'atmosphere';
    atmo.renderOrder = 2;
    group.add(atmo);
  }

  // ── Campus marker (red spike, pulsing ring) ──
  const campusPos = latLonToVector(campus.lat, campus.lon, R);
  const campusN = campusPos.clone().normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const campusQ = new THREE.Quaternion().setFromUnitVectors(up, campusN);
  const campusGroup = new THREE.Group();
  campusGroup.name = 'campus';
  campusGroup.position.copy(campusPos);
  campusGroup.quaternion.copy(campusQ);
  const redMat = track(new THREE.MeshBasicNodeMaterial());
  redMat.colorNode = Fn(() => mix(color('#7d0f18'), color('#ff3b48'), lambert().mul(0.7).add(0.3)))();
  const spikeH = R * 0.075;
  const spike = new THREE.Mesh(track(new THREE.CylinderGeometry(R * 0.004, R * 0.009, spikeH, 12).translate(0, spikeH / 2, 0)), redMat);
  const cap = new THREE.Mesh(track(new THREE.SphereGeometry(R * 0.02, 20, 12)), redMat);
  cap.position.y = spikeH;
  campusGroup.add(spike, cap);
  const ringMat = track(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  const ringPhase = fract(uTime.mul(0.55));
  ringMat.colorNode = color(RED).mul(1.6);
  ringMat.opacityNode = mix(float(0.55), float(1).sub(ringPhase).mul(0.9), uMotion);
  const ring = new THREE.Mesh(track(new THREE.RingGeometry(R * 0.024, R * 0.03, 48).rotateX(-Math.PI / 2)), ringMat);
  ring.position.y = R * 0.002;
  ring.material.positionNode = positionLocal.mul(mix(float(1.6), ringPhase.mul(2.6).add(0.6), uMotion));
  campusGroup.add(ring);
  group.add(campusGroup);

  // ── Client markers (instanced bars) ──
  const price = Object.fromEntries(aircraft.map((a) => [a.id, a.priceUSDm || 0]));
  const info = clients.map((c, i) => {
    const orders = Object.values(c.orders || {}).reduce((a, b) => a + b, 0);
    const valueUSDm = Object.entries(c.orders || {}).reduce((a, [k, v]) => a + v * (price[k] || 0), 0);
    return { i, name: c.name, city: c.city, orders, valueUSDm };
  });
  const maxOrders = Math.max(1, ...info.map((x) => x.orders));
  const heights = info.map((x) => R * (0.018 + 0.085 * Math.sqrt(x.orders / maxOrders)));
  const tips = clients.map((c, i) => latLonToVector(c.lat, c.lon, R + heights[i]));
  const barGeo = track(new THREE.CylinderGeometry(R * 0.0042, R * 0.0042, 1, 10, 1).translate(0, 0.5, 0));
  const barMat = track(new THREE.MeshBasicNodeMaterial());
  const idAttr = new THREE.InstancedBufferAttribute(new Float32Array(clients.map((_, i) => i)), 1);
  barGeo.setAttribute('clientId', idAttr);
  barMat.colorNode = Fn(() => {
    const id = attribute('clientId', 'float');
    const isHi = select(abs(id.sub(uHi)).lessThan(0.5), float(1), float(0));
    const base = mix(color('#4f8ea6'), color(ICE), lambert().mul(0.6).add(0.4));
    const lift = positionLocal.y; // 0 at the base, 1 at the tip (unit-height geometry)
    const c = base.mul(lift.mul(0.5).add(0.6));
    const dimmed = mix(c, c.mul(0.35), uHiOn.mul(float(1).sub(isHi)));
    return mix(dimmed, color('#ffffff'), isHi.mul(0.85));
  })();
  const bars = new THREE.InstancedMesh(barGeo, barMat, Math.max(1, clients.length));
  bars.name = 'clients';
  bars.count = clients.length;
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    clients.forEach((c, i) => {
      latLonToVector(c.lat, c.lon, R * 0.999, p);
      q.setFromUnitVectors(up, p.clone().normalize());
      s.set(1, heights[i] + R * 0.001, 1);
      m.compose(p, q, s);
      bars.setMatrixAt(i, m);
    });
    bars.instanceMatrix.needsUpdate = true;
    bars.computeBoundingSphere();
  }
  group.add(bars);
  // Tip beads
  const beadGeo = track(new THREE.SphereGeometry(R * 0.0078, 14, 10));
  beadGeo.setAttribute('clientId', idAttr);
  const beadMat = track(new THREE.MeshBasicNodeMaterial());
  beadMat.colorNode = Fn(() => {
    const id = attribute('clientId', 'float');
    const isHi = select(abs(id.sub(uHi)).lessThan(0.5), float(1), float(0));
    const c = mix(color('#a9e3f3'), color('#ffffff'), lambert().mul(0.5));
    return mix(mix(c, c.mul(0.4), uHiOn.mul(float(1).sub(isHi))), color(RED).mul(1.4), isHi);
  })();
  const beads = new THREE.InstancedMesh(beadGeo, beadMat, Math.max(1, clients.length));
  beads.name = 'clientTips';
  beads.count = clients.length;
  {
    const m = new THREE.Matrix4();
    tips.forEach((p, i) => { m.makeTranslation(p.x, p.y, p.z); beads.setMatrixAt(i, m); });
    beads.instanceMatrix.needsUpdate = true;
    beads.computeBoundingSphere();
  }
  group.add(beads);

  // ── Delivery arcs: one merged tube geometry, flow animated in TSL ──
  {
    const SEG = 80, RAD = 6, tubeR = R * 0.0028;
    const pos = [], nrm = [], sAttr = [], tAttr = [], idA = [], idx = [];
    const a = campusN.clone();
    const tmp = new THREE.Vector3(), prev = new THREE.Vector3(), tan = new THREE.Vector3(), nA = new THREE.Vector3(), nB = new THREE.Vector3();
    let vbase = 0;
    clients.forEach((c, ci) => {
      const b = latLonToVector(c.lat, c.lon, 1);
      const ang = a.angleTo(b);
      const lift = R * (0.012 + 0.2 * Math.pow(ang / Math.PI, 0.85));
      const pts = [];
      for (let k = 0; k <= SEG; k++) {
        const t = k / SEG;
        // slerp
        let p;
        if (ang < 1e-4) p = a.clone();
        else p = a.clone().multiplyScalar(Math.sin((1 - t) * ang) / Math.sin(ang)).add(tmp.copy(b).multiplyScalar(Math.sin(t * ang) / Math.sin(ang)));
        p.normalize().multiplyScalar(R + lift * Math.sin(Math.PI * t) + R * 0.002);
        pts.push(p);
      }
      let s = 0;
      for (let k = 0; k <= SEG; k++) {
        const p = pts[k];
        if (k > 0) s += p.distanceTo(pts[k - 1]);
        tan.copy(pts[Math.min(SEG, k + 1)]).sub(pts[Math.max(0, k - 1)]).normalize();
        nA.copy(p).normalize().cross(tan).normalize();
        nB.copy(tan).cross(nA).normalize();
        for (let r = 0; r < RAD; r++) {
          const th = (r / RAD) * Math.PI * 2;
          const cx = Math.cos(th), sy = Math.sin(th);
          const nx = nA.x * cx + nB.x * sy, ny = nA.y * cx + nB.y * sy, nz = nA.z * cx + nB.z * sy;
          pos.push(p.x + nx * tubeR, p.y + ny * tubeR, p.z + nz * tubeR);
          nrm.push(nx, ny, nz);
          sAttr.push(s / R); tAttr.push(k / SEG); idA.push(ci);
        }
      }
      for (let k = 0; k < SEG; k++) {
        for (let r = 0; r < RAD; r++) {
          const i0 = vbase + k * RAD + r, i1 = vbase + k * RAD + ((r + 1) % RAD);
          const j0 = i0 + RAD, j1 = i1 + RAD;
          idx.push(i0, j0, i1, i1, j0, j1);
        }
      }
      vbase += (SEG + 1) * RAD;
      void prev;
    });
    const g = track(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('arcS', new THREE.Float32BufferAttribute(sAttr, 1));
    g.setAttribute('arcT', new THREE.Float32BufferAttribute(tAttr, 1));
    g.setAttribute('arcId', new THREE.Float32BufferAttribute(idA, 1));
    g.setIndex(idx);
    const am = track(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const arcS = attribute('arcS', 'float'), arcT = attribute('arcT', 'float'), arcId = attribute('arcId', 'float');
    const isHi = select(abs(arcId.sub(uHi)).lessThan(0.5), float(1), float(0));
    const dim = mix(float(1), float(0.18), uHiOn.mul(float(1).sub(isHi)));
    const ends = smoothstep(0.0, 0.05, arcT).mul(smoothstep(1.0, 0.93, arcT));
    // Animated: comets travel from the campus to the client, about one every 0.9 radius of route.
    const ph = fract(arcS.mul(1.1).sub(uTime.mul(0.32)).add(arcId.mul(0.137)));
    const comet = pow(ph, 9.0).mul(1.6).add(smoothstep(0.985, 1.0, ph).mul(-1.6));
    const animated = float(0.16).add(max(comet, 0));
    // Static (reduced motion): a calm gradient brightening towards the client.
    const still = float(0.25).add(arcT.mul(0.45));
    const inten = mix(still, animated, uMotion).mul(ends).mul(dim).mul(mix(float(1), float(2.2), isHi));
    am.colorNode = mix(color(ICE), color('#ffffff'), isHi.mul(0.35)).mul(inten);
    am.opacityNode = clamp(inten, 0, 1);
    const arcs = new THREE.Mesh(g, am);
    arcs.name = 'arcs';
    arcs.renderOrder = 3;
    group.add(arcs);
  }

  // Reduced-motion follows the media query live.
  let forced = null;
  const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const onMq = () => { if (forced === null) uMotion.value = mq.matches ? 0 : 1; };
  if (mq && mq.addEventListener) mq.addEventListener('change', onMq);

  // ── API ──
  const _v = new THREE.Vector3(), _c = new THREE.Vector3(), _cam = new THREE.Vector3();

  function update(dt = 0) {
    if (uMotion.value > 0) uTime.value += Math.min(0.1, Math.max(0, dt));
  }

  function focus(lat, lon, distance = R * 3.1) {
    group.updateWorldMatrix(true, false);
    const target = group.localToWorld(new THREE.Vector3(0, 0, 0));
    const p = group.localToWorld(latLonToVector(lat, lon, R));
    const dir = p.clone().sub(target).normalize();
    const scale = new THREE.Vector3().setFromMatrixScale(group.matrixWorld).x || 1;
    // Look from a little south of the point so the north reads up and the marker sits above centre.
    const north = group.localToWorld(latLonToVector(Math.min(89, lat + 25), lon, R)).sub(target).normalize();
    const side = new THREE.Vector3().crossVectors(dir, north).normalize();
    const tilted = dir.clone().applyAxisAngle(side, 0.18).normalize();
    return { position: target.clone().add(tilted.multiplyScalar(distance * scale)), target };
  }

  function highlight(i) {
    if (i === null || i === undefined || i < 0 || i >= clients.length) { uHi.value = -1; uHiOn.value = 0; }
    else { uHi.value = i; uHiOn.value = 1; }
  }

  function clientScreenPositions(camera, w, h) {
    group.updateWorldMatrix(true, false);
    camera.updateMatrixWorld();
    _c.set(0, 0, 0).applyMatrix4(group.matrixWorld);
    _cam.setFromMatrixPosition(camera.matrixWorld);
    return tips.map((tip, i) => {
      _v.copy(tip).applyMatrix4(group.matrixWorld);
      // Occlusion by the globe: the tip is visible when the segment to the camera does not cross the sphere.
      const toCam = _cam.clone().sub(_v);
      const dist = toCam.length();
      toCam.divideScalar(dist);
      const oc = _v.clone().sub(_c);
      const rr = R * (new THREE.Vector3().setFromMatrixScale(group.matrixWorld).x || 1);
      const bq = oc.dot(toCam), cq = oc.lengthSq() - rr * rr;
      const disc = bq * bq - cq;
      let hidden = false;
      if (disc > 0) { const t1 = -bq - Math.sqrt(disc); if (t1 > 0 && t1 < dist) hidden = true; }
      _v.project(camera);
      const x = (_v.x * 0.5 + 0.5) * w, y = (-_v.y * 0.5 + 0.5) * h;
      const inView = _v.z > -1 && _v.z < 1 && x >= 0 && x <= w && y >= 0 && y <= h;
      return { i, x, y, visible: !hidden && inView };
    });
  }

  function setReducedMotion(on) { forced = on === null ? null : !!on; uMotion.value = forced === null ? (reducedMotion() ? 0 : 1) : (forced ? 0 : 1); }

  function dispose() {
    if (mq && mq.removeEventListener) mq.removeEventListener('change', onMq);
    for (const d of disposables) d.dispose && d.dispose();
    landDots.dispose && landDots.dispose();
    bars.dispose && bars.dispose();
    beads.dispose && beads.dispose();
  }

  return {
    group, update, focus, highlight, clientScreenPositions, info, setReducedMotion, dispose,
    latLonToVector: (lat, lon, alt = 0) => latLonToVector(lat, lon, R * (1 + alt)),
    dotCount: n,
  };
}
