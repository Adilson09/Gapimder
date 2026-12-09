// Inverse AGP geomorphs for WebGPURenderer pages (node materials, TSL). Imports three/tsl, so it pulls in the
// WebGPU build: never import it from a WebGL-only page (use geomorph-webgl.js there).
//
//   geomorphPositionNode(uniforms, { normals = true } = {}) -> Node<vec3>
//     material.positionNode = geomorphPositionNode(pm.uniforms)
//     Morphs from pmFrom to the vertex's own position with w = smoothstep(0, 1, (uPmTime - pmT0) / uPmMorph);
//     pmT0 <= 0 or uPmMorph <= 0 gives w = 1. With normals: true it also assigns the morphed normal to
//     normalLocal (as skinning does), so lighting follows the geomorph.
//   geomorphNormalNode(uniforms) -> Node<vec3>   the morphed local-space normal, for custom graphs
//   geomorphWeightNode(uniforms) -> Node<float>  w itself
//
// `uniforms` is PM.uniforms ({ uPmTime, uPmMorph } as { value } objects); the TSL uniforms read them on every
// render, so the PM's clock drives them with no extra code.
import { Fn, attribute, uniform, float, smoothstep, mix, select, positionGeometry, normalGeometry, normalLocal } from 'three/tsl';

const cache = new WeakMap();
function nodesFor(uniforms) {
  let n = cache.get(uniforms);
  if (n) return n;
  const uTime = uniform(0).onRenderUpdate(() => uniforms.uPmTime.value);
  const uMorph = uniform(0).onRenderUpdate(() => uniforms.uPmMorph.value);
  const t0 = attribute('pmT0', 'float');
  const s = smoothstep(float(0), float(1), uTime.sub(t0).div(uMorph.max(1e-6)));
  const w = select(t0.lessThanEqual(0).or(uMorph.lessThanEqual(0)), float(1), s);
  n = { w, from: attribute('pmFrom', 'vec3'), fromN: attribute('pmFromN', 'vec3') };
  cache.set(uniforms, n);
  return n;
}

export function geomorphWeightNode(uniforms) { return nodesFor(uniforms).w; }

export function geomorphNormalNode(uniforms) {
  const { w, fromN } = nodesFor(uniforms);
  return mix(fromN, normalGeometry, w).normalize();
}

export function geomorphPositionNode(uniforms, { normals = true } = {}) {
  const { w, from } = nodesFor(uniforms);
  const nrm = normals ? geomorphNormalNode(uniforms) : null;
  return Fn(() => {
    if (nrm) normalLocal.assign(nrm);
    return mix(from, positionGeometry, w);
  })();
}
