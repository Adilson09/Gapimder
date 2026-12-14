/* Node library: every node type of the C++ blueprint system.
   A node type says which pins it has (from its properties), how it looks,
   and how it compiles back to C++. Chain nodes run in order along white exec
   wires; pure nodes compute a value along coloured data wires. */
(function (BP) {
  const T = {};
  BP.types = T;

  // ---- helpers -------------------------------------------------------------
  const pin = (k, label, ty) => ({ k, label: label == null ? k : label, ty: ty || 'any' });
  const xo = (k, label) => ({ k, label: label == null ? k : label });
  const nArgs = (n, pre, lab) => Array.from({ length: Math.max(0, +n || 0) }, (_, i) => pin(pre + i, lab ? lab(i) : '', 'any'));
  const list = (s) => (Array.isArray(s) ? s : String(s || '').split('\n')).filter((x) => x !== '');
  const sp = (...a) => a.filter((x) => x != null && String(x).trim() !== '').join(' ');
  BP.util = { pin, xo, list, sp };

  // Precedence: higher binds tighter. Children with lower precedence get parentheses.
  const PREC = { ',': 1, '=': 2, '+=': 2, '-=': 2, '*=': 2, '/=': 2, '%=': 2, '<<=': 2, '>>=': 2, '&=': 2, '|=': 2, '^=': 2,
    '||': 3, '&&': 4, '|': 5, '^': 6, '&': 7, '==': 8, '!=': 8, '<': 9, '>': 9, '<=': 9, '>=': 9, '<=>': 10,
    '<<': 11, '>>': 11, '+': 12, '-': 12, '*': 13, '/': 13, '%': 13, '.*': 14, '->*': 14 };
  BP.PREC = PREC;
  const BOOLOPS = new Set(['==', '!=', '<', '>', '<=', '>=', '&&', '||']);
  const OPNAME = { '+': 'Add', '-': 'Subtract', '*': 'Multiply', '/': 'Divide', '%': 'Remainder', '==': 'Equal', '!=': 'Not equal',
    '<': 'Less', '>': 'Greater', '<=': 'Less or equal', '>=': 'Greater or equal', '<=>': 'Three-way <=>', '&&': 'AND', '||': 'OR',
    '&': 'Bitwise AND', '|': 'Bitwise OR', '^': 'Bitwise XOR', '<<': 'Shift left', '>>': 'Shift right', ',': 'Comma (then)' };

  function def(key, o) { T[key] = Object.assign({ key, kind: 'chain', props: [], pins: () => ({}) }, o); }

  // Full pin set for a node: chain nodes get exec in + 'next'; roots only 'next'.
  BP.pinsOf = function (n) {
    const ty = T[n.t];
    const r = Object.assign({ ins: [], outs: [], xouts: [] }, ty.pins(n.p || {}));
    r.xin = ty.kind === 'chain';
    if (ty.kind === 'chain' || ty.kind === 'root') r.xouts = r.xouts.concat([xo('next', ty.nextLabel || '')]);
    return r;
  };

  const P = (k, label, type, opts) => ({ k, label, type: type || 'text', opts });

  // ---- roots -----------------------------------------------------------------
  def('file', { kind: 'root', cat: 'root', title: () => 'Translation unit', sub: () => 'declarations in order',
    emit: () => [] });
  def('entry', { kind: 'root', cat: 'root', title: (p) => p.name || 'Function', sub: (p) => p.sig || '',
    props: [], pins: (p) => ({ outs: (p.params || []).map((q, i) => pin('p' + i, q, 'any')) }),
    out: (n, k) => ({ c: (n.p.params || [])[+k.slice(1)] || 'arg', p: 17 }) });

  // ---- preprocessor & program structure ----------------------------------------
  def('include', { cat: 'pp', title: (p) => '#include ' + (p.path || ''), props: [P('path', 'Header')],
    emit: (n) => ['#include ' + n.p.path] });
  def('define', { cat: 'pp', title: (p) => '#define ' + p.name + (p.params != null ? '(' + p.params + ')' : ''), sub: (p) => p.value,
    props: [P('name', 'Name'), P('params', 'Parameters (empty for an object-like macro)'), P('value', 'Replacement', 'code')],
    emit: (n) => [sp('#define ' + n.p.name + (n.p.params != null && n.p.params !== '' ? '(' + n.p.params + ')' : ''), n.p.value || '').replace(/\n/g, ' \\\n')] });
  def('ppif', { cat: 'pp', title: (p) => sp(p.kw, p.cond), props: [P('kw', 'Directive', 'select', ['#if', '#ifdef', '#ifndef']), P('cond', 'Condition')],
    pins: () => ({ xouts: [xo('then', 'Then'), xo('else', 'Else')] }),
    emit: (n, E) => { const a = E.chain('then'), b = E.chain('else'); return [sp(n.p.kw, n.p.cond), ...a, ...(b.length ? ['#else', ...b] : []), '#endif']; } });
  def('directive', { cat: 'pp', title: (p) => (p.text || '#').split(/\s/)[0], sub: (p) => p.text, props: [P('text', 'Directive', 'code')],
    emit: (n) => list(n.p.text) });
  def('module', { cat: 'decl', title: (p) => sp(p.kw, p.name), props: [P('kw', 'Kind', 'select', ['export module', 'module', 'import', 'export import', 'module;', 'module :private;']), P('name', 'Name')],
    emit: (n) => [/;$/.test(n.p.kw) ? n.p.kw : sp(n.p.kw, n.p.name) + ';'] });
  def('using', { cat: 'decl', title: (p) => 'using ' + p.what, props: [P('what', 'What (namespace std, std::cout …)')],
    emit: (n) => ['using ' + n.p.what + ';'] });
  def('alias', { cat: 'decl', title: (p) => (p.kw === 'typedef' ? 'typedef' : p.kw === 'namespace' ? 'namespace ' + p.name : 'using ' + p.name), sub: (p) => p.type,
    props: [P('kw', 'Form', 'select', ['using', 'typedef', 'namespace']), P('name', 'Name'), P('type', 'Type (or the whole typedef)', 'code')],
    emit: (n) => [n.p.kw === 'typedef' ? 'typedef ' + n.p.type + ';' : n.p.kw === 'namespace' ? 'namespace ' + n.p.name + ' = ' + n.p.type + ';' : sp(n.p.attrs, 'using ' + n.p.name) + ' = ' + n.p.type + ';'] });
  def('namespace', { cat: 'decl', title: (p) => 'namespace ' + (p.name || '(anonymous)'), props: [P('name', 'Name'), P('pre', 'Before (inline, export)')],
    pins: () => ({ xouts: [xo('body', 'Members')] }),
    emit: (n, E) => [sp(n.p.pre, 'namespace', n.p.name) + ' {', ...E.chain('body'), '}' + (n.p.name ? '  // namespace ' + n.p.name : '')] });
  def('linkage', { cat: 'decl', title: (p) => 'extern ' + p.lang, props: [P('lang', 'Language')],
    pins: () => ({ xouts: [xo('body', 'Declarations')] }),
    emit: (n, E) => ['extern ' + n.p.lang + ' {', ...E.chain('body'), '}'] });
  def('export', { cat: 'decl', title: () => 'export', pins: () => ({ xouts: [xo('body', 'Exported')] }),
    emit: (n, E) => { if (E.chainNodes('body').length === 1) { const b = E.flat('body'); return ['export ' + b[0], ...b.slice(1)]; } return ['export {', ...E.chain('body'), '}']; } });

  // ---- classes ------------------------------------------------------------------
  def('class', { cat: 'class', title: (p) => sp(p.key, p.name), sub: (p) => sp(p.final ? 'final' : '', p.bases ? ': ' + p.bases : ''),
    props: [P('key', 'Kind', 'select', ['class', 'struct', 'union']), P('name', 'Name'), P('attrs', 'Attributes'), P('final', 'final', 'bool'), P('bases', 'Base classes (public B, …)'), P('decl', 'Declarators after the body'), P('fwd', 'Forward declaration only', 'bool')],
    pins: () => ({ xouts: [xo('body', 'Members')] }),
    emit: (n, E) => (n.p.fwd ? [sp(n.p.key, n.p.attrs, n.p.name) + ';'] : [sp(n.p.key, n.p.attrs, n.p.name, n.p.final ? 'final' : '', n.p.bases ? ': ' + n.p.bases : '') + ' {', ...E.chain('body'), '}' + (n.p.decl ? ' ' + n.p.decl : '') + ';']) });
  def('access', { cat: 'class', title: (p) => p.level + ':', props: [P('level', 'Access', 'select', ['public', 'protected', 'private'])],
    emit: (n) => ['\b' + n.p.level + ':'] });
  def('friend', { cat: 'class', title: () => 'friend', sub: (p) => p.text, props: [P('text', 'Declaration', 'code')],
    emit: (n) => list('friend ' + n.p.text) });
  def('enum', { cat: 'class', title: (p) => sp(p.kw, p.name), sub: (p) => p.items,
    props: [P('kw', 'Kind', 'select', ['enum', 'enum class', 'enum struct']), P('name', 'Name'), P('base', 'Underlying type'), P('items', 'Enumerators', 'code')],
    emit: (n) => [sp(n.p.kw, n.p.name) + (n.p.base ? ' : ' + n.p.base : '') + (n.p.items == null ? ';' : ' { ' + n.p.items + ' };')] });

  // ---- functions ---------------------------------------------------------------------
  def('func', { cat: 'fn', title: (p) => p.name, sub: (p) => sp(p.pre, '(' + (p.params || '') + ')', p.post),
    props: [P('pre', 'Specifiers and return type'), P('name', 'Name'), P('params', 'Parameters', 'code'), P('post', 'After parameters (const, noexcept, override, -> R)'),
      P('inits', 'Member initializers'), P('body', 'Body', 'select', ['graph', 'default', 'delete', 'pure', 'none'])],
    emit: (n, E) => {
      const p = n.p, tight = (a, b) => (!a ? b : !b ? a : a + (/[(*&]$/.test(a) || /^[)]/.test(b) ? '' : ' ') + b);
      const head = tight(tight(p.pre, p.name + '(' + (p.params || '') + ')'), p.post) + (p.inits ? ' : ' + p.inits : '');
      if (p.body === 'graph') return [head + ' {', ...E.ind(E.graph(p.graph)), '}'];
      return [head + ({ default: ' = default;', delete: ' = delete;', pure: ' = 0;' }[p.body] || ';')];
    } });
  def('template', { cat: 'tmpl', title: (p) => 'template <' + (p.params || '') + '>', sub: (p) => (p.requires ? 'requires ' + p.requires : ''),
    props: [P('params', 'Template parameters', 'code'), P('requires', 'requires clause')], pins: () => ({ xouts: [xo('decl', 'Declaration')] }),
    emit: (n, E) => ['template <' + (n.p.params || '') + '>' + (n.p.requires ? ' requires ' + n.p.requires : ''), ...E.flat('decl')] });
  def('concept', { cat: 'tmpl', title: (p) => 'concept ' + p.name, props: [P('name', 'Name')], pins: () => ({ ins: [pin('c', 'Constraint', 'bool')] }),
    emit: (n, E) => ['concept ' + n.p.name + ' = ' + E.x('c', 2) + ';'] });
  def('static_assert', { cat: 'err', title: () => 'static_assert', sub: (p) => p.msg, props: [P('msg', 'Message')], pins: () => ({ ins: [pin('c', 'Condition', 'bool')] }),
    emit: (n, E) => ['static_assert(' + E.x('c', 2) + (n.p.msg ? ', ' + n.p.msg : '') + ');'] });

  // ---- variables -------------------------------------------------------------
  const varIns = (p) => (p.init === '=' ? [pin('v', 'Value')] : p.init === '{}' || p.init === '()' ? nArgs(p.n, 'a', (i) => 'arg ' + (i + 1)) : []);
  def('var', { cat: 'var', title: (p) => p.name || p.decl, sub: (p) => sp(p.pre, p.decl !== p.name ? p.decl : ''),
    props: [P('pre', 'Specifiers and type'), P('decl', 'Declarator (*p, a[3], &r …)'), P('name', 'Name'), P('init', 'Initialisation', 'select', ['none', '=', '{}', '()']), P('n', 'Arguments', 'int'), P('bits', 'Bit-field width')],
    pins: (p) => ({ ins: varIns(p), outs: [pin('o', '', BP.tyOf(p.pre))] }),
    out: (n) => ({ c: n.p.name || 'var', p: 17 }),
    emit: (n, E) => [BP.varText(n, E) + ';'] });
  // "int* p" keeps the star on the type, "int *p" keeps it on the name, as written
  BP.joinDecl = (pre, decl) => { decl = String(decl || ''); const m = /^([*&]+)(\s+)/.exec(decl); return m && pre ? pre + m[1] + ' ' + decl.slice(m[0].length) : sp(pre, decl); };
  BP.varText = (n, E) => {
    const p = n.p, args = () => Array.from({ length: +p.n || 0 }, (_, i) => E.x('a' + i, 2)).join(', ');
    return BP.joinDecl(p.pre, p.decl) + (p.bits ? ' : ' + p.bits : '') + (p.init === '=' ? ' = ' + E.x('v', 2) : p.init === '{}' ? '{' + args() + '}' : p.init === '()' ? '(' + args() + ')' : '');
  };

  // ---- statements ----------------------------------------------------------------
  def('raw', { cat: 'raw', title: () => 'C++ code', sub: (p) => p.why || '', props: [P('code', 'Code', 'code')], emit: (n) => list(n.p.code) });
  def('block', { cat: 'flow', title: () => 'Block { }', pins: () => ({ xouts: [xo('body', 'Body')] }), emit: (n, E) => ['{', ...E.chain('body'), '}'] });
  def('eval', { cat: 'call', title: () => 'Evaluate', pins: () => ({ ins: [pin('e', 'Expression')] }), emit: (n, E) => [E.x('e', 0) + ';'] });
  def('set', { cat: 'var', title: (p) => 'Set' + (p.op && p.op !== '=' ? ' ' + p.op : ''), props: [P('op', 'Operator', 'select', ['=', '+=', '-=', '*=', '/=', '%=', '<<=', '>>=', '&=', '|=', '^='])],
    pins: () => ({ ins: [pin('t', 'Target'), pin('v', 'Value')] }), emit: (n, E) => [E.x('t', 3) + ' ' + (n.p.op || '=') + ' ' + E.x('v', 2) + ';'] });
  def('print', { cat: 'call', title: (p) => 'Print to ' + (p.stream || 'std::cout'), props: [P('stream', 'Stream'), P('n', 'Values', 'int')],
    pins: (p) => ({ ins: nArgs(p.n, 'a') }),
    emit: (n, E) => [[n.p.stream || 'std::cout', ...Array.from({ length: +n.p.n || 0 }, (_, i) => E.x('a' + i, 12))].join(' << ') + ';'] });

  // a condition is a value, a declaration node on the Init pin (if (auto* p = f())), or text
  const condIn = (p) => (p.condText || p.condDecl ? [] : [pin('c', 'Condition', 'bool')]);
  const condOf = (n, E) => (n.p.condDecl ? initOf(E).trim().replace(/;((?:\u0003[^\u0004]*\u0004)*)$/, '$1') : n.p.condText ? n.p.condText : E.x('c', 0));
  const initPin = (p) => (p.hasInit || p.condDecl ? [xo('init', p.condDecl ? 'Declare' : 'Init')] : []);
  const initOf = (E) => { const l = E.flat('init'); return l.length ? l.map((x) => x.trim()).join(' ') + ' ' : ''; };
  def('if', { cat: 'flow', title: (p) => (p.mode ? 'if ' + p.mode : 'Branch'), props: [P('mode', 'Kind', 'select', ['', 'constexpr', '!consteval', 'consteval']), P('condText', 'Condition as declaration'), P('hasInit', 'Initializer', 'bool')],
    pins: (p) => ({ ins: /consteval/.test(p.mode || '') ? [] : condIn(p), xouts: [...initPin(p), xo('true', 'True'), xo('false', 'False')] }),
    emit: (n, E) => {
      const head = /consteval/.test(n.p.mode || '') ? 'if ' + n.p.mode : 'if ' + (n.p.mode ? n.p.mode + ' ' : '') + '(' + (n.p.hasInit ? initOf(E) : '') + condOf(n, E) + ')';
      const out = [head + ' {', ...E.chain('true')];
      const f = E.chainNodes('false');
      if (f.length === 1 && f[0].t === 'if' && !E.linked(f[0], 'next')) { const sub = E.stmt(f[0]); out.push('} else ' + sub[0], ...sub.slice(1)); return out; }
      const fl = E.chain('false');
      if (fl.length) out.push('} else {', ...fl);
      out.push('}');
      return out;
    } });
  def('switch', { cat: 'flow', title: () => 'Switch', props: [P('cases', 'Labels, one per line (case 1, default)', 'code'), P('condText', 'Condition as declaration'), P('hasInit', 'Initializer', 'bool')],
    pins: (p) => ({ ins: condIn(p).map((q) => Object.assign(q, { label: 'Value', ty: 'int' })), xouts: [...initPin(p), ...list(p.cases).map((c, i) => xo('c' + i, c))] }),
    emit: (n, E) => {
      const out = ['switch (' + (n.p.hasInit ? initOf(E) : '') + condOf(n, E) + ') {'];
      list(n.p.cases).forEach((c, i) => { out.push('  ' + c + ':'); out.push(...E.ind(E.chain('c' + i))); });
      out.push('}');
      return out;
    } });
  def('while', { cat: 'flow', title: () => 'While loop', props: [P('condText', 'Condition as declaration')], pins: (p) => ({ ins: condIn(p), xouts: [...initPin(p), xo('body', 'Loop body')] }), nextLabel: 'Completed',
    emit: (n, E) => ['while (' + condOf(n, E) + ') {', ...E.chain('body'), '}'] });
  def('dowhile', { cat: 'flow', title: () => 'Do-while loop', pins: () => ({ ins: [pin('c', 'Condition', 'bool')], xouts: [xo('body', 'Loop body')] }), nextLabel: 'Completed',
    emit: (n, E) => ['do {', ...E.chain('body'), '} while (' + E.x('c', 0) + ');'] });
  def('for', { cat: 'flow', title: () => 'For loop', pins: () => ({ ins: [pin('c', 'Condition', 'bool'), pin('s', 'Step')], xouts: [xo('init', 'Init'), xo('body', 'Loop body')] }), nextLabel: 'Completed',
    emit: (n, E) => { const i = initOf(E).trim() || ';'; return ['for (' + i + (E.has('c') ? ' ' + E.x('c', 0) : '') + ';' + (E.has('s') ? ' ' + E.x('s', 0) : '') + ') {', ...E.chain('body'), '}']; } });
  def('rangefor', { cat: 'flow', title: () => 'For each', sub: (p) => p.decl, props: [P('decl', 'Element'), P('names', 'Names'), P('hasInit', 'Initializer', 'bool')],
    pins: (p) => ({ ins: [pin('r', 'Range')], outs: [pin('o', p.names || 'element')], xouts: [...(p.hasInit ? [xo('init', 'Init')] : []), xo('body', 'Loop body')] }), nextLabel: 'Completed',
    out: (n) => ({ c: n.p.names || 'x', p: 17 }),
    emit: (n, E) => ['for (' + (n.p.hasInit ? initOf(E) : '') + n.p.decl + ' : ' + E.x('r', 2) + ') {', ...E.chain('body'), '}'] });
  def('ret', { cat: 'root', title: (p) => ({ return: 'Return', co_return: 'co_return', co_yield: 'co_yield' }[p.kw || 'return']),
    props: [P('kw', 'Keyword', 'select', ['return', 'co_return', 'co_yield']), P('hasValue', 'Value', 'bool')],
    pins: (p) => ({ ins: p.hasValue ? [pin('v', 'Value')] : [] }), nextLabel: '',
    emit: (n, E) => [(n.p.kw || 'return') + (n.p.hasValue ? ' ' + E.x('v', 0) : '') + ';'] });
  def('break', { cat: 'flow', title: () => 'Break', emit: () => ['break;'] });
  def('continue', { cat: 'flow', title: () => 'Continue', emit: () => ['continue;'] });
  def('goto', { cat: 'flow', title: (p) => 'goto ' + p.label, props: [P('label', 'Label')], emit: (n) => ['goto ' + n.p.label + ';'] });
  def('label', { cat: 'flow', title: (p) => p.name + ':', props: [P('name', 'Label')], emit: (n) => ['\b' + n.p.name + ':'] });
  def('try', { cat: 'err', title: () => 'Try', props: [P('catches', 'Handlers, one per line (const std::exception& e, ...)', 'code')],
    pins: (p) => ({ xouts: [xo('try', 'Try'), ...list(p.catches).map((c, i) => xo('h' + i, 'catch ' + c))] }),
    emit: (n, E) => { const out = ['try {', ...E.chain('try')]; list(n.p.catches).forEach((c, i) => out.push('} catch (' + c + ') {', ...E.chain('h' + i))); out.push('}'); return out; } });
  def('throw', { cat: 'err', title: () => 'Throw', props: [P('hasValue', 'Value', 'bool')], pins: (p) => ({ ins: p.hasValue ? [pin('v', 'Exception')] : [] }),
    emit: (n, E) => [n.p.hasValue ? 'throw ' + E.x('v', 2) + ';' : 'throw;'] });
  def('attr', { cat: 'decl', title: (p) => p.attrs, props: [P('attrs', 'Attributes')], pins: () => ({ xouts: [xo('stmt', 'Statement')] }),
    emit: (n, E) => { const s = E.flat('stmt'); return s.length ? [n.p.attrs + ' ' + s[0], ...s.slice(1)] : [n.p.attrs + ';']; } });

  // ---- pure (data) nodes -------------------------------------------------------------
  const pure = (key, o) => def(key, Object.assign({ kind: 'pure' }, o));
  pure('lit', { cat: 'lit', title: (p) => p.v, props: [P('v', 'Value', 'code')], pins: (p) => ({ outs: [pin('o', '', BP.litTy(p.v))] }), expr: (n) => ({ c: n.p.v, p: 17 }) });
  pure('get', { cat: 'var', title: (p) => p.name, props: [P('name', 'Name')], pins: (p) => ({ outs: [pin('o', '', p.ty || 'any')] }), expr: (n) => ({ c: n.p.name, p: 17 }) });
  pure('binop', { cat: 'op', title: (p) => OPNAME[p.op] || p.op, sub: (p) => p.op, props: [P('op', 'Operator', 'select', Object.keys(PREC).filter((k) => !/^.?=$|^[^=!<>]+=$/.test(k) || ['==', '!=', '<=', '>='].includes(k)))],
    pins: (p) => ({ ins: [pin('a', 'A'), pin('b', 'B')], outs: [pin('o', '', BOOLOPS.has(p.op) ? 'bool' : 'num')] }),
    expr: (n, E) => { const q = PREC[n.p.op] || 12; return { c: E.x('a', q) + (n.p.op === ',' ? ', ' : ' ' + n.p.op + ' ') + E.x('b', q + 1), p: q }; } });
  pure('unary', { cat: 'op', title: (p) => ({ '-': 'Negate', '+': 'Unary plus', '!': 'NOT', '~': 'Bitwise NOT', '*': 'Dereference', '&': 'Address of', co_await: 'co_await' }[p.op] || p.op), sub: (p) => p.op,
    props: [P('op', 'Operator', 'select', ['-', '+', '!', '~', '*', '&', 'co_await'])], pins: (p) => ({ ins: [pin('a', 'A')], outs: [pin('o', '', p.op === '!' ? 'bool' : p.op === '&' ? 'ptr' : 'any')] }),
    expr: (n, E) => { const a = E.x('a', 15), op = n.p.op; return { c: /\w$/.test(op) ? op + ' ' + a : op + (a[0] === op[0] ? ' ' : '') + a, p: 15 }; } });
  pure('incdec', { cat: 'op', title: (p) => (p.op === '++' ? 'Increment' : 'Decrement') + (p.prefix ? ' (prefix)' : ''), sub: (p) => (p.prefix ? p.op + 'x' : 'x' + p.op),
    props: [P('op', 'Operator', 'select', ['++', '--']), P('prefix', 'Prefix', 'bool')], pins: () => ({ ins: [pin('a', 'Target')], outs: [pin('o', '', 'num')] }),
    expr: (n, E) => (n.p.prefix ? { c: n.p.op + E.x('a', 15), p: 15 } : { c: E.x('a', 16) + n.p.op, p: 16 }) });
  pure('assign', { cat: 'var', title: (p) => 'Assign ' + p.op, props: [P('op', 'Operator')], pins: () => ({ ins: [pin('t', 'Target'), pin('v', 'Value')], outs: [pin('o')] }),
    expr: (n, E) => ({ c: E.x('t', 3) + ' ' + n.p.op + ' ' + E.x('v', 2), p: 2 }) });
  pure('cond', { cat: 'op', title: () => 'Select ? :', pins: () => ({ ins: [pin('c', 'Condition', 'bool'), pin('a', 'If true'), pin('b', 'If false')], outs: [pin('o')] }),
    expr: (n, E) => ({ c: E.x('c', 3) + ' ? ' + E.x('a', 0) + ' : ' + E.x('b', 2), p: 2 }) });
  pure('call', { cat: 'call', title: (p) => (p.method ? p.method : p.fn || 'Call'), sub: (p) => (p.method ? 'method ' + (p.op || '.') : p.fn ? '' : 'call a value'),
    props: [P('fn', 'Function'), P('method', 'Method (call on a target)'), P('op', 'Access', 'select', ['.', '->']), P('n', 'Arguments', 'int')],
    pins: (p) => ({ ins: [...(p.method ? [pin('t', 'Target')] : p.fn ? [] : [pin('f', 'Callee')]), ...nArgs(p.n, 'a', (i) => 'arg ' + (i + 1))], outs: [pin('o', '', BP.retTy(p.fn || p.method))] }),
    expr: (n, E) => {
      const p = n.p, args = Array.from({ length: +p.n || 0 }, (_, i) => E.x('a' + i, 2)).join(', ');
      const callee = p.method ? E.x('t', 16) + (p.op || '.') + p.method : p.fn ? p.fn : E.x('f', 16);
      return { c: callee + '(' + args + ')', p: 16 };
    } });
  pure('member', { cat: 'var', title: (p) => (p.op === '.*' || p.op === '->*' ? 'Pointer to member ' : '') + p.op + p.name, props: [P('op', 'Access', 'select', ['.', '->', '.*', '->*']), P('name', 'Member')],
    pins: () => ({ ins: [pin('t', 'Target')], outs: [pin('o')] }), expr: (n, E) => { const q = n.p.op.length > 1 && n.p.op !== '->' ? 14 : 16; return { c: E.x('t', q) + n.p.op + n.p.name, p: q }; } });
  pure('index', { cat: 'var', title: () => 'Element [ ]', props: [P('n', 'Indices', 'int')], pins: (p) => ({ ins: [pin('t', 'Array'), ...nArgs(p.n || 1, 'i', () => 'index')], outs: [pin('o')] }),
    expr: (n, E) => ({ c: E.x('t', 16) + '[' + Array.from({ length: +n.p.n || 1 }, (_, i) => E.x('i' + i, 2)).join(', ') + ']', p: 16 }) });
  pure('cast', { cat: 'op', title: (p) => (p.kind === 'c' ? 'C-style cast' : p.kind === 'functional' ? 'Construct ' + p.type : p.kind), sub: (p) => p.type,
    props: [P('kind', 'Cast', 'select', ['static_cast', 'dynamic_cast', 'const_cast', 'reinterpret_cast', 'c', 'functional']), P('type', 'To type')],
    pins: (p) => ({ ins: [pin('v', 'Value')], outs: [pin('o', '', BP.tyOf(p.type))] }),
    expr: (n, E) => (n.p.kind === 'c' ? { c: '(' + n.p.type + ')' + E.x('v', 15), p: 15 } : n.p.kind === 'functional' ? { c: n.p.type + '(' + E.x('v', 2) + ')', p: 16 } : { c: n.p.kind + '<' + n.p.type + '>(' + E.x('v', 0) + ')', p: 16 }) });
  pure('typeop', { cat: 'op', title: (p) => p.op, sub: (p) => p.type || '', props: [P('op', 'Operator', 'select', ['sizeof', 'alignof', 'typeid', 'decltype', 'noexcept', 'sizeof...']), P('type', 'Type (leave empty to use the pin)')],
    pins: (p) => ({ ins: p.type ? [] : [pin('e', 'Expression')], outs: [pin('o', '', 'num')] }),
    expr: (n, E) => ({ c: n.p.op + '(' + (n.p.type || E.x('e', 0)) + ')', p: 16 }) });
  pure('new', { cat: 'mem', title: () => 'new', sub: (p) => p.head.replace(/^new\s*/, ''), props: [P('head', 'new expression'), P('init', 'Initialiser', 'select', ['', '()', '{}']), P('n', 'Arguments', 'int')],
    pins: (p) => ({ ins: p.init ? nArgs(p.n, 'a', (i) => 'arg ' + (i + 1)) : [], outs: [pin('o', '', 'ptr')] }),
    expr: (n, E) => { const a = Array.from({ length: +n.p.n || 0 }, (_, i) => E.x('a' + i, 2)).join(', '); return { c: n.p.head + (n.p.init === '()' ? '(' + a + ')' : n.p.init === '{}' ? '{' + a + '}' : ''), p: 15 }; } });
  pure('delete', { cat: 'mem', title: (p) => (p.array ? 'delete[]' : 'delete'), props: [P('array', 'Array', 'bool')], pins: () => ({ ins: [pin('p', 'Pointer', 'ptr')], outs: [pin('o', '', 'void')] }),
    expr: (n, E) => ({ c: (n.p.array ? 'delete[] ' : 'delete ') + E.x('p', 15), p: 15 }) });
  pure('lambda', { cat: 'fn', title: () => 'Lambda', sub: (p) => p.capture + (p.tparams || '') + (p.decl || ''),
    props: [P('capture', 'Captures'), P('tparams', 'Template parameters'), P('decl', 'Parameters and specifiers')], pins: () => ({ outs: [pin('o', '', 'fn')] }),
    expr: (n, E) => { const body = E.graph(n.p.graph); return { c: n.p.capture + (n.p.tparams || '') + (n.p.decl || '') + ' {' + (body.length ? '\n' + E.ind(body).join('\n') + '\n}' : '}'), p: 17 }; } });
  pure('initlist', { cat: 'lit', title: () => '{ … } list', props: [P('n', 'Elements', 'int')], pins: (p) => ({ ins: nArgs(p.n, 'a'), outs: [pin('o')] }),
    expr: (n, E) => ({ c: '{' + Array.from({ length: +n.p.n || 0 }, (_, i) => E.x('a' + i, 2)).join(', ') + '}', p: 17 }) });
  pure('construct', { cat: 'call', title: (p) => 'Make ' + p.type, props: [P('type', 'Type'), P('brace', 'Braces', 'bool'), P('n', 'Arguments', 'int')],
    pins: (p) => ({ ins: nArgs(p.n, 'a', (i) => 'arg ' + (i + 1)), outs: [pin('o', '', 'obj')] }),
    expr: (n, E) => { const a = Array.from({ length: +n.p.n || 0 }, (_, i) => E.x('a' + i, 2)).join(', '); return { c: n.p.type + (n.p.brace ? '{' + a + '}' : '(' + a + ')'), p: 16 }; } });
  pure('fold', { cat: 'tmpl', title: (p) => 'Fold ' + p.op, sub: (p) => ({ right: '(pack op ...)', left: '(... op pack)', bright: '(pack op ... op init)', bleft: '(init op ... op pack)' }[p.form]),
    props: [P('op', 'Operator'), P('form', 'Form', 'select', ['right', 'left', 'bright', 'bleft'])],
    pins: (p) => ({ ins: [pin('a', 'Pack'), ...(/^b/.test(p.form) ? [pin('b', 'Init')] : [])], outs: [pin('o')] }),
    expr: (n, E) => { const o = n.p.op, a = E.x('a', 16), b = /^b/.test(n.p.form) ? E.x('b', 16) : ''; return { c: '(' + { right: `${a} ${o} ...`, left: `... ${o} ${a}`, bright: `${a} ${o} ... ${o} ${b}`, bleft: `${b} ${o} ... ${o} ${a}` }[n.p.form] + ')', p: 17 }; } });
  pure('desig', { cat: 'lit', title: (p) => 'Designated ' + p.field, props: [P('field', 'Designator (.x)')], pins: () => ({ ins: [pin('v', 'Value')], outs: [pin('o')] }),
    expr: (n, E) => ({ c: n.p.field + ' = ' + E.x('v', 2), p: 17 }) });
  pure('expand', { cat: 'tmpl', title: () => 'Expand pack ...', pins: () => ({ ins: [pin('a', 'Pattern')], outs: [pin('o')] }), expr: (n, E) => ({ c: E.x('a', 16) + '...', p: 16 }) });
  pure('requires', { cat: 'tmpl', title: () => 'requires { }', sub: (p) => p.text, props: [P('text', 'Requires expression', 'code')], pins: () => ({ outs: [pin('o', '', 'bool')] }), expr: (n) => ({ c: n.p.text, p: 17 }) });
  pure('rawexpr', { cat: 'raw', title: () => 'C++ expression', sub: (p) => p.code, props: [P('code', 'Expression', 'code')], pins: () => ({ outs: [pin('o')] }), expr: (n) => ({ c: n.p.code, p: n.p.prec == null ? 0 : n.p.prec }) });

  // ---- pin types (only for colour; C++ does the real checking) ----------------------
  BP.tyOf = (t) => { t = String(t || ''); if (/\*\s*$|_ptr\b/.test(t)) return 'ptr'; if (/\bbool\b/.test(t)) return 'bool'; if (/string|char\s*\*|string_view/.test(t)) return 'str';
    if (/\b(int|long|short|unsigned|size_t|char|u?int\d+_t|float|double)\b/.test(t)) return 'num'; if (/auto|^$/.test(t)) return 'any'; return 'obj'; };
  BP.litTy = (v) => { v = String(v || ''); if (/^(true|false)$/.test(v)) return 'bool'; if (/^["']|^[uUL]?R?"|^u8/.test(v)) return 'str'; if (/^[-+]?[\d.]/.test(v)) return 'num'; if (v === 'nullptr') return 'ptr'; return 'any'; };
  BP.retTy = (f) => (/^(std::)?(sqrt|pow|abs|sin|cos|floor|ceil|max|min|size|accumulate|count)$/.test(f || '') ? 'num' : /^(std::)?(to_string|format)$/.test(f || '') ? 'str' : /^(std::)?make_(unique|shared)/.test(f || '') ? 'ptr' : 'any');
})(window.BP = window.BP || {});
