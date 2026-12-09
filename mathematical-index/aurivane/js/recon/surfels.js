// Particle rendering for the reconstruction page: one instanced draw of small discs.
//   Locked particles are surfels: discs in the tangent plane of their triangle, radius 0.8 x the mean spacing,
//   shaded with that triangle's material and its vertex-normal-interpolated normal, lit by the same environment
//   as the mesh (a patched MeshStandardMaterial).
//   Particles in flight or landing (not locked, so they have no triangle yet) are small round points facing the
//   camera, glowing faintly in ice.
//   Fading: per-geometry alpha from a small data texture (indexed by the triangle's geometry id), drawn with
//   alpha hashing so no sorting is needed; a fading surfel also shrinks.
//
//   createSurfels(THREE, { N, texW, tris, palette, spacing, alphaTex, alphaW })
//     -> { mesh, u (uniform objects), setState(posTex, velTex) }

const DECL = /* glsl */`
uniform highp sampler2D uPos;
uniform highp sampler2D uVel;
uniform highp sampler2D uTri;
uniform highp sampler2D uNrm;
uniform highp sampler2D uAlpha;
uniform int uTexW;
uniform int uTriW;
uniform int uAlphaW;
uniform int uFade;
uniform float uRad;
uniform float uPtRad;
uniform float uLift;
uniform float uGlow;
uniform vec3 uPal[32];
uniform vec3 uPalMR[32];
uniform vec3 uIce;
varying vec3 vPmColor;
varying vec3 vPmMR;
varying vec3 vPmEmis;
vec4 pmTri(int i) { return texelFetch(uTri, ivec2(i % uTriW, i / uTriW), 0); }
vec4 pmNrm(int i) { return texelFetch(uNrm, ivec2(i % uTriW, i / uTriW), 0); }
`;

const NORMAL = /* glsl */`
int pmId = gl_InstanceID;
ivec2 pmPx = ivec2(pmId % uTexW, pmId / uTexW);
vec4 pmP = texelFetch(uPos, pmPx, 0);
vec4 pmV = texelFetch(uVel, pmPx, 0);
float pmPhase = pmV.w;
bool pmLocked = pmPhase > 2.5 && pmP.w >= 0.0;
int pmT = pmLocked ? int(pmP.w) : 0;
vec3 pmA = pmTri(3 * pmT).xyz, pmB = pmTri(3 * pmT + 1).xyz, pmC = pmTri(3 * pmT + 2).xyz;
vec3 pmFn = cross(pmB - pmA, pmC - pmA);
float pmFl = length(pmFn);
pmFn = pmFl > 0.0 ? pmFn / pmFl : vec3(0.0, 1.0, 0.0);
vec4 pmN0 = pmNrm(3 * pmT), pmN1 = pmNrm(3 * pmT + 1), pmN2 = pmNrm(3 * pmT + 2);
vec3 pmQ = pmP.xyz;
vec3 pmE0 = pmB - pmA, pmE1 = pmC - pmA, pmE2 = pmQ - pmA;
float pmD00 = dot(pmE0, pmE0), pmD01 = dot(pmE0, pmE1), pmD11 = dot(pmE1, pmE1), pmD20 = dot(pmE2, pmE0), pmD21 = dot(pmE2, pmE1);
float pmDen = pmD00 * pmD11 - pmD01 * pmD01;
float pmBv = pmDen > 0.0 ? clamp((pmD11 * pmD20 - pmD01 * pmD21) / pmDen, 0.0, 1.0) : 0.3333;
float pmBw = pmDen > 0.0 ? clamp((pmD00 * pmD21 - pmD01 * pmD20) / pmDen, 0.0, 1.0) : 0.3333;
vec3 pmSn = pmN0.xyz * max(0.0, 1.0 - pmBv - pmBw) + pmN1.xyz * pmBv + pmN2.xyz * pmBw;
pmSn = dot(pmSn, pmSn) > 1e-12 ? normalize(pmSn) : pmFn;
if (dot(pmSn, pmFn) < 0.0) pmFn = -pmFn;
int pmGeom = int(pmN0.w), pmMat = int(pmN1.w);
float pmAlpha = uFade == 1 && pmLocked ? texelFetch(uAlpha, ivec2(pmGeom % uAlphaW, pmGeom / uAlphaW), 0).r : 1.0;
float pmClose = pmLocked ? 1.0 : 0.0;
vec3 pmCam = normalize(cameraPosition - pmP.xyz);
vec3 pmNd = normalize(mix(pmCam, pmFn, pmClose) + 1e-6);
vec3 pmT1 = normalize(cross(pmNd, abs(pmNd.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
vec3 pmT2 = cross(pmNd, pmT1);
float pmRad = mix(uPtRad, uRad, pmClose) * (0.4 + 0.6 * pmAlpha);
vec3 pmWorld = pmP.xyz + (pmT1 * position.x + pmT2 * position.y) * pmRad + pmFn * (uLift * pmClose);
vec3 objectNormal = pmClose > 0.5 ? pmSn : pmCam;
vPmColor = mix(uIce * 0.2, uPal[pmMat], pmClose);
vPmMR = vec3(uPalMR[pmMat].x, uPalMR[pmMat].y, pmAlpha);
vPmEmis = uIce * (uGlow * (1.0 - pmClose));
#ifdef USE_TANGENT
  vec3 objectTangent = vec3( tangent.xyz );
#endif
`;

const POSITION = /* glsl */`
vec3 transformed = pmWorld;
#ifdef USE_ALPHAHASH
  vPosition = pmWorld;
#endif
`;

export function createSurfels(THREE, { N, texW, tris, palette, spacing, alphaTex, alphaW, sides = 8 }) {
  const disc = new THREE.CircleGeometry(1, sides);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = disc.index;
  for (const k of ['position', 'normal']) geo.setAttribute(k, disc.attributes[k]);
  geo.instanceCount = N;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 8);
  const pal = [], mr = [];
  for (let i = 0; i < 32; i++) {
    const p = palette[i] || palette[0];
    pal.push(new THREE.Vector3(p.color.r, p.color.g, p.color.b));
    mr.push(new THREE.Vector3(p.metal, p.rough, 0));
  }
  const u = {
    uPos: { value: null }, uVel: { value: null },
    uTri: { value: tris.tri }, uNrm: { value: tris.nrm }, uAlpha: { value: alphaTex },
    uTexW: { value: texW }, uTriW: { value: tris.W }, uAlphaW: { value: alphaW },
    uFade: { value: 1 },
    uRad: { value: 0.8 * spacing }, uPtRad: { value: Math.min(0.022, Math.max(0.004, 0.28 * spacing)) },
    uLift: { value: 0.0008 }, uGlow: { value: 1.4 },
    uPal: { value: pal }, uPalMR: { value: mr }, uIce: { value: new THREE.Vector3(0.28, 0.66, 0.82) },
  };
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, alphaHash: true, metalness: 0.5, roughness: 0.5 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + DECL)
      .replace('#include <beginnormal_vertex>', NORMAL)
      .replace('#include <begin_vertex>', POSITION);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPmColor;\nvarying vec3 vPmMR;\nvarying vec3 vPmEmis;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( vPmColor, vPmMR.z );')
      .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vPmEmis;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPmMR.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPmMR.x;');
  };
  mat.customProgramCacheKey = () => 'recon-surfel-v2';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.name = 'recon-surfels';
  return {
    mesh, u, geo, mat,
    setState(posTex, velTex) { u.uPos.value = posTex; u.uVel.value = velTex; },
    dispose() { geo.dispose(); mat.dispose(); disc.dispose(); },
  };
}
