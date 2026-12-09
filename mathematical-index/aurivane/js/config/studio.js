// Studio for the configurator: RoomEnvironment-based PMREM with added overhead strip softboxes, key / rim / fill
// lights, a turntable floor that fades into a vignetted cyclorama, a soft baked contact shadow and (on higher
// tiers) a faint floor reflection.
import { THREE } from '../core/gfx.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  uniform, float, vec2, vec3, mix, smoothstep, positionWorld, screenUV, texture, reflector, clamp, normalView, positionView,
} from 'three/tsl';

function softbox(geo, intensity, tint = 0xffffff) {
  const m = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(tint).multiplyScalar(intensity) });
  return new THREE.Mesh(geo, m);
}

function studioEnvironment(renderer) {
  const env = new RoomEnvironment();
  // Darker walls give the paint more contrast; long strip lights overhead draw the classic studio highlight lines.
  env.traverse((o) => { if (o.isMesh && o.material && o.material.side === THREE.BackSide) o.material.color.setScalar(0.32); });
  const box = new THREE.BoxGeometry(1, 1, 1);
  for (const z of [-3.2, 0, 3.2]) { const s = softbox(box, 14); s.position.set(0, 19.5, z); s.scale.set(22, 0.1, 0.7); env.add(s); }
  const big = softbox(box, 2.2, 0xf4f7ff); big.position.set(0, 19.8, 0); big.scale.set(12, 0.1, 9); env.add(big);
  const side = softbox(box, 6, 0xfff6ea); side.position.set(2, 9, -15); side.scale.set(16, 3, 0.1); env.add(side);
  const back = softbox(box, 4, 0xe8efff); back.position.set(-15.5, 8, 0); back.scale.set(0.1, 3, 14); env.add(back);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(env, 0.035);
  pm.dispose();
  return rt.texture;
}

// Soft footprint shadow baked on the CPU (box-blurred rounded rectangle plus darker tire patches).
function contactShadowTexture() {
  const W = 256, H = 128, a = new Float32Array(W * H);
  // Texture spans 6.4 m (x) by 3.2 m (z) centred on the car.
  const toPx = (x, z) => [(x / 6.4 + 0.5) * W, (z / 3.2 + 0.5) * H];
  const rect = (x0, z0, x1, z1, v) => {
    const [px0, pz0] = toPx(x0, z0), [px1, pz1] = toPx(x1, z1);
    for (let y = Math.max(0, pz0 | 0); y < Math.min(H, pz1); y++) for (let x = Math.max(0, px0 | 0); x < Math.min(W, px1); x++) a[y * W + x] = Math.max(a[y * W + x], v);
  };
  rect(-2.35, -0.92, 2.35, 0.92, 0.55);
  rect(-2.1, -0.85, 2.1, 0.85, 0.75);
  for (const [x, z] of [[1.457, -0.81], [1.457, 0.81], [-1.457, -0.81], [-1.457, 0.81]]) rect(x - 0.3, z - 0.15, x + 0.3, z + 0.15, 1);
  const blur = (r) => {
    const t = new Float32Array(a.length);
    for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x < W + r; x++) { const add = a[y * W + Math.min(W - 1, Math.max(0, x + r))]; const sub = a[y * W + Math.min(W - 1, Math.max(0, x - r - 1))]; s += add - sub; if (x >= 0 && x < W) t[y * W + x] = s / (2 * r + 1); } }
    for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y < H + r; y++) { const add = t[Math.min(H - 1, Math.max(0, y + r)) * W + x]; const sub = t[Math.min(H - 1, Math.max(0, y - r - 1)) * W + x]; s += add - sub; if (y >= 0 && y < H) a[y * W + x] = s / (2 * r + 1); } }
  };
  blur(6); blur(5); blur(4);
  const d = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 0; d[i * 4 + 3] = Math.min(255, a[i] * 255); }
  const tex = new THREE.DataTexture(d, W, H, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return tex;
}

export function buildStudio(renderer, scene, { T, tier }) {
  const envTex = studioEnvironment(renderer);
  scene.environment = envTex;
  scene.environmentIntensity = 0.85;
  // Cyclorama: a soft vertical gradient with a lighter pool behind the car.
  const bgTop = vec3(0.012, 0.016, 0.02), bgMid = vec3(0.07, 0.08, 0.09);
  const pool = float(1).sub(smoothstep(0.05, 0.75, screenUV.sub(vec2(0.5, 0.58)).mul(vec2(1.2, 1.8)).length()));
  scene.backgroundNode = mix(bgTop, bgMid, pool.mul(0.9));

  const key = new THREE.DirectionalLight(0xfff8f0, 2.4);
  key.position.set(3.5, 8, -4.5);
  key.castShadow = !!T.shadows;
  if (key.castShadow) {
    key.shadow.mapSize.set(T.shadowSize, T.shadowSize);
    const c = key.shadow.camera; c.left = -3.6; c.right = 3.6; c.top = 3.6; c.bottom = -3.6; c.near = 2; c.far = 16;
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 6;
  }
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xdfe9ff, 1.6); rim.position.set(-6, 3.5, 5); scene.add(rim);
  const fill = new THREE.HemisphereLight(0xe6edf2, 0x141719, 0.35); scene.add(fill);

  // Floor: matte dark grey that fades into the background with distance; a turntable disc with a brushed rim.
  const fade = float(1).sub(smoothstep(6, 15, positionWorld.xz.length()));
  const floorMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0, transparent: true, depthWrite: false });
  floorMat.envMap = envTex; floorMat.envMapIntensity = 0.16;
  const reflect = tier !== 'low';
  let refl = null;
  if (reflect) {
    refl = reflector({ resolutionScale: tier === 'high' ? 0.5 : 0.35, generateMipmaps: true });
    refl.target.rotateX(-Math.PI / 2);
    scene.add(refl.target);
    const fres = float(1).sub(clamp(normalView.dot(positionView.normalize().negate()), 0, 1)).pow(2).mul(0.6).add(0.12);
    // Deterministic blur: a fixed ring of taps on a mip level of the reflection (no hash noise, no sparkles).
    const uv0 = screenUV.flipX();
    const taps = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
    let acc = vec3(0);
    for (const [dx, dy] of taps) acc = acc.add(refl.sample(uv0.add(vec2(dx * 0.011, dy * 0.016))).level(float(2.5)).rgb.min(vec3(1.2)));
    const blurred = acc.div(taps.length);
    floorMat.colorNode = mix(vec3(0.045, 0.05, 0.055), blurred, fres.mul(0.22));
  } else {
    floorMat.colorNode = vec3(0.05, 0.055, 0.06);
  }
  floorMat.opacityNode = fade;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 96).rotateX(-Math.PI / 2), floorMat);
  floor.receiveShadow = !!T.shadows; floor.renderOrder = -2;
  scene.add(floor);
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.62, 3.68, 160).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: 0x8b939a, metalness: 1, roughness: 0.32 }));
  ring.position.y = 0.002; scene.add(ring);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(3.62, 160).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: 0x0c0e10, metalness: 0.2, roughness: 0.5, transparent: true, opacity: 0.55, depthWrite: false, envMap: envTex, envMapIntensity: 0.3 }));
  disc.position.y = 0.001; disc.renderOrder = -1; disc.receiveShadow = !!T.shadows; scene.add(disc);

  const shadowStrength = uniform(0.92);
  const csMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const csTex = contactShadowTexture();
  csMat.colorNode = vec3(0, 0, 0);
  csMat.opacityNode = texture(csTex).a.mul(shadowStrength);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.2).rotateX(-Math.PI / 2), csMat);
  contact.position.y = 0.004; contact.renderOrder = 0; scene.add(contact);

  return {
    key, rim, fill, floor, ring, disc, contact, reflector: refl,
    setShadowStrength(v) { shadowStrength.value = v; },
  };
}
