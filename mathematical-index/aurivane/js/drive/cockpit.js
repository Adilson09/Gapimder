// The Saguenay's cabin as a working cockpit: the steering wheel turns about its column (14:1, ±450°), shift paddles
// behind it, a drawn instrument cluster (tachometer or power meter, speedometer, gear, lap time, delta, range) laid
// over the analogue gauge faces, the centre screen showing the circuit map and laps, glass that reads as glass from
// inside, the driver's seat back and headrest hidden from the eye point, and interior materials lit for a cabin.
//
// setupCockpit(car, mats, { circuit, envTex }) -> {
//   colFrame, pivot, setSteer(deg), pullPaddle(side), update(dt), drawCluster(data), drawScreen(data),
//   setMode('cockpit'|'bonnet'|'chase'), paddles }
import { THREE } from '../core/gfx.js';
import { float, abs, dot, pow, normalView, positionViewDirection, positionLocal, mx_noise_float, vec3, mix, uv, texture } from 'three/tsl';

export const WHEEL_CENTRE = new THREE.Vector3(0.151, 1.049, -0.4305); // GLB metres (rim tube centre plane)
export const RIM_R = 0.1655, TUBE_R = 0.018;
const sanitize = (s) => s.replace(/\s/g, '_').replace(/[\[\]\.:\/]/g, '');

export function setupCockpit(car, mats, { circuit, envTex }) {
  const root = car.root;
  const get = (name) => car.byName.get(name) || car.byName.get(sanitize(name)) || null;
  root.updateMatrixWorld(true);

  // ── Steering wheel pivot ──
  const colFrame = new THREE.Group(); colFrame.name = 'Drive_Column_Frame'; colFrame.position.copy(WHEEL_CENTRE);
  const pivot = new THREE.Group(); pivot.name = 'Drive_Wheel_Pivot';
  colFrame.add(pivot); root.add(colFrame); colFrame.updateMatrixWorld(true);
  const column = get('Steering_Wheel_And_Column');
  const moved = [];
  if (column) {
    for (const o of column.children.slice()) {
      const nm = o.name || '';
      if (/^Steering_/.test(nm) && !/^Steering_Column/.test(nm)) { pivot.attach(o); moved.push(nm); }
    }
  }
  // Spokes and core in dark satin metal, like a hand-finished wheel, instead of the generic part finish.
  const spokeMat = new THREE.MeshStandardNodeMaterial({ color: 0x3b4146, metalness: 0.85, roughness: 0.32 });
  pivot.traverse((o) => { if (o.isMesh && /(Spoke|Metal_Core)/.test(o.name + ' ' + (o.parent ? o.parent.name : ''))) { o.material = spokeMat; o.userData.mat = spokeMat; } });

  // ── Paddles: satin aluminium blades behind the spokes, hinged near the hub ──
  const paddleShape = new THREE.Shape();
  {
    const r0 = 0.088, r1 = 0.206, w0 = 0.014, w1 = 0.021, k = 0.008;
    paddleShape.moveTo(r0, -w0 + 0.004);
    paddleShape.lineTo(r1 - k, -w1); paddleShape.quadraticCurveTo(r1, -w1, r1, -w1 + k);
    paddleShape.lineTo(r1, w1 - k); paddleShape.quadraticCurveTo(r1, w1, r1 - k, w1);
    paddleShape.lineTo(r0, w0 + 0.004); paddleShape.quadraticCurveTo(r0 - 0.008, 0.004, r0, -w0 + 0.004);
  }
  const paddleGeo = new THREE.ExtrudeGeometry(paddleShape, { depth: 0.005, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 2, curveSegments: 6 });
  const paddleMat = mats.aluminium || mats.satin || mats.metal;
  const paddles = {};
  for (const side of [-1, 1]) {
    // Shape x → radial, shape y → tangential, extrusion z → away from the driver (+X).
    const th = side * (72 * Math.PI / 180);
    const n = new THREE.Vector3(0, Math.cos(th), Math.sin(th)), t = new THREE.Vector3(0, -Math.sin(th), Math.cos(th));
    const hinge = new THREE.Group();
    hinge.position.copy(n).multiplyScalar(0.088).add(new THREE.Vector3(0.026, 0, 0));
    const basis = new THREE.Matrix4().makeBasis(n, t, new THREE.Vector3(1, 0, 0));
    hinge.quaternion.setFromRotationMatrix(basis);
    const swing = new THREE.Group(); hinge.add(swing); // rotates about the blade's own tangent axis
    const mesh = new THREE.Mesh(paddleGeo, paddleMat);
    mesh.position.set(-0.088, 0, 0); mesh.castShadow = true; mesh.receiveShadow = true;
    swing.add(mesh); pivot.add(hinge);
    // Small engraved mark: a thin dark inlay strip on the driver face.
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.0035, 0.0006), mats.blackTrim || mats.plastic);
    mark.position.set(0.17 - 0.088, 0, -0.0013); swing.add(mark);
    paddles[side < 0 ? 'left' : 'right'] = { hinge, swing, pull: 0, t: 0 };
  }

  // ── Hide the analogue faces, ticks and needles, and the screen tiles; the drawn displays sit in their place ──
  const hideNames = ['Analog_Gauge_Face_0', 'Analog_Gauge_Face_1', 'Analog_Gauge_Ticks_0', 'Analog_Gauge_Ticks_1', 'Gauge_Needle_0', 'Gauge_Needle_1',
    'Cluster_Centre_Display', 'Cluster_Status_Bar_0', 'Cluster_Status_Bar_1', 'Cluster_Status_Bar_2', 'Cluster_Status_Bar_3',
    'Infotainment_App_Tile_-1_-1', 'Infotainment_App_Tile_-1_1', 'Infotainment_App_Tile_1_-1', 'Infotainment_App_Tile_1_1', 'Infotainment_Status_Line', 'Status_Line'];
  for (const nm of hideNames) { const o = get(nm); if (o) o.visible = false; }
  car.root.traverse((o) => { if (/^Infotainment_(App_Tile|Status)/.test(o.name)) o.visible = false; });

  // ── Cluster: one canvas behind the two chrome rings, spanning both gauges and the centre ──
  const CL = { z0: -0.615, z1: -0.245, y0: 1.05, y1: 1.2, x: 0.2592 };
  const clusterCv = document.createElement('canvas'); clusterCv.width = 1024; clusterCv.height = 416;
  const cg = clusterCv.getContext('2d');
  const clusterTex = new THREE.CanvasTexture(clusterCv); clusterTex.colorSpace = THREE.SRGBColorSpace; clusterTex.anisotropy = 8;
  const screenMat = (tex, gain) => {
    const m = new THREE.MeshBasicNodeMaterial({ toneMapped: false });
    m.colorNode = texture(tex, uv()).rgb.mul(gain);
    return m;
  };
  const clusterPlane = new THREE.Mesh(new THREE.PlaneGeometry(CL.z1 - CL.z0, CL.y1 - CL.y0).rotateY(-Math.PI / 2), screenMat(clusterTex, 1.0));
  clusterPlane.position.set(CL.x, (CL.y0 + CL.y1) / 2, (CL.z0 + CL.z1) / 2); clusterPlane.name = 'Drive_Cluster';
  root.add(clusterPlane);
  const toPx = (z, y) => [((z - CL.z0) / (CL.z1 - CL.z0)) * 1024, ((CL.y1 - y) / (CL.y1 - CL.y0)) * 416];
  const dialL = toPx(-0.5415, 1.125), dialR = toPx(-0.3175, 1.125), dialRad = (0.066 / (CL.z1 - CL.z0)) * 1024;

  // ── Centre screen: circuit map and laps ──
  const SC = { z0: -0.118, z1: 0.118, y0: 1.023, y1: 1.167, x: 0.2652 };
  const screenCv = document.createElement('canvas'); screenCv.width = 800; screenCv.height = 488;
  const sg = screenCv.getContext('2d');
  const screenTex = new THREE.CanvasTexture(screenCv); screenTex.colorSpace = THREE.SRGBColorSpace; screenTex.anisotropy = 8;
  const screenPlane = new THREE.Mesh(new THREE.PlaneGeometry(SC.z1 - SC.z0 - 0.004, SC.y1 - SC.y0 - 0.004).rotateY(-Math.PI / 2), screenMat(screenTex, 0.92));
  screenPlane.position.set(SC.x, (SC.y0 + SC.y1) / 2, 0); screenPlane.name = 'Drive_Screen';
  root.add(screenPlane);
  // Map path, projected once.
  const B = circuit.bounds, S = circuit.samples;
  const mapBox = { x: 28, y: 92, w: 430, h: 360 };
  const scale = Math.min(mapBox.w / (B.maxX - B.minX), mapBox.h / (B.maxZ - B.minZ));
  const mx = (x) => mapBox.x + (x - B.minX) * scale + (mapBox.w - (B.maxX - B.minX) * scale) / 2;
  const mz = (z) => mapBox.y + (z - B.minZ) * scale + (mapBox.h - (B.maxZ - B.minZ) * scale) / 2;
  const mapPath = new Path2D();
  for (let i = 0; i <= circuit.n; i += 4) { const k = i % circuit.n; if (i) mapPath.lineTo(mx(S.x[k]), mz(S.z[k])); else mapPath.moveTo(mx(S.x[k]), mz(S.z[k])); }
  mapPath.closePath();

  // ── Cabin glass seen from inside: clear, with a fresnel sheen and the sky in it ──
  const cabinGlass = new THREE.MeshStandardNodeMaterial({ color: 0x0b1418, roughness: 0.04, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  {
    const ndv = abs(dot(normalView, positionViewDirection));
    cabinGlass.opacityNode = float(0.07).add(pow(float(1).sub(ndv), 4).mul(0.55));
  }
  const glassMeshes = [];
  root.traverse((o) => { if (o.isMesh && o.userData.slot === 'glass') glassMeshes.push(o); });

  // Seat back and headrest: hidden from the eye point (they would fill the view when looking round).
  const seatHide = ['Driver_Headrest', 'Driver_Headrest_Post_-1', 'Driver_Headrest_Post_1', 'Driver_Seat_Backrest', 'Driver_Backrest_Centre_Insert',
    'Driver_Backrest_Bolster_-1', 'Driver_Backrest_Bolster_1', 'Driver_Backrest_Stitch_-1', 'Driver_Backrest_Stitch_1', 'Driver_Seat_Side_Airbag_Housing', 'Driver_Seat_Lumbar_Support']
    .map(get).filter(Boolean);

  // Seen from the seat, the pillars show their cabin side (trimmed in the headliner), and the wiring and
  // drain tubes that run behind the headliner and dash stay hidden.
  const pillars = [], buried = [];
  const buriedRe = /^(Sunroof_Drain_|Roof_Overhead_Harness|Roof_Header_Harness|Dash_Harness|Door_Internal_Harness)/;
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (/^[AB]_pillar_[LR]$/.test(o.name)) pillars.push({ o, mat: o.material });
    else if (buriedRe.test(o.name)) buried.push(o);
  });
  const pillarTrim = mats.headliner || null;

  // Interior-only materials take a dimmer environment (the sky reaches the cabin through glass and shade).
  for (const k of ['leather', 'leatherAccent', 'wood', 'stitch', 'carpet', 'headliner', 'belt', 'ivory']) {
    const m = mats[k]; if (!m || !envTex) continue; m.envMap = envTex; m.envMapIntensity = 0.42; m.needsUpdate = true;
  }

  // Exterior finishes keep the full environment; the cabin (everything else on the car) is dimmed in the
  // driver's view, because the sky only reaches it through the glass.
  for (const k of ['paint', 'paintRoof', 'glass', 'glassDark', 'chrome', 'brightwork', 'lampLens', 'lampClear', 'tailLens', 'rim', 'rubber']) {
    const m = mats[k]; if (!m || !envTex || m.envMap) continue; m.envMap = envTex; m.envMapIntensity = m.envMapIntensity ?? 1; m.needsUpdate = true;
  }
  if (envTex) { cabinGlass.envMap = envTex; cabinGlass.envMapIntensity = 1.2; }
  function setMode(mode, scene, hemi) {
    const inside = mode === 'cockpit';
    for (const o of glassMeshes) o.material = inside ? cabinGlass : o.userData.mat;
    for (const o of seatHide) o.visible = !inside;
    for (const o of buried) o.visible = !inside;
    if (pillarTrim) for (const p of pillars) p.o.material = inside ? pillarTrim : p.mat;
    if (scene) scene.environmentIntensity = inside ? 0.3 : 0.95;
    if (hemi) hemi.intensity = inside ? 0.08 : 0.35;
  }

  function setSteer(deg) { pivot.rotation.x = (deg * Math.PI) / 180; }
  function pullPaddle(side) { const p = paddles[side]; if (p) p.t = 0.24; }
  function update(dt) {
    for (const k in paddles) {
      const p = paddles[k];
      p.t = Math.max(0, p.t - dt);
      const target = p.t > 0.08 ? 1 : 0;
      p.pull += (target - p.pull) * (1 - Math.exp(-dt / 0.03));
      p.swing.rotation.y = p.pull * 0.16; // outer end towards the driver
    }
  }

  // ── Drawing ──
  const FONT = '"Archivo", "Helvetica Neue", Arial, sans-serif';
  const setFont = (g, w, px, wide) => { g.font = `${w} ${px}px ${FONT}`; try { g.fontStretch = wide ? 'expanded' : 'normal'; } catch { /* older canvas */ } };
  const ICE = '#8fd3ea', INK = '#e8edf0', MUTED = '#8a969d', RED = '#e0303e';

  function dial(g, [cx, cy], r, frac, { max, step, minor, redFrom, label, unit, valueText, ev, labels }) {
    const a0 = Math.PI * 0.75, sweep = Math.PI * 1.5;
    // Face
    const grd = g.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r);
    grd.addColorStop(0, '#11181d'); grd.addColorStop(1, '#05080a');
    g.fillStyle = grd; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    // Red zone
    if (redFrom !== undefined) {
      g.strokeStyle = RED; g.lineWidth = r * 0.06; g.beginPath(); g.arc(cx, cy, r * 0.86, a0 + sweep * redFrom, a0 + sweep); g.stroke();
    }
    if (ev) { // regen segment in ice on the left of zero
      g.strokeStyle = ICE; g.globalAlpha = 0.5; g.lineWidth = r * 0.06; g.beginPath(); g.arc(cx, cy, r * 0.86, a0, a0 + sweep * ev); g.stroke(); g.globalAlpha = 1;
    }
    // Ticks and numerals
    g.strokeStyle = '#c7d0d5'; g.fillStyle = '#c7d0d5'; g.textAlign = 'center'; g.textBaseline = 'middle';
    setFont(g, 600, Math.round(r * 0.15), false);
    const nMaj = Math.round(max / step);
    for (let i = 0; i <= nMaj * minor; i++) {
      const f = i / (nMaj * minor), a = a0 + sweep * f, major = i % minor === 0;
      const r0 = r * (major ? 0.74 : 0.8), r1 = r * 0.9;
      g.lineWidth = major ? r * 0.025 : r * 0.012;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
      if (major) { const v = (i / minor) * step; g.fillText(labels ? labels[i / minor] : String(v), cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6); }
    }
    // Live arc in ice up to the value
    g.strokeStyle = ICE; g.lineWidth = r * 0.035; g.globalAlpha = 0.85;
    g.beginPath(); g.arc(cx, cy, r * 0.95, a0, a0 + sweep * Math.max(0, Math.min(1, frac))); g.stroke(); g.globalAlpha = 1;
    // Needle
    const a = a0 + sweep * Math.max(-0.02, Math.min(1.02, frac));
    g.strokeStyle = RED; g.lineWidth = r * 0.035; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - Math.cos(a) * r * 0.12, cy - Math.sin(a) * r * 0.12); g.lineTo(cx + Math.cos(a) * r * 0.88, cy + Math.sin(a) * r * 0.88); g.stroke();
    g.lineCap = 'butt';
    g.fillStyle = '#1a2227'; g.beginPath(); g.arc(cx, cy, r * 0.1, 0, Math.PI * 2); g.fill();
    // Labels
    g.fillStyle = MUTED; setFont(g, 500, Math.round(r * 0.11), false); g.fillText(label, cx, cy + r * 0.33);
    if (valueText) { g.fillStyle = INK; setFont(g, 700, Math.round(r * 0.26), true); g.fillText(valueText, cx, cy + r * 0.62); if (unit) { g.fillStyle = MUTED; setFont(g, 500, Math.round(r * 0.1), false); g.fillText(unit, cx, cy + r * 0.82); } }
  }

  function drawCluster(d) {
    const g = cg, W = 1024, H = 416;
    g.fillStyle = '#030506'; g.fillRect(0, 0, W, H);
    // Centre panel glow
    const gl = g.createLinearGradient(0, 0, 0, H); gl.addColorStop(0, '#0a1014'); gl.addColorStop(1, '#030506');
    g.fillStyle = gl; g.fillRect(dialL[0] + dialRad, 0, dialR[0] - dialL[0] - 2 * dialRad, H);
    const e = d.engine;
    if (e.kind === 'ev') {
      // Power meter: regen on the left (ice), power to the right.
      const p = d.power; // −1..1
      dial(g, dialL, dialRad, 0.25 + p * 0.75 * (p >= 0 ? 1 : 0.333), { max: 100, step: 25, minor: 5, label: 'Power %', ev: 0.25, labels: ['−', '0', '33', '67', '100'] });
    } else {
      dial(g, dialL, dialRad, d.rpm / 8000, { max: 8, step: 1, minor: 5, redFrom: e.redline / 8000, label: 'rpm × 1000', valueText: null });
    }
    dial(g, dialR, dialRad, d.kmh / 320, { max: 320, step: 40, minor: 4, label: 'km/h', valueText: String(Math.round(d.kmh)) });
    // Centre: gear, lap, delta, range
    const cx = (dialL[0] + dialR[0]) / 2;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = d.shiftLight ? RED : INK; setFont(g, 800, 92, true); g.fillText(d.gear, cx, 170);
    g.fillStyle = MUTED; setFont(g, 500, 22, false); g.fillText(d.gearbox === 'manual' ? 'Manual' : (e.kind === 'ev' ? 'Drive' : 'Automatic'), cx, 108);
    g.fillStyle = INK; setFont(g, 700, 30, true); g.fillText(d.lapText, cx, 252);
    if (d.deltaText) { g.fillStyle = d.delta > 0 ? '#ff8a80' : '#6fd39a'; setFont(g, 700, 24, true); g.fillText(d.deltaText, cx, 290); }
    g.fillStyle = MUTED; setFont(g, 500, 20, false); g.fillText(d.rangeText, cx, 336);
    // Aids
    setFont(g, 700, 17, false);
    const aids = [['ABS', d.aids.abs], ['TC', d.aids.tc], ['ESC', d.aids.esc]];
    aids.forEach(([t, on], i) => { g.fillStyle = on ? '#ffc36b' : '#26323a'; g.fillText(t, cx - 60 + i * 60, 376); });
    clusterTex.needsUpdate = true;
  }

  function drawScreen(d) {
    const g = sg, W = 800, H = 488;
    g.fillStyle = '#0a0f12'; g.fillRect(0, 0, W, H);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = INK; setFont(g, 700, 34, true); g.fillText(circuit.name, 28, 56);
    g.fillStyle = MUTED; setFont(g, 500, 20, false); g.fillText(`${(circuit.length / 1000).toFixed(2)} km · ${circuit.corners.length} corners`, 28, 82);
    g.lineJoin = 'round';
    g.strokeStyle = '#1f2a31'; g.lineWidth = 16; g.stroke(mapPath);
    g.strokeStyle = ICE; g.lineWidth = 5; g.stroke(mapPath);
    const p0 = circuit.pointAt(0);
    g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(mx(p0.x + p0.lx * 40), mz(p0.z + p0.lz * 40)); g.lineTo(mx(p0.x - p0.lx * 40), mz(p0.z - p0.lz * 40)); g.stroke();
    g.fillStyle = RED; g.beginPath(); g.arc(mx(d.x), mz(d.z), 10, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.stroke();
    // Right column: corner, laps
    const x = 500;
    g.fillStyle = MUTED; setFont(g, 500, 20, false); g.fillText('Next corner', x, 140);
    g.fillStyle = INK; setFont(g, 700, 26, true); wrap(g, d.corner || '–', x, 172, 280, 30);
    g.fillStyle = MUTED; setFont(g, 500, 20, false); g.fillText('Best lap', x, 250);
    g.fillStyle = INK; setFont(g, 700, 30, true); g.fillText(d.bestText, x, 284);
    g.fillStyle = MUTED; setFont(g, 500, 20, false); g.fillText('Recent laps', x, 330);
    setFont(g, 600, 22, false);
    d.recent.forEach((t, i) => { g.fillStyle = i === 0 ? INK : MUTED; g.fillText(t, x, 362 + i * 30); });
    screenTex.needsUpdate = true;
  }
  function wrap(g, text, x, y, w, lh) {
    const words = text.split(' '); let line = '';
    for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (g.measureText(t).width > w && line) { g.fillText(line, x, y); line = wd; y += lh; } else line = t; }
    g.fillText(line, x, y);
  }

  return { colFrame, pivot, paddles, setSteer, pullPaddle, update, drawCluster, drawScreen, setMode, moved, clusterPlane, screenPlane };
}
