// Field: the kernel language of Infinite (see Infinite's docs/field/MANUAL.md), the subset this app runs.
// One source text, three backends: pixel -> GLSL (three.js ShaderMaterial), element and sample -> JS closures,
// frame -> closures for expressions. No eval: kernels compile to nested closures, which also run in an AudioWorklet.

export const DOMAINS = {
  pixel: { reserved: { uv: 'vec2', col: 'vec3', alpha: 'float', t: 'float', dt: 'float', frame: 'float', age: 'float', res: 'vec2', aspect: 'float' } },
  element: { reserved: { P: 'vec3', N: 'vec3', Cd: 'vec3', uv: 'vec2', i: 'float', count: 'float', t: 'float', dt: 'float', age: 'float' } },
  sample: { reserved: { in: 'float', out: 'float', sr: 'float', freq: 'float', gate: 'float', noteOn: 'float', notePitch: 'float', noteVel: 'float', noteNum: 'float', t: 'float' } },
  frame: { reserved: { t: 'float', dt: 'float', beat: 'float', bar: 'float', frame: 'float', pi: 'float', out: 'float' } },
};
const TYPES = new Set(['float', 'int', 'bool', 'vec2', 'vec3', 'vec4']);
const DIM = { float: 1, int: 1, bool: 1, vec2: 2, vec3: 3, vec4: 4 };
const VEC = ['float', 'float', 'vec2', 'vec3', 'vec4'];
const SW = { x: 0, y: 1, z: 2, w: 3, r: 0, g: 1, b: 2, a: 3 };

export class FieldError extends Error { constructor(msg, line) { super(line ? `line ${line}: ${msg}` : msg); this.line = line; } }

// ---- lexer ---------------------------------------------------------------------------------------
function lex(src) {
  const out = [];
  let i = 0, line = 1, depth = 0;
  const ops = ['==', '!=', '<=', '>=', '&&', '||', '+=', '-=', '*=', '/=', '+', '-', '*', '/', '%', '^', '<', '>', '!', '=', '(', ')', ',', '[', ']', '.', ';', '?', ':'];
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') { if (depth === 0) out.push({ k: 'nl', line }); line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (src.startsWith('//', i)) { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (src.startsWith('/*', i)) { const e = src.indexOf('*/', i + 2); const chunk = src.slice(i, e < 0 ? src.length : e + 2); line += (chunk.match(/\n/g) || []).length; i += chunk.length; continue; }
    const m = /^(\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?)/.exec(src.slice(i, i + 40));
    if (m) { out.push({ k: 'num', v: parseFloat(m[1]), line }); i += m[1].length; continue; }
    const id = /^[A-Za-z_]\w*/.exec(src.slice(i, i + 80));
    if (id) { out.push({ k: 'id', v: id[0], line }); i += id[0].length; continue; }
    const op = ops.find((o) => src.startsWith(o, i));
    if (!op) throw new FieldError(`unexpected character "${c}"`, line);
    if (op === '(' || op === '[') depth++;
    if (op === ')' || op === ']') depth = Math.max(0, depth - 1);
    out.push(op === ';' ? { k: 'nl', line } : { k: 'op', v: op, line });
    i += op.length;
  }
  out.push({ k: 'nl', line }, { k: 'eof', line });
  return out;
}

// ---- parser ---------------------------------------------------------------------------------------
export function parse(src) {
  const T = lex(src);
  let p = 0;
  const peek = () => T[p], next = () => T[p++];
  const isOp = (v) => T[p].k === 'op' && T[p].v === v;
  const expect = (v) => { if (!isOp(v)) throw new FieldError(`expected "${v}" but found "${T[p].v ?? T[p].k}"`, T[p].line); return next(); };
  const ident = () => { if (T[p].k !== 'id') throw new FieldError(`expected a name but found "${T[p].v ?? 'end of line'}"`, T[p].line); return next().v; };
  const PREC = [['?'], ['||'], ['&&'], ['==', '!='], ['<', '<=', '>', '>='], ['+', '-'], ['*', '/', '%']];
  function expr(level = 0) {
    if (level === 0) {
      const c = expr(1);
      if (isOp('?')) { next(); const a = expr(0); expect(':'); const b = expr(0); return { t: 'call', name: 'if', args: [c, a, b], line: c.line }; }
      return c;
    }
    if (level >= PREC.length) return unary();
    let a = expr(level + 1);
    while (T[p].k === 'op' && PREC[level].includes(T[p].v)) { const op = next().v; a = { t: 'bin', op, a, b: expr(level + 1), line: a.line }; }
    return a;
  }
  function unary() {
    if (isOp('-') || isOp('!') || isOp('+')) { const op = next().v; const a = unary(); return op === '+' ? a : { t: 'un', op, a, line: a.line }; }
    return power();
  }
  function power() {
    const a = postfix();
    if (isOp('^')) { next(); return { t: 'call', name: 'pow', args: [a, unary()], line: a.line }; } // right-assoc, binds tighter than * /
    return a;
  }
  function postfix() {
    let a = primary();
    for (;;) {
      if (isOp('.')) {
        next(); const name = ident();
        if (a.t === 'id' && a.name === 'reduce') { a = { t: 'id', name: 'reduce.' + name, line: a.line }; continue; }
        if (!/^[xyzw]{1,4}$|^[rgba]{1,4}$/.test(name)) throw new FieldError(`"${name}" is not a swizzle (use .x .y .z .w or .r .g .b .a)`, a.line);
        a = { t: 'sw', a, sw: name, line: a.line };
      } else if (isOp('(') && a.t === 'id') {
        next(); const args = [];
        if (!isOp(')')) { do { args.push(expr()); } while (isOp(',') && next()); }
        expect(')');
        a = { t: 'call', name: a.name, args, line: a.line };
      } else return a;
    }
  }
  function primary() {
    const tk = next();
    if (tk.k === 'num') return { t: 'num', v: tk.v, line: tk.line };
    if (tk.k === 'id') { if (tk.v === 'true' || tk.v === 'false') return { t: 'num', v: tk.v === 'true' ? 1 : 0, line: tk.line }; return { t: 'id', name: tk.v, line: tk.line }; }
    if (tk.k === 'op' && tk.v === '(') { const e = expr(); expect(')'); return e; }
    throw new FieldError(`unexpected "${tk.v ?? 'end of line'}"`, tk.line);
  }
  function range() {
    if (!isOp('[')) return null;
    next();
    if (peek().k === 'id' && peek().v === 'wrap') { next(); expect(']'); return null; }
    const lo = expr(); expect(','); const hi = expr(); expect(']');
    return [constValue(lo), constValue(hi)];
  }
  const stmts = [];
  while (peek().k !== 'eof') {
    if (peek().k === 'nl') { next(); continue; }
    const line = peek().line, w = peek().v;
    let s;
    if (['param', 'state', 'attrib'].includes(w)) {
      next(); const type = ident(); if (!TYPES.has(type)) throw new FieldError(`"${type}" is not a type`, line);
      const name = ident(); let init = null;
      if (isOp('=')) { next(); init = expr(); }
      const r = range();
      s = { t: 'decl', kw: w, type: type === 'int' ? 'float' : type, name, init, range: r, line };
    } else if (w === 'input' || w === 'output') {
      next(); const dom = ident(); const type = ident(); const name = ident(); let init = null;
      if (isOp('=')) { next(); init = expr(); }
      s = { t: 'decl', kw: w, dom, type, name, init, line };
    } else if (TYPES.has(w) && T[p + 1].k === 'id') {
      next(); const type = w === 'int' ? 'float' : w; const name = ident(); let init = null;
      if (isOp('=')) { next(); init = expr(); }
      s = { t: 'decl', kw: 'local', type, name, init, line };
    } else {
      const target = postfix();
      if (target.t !== 'id' && !(target.t === 'sw' && target.a.t === 'id')) throw new FieldError('the left side of "=" must be a name, or a name with a swizzle', line);
      const op = next();
      if (op.k !== 'op' || !['=', '+=', '-=', '*=', '/='].includes(op.v)) throw new FieldError(`expected "=" after ${target.name || target.a.name}`, line);
      s = { t: 'assign', name: target.t === 'id' ? target.name : target.a.name, sw: target.t === 'sw' ? target.sw : null, op: op.v, e: expr(), line };
    }
    if (peek().k !== 'nl' && peek().k !== 'eof') throw new FieldError(`unexpected "${peek().v}" after the statement`, peek().line);
    stmts.push(s);
  }
  return stmts;
}

function constValue(e) {
  if (e.t === 'num') return e.v;
  if (e.t === 'un' && e.op === '-' && e.a.t === 'num') return -e.a.v;
  if (e.t === 'call' && /^vec[234]$/.test(e.name)) return e.args.map(constValue);
  throw new FieldError('a range or default must be a plain number', e.line);
}

// ---- analysis: what a kernel declares ------------------------------------------------------------
/**
 * Compile-time checks and the kernel's interface:
 * { params: [{name,type,def,lo,hi}], states, attribs, inputs: [{dom,type,name}], outputs: [{name,type}], types: Map name->type }
 */
export function analyze(stmts, domain) {
  const D = DOMAINS[domain];
  if (!D) throw new FieldError(`unknown domain ${domain}`);
  const types = new Map(Object.entries(D.reserved));
  const info = { domain, params: [], states: [], attribs: [], inputs: [], outputs: [], types, locals: [] };
  const declare = (s, type) => {
    if (D.reserved[s.name]) throw new FieldError(`"${s.name}" is a reserved name in the ${domain} domain`, s.line);
    if (types.has(s.name) && !D.reserved[s.name]) throw new FieldError(`"${s.name}" is declared twice`, s.line);
    types.set(s.name, type);
  };
  for (const s of stmts) {
    if (s.t === 'decl') {
      if (s.kw === 'attrib' && domain !== 'element') throw new FieldError('attrib is for element kernels only', s.line);
      if (s.kw === 'input') {
        if (domain === 'pixel' && s.type !== 'image') throw new FieldError('a pixel input is "input pixel image name"', s.line);
        if (domain === 'pixel' && info.inputs.length) throw new FieldError('one image input per Field Pixel kernel', s.line);
        declare(s, domain === 'pixel' ? 'image' : 'float');
        info.inputs.push({ dom: s.dom, type: s.type, name: s.name });
        continue;
      }
      if (s.kw === 'output') { declare(s, s.type); info.outputs.push({ name: s.name, type: s.type, line: s.line }); continue; }
      declare(s, s.type);
      if (s.kw === 'param') {
        const def = s.init ? constValue(s.init) : 0;
        const [lo, hi] = s.range || (DIM[s.type] === 1 ? [Math.min(0, def), Math.max(1, def * 2 || 1)] : [0, 1]);
        info.params.push({ name: s.name, type: s.type, def, lo, hi });
      } else if (s.kw === 'state') info.states.push({ name: s.name, type: s.type });
      else if (s.kw === 'attrib') info.attribs.push({ name: s.name, type: s.type });
      else info.locals.push(s.name);
    } else {
      if (!types.has(s.name)) { // implicit local, typed by its first value
        if (s.sw) throw new FieldError(`"${s.name}" is not declared`, s.line);
        types.set(s.name, typeOfExpr(s.e, types, s.line));
        info.locals.push(s.name);
      }
      typeOfExpr(s.e, types, s.line);
      if (['in', 'uv', 'i', 'count', 'sr', 'freq', 'gate', 't', 'dt', 'res', 'aspect', 'frame', 'age'].includes(s.name)) throw new FieldError(`"${s.name}" is read-only`, s.line);
    }
  }
  return info;
}

// ---- types (GLSL needs them; JS just checks) ------------------------------------------------------
const FN = {
  sin: 'same', cos: 'same', tan: 'same', asin: 'same', acos: 'same', atan: 'same', abs: 'same', floor: 'same', ceil: 'same', fract: 'same', sqrt: 'same', exp: 'same', log: 'same',
  sign: 'same', radians: 'same', degrees: 'same', normalize: 'same', min: 'wide', max: 'wide', mod: 'wide', pow: 'wide', clamp: 'first', mix: 'wide2', step: 'last', smoothstep: 'last',
  length: 'float', dot: 'float', distance: 'float', cross: 'vec3', rand: 'float', noise: 'float', sh: 'float', hsv: 'vec3', if: 'if', sat: 'same', saturate: 'same', tri: 'same', saw: 'same', sq: 'same',
};
export const BUILTINS = Object.keys(FN);
function wider(a, b) { return DIM[a] >= DIM[b] ? (a === 'bool' ? 'float' : a) : b; }
function typeOfExpr(e, types, line) {
  switch (e.t) {
    case 'num': return 'float';
    case 'id': {
      if (!types.has(e.name)) throw new FieldError(`"${e.name}" is not defined`, e.line || line);
      const ty = types.get(e.name);
      return ty === 'image' ? 'vec3' : ty === 'int' ? 'float' : ty;
    }
    case 'sw': { const n = typeOfExpr(e.a, types, line); if (DIM[n] < 2) throw new FieldError(`cannot swizzle a ${n}`, e.line || line); return VEC[e.sw.length]; }
    case 'un': { const a = typeOfExpr(e.a, types, line); return e.op === '!' ? 'bool' : a; }
    case 'bin': {
      const a = typeOfExpr(e.a, types, line), b = typeOfExpr(e.b, types, line);
      if (['==', '!=', '<', '<=', '>', '>=', '&&', '||'].includes(e.op)) return 'bool';
      if (DIM[a] > 1 && DIM[b] > 1 && DIM[a] !== DIM[b]) throw new FieldError(`cannot ${e.op} a ${a} and a ${b}`, e.line || line);
      return wider(a, b);
    }
    case 'call': {
      if (/^vec[234]$/.test(e.name)) { e.args.forEach((x) => typeOfExpr(x, types, line)); return e.name; }
      if (e.name === 'float') return 'float';
      if (e.name.startsWith('reduce.')) { e.args.forEach((x) => typeOfExpr(x, types, line)); return 'float'; }
      if (types.get(e.name) === 'image' || e.name === 'prev') { e.args.forEach((x) => typeOfExpr(x, types, line)); return 'vec3'; }
      const kind = FN[e.name];
      if (!kind) throw new FieldError(`unknown function ${e.name}()`, e.line || line);
      const ts = e.args.map((x) => typeOfExpr(x, types, line));
      if (kind === 'same' || kind === 'first') return ts[0] === 'bool' ? 'float' : ts[0] || 'float';
      if (kind === 'wide') return ts.reduce(wider, 'float');
      if (kind === 'wide2') return wider(ts[0], ts[1]);
      if (kind === 'last') return ts[ts.length - 1] === 'bool' ? 'float' : ts[ts.length - 1];
      if (kind === 'if') { if (ts.length !== 3) throw new FieldError('if(cond, a, b) takes three arguments', e.line || line); return wider(ts[1], ts[2]); }
      return kind;
    }
  }
  return 'float';
}

// ---- GLSL backend (pixel domain) ------------------------------------------------------------------
export const GLSL_LIB = `
float fhash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float fnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(fhash(i), fhash(i+vec2(1,0)), f.x), mix(fhash(i+vec2(0,1)), fhash(i+vec2(1,1)), f.x), f.y); }
float fnoise3(vec3 p){ float z = floor(p.z), f = fract(p.z); f = f*f*(3.0-2.0*f);
  return mix(fnoise(p.xy + z*17.13), fnoise(p.xy + (z+1.0)*17.13), f); }
vec3 fhsv(vec3 c){ vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0/3.0, 1.0/3.0)) * 6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y); }
`;
const glNum = (v) => { const s = String(+v); return /[.e]/.test(s) ? s : s + '.0'; };

/** Pixel kernel -> GLSL fragment shader (WebGL1/2 compatible via three.js). */
export function toGLSL(stmts, info) {
  const types = new Map(info.types);
  const uniforms = info.params.map((p) => `uniform ${p.type} u_${p.name};`);
  const input = info.inputs[0];
  let body = [];
  const E = (e) => glExpr(e, types, input);
  const declared = new Set(Object.keys(DOMAINS.pixel.reserved));
  for (const p of info.params) declared.add(p.name);
  for (const s of stmts) {
    if (s.t === 'decl') {
      if (s.kw === 'param' || s.kw === 'input') continue;
      if (s.kw === 'state') throw new FieldError('state in a pixel kernel: use prev(uv) to read this node\'s last frame', s.line);
      if (s.kw === 'output') { if (s.init) body.push(`// output ${s.name}: frame values are read on the CPU in this app`); continue; }
      declared.add(s.name);
      body.push(`${s.type} ${s.name} = ${s.init ? cast(s.type, ...E(s.init)) : s.type + '(0.0)'};`);
      continue;
    }
    const ty = types.get(s.name);
    const [code, et] = E(s.e);
    const lhs = s.name + (s.sw ? '.' + s.sw : '');
    const lt = s.sw ? VEC[s.sw.length] : ty;
    if (!declared.has(s.name)) { declared.add(s.name); body.push(`${ty} ${s.name} = ${cast(ty, code, et)};`); continue; }
    body.push(s.op === '=' ? `${lhs} = ${cast(lt, code, et)};` : `${lhs} ${s.op} ${cast(lt, code, et)};`);
  }
  const pre = info.params.map((p) => `${p.type} ${p.name} = u_${p.name};`);
  return {
    uniforms: info.params.map((p) => ({ name: 'u_' + p.name, type: p.type })),
    frag: `precision highp float;
varying vec2 vUv;
uniform float u_t, u_dt, u_frame, u_age;
uniform vec2 u_res;
uniform sampler2D u_input, u_prev;
${uniforms.join('\n')}
${GLSL_LIB}
void main(){
  vec2 uv = vUv; vec3 col = vec3(0.0); float alpha = 1.0;
  float t = u_t, dt = u_dt, frame = u_frame, age = u_age; vec2 res = u_res; float aspect = u_res.x / u_res.y;
  ${pre.join('\n  ')}
  ${body.join('\n  ')}
  gl_FragColor = vec4(clamp(col, 0.0, 1e4), clamp(alpha, 0.0, 1.0));
}`,
  };
}
function cast(to, code, from) {
  if (to === from) return code;
  if (from === 'bool') return to === 'float' ? `float(${code})` : `${to}(float(${code}))`;
  if (DIM[from] === 1 && DIM[to] > 1) return `${to}(${code})`;
  if (to === 'bool') return `(${code} != 0.0)`;
  if (DIM[from] !== DIM[to]) throw new FieldError(`cannot use a ${from} as a ${to}`);
  return code;
}
function glExpr(e, types, input) {
  const E = (x) => glExpr(x, types, input);
  switch (e.t) {
    case 'num': return [glNum(e.v), 'float'];
    case 'id': {
      const ty = types.get(e.name);
      if (ty === 'image') return [`texture2D(u_input, uv).rgb`, 'vec3'];
      if (e.name === 'pi') return ['3.14159265', 'float'];
      return [e.name, ty === 'int' ? 'float' : ty];
    }
    case 'sw': { const [c] = E(e.a); return [`${c}.${e.sw}`, VEC[e.sw.length]]; }
    case 'un': { const [c, t] = E(e.a); return e.op === '!' ? [`!(${cast('bool', c, t)})`, 'bool'] : [`(-${c})`, t]; }
    case 'bin': {
      const [a, ta] = E(e.a), [b, tb] = E(e.b);
      if (e.op === '&&' || e.op === '||') return [`(${cast('bool', a, ta)} ${e.op} ${cast('bool', b, tb)})`, 'bool'];
      if (['==', '!=', '<', '<=', '>', '>='].includes(e.op)) return [`(${cast('float', a, ta)} ${e.op} ${cast('float', b, tb)})`, 'bool'];
      const fa = ta === 'bool' ? `float(${a})` : a, fb = tb === 'bool' ? `float(${b})` : b;
      if (e.op === '%') { const w = wider(ta, tb); return [`mod(${cast(w, fa, ta === 'bool' ? 'float' : ta)}, ${fb})`, w]; }
      return [`(${fa} ${e.op} ${fb})`, wider(ta, tb)];
    }
    case 'call': {
      const args = e.args.map(E);
      const ty = typeOfExpr(e, types);
      if (types.get(e.name) === 'image') return [`texture2D(u_input, ${cast('vec2', ...args[0])}).rgb`, 'vec3'];
      if (e.name === 'prev') return [`texture2D(u_prev, ${args[0] ? cast('vec2', ...args[0]) : 'uv'}).rgb`, 'vec3'];
      if (/^vec[234]$/.test(e.name)) return [`${e.name}(${args.map(([c, t]) => (t === 'bool' ? `float(${c})` : c)).join(', ')})`, e.name];
      if (e.name === 'float') return [cast('float', ...args[0]), 'float'];
      if (e.name.startsWith('reduce.')) throw new FieldError('reduce is not available inside a pixel kernel', e.line);
      if (e.name === 'if') return [`((${cast('bool', ...args[0])}) ? ${cast(ty, ...args[1])} : ${cast(ty, ...args[2])})`, ty];
      if (e.name === 'hsv') return [`fhsv(${cast('vec3', ...args[0])})`, 'vec3'];
      if (e.name === 'sat' || e.name === 'saturate') return [`clamp(${args[0][0]}, 0.0, 1.0)`, ty];
      if (e.name === 'tri') return [`(1.0 - abs(fract(${args[0][0]}) * 2.0 - 1.0))`, ty];
      if (e.name === 'saw') return [`fract(${args[0][0]})`, ty];
      if (e.name === 'sq') return [`step(0.5, fract(${args[0][0]}))`, ty];
      if (e.name === 'rand' || e.name === 'noise' || e.name === 'sh') return [glRand(e.name, args), 'float'];
      const fa = args.map(([c, t]) => (t === 'bool' ? `float(${c})` : c));
      if (e.name === 'pow' || e.name === 'mix' || e.name === 'mod' || e.name === 'min' || e.name === 'max') {
        const w = ty, a2 = args.map(([c, t], k) => (k < 2 || e.name !== 'mix' ? cast(w, c, t) : c));
        return [`${e.name}(${a2.join(', ')})`, ty];
      }
      return [`${e.name}(${fa.join(', ')})`, ty];
    }
  }
  throw new FieldError('cannot compile this expression');
}
function glRand(name, args) {
  const a = (k, d) => (args[k] ? `float(${args[k][0]})` : d);
  const [min, max, speed, seed] = [a(0, '0.0'), a(1, '1.0'), a(2, '1.0'), a(3, '0.0')];
  const n = name === 'sh' ? `fhash(floor(uv * u_res) + floor(t * ${speed}) + ${seed} * 31.7)` : name === 'noise' ? `fnoise3(vec3(uv * 6.0 + ${seed} * 13.1, t * ${speed}))` : `fnoise(vec2(dot(floor(uv * u_res), vec2(0.0131, 0.0173)) + ${seed} * 9.13, t * ${speed}))`;
  return `(${min} + (${max} - ${min}) * ${n})`;
}

// ---- JS closure backend (element, sample, frame) --------------------------------------------------
const isV = Array.isArray;
const map1 = (f) => (a) => (isV(a) ? a.map(f) : f(a));
const map2 = (f) => (a, b) => (isV(a) || isV(b) ? (isV(a) ? a : Array(b.length).fill(a)).map((x, k) => f(x, isV(b) ? b[k] : b)) : f(a, b));
const ADD = map2((a, b) => a + b), SUB = map2((a, b) => a - b), MUL = map2((a, b) => a * b), DIV = map2((a, b) => a / b);
const MOD = map2((a, b) => a - b * Math.floor(a / b)), POW = map2((a, b) => Math.pow(a, b));
const fract = (x) => x - Math.floor(x);
function hash1(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => hash1(a * 57 + b * 113);
  const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const scalar = (v) => (isV(v) ? v[0] : v);
export const JSLIB = {
  sin: map1(Math.sin), cos: map1(Math.cos), tan: map1(Math.tan), asin: map1(Math.asin), acos: map1(Math.acos), abs: map1(Math.abs), floor: map1(Math.floor), ceil: map1(Math.ceil),
  fract: map1(fract), sqrt: map1(Math.sqrt), exp: map1(Math.exp), log: map1(Math.log), sign: map1(Math.sign), radians: map1((x) => (x * Math.PI) / 180), degrees: map1((x) => (x * 180) / Math.PI),
  atan: (y, x) => (x === undefined ? map1(Math.atan)(y) : map2(Math.atan2)(y, x)),
  min: map2(Math.min), max: map2(Math.max), mod: MOD, pow: POW,
  clamp: (x, lo, hi) => map2(Math.min)(map2(Math.max)(x, lo), hi),
  mix: (a, b, t) => ADD(a, MUL(SUB(b, a), t)),
  step: (e, x) => map2((e2, x2) => (x2 < e2 ? 0 : 1))(e, x),
  smoothstep: (a, b, x) => map2((x2, k) => { const lo = isV(a) ? a[k] : a, hi = isV(b) ? b[k] : b; const t = Math.min(1, Math.max(0, (x2 - lo) / (hi - lo))); return t * t * (3 - 2 * t); })(x, isV(x) ? x.map((_, k) => k) : 0),
  length: (v) => (isV(v) ? Math.hypot(...v) : Math.abs(v)),
  normalize: (v) => { if (!isV(v)) return Math.sign(v); const l = Math.hypot(...v) || 1; return v.map((x) => x / l); },
  dot: (a, b) => (isV(a) ? a.reduce((s, x, k) => s + x * b[k], 0) : a * b),
  distance: (a, b) => JSLIB.length(SUB(a, b)),
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  hsv: (c) => { const [h, s, v] = c; const f = (n) => { const k = fract(h + n / 3) * 6; return v * (1 - s + s * Math.min(1, Math.max(0, Math.abs(k - 3) - 1))); }; return [f(3), f(2), f(1)]; },
  sat: map1((x) => Math.min(1, Math.max(0, x))), tri: map1((x) => 1 - Math.abs(fract(x) * 2 - 1)), saw: map1(fract), sq: map1((x) => (fract(x) < 0.5 ? 0 : 1)),
};
JSLIB.saturate = JSLIB.sat;

/**
 * Element/sample/frame kernel -> runner. The runner holds a slot array `S`; names map to slots.
 * Returns { slots: Map name->index, S (template), run(S, ctx) } where ctx gives i, t, ... seeds for rand.
 */
export function compileJS(stmts, info) {
  const slots = new Map();
  const slot = (name) => { if (!slots.has(name)) slots.set(name, slots.size); return slots.get(name); };
  for (const name of info.types.keys()) slot(name);
  slot('pi');
  const reducers = []; // {slot, kind, fn}
  const C = (e) => compileExpr(e, slot, reducers);
  const steps = [];
  for (const s of stmts) {
    if (s.t === 'decl') {
      if (s.kw === 'param' || s.kw === 'input') continue;
      if (s.kw === 'output' && s.init && s.init.t === 'call' && s.init.name.startsWith('reduce.')) {
        const k = slot(s.name), f = C(s.init.args[0]);
        reducers.push({ slot: k, kind: s.init.name.slice(7), f });
        continue;
      }
      if (s.kw === 'state' || s.kw === 'attrib') continue; // initialised by the host, persists across runs
      if (s.init) { const k = slot(s.name), f = C(s.init), ty = s.type; steps.push((S, X) => { S[k] = coerceT(f(S, X), ty); }); }
      else { const k = slot(s.name), z = zeroOf(s.type); steps.push((S) => { S[k] = isV(z) ? z.slice() : z; }); }
      continue;
    }
    const k = slot(s.name), f = C(s.e);
    const op = { '=': null, '+=': ADD, '-=': SUB, '*=': MUL, '/=': DIV }[s.op];
    if (s.sw) {
      const idx = [...s.sw].map((c) => SW[c]);
      steps.push((S, X) => { const v = f(S, X), cur = S[k].slice(); idx.forEach((ci, j) => { const nv = isV(v) ? v[j] : v; cur[ci] = op ? op(cur[ci], nv) : nv; }); S[k] = cur; });
    } else if (op) steps.push((S, X) => { S[k] = op(S[k], f(S, X)); });
    else steps.push((S, X) => { S[k] = f(S, X); });
  }
  const n = steps.length;
  const S0 = new Array(slots.size).fill(0);
  S0[slots.get('pi')] = Math.PI;
  for (const s of info.states.concat(info.attribs)) { const d = stmts.find((x) => x.t === 'decl' && x.name === s.name); S0[slots.get(s.name)] = d && d.init ? coerceT(constOr(d.init), s.type) : zeroOf(s.type); }
  for (const [name, ty] of info.types) if (DIM[ty] > 1 && S0[slots.get(name)] === 0) S0[slots.get(name)] = zeroOf(ty);
  return {
    slots, S0, reducers,
    run(S, X) { for (let k = 0; k < n; k++) steps[k](S, X); },
    fresh() { return S0.map((v) => (isV(v) ? v.slice() : v)); },
  };
}
function constOr(e) { try { return constValue(e); } catch { return 0; } }
function zeroOf(ty) { return DIM[ty] > 1 ? new Array(DIM[ty]).fill(0) : 0; }
function coerceT(v, ty) { const d = DIM[ty] || 1; if (d === 1) return scalar(v); return isV(v) ? v.slice(0, d).concat(Array(Math.max(0, d - v.length)).fill(0)) : new Array(d).fill(v); }
function compileExpr(e, slot, reducers) {
  const C = (x) => compileExpr(x, slot, reducers);
  switch (e.t) {
    case 'num': { const v = e.v; return () => v; }
    case 'id': { const k = slot(e.name); return (S) => S[k]; }
    case 'sw': {
      const f = C(e.a), idx = [...e.sw].map((c) => SW[c]);
      if (idx.length === 1) { const i0 = idx[0]; return (S, X) => { const v = f(S, X); return isV(v) ? v[i0] : v; }; }
      return (S, X) => { const v = f(S, X); return idx.map((i) => (isV(v) ? v[i] : v)); };
    }
    case 'un': { const f = C(e.a); return e.op === '!' ? (S, X) => +!scalar(f(S, X)) : (S, X) => { const v = f(S, X); return isV(v) ? v.map((x) => -x) : -v; }; }
    case 'bin': {
      const a = C(e.a), b = C(e.b);
      switch (e.op) {
        case '+': return (S, X) => { const x = a(S, X), y = b(S, X); return typeof x === 'number' && typeof y === 'number' ? x + y : ADD(x, y); };
        case '-': return (S, X) => { const x = a(S, X), y = b(S, X); return typeof x === 'number' && typeof y === 'number' ? x - y : SUB(x, y); };
        case '*': return (S, X) => { const x = a(S, X), y = b(S, X); return typeof x === 'number' && typeof y === 'number' ? x * y : MUL(x, y); };
        case '/': return (S, X) => { const x = a(S, X), y = b(S, X); return typeof x === 'number' && typeof y === 'number' ? x / y : DIV(x, y); };
        case '%': return (S, X) => MOD(a(S, X), b(S, X));
        case '<': return (S, X) => +(scalar(a(S, X)) < scalar(b(S, X)));
        case '<=': return (S, X) => +(scalar(a(S, X)) <= scalar(b(S, X)));
        case '>': return (S, X) => +(scalar(a(S, X)) > scalar(b(S, X)));
        case '>=': return (S, X) => +(scalar(a(S, X)) >= scalar(b(S, X)));
        case '==': return (S, X) => +(scalar(a(S, X)) === scalar(b(S, X)));
        case '!=': return (S, X) => +(scalar(a(S, X)) !== scalar(b(S, X)));
        case '&&': return (S, X) => +(!!scalar(a(S, X)) && !!scalar(b(S, X)));
        case '||': return (S, X) => +(!!scalar(a(S, X)) || !!scalar(b(S, X)));
      }
      break;
    }
    case 'call': {
      const args = e.args.map(C), n = args.length;
      if (e.name === 'if') { const [c, a, b] = args; return (S, X) => (scalar(c(S, X)) ? a(S, X) : b(S, X)); }
      if (/^vec[234]$/.test(e.name)) {
        const d = +e.name[3];
        return (S, X) => { const out = []; for (let k = 0; k < n; k++) { const v = args[k](S, X); if (isV(v)) out.push(...v); else out.push(v); } while (out.length < d) out.push(out.length && n === 1 ? out[0] : 0); return out.slice(0, d); };
      }
      if (e.name === 'float') return (S, X) => scalar(args[0](S, X));
      if (e.name.startsWith('reduce.')) { const f = args[0]; return (S, X) => scalar(f(S, X)); } // inside a statement: the element's own value
      if (e.name === 'rand' || e.name === 'noise' || e.name === 'sh') {
        const kind = e.name;
        return (S, X) => {
          const v = args.map((f) => scalar(f(S, X)));
          const [min = 0, max = 1, speed = 1, seed = 0] = v;
          const tt = X.t * speed, base = X.seed + seed * 9.13;
          const r = kind === 'sh' ? hash1(base * 31.7 + Math.floor(tt)) : kind === 'noise' ? vnoise2(base * 0.731 + seed * 13.1, tt) : vnoise2(base * 0.0131, tt);
          return min + (max - min) * r;
        };
      }
      const fn = JSLIB[e.name];
      if (!fn) throw new FieldError(`unknown function ${e.name}()`, e.line);
      if (n === 1) { const a0 = args[0]; return (S, X) => fn(a0(S, X)); }
      if (n === 2) { const [a0, a1] = args; return (S, X) => fn(a0(S, X), a1(S, X)); }
      return (S, X) => fn(...args.map((f) => f(S, X)));
    }
  }
  throw new FieldError('cannot compile this expression', e.line);
}

/** Run reducers over a set of element states: sum, mean, rms, min, max. */
export function reduceAll(kind, values) {
  if (!values.length) return 0;
  switch (kind) {
    case 'sum': return values.reduce((a, b) => a + b, 0);
    case 'mean': return values.reduce((a, b) => a + b, 0) / values.length;
    case 'rms': case 'rmsBandLimited': return Math.sqrt(values.reduce((a, b) => a + b * b, 0) / values.length);
    case 'min': return Math.min(...values);
    case 'max': return Math.max(...values);
  }
  return 0;
}

/** Parse + analyse + compile in one step. Returns { info, js?, glsl?, error? } and never throws. */
export function compileField(src, domain) {
  try {
    const stmts = parse(src);
    const info = analyze(stmts, domain);
    if (domain === 'pixel') return { info, glsl: toGLSL(stmts, info) };
    return { info, js: compileJS(stmts, info) };
  } catch (e) {
    return { error: e.message, line: e.line };
  }
}

/** A frame-domain expression (Infinite's `expr` records): "sin(t) * 90" -> (vars) => number. */
export function compileExpression(text, extraNames = []) {
  const src = /(^|\n)\s*out\s*=/.test(text) ? text : `out = ${text}`;
  const stmts = parse(src);
  const types = new Map(Object.entries(DOMAINS.frame.reserved));
  for (const n of extraNames) types.set(n, 'float');
  const info = { domain: 'frame', params: [], states: [], attribs: [], inputs: [], outputs: [], types, locals: [] };
  for (const s of stmts) if (s.t === 'assign' && !types.has(s.name)) types.set(s.name, typeOfExpr(s.e, types, s.line)); else if (s.t === 'assign') typeOfExpr(s.e, types, s.line);
  const js = compileJS(stmts, info);
  const S = js.fresh(), outK = js.slots.get('out'), names = [...types.keys()].map((n) => [n, js.slots.get(n)]);
  return (vars) => {
    for (const [n, k] of names) if (n in vars) S[k] = vars[n];
    js.run(S, { t: vars.t || 0, seed: 0 });
    return scalar(S[outK]);
  };
}
