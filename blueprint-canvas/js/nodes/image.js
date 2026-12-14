// Picture nodes: each owns a three.js render target and draws one or more full-screen shader passes.
// Param keys follow Infinite's where the node exists there (Shape: shapeType, sizeX, posX, fillColor ...).
import { defineNode, P, shapeOf } from '../core/registry.js';
import { THREE } from '../gpu.js';
import { compileField, GLSL_LIB } from '../field/field.js';

const IMG = (name = 'Image') => ({ kind: 'image', name });
const HEAD = `precision highp float; varying vec2 vUv; uniform vec2 u_res; uniform float u_t, u_beat;
uniform sampler2D u_in0, u_in1, u_in2, u_in3;
vec2 rot2(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }
float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
${GLSL_LIB}`;

const glType = (p) => (p.kind === 'c' ? 'vec3' : 'float');
function uniformsFor(params, inputs) {
  const u = { u_res: { value: new THREE.Vector2(960, 540) }, u_t: { value: 0 }, u_beat: { value: 0 } };
  for (let k = 0; k < 4; k++) u['u_in' + k] = { value: null };
  for (const p of params) if (p.kind !== 's') u['u_' + p.key] = { value: p.kind === 'c' ? new THREE.Vector3(...p.def) : 0 };
  return u;
}
function setUniforms(mat, n, ctx, params, extra) {
  const u = mat.uniforms;
  u.u_res.value.set(ctx.res.w, ctx.res.h); u.u_t.value = ctx.t; u.u_beat.value = ctx.beat;
  const black = ctx.gpu.black;
  for (let k = 0; k < 4; k++) u['u_in' + k].value = ctx.input(n, k) || black;
  for (const p of params) {
    const key = 'u_' + p.key;
    if (!u[key]) continue;
    const v = n.v[p.key];
    if (p.kind === 'c') u[key].value.set(v[0], v[1], v[2]); else u[key].value = +v || 0;
  }
  if (extra) for (const k in extra) if (u[k]) u[k].value = extra[k];
}
function ensureTarget(n, ctx, key = 'rt') {
  const { w, h } = ctx.res;
  let rt = n.rt[key];
  if (!rt) rt = n.rt[key] = ctx.gpu.target(w, h);
  else if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
  return rt;
}

/** A one-pass picture node from a fragment body. The body sees params as u_<key>, inputs as u_in0..3. */
function picture(spec) {
  const params = spec.params || [];
  const frag = `${HEAD}\n${params.filter((p) => p.kind !== 's').map((p) => `uniform ${glType(p)} u_${p.key};`).join('\n')}\n${spec.lib || ''}\nvoid main(){ vec2 uv = vUv; float aspect = u_res.x / u_res.y; vec4 o = vec4(0.0, 0.0, 0.0, 1.0);\n${spec.frag}\n gl_FragColor = o; }`;
  return defineNode({
    body: 'preview', outs: [IMG()], ...spec,
    create(n, ctx) { if (!ctx.gpu) return; n.rt.mat = ctx.gpu.material(frag, uniformsFor(params)); spec.setup && spec.setup(n, ctx); },
    cook(n, ctx) {
      if (!ctx.gpu) return;
      const rt = ensureTarget(n, ctx);
      setUniforms(n.rt.mat, n, ctx, params, spec.extra && spec.extra(n, ctx));
      ctx.gpu.pass(n.rt.mat, rt);
      n.out[0] = rt.texture;
    },
    dispose(n) { n.rt.rt?.dispose(); n.rt.mat?.dispose(); spec.teardown && spec.teardown(n); },
  });
}

// ---- sources --------------------------------------------------------------------------------------
export const SHAPE_NAMES = ['Circle', 'Ellipse', 'Rectangle', 'Rounded Rect', 'Triangle', 'Polygon', 'Star', 'Ring', 'Cross', 'Line', 'Hexagon', 'Heart', 'Arrow', 'Crescent', 'Gear', 'Superellipse', 'Pie', 'Teardrop', 'Chevron', 'Blob'];
picture({
  type: 'Shape', cat: 'Source',
  doc: 'A signed-distance shape: 20 kinds, with fill, stroke, soft edge and background. Same keys as Infinite\'s Shape node.',
  params: [P.opt('shapeType', 0, SHAPE_NAMES), P.f('sizeX', 0.35, 0, 2), P.f('sizeY', 0.35, 0, 2), P.f('cornerRadius', 0.05, 0, 0.5), P.i('sides', 5, 3, 16), P.f('innerRatio', 0.5, 0.05, 1),
    P.f('rotation', 0, -360, 360), P.f('posX', 0.5, 0, 1), P.f('posY', 0.5, 0, 1), P.c('fillColor', [1, 1, 1]), P.f('fillOpacity', 1, 0, 1), P.f('strokeWidth', 0, 0, 0.2), P.c('strokeColor', [0, 0, 0]),
    P.f('feather', 0.005, 0, 0.5), P.c('bgColor', [0, 0, 0]), P.f('bgOpacity', 0, 0, 1)],
  lib: `
float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q,0.0)) + min(max(q.x,q.y),0.0) - r; }
float sdPoly(vec2 p, float r, float n){ float a = atan(p.x, p.y) + 3.14159265; float s = 6.2831853 / n; return cos(floor(0.5 + a/s)*s - a) * length(p) - r; }
float sdStar(vec2 p, float r, float n, float k){ float a = atan(p.y, p.x); float s = 6.2831853 / n; float f = abs(mod(a + s*0.5, s) - s*0.5) / (s*0.5);
  float rr = mix(r*k, r, pow(1.0 - f, 2.0)); return length(p) - rr * (1.0 - 0.15*f*(1.0-k)); }
float shapeD(vec2 p, int ty, vec2 sz){
  float r = min(sz.x, sz.y);
  if (ty == 0) return length(p) - sz.x;
  if (ty == 1) { vec2 q = p / max(sz, vec2(1e-4)); return (length(q) - 1.0) * min(sz.x, sz.y); }
  if (ty == 2) return sdBox(p, sz, 0.0);
  if (ty == 3) return sdBox(p, sz, min(u_cornerRadius, r));
  if (ty == 4) return sdPoly(p, r * 0.5, 3.0);
  if (ty == 5) return sdPoly(p, r, u_sides);
  if (ty == 6) return sdStar(p, r, u_sides, u_innerRatio);
  if (ty == 7) return abs(length(p) - r) - r * (1.0 - u_innerRatio) * 0.5;
  if (ty == 8) return min(sdBox(p, vec2(sz.x, sz.y*0.25), 0.0), sdBox(p, vec2(sz.x*0.25, sz.y), 0.0));
  if (ty == 9) return sdBox(p, vec2(sz.x, max(0.004, sz.y*0.06)), 0.0);
  if (ty == 10) return sdPoly(p, r, 6.0);
  if (ty == 11) { vec2 q = p / (r * 1.4); q.y += 0.5; q.x = abs(q.x); if (q.y + q.x > 1.0) return (length(q - vec2(0.25, 0.75)) - 0.35355) * r * 1.4;
    vec2 a1 = q - vec2(0.0, 1.0), a2 = q - 0.5 * max(q.x + q.y, 0.0); return sqrt(min(dot(a1, a1), dot(a2, a2))) * sign(q.x - q.y) * r * 1.4; }
  if (ty == 12) return min(sdBox(p + vec2(sz.x*0.3, 0.0), vec2(sz.x*0.6, sz.y*0.2), 0.0), sdPoly(rot2(p - vec2(sz.x*0.45, 0.0), -1.5708), sz.y*0.35, 3.0));
  if (ty == 13) return max(length(p) - r, -(length(p - vec2(r*0.45, r*0.15)) - r*0.85));
  if (ty == 14) { float a = atan(p.y, p.x); return length(p) - r * (0.85 + 0.15 * step(0.0, sin(a * u_sides))) ; }
  if (ty == 15) { vec2 q = abs(p) / max(sz, vec2(1e-4)); return (pow(pow(q.x, 4.0) + pow(q.y, 4.0), 0.25) - 1.0) * r; }
  if (ty == 16) { float a = abs(atan(p.x, p.y)); return max(length(p) - r, (a - 3.14159265 * u_innerRatio) * length(p)); }
  if (ty == 17) { vec2 q = p; q.y -= r*0.3; float k = clamp(-q.y / (r*1.6), 0.0, 1.0); return length(vec2(q.x / max(0.05, 1.0 - k*0.9), q.y)) - r * 0.6; }
  if (ty == 18) { vec2 q = vec2(abs(p.x), p.y); return sdBox(rot2(q - vec2(sz.x*0.5, 0.0), 0.785), vec2(sz.x*0.55, sz.y*0.15), 0.0); }
  return length(p) - r * (1.0 + 0.12 * sin(atan(p.y, p.x) * 3.0 + u_t) + 0.06 * sin(atan(p.y, p.x) * 5.0 - u_t*1.3));
}`,
  frag: `vec2 p = (uv - vec2(u_posX, u_posY)) * vec2(aspect, 1.0); p = rot2(p, -radians(u_rotation));
  float d = shapeD(p, int(u_shapeType + 0.5), vec2(u_sizeX, u_sizeY));
  float fw = max(u_feather, 1.5 / u_res.y);
  float fill = 1.0 - smoothstep(-fw, fw, d);
  float stroke = u_strokeWidth > 0.0 ? 1.0 - smoothstep(u_strokeWidth*0.5 - fw, u_strokeWidth*0.5 + fw, abs(d)) : 0.0;
  vec3 c = mix(u_bgColor * u_bgOpacity, u_fillColor, fill * u_fillOpacity);
  c = mix(c, u_strokeColor, stroke);
  o = vec4(c, max(u_bgOpacity, max(fill * u_fillOpacity, stroke)));`,
});

picture({
  type: 'Noise', cat: 'Source',
  doc: 'Animated noise: value, smooth (fbm), voronoi cells or ridged, between two colours.',
  params: [P.opt('noiseType', 1, ['Value', 'Smooth', 'Voronoi', 'Ridged']), P.f('scale', 4, 0.1, 50), P.f('speed', 0.3, 0, 5), P.i('octaves', 4, 1, 8), P.f('contrast', 1, 0, 4), P.f('offsetX', 0, -10, 10), P.f('offsetY', 0, -10, 10), P.f('seed', 0, 0, 100), P.c('colorA', [0.02, 0.02, 0.05]), P.c('colorB', [0.95, 0.9, 1])],
  lib: `
vec2 vhash(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
float voronoi(vec2 x, float t){ vec2 n = floor(x), f = fract(x); float md = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 o = vhash(n + g); o = 0.5 + 0.5*sin(t + 6.2831*o); md = min(md, length(g + o - f)); }
  return md; }`,
  frag: `vec2 q = (uv - 0.5) * vec2(aspect, 1.0) * u_scale + vec2(u_offsetX, u_offsetY) + u_seed * 7.31;
  float t = u_t * u_speed, v = 0.0;
  int ty = int(u_noiseType + 0.5);
  if (ty == 0) v = fnoise3(vec3(q, t));
  else if (ty == 2) v = voronoi(q, t * 2.0);
  else { float a = 0.5, s = 0.0, f = 1.0; for (int k = 0; k < 8; k++) { if (float(k) >= u_octaves) break; float nv = fnoise3(vec3(q * f, t + float(k) * 3.7)); if (ty == 3) nv = 1.0 - abs(nv * 2.0 - 1.0); v += a * nv; s += a; a *= 0.5; f *= 2.0; } v /= s; }
  v = clamp((v - 0.5) * u_contrast + 0.5, 0.0, 1.0);
  o = vec4(mix(u_colorA, u_colorB, v), 1.0);`,
});

picture({
  type: 'Ramp', cat: 'Source',
  doc: 'A gradient between two colours: linear, radial, angular or diamond, optionally repeating and scrolling.',
  params: [P.opt('rampType', 0, ['Linear', 'Radial', 'Angular', 'Diamond']), P.f('angle', 0, -180, 180), P.f('repeat', 1, 1, 32), P.f('speed', 0, -4, 4), P.f('offset', 0, 0, 1), P.c('colorA', [0.05, 0.08, 0.3]), P.c('colorB', [1, 0.45, 0.25])],
  frag: `vec2 p = (uv - 0.5) * vec2(aspect, 1.0); p = rot2(p, -radians(u_angle)); float v; int ty = int(u_rampType + 0.5);
  if (ty == 0) v = p.x / aspect + 0.5; else if (ty == 1) v = length(p) * 1.6; else if (ty == 2) v = atan(p.y, p.x) / 6.2831853 + 0.5; else v = (abs(p.x) + abs(p.y)) * 1.3;
  v = v * u_repeat + u_offset + u_t * u_speed; v = u_repeat > 1.0 || u_speed != 0.0 ? abs(fract(v * 0.5) * 2.0 - 1.0) : clamp(v, 0.0, 1.0);
  o = vec4(mix(u_colorA, u_colorB, v), 1.0);`,
});

defineNode({
  type: 'Text', cat: 'Source', body: 'preview',
  doc: 'Words drawn into a picture, with font, size, colour and position. Multiple lines are allowed.',
  outs: [IMG()],
  params: [P.s('text', 'Blueprint Canvas'), P.opt('font', 0, ['Sans', 'Serif', 'Mono', 'Rounded']), P.f('size', 0.14, 0.01, 1), P.f('posX', 0.5, 0, 1), P.f('posY', 0.5, 0, 1), P.c('color', [1, 1, 1]), P.b('bold', true), P.f('tracking', 0, -0.2, 0.5)],
  create(n, ctx) { n.rt.cv = document.createElement('canvas'); n.rt.tex = new THREE.CanvasTexture(n.rt.cv); n.rt.tex.minFilter = THREE.LinearFilter; },
  cook(n, ctx) {
    const { w, h } = ctx.res, v = n.v, cv = n.rt.cv;
    const key = JSON.stringify([w, h, v.text, v.font, v.size, v.posX, v.posY, v.color, v.bold, v.tracking]);
    if (key !== n.rt.key) {
      n.rt.key = key;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; n.rt.tex.dispose(); }
      const c2 = cv.getContext('2d');
      c2.clearRect(0, 0, w, h); c2.fillStyle = '#000'; c2.fillRect(0, 0, w, h);
      const fam = ['Inter, system-ui, sans-serif', 'Georgia, serif', 'ui-monospace, Menlo, monospace', 'ui-rounded, "Nunito", system-ui, sans-serif'][v.font] || 'sans-serif';
      const px = Math.max(4, v.size * h);
      c2.font = `${v.bold ? 700 : 400} ${px}px ${fam}`;
      if ('letterSpacing' in c2) c2.letterSpacing = `${v.tracking * px}px`;
      c2.fillStyle = `rgb(${v.color.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255)).join(',')})`;
      c2.textAlign = 'center'; c2.textBaseline = 'middle';
      const lines = String(v.text).split('\n');
      lines.forEach((ln, k) => c2.fillText(ln, v.posX * w, (1 - v.posY) * h + (k - (lines.length - 1) / 2) * px * 1.15));
      n.rt.tex.needsUpdate = true;
    }
    n.out[0] = n.rt.tex;
  },
  dispose(n) { n.rt.tex?.dispose(); },
});

// ---- Field Pixel ----------------------------------------------------------------------------------
export const FIELD_PIXEL_DEFAULT = `// Field Pixel: runs once per pixel on the GPU. uv, col, t, res, aspect.
param float speed = 0.6 [0.0, 4.0];
param float rings = 9.0 [1.0, 40.0];
param float hue = 0.62 [0.0, 1.0];
vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
float r = length(p);
float w = sin(r * rings * 6.2831 - t * speed * 6.0) * 0.5 + 0.5;
col = hsv(vec3(hue + r * 0.3 + w * 0.1, 0.7, w * smoothstep(0.75, 0.0, r)));`;

defineNode({
  type: 'Field Pixel', cat: 'Code', body: 'preview',
  doc: 'Write what each pixel is, in Field. Every `param` becomes a knob you can modulate; `input pixel image name` adds an image pin; prev(uv) reads this node\'s last frame for feedback.',
  ins: [], outs: [IMG()],
  params: [P.s('code', FIELD_PIXEL_DEFAULT, { code: 'pixel' })],
  dynamic(n) { return fieldShape(n, 'pixel'); },
  create(n) { n.rt.src = null; },
  cook(n, ctx) {
    if (!ctx.gpu) return;
    const r = fieldCompiled(n, 'pixel');
    if (r.error) { n.issue = 'Field: ' + r.error; return; }
    if (n.rt.src !== n.v.code) {
      n.rt.src = n.v.code;
      n.rt.mat?.dispose();
      const u = { u_t: { value: 0 }, u_dt: { value: 0 }, u_frame: { value: 0 }, u_age: { value: 0 }, u_res: { value: new THREE.Vector2() }, u_input: { value: null }, u_prev: { value: null } };
      for (const p of r.info.params) u['u_' + p.name] = { value: p.type === 'float' ? 0 : new THREE[{ vec2: 'Vector2', vec3: 'Vector3', vec4: 'Vector4' }[p.type]]() };
      n.rt.mat = ctx.gpu.material(r.glsl.frag, u);
      n.issue = null;
    }
    const rtA = ensureTarget(n, ctx, 'a'), rtB = ensureTarget(n, ctx, 'b');
    const u = n.rt.mat.uniforms;
    u.u_t.value = ctx.t; u.u_dt.value = ctx.dt; u.u_frame.value = ctx.frame; u.u_age.value = ctx.t; u.u_res.value.set(ctx.res.w, ctx.res.h);
    u.u_input.value = ctx.input(n, 0) || ctx.gpu.black;
    u.u_prev.value = n.rt.flip ? rtA.texture : rtB.texture;
    for (const p of r.info.params) {
      const v = n.v['f_' + p.name];
      if (p.type === 'float') u['u_' + p.name].value = +v || 0;
      else if (Array.isArray(v)) u['u_' + p.name].value.fromArray(v);
    }
    const dst = n.rt.flip ? rtB : rtA;
    n.rt.flip = !n.rt.flip;
    ctx.gpu.pass(n.rt.mat, dst);
    n.out[0] = dst.texture;
  },
  dispose(n) { n.rt.a?.dispose(); n.rt.b?.dispose(); n.rt.mat?.dispose(); },
});

/** Shared by every Field node: compile once per code change, expose `param`s as knobs (keys f_<name>). */
const fieldCache = new Map();
export function fieldCompiled(n, domain) {
  const key = domain + '\u0000' + n.p.code;
  let r = fieldCache.get(key);
  if (!r) { r = compileField(n.p.code, domain); fieldCache.set(key, r); if (fieldCache.size > 200) fieldCache.delete(fieldCache.keys().next().value); }
  return r;
}
export function fieldShape(n, domain) {
  const r = fieldCompiled(n, domain);
  if (r.error) return {};
  const params = r.info.params.filter((p) => p.type === 'float').map((p) => P.f('f_' + p.name, p.def, p.lo, p.hi, { label: p.name }));
  for (const p of params) if (!(p.key in n.p)) n.p[p.key] = p.def;
  const out = { params };
  if (domain === 'pixel' && r.info.inputs.length) out.ins = [IMG(r.info.inputs[0].name)];
  return out;
}

// ---- effects -------------------------------------------------------------------------------------
const fx = (type, doc, params, frag, cat = 'Effects', ins = [IMG()]) => picture({ type, cat, doc, ins, params, frag });

fx('Transform 2D', 'Move, scale, rotate and optionally tile a picture.',
  [P.f('scale', 1, 0.05, 8), P.f('rotation', 0, -360, 360), P.f('posX', 0, -1, 1), P.f('posY', 0, -1, 1), P.b('tile', false)],
  `vec2 p = (uv - 0.5 - vec2(u_posX, u_posY)) * vec2(aspect, 1.0); p = rot2(p, -radians(u_rotation)) / u_scale; p = p / vec2(aspect, 1.0) + 0.5;
  if (u_tile > 0.5) p = fract(p); o = (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) ? vec4(0.0) : texture2D(u_in0, p);`);
fx('Twirl', 'Spins the picture around its centre, more near the middle.',
  [P.f('amount', 2, -12, 12), P.f('radius', 0.5, 0.01, 2), P.f('centerX', 0.5, 0, 1), P.f('centerY', 0.5, 0, 1)],
  `vec2 c = vec2(u_centerX, u_centerY); vec2 p = (uv - c) * vec2(aspect, 1.0); float r = length(p); float k = smoothstep(u_radius, 0.0, r);
  p = rot2(p, u_amount * k * k); o = texture2D(u_in0, p / vec2(aspect, 1.0) + c);`);
fx('Ripple', 'Water-like rings moving out from the centre.',
  [P.f('amount', 0.02, 0, 0.2), P.f('frequency', 30, 1, 200), P.f('speed', 2, -10, 10)],
  `vec2 p = (uv - 0.5) * vec2(aspect, 1.0); float r = length(p); vec2 dir = r > 0.0 ? p / r : vec2(0.0);
  o = texture2D(u_in0, uv + dir / vec2(aspect, 1.0) * sin(r * u_frequency - u_t * u_speed) * u_amount);`);
fx('Displace', 'Pushes the first picture around by the brightness of the second (the map).',
  [P.f('amount', 0.05, -0.5, 0.5), P.f('angle', 45, -180, 180)],
  `float m = luma(texture2D(u_in1, uv).rgb) - 0.5; o = texture2D(u_in0, uv + rot2(vec2(m * u_amount, 0.0), radians(u_angle)));`, 'Effects', [IMG('Image'), IMG('Map')]);
fx('Kaleidoscope', 'Mirrors the picture into repeating wedges.',
  [P.f('segments', 6, 2, 24), P.f('rotation', 0, -360, 360), P.f('zoom', 1, 0.1, 4)],
  `vec2 p = (uv - 0.5) * vec2(aspect, 1.0); float a = atan(p.y, p.x) + radians(u_rotation), r = length(p) / u_zoom; float s = 6.2831853 / floor(u_segments);
  a = mod(a, s); a = abs(a - s * 0.5); p = vec2(cos(a), sin(a)) * r; o = texture2D(u_in0, fract(p / vec2(aspect, 1.0) + 0.5));`);
fx('Color Correct', 'Brightness, contrast, saturation, hue shift, gamma and invert.',
  [P.f('brightness', 0, -1, 1), P.f('contrast', 1, 0, 3), P.f('saturation', 1, 0, 3), P.f('hue', 0, -180, 180), P.f('gamma', 1, 0.2, 3), P.b('invert', false)],
  `vec4 s = texture2D(u_in0, uv); vec3 c = s.rgb + u_brightness; c = (c - 0.5) * u_contrast + 0.5; float l = luma(c); c = mix(vec3(l), c, u_saturation);
  float h = radians(u_hue); vec3 k = vec3(0.57735); c = c * cos(h) + cross(k, c) * sin(h) + k * dot(k, c) * (1.0 - cos(h));
  c = pow(max(c, 0.0), vec3(1.0 / u_gamma)); if (u_invert > 0.5) c = 1.0 - c; o = vec4(c, s.a);`);
fx('Pixelate', 'Big square pixels: the picture is sampled on a coarse grid of the given cell size.', [P.f('size', 0.02, 0.002, 0.2)],
  `vec2 cell = vec2(u_size / aspect, u_size); o = texture2D(u_in0, (floor(uv / cell) + 0.5) * cell);`);
fx('Halftone', 'Print-style dots sized by brightness.', [P.f('size', 0.012, 0.003, 0.08), P.f('angle', 30, -90, 90), P.b('color', false)],
  `vec2 p = rot2((uv - 0.5) * vec2(aspect, 1.0), radians(u_angle)) / u_size; vec2 cell = floor(p) + 0.5; vec2 c = rot2(cell * u_size, -radians(u_angle)) / vec2(aspect, 1.0) + 0.5;
  vec3 s = texture2D(u_in0, c).rgb; float r = sqrt(luma(s)) * 0.55; float d = length(p - cell); float m = 1.0 - smoothstep(r - 0.06, r + 0.06, d);
  o = vec4(u_color > 0.5 ? s * m : vec3(m), 1.0);`);
fx('Edges', 'Outlines: bright where the picture changes fast.', [P.f('strength', 2, 0, 10), P.b('overlay', false)],
  `vec2 e = 1.0 / u_res; float gx = luma(texture2D(u_in0, uv + vec2(e.x, 0.0)).rgb) - luma(texture2D(u_in0, uv - vec2(e.x, 0.0)).rgb);
  float gy = luma(texture2D(u_in0, uv + vec2(0.0, e.y)).rgb) - luma(texture2D(u_in0, uv - vec2(0.0, e.y)).rgb); float g = clamp(length(vec2(gx, gy)) * u_strength * 4.0, 0.0, 1.0);
  o = vec4(u_overlay > 0.5 ? texture2D(u_in0, uv).rgb + g : vec3(g), 1.0);`);
fx('RGB Split', 'Glitch: pulls the red and blue channels apart.', [P.f('amount', 0.01, 0, 0.1), P.f('angle', 0, -180, 180), P.f('jitter', 0, 0, 1)],
  `float j = u_jitter * (fhash(vec2(floor(uv.y * 40.0), floor(u_t * 12.0))) - 0.5) * 0.1; vec2 d = rot2(vec2(u_amount, 0.0), radians(u_angle)) + vec2(j, 0.0);
  o = vec4(texture2D(u_in0, uv + d).r, texture2D(u_in0, uv + vec2(j, 0.0)).g, texture2D(u_in0, uv - d).b, 1.0);`);
fx('Posterize', 'Fewer colour levels, with optional ordered dithering.', [P.f('levels', 4, 2, 32), P.b('dither', true)],
  `vec3 c = texture2D(u_in0, uv).rgb; float th = 0.0; if (u_dither > 0.5) { vec2 g = mod(floor(uv * u_res), 4.0); th = (fhash(g) - 0.5) / u_levels; }
  o = vec4(floor((c + th) * u_levels + 0.5) / u_levels, 1.0);`);
fx('Vignette', 'Darkens the edges of the picture towards black, with adjustable size and softness.', [P.f('amount', 0.6, 0, 1.5), P.f('softness', 0.5, 0.05, 1)],
  `vec2 p = (uv - 0.5) * vec2(aspect, 1.0); float v = smoothstep(0.9, 0.9 - u_softness, length(p) * (1.0 + u_amount * 0.5)); o = vec4(texture2D(u_in0, uv).rgb * mix(1.0 - u_amount, 1.0, v), 1.0);`);

/** Two-pass separable gaussian, shared by Blur and Bloom. */
const BLUR_FRAG = `${HEAD}
uniform vec2 u_dir; uniform float u_radius;
void main(){ vec2 st = u_dir / u_res * u_radius; vec4 s = vec4(0.0); float w = 0.0;
  for (int k = -8; k <= 8; k++) { float x = float(k) / 8.0; float g = exp(-x * x * 3.0); s += texture2D(u_in0, vUv + st * float(k)) * g; w += g; }
  gl_FragColor = s / w; }`;
function blurInto(n, ctx, src, radius, key = 'blur') {
  const g = ctx.gpu;
  if (!n.rt[key + 'Mat']) n.rt[key + 'Mat'] = g.material(BLUR_FRAG, { u_res: { value: new THREE.Vector2() }, u_t: { value: 0 }, u_beat: { value: 0 }, u_in0: { value: null }, u_in1: { value: null }, u_in2: { value: null }, u_in3: { value: null }, u_dir: { value: new THREE.Vector2(1, 0) }, u_radius: { value: 1 } });
  const m = n.rt[key + 'Mat'], a = ensureTarget(n, ctx, key + 'A'), b = ensureTarget(n, ctx, key + 'B');
  m.uniforms.u_res.value.set(ctx.res.w, ctx.res.h); m.uniforms.u_radius.value = radius;
  let cur = src;
  for (let k = 0; k < 2; k++) {
    m.uniforms.u_in0.value = cur; m.uniforms.u_dir.value.set(1, 0); g.pass(m, a);
    m.uniforms.u_in0.value = a.texture; m.uniforms.u_dir.value.set(0, 1); g.pass(m, b);
    cur = b.texture;
    m.uniforms.u_radius.value = radius * 0.5;
  }
  return b;
}
defineNode({
  type: 'Blur', cat: 'Effects', body: 'preview', doc: 'Gaussian blur; radius in pixels.',
  ins: [IMG()], outs: [IMG()], params: [P.f('radius', 6, 0, 64)],
  cook(n, ctx) { if (!ctx.gpu) return; const src = ctx.input(n, 0) || ctx.gpu.black; n.out[0] = n.v.radius <= 0.01 ? src : blurInto(n, ctx, src, n.v.radius).texture; },
  dispose(n) { for (const k of ['blurA', 'blurB']) n.rt[k]?.dispose(); },
});
const BLOOM_FRAG = `${HEAD} uniform float u_threshold, u_intensity, u_mode; uniform sampler2D u_glow;
void main(){ vec4 s = texture2D(u_in0, vUv); if (u_mode < 0.5) { float l = luma(s.rgb); gl_FragColor = vec4(s.rgb * smoothstep(u_threshold, u_threshold + 0.1, l), 1.0); }
  else gl_FragColor = vec4(s.rgb + texture2D(u_glow, vUv).rgb * u_intensity, s.a); }`;
defineNode({
  type: 'Bloom', cat: 'Effects', body: 'preview', doc: 'Bright parts glow: threshold picks what glows, radius how far, intensity how much.',
  ins: [IMG()], outs: [IMG()], params: [P.f('threshold', 0.6, 0, 1), P.f('radius', 18, 1, 64), P.f('intensity', 1.2, 0, 5)],
  cook(n, ctx) {
    const g = ctx.gpu; if (!g) return;
    if (!n.rt.mat) n.rt.mat = g.material(BLOOM_FRAG, { u_res: { value: new THREE.Vector2() }, u_t: { value: 0 }, u_beat: { value: 0 }, u_in0: { value: null }, u_in1: { value: null }, u_in2: { value: null }, u_in3: { value: null }, u_glow: { value: null }, u_threshold: { value: 0 }, u_intensity: { value: 0 }, u_mode: { value: 0 } });
    const src = ctx.input(n, 0) || g.black, m = n.rt.mat, bright = ensureTarget(n, ctx, 'bright'), rt = ensureTarget(n, ctx);
    Object.assign(m.uniforms.u_threshold, { value: n.v.threshold }); m.uniforms.u_intensity.value = n.v.intensity; m.uniforms.u_in0.value = src; m.uniforms.u_mode.value = 0;
    m.uniforms.u_res.value.set(ctx.res.w, ctx.res.h);
    g.pass(m, bright);
    const glow = blurInto(n, ctx, bright.texture, n.v.radius);
    m.uniforms.u_mode.value = 1; m.uniforms.u_in0.value = src; m.uniforms.u_glow.value = glow.texture;
    g.pass(m, rt);
    n.out[0] = rt.texture;
  },
  dispose(n) { for (const k of ['rt', 'bright', 'blurA', 'blurB']) n.rt[k]?.dispose(); },
});
const FEEDBACK_FRAG = `${HEAD} uniform sampler2D u_prev; uniform float u_decay, u_zoom, u_rotation, u_shiftX, u_shiftY, u_hueShift, u_mix;
void main(){ vec2 p = (vUv - 0.5) * vec2(u_res.x / u_res.y, 1.0); p = rot2(p, -radians(u_rotation)) / u_zoom; p = p / vec2(u_res.x / u_res.y, 1.0) + 0.5 - vec2(u_shiftX, u_shiftY);
  vec3 prev = texture2D(u_prev, p).rgb * u_decay; float h = radians(u_hueShift); vec3 k = vec3(0.57735); prev = prev * cos(h) + cross(k, prev) * sin(h) + k * dot(k, prev) * (1.0 - cos(h));
  vec3 cur = texture2D(u_in0, vUv).rgb; gl_FragColor = vec4(max(cur * u_mix, prev), 1.0); }`;
defineNode({
  type: 'Feedback', cat: 'Effects', body: 'preview', doc: 'Mixes the picture with its own last frame, zoomed, turned and faded: trails, tunnels and smears.',
  ins: [IMG()], outs: [IMG()], params: [P.f('decay', 0.92, 0, 1), P.f('zoom', 1.01, 0.8, 1.25), P.f('rotation', 0.5, -20, 20), P.f('shiftX', 0, -0.05, 0.05), P.f('shiftY', 0, -0.05, 0.05), P.f('hueShift', 0, -30, 30), P.f('mix', 1, 0, 1)],
  cook(n, ctx) {
    const g = ctx.gpu; if (!g) return;
    if (!n.rt.mat) n.rt.mat = g.material(FEEDBACK_FRAG, { u_res: { value: new THREE.Vector2() }, u_t: { value: 0 }, u_beat: { value: 0 }, u_in0: { value: null }, u_in1: { value: null }, u_in2: { value: null }, u_in3: { value: null }, u_prev: { value: null }, u_decay: { value: 0 }, u_zoom: { value: 1 }, u_rotation: { value: 0 }, u_shiftX: { value: 0 }, u_shiftY: { value: 0 }, u_hueShift: { value: 0 }, u_mix: { value: 1 } });
    const a = ensureTarget(n, ctx, 'a'), b = ensureTarget(n, ctx, 'b'), u = n.rt.mat.uniforms;
    for (const k of ['decay', 'zoom', 'rotation', 'shiftX', 'shiftY', 'hueShift', 'mix']) u['u_' + k].value = n.v[k];
    u.u_res.value.set(ctx.res.w, ctx.res.h); u.u_in0.value = ctx.input(n, 0) || g.black;
    const [src, dst] = n.rt.flip ? [a, b] : [b, a]; n.rt.flip = !n.rt.flip;
    u.u_prev.value = src.texture; g.pass(n.rt.mat, dst); n.out[0] = dst.texture;
  },
  rewind(n, ctx) { if (ctx.gpu && n.rt.a) { ctx.gpu.renderer.setRenderTarget(n.rt.a); ctx.gpu.renderer.clear(); ctx.gpu.renderer.setRenderTarget(n.rt.b); ctx.gpu.renderer.clear(); } },
  dispose(n) { n.rt.a?.dispose(); n.rt.b?.dispose(); n.rt.mat?.dispose(); },
});

// ---- compositing ---------------------------------------------------------------------------------
export const BLEND_MODES = ['Normal', 'Add', 'Multiply', 'Screen', 'Overlay', 'Soft Light', 'Hard Light', 'Difference', 'Exclusion', 'Lighten', 'Darken', 'Color Dodge', 'Color Burn', 'Subtract', 'Divide'];
picture({
  type: 'Blend', cat: 'Compositing', ins: [IMG('Base'), IMG('Blend')],
  doc: 'Puts one picture on another with one of 15 blend modes; opacity fades the top one.',
  params: [P.opt('mode', 3, BLEND_MODES), P.f('opacity', 1, 0, 1), P.b('useAlpha', true)],
  lib: `vec3 blendf(vec3 a, vec3 b, int m){
    if (m == 1) return a + b; if (m == 2) return a * b; if (m == 3) return 1.0 - (1.0 - a) * (1.0 - b);
    if (m == 4) return mix(2.0*a*b, 1.0 - 2.0*(1.0-a)*(1.0-b), step(0.5, a));
    if (m == 5) return mix(2.0*a*b + a*a*(1.0-2.0*b), sqrt(a)*(2.0*b-1.0) + 2.0*a*(1.0-b), step(0.5, b));
    if (m == 6) return mix(2.0*a*b, 1.0 - 2.0*(1.0-a)*(1.0-b), step(0.5, b));
    if (m == 7) return abs(a - b); if (m == 8) return a + b - 2.0*a*b; if (m == 9) return max(a, b); if (m == 10) return min(a, b);
    if (m == 11) return a / max(1.0 - b, 1e-3); if (m == 12) return 1.0 - (1.0 - a) / max(b, 1e-3); if (m == 13) return a - b; if (m == 14) return a / max(b, 1e-3);
    return b; }`,
  frag: `vec4 a = texture2D(u_in0, uv), b = texture2D(u_in1, uv); float k = u_opacity * (u_useAlpha > 0.5 ? b.a : 1.0);
  o = vec4(mix(a.rgb, clamp(blendf(a.rgb, b.rgb, int(u_mode + 0.5)), 0.0, 4.0), k), max(a.a, b.a * u_opacity));`,
});
picture({
  type: 'Layer Stack', cat: 'Compositing', ins: [IMG('Layer 1'), IMG('Layer 2'), IMG('Layer 3'), IMG('Layer 4')],
  doc: 'Four layers screened together, each with its own opacity. Empty inputs are skipped.',
  params: [P.f('opacity1', 1, 0, 1), P.f('opacity2', 1, 0, 1), P.f('opacity3', 1, 0, 1), P.f('opacity4', 1, 0, 1)],
  frag: `vec3 c = vec3(0.0); c = 1.0 - (1.0 - c) * (1.0 - texture2D(u_in0, uv).rgb * u_opacity1); c = 1.0 - (1.0 - c) * (1.0 - texture2D(u_in1, uv).rgb * u_opacity2);
  c = 1.0 - (1.0 - c) * (1.0 - texture2D(u_in2, uv).rgb * u_opacity3); c = 1.0 - (1.0 - c) * (1.0 - texture2D(u_in3, uv).rgb * u_opacity4); o = vec4(c, 1.0);`,
});
picture({
  type: 'Mask', cat: 'Compositing', ins: [IMG('A'), IMG('B'), IMG('Mask')],
  doc: 'Shows A where the mask is bright and B where it is dark (mask brightness or alpha).',
  params: [P.b('useAlpha', false), P.b('invert', false), P.f('softness', 0, 0, 0.5)],
  frag: `vec4 m = texture2D(u_in2, uv); float k = u_useAlpha > 0.5 ? m.a : luma(m.rgb); if (u_invert > 0.5) k = 1.0 - k; k = smoothstep(0.5 - u_softness - 1e-3, 0.5 + u_softness + 1e-3, k);
  o = vec4(mix(texture2D(u_in1, uv).rgb, texture2D(u_in0, uv).rgb, k), 1.0);`,
});
picture({
  type: 'Switch', cat: 'Compositing', ins: [IMG('1'), IMG('2'), IMG('3'), IMG('4')],
  doc: 'Picks one of four pictures by index, with a crossfade. Bind a modulator to Index to cut on the beat.',
  params: [P.f('index', 0, 0, 3), P.b('crossfade', false)],
  frag: `float i = clamp(u_index, 0.0, 3.0), f = u_crossfade > 0.5 ? fract(i) : 0.0; int a = int(floor(i)); int b = int(min(3.0, floor(i) + 1.0));
  vec4 A = a == 0 ? texture2D(u_in0, uv) : a == 1 ? texture2D(u_in1, uv) : a == 2 ? texture2D(u_in2, uv) : texture2D(u_in3, uv);
  vec4 B = b == 0 ? texture2D(u_in0, uv) : b == 1 ? texture2D(u_in1, uv) : b == 2 ? texture2D(u_in2, uv) : texture2D(u_in3, uv); o = mix(A, B, f);`,
});

// ---- output --------------------------------------------------------------------------------------
defineNode({
  type: 'Output', cat: 'Utility', body: 'preview',
  doc: 'The picture shown in the Viewer (and full screen). With several Outputs, the Viewer shows the one you pick.',
  ins: [IMG()], outs: [],
  params: [P.b('active', true)],
  cook(n, ctx) { n.out.image = ctx.input(n, 0); },
});

export { HEAD, ensureTarget };
export const imageParamsOf = (n) => shapeOf(n).params;
