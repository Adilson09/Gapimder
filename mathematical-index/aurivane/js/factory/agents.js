// Aurivane Fjord Campus: people, vehicles and particles, all simulated on the GPU with TSL compute (WebGPU compute
// shaders; transform feedback on the WebGL 2 fallback).
//   Workers   instanced capsule figures in hi-vis colours with hard hats, walking between aisles and work spots by
//             each jet and pausing to work; how many are on the floor follows the number of shifts.
//   AGVs      automated guided vehicles shuttling along the back aisles and the apron.
//   Sparks    welding and drilling bursts at the work spots in use, with gravity and a bounce on the floor.
//   Mist      paint overspray drifting around the jets in the paint hangar.
//   Snow      flakes falling in a box that travels with the camera.
// Counts scale with the tier budget (T.agents, T.particles). Reduced motion: nothing drifts, workers stand still.
//
// API
//   const agents = await createAgents({ renderer, scene, T, layout, ground })
//   agents.update(dt, t, camera, { reduced, shifts, welds: [{x,y,z}], paints: [{x,y,z,len,span,rot}] })
//   agents.counts   { workers, agvs, sparks, mist, snow }
//   agents.onFloor  workers on the floor for the current shifts (the rest are parked below ground)
//   agents.buffers  { workers, agvs, sparks, mist, snow } storage attributes (vec4 each), for read-back in tests
//   agents.dispose()
import { THREE, rng } from '../core/gfx.js';
import {
  Fn, If, uniform, uniformArray, float, vec3, vec4, color, mix, smoothstep, clamp, sin, abs, fract, floor, max, min, pow,
  hash, instanceIndex, instancedArray, instancedBufferAttribute, positionLocal, uv, length, atan, select, rotate, step,
} from 'three/tsl';

const MAX_WELD = 24, MAX_PAINT = 3;

export async function createAgents({ renderer, scene, T, layout, ground = 3 }) {
  const R = rng(911);
  const lerp = (a, b, t) => a + (b - a) * t;
  const group = new THREE.Group(); group.name = 'agents'; scene.add(group);
  const disposables = [];
  const track = (x) => { disposables.push(x); return x; };
  const uTime = uniform(0), uDt = uniform(0.016), uFrame = uniform(0), uActive = uniform(1), uCam = uniform(new THREE.Vector3());
  const uSnowOn = uniform(1);

  // ── Paths: each agent goes A → B → A with pauses at both ends ──
  const halls = layout.halls.filter((h) => !h.outdoor);
  const totalBays = halls.reduce((s, h) => s + h.bays, 0);
  const NW = Math.max(96, Math.round(T.agents * 0.6));
  const NA = Math.max(12, Math.round(T.agents * 0.05));
  const wA = new Float32Array(NW * 4), wB = new Float32Array(NW * 4), wKind = new Float32Array(NW);
  let k = 0;
  const G = ground + 0.12;
  const pushW = (ax, ay, az, bx, by, bz, speed, kind) => {
    if (k >= NW) return;
    const len = Math.max(2, Math.hypot(bx - ax, bz - az));
    const period = (len / speed) / 0.68 + 6 + R() * 10; // walking takes ~68% of the cycle, the rest is work
    wA.set([ax, ay, az, period], k * 4); wB.set([bx, by, bz, R()], k * 4); wKind[k] = kind; k++;
  };
  // workers per bay, in proportion
  const perBay = Math.max(1, Math.floor(NW * 0.9 / totalBays));
  for (const h of halls) {
    const kind = h.id === 'pnt' ? 2 : h.id === 'int' ? 1 : 0; // 0 hi-vis, 1 interiors (navy), 2 paint suits
    for (let b = 0; b < h.bays; b++) {
      const s = h.slots[b];
      for (let n = 0; n < perBay; n++) {
        if (h.line) {
          const side = R() < 0.5 ? -1 : 1;
          if (R() < 0.55) pushW(s.x - 13 + R() * 6, G + 3.75, s.z + side * 3.0, s.x + 4 + R() * 8, G + 3.75, s.z + side * 3.0, 1.1, kind);
          else pushW(s.x - h.pitch / 2 + 2, G, s.z + side * (20 + R() * 8), s.x - 10 + R() * 20, G, s.z + side * (2.2 + R() * 2), 1.3, kind);
        } else {
          const side = R() < 0.5 ? -1 : 1;
          const ax = s.x + side * (h.pitch / 2 - 1.5 - R() * 2), az = lerp(h.zb + 8, -6, R());
          const work = R();
          const bx = work < 0.6 ? s.x + side * (1.9 + R() * 1.5) : s.x + side * (5 + R() * 9);
          const bz = work < 0.6 ? s.z + lerp(-14, 15, R()) : s.z - 2 + R() * 5;
          pushW(ax, G, az, bx, G, bz, 1.3, kind);
        }
      }
    }
    // a few walking the back walkway
    for (let n = 0; n < Math.max(2, h.bays); n++) { const x = lerp(h.x0 + 10, h.x1 - 10, R()); pushW(x, G, h.zb + 2.8, x + (R() - 0.5) * 120, G, h.zb + 2.8, 1.4, kind); }
  }
  // ground crew on the flight test apron and around the lineup
  const flt = layout.hallById.flt;
  while (k < NW) {
    const s = flt.slots[Math.floor(R() * flt.slots.length)];
    if (R() < 0.7) pushW(s.x - 18 + R() * 6, G, s.z + 18 + R() * 8, s.x + (R() - 0.5) * 10, G, s.z + (R() - 0.5) * 20, 1.2, 0);
    else { const h = halls[Math.floor(R() * halls.length)]; const x = lerp(h.x0, h.x1, R()); pushW(x, G, h.zb + 2.8, x + (R() - 0.5) * 80, G, h.zb + 2.8, 1.4, 0); }
  }
  // AGVs: back aisles of the halls and the apron road
  const aA = new Float32Array(NA * 4), aB = new Float32Array(NA * 4);
  for (let i = 0; i < NA; i++) {
    let ax, az, bx, bz;
    if (i % 3 === 2) { ax = lerp(layout.apron.x0 + 40, layout.apron.x1 - 300, R()); bx = ax + 240 + R() * 500; az = bz = 80 + R() * 6; }
    else { const h = halls[i % halls.length]; ax = h.x0 + 10; bx = h.x1 - 10; az = bz = h.zb + 7.4 + (i % 2) * 1.0; }
    const len = Math.abs(bx - ax), period = (len / (2.4 + R() * 1.6)) / 0.68 + 8;
    aA.set([ax, G, az, period], i * 4); aB.set([bx, G, bz, R()], i * 4);
  }

  // ── Compute: agents along their paths ──
  function walker(n, A, B, speedBob) {
    const pa = instancedArray(A, 'vec4'), pb = instancedArray(B, 'vec4');
    const out = instancedArray(n, 'vec4');
    const kernel = Fn(() => {
      const i = instanceIndex;
      const a = pa.element(i), b = pb.element(i);
      const f = fract(uTime.div(a.w).add(b.w));
      const go = smoothstep(0.08, 0.42, f), back = smoothstep(0.58, 0.92, f);
      const s = go.sub(back);
      const p = mix(a.xyz, b.xyz, s);
      const d = b.xyz.sub(a.xyz).mul(select(f.lessThan(0.5), float(1), float(-1)));
      const heading = atan(d.x, d.z);
      const moving = go.mul(go.oneMinus()).add(back.mul(back.oneMinus())).mul(4).min(1);
      const bob = abs(sin(uTime.mul(8.5).add(b.w.mul(37)))).mul(speedBob).mul(moving);
      const on = step(hash(i.add(17)), uActive);
      out.element(i).assign(vec4(p.x, mix(float(-500), p.y.add(bob), on), p.z, heading));
    })().compute(n);
    return { out, kernel };
  }
  const W = walker(NW, wA, wB, 0.05);
  const A = walker(NA, aA, aB, 0.0);

  // ── Worker figures: body capsule (hi-vis), hard hat ──
  {
    const instancedKind = instancedBufferAttribute(new THREE.InstancedBufferAttribute(wKind, 1));
    const body = new THREE.CapsuleGeometry(0.24, 1.05, 4, 8).translate(0, 0.78, 0);
    const o = W.out.toAttribute();
    const bm = new THREE.MeshStandardNodeMaterial({ roughness: 0.75, metalness: 0 });
    bm.positionNode = rotate(positionLocal, vec3(0, o.w, 0)).add(o.xyz);
    bm.colorNode = Fn(() => {
      const v = hash(instanceIndex.add(3));
      const hv = mix(color(0xff6a13), color(0xd8f02a), step(0.55, v));
      const navy = color(0x23364d), suit = color(0xe8ecef);
      const y = positionLocal.y;
      const vest = smoothstep(0.75, 0.8, y).mul(smoothstep(1.32, 1.27, y));
      const kd = instancedKind;
      const top = select(kd.lessThan(0.5), hv, select(kd.lessThan(1.5), mix(navy, hv, vest), suit));
      const legs = select(kd.lessThan(1.5), color(0x2a3036), suit);
      return mix(legs, top, smoothstep(0.62, 0.7, y));
    })();
    bm.emissiveNode = Fn(() => {
      const y = positionLocal.y;
      const band = smoothstep(1.0, 1.03, y).mul(smoothstep(1.1, 1.07, y));
      return color(0xffffff).mul(band.mul(0.6).mul(step(instancedKind, 0.5)));
    })();
    const bodies = new THREE.InstancedMesh(track(body), track(bm), NW);
    bodies.frustumCulled = false; bodies.castShadow = false; bodies.name = 'workers';
    group.add(bodies);
    const hat = new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.66, 0);
    const hm = new THREE.MeshStandardNodeMaterial({ roughness: 0.35, metalness: 0 });
    hm.positionNode = rotate(positionLocal, vec3(0, o.w, 0)).add(o.xyz);
    hm.colorNode = Fn(() => { const v = hash(instanceIndex.add(11)); return mix(mix(color(0xf4f5f2), color(0xf2c21b), step(0.6, v)), color(0x1f5fa8), step(0.88, v)); })();
    const hats = new THREE.InstancedMesh(track(hat), track(hm), NW);
    hats.frustumCulled = false; hats.name = 'hardhats';
    group.add(hats);
  }
  // ── AGVs: low orange chassis with a load deck and a blue status light ──
  {
    const g = new THREE.BoxGeometry(1.6, 0.45, 3.2).translate(0, 0.3, 0);
    const o = A.out.toAttribute();
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, metalness: 0.2 });
    m.positionNode = rotate(positionLocal, vec3(0, o.w, 0)).add(o.xyz);
    m.colorNode = Fn(() => mix(color(0x2b3136), color(0xf07a1a), smoothstep(0.38, 0.42, positionLocal.y)))();
    m.emissiveNode = Fn(() => color(0x4fc3ff).mul(step(0.5, positionLocal.y).mul(step(1.45, positionLocal.z)).mul(2)))();
    const agvs = new THREE.InstancedMesh(track(g), track(m), NA);
    agvs.frustumCulled = false; agvs.name = 'agvs';
    group.add(agvs);
    const deck = new THREE.BoxGeometry(1.4, 0.9, 2.2).translate(0, 0.98, -0.3);
    const dm = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0 });
    dm.positionNode = rotate(positionLocal, vec3(0, o.w, 0)).add(o.xyz);
    dm.colorNode = Fn(() => mix(color(0x6b5a44), color(0x8f9aa3), step(0.5, hash(instanceIndex))))();
    const decks = new THREE.InstancedMesh(track(deck), track(dm), NA);
    decks.frustumCulled = false;
    group.add(decks);
  }

  // ── Sparks ──
  const NS = Math.max(256, Math.round(T.particles * 0.12));
  const weldArr = Array.from({ length: MAX_WELD }, () => new THREE.Vector4(0, -999, 0, 0));
  const uWeld = uniformArray(weldArr, 'vec4');
  const sPos = instancedArray(NS, 'vec4'), sVel = instancedArray(NS, 'vec4');
  const sparkInit = Fn(() => { sPos.element(instanceIndex).assign(vec4(0, -999, 0, hash(instanceIndex).mul(1.5))); })().compute(NS);
  const sparkStep = Fn(() => {
    const i = instanceIndex;
    const p = sPos.element(i), v = sVel.element(i);
    const np = vec3(p.xyz).toVar(), nv = vec3(v.xyz).toVar(), life = float(p.w).sub(uDt).toVar();
    If(life.lessThan(0), () => {
      const r0 = hash(i.add(uFrame.mul(7919))), r1 = hash(i.mul(3).add(uFrame.mul(104729)).add(1)), r2 = hash(i.mul(7).add(uFrame.mul(1299709)).add(2)), r3 = hash(i.mul(11).add(uFrame.mul(15485863)).add(3));
      const e = floor(r0.mul(MAX_WELD)).min(MAX_WELD - 1);
      const em = uWeld.element(e);
      // bursts: each work spot fires for a few seconds, then rests
      const gate = step(0.25, sin(uTime.mul(0.9).add(e.mul(2.37))).add(sin(uTime.mul(2.3).add(e.mul(0.71))).mul(0.4)));
      If(em.w.mul(gate).greaterThan(0.5), () => {
        const th = r1.mul(Math.PI * 2), up = r2.mul(0.8).add(0.2), sp = r3.mul(5.5).add(2.5);
        nv.assign(vec3(sin(th).mul(up.oneMinus().add(0.3)), up, sin(th.add(1.5708)).mul(up.oneMinus().add(0.3))).mul(sp));
        np.assign(em.xyz.add(vec3(r2.sub(0.5).mul(0.3), r3.sub(0.5).mul(0.2), r1.sub(0.5).mul(0.3))));
        life.assign(r0.mul(1.1).add(0.45));
      }).Else(() => {
        np.assign(vec3(0, -999, 0));
        life.assign(r1.mul(0.4).add(0.05));
      });
    }).Else(() => {
      nv.y.assign(nv.y.sub(uDt.mul(9.81)));
      np.assign(np.add(nv.mul(uDt)));
      If(np.y.lessThan(G).and(nv.y.lessThan(0)), () => {
        np.y.assign(G);
        nv.assign(vec3(nv.x.mul(0.5), nv.y.mul(-0.32), nv.z.mul(0.5)));
      });
    });
    sPos.element(i).assign(vec4(np, life));
    sVel.element(i).assign(vec4(nv, 0));
  })().compute(NS);
  {
    const sm = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false });
    const a = sPos.toAttribute();
    sm.positionNode = a.xyz;
    const life = clamp(a.w, 0, 1.5);
    const disc = pow(clamp(float(1).sub(length(uv().sub(0.5)).mul(2)), 0, 1), 1.6);
    sm.colorNode = mix(color(0xff5a12), color(0xfff2b8), clamp(life.mul(1.3), 0, 1)).mul(disc).mul(clamp(life.mul(3), 0, 1)).mul(4);
    sm.scaleNode = float(0.0042);
    const sparks = new THREE.Sprite(track(sm));
    sparks.count = NS; sparks.frustumCulled = false; sparks.renderOrder = 5; sparks.name = 'sparks';
    group.add(sparks);
  }

  // ── Paint mist ──
  const NM = Math.max(128, Math.round(T.particles * 0.04));
  const paintArr = Array.from({ length: MAX_PAINT }, () => new THREE.Vector4(0, -999, 0, 0));
  const paintDim = Array.from({ length: MAX_PAINT }, () => new THREE.Vector4(0, 0, 0, 0));
  const uPaint = uniformArray(paintArr, 'vec4'), uPaintDim = uniformArray(paintDim, 'vec4');
  const mPos = instancedArray(NM, 'vec4'), mVel = instancedArray(NM, 'vec4');
  const mistStep = Fn(() => {
    const i = instanceIndex;
    const p = mPos.element(i), v = mVel.element(i);
    const np = vec3(p.xyz).toVar(), nv = vec3(v.xyz).toVar(), life = float(p.w).sub(uDt).toVar(), age = float(v.w).add(uDt).toVar();
    If(life.lessThan(0), () => {
      const r0 = hash(i.add(uFrame.mul(6113))), r1 = hash(i.mul(5).add(uFrame.mul(92821)).add(4)), r2 = hash(i.mul(13).add(uFrame.mul(37199)).add(5)), r3 = hash(i.mul(17).add(uFrame.mul(5501)).add(6));
      const e = floor(r0.mul(MAX_PAINT)).min(MAX_PAINT - 1);
      const em = uPaint.element(e), dim = uPaintDim.element(e);
      If(em.w.greaterThan(0.5), () => {
        // spray guns work along the fuselage (x: length direction from dim.z/dim.w) and over the wings
        const along = r1.sub(0.5).mul(dim.x).mul(0.85);
        const side = select(r2.lessThan(0.5), float(-1), float(1));
        const off = select(r3.lessThan(0.7), side.mul(r3.mul(1.4).add(1.6)), side.mul(r3.mul(dim.y).mul(0.45)));
        const lx = along, lz = off;
        np.assign(vec3(em.x.add(lx.mul(dim.z)).add(lz.mul(dim.w)), em.y.add(r2.mul(4.0).sub(1.6)), em.z.sub(lx.mul(dim.w)).add(lz.mul(dim.z))));
        nv.assign(vec3(r1.sub(0.5).mul(0.6), r3.mul(0.35).add(0.05), r2.sub(0.5).mul(0.6)));
        life.assign(r0.mul(3.5).add(2.5));
        age.assign(0);
      }).Else(() => { np.assign(vec3(0, -999, 0)); life.assign(r1.mul(0.5).add(0.1)); });
    }).Else(() => {
      const sw = sin(uTime.mul(0.7).add(float(i).mul(0.37))).mul(0.25);
      np.assign(np.add(nv.add(vec3(sw, 0, sw.mul(-0.6))).mul(uDt)));
      nv.assign(nv.mul(float(1).sub(uDt.mul(0.15))));
    });
    mPos.element(i).assign(vec4(np, life));
    mVel.element(i).assign(vec4(nv, age));
  })().compute(NM);
  {
    const sm = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
    const a = mPos.toAttribute(), b = mVel.toAttribute();
    sm.positionNode = a.xyz;
    const disc = pow(clamp(float(1).sub(length(uv().sub(0.5)).mul(2)), 0, 1), 2.0);
    sm.colorNode = mix(color(0xf2f0ea), color(0xe7b8b4), step(0.86, hash(instanceIndex)));
    sm.opacityNode = disc.mul(smoothstep(0, 0.6, b.w)).mul(smoothstep(0, 1.2, a.w)).mul(0.16);
    sm.scaleNode = b.w.mul(0.55).add(0.7);
    const mist = new THREE.Sprite(track(sm));
    mist.count = NM; mist.frustumCulled = false; mist.renderOrder = 6; mist.name = 'paintMist';
    group.add(mist);
  }

  // ── Snow ──
  const NSN = Math.max(512, Math.round(T.particles * 0.35));
  const BOX = vec3(240, 150, 240);
  const snPos = instancedArray(NSN, 'vec4');
  const snowInit = Fn(() => {
    const i = instanceIndex;
    snPos.element(i).assign(vec4(hash(i).sub(0.5).mul(240), hash(i.add(9)).mul(150).sub(60), hash(i.add(19)).sub(0.5).mul(240), hash(i.add(29))));
  })().compute(NSN);
  const snowStep = Fn(() => {
    const i = instanceIndex;
    const p = snPos.element(i);
    const seed = p.w;
    const fall = seed.mul(0.6).add(0.75);
    const sway = sin(uTime.mul(seed.mul(1.3).add(0.6)).add(seed.mul(40))).mul(0.5);
    const q = p.xyz.add(vec3(sway.add(0.9), fall.negate(), sway.mul(0.6).sub(0.4)).mul(uDt));
    // wrap into a box centred on the camera
    const rel = q.sub(uCam).add(BOX.mul(0.5));
    const w = rel.sub(floor(rel.div(BOX)).mul(BOX)).sub(BOX.mul(0.5)).add(uCam);
    snPos.element(i).assign(vec4(w, seed));
  })().compute(NSN);
  {
    const sm = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
    const a = snPos.toAttribute();
    // no snow inside the hall band (roofs) and none below the ground
    const x0 = layout.halls[0].x0 - 2, x1 = layout.halls[layout.halls.length - 1].x1 + 2;
    const inHall = step(x0, a.x).mul(step(a.x, x1)).mul(step(-90, a.z)).mul(step(a.z, 1)).mul(step(a.y, ground + 38));
    const below = step(a.y, ground + 0.2);
    const hide = max(inHall, below);
    sm.positionNode = a.xyz;
    const disc = pow(clamp(float(1).sub(length(uv().sub(0.5)).mul(2)), 0, 1), 1.4);
    sm.colorNode = color(0xf4f8fb);
    sm.opacityNode = disc.mul(0.85).mul(hide.oneMinus()).mul(uSnowOn);
    sm.scaleNode = a.w.mul(0.08).add(0.07).mul(hide.oneMinus());
    const snow = new THREE.Sprite(track(sm));
    snow.count = NSN; snow.frustumCulled = false; snow.renderOrder = 7; snow.name = 'snow';
    group.add(snow);
  }

  await renderer.computeAsync([sparkInit, snowInit]);
  await renderer.computeAsync([W.kernel, A.kernel]);

  let frame = 0, lastEmit = -1, still = false;
  function update(dt, t, camera, { reduced = false, shifts = 2, welds = [], paints = [] } = {}) {
    uActive.value = shifts >= 3 ? 1 : shifts === 2 ? 0.72 : 0.42;
    if (reduced) {
      // workers hold their places; nothing drifts
      uSnowOn.value = 0;
      if (!still) { still = true; renderer.compute([W.kernel, A.kernel]); }
      else if (frame % 30 === 0) renderer.compute([W.kernel, A.kernel]); // shift changes still show
      frame++;
      return;
    }
    still = false;
    uSnowOn.value = 1;
    frame++;
    uFrame.value = frame % 100000;
    uTime.value += dt;
    uDt.value = Math.min(dt, 0.05);
    uCam.value.copy(camera.position);
    if (t - lastEmit > 0.5) {
      lastEmit = t;
      // nearest work spots to the camera get the sparks
      const cp = camera.position;
      const sorted = welds.slice().sort((a, b) => ((a.x - cp.x) ** 2 + (a.z - cp.z) ** 2) - ((b.x - cp.x) ** 2 + (b.z - cp.z) ** 2));
      for (let i = 0; i < MAX_WELD; i++) { const w = sorted[i]; if (w) weldArr[i].set(w.x, w.y, w.z, 1); else weldArr[i].set(0, -999, 0, 0); }
      for (let i = 0; i < MAX_PAINT; i++) {
        const p = paints[i];
        if (p) { paintArr[i].set(p.x, p.y, p.z, 1); paintDim[i].set(p.len, p.span, Math.cos(p.rot), Math.sin(p.rot)); }
        else paintArr[i].set(0, -999, 0, 0);
      }
    }
    renderer.compute([W.kernel, A.kernel, sparkStep, mistStep, snowStep]);
  }

  // same rule as the compute kernel: worker i is on the floor when hash(i + 17) < uActive
  const hashF = (i) => { let x = ((i >>> 0) * 747796405 + 2891336453) >>> 0; let w = Math.imul((x >>> ((x >>> 28) + 4)) ^ x, 277803737) >>> 0; w = ((w >>> 22) ^ w) >>> 0; return w / 4294967296; };
  const workerHash = Float32Array.from({ length: NW }, (_, i) => hashF(i + 17));
  return {
    update,
    get onFloor() { let n = 0; const a = uActive.value; for (let i = 0; i < NW; i++) if (workerHash[i] < a) n++; return n; },
    buffers: { workers: W.out.value, agvs: A.out.value, sparks: sPos.value, mist: mPos.value, snow: snPos.value },
    counts: { workers: NW, agvs: NA, sparks: NS, mist: NM, snow: NSN },
    group,
    dispose() { scene.remove(group); for (const d of disposables) d.dispose && d.dispose(); },
  };
}
