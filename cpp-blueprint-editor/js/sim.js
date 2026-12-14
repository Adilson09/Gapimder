/* Simulator: runs main() by walking the graphs themselves. It covers the everyday subset
   (numbers, bool, char, std::string, std::vector, functions, recursion, lambdas, loops,
   switch, exceptions, enums); anything else stops with a message naming the node. */
(function (BP) {
  class F { constructor(v) { this.v = v; } }          // a double
  class Ch { constructor(c) { this.c = c; } }         // a char
  class Ref { constructor(get, set) { this.get = get; this.set = set; } }
  class Stop { constructor(text, g, node) { this.text = text; this.g = g; this.node = node; } }
  const num = (x) => (x instanceof F ? x.v : x instanceof Ch ? x.c.charCodeAt(0) : typeof x === 'boolean' ? +x : x);
  const isF = (x) => x instanceof F;
  const truthy = (x) => !!num(x) || (typeof x === 'string');
  const INT = /\b(int|long|short|unsigned|size_t|u?int\d+_t)\b/, FLT = /\b(double|float)\b/;
  const coerce = (ty, v) => {
    ty = ty || '';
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
    if (Array.isArray(v)) throw new Error('cannot print a whole container');
    return String(v);
  }
  function lit(text) {
    const t = String(text).trim().replace(/\\'/g, "'");
    if (/^(true|false)$/.test(t)) return t === 'true';
    if (t === 'nullptr') return null;
    if (/^'(\\.|[^'])'$/.test(t)) return new Ch(JSON.parse('"' + t.slice(1, -1).replace(/"/g, '\\"') + '"'));
    if (/^"/.test(t)) return JSON.parse(t.replace(/\\'/g, "'"));
    const n = t.replace(/'/g, '');
    if (/^-?(0x[\da-f]+|\d+)[uUlL]*$/i.test(n)) return parseInt(n.replace(/[uUlL]+$/, ''), /0x/i.test(n) ? 16 : 10) * (n[0] === '-' && /0x/i.test(n) ? -1 : 1);
    if (/^-?[\d.]+(e[-+]?\d+)?[fFlL]?$/i.test(n)) return new F(parseFloat(n));
    return undefined;
  }

  BP.simulate = function (proj) {
    const T = BP.types, byG = new Map(proj.graphs.map((g) => [g.id, g])), idx = new Map();
    const ix = (g) => { if (!idx.has(g.id)) idx.set(g.id, BP.index(g)); return idx.get(g.id); };
    let out = '', steps = 0, depth = 0;
    const trace = [];
    const stop = (text, g, n) => { throw new Stop(text, g && g.id, n && n.id); };
    const tick = (g, n) => { if (++steps > 2e6) stop('Stopped after 2,000,000 steps: is there an endless loop?', g, n); };
    const name = (n) => BP.titleOf(n);

    // environments
    const mkEnv = (parent) => ({ v: new Map(), t: new Map(), parent });
    const lookup = (env, nm) => { for (let e = env; e; e = e.parent) if (e.v.has(nm)) return e; return null; };
    const globals = mkEnv(null), funcs = new Map();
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
      return new Ref(() => e.v.get(key), (x) => e.v.set(key, coerce(e.t.get(key), x)));
    };
    const define = (env, nm, ty, v) => { env.t.set(nm, ty); env.v.set(nm, v instanceof Ref ? v : coerce(ty, v)); };

    // graph helpers
    const next = (g, n, key) => { const l = ix(g).outL.get(n.id + ':' + key); return l && l[0] ? ix(g).byId.get(l[0].b) : null; };
    const src = (g, n, key) => { const l = ix(g).inL.get(n.id + ':' + key); return l ? [ix(g).byId.get(l.a), l.ap] : null; };
    function input(g, n, key, env) {
      const s = src(g, n, key);
      if (s) return ev(g, s[0], s[1], env);
      const d = n.d && n.d[key];
      if (d == null || d === '') stop(`${name(n)} has nothing on its "${key}" pin`, g, n);
      const v = lit(d);
      if (v !== undefined) return v;
      if (/^[\w:]+$/.test(d.trim())) return /^(std::)?endl$/.test(d.trim()) ? '\n' : getVar(env, d.trim(), g, n);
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
      if (m.t === 'index') {
        const box = lvalue(g, m, 't', env), i = num(input(g, m, 'i0', env)), arr = box.get();
        if (i < 0 || i >= (arr || '').length) stop(`Index ${i} is outside the ${(arr || '').length} elements: undefined behaviour in C++`, g, m);
        if (typeof arr === 'string') return new Ref(() => new Ch(arr[i]), (x) => box.set(arr.slice(0, i) + fmt(x) + arr.slice(i + 1)));
        if (!Array.isArray(arr)) stop('Only arrays, vectors and strings can be indexed here', g, m);
        if (i < 0 || i >= arr.length) stop(`Index ${i} is outside the ${arr.length} elements: undefined behaviour in C++`, g, m);
        return new Ref(() => arr[i], (x) => { arr[i] = x; });
      }
      stop(`The simulator cannot assign through "${name(m)}"`, g, m);
    }
    function arith(op, a, b, g, n) {
      if (typeof a === 'string' || typeof b === 'string') {
        const sa = typeof a === 'string' ? a : fmt(a), sb = typeof b === 'string' ? b : fmt(b);
        if (op === '+') return sa + sb;
        const r = { '==': sa === sb, '!=': sa !== sb, '<': sa < sb, '>': sa > sb, '<=': sa <= sb, '>=': sa >= sb }[op];
        if (r !== undefined) return r;
        stop(`Operator ${op} on text is not simulated`, g, n);
      }
      const fl = isF(a) || isF(b), x = num(a), y = num(b);
      const wrap = (r) => (fl ? new F(r) : r);
      switch (op) {
        case '+': return wrap(x + y);
        case '-': return wrap(x - y);
        case '*': return wrap(fl ? x * y : Math.imul(x, y) === x * y ? x * y : x * y);
        case '/': if (!fl && y === 0) stop('Integer division by zero: undefined behaviour in C++', g, n); return fl ? new F(x / y) : Math.trunc(x / y);
        case '%': if (y === 0) stop('Remainder by zero: undefined behaviour in C++', g, n); return x % y;
        case '<': return x < y; case '>': return x > y; case '<=': return x <= y; case '>=': return x >= y;
        case '==': return x === y; case '!=': return x !== y;
        case '<=>': return x < y ? -1 : x > y ? 1 : 0;
        case '&': return x & y; case '|': return x | y; case '^': return x ^ y; case '<<': return x << y; case '>>': return x >> y;
      }
      stop('Operator ' + op + ' is not simulated', g, n);
    }
    const BUILTIN = { sqrt: (x) => new F(Math.sqrt(num(x))), abs: (x) => (isF(x) ? new F(Math.abs(x.v)) : Math.abs(num(x))), fabs: (x) => new F(Math.abs(num(x))),
      pow: (a, b) => new F(Math.pow(num(a), num(b))), floor: (x) => new F(Math.floor(num(x))), ceil: (x) => new F(Math.ceil(num(x))), round: (x) => new F(Math.round(num(x))),
      sin: (x) => new F(Math.sin(num(x))), cos: (x) => new F(Math.cos(num(x))), exp: (x) => new F(Math.exp(num(x))), log: (x) => new F(Math.log(num(x))),
      max: (a, b) => (num(a) >= num(b) ? a : b), min: (a, b) => (num(b) < num(a) ? b : a), string: (x) => (x === undefined ? '' : typeof x === 'string' ? x : fmt(x)), to_string: (x) => fmt(isF(x) ? new F(x.v) : x).replace(/^(-?\d+)$/, '$1'), size: (x) => x.length };
    function callValue(fv, args, g, n, argRefs) {
      if (fv && fv.closure) return runLambda(fv, args, g, n);
      if (fv && fv.fn) return callFn(fv.fn, args, g, n, argRefs);
      stop('This value cannot be called', g, n);
    }
    function callFn(fname, args, g, n, argRefs) {
      const short = fname.replace(/^(std::|::)/, '').replace(/<.*>$/, '');
      const list = funcs.get(fname) || funcs.get(short) || funcs.get(fname.replace(/^.*::/, ''));
      if (list) {
        const f = list.find((x) => x.params.length === args.length) || list[0];
        const fg = byG.get(f.node.p.graph);
        if (!fg) stop(`${fname}() has no graph to run`, g, n);
        if (++depth > 3000) stop('Recursion too deep (stack overflow)', g, n);
        const env = mkEnv(globals);
        f.params.forEach((q, i) => (q.ref && argRefs && argRefs[i] ? define(env, q.name, q.ty, argRefs[i]) : define(env, q.name, q.ty, args[i] !== undefined ? args[i] : q.def !== undefined ? q.def : 0)));
        const en = BP.rootOf(fg);
        trace.push({ g: fg.id, n: en.id });
        const sig = runChain(fg, en, 'next', env);
        depth--;
        const r = sig && sig.t === 'ret' ? sig.v : undefined;
        return r === undefined ? r : coerce(f.node.p.pre, r);
      }
      if (BUILTIN[short]) return BUILTIN[short](...args);
      stop(`${fname}() is outside what the simulator knows`, g, n);
    }
    function runLambda(c, args, g, n) {
      const lg = byG.get(c.node.p.graph), en = BP.rootOf(lg);
      const env = mkEnv(c.env);
      const ps = String(((/\(([^)]*)\)/.exec(c.node.p.decl || '')) || [0, ''])[1]).split(',').filter((s) => s.trim());
      ps.forEach((q, i) => { const m = /([A-Za-z_]\w*)\s*$/.exec(q.trim()); if (m) define(env, m[1], q.replace(m[1], ''), args[i]); });
      trace.push({ g: lg.id, n: en.id });
      const sig = runChain(lg, en, 'next', env);
      return sig && sig.t === 'ret' ? sig.v : undefined;
    }
    function method(obj, m, args, g, n, box) {
      if (Array.isArray(obj)) {
        switch (m) {
          case 'push_back': case 'emplace_back': obj.push(args[0]); return;
          case 'pop_back': obj.pop(); return;
          case 'size': return obj.length;
          case 'empty': return obj.length === 0;
          case 'back': return obj[obj.length - 1];
          case 'front': return obj[0];
          case 'clear': obj.length = 0; return;
          case 'at': if (num(args[0]) >= obj.length) throw { cpp: 'std::out_of_range' }; return obj[num(args[0])];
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
          if (n.p.op === '!') return !truthy(a);
          if (n.p.op === '-') return isF(a) ? new F(-a.v) : -num(a);
          if (n.p.op === '+') return a;
          if (n.p.op === '~') return ~num(a);
          stop(`Pointers (${n.p.op}) need a real compiler`, g, n);
        }
        case 'incdec': { const r = lvalue(g, n, 'a', env), old = r.get(), nv = isF(old) ? new F(old.v + (n.p.op === '++' ? 1 : -1)) : num(old) + (n.p.op === '++' ? 1 : -1); r.set(nv); return n.p.prefix ? r.get() : old; }
        case 'assign': { const r = lvalue(g, n, 't', env), v = input(g, n, 'v', env); r.set(n.p.op === '=' ? v : arith(n.p.op.slice(0, -1), r.get(), v, g, n)); return r.get(); }
        case 'cond': return truthy(input(g, n, 'c', env)) ? input(g, n, 'a', env) : input(g, n, 'b', env);
        case 'call': {
          const k = +n.p.n || 0, args = [], refs = [];
          for (let i = 0; i < k; i++) { args.push(input(g, n, 'a' + i, env)); const s = src(g, n, 'a' + i); refs.push(s && (s[0].t === 'get' || s[0].t === 'var') ? lvalue(g, n, 'a' + i, env) : null); }
          if (n.p.method) { const box = src(g, n, 't') && ['get', 'var', 'index'].includes(src(g, n, 't')[0].t) ? lvalue(g, n, 't', env) : null; const obj = box ? box.get() : input(g, n, 't', env); return method(obj, n.p.method, args, g, n, box); }
          if (n.p.fn) { const e = lookup(env, n.p.fn); if (e) return callValue(e.v.get(n.p.fn) instanceof Ref ? e.v.get(n.p.fn).get() : e.v.get(n.p.fn), args, g, n); return callFn(n.p.fn, args, g, n, refs); }
          return callValue(input(g, n, 'f', env), args, g, n);
        }
        case 'index': return lvalue(g, n, '', env, n).get();
        case 'cast': { if (/dynamic|reinterpret|const_cast/.test(n.p.kind)) break; return coerce(n.p.type, input(g, n, 'v', env)); }
        case 'typeop': { const sz = { char: 1, bool: 1, short: 2, int: 4, float: 4, long: 8, 'long long': 8, double: 8 }[String(n.p.type || '').trim()]; if (n.p.op === 'sizeof' && sz) return sz; break; }
        case 'initlist': return Array.from({ length: +n.p.n || 0 }, (_, i) => input(g, n, 'a' + i, env));
        case 'construct': { const a = Array.from({ length: +n.p.n || 0 }, (_, i) => input(g, n, 'a' + i, env)); if (/vector|array/.test(n.p.type)) return a; if (/string/.test(n.p.type)) return a.length ? fmt(a[0]) : ''; if (a.length === 1) return coerce(n.p.type, a[0]); break; }
        case 'lambda': return { closure: true, node: n, env };
      }
      stop(`"${name(n)}" is not simulated in the browser; Compile and run the C++ for it`, g, n);
    }
    function initVar(g, n, env) {
      const p = n.p, ty = (p.pre || '') + ' ' + (p.decl || '');
      const isSeq = /vector|array|\[/.test(ty) || /\[/.test(p.decl);
      let v;
      if (p.init === '=') v = input(g, n, 'v', env);
      else if (p.init === '{}' || p.init === '()') {
        const a = Array.from({ length: +p.n || 0 }, (_, i) => input(g, n, 'a' + i, env));
        if (isSeq) v = p.init === '()' && /vector/.test(ty) ? Array(num(a[0] || 0)).fill(a.length > 1 ? a[1] : 0) : a;
        else if (/string/.test(ty)) v = a.length === 2 ? fmt(a[1]).repeat(num(a[0])) : a.length ? fmt(a[0]) : '';
        else v = a.length ? a[0] : 0;
      } else v = isSeq ? (/\[(\d+)\]/.test(p.decl) ? Array(+/\[(\d+)\]/.exec(p.decl)[1]).fill(0) : []) : /string/.test(ty) ? '' : /bool/.test(ty) ? false : /double|float/.test(ty) ? new F(0) : 0;
      if (Array.isArray(v) && isSeq) v = v.slice();
      if (/\[.*,.*\]/.test(p.decl) || /^\[/.test(p.decl)) stop('Structured bindings are not simulated', g, n);
      if (/[*&]/.test(p.decl) || /[*&]\s*$/.test(p.pre)) stop('Pointers and references need a real compiler', g, n);
      define(env, p.name, isSeq ? '' : p.pre, v);
    }
    function caseValue(label, env, g, n) {
      const t = label.replace(/^case\s+/, '').trim(), v = lit(t);
      return v !== undefined ? num(v) : num(getVar(env, t, g, n));
    }
    function runChain(g, from, key, env) {
      let m = next(g, from, key);
      while (m) {
        tick(g, m);
        trace.push({ g: g.id, n: m.id });
        let sig = null;
        switch (m.t) {
          case 'var': initVar(g, m, env); break;
          case 'set': { const r = lvalue(g, m, 't', env), v = input(g, m, 'v', env); if (m.p.op === '=' || !m.p.op) r.set(v); else if (m.p.op === '+=' && typeof r.get() === 'string') r.set(r.get() + fmt(v)); else r.set(arith(m.p.op.slice(0, -1), r.get(), v, g, m)); break; }
          case 'print': { let s = ''; for (let i = 0; i < (+m.p.n || 0); i++) { const v = input(g, m, 'a' + i, env); try { s += fmt(v); } catch (e) { stop(e.message, g, m); } } out += s; break; }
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
          case 'while': for (;;) { const e2 = mkEnv(env); if (!truthy(input(g, m, 'c', e2))) break; const s = runChain(g, m, 'body', e2); if (s) { if (s.t === 'break') break; if (s.t === 'ret' || s.t === 'throw') { sig = s; break; } } } break;
          case 'dowhile': for (;;) { const e2 = mkEnv(env); const s = runChain(g, m, 'body', e2); if (s) { if (s.t === 'break') break; if (s.t === 'ret') { sig = s; break; } } if (!truthy(input(g, m, 'c', env))) break; } break;
          case 'for': {
            const e2 = mkEnv(env); runChain(g, m, 'init', e2);
            const hasC = !!src(g, m, 'c') || (m.d && m.d.c), hasS = !!src(g, m, 's') || (m.d && m.d.s);
            for (;;) { if (hasC && !truthy(input(g, m, 'c', e2))) break; const s = runChain(g, m, 'body', mkEnv(e2)); if (s) { if (s.t === 'break') break; if (s.t === 'ret') { sig = s; break; } } if (hasS) input(g, m, 's', e2); }
            break;
          }
          case 'rangefor': {
            const r = input(g, m, 'r', env), items = typeof r === 'string' ? [...r].map((c) => new Ch(c)) : r;
            if (!Array.isArray(items)) stop('The simulator can loop over arrays, vectors, lists and strings', g, m);
            const nm = String(m.p.names || '').trim(), byRef = /&/.test(m.p.decl) && !/const/.test(m.p.decl);
            for (let i = 0; i < items.length; i++) {
              const e2 = mkEnv(env);
              define(e2, nm, '', byRef && Array.isArray(r) ? new Ref(() => r[i], (x) => { r[i] = x; }) : items[i]);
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
              const hs = BP.util.list(m.p.catches);
              if (!hs.length) throw e;
              const e2 = mkEnv(env), pm = /([A-Za-z_]\w*)\s*$/.exec(hs[0]);
              if (pm && hs[0] !== '...') define(e2, pm[1], '', typeof e.cpp === 'string' ? e.cpp : e.cpp);
              sig = runChain(g, m, 'h0', e2);
            }
            break;
          }
          case 'attr': sig = runChain(g, m, 'stmt', env); break;
          case 'label': case 'static_assert': case 'using': case 'alias': case 'include': case 'define': case 'directive': break;
          default: stop(`"${name(m)}" is not simulated in the browser; Compile and run the C++ for it`, g, m);
        }
        if (sig) return sig;
        m = next(g, m, 'next');
      }
      return null;
    }

    // register declarations
    function scan(g, from, key, prefix) {
      for (let m = next(g, from, key); m; m = next(g, m, 'next')) {
        if (m.t === 'func' && m.p.body === 'graph') {
          const ps = String(m.p.params || '').split(/,(?![^<(]*[>)])/).filter((s) => s.trim() && s.trim() !== 'void').map((q) => {
            const [decl, def] = q.split('='); const mm = /([A-Za-z_]\w*)\s*(\[\])?\s*$/.exec(decl.trim());
            return { name: mm ? mm[1] : '_', ty: decl.replace(mm ? mm[1] : '', ''), ref: /&/.test(decl) && !/&&|const/.test(decl), def: def ? lit(def) : undefined };
          });
          for (const k of [m.p.name, prefix + m.p.name]) { if (!funcs.has(k)) funcs.set(k, []); funcs.get(k).push({ node: m, params: ps }); }
        } else if (m.t === 'namespace') scan(g, m, 'body', prefix + (m.p.name ? m.p.name + '::' : ''));
        else if (m.t === 'linkage' || m.t === 'export') scan(g, m, 'body', prefix);
        else if (m.t === 'template') scan(g, m, 'decl', prefix);
        else if (m.t === 'enum' && m.p.items) {
          let v = -1;
          for (const it of m.p.items.split(',')) { const [a, b] = it.split('='); if (!a.trim()) continue; v = b ? num(lit(b.trim())) : v + 1; for (const k of [a.trim(), m.p.name + '::' + a.trim(), prefix + m.p.name + '::' + a.trim()]) define(globals, k, 'int', v); }
        }
      }
    }
    function initGlobals(g, from, key) {
      for (let m = next(g, from, key); m; m = next(g, m, 'next')) {
        if (m.t === 'var') { try { initVar(g, m, globals); } catch (e) { if (!(e instanceof Stop)) throw e; } }
        else if (m.t === 'namespace' || m.t === 'linkage' || m.t === 'export') initGlobals(g, m, 'body');
      }
    }
    const fileG = byG.get(proj.root), rootN = BP.rootOf(fileG);
    let ret, error = null;
    try {
      scan(fileG, rootN, 'next', '');
      initGlobals(fileG, rootN, 'next');
      if (!funcs.has('main')) stop('There is no main() function to run', fileG, null);
      ret = callFn('main', [], fileG, rootN);
    } catch (e) {
      if (e instanceof Stop) error = { text: e.text, g: e.g, node: e.node };
      else if (e && 'cpp' in e) error = { text: 'terminate called after an uncaught exception: ' + (typeof e.cpp === 'string' ? e.cpp : fmt(e.cpp)), g: e.g && e.g.id, node: e.n && e.n.id };
      else error = { text: 'Simulator error: ' + (e && e.message), g: null, node: null };
    }
    return { out, trace, steps, ret: ret === undefined ? 0 : fmt(ret), error };
  };
})(window.BP = window.BP || {});
