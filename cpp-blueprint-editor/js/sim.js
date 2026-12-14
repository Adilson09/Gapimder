/* Simulator: runs C++ by walking the graphs themselves. It covers the everyday subset (numbers, bool,
   char, std::string, std::vector, std::map, structs and classes with constructors, methods, inheritance and
   operator overloads, functions, recursion, lambdas, loops, switch, exceptions, enums); anything else stops
   with a message naming the node.

   BP.prepare(proj, opts) -> a runner that keeps globals between calls: call('f', [args]) runs one function
   (the Blueprint Canvas uses this every frame), main() runs the program. BP.simulate = prepare(...).main().
   opts.debug records a variable snapshot at each step for the step debugger. */
(function (BP) {
  class F { constructor(v) { this.v = v; } }          // a double
  class Ch { constructor(c) { this.c = c; } }         // a char
  class It { constructor(arr, i) { this.arr = arr; this.i = i; } }   // a vector iterator: begin() + k
  class Exc { constructor(type, msg) { this.type = type; this.msg = msg; } }   // a standard exception object
  const EXC_BASE = { logic_error: 'exception', runtime_error: 'exception', bad_alloc: 'exception', out_of_range: 'logic_error', invalid_argument: 'logic_error', length_error: 'logic_error', domain_error: 'logic_error', overflow_error: 'runtime_error', range_error: 'runtime_error', underflow_error: 'runtime_error' };
  class Ref { constructor(get, set) { this.get = get; this.set = set; } }
  class Stop { constructor(text, g, node) { this.text = text; this.g = g; this.node = node; } }
  class Obj { constructor(cls) { this.cls = cls; this.f = {}; this.t = {}; }
    clone() { const o = new Obj(this.cls); for (const k in this.f) o.f[k] = copyVal(this.f[k]); o.t = this.t; return o; } }
  // a vector remembers its element type (et), so {a, b} pushed into vector<Edge> becomes an Edge
  const withEt = (a, et) => { if (et) Object.defineProperty(a, 'et', { value: et, writable: true }); return a; };
  const elemOf = (ty) => { const m = /(?:vector|array|deque)<(.+)>/.exec(String(ty || '')); return m ? m[1].replace(/,\s*\d+\s*$/, '').trim() : ''; };
  const copyVal = (v) => (v instanceof Obj ? v.clone() : Array.isArray(v) ? withEt(v.map(copyVal), v.et) : v instanceof Map ? Object.assign(new Map([...v].map(([k, x]) => [k, copyVal(x)])), { def: v.def, sorted: v.sorted }) : v);
  const num = (x) => (x instanceof F ? x.v : x instanceof Ch ? x.c.charCodeAt(0) : typeof x === 'boolean' ? +x : x);
  const isF = (x) => x instanceof F;
  const truthy = (x) => (x instanceof Obj || x instanceof Map ? true : !!num(x) || (typeof x === 'string'));
  const INT = /\b(int|long|short|unsigned|size_t|u?int\d+_t)\b/, FLT = /\b(double|float)\b/;
  const coerce = (ty, v) => {
    ty = ty || '';
    if (v instanceof Obj || v instanceof Map || Array.isArray(v)) return v;
    if (/\bbool\b/.test(ty)) return !!num(v);
    if (/\bchar\b/.test(ty) && !/\*|string/.test(ty)) return v instanceof Ch ? v : new Ch(String.fromCharCode(num(v)));
    if (INT.test(ty) && !FLT.test(ty)) return typeof v === 'string' ? v : Math.trunc(num(v));
    if (FLT.test(ty)) return new F(num(v));
    return v;
  };
  function fmt(v) {
    if (v instanceof F) { const x = v.v; if (!isFinite(x)) return isNaN(x) ? 'nan' : x > 0 ? 'inf' : '-inf'; const s = Number(x.toPrecision(6)); return Math.abs(s) >= 1e6 || (s !== 0 && Math.abs(s) < 1e-4) ? s.toExponential().replace(/e([+-])(\d)$/, 'e$10$2') : String(s); }
    if (v instanceof Ch) return v.c;
    if (typeof v === 'boolean') return v ? '1' : '0';
    if (Array.isArray(v) || v instanceof Map) throw new Error('cannot print a whole container');
    if (v instanceof Obj) throw new Error(`cannot print a ${v.cls} without an operator<< for it`);
    if (v === null) return '0';
    return String(v);
  }
  /** Short text for the debugger's variable watch. */
  function show(v, depth = 0) {
    if (v instanceof Ref) return show(v.get(), depth);
    if (v instanceof F || v instanceof Ch || typeof v === 'boolean' || typeof v === 'number') return v instanceof Ch ? `'${v.c}'` : fmt(v);
    if (typeof v === 'string') return JSON.stringify(v.length > 40 ? v.slice(0, 40) + '…' : v);
    if (Array.isArray(v)) return depth > 1 ? '[…]' : '[' + v.slice(0, 8).map((x) => show(x, depth + 1)).join(', ') + (v.length > 8 ? `, … ${v.length}` : '') + ']';
    if (v instanceof Map) return depth > 1 ? '{…}' : '{' + [...v].slice(0, 6).map(([k, x]) => `${show(k, 2)}: ${show(x, depth + 1)}`).join(', ') + (v.size > 6 ? ', …' : '') + '}';
    if (v instanceof Obj) return depth > 1 ? v.cls + '{…}' : v.cls + '{' + Object.keys(v.f).slice(0, 6).map((k) => `${k}: ${show(v.f[k], depth + 1)}`).join(', ') + '}';
    if (v && v.closure) return 'lambda';
    if (v && v.fn) return v.fn + '()';
    return String(v);
  }
  function lit(text) {
    const t = String(text).trim().replace(/\\'/g, "'");
    if (/^(true|false)$/.test(t)) return t === 'true';
    if (t === 'nullptr') return null;
    if (/^'(\\.|[^'])'$/.test(t)) return new Ch(JSON.parse('"' + t.slice(1, -1).replace(/"/g, '\\"') + '"'));
    if (/^"/.test(t)) return JSON.parse(t.replace(/\\'/g, "'"));
    const n = t.replace(/'/g, '');
    if (/^-?0b[01]+[uUlL]*$/i.test(n)) return parseInt(n.replace(/[uUlL]+$/, '').replace(/^(-?)0b/i, '$1'), 2);
    if (/^-?(0x[\da-f]+|\d+)[uUlL]*$/i.test(n)) return parseInt(n.replace(/[uUlL]+$/, ''), /0x/i.test(n) ? 16 : 10) * (n[0] === '-' && /0x/i.test(n) ? -1 : 1);
    if (/^-?[\d.]+(e[-+]?\d+)?[fFlL]?$/i.test(n)) return new F(parseFloat(n));
    return undefined;
  }
  const splitTop = (s) => { const out = []; let d = 0, cur = ''; for (const c of String(s)) { if ('([{<'.includes(c)) d++; if (')]}>'.includes(c)) d--; if (c === ',' && d === 0) { out.push(cur); cur = ''; } else cur += c; } if (cur.trim()) out.push(cur); return out.map((x) => x.trim()); };
  const baseType = (ty) => String(ty || '').replace(/\b(const|constexpr|static|inline|volatile|struct|class|mutable)\b/g, '').replace(/[&*]/g, '').trim();
  const STREAM = { stream: true };

  BP.prepare = function (proj, opts = {}) {
    const byG = new Map(proj.graphs.map((g) => [g.id, g])), idx = new Map();
    const ix = (g) => { if (!idx.has(g.id)) idx.set(g.id, BP.index(g)); return idx.get(g.id); };
    let out = '', steps = 0, depth = 0, maxSteps = opts.maxSteps || 2e6;
    const trace = [];
    const debug = !!opts.debug, MAX_TRACE = opts.maxTrace || 20000;
    const stop = (text, g, n) => { throw new Stop(text, g && g.id, n && n.id); };
    const tick = (g, n) => { if (++steps > maxSteps) stop(`Stopped after ${maxSteps.toLocaleString('en')} steps: is there an endless loop?`, g, n); };
    const name = (n) => BP.titleOf(n);

    // environments; an object's fields form an environment too, so methods see them by name
    const mkEnv = (parent) => ({ v: new Map(), t: new Map(), parent });
    const objEnv = (obj, parent) => ({ v: { has: (k) => k in obj.f || k === 'this', get: (k) => (k === 'this' ? obj : obj.f[k]), set: (k, x) => { obj.f[k] = x; }, keys: () => Object.keys(obj.f) }, t: { get: (k) => obj.t[k], set: () => {} }, parent, obj });
    const lookup = (env, nm) => { for (let e = env; e; e = e.parent) if (e.v.has(nm)) return e; return null; };
    const globals = mkEnv(null), funcs = new Map(), classes = new Map();
    const getVar = (env, nm, g, n) => {
      const e = lookup(env, nm) || lookup(env, nm.replace(/^.*::/, ''));
      if (!e) { if (funcs.has(nm.replace(/^(std::|::)/, '')) || funcs.has(nm)) return { fn: nm }; stop(`"${nm}" is not a variable the simulator knows`, g, n); }
      const v = e.v.get(e.v.has(nm) ? nm : nm.replace(/^.*::/, ''));
      return v instanceof Ref ? v.get() : v;
    };
    const refVar = (env, nm, g, n) => {
      const key = lookup(env, nm) ? nm : nm.replace(/^.*::/, ''); const e = lookup(env, key);
      if (!e) stop(`"${nm}" is not a variable the simulator knows`, g, n);
      const cur = e.v.get(key);
      if (cur instanceof Ref) return cur;
      return new Ref(() => e.v.get(key), (x) => e.v.set(key, coerce(e.t.get(key), copyVal(x))));
    };
    const define = (env, nm, ty, v) => { env.t.set(nm, ty); env.v.set(nm, v instanceof Ref ? v : coerce(ty, copyVal(v))); };
    function snapshot(env) {
      const vars = [], seen = new Set();
      for (let e = env; e && vars.length < 24; e = e.parent) {
        if (e === globals && vars.length > 12) break;
        const keys = e.obj ? Object.keys(e.obj.f) : [...e.v.keys()];
        for (const k of keys) {
          if (seen.has(k) || /::/.test(k)) continue;
          seen.add(k);
          try { vars.push([e.obj ? 'this.' + k : k, show(e.v.get(k))]); } catch { vars.push([k, '?']); }
        }
      }
      return vars;
    }

    // graph helpers
    const next = (g, n, key) => { const l = ix(g).outL.get(n.id + ':' + key); return l && l[0] ? ix(g).byId.get(l[0].b) : null; };
    const src = (g, n, key) => { const l = ix(g).inL.get(n.id + ':' + key); return l ? [ix(g).byId.get(l.a), l.ap] : null; };
    function input(g, n, key, env) {
      const s = src(g, n, key);
      if (s) return ev(g, s[0], s[1], env);
      const d = n.d && n.d[key];
      if (d == null || d === '') stop(`${name(n)} has nothing on its "${key}" pin`, g, n);
      return textValue(d, env, g, n);
    }
    /** A typed-in value: a literal, a name, or a simple "a op b" between those. */
    function textValue(d, env, g, n) {
      const t = String(d).trim(), v = lit(t);
      if (v !== undefined) return v;
      if (/^[\w:]+$/.test(t)) return /^(std::)?endl$/.test(t) ? '\n' : getVar(env, t, g, n);
      const m = /^(.+?)\s*([-+*/%]|==|!=|<=|>=|<|>)\s*([\w.:']+)$/.exec(t);
      if (m && !/[()]/.test(m[1])) return arith(m[2], textValue(m[1], env, g, n), textValue(m[3], env, g, n), g, n);
      const call = /^([A-Za-z_][\w:]*(?:<[^()]*>)?)\s*\((.*)\)$/.exec(t);
      if (call) return callFn(call[1], splitTop(call[2]).map((a) => textValue(a, env, g, n)), g, n);
      stop(`The simulator cannot evaluate the typed text "${d}"; wire nodes instead`, g, n);
    }
    function lvalue(g, n, key, env, self) {
      const s = self ? [self, 'o'] : src(g, n, key);
      if (!s) { const d = (n.d && n.d[key] || '').trim(); if (/^[\w:]+$/.test(d)) return refVar(env, d, g, n); stop(`${name(n)} needs something to assign to`, g, n); }
      const [m, k] = s;
      if (m.t === 'get') return refVar(env, m.p.name, g, m);
      if (m.t === 'var') return refVar(env, m.p.name, g, m);
      if (m.t === 'entry') return refVar(env, m.p.params[+k.slice(1)], g, m);
      if (m.t === 'rangefor') return refVar(env, m.p.names, g, m);
      if (m.t === 'member') {
        const obj = memberBase(g, m, env);
        const nm = m.p.name;
        if (obj instanceof Obj) { if (!(nm in obj.f)) stop(`${obj.cls} has no member "${nm}"`, g, m); return new Ref(() => obj.f[nm], (x) => { obj.f[nm] = coerce(obj.t[nm], copyVal(x)); }); }
        stop(`".${nm}" needs a struct or class object`, g, m);
      }
      if (m.t === 'unary' && m.p.op === '*') return lvalue(g, m, 'a', env);
      if (m.t === 'index') {
        const box = lvalue(g, m, 't', env), arr = box.get(), key0 = input(g, m, 'i0', env);
        if (arr instanceof Map) { const kk = mapKey(key0); return new Ref(() => { if (!arr.has(kk)) arr.set(kk, arr.def()); return arr.get(kk); }, (x) => arr.set(kk, copyVal(x))); }
        const i = num(key0);
        if (i < 0 || i >= (arr || '').length) stop(`Index ${i} is outside the ${(arr || '').length} elements: undefined behaviour in C++`, g, m);
        if (typeof arr === 'string') return new Ref(() => new Ch(arr[i]), (x) => box.set(arr.slice(0, i) + fmt(x) + arr.slice(i + 1)));
        if (!Array.isArray(arr)) stop('Only arrays, vectors, maps and strings can be indexed here', g, m);
        return new Ref(() => arr[i], (x) => { arr[i] = copyVal(x); });
      }
      stop(`The simulator cannot assign through "${name(m)}"`, g, m);
    }
    const mapKey = (k) => (k instanceof F ? k.v : k instanceof Ch ? k.c : k);
    function memberBase(g, m, env) {
      const s = src(g, m, 't');
      if (s && ['get', 'var', 'index', 'member', 'entry', 'rangefor'].includes(s[0].t)) return lvalue(g, m, 't', env).get();
      return input(g, m, 't', env);
    }
    function arith(op, a, b, g, n) {
      if (a === STREAM && op === '<<') { if (b instanceof Obj) operatorCall('<<', a, b, g, n); else if (b !== STREAM) out += typeof b === 'string' ? b : fmt(b); return STREAM; }
      if (a instanceof It) {
        if (b instanceof It && op === '-') return a.i - b.i;
        if (b instanceof It) return { '==': a.i === b.i, '!=': a.i !== b.i, '<': a.i < b.i }[op];
        if (op === '+' || op === '-') return new It(a.arr, a.i + (op === '+' ? 1 : -1) * num(b));
      }
      if (a instanceof Obj || b instanceof Obj) return operatorCall(op, a, b, g, n);
      if (typeof a === 'string' || typeof b === 'string') {
        const sa = typeof a === 'string' ? a : fmt(a), sb = typeof b === 'string' ? b : fmt(b);
        if (op === '+') return sa + sb;
        const r = { '==': sa === sb, '!=': sa !== sb, '<': sa < sb, '>': sa > sb, '<=': sa <= sb, '>=': sa >= sb }[op];
        if (r !== undefined) return r;
        stop(`Operator ${op} on text is not simulated`, g, n);
      }
      if (a === null || b === null) { if (op === '==') return a === b; if (op === '!=') return a !== b; }
      const fl = isF(a) || isF(b), x = num(a), y = num(b);
      const wrap = (r) => (fl ? new F(r) : r);
      switch (op) {
        case '+': return wrap(x + y);
        case '-': return wrap(x - y);
        case '*': return wrap(x * y);
        case '/': if (!fl && y === 0) stop('Integer division by zero: undefined behaviour in C++', g, n); return fl ? new F(x / y) : Math.trunc(x / y);
        case '%': if (y === 0) stop('Remainder by zero: undefined behaviour in C++', g, n); return x % y;
        case '<': return x < y; case '>': return x > y; case '<=': return x <= y; case '>=': return x >= y;
        case '==': return x === y; case '!=': return x !== y;
        case '<=>': return x < y ? -1 : x > y ? 1 : 0;
        case '&': return x & y; case '|': return x | y; case '^': return x ^ y; case '<<': return Math.abs(x) < 2 ** 31 && x * 2 ** y < 2 ** 31 ? x << y : x * 2 ** y; case '>>': return Math.abs(x) < 2 ** 31 ? x >> y : Math.floor(x / 2 ** y);
      }
      stop('Operator ' + op + ' is not simulated', g, n);
    }
    /** a + b on class objects: a member operator+ first, then a free one. */
    function operatorCall(op, a, b, g, n) {
      const nm = 'operator' + op;
      if (a instanceof Obj && findMethod(a.cls, nm, 1)) return callMethod(a, nm, [b], g, n);
      if (funcs.has(nm)) return callFn(nm, [a, b], g, n);
      if (op === '!=' && (findMethod(a.cls, 'operator==', 1) || funcs.has('operator=='))) return !operatorCall('==', a, b, g, n);
      stop(`${a instanceof Obj ? a.cls : b.cls} has no ${nm} for the simulator to call`, g, n);
    }
    const BUILTIN = { sqrt: (x) => new F(Math.sqrt(num(x))), abs: (x) => (isF(x) ? new F(Math.abs(x.v)) : Math.abs(num(x))), fabs: (x) => new F(Math.abs(num(x))),
      pow: (a, b) => new F(Math.pow(num(a), num(b))), floor: (x) => new F(Math.floor(num(x))), ceil: (x) => new F(Math.ceil(num(x))), round: (x) => new F(Math.round(num(x))),
      sin: (x) => new F(Math.sin(num(x))), cos: (x) => new F(Math.cos(num(x))), tan: (x) => new F(Math.tan(num(x))), atan2: (a, b) => new F(Math.atan2(num(a), num(b))), exp: (x) => new F(Math.exp(num(x))), log: (x) => new F(Math.log(num(x))),
      fmod: (a, b) => new F(num(a) % num(b)), hypot: (a, b) => new F(Math.hypot(num(a), num(b))), clamp: (x, lo, hi) => (num(x) < num(lo) ? lo : num(x) > num(hi) ? hi : x), swap: null,
      max: (a, b) => (num(a) >= num(b) ? a : b), min: (a, b) => (num(b) < num(a) ? b : a), string: (x) => (x === undefined ? '' : typeof x === 'string' ? x : fmt(x)), to_string: (x) => fmt(isF(x) ? new F(x.v) : x).replace(/^(-?\d+)$/, '$1'), size: (x) => x.length,
      stoi: (s) => parseInt(s, 10), stod: (s) => new F(parseFloat(s)), rand: () => Math.floor(Math.random() * 2147483647), srand: () => undefined };
    function callValue(fv, args, g, n, argRefs) {
      if (fv && fv.closure) return runLambda(fv, args, g, n);
      if (fv && fv.fn) return callFn(fv.fn, args, g, n, argRefs);
      if (fv instanceof Obj && findMethod(fv.cls, 'operator()', args.length)) return callMethod(fv, 'operator()', args, g, n);
      stop('This value cannot be called', g, n);
    }
    function runGraph(f, args, env, g, n, argRefs) {
      const fg = byG.get(f.node.p.graph);
      if (!fg) stop(`${f.node.p.name}() has no graph to run`, g, n);
      if (++depth > 3000) stop('Recursion too deep (stack overflow)', g, n);
      f.params.forEach((q, i) => (q.ref && argRefs && argRefs[i] ? define(env, q.name, q.ty, argRefs[i]) : define(env, q.name, q.ty, args[i] !== undefined ? args[i] : q.def !== undefined ? q.def : 0)));
      const en = BP.rootOf(fg);
      record(fg, en, env);
      try { const sig = runChain(fg, en, 'next', env); return sig && sig.t === 'ret' ? sig.v : undefined; } finally { depth--; }
    }
    function callFn(fname, args, g, n, argRefs) {
      const short = fname.replace(/^(std::|::)/, '').replace(/<.*>$/, '');
      if (classes.has(short) || classes.has(fname)) return makeObj(classes.has(fname) ? fname : short, args, g, n);
      const list = funcs.get(fname) || funcs.get(short) || funcs.get(fname.replace(/^.*::/, ''));
      if (list) {
        const fits = list.filter((x) => x.params.length >= args.length && x.params.filter((q) => q.def === undefined).length <= args.length);
        const score = (x) => args.reduce((acc, a, i) => { const ty = (x.params[i] || {}).ty || ''; return acc + (isF(a) ? (FLT.test(ty) ? 2 : 0) : typeof a === 'string' ? (/string|char\s*\*/.test(ty) ? 2 : 0) : typeof a === 'number' ? (INT.test(ty) ? 2 : 0) : a instanceof Obj ? (baseType(ty) === a.cls ? 2 : 0) : 1); }, 0) + (x.params.length === args.length ? 1 : 0);
        const f = fits.length ? fits.reduce((b, x) => (score(x) > score(b) ? x : b)) : list[0];
        const r = runGraph(f, args, mkEnv(globals), g, n, argRefs);
        return r === undefined ? r : coerce(f.node.p.pre, r);
      }
      if (short === 'swap' && argRefs && argRefs[0] && argRefs[1]) { const a = argRefs[0].get(); argRefs[0].set(argRefs[1].get()); argRefs[1].set(a); return; }
      if ((short === 'sort' || short === 'reverse' || short === 'stable_sort') && args[0] instanceof It && args[1] instanceof It) {
        const { arr } = args[0], lo = args[0].i, hi = args[1].i, part = arr.slice(lo, hi);
        if (short === 'reverse') part.reverse();
        else {
          const less = args[2] ? (x, y) => truthy(callValue(args[2], [x, y], g, n)) : (x, y) => truthy(arith('<', x, y, g, n));
          part.sort((x, y) => (less(x, y) ? -1 : less(y, x) ? 1 : 0));
        }
        arr.splice(lo, hi - lo, ...part);
        return;
      }
      if (/^vector<.+>$/.test(fname.replace(/^std::/, ''))) return withEt(Array.from({ length: num(args[0] || 0) }, () => copyVal(args.length > 1 ? args[1] : zeroOf(elemOf(fname)))), elemOf(fname));
      if (short === 'exception' || short in EXC_BASE) return new Exc(short, args.length ? fmt(args[0]) : 'std::' + short);
      if (BUILTIN[short]) return BUILTIN[short](...args);
      stop(`${fname}() is outside what the simulator knows`, g, n);
    }
    function runLambda(c, args, g, n) {
      const lg = byG.get(c.node.p.graph), en = BP.rootOf(lg);
      const env = mkEnv(c.env);
      const ps = String(((/\(([^)]*)\)/.exec(c.node.p.decl || '')) || [0, ''])[1]).split(',').filter((s) => s.trim());
      ps.forEach((q, i) => { const m = /([A-Za-z_]\w*)\s*$/.exec(q.trim()); if (m) define(env, m[1], q.replace(m[1], ''), args[i]); });
      record(lg, en, env);
      const sig = runChain(lg, en, 'next', env);
      return sig && sig.t === 'ret' ? sig.v : undefined;
    }

    // ---- classes ----------------------------------------------------------------------------------
    function findMethod(cls, mname, arity) {
      for (let c = classes.get(cls); c; c = classes.get(c.base)) {
        const list = c.methods.get(mname);
        if (list && list.length) return list.find((x) => x.params.length === arity) || list.find((x) => x.params.filter((q) => q.def === undefined).length <= arity) || list[0];
      }
      return null;
    }
    function callMethod(obj, mname, args, g, n, argRefs) {
      const f = findMethod(obj.cls, mname, args.length);
      if (!f) stop(`${obj.cls} has no method ${mname}() the simulator can run`, g, n);
      const r = runGraph(f, args, mkEnv(objEnv(obj, globals)), g, n, argRefs);
      return r === undefined ? r : coerce(f.node.p.pre, r);
    }
    function makeObj(clsName, args, g, n) {
      const cls = classes.get(clsName);
      const obj = new Obj(cls.name);
      const chain = []; for (let c = cls; c; c = classes.get(c.base)) chain.unshift(c);
      for (const c of chain) for (const fd of c.fields) {
        obj.t[fd.name] = fd.node.p.pre;
        const ty = baseType(fd.node.p.pre);
        if (fd.node.p.init && fd.node.p.init !== 'none') { const e = mkEnv(objEnv(obj, globals)); initVar(fd.g, fd.node, e); obj.f[fd.name] = e.v.get(fd.node.p.name); }
        else obj.f[fd.name] = classes.has(ty) ? makeObj(ty, [], g, n) : zeroOf(fd.node.p.pre + ' ' + fd.node.p.decl);
      }
      const ctor = findMethod(cls.name, cls.short, args.length);
      if (ctor && classes.get(cls.name).methods.get(cls.short)) {
        const env = mkEnv(objEnv(obj, globals));
        ctor.params.forEach((q, i) => define(env, q.name, q.ty, args[i] !== undefined ? args[i] : q.def !== undefined ? q.def : 0));
        if (ctor.node.p.inits) for (const part of splitTop(ctor.node.p.inits)) {
          const m = /^([A-Za-z_]\w*)\s*[({](.*)[)}]$/.exec(part);
          if (!m) stop(`Member initializer "${part}" is not simulated`, g, n);
          const vals = splitTop(m[2]).map((a) => textValue(a, env, g, n));
          if (classes.has(m[1]) || classes.has(baseType(m[1]))) { const b = makeObj(m[1], vals, g, n); Object.assign(obj.f, b.f); Object.assign(obj.t, b.t); }
          else obj.f[m[1]] = coerce(obj.t[m[1]], vals.length === 1 ? vals[0] : vals);
        }
        if (ctor.node.p.body === 'graph') runGraph(ctor, args, env, g, n);
      } else if (args.length) {
        const names = chain.flatMap((c) => c.fields.map((f) => f.name));
        args.forEach((a, i) => { if (i < names.length) obj.f[names[i]] = coerce(obj.t[names[i]], copyVal(a)); });
      }
      return obj;
    }
    const zeroOf = (ty) => (/\bvector|array\b/.test(ty) ? withEt([], elemOf(ty)) : /\bmap\b/.test(ty) ? newMap(ty) : /string/.test(ty) ? '' : /bool/.test(ty) ? false : FLT.test(ty) ? new F(0) : 0);
    function newMap(ty) { const m = new Map(); const vt = (/map<[^,]+,\s*(.+)>/.exec(ty) || [0, 'int'])[1]; m.def = () => zeroOf(vt); m.sorted = !/unordered/.test(ty); return m; }

    function method(obj, m, args, g, n, box, argRefs) {
      if (obj instanceof Exc && m === 'what') return obj.msg;
      if (obj instanceof Obj) return callMethod(obj, m, args, g, n, argRefs);
      if (obj instanceof Map) {
        const k = mapKey(args[0]);
        switch (m) {
          case 'size': return obj.size; case 'empty': return obj.size === 0; case 'clear': obj.clear(); return;
          case 'count': case 'contains': return obj.has(k) ? (m === 'count' ? 1 : true) : m === 'count' ? 0 : false;
          case 'erase': return obj.delete(k) ? 1 : 0;
          case 'at': if (!obj.has(k)) throw { cpp: new Exc('out_of_range', 'map::at') }; return obj.get(k);
          case 'insert': case 'emplace': if (args.length === 2 && !obj.has(k)) obj.set(k, args[1]); return;
          case 'insert_or_assign': obj.set(k, args[1]); return;
        }
      }
      if (Array.isArray(obj)) {
        switch (m) {
          case 'push_back': case 'emplace_back': {
            const et = baseType(obj.et || ''), isCls = classes.has(et);
            if (isCls && (m === 'emplace_back' ? !(args[0] instanceof Obj) : Array.isArray(args[0]))) obj.push(makeObj(et, m === 'emplace_back' ? args : args[0], g, n));
            else obj.push(copyVal(m === 'emplace_back' && args.length > 1 ? args : args[0]));
            return;
          }
          case 'pop_back': obj.pop(); return;
          case 'size': return obj.length;
          case 'empty': return obj.length === 0;
          case 'back': return obj[obj.length - 1];
          case 'front': return obj[0];
          case 'clear': obj.length = 0; return;
          case 'resize': { const k = num(args[0]); while (obj.length < k) obj.push(copyVal(args.length > 1 ? args[1] : zeroOf(obj.et || 'int'))); obj.length = k; return; }
          case 'reserve': case 'shrink_to_fit': return;
          case 'at': if (num(args[0]) >= obj.length) throw { cpp: new Exc('out_of_range', 'vector::_M_range_check') }; return obj[num(args[0])];
          case 'begin': return new It(obj, 0);
          case 'end': return new It(obj, obj.length);
          case 'insert': if (args[0] instanceof It) { obj.splice(args[0].i, 0, copyVal(args[1])); return new It(obj, args[0].i); } break;
          case 'erase': if (args[0] instanceof It) { obj.splice(args[0].i, args[1] instanceof It ? args[1].i - args[0].i : 1); return new It(obj, args[0].i); } break;
        }
      }
      if (typeof obj === 'string') {
        switch (m) {
          case 'size': case 'length': return obj.length;
          case 'empty': return obj.length === 0;
          case 'substr': return obj.substr(num(args[0]), args[1] === undefined ? undefined : num(args[1]));
          case 'at': return new Ch(obj[num(args[0])]);
          case 'push_back': case 'append': case '+=': box && box.set(obj + fmt(args[0])); return;
          case 'find': { const i = obj.indexOf(args[0] instanceof Ch ? args[0].c : args[0]); return i < 0 ? -1 : i; }
          case 'c_str': case 'data': return obj;
        }
      }
      stop(`.${m}() is outside what the simulator knows`, g, n);
    }
    function ev(g, n, key, env) {
      tick(g, n);
      switch (n.t) {
        case 'lit': { const v = lit(n.p.v); if (v === undefined) stop(`Cannot read the literal ${n.p.v}`, g, n); return v; }
        case 'get': return /^(std::)?endl$/.test(n.p.name) ? '\n' : getVar(env, n.p.name, g, n);
        case 'var': case 'rangefor': return getVar(env, n.t === 'var' ? n.p.name : n.p.names, g, n);
        case 'entry': return getVar(env, n.p.params[+key.slice(1)], g, n);
        case 'binop':
          if (n.p.op === '&&') return truthy(input(g, n, 'a', env)) && truthy(input(g, n, 'b', env));
          if (n.p.op === '||') return truthy(input(g, n, 'a', env)) || truthy(input(g, n, 'b', env));
          if (n.p.op === ',') { input(g, n, 'a', env); return input(g, n, 'b', env); }
          return arith(n.p.op, input(g, n, 'a', env), input(g, n, 'b', env), g, n);
        case 'unary': {
          const a = input(g, n, 'a', env);
          if (a instanceof Obj && n.p.op === '*') return a; // *this
          if (n.p.op === '!') return !truthy(a);
          if (n.p.op === '-') return a instanceof Obj ? operatorCall('-', a, a, g, n) : isF(a) ? new F(-a.v) : -num(a);
          if (n.p.op === '+') return a;
          if (n.p.op === '~') return ~num(a);
          stop(`Pointers (${n.p.op}) need a real compiler`, g, n);
        }
        case 'incdec': { const r = lvalue(g, n, 'a', env), old = r.get(), nv = isF(old) ? new F(old.v + (n.p.op === '++' ? 1 : -1)) : num(old) + (n.p.op === '++' ? 1 : -1); r.set(nv); return n.p.prefix ? r.get() : old; }
        case 'assign': { const r = lvalue(g, n, 't', env), v = input(g, n, 'v', env); r.set(n.p.op === '=' ? v : arith(n.p.op.slice(0, -1), r.get(), v, g, n)); return r.get(); }
        case 'rawexpr': return textValue(n.p.code, env, g, n);
        case 'cond': return truthy(input(g, n, 'c', env)) ? input(g, n, 'a', env) : input(g, n, 'b', env);
        case 'member': {
          const obj = memberBase(g, n, env), nm = n.p.name;
          if (obj instanceof Obj) { if (!(nm in obj.f)) stop(`${obj.cls} has no member "${nm}"`, g, n); return obj.f[nm]; }
          if (obj && obj.pair) return nm === 'first' ? obj.k : obj.v;
          stop(`".${nm}" needs a struct or class object here`, g, n);
        }
        case 'call': {
          const k = +n.p.n || 0, args = [], refs = [];
          for (let i = 0; i < k; i++) { const s = src(g, n, 'a' + i), r = s && ['get', 'var', 'member', 'index'].includes(s[0].t) ? lvalue(g, n, 'a' + i, env) : null; refs.push(r); args.push(r ? r.get() : input(g, n, 'a' + i, env)); }
          if (n.p.method) { const s = src(g, n, 't'); const box = s && ['get', 'var', 'index', 'member'].includes(s[0].t) ? lvalue(g, n, 't', env) : null; const obj = box ? box.get() : input(g, n, 't', env); return method(obj, n.p.method, args, g, n, box, refs); }
          if (n.p.fn) {
            const e = lookup(env, n.p.fn);
            if (e) return callValue(e.v.get(n.p.fn) instanceof Ref ? e.v.get(n.p.fn).get() : e.v.get(n.p.fn), args, g, n);
            const self = lookup(env, 'this');
            if (self && findMethod(self.v.get('this').cls, n.p.fn, args.length)) return callMethod(self.v.get('this'), n.p.fn, args, g, n, refs);
            return callFn(n.p.fn, args, g, n, refs);
          }
          return callValue(input(g, n, 'f', env), args, g, n);
        }
        case 'index': return lvalue(g, n, '', env, n).get();
        case 'cast': { if (/dynamic|reinterpret|const_cast/.test(n.p.kind)) break; return coerce(n.p.type, input(g, n, 'v', env)); }
        case 'typeop': { const sz = { char: 1, bool: 1, short: 2, int: 4, float: 4, long: 8, 'long long': 8, double: 8 }[String(n.p.type || '').trim()]; if (n.p.op === 'sizeof' && sz) return sz; break; }
        case 'initlist': return Array.from({ length: +n.p.n || 0 }, (_, i) => input(g, n, 'a' + i, env));
        case 'construct': {
          const a = Array.from({ length: +n.p.n || 0 }, (_, i) => input(g, n, 'a' + i, env)), ty = baseType(n.p.type);
          if (classes.has(ty)) return makeObj(ty, a, g, n);
          if (/vector|array/.test(n.p.type)) return withEt(!n.p.brace && /vector/.test(n.p.type) ? Array.from({ length: num(a[0] || 0) }, () => copyVal(a.length > 1 ? a[1] : zeroOf(elemOf(n.p.type)))) : a, elemOf(n.p.type));
          if (/\bmap\b/.test(n.p.type)) return newMap(n.p.type);
          if (/string/.test(n.p.type)) return a.length ? fmt(a[0]) : '';
          if (a.length === 1) return coerce(n.p.type, a[0]);
          if (!a.length) return zeroOf(n.p.type);
          break;
        }
        case 'lambda': return { closure: true, node: n, env };
      }
      stop(`"${name(n)}" is not simulated in the browser; Compile and run the C++ for it`, g, n);
    }
    function initVar(g, n, env) {
      const p = n.p, ty = (p.pre || '') + ' ' + (p.decl || ''), bt = baseType(p.pre);
      const isSeq = /vector|array|\[/.test(ty) || /\[/.test(p.decl), isMap = /\bmap\b|unordered_map/.test(p.pre);
      if (/\[.*,.*\]/.test(p.decl) || /^\[/.test(p.decl)) stop('Structured bindings are not simulated', g, n);
      const isRef = /^&[^&]/.test(String(p.decl).trim()) || /&\s*$/.test(p.pre);
      if (/^\*/.test(String(p.decl).trim()) || /\*\s*$/.test(p.pre)) stop('Pointers need a real compiler', g, n);
      if (isRef && p.init === '=') { const s = src(g, n, 'v'); if (s && ['get', 'var', 'index', 'member'].includes(s[0].t)) { define(env, p.name, p.pre, lvalue(g, n, 'v', env)); return; } }
      let v;
      const args = () => Array.from({ length: +p.n || 0 }, (_, i) => input(g, n, 'a' + i, env));
      if (classes.has(bt) && !isSeq) {
        if (p.init === '=') { v = input(g, n, 'v', env); if (Array.isArray(v)) v = makeObj(bt, v, g, n); }
        else v = makeObj(bt, p.init === '{}' || p.init === '()' ? args() : [], g, n);
      } else if (isMap) v = newMap(p.pre);
      else if (p.init === '=') v = input(g, n, 'v', env);
      else if (p.init === '{}' || p.init === '()') {
        const a = args();
        if (isSeq) v = p.init === '()' && /vector/.test(ty) ? Array.from({ length: num(a[0] || 0) }, () => copyVal(a.length > 1 ? a[1] : zeroOf((/vector<(.+)>/.exec(p.pre) || [0, 'int'])[1]))) : a;
        else if (/string/.test(ty)) v = a.length === 2 ? fmt(a[1]).repeat(num(a[0])) : a.length ? fmt(a[0]) : '';
        else v = a.length ? a[0] : 0;
      } else v = isSeq ? (/\[(\d+)\]/.test(p.decl) ? Array(+/\[(\d+)\]/.exec(p.decl)[1]).fill(0) : []) : zeroOf(ty);
      if (Array.isArray(v) && isSeq) {
        const et = baseType((/(?:vector|array)<([^,>]+)/.exec(p.pre) || [0, ''])[1]);
        v = classes.has(et) ? v.map((x) => (x instanceof Obj ? x.clone() : makeObj(et, Array.isArray(x) ? x : [x], g, n))) : v.slice();
      }
      if (Array.isArray(v) && isSeq && /vector|array|deque/.test(p.pre)) withEt(v, elemOf(p.pre));
      define(env, p.name, isSeq || isMap ? '' : p.pre, v);
    }
    function caseValue(label, env, g, n) {
      const t = label.replace(/^case\s+/, '').trim(), v = lit(t);
      return v !== undefined ? num(v) : num(getVar(env, t, g, n));
    }
    function record(g, m, env) {
      if (trace.length >= MAX_TRACE) return;
      trace.push(debug ? { g: g.id, n: m.id, vars: snapshot(env), out: out.length } : { g: g.id, n: m.id });
    }
    function printValue(v, g, m) {
      if (v instanceof Obj && funcs.has('operator<<')) { callFn('operator<<', [STREAM, v], g, m); return ''; }
      if (v === STREAM) return '';
      try { return fmt(v); } catch (e) { stop(e.message, g, m); }
    }
    function runChain(g, from, key, env) {
      let m = next(g, from, key);
      while (m) {
        tick(g, m);
        record(g, m, env);
        let sig = null;
        switch (m.t) {
          case 'var': initVar(g, m, env); break;
          case 'set': { const r = lvalue(g, m, 't', env), v = input(g, m, 'v', env); if (m.p.op === '=' || !m.p.op) r.set(v); else if (m.p.op === '+=' && typeof r.get() === 'string') r.set(r.get() + fmt(v)); else r.set(arith(m.p.op.slice(0, -1), r.get(), v, g, m)); break; }
          case 'print': {
            const mark = out.length;
            for (let i = 0; i < (+m.p.n || 0); i++) { const s = printValue(input(g, m, "a" + i, env), g, m); out += s; }
            if (/cerr|clog/.test(m.p.stream || '')) out = out.slice(0, mark);
            break;
          }
          case 'eval': input(g, m, 'e', env); break;
          case 'block': sig = runChain(g, m, 'body', mkEnv(env)); break;
          case 'if': {
            const e2 = mkEnv(env);
            if (m.p.hasInit || m.p.condDecl) { runChain(g, m, 'init', e2); }
            if (m.p.condText) stop('The condition is C++ text the simulator cannot read', g, m);
            const c = m.p.condDecl ? getVar(e2, ix(g).byId.get((ix(g).outL.get(m.id + ':init') || [{}])[0].b).p.name, g, m) : m.p.mode === 'constexpr' || !/consteval/.test(m.p.mode || '') ? input(g, m, 'c', e2) : false;
            sig = runChain(g, m, truthy(c) ? 'true' : 'false', mkEnv(e2));
            break;
          }
          case 'switch': {
            const e2 = mkEnv(env); if (m.p.hasInit) runChain(g, m, 'init', e2);
            const v = num(input(g, m, 'c', e2)), labels = BP.util.list(m.p.cases);
            let start = labels.findIndex((l) => l !== 'default' && caseValue(l, e2, g, m) === v);
            if (start < 0) start = labels.indexOf('default');
            if (start >= 0) for (let i = start; i < labels.length; i++) { const s = runChain(g, m, 'c' + i, e2); if (s) { if (s.t !== 'break') sig = s; break; } }
            break;
          }
          case 'while': for (;;) { tick(g, m); const e2 = mkEnv(env); if (!truthy(input(g, m, 'c', e2))) break; const s = runChain(g, m, 'body', e2); if (s) { if (s.t === 'break') break; if (s.t === 'ret') { sig = s; break; } } } break;
          case 'dowhile': for (;;) { tick(g, m); const e2 = mkEnv(env); const s = runChain(g, m, 'body', e2); if (s) { if (s.t === 'break') break; if (s.t === 'ret') { sig = s; break; } } if (!truthy(input(g, m, 'c', env))) break; } break;
          case 'for': {
            const e2 = mkEnv(env); runChain(g, m, 'init', e2);
            const hasC = !!src(g, m, 'c') || (m.d && m.d.c), hasS = !!src(g, m, 's') || (m.d && m.d.s);
            for (;;) { tick(g, m); if (hasC && !truthy(input(g, m, 'c', e2))) break; const s = runChain(g, m, 'body', mkEnv(e2)); if (s) { if (s.t === 'break') break; if (s.t === 'ret') { sig = s; break; } } if (hasS) input(g, m, 's', e2); }
            break;
          }
          case 'rangefor': {
            const r = input(g, m, 'r', env);
            const nm = String(m.p.names || '').trim(), byRef = /&/.test(m.p.decl) && !/const/.test(m.p.decl);
            const pairNames = /\[/.test(m.p.decl || '') ? /^\[?\s*(\w+)\s*,\s*(\w+)\s*\]?$/.exec(nm) : null;
            let items;
            if (r instanceof Map) { items = [...r].map(([k, v]) => ({ pair: true, k, v })); if (r.sorted) items.sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0)); }
            else items = typeof r === 'string' ? [...r].map((c) => new Ch(c)) : r;
            if (!Array.isArray(items)) stop('The simulator can loop over arrays, vectors, maps and strings', g, m);
            for (let i = 0; i < items.length; i++) {
              const e2 = mkEnv(env);
              if (pairNames && items[i] && items[i].pair) {
                const it = items[i];
                define(e2, pairNames[1], '', it.k);
                define(e2, pairNames[2], '', byRef ? new Ref(() => r.get(it.k), (x) => r.set(it.k, x)) : it.v);
                e2.v.set(nm, it);
              } else define(e2, nm, '', byRef && Array.isArray(r) ? new Ref(() => r[i], (x) => { r[i] = x; }) : items[i]);
              const s = runChain(g, m, 'body', e2); if (s) { if (s.t === 'break') break; if (s.t === 'ret') { sig = s; break; } }
            }
            break;
          }
          case 'ret': if (/^co_/.test(m.p.kw)) stop('Coroutines need a real compiler', g, m); return { t: 'ret', v: m.p.hasValue ? input(g, m, 'v', env) : undefined };
          case 'break': return { t: 'break' };
          case 'continue': return { t: 'continue' };
          case 'throw': throw { cpp: m.p.hasValue ? input(g, m, 'v', env) : 'rethrow', g, n: m };
          case 'try': {
            try { sig = runChain(g, m, 'try', mkEnv(env)); }
            catch (e) {
              if (e instanceof Stop || !('cpp' in e)) throw e;
              const hs = BP.util.list(m.p.catches), x = e.cpp;
              const isa = (ty, want) => { for (let t = ty; t; t = EXC_BASE[t] || (classes.get(t) || {}).base) if (t === want) return true; return false; };
              // "const std::exception& e" -> type exception, name e; "int" -> type int, no name
              const parse = (h) => { const tk = h.replace(/[&*]/g, ' ').trim().split(/\s+/).filter((t) => t !== 'const' && t !== 'volatile'); return tk.length >= 2 ? { ty: tk.slice(0, -1).join(' ').replace(/^std::/, ''), name: tk[tk.length - 1] } : { ty: (tk[0] || '').replace(/^std::/, ''), name: '' }; };
              const hi = hs.findIndex((h) => {
                if (h.trim() === '...') return true;
                const { ty } = parse(h);
                if (x instanceof Exc) return isa(x.type, ty);
                if (x instanceof Obj) return isa(x.cls, ty);
                if (typeof x === 'string') return /string|char/.test(ty);
                if (isF(x)) return FLT.test(ty);
                return INT.test(ty) || ty === 'char';
              });
              if (hi < 0) throw e;
              const e2 = mkEnv(env), hn = hs[hi].trim() === '...' ? '' : parse(hs[hi]).name;
              if (hn) define(e2, hn, '', x);
              sig = runChain(g, m, 'h' + hi, e2);
            }
            break;
          }
          case 'attr': sig = runChain(g, m, 'stmt', env); break;
          case 'label': case 'static_assert': case 'using': case 'alias': case 'include': case 'define': case 'directive': case 'class': case 'enum': case 'access': break;
          default: stop(`"${name(m)}" is not simulated in the browser; Compile and run the C++ for it`, g, m);
        }
        if (sig) return sig;
        m = next(g, m, 'next');
      }
      return null;
    }

    // ---- declarations -------------------------------------------------------------------------------
    const paramsOf = (s) => String(s || '').split(/,(?![^<(]*[>)])/).filter((x) => x.trim() && x.trim() !== 'void').map((q) => {
      const [decl, def] = q.split('='); const mm = /([A-Za-z_]\w*)\s*(\[\])?\s*$/.exec(decl.trim());
      return { name: mm ? mm[1] : '_', ty: decl.replace(mm ? mm[1] : '', ''), ref: /&/.test(decl) && !/&&|const/.test(decl), def: def ? lit(def) : undefined };
    });
    function addFn(k, m) { if (!funcs.has(k)) funcs.set(k, []); funcs.get(k).push({ node: m, params: paramsOf(m.p.params) }); }
    function scanClass(g, m, prefix) {
      const short = String(m.p.name || '').replace(/<.*/, ''), full = prefix + short;
      const base = (/(?:public|private|protected)?\s*([\w:]+)/.exec(String(m.p.bases || '').split(',')[0] || '') || [])[1] || null;
      const cls = { name: full, short, base: base ? (classes.has(prefix + base) ? prefix + base : base) : null, fields: [], methods: new Map() };
      classes.set(full, cls); if (full !== short && !classes.has(short)) classes.set(short, cls);
      const walk = (from, key) => {
        for (let x = next(g, from, key); x; x = next(g, x, 'next')) {
          if (x.t === 'var') { if (/\bstatic\b/.test(x.p.pre)) { try { initVar(g, x, globals); globals.v.set(full + '::' + x.p.name, globals.v.get(x.p.name)); } catch (e) { if (!(e instanceof Stop)) throw e; } } else cls.fields.push({ name: x.p.name, node: x, g }); }
          else if (x.t === 'func') { const nm = x.p.name.replace(/^~/, '~'); if (!cls.methods.has(nm)) cls.methods.set(nm, []); if (x.p.body === 'graph') cls.methods.get(nm).push({ node: x, params: paramsOf(x.p.params) }); }
          else if (x.t === 'template') walk(x, 'decl');
          else if (x.t === 'class') scanClass(g, x, full + '::');
          else if (x.t === 'enum') scanEnum(x, full + '::');
        }
      };
      walk(m, 'body');
    }
    function scanEnum(m, prefix) {
      if (!m.p.items) return;
      let v = -1;
      for (const it of m.p.items.split(',')) { const [a, b] = it.split('='); if (!a.trim()) continue; v = b ? num(lit(b.trim())) : v + 1; for (const k of [a.trim(), m.p.name + '::' + a.trim(), prefix + m.p.name + '::' + a.trim()]) define(globals, k, 'int', v); }
    }
    function scan(g, from, key, prefix) {
      for (let m = next(g, from, key); m; m = next(g, m, 'next')) {
        if (m.t === 'func' && m.p.body === 'graph') {
          const q = /^(.*)::(~?[\w]+|operator\W+)$/.exec(m.p.name);
          const owner = q && (classes.get(prefix + q[1]) || classes.get(q[1]));
          if (owner) { const nm = q[2]; if (!owner.methods.has(nm)) owner.methods.set(nm, []); owner.methods.get(nm).push({ node: m, params: paramsOf(m.p.params) }); continue; }
          for (const k of new Set([m.p.name, prefix + m.p.name])) addFn(k, m);
        } else if (m.t === 'class' && !m.p.fwd) scanClass(g, m, prefix);
        else if (m.t === 'namespace') scan(g, m, 'body', prefix + (m.p.name ? m.p.name + '::' : ''));
        else if (m.t === 'linkage' || m.t === 'export') scan(g, m, 'body', prefix);
        else if (m.t === 'template') scan(g, m, 'decl', prefix);
        else if (m.t === 'enum') scanEnum(m, prefix);
      }
    }
    function initGlobals(g, from, key) {
      for (let m = next(g, from, key); m; m = next(g, m, 'next')) {
        if (m.t === 'var') { try { initVar(g, m, globals); } catch (e) { if (!(e instanceof Stop)) throw e; } }
        else if (m.t === 'namespace' || m.t === 'linkage' || m.t === 'export') initGlobals(g, m, 'body');
      }
    }
    const errorOf = (e) => {
      if (e instanceof Stop) return { text: e.text, g: e.g, node: e.node };
      if (e && typeof e === 'object' && 'cpp' in e) return { text: 'terminate called after an uncaught exception: ' + (e.cpp instanceof Obj ? e.cpp.cls : typeof e.cpp === 'string' ? e.cpp : fmt(e.cpp)), g: e.g && e.g.id, node: e.n && e.n.id };
      return { text: 'Simulator error: ' + (e && e.message), g: null, node: null };
    };
    const toJS = (v) => (v === undefined ? undefined : v instanceof F || v instanceof Ch || typeof v === 'boolean' ? num(v) : v instanceof Obj || Array.isArray(v) ? show(v) : v);

    const fileG = byG.get(proj.root), rootN = BP.rootOf(fileG);
    let setupError = null;
    try { scan(fileG, rootN, 'next', ''); initGlobals(fileG, rootN, 'next'); } catch (e) { setupError = errorOf(e); }
    const fresh = () => { steps = 0; depth = 0; out = ''; trace.length = 0; };

    return {
      /** Names of the functions the program defines (for picking an entry point). */
      functions: () => [...funcs.keys()].filter((k) => !/::/.test(k) || true),
      has: (fname) => funcs.has(fname),
      globals: () => snapshot(globals),
      /** Call one function with JS numbers or strings. Globals keep their values between calls. */
      call(fname, args = [], o = {}) {
        fresh(); maxSteps = o.maxSteps || opts.maxSteps || 2e6;
        if (setupError) return { error: setupError, out, steps };
        if (!funcs.has(fname)) return { error: { text: `There is no function ${fname}() to call`, g: null, node: null }, out, steps };
        try { const r = callFn(fname, args, fileG, rootN); return { ret: toJS(r), out, steps, trace }; } catch (e) { return { error: errorOf(e), out, steps, trace }; }
      },
      main() {
        fresh();
        let ret, error = setupError;
        if (!error) try {
          if (!funcs.has('main')) stop('There is no main() function to run', fileG, null);
          ret = callFn('main', [], fileG, rootN);
        } catch (e) { error = errorOf(e); }
        return { out, trace, steps, ret: ret === undefined ? 0 : fmt(ret), error };
      },
    };
  };

  BP.simulate = function (proj, opts) { return BP.prepare(proj, opts).main(); };
})(window.BP = window.BP || {});
