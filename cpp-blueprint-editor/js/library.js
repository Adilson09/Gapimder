/* The node library, organised by the C++ concept tree. Each leaf concept lists ready-made
   nodes (presets) for the palette, and a detector that finds where a project uses it. */
(function (BP) {
  const V = (pre, decl, init, d, n) => ({ t: 'var', p: { pre, decl, name: decl.replace(/^[*&]+|\[.*$/g, '').replace(/[^\w].*$/, ''), init: init || 'none', n: n || 0 }, d: d || {} });
  const F = (pre, name, params, extra) => ({ t: 'func', p: Object.assign({ pre, name, params: params || '', post: '', body: 'graph' }, extra || {}) });
  const C = (fn, n, d) => ({ t: 'call', p: { fn, n: n || 0 }, d: d || {} });
  const M = (method, n, op, d) => ({ t: 'call', p: { method, n: n || 0, op: op || '.' }, d: d || {} });
  const N = (t, p, d) => ({ t, p: p || {}, d: d || {} });
  const L = (label, preset) => Object.assign({ label }, preset);

  // text of a node's own settings, for pattern tests
  const txt = (n) => Object.values(n.p || {}).filter((v) => typeof v === 'string').join(' ') + ' ' + Object.values(n.d || {}).join(' ');
  const has = (re) => (n) => re.test(txt(n));
  const is = (...ts) => (n) => ts.includes(n.t);
  const and = (a, b) => (n, c) => a(n, c) && b(n, c);
  const typeText = (n) => (n.t === 'var' ? n.p.pre + ' ' + n.p.decl : n.t === 'func' ? n.p.pre + ' ' + n.p.params + ' ' + n.p.post : n.t === 'alias' ? n.p.type : n.t === 'cast' ? n.p.type : n.t === 'rangefor' ? n.p.decl : n.t === 'template' ? n.p.params : '');
  const ty = (re) => (n) => re.test(typeText(n));
  const ctorLike = (n) => n.t === 'func' && /^(explicit|constexpr|inline|\[\[.*\]\]|\s)*$/.test(n.p.pre || '') && !/operator|~|^main$/.test(n.p.name);

  const R = {
    'void': [[L('Function returning void', F('void', 'greet'))], ty(/\bvoid\b/)],
    'bool': [[L('bool variable', V('bool', 'done', '=', { v: 'false' })), L('true', N('lit', { v: 'true' }))], (n) => ty(/\bbool\b/)(n) || (n.t === 'lit' && /^(true|false)$/.test(n.p.v)) || /^(true|false)$/m.test(Object.values(n.d || {}).join('\n'))],
    'Character types': [[L('char variable', V('char', 'c', '=', { v: "'A'" }))], (n) => ty(/\b(char|char8_t|char16_t|char32_t|wchar_t)\b/)(n) || Object.values(n.d || {}).some((v) => /^'/.test(v))],
    'Integer types': [[L('int variable', V('int', 'n', '=', { v: '0' })), L('long long', V('long long', 'big', '=', { v: '1LL << 40' })), L('unsigned', V('unsigned', 'u', '=', { v: '0' }))], ty(/\b(short|int|long|unsigned|signed|u?int\d+_t|size_t)\b/)],
    'Floating-point types': [[L('double variable', V('double', 'x', '=', { v: '2.5' })), L('float', V('float', 'f', '=', { v: '1.5f' }))], ty(/\b(float|double)\b/)],
    'std::nullptr_t': [[L('nullptr', N('lit', { v: 'nullptr' })), L('std::nullptr_t variable', V('std::nullptr_t', 'nothing', '=', { v: 'nullptr' }))], (n) => /nullptr/.test(txt(n))],
    'Pointer': [[L('Pointer variable', V('int*', 'p', '=', { v: 'nullptr' })), L('Address of &', N('unary', { op: '&' })), L('Dereference *', N('unary', { op: '*' }))], (n) => (n.t === 'unary' && /^[*&]$/.test(n.p.op)) || (n.t === 'var' && (/\*\s*$/.test(n.p.pre) || /^\*/.test(n.p.decl))) || (n.t === 'member' && n.p.op === '->')],
    'Lvalue reference': [[L('Reference variable', V('int&', 'r', '=', {}))], (n) => (n.t === 'var' && (/[^&]&\s*$/.test(n.p.pre) || /^&[^&]/.test(n.p.decl))) || (n.t === 'func' && /[^&]&\s*\w/.test(n.p.params))],
    'Rvalue reference': [[L('Rvalue reference', V('int&&', 'rref', '=', { v: '42' })), L('Move constructor', F('', 'Thing', 'Thing&& other', { post: 'noexcept', body: 'default' }))], (n) => /&&\s*\w|&&\s*$/.test(typeText(n))],
    'Array': [[L('Array variable', V('int', 'v[3]', '{}', { a0: '1', a1: '2', a2: '3' }, 3)), L('Element [ ]', N('index', { n: 1 }))], (n) => n.t === 'index' || (n.t === 'var' && /\[/.test(n.p.decl))],
    'Function type': [[L('Function type alias', N('alias', { kw: 'using', name: 'BinaryOp', type: 'int(int, int)' })), L('Function pointer', V('int', '(*fp)(int, int)', '=', { v: 'nullptr' }))], (n) => /\)\s*\(/.test(typeText(n)) || (n.t === 'alias' && /^[\w:<>\s]+\(.*\)$/.test(n.p.type || ''))],
    'Enumeration': [[L('enum class', N('enum', { kw: 'enum class', name: 'Colour', base: '', items: 'red, green, blue' }))], is('enum')],
    'Union': [[L('union', N('class', { key: 'union', name: 'Bits' }))], (n) => n.t === 'class' && n.p.key === 'union'],
    'Pointer to member': [[L('Pointer to member', V('int Point::*', 'member', '=', { v: '&Point::y' })), L('Apply .*', N('member', { op: '.*', name: 'member' }))], (n) => /::\*/.test(typeText(n)) || (n.t === 'member' && /\*$/.test(n.p.op))],
    'cv qualifiers': [[L('const variable', V('const int', 'limit', '=', { v: '10' })), L('volatile', V('volatile int', 'flag', '=', { v: '0' }))], (n) => /\b(const|volatile)\b/.test(typeText(n))],
    'auto': [[L('auto variable', V('auto', 'x', '=', {}))], ty(/\bauto\b/)],
    'decltype': [[L('decltype variable', V('decltype(x)', 'y', '=', {})), L('decltype( )', N('typeop', { op: 'decltype' }))], (n) => /decltype/.test(typeText(n)) || (n.t === 'typeop' && n.p.op === 'decltype')],
    'Type aliases': [[L('using alias', N('alias', { kw: 'using', name: 'Real', type: 'double' })), L('typedef', N('alias', { kw: 'typedef', type: 'unsigned long ulong' }))], (n) => n.t === 'alias' && n.p.kw !== 'namespace'],
    'Implicit conversion': [[L('double from int', V('double', 'half', '=', { v: '1' }))], (n, c) => n.t === 'var' && n.p.init === '=' && c.implicit(n)],
    'static_cast': [[L('static_cast', N('cast', { kind: 'static_cast', type: 'double' }))], (n) => n.t === 'cast' && (n.p.kind === 'static_cast' || n.p.kind === 'c' || n.p.kind === 'functional')],
    'dynamic_cast': [[L('dynamic_cast', N('cast', { kind: 'dynamic_cast', type: 'Derived*' }))], (n) => n.t === 'cast' && n.p.kind === 'dynamic_cast'],
    'const_cast and reinterpret_cast': [[L('const_cast', N('cast', { kind: 'const_cast', type: 'int*' })), L('reinterpret_cast', N('cast', { kind: 'reinterpret_cast', type: 'std::uintptr_t' }))], (n) => n.t === 'cast' && /const_cast|reinterpret_cast/.test(n.p.kind)],

    'Declarations and definitions': [[L('Variable', V('int', 'n', '=', { v: '0' })), L('Function prototype', F('int', 'f', 'int x', { body: 'none' })), L('Forward-declared class', N('class', { key: 'class', name: 'Thing', fwd: true }))], is('var', 'func', 'class', 'enum')],
    'Initialization': [[L('Brace initialisation', V('int', 'x', '{}', { a0: '3' }, 1)), L('{ … } list', N('initlist', { n: 2 }, { a0: '1', a1: '2' })), L('Construct T{ }', N('construct', { type: 'Point', brace: true, n: 2 }, { a0: '1', a1: '2' }))], (n) => (n.t === 'var' && /\{\}|\(\)/.test(n.p.init)) || is('initlist', 'construct', 'desig')(n)],
    'Value categories': [[L('std::move', C('std::move', 1)), L('std::forward', C('std::forward<T>', 1))], (n) => (n.t === 'call' && /std::(move|forward)/.test(n.p.fn || '')) || /&&/.test(typeText(n))],
    'Storage duration': [[L('static local', V('static int', 'calls', '=', { v: '0' })), L('thread_local', V('thread_local int', 'perThread', '=', { v: '0' }))], (n) => (n.t === 'var' && /\b(static|thread_local|extern)\b/.test(n.p.pre)) || n.t === 'new'],
    'Scope and name lookup': [[L('Block { }', N('block')), L('Qualified name', N('get', { name: 'std::numbers::pi' }))], (n) => n.t === 'block' || n.t === 'namespace' || (n.t === 'get' && /::/.test(n.p.name))],

    'Literals': [[L('Number', N('lit', { v: '42' })), L('Text', N('lit', { v: '"hi"' })), L('Character', N('lit', { v: "'a'" }))], (n) => n.t === 'lit' || Object.values(n.d || {}).some((v) => BP.litTy(v) !== 'any')],
    'Arithmetic operators': [[L('Add +', N('binop', { op: '+' })), L('Subtract -', N('binop', { op: '-' })), L('Multiply *', N('binop', { op: '*' })), L('Divide /', N('binop', { op: '/' })), L('Remainder %', N('binop', { op: '%' })), L('Negate', N('unary', { op: '-' }))], (n) => n.t === 'binop' && /^[-+*/%]$/.test(n.p.op)],
    'Comparison': [[L('Equal ==', N('binop', { op: '==' })), L('Less <', N('binop', { op: '<' })), L('Three-way <=>', N('binop', { op: '<=>' }))], (n) => n.t === 'binop' && /^(==|!=|<|>|<=|>=|<=>)$/.test(n.p.op)],
    'Logical operators': [[L('AND &&', N('binop', { op: '&&' })), L('OR ||', N('binop', { op: '||' })), L('NOT !', N('unary', { op: '!' }))], (n) => (n.t === 'binop' && /^(&&|\|\|)$/.test(n.p.op)) || (n.t === 'unary' && n.p.op === '!')],
    'Bitwise operators': [[L('Bitwise AND &', N('binop', { op: '&' })), L('Shift left <<', N('binop', { op: '<<' })), L('Bitwise NOT ~', N('unary', { op: '~' }))], (n) => (n.t === 'binop' && /^(&|\||\^|<<|>>)$/.test(n.p.op)) || (n.t === 'unary' && n.p.op === '~')],
    'Assignment': [[L('Set', N('set', { op: '=' })), L('Set +=', N('set', { op: '+=' })), L('Assign (as a value)', N('assign', { op: '=' }))], is('set', 'assign')],
    'Increment and decrement': [[L('x++', N('incdec', { op: '++', prefix: false })), L('++x', N('incdec', { op: '++', prefix: true })), L('x--', N('incdec', { op: '--', prefix: false }))], is('incdec')],
    'Conditional operator': [[L('Select ? :', N('cond'))], is('cond')],
    'Function call': [[L('Call a function', C('f', 1)), L('Call a method', M('size', 0))], (n) => n.t === 'call'],
    'Member access': [[L('Member .', N('member', { op: '.', name: 'x' })), L('Member ->', N('member', { op: '->', name: 'x' }))], (n) => (n.t === 'member' && /^(\.|->)$/.test(n.p.op)) || (n.t === 'call' && n.p.method)],
    'Precedence and order': [[L('Nested operators (a + b * c)', N('binop', { op: '+' }))], (n, c) => n.t === 'binop' && ['a', 'b'].some((k) => { const s = c.src(n, k); return s && s.t === 'binop'; })],
    'Lambda expression': [[L('Lambda', N('lambda', { capture: '[&]', decl: '(int x)' }))], is('lambda')],
    'Constant expressions': [[L('constexpr variable', V('constexpr int', 'size', '=', { v: '16' }))], (n) => (n.t === 'var' && /constexpr|constinit/.test(n.p.pre)) || (n.t === 'if' && n.p.mode === 'constexpr') || n.t === 'static_assert'],

    'Expression statement': [[L('Evaluate', N('eval'))], is('eval')],
    'Compound statement (block)': [[L('Block { }', N('block'))], is('block')],
    'Declaration statement': [[L('Local variable', V('int', 'n', '=', { v: '0' }))], (n, c) => n.t === 'var' && c.local(n)],
    'if': [[L('Branch (if)', N('if'))], (n) => n.t === 'if' && !n.p.mode],
    'if with initializer': [[L('if (init; cond)', N('if', { hasInit: true }))], (n) => n.t === 'if' && n.p.hasInit],
    'if constexpr': [[L('if constexpr', N('if', { mode: 'constexpr' }))], (n) => n.t === 'if' && n.p.mode === 'constexpr'],
    'switch': [[L('Switch', N('switch', { cases: 'case 1\ncase 2\ndefault' }))], is('switch')],
    'while': [[L('While loop', N('while'))], is('while')],
    'do-while': [[L('Do-while loop', N('dowhile'))], is('dowhile')],
    'for': [[L('For loop', N('for'))], is('for')],
    'range-based for': [[L('For each', N('rangefor', { decl: 'const auto& x', names: 'x' }))], is('rangefor')],
    'break': [[L('Break', N('break'))], is('break')],
    'continue': [[L('Continue', N('continue'))], is('continue')],
    'return': [[L('Return', N('ret', { kw: 'return', hasValue: true }))], (n) => n.t === 'ret' && n.p.kw === 'return'],
    'goto': [[L('goto', N('goto', { label: 'done' })), L('Label', N('label', { name: 'done' }))], is('goto', 'label')],
    'try block': [[L('Try / catch', N('try', { catches: 'const std::exception& e' }))], is('try')],

    'Parameters': [[L('Function with parameters', F('int', 'add', 'int a, int b'))], (n) => n.t === 'func' && /\w/.test(n.p.params)],
    'Default arguments': [[L('Default argument', F('int', 'add', 'int a, int b = 10'))], (n) => n.t === 'func' && /=/.test(n.p.params || '')],
    'Overloading': [[L('Overload', F('double', 'add', 'double a, double b'))], (n, c) => n.t === 'func' && c.overloaded(n)],
    'Recursion': [[L('Call itself', C('factorial', 1))], (n, c) => n.t === 'call' && n.p.fn && c.recursive(n)],
    'inline, constexpr, consteval': [[L('constexpr function', F('constexpr int', 'square', 'int x')), L('consteval function', F('consteval int', 'cube', 'int n')), L('inline function', F('inline int', 'twice', 'int x'))], (n) => n.t === 'func' && /\b(inline|constexpr|consteval)\b/.test(n.p.pre)],
    'main': [[L('int main()', F('int', 'main', ''))], (n) => n.t === 'func' && n.p.name === 'main'],
    'Coroutines': [[L('co_yield', N('ret', { kw: 'co_yield', hasValue: true })), L('co_return', N('ret', { kw: 'co_return' })), L('co_await', N('unary', { op: 'co_await' }))], (n) => (n.t === 'ret' && /^co_/.test(n.p.kw)) || (n.t === 'unary' && n.p.op === 'co_await')],

    'Members': [[L('Class', N('class', { key: 'class', name: 'Thing' })), L('Struct', N('class', { key: 'struct', name: 'Point' }))], (n) => n.t === 'class' && !n.p.fwd],
    'Access control': [[L('public:', N('access', { level: 'public' })), L('private:', N('access', { level: 'private' })), L('protected:', N('access', { level: 'protected' }))], is('access')],
    'Constructors': [[L('Constructor', F('', 'Thing', 'int v', { inits: 'value_(v)' }))], ctorLike],
    'Destructor': [[L('Destructor', F('', '~Thing', ''))], (n) => n.t === 'func' && /~/.test(n.p.name)],
    'Copy and move': [[L('Copy constructor', F('', 'Thing', 'const Thing& other', { body: 'default' })), L('Move assignment', F('Thing&', 'operator=', 'Thing&& other', { post: 'noexcept', body: 'default' }))], (n) => n.t === 'func' && (/^operator=$/.test(n.p.name) || (ctorLike(n) && /^\s*(const\s+)?[\w:<>]+\s*&&?\s*\w*\s*$/.test(n.p.params)))],
    'Operator overloading': [[L('operator+', F('Vec2', 'operator+', 'const Vec2& o', { post: 'const' }))], (n) => n.t === 'func' && /\boperator\b/.test(n.p.name)],
    'Inheritance': [[L('Derived class', N('class', { key: 'class', name: 'Circle', bases: 'public Shape' }))], (n) => n.t === 'class' && !!n.p.bases],
    'Virtual functions': [[L('Virtual function', F('virtual double', 'area', '', { post: 'const' })), L('Override', F('double', 'area', '', { post: 'const override' }))], (n) => n.t === 'func' && (/\bvirtual\b/.test(n.p.pre) || /\b(override|final)\b/.test(n.p.post))],
    'Abstract classes': [[L('Pure virtual', F('virtual double', 'area', '', { post: 'const', body: 'pure' }))], (n) => n.t === 'func' && n.p.body === 'pure'],
    'Static members': [[L('Static data member', V('static int', 'count', 'none'))], (n, c) => (n.t === 'var' || n.t === 'func') && /\bstatic\b/.test(n.p.pre) && c.inClass(n)],
    'Friends': [[L('friend', N('friend', { text: 'class Helper;' }))], is('friend')],

    'Function templates': [[L('Function template', N('template', { params: 'typename T' }))], (n, c) => n.t === 'template' && c.first(n, 'decl', 'func')],
    'Class templates': [[L('Class template', N('template', { params: 'typename T' }))], (n, c) => n.t === 'template' && n.p.params && c.first(n, 'decl', 'class')],
    'Concepts and constraints': [[L('concept', N('concept', { name: 'Number' })), L('requires { }', N('requires', { text: 'requires(T a) { a + a; }' }))], (n) => is('concept', 'requires')(n) || (n.t === 'template' && (!!n.p.requires || /(^|,)\s*(?!typename\b|class\b|int\b|auto\b|std::size_t\b)[\w:]+(<[^>]*>)?\s+\w/.test(n.p.params)))],
    'Variadic templates': [[L('Variadic template', N('template', { params: 'typename... Ts' })), L('Fold expression', N('fold', { op: '+', form: 'bright' }, { b: '0' })), L('Expand pack ...', N('expand'))], (n) => is('fold', 'expand')(n) || (n.t === 'template' && /\.\.\./.test(n.p.params))],
    'Specialization': [[L('Explicit specialization', N('template', { params: '' }))], (n) => n.t === 'template' && !n.p.params],

    'RAII': [[L('Lock guard', V('std::lock_guard<std::mutex>', 'lock', '()', {}, 1))], (n) => (n.t === 'var' && /lock_guard|unique_lock|scoped_lock|unique_ptr|jthread|fstream/.test(n.p.pre)) || (n.t === 'func' && /~/.test(n.p.name))],
    'The stack': [[L('Local variable', V('int', 'local', '=', { v: '0' }))], (n, c) => n.t === 'var' && c.local(n) && !/static|thread_local/.test(n.p.pre)],
    'new and delete': [[L('new', N('new', { head: 'new int', init: '()', n: 1 }, { a0: '0' })), L('delete', N('delete'))], is('new', 'delete')],
    'Smart pointers': [[L('std::make_unique', C('std::make_unique<int>', 1, { a0: '5' })), L('std::make_shared', C('std::make_shared<int>', 1, { a0: '5' })), L('unique_ptr variable', V('std::unique_ptr<int>', 'owner', '=', {}))], has(/unique_ptr|shared_ptr|weak_ptr|make_unique|make_shared/)],
    'Undefined behaviour': [[L('std::unreachable', C('std::unreachable')), L('[[assume]]', N('attr', { attrs: '[[assume(x > 0)]]' }))], (n) => has(/unreachable|\[\[assume/)(n)],

    'throw': [[L('Throw', N('throw', { hasValue: true }))], is('throw')],
    'try and catch': [[L('Try / catch', N('try', { catches: 'const std::exception& e' }))], is('try')],
    'noexcept': [[L('noexcept function', F('void', 'swapFast', 'int& a, int& b', { post: 'noexcept' }))], (n) => (n.t === 'func' && /noexcept/.test(n.p.post)) || (n.t === 'typeop' && n.p.op === 'noexcept')],
    'std::optional and std::expected': [[L('std::optional', V('std::optional<int>', 'maybe', 'none')), L('std::nullopt', N('get', { name: 'std::nullopt' })), L('std::unexpected', C('std::unexpected', 1))], has(/optional|expected|nullopt|unexpected/)],
    'static_assert': [[L('static_assert', N('static_assert', { msg: '"why"' }))], is('static_assert')],

    'Translation units': [[L('#include', N('include', { path: '<iostream>' }))], (n) => n.t === 'file' || n.t === 'include'],
    'Namespaces': [[L('namespace', N('namespace', { name: 'geo' })), L('using namespace', N('using', { what: 'namespace std' })), L('Namespace alias', N('alias', { kw: 'namespace', name: 'fs', type: 'std::filesystem' }))], (n) => n.t === 'namespace' || (n.t === 'using' && /^namespace/.test(n.p.what)) || (n.t === 'alias' && n.p.kw === 'namespace')],
    'Modules': [[L('export module', N('module', { kw: 'export module', name: 'geometry' })), L('import', N('module', { kw: 'import', name: 'geometry' })), L('export', N('export'))], is('module', 'export')],
    'Preprocessor': [[L('#include', N('include', { path: '<vector>' })), L('#define', N('define', { name: 'SQUARE', params: 'x', value: '((x) * (x))' })), L('#ifdef', N('ppif', { kw: '#ifdef', cond: 'DEBUG' })), L('#pragma', N('directive', { text: '#pragma once' }))], is('include', 'define', 'ppif', 'directive')],
    'Attributes': [[L('[[fallthrough]]', N('attr', { attrs: '[[fallthrough]]' })), L('[[nodiscard]] function', F('[[nodiscard]] int', 'compute', ''))], (n) => n.t === 'attr' || /\[\[/.test(typeText(n) + ' ' + (n.p.attrs || '') + ' ' + (n.p.pre || ''))],
    'Linkage and the ODR': [[L('extern "C"', N('linkage', { lang: '"C"' })), L('inline variable', V('inline int', 'shared', '=', { v: '0' }))], (n, c) => n.t === 'linkage' || ((n.t === 'var' || n.t === 'func') && /\b(extern|inline|static)\b/.test(n.p.pre) && !c.local(n) && !c.inClass(n))],

    'std::thread and jthread': [[L('std::jthread', V('std::jthread', 'worker', '()', {}, 1))], has(/\bj?thread\b/)],
    'Mutexes and locks': [[L('std::mutex', V('std::mutex', 'm', 'none')), L('std::lock_guard', V('std::lock_guard<std::mutex>', 'lock', '()', { a0: 'm' }, 1))], has(/mutex|lock_guard|scoped_lock|unique_lock/)],
    'Atomics': [[L('std::atomic<int>', V('std::atomic<int>', 'counter', '{}', { a0: '0' }, 1)), L('fetch_add', M('fetch_add', 2, '.', { a1: 'std::memory_order_relaxed' }))], has(/atomic/)],
    'Memory model': [[L('memory_order_relaxed', N('get', { name: 'std::memory_order_relaxed' })), L('Fence', C('std::atomic_thread_fence', 1, { a0: 'std::memory_order_seq_cst' }))], has(/memory_order|atomic_thread_fence/)],
    'Futures and async': [[L('std::async', C('std::async', 2, { a0: 'std::launch::async' })), L('future.get()', M('get', 0))], has(/std::(future|async|promise|launch)\b|future</)],

    'std::vector': [[L('std::vector', V('std::vector<int>', 'nums', '=', {})), L('push_back', M('push_back', 1))], has(/\bvector\b/)],
    'std::map and std::unordered_map': [[L('std::map', V('std::map<std::string, int>', 'ages', 'none')), L('std::unordered_map', V('std::unordered_map<int, std::string>', 'names', 'none'))], has(/\b(unordered_)?map\b/)],
    'std::array': [[L('std::array', V('std::array<int, 3>', 'fixed', '{}', { a0: '1', a1: '2', a2: '3' }, 3))], has(/std::array/)],
    'Iterators': [[L('begin()', M('begin', 0)), L('end()', M('end', 0))], (n) => (n.t === 'call' && /^(c?r?begin|c?r?end)$/.test(n.p.method || '')) || has(/iterator|std::(next|prev|advance)\b/)(n)],
    'Algorithms': [[L('std::sort', C('std::sort', 2)), L('std::find', C('std::find', 3)), L('std::accumulate', C('std::accumulate', 3))], (n) => n.t === 'call' && /std::(ranges::)?(sort|find|find_if|accumulate|transform|count|count_if|copy|reverse|max_element|min_element|for_each|any_of|all_of|none_of|remove_if|unique|fill|iota|reduce|binary_search)\b/.test(n.p.fn || '')],
    'Ranges': [[L('views::filter', C('std::views::filter', 1)), L('views::transform', C('std::views::transform', 1))], has(/views::|ranges::/)],
    'Strings': [[L('std::string', V('std::string', 'name', '=', { v: '"ada"' })), L('std::format', C('std::format', 2, { a0: '"{}"' }))], has(/\bstring\b|string_view|std::format/)],
    'Utilities': [[L('std::pair', C('std::make_pair', 2)), L('std::tuple', V('std::tuple<int, double>', 'tup', '{}', {}, 2)), L('std::variant', V('std::variant<int, std::string>', 'var', 'none')), L('std::function', V('std::function<int(int)>', 'fn', '=', {}))], has(/std::(pair|make_pair|tuple|make_tuple|optional|variant|any|any_cast|function|get)\b/)],
    'Input and output': [[L('Print to std::cout', N('print', { stream: 'std::cout', n: 1 })), L('std::println', C('std::println', 1, { a0: '"hello"' }))], (n) => n.t === 'print' || has(/\bcout\b|\bcin\b|std::print|printf|puts|ostream/)(n)],
    'Numerics and time': [[L('std::sqrt', C('std::sqrt', 1)), L('Random engine', V('std::mt19937', 'rng', '()', { a0: '42' }, 1)), L('steady_clock::now', C('std::chrono::steady_clock::now'))], has(/\b(sqrt|pow|sin|cos|exp|log|hypot)\b|chrono|mt19937|random_device|uniform_|numbers::/)],
  };
  BP.CONCEPT_RULES = R;

  // walk the concept tree, attaching presets and ids
  const all = [];
  (function walk(c, parent, depth) {
    c.parent = parent; c.depth = depth; c.id = all.length; all.push(c);
    c.c = c.c || [];
    if (R[c.n]) { c.presets = R[c.n][0]; c.test = R[c.n][1]; }
    c.c.forEach((k) => walk(k, c, depth + 1));
  })(BP.CONCEPTS, null, 0);
  BP.conceptList = all;
  BP.conceptByName = new Map(all.map((c) => [c.n, c]));

  // find every concept a project uses: Map(concept id -> [{g, node}])
  BP.analyze = function (proj) {
    const uses = new Map(all.map((c) => [c.id, []]));
    const funcNames = new Map();
    for (const g of proj.graphs) for (const n of g.nodes) if (n.t === 'func') funcNames.set(n.p.name, (funcNames.get(n.p.name) || 0) + 1);
    for (const g of proj.graphs) {
      const I = BP.index(g);
      // nodes inside class bodies, and declared types of locals
      const inClass = new Set(), declared = new Map();
      const walkChain = (n, key, set) => { let l = I.outL.get(n.id + ':' + key); const seen = new Set(); while (l && l[0] && !seen.has(l[0].b)) { const m = I.byId.get(l[0].b); seen.add(m.id); set.add(m.id); for (const q of BP.pinsOf(m).xouts) if (q.k !== 'next') walkChain(m, q.k, set); l = I.outL.get(m.id + ':next'); } };
      for (const n of g.nodes) if (n.t === 'class') walkChain(n, 'body', inClass);
      for (const n of g.nodes) if (n.t === 'var') declared.set(n.p.name, n.p.pre);
      const ctx = {
        src: (n, k) => { const l = I.inL.get(n.id + ':' + k); return l ? I.byId.get(l.a) : null; },
        local: () => g.kind !== 'file',
        inClass: (n) => inClass.has(n.id),
        overloaded: (n) => funcNames.get(n.p.name) > 1,
        recursive: (n) => g.kind === 'func' && g.name.split('::').pop() === n.p.fn,
        first: (n, key, t) => { const l = I.outL.get(n.id + ':' + key); const m = l && l[0] && I.byId.get(l[0].b); return !!m && m.t === t; },
        implicit: (n) => {
          const s = ctx.src(n, 'v'), pre = n.p.pre.replace(/\b(const|static|constexpr|inline)\b/g, '').trim();
          if (/auto|decltype/.test(pre)) return false;
          if (s && s.t === 'get' && declared.has(s.p.name)) { const o = declared.get(s.p.name).replace(/\b(const|static|constexpr|inline)\b/g, '').trim(); return !/auto/.test(o) && o !== pre; }
          const d = n.d && n.d.v; return !!d && /^(float|double|long double)$/.test(pre) && /^-?\d+$/.test(d);
        },
      };
      for (const n of g.nodes) for (const c of all) if (c.test) { let ok = false; try { ok = c.test(n, ctx); } catch (e) { ok = false; } if (ok) uses.get(c.id).push({ g: g.id, node: n.id }); }
    }
    // a branch counts as covered when all of its children are
    const covered = new Set();
    (function up(c) { c.c.forEach(up); if (c.c.length ? c.c.every((k) => covered.has(k.id)) : uses.get(c.id).length) covered.add(c.id); })(BP.CONCEPTS);
    return { uses, covered };
  };
})(window.BP = window.BP || {});
