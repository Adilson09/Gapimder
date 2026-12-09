// Inverse AGP geomorphs for WebGLRenderer pages (classic materials, three.module.js).
//
//   patchMaterial(material, uniforms) -> material
//     uniforms = PM.uniforms ({ uPmTime, uPmMorph }). The vertex shader morphs each vertex from pmFrom (its
//     parent's position when it was introduced) to its own position, and the normal from pmFromN, with
//     w = smoothstep(0, 1, (uPmTime - pmT0) / uPmMorph). pmT0 <= 0 or uPmMorph <= 0 means w = 1, so meshes
//     without the PM attributes (attribute default 0) render unchanged even if they share the material.
//     Chains an existing onBeforeCompile and customProgramCacheKey. Works for Mesh*Material and
//     LineBasicMaterial (anything built from begin_vertex / beginnormal_vertex).
//
// Not for WebGPURenderer (it ignores onBeforeCompile): use geomorph-tsl.js there.

const HEADER = /* glsl */`
attribute vec3 pmFrom;
attribute vec3 pmFromN;
attribute float pmT0;
uniform float uPmTime;
uniform float uPmMorph;
float pmWeight() {
  if ( pmT0 <= 0.0 || uPmMorph <= 0.0 ) return 1.0;
  return smoothstep( 0.0, 1.0, ( uPmTime - pmT0 ) / uPmMorph );
}
`;

const NORMAL = /* glsl */`
vec3 objectNormal = mix( pmFromN, normal, pmWeight() );
objectNormal = dot( objectNormal, objectNormal ) > 1e-12 ? normalize( objectNormal ) : normal;
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif
`;

const POSITION = /* glsl */`
vec3 transformed = mix( pmFrom, position, pmWeight() );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif
`;

export function patchMaterial(material, uniforms) {
  if (!material || material.userData.pmGeomorph) return material;
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = function (shader, renderer) {
    if (typeof prev === 'function') prev.call(this, shader, renderer);
    shader.uniforms.uPmTime = uniforms.uPmTime;
    shader.uniforms.uPmMorph = uniforms.uPmMorph;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + HEADER)
      .replace('#include <beginnormal_vertex>', NORMAL)
      .replace('#include <begin_vertex>', POSITION);
  };
  const prevKey = material.customProgramCacheKey;
  material.customProgramCacheKey = function () { return (prevKey ? prevKey.call(this) : '') + '|pm-geomorph'; };
  material.userData.pmGeomorph = true;
  material.needsUpdate = true;
  return material;
}
