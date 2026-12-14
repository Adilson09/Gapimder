/* Importer: C++ source -> blueprint project, using the tree-sitter C++ grammar.
   Every syntax node becomes a node; constructs with no dedicated node keep their exact
   text in a "C++ code" node, so the round trip never loses code. */
(function (BP) {
  const SKIP = new Set(['comment', ';', '{', '}']);
  const LIT = new Set(['number_literal', 'string_literal', 'char_literal', 'raw_string_literal', 'concatenated_string', 'true', 'false', 'null', 'this', 'user_defined_literal', 'nullptr']);
  const NAME = new Set(['identifier', 'qualified_identifier', 'field_identifier', 'template_function', 'namespace_identifier', 'type_identifier', 'operator_name', 'destructor_name', 'dependent_name', 'template_type', 'primitive_type']);
  const CASTS = new Set(['static_cast', 'dynamic_cast', 'const_cast', 'reinterpret_cast']);
  const STREAM = /^(std::)?(cout|cerr|clog|wcout|wcerr)$/;
  const sq = (s) => s.replace(/\s+/g, ' ').trim();

  BP.importCpp = function (srcIn, parser) {
    // tree-sitter's grammar predates C++20 modules: blank those lines out (same length) and re-add them as nodes
    const mods = [], exportsAt = new Set();
    let src = srcIn, depth = 0;
    src = src.replace(/("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\/\/[^\n]*|\/\*[\s\S]*?\*\/|[{}]|^[ \t]*(?:export[ \t]+)?(?:module|import)\b[^;\n]*;|\bexport[ \t]+(?=[\w{]))/gm, (m, _1, off) => {
      if (m === '{') { depth++; return m; }
      if (m === '}') { depth--; return m; }
      if (depth) return m;
      const t = m.trim();
      if (/^(export\s+)?(module|import)\b/.test(t)) { const mm = /^((?:export\s+)?(?:module|import))\s*(.*?);$/.exec(t); mods.push({ at: off, kw: mm[2] === ':private' ? 'module :private;' : mm[2] ? mm[1] : t, name: mm[2] }); return m.replace(/[^\n]/g, ' '); }
      if (/^export\s/.test(m)) { exportsAt.add(off + m.length); return m.replace(/[^\n]/g, ' '); }
      return m;
    });
    const tree = parser.parse(src);
    const text = (n) => src.slice(n.startIndex, n.endIndex);
    const named = (n) => n.namedChildren.filter((c) => c.type !== 'comment');
    const kids = (n) => { const a = []; for (let i = 0; i < n.childCount; i++) a.push(n.child(i)); return a; };
    const field = (n, f) => n.childForFieldName(f);
    const tok = (n, t) => kids(n).find((c) => !c.isNamed && c.type === t);
    const eq = (a, b) => !!a && !!b && a.startIndex === b.startIndex && a.endIndex === b.endIndex && a.type === b.type;
    const inner = (list) => { const t = text(list); return sq(t.slice(1, -1)); };

    const proj = { root: null, graphs: [] };
    const newGraph = (name, kind, owner) => { const g = { id: BP.uid('g'), name, kind, owner: owner || null, nodes: [], links: [] }; proj.graphs.push(g); return g; };
    const add = (g, t, p, d) => { const n = { id: BP.uid(), t, x: 0, y: 0, p: p || {}, d: d || {} }; g.nodes.push(n); return n; };
    const link = (g, a, ap, b, bp) => g.links.push({ a: a.id, ap, b: b.id, bp });
    const feed = (g, target, key, r) => { if (!r) return; if (r.lit != null) target.d[key] = r.lit; else link(g, r.node, r.key || 'o', target, key); };
    const raw = (g, ts, why) => add(g, 'raw', { code: text(ts).replace(/^\s+|\s+$/g, ''), why: why || ts.type.replace(/_/g, ' ') });
    const rawx = (g, ts, prec) => ({ node: add(g, 'rawexpr', { code: sq(text(ts)), prec: prec == null ? 0 : prec }) });

    function chainList(g, from, key, items) {
      let prev = from, pk = key;
      for (const n of items) { link(g, prev, pk, n, 'in'); prev = n; pk = 'next'; }
      return prev;
    }
    const chainInto = (g, from, key, tsList, mapper, scope) => chainList(g, from, key, tsList.flatMap((c) => mapper(g, c, scope)));

    // ---- declarations -------------------------------------------------------------
    function declName(d) {
      if (!d) return '';
      if (['identifier', 'field_identifier', 'type_identifier', 'operator_name', 'destructor_name'].includes(d.type)) return text(d);
      if (d.type === 'structured_binding_declarator') return named(d).map(text).join(', ');
      if (d.type === 'qualified_identifier') return declName(field(d, 'name'));
      const c = field(d, 'declarator') || field(d, 'name') || named(d).slice(-1)[0];
      return c ? declName(c) : '';
    }
    // the declarator that names a function (also through "int (*f(int))(int)" and "operator T()")
    function funcDeclarator(d) {
      while (d) {
        if (d.type === 'operator_cast') return d;
        if (d.type === 'function_declarator') {
          const nm = field(d, 'declarator');
          if (nm && /identifier|operator_name|destructor_name|template_function|qualified/.test(nm.type)) return d;
          d = nm;
          continue;
        }
        if (!/pointer_declarator|reference_declarator|attributed_declarator|parenthesized_declarator/.test(d.type)) return null;
        d = field(d, 'declarator') || named(d).slice(-1)[0];
      }
      return null;
    }
    const paramNames = (pl) => named(pl).map((q) => declName(field(q, 'declarator')) || (q.type === 'variadic_parameter_declaration' ? '...' : '')).filter(Boolean);

    function funcNode(g, ts, fd, scope) {
      const isCast = fd.type === 'operator_cast', afd = isCast ? field(fd, 'declarator') : fd;
      const params = field(afd, 'parameters'), nameNode = isCast ? null : field(fd, 'declarator');
      const ks = kids(ts);
      const stop = ks.find((c) => ['field_initializer_list', 'compound_statement', 'default_method_clause', 'delete_method_clause', 'pure_virtual_clause', 'try_statement'].includes(c.type) || (!c.isNamed && (c.type === ';' || c.type === '=')) && c.startIndex >= params.endIndex);
      const p = { pre: sq(src.slice(ts.startIndex, fd.startIndex)), name: sq(isCast ? src.slice(fd.startIndex, params.startIndex) : text(nameNode)), params: inner(params), post: sq(src.slice(params.endIndex, stop ? stop.startIndex : fd.endIndex)) };
      const fil = ks.find((c) => c.type === 'field_initializer_list');
      if (fil) p.inits = sq(text(fil).replace(/^:/, ''));
      const body = field(ts, 'body');
      if (ks.some((c) => c.type === 'default_method_clause')) p.body = 'default';
      else if (ks.some((c) => c.type === 'delete_method_clause')) p.body = 'delete';
      else if (ks.some((c) => c.type === 'pure_virtual_clause') || /=\s*0\s*;$/.test(text(ts))) p.body = 'pure';
      else if (body && body.type === 'compound_statement') {
        const full = (scope.length ? scope.join('::') + '::' : '') + p.name;
        const fg = newGraph(full, 'func', null);
        const en = add(fg, 'entry', { name: full, params: paramNames(params), sig: p.params });
        chainInto(fg, en, 'next', named(body), stmtItem);
        p.body = 'graph'; p.graph = fg.id;
        const n = add(g, 'func', p);
        fg.owner = n.id;
        return n;
      } else if (body) return raw(g, ts, 'function-try-block');
      else p.body = 'none';
      return add(g, 'func', p);
    }
    function classNode(g, spec, scope, declText) {
      const name = field(spec, 'name'), body = field(spec, 'body');
      const p = { key: kids(spec)[0].type, name: name ? sq(text(name)) : '' };
      if (!body) { p.fwd = true; return add(g, 'class', p); }
      const vs = named(spec).find((c) => c.type === 'virtual_specifier'); if (vs) p.final = true;
      const at = named(spec).filter((c) => c.type === 'attribute_declaration' || c.type === 'alignas_qualifier'); if (at.length) p.attrs = at.map(text).join(' ');
      const bc = named(spec).find((c) => c.type === 'base_class_clause'); if (bc) p.bases = sq(text(bc).replace(/^:/, ''));
      if (declText) p.decl = declText;
      const n = add(g, 'class', p);
      chainInto(g, n, 'body', kids(body), memberItem, [...scope, p.name.replace(/<.*/, '')]);
      return n;
    }
    function enumNode(g, spec) {
      const name = field(spec, 'name'), base = field(spec, 'base'), body = field(spec, 'body');
      const kw = sq(src.slice(spec.startIndex, name ? name.startIndex : (base || body || spec).startIndex));
      return add(g, 'enum', { kw, name: name ? text(name) : '', base: base ? sq(text(base)) : '', items: body ? inner(body) : null });
    }
    // variable declarations (one node per declarator), prototypes, classes with declarators
    function declaration(g, ts, scope, isField) {
      const ds = kids(ts).filter((c, i) => ts.fieldNameForChild(i) === 'declarator');
      const type = field(ts, 'type');
      if (type && /class_specifier|struct_specifier|union_specifier/.test(type.type) && field(type, 'body')) {
        if (!ds.length) return [classNode(g, type, scope)];
        if (src.slice(ts.startIndex, type.startIndex).trim()) return [raw(g, ts, 'class with specifiers')];
        return [classNode(g, type, scope, sq(src.slice(type.endIndex, ts.endIndex).replace(/;\s*$/, '')))];
      }
      if (type && type.type === 'enum_specifier' && field(type, 'body') && !ds.length) return [enumNode(g, type)];
      if (!ds.length) return [raw(g, ts, 'declaration')];
      const pre = sq(src.slice(ts.startIndex, ds[0].startIndex));
      const out = [];
      for (const d0 of ds) {
        const fd = d0.type !== 'init_declarator' && funcDeclarator(d0);
        // "vector<int> g(n);" in a function body parses like a prototype whose parameter types are
        // variable names. A block-scope "prototype" whose every parameter is one bare name is a variable.
        const vq = fd && fd.type === 'function_declarator' && ts.parent && ts.parent.type === 'compound_statement' && /^\w+$/.test(text(field(fd, 'declarator'))) ? named(field(fd, 'parameters')) : [];
        const bare = (q) => q.type === 'parameter_declaration' && !field(q, 'declarator') && /^([a-z_]\w*|[A-Z][A-Z0-9_]*)$/.test(text(q)) && !/^(int|char|bool|float|double|long|short|unsigned|signed|auto|void|size_t)$/.test(text(q));
        const vexing = vq.length > 0 && vq.some(bare) && vq.every((q) => bare(q) || /\(/.test(text(q)));
        if (vexing) {
          const nm = text(field(fd, 'declarator'));
          const n = add(g, 'var', { pre, decl: nm, name: nm, init: '()', n: vq.length });
          vq.forEach((q, i) => feed(g, n, 'a' + i, /^(true|false|nullptr)$/.test(text(q)) ? { lit: text(q) } : bare(q) ? { node: add(g, 'get', { name: text(q) }) } : { node: add(g, 'rawexpr', { code: sq(text(q)), prec: 16, why: 'constructor argument the parser read as a type' }) }));
          out.push(n); continue;
        }
        if (fd && ds.length === 1) { out.push(funcNode(g, ts, fd, scope)); continue; }
        if (fd) return [raw(g, ts, 'several prototypes in one declaration')];
        const isInit = d0.type === 'init_declarator';
        const d = isInit ? field(d0, 'declarator') : d0;
        const p = { pre, decl: sq(text(d)), name: declName(d), init: 'none' };
        let value = isInit ? field(d0, 'value') : !isField ? field(ts, 'value') : null, hasEq = isInit ? !!tok(d0, '=') : !!value && !!tok(ts, '=');
        if (isField) {
          value = field(ts, 'default_value');
          hasEq = !!tok(ts, '=');
          const bf = named(ts).find((c) => c.type === 'bitfield_clause'); if (bf) p.bits = sq(text(bf).replace(/^:/, ''));
          if (!value) { const il = named(ts).find((c) => c.type === 'initializer_list' && c.startIndex > d.endIndex); if (il) value = il; }
        }
        const n = add(g, 'var', p);
        if (value) {
          if (hasEq) { p.init = '='; feed(g, n, 'v', ex(g, value)); }
          else {
            p.init = value.type === 'argument_list' ? '()' : '{}';
            const args = named(value); p.n = args.length;
            args.forEach((a, i) => feed(g, n, 'a' + i, ex(g, a)));
          }
        }
        out.push(n);
      }
      return out;
    }
    function templateNode(g, ts, scope, itemFn) {
      const params = field(ts, 'parameters');
      const rq = named(ts).find((c) => c.type === 'requires_clause');
      const n = add(g, 'template', { params: params ? inner(params) : '', requires: rq ? sq(text(rq).replace(/^requires\s*/, '')) : '' });
      const decl = named(ts).filter((c) => !eq(c, params) && !eq(c, rq));
      chainInto(g, n, 'decl', decl, itemFn, scope);
      return n;
    }
    function ppNode(g, ts, scope, itemFn) {
      if (ts.type === 'preproc_include') return add(g, 'include', { path: sq(text(field(ts, 'path'))) });
      if (ts.type === 'preproc_def') { const v = field(ts, 'value'); return add(g, 'define', { name: text(field(ts, 'name')), params: null, value: v ? text(v).trim() : '' }); }
      if (ts.type === 'preproc_function_def') { const v = field(ts, 'value'); return add(g, 'define', { name: text(field(ts, 'name')), params: inner(field(ts, 'parameters')), value: v ? text(v).trim() : '' }); }
      if (ts.type === 'preproc_call') return add(g, 'directive', { text: text(ts).trim() });
      if (ts.type === 'preproc_if' || ts.type === 'preproc_ifdef') {
        const alt = field(ts, 'alternative');
        if (alt && alt.type !== 'preproc_else') return raw(g, ts, '#elif chain');
        const kw = kids(ts)[0].type, cond = field(ts, 'condition') || field(ts, 'name');
        const n = add(g, 'ppif', { kw, cond: sq(text(cond)) });
        const body = named(ts).filter((c) => !eq(c, cond) && !eq(c, alt) && c.type !== 'comment');
        chainInto(g, n, 'then', body, itemFn, scope);
        if (alt) chainInto(g, n, 'else', named(alt), itemFn, scope);
        return n;
      }
      return raw(g, ts, 'preprocessor');
    }

    // namespace-scope items
    function declItem(g, ts, scope) {
      const r = declItem0(g, ts, scope);
      if (exportsAt.has(ts.startIndex) && r.length) { const e = add(g, 'export', {}); chainList(g, e, 'body', r); return [e]; }
      return r;
    }
    function declItem0(g, ts, scope) {
      if (!ts.isNamed || SKIP.has(ts.type)) return [];
      switch (ts.type) {
        case 'preproc_include': case 'preproc_def': case 'preproc_function_def': case 'preproc_call': case 'preproc_if': case 'preproc_ifdef':
          return [ppNode(g, ts, scope, declItem)];
        case 'namespace_definition': {
          const nm = field(ts, 'name'), body = field(ts, 'body');
          const n = add(g, 'namespace', { name: nm ? sq(text(nm)) : '', pre: sq(src.slice(ts.startIndex, kids(ts).find((c) => c.type === 'namespace').startIndex)) });
          chainInto(g, n, 'body', body ? kids(body) : [], declItem, [...scope, n.p.name]);
          return [n];
        }
        case 'namespace_alias_definition': return [add(g, 'alias', { kw: 'namespace', name: text(field(ts, 'name')), type: sq(text(ts).replace(/^namespace\s+\w+\s*=\s*|;\s*$/g, '')) })];
        case 'using_declaration': return [add(g, 'using', { what: sq(text(ts).replace(/^using\s+|;\s*$/g, '')) })];
        case 'alias_declaration': { const at = named(ts).filter((c) => c.type === 'attribute_declaration').map(text).join(' '); return [add(g, 'alias', { kw: 'using', name: text(field(ts, 'name')), type: sq(text(field(ts, 'type'))), attrs: at })]; }
        case 'type_definition': return [add(g, 'alias', { kw: 'typedef', type: sq(text(ts).replace(/^typedef\s+|;\s*$/g, '')) })];
        case 'template_declaration': return [templateNode(g, ts, scope, declItem)];
        case 'concept_definition': { const n = add(g, 'concept', { name: text(field(ts, 'name')) }); feed(g, n, 'c', ex(g, named(ts).slice(-1)[0])); return [n]; }
        case 'function_definition': { const fd = funcDeclarator(field(ts, 'declarator')); return [fd ? funcNode(g, ts, fd, scope) : raw(g, ts, 'function')]; }
        case 'declaration': return declaration(g, ts, scope, false);
        case 'class_specifier': case 'struct_specifier': case 'union_specifier': return [classNode(g, ts, scope)];
        case 'enum_specifier': return [enumNode(g, ts)];
        case 'static_assert_declaration': return [staticAssert(g, ts)];
        case 'linkage_specification': {
          const n = add(g, 'linkage', { lang: text(field(ts, 'value')) }), body = field(ts, 'body');
          chainInto(g, n, 'body', body.type === 'declaration_list' ? kids(body) : [body], declItem, scope);
          return [n];
        }
        case 'expression_statement': return [raw(g, ts, 'statement at namespace scope')];
        default: return [raw(g, ts, ts.type === 'ERROR' ? 'not parsed' : null)];
      }
    }
    function staticAssert(g, ts) { const m = field(ts, 'message'); const n = add(g, 'static_assert', { msg: m ? text(m) : '' }); feed(g, n, 'c', ex(g, field(ts, 'condition'))); return n; }
    // class members
    let pendingAccess = null;
    function memberItem(g, ts, scope) {
      if (ts.type === 'access_specifier') return [add(g, 'access', { level: text(ts) })];
      if (!ts.isNamed || SKIP.has(ts.type)) return [];
      if (ts.type === 'field_declaration') return declaration(g, ts, scope, true);
      if (ts.type === 'friend_declaration') return [add(g, 'friend', { text: sq(src.slice(kids(ts)[1].startIndex, ts.endIndex)) })];
      if (ts.type === 'template_declaration') return [templateNode(g, ts, scope, memberItem)];
      if (ts.type === 'declaration') return declaration(g, ts, scope, true);
      return declItem(g, ts, scope);
    }

    // ---- statements -------------------------------------------------------------
    const body = (ts) => (ts.type === 'compound_statement' ? kids(ts) : [ts]);
    function condInto(g, n, cc) {
      const init = field(cc, 'initializer'), value = field(cc, 'value') || field(cc, 'condition') || named(cc).slice(-1)[0];
      if (init) { n.p.hasInit = true; chainInto(g, n, 'init', named(init), stmtItem); }
      if (/declaration/.test(value.type)) {
        if (init) n.p.condText = sq(text(value));
        else { n.p.condDecl = true; chainList(g, n, 'init', declaration(g, value, [], false)); }
      } else feed(g, n, 'c', ex(g, value));
    }
    function stmtItem(g, ts, scope) {
      if (!ts.isNamed || SKIP.has(ts.type)) return [];
      scope = scope || [];
      switch (ts.type) {
        case 'compound_statement': { const n = add(g, 'block'); chainInto(g, n, 'body', kids(ts), stmtItem); return [n]; }
        case 'declaration': return declaration(g, ts, scope, false);
        case 'expression_statement': {
          const e = named(ts)[0];
          if (!e) return [];
          if (e.type === 'assignment_expression') { const n = add(g, 'set', { op: text(field(e, 'operator')) }); feed(g, n, 't', ex(g, field(e, 'left'))); feed(g, n, 'v', ex(g, field(e, 'right'))); return [n]; }
          const chain = []; let c = e;
          while (c.type === 'binary_expression' && text(field(c, 'operator')) === '<<') { chain.unshift(field(c, 'right')); c = field(c, 'left'); }
          if (chain.length && STREAM.test(text(c))) { const n = add(g, 'print', { stream: text(c), n: chain.length }); chain.forEach((a, i) => feed(g, n, 'a' + i, ex(g, a))); return [n]; }
          const n = add(g, 'eval'); feed(g, n, 'e', ex(g, e)); return [n];
        }
        case 'if_statement': {
          const mode = kids(ts).find((c) => c.type === 'constexpr' || c.type === 'consteval');
          const n = add(g, 'if', mode ? { mode: mode.type } : {});
          condInto(g, n, field(ts, 'condition'));
          chainInto(g, n, 'true', body(field(ts, 'consequence')), stmtItem);
          const alt = field(ts, 'alternative');
          if (alt) chainInto(g, n, 'false', body(named(alt)[0]), stmtItem);
          return [n];
        }
        case 'switch_statement': {
          const b = field(ts, 'body'), cases = named(b);
          if (cases.some((c) => c.type !== 'case_statement')) return [raw(g, ts, 'switch with code outside cases')];
          const n = add(g, 'switch', { cases: cases.map((c) => (field(c, 'value') ? 'case ' + sq(text(field(c, 'value'))) : 'default')).join('\n') });
          condInto(g, n, field(ts, 'condition'));
          cases.forEach((c, i) => chainInto(g, n, 'c' + i, kids(c).filter((k) => k.isNamed && !eq(k, field(c, 'value'))), stmtItem));
          return [n];
        }
        case 'while_statement': { const n = add(g, 'while'); condInto(g, n, field(ts, 'condition')); chainInto(g, n, 'body', body(field(ts, 'body')), stmtItem); return [n]; }
        case 'do_statement': { const n = add(g, 'dowhile'); feed(g, n, 'c', ex(g, field(ts, 'condition'))); chainInto(g, n, 'body', body(field(ts, 'body')), stmtItem); return [n]; }
        case 'for_statement': {
          const n = add(g, 'for'), init = field(ts, 'initializer'), c = field(ts, 'condition'), u = field(ts, 'update');
          if (init) chainList(g, n, 'init', init.type === 'declaration' ? declaration(g, init, scope, false) : [(() => { const e = add(g, 'eval'); feed(g, e, 'e', ex(g, init)); return e; })()]);
          if (c) feed(g, n, 'c', ex(g, c));
          if (u) feed(g, n, 's', ex(g, u));
          chainInto(g, n, 'body', body(field(ts, 'body')), stmtItem);
          return [n];
        }
        case 'for_range_loop': {
          const d = field(ts, 'declarator'), init = field(ts, 'initializer');
          const lp = kids(ts).find((c) => c.type === '(');
          const start = init ? init.endIndex : lp.endIndex;
          const n = add(g, 'rangefor', { decl: sq(src.slice(start, d.endIndex)), names: declName(d) });
          if (init) { n.p.hasInit = true; chainInto(g, n, 'init', named(init), stmtItem); }
          feed(g, n, 'r', ex(g, field(ts, 'right')));
          chainInto(g, n, 'body', body(field(ts, 'body')), stmtItem);
          return [n];
        }
        case 'return_statement': case 'co_return_statement': case 'co_yield_statement': {
          const v = named(ts)[0], kw = ts.type === 'return_statement' ? 'return' : ts.type.replace('_statement', '');
          const n = add(g, 'ret', { kw, hasValue: !!v }); if (v) feed(g, n, 'v', ex(g, v)); return [n];
        }
        case 'break_statement': return [add(g, 'break')];
        case 'continue_statement': return [add(g, 'continue')];
        case 'goto_statement': return [add(g, 'goto', { label: text(field(ts, 'label')) })];
        case 'labeled_statement': { const lb = field(ts, 'label'); return [add(g, 'label', { name: text(lb) }), ...named(ts).filter((c) => !eq(c, lb)).flatMap((c) => stmtItem(g, c, scope))]; }
        case 'try_statement': {
          const cl = named(ts).filter((c) => c.type === 'catch_clause');
          const n = add(g, 'try', { catches: cl.map((c) => inner(field(c, 'parameters'))).join('\n') });
          chainInto(g, n, 'try', body(field(ts, 'body')), stmtItem);
          cl.forEach((c, i) => chainInto(g, n, 'h' + i, body(field(c, 'body')), stmtItem));
          return [n];
        }
        case 'throw_statement': { const v = named(ts)[0]; const n = add(g, 'throw', { hasValue: !!v }); if (v) feed(g, n, 'v', ex(g, v)); return [n]; }
        case 'attributed_statement': {
          const at = named(ts).filter((c) => c.type === 'attribute_declaration'), s = named(ts).slice(-1)[0];
          const n = add(g, 'attr', { attrs: at.map(text).join(' ') });
          if (s && s.type !== 'attribute_declaration' && !(s.type === 'expression_statement' && !named(s).length)) chainInto(g, n, 'stmt', [s], stmtItem);
          return [n];
        }
        case 'static_assert_declaration': return [staticAssert(g, ts)];
        case 'preproc_include': case 'preproc_def': case 'preproc_function_def': case 'preproc_call': case 'preproc_if': case 'preproc_ifdef':
          return [ppNode(g, ts, scope, stmtItem)];
        default: return declItem(g, ts, scope);
      }
    }

    // ---- expressions --------------------------------------------------------------
    function ex(g, ts) {
      if (!ts) return null;
      const t = ts.type;
      if (t === 'parenthesized_expression' || t === 'condition_clause') return ex(g, named(ts)[0]);
      if (LIT.has(t)) return { lit: text(ts) };
      if (NAME.has(t)) return { node: add(g, 'get', { name: sq(text(ts)) }) };
      const one = (tt, p, pins) => { const n = add(g, tt, p); for (const k in pins) feed(g, n, k, ex(g, pins[k])); return { node: n }; };
      switch (t) {
        case 'binary_expression': return one('binop', { op: text(field(ts, 'operator')) }, { a: field(ts, 'left'), b: field(ts, 'right') });
        case 'comma_expression': return one('binop', { op: ',' }, { a: field(ts, 'left'), b: field(ts, 'right') });
        case 'unary_expression': case 'pointer_expression': return one('unary', { op: text(field(ts, 'operator')) }, { a: field(ts, 'argument') });
        case 'co_await_expression': return one('unary', { op: 'co_await' }, { a: field(ts, 'argument') });
        case 'update_expression': { const o = field(ts, 'operator'), a = field(ts, 'argument'); return one('incdec', { op: text(o), prefix: o.startIndex < a.startIndex }, { a }); }
        case 'assignment_expression': return one('assign', { op: text(field(ts, 'operator')) }, { t: field(ts, 'left'), v: field(ts, 'right') });
        case 'conditional_expression': return field(ts, 'consequence') ? one('cond', {}, { c: field(ts, 'condition'), a: field(ts, 'consequence'), b: field(ts, 'alternative') }) : rawx(g, ts, 2);
        case 'call_expression': {
          const f = field(ts, 'function'), args = named(field(ts, 'arguments') || ts).filter((c) => !eq(c, f));
          if (f.type === 'template_function' && CASTS.has(text(field(f, 'name'))) && args.length === 1)
            return one('cast', { kind: text(field(f, 'name')), type: inner(field(f, 'arguments')) }, { v: args[0] });
          let n;
          if (f.type === 'field_expression') { n = add(g, 'call', { method: sq(text(field(f, 'field'))), op: text(field(f, 'operator')), n: args.length }); feed(g, n, 't', ex(g, field(f, 'argument'))); }
          else if (NAME.has(f.type)) n = add(g, 'call', { fn: sq(text(f)), n: args.length });
          else { n = add(g, 'call', { n: args.length }); feed(g, n, 'f', ex(g, f)); }
          args.forEach((a, i) => feed(g, n, 'a' + i, ex(g, a)));
          return { node: n };
        }
        case 'field_expression': return one('member', { op: text(field(ts, 'operator')), name: sq(text(field(ts, 'field'))) }, { t: field(ts, 'argument') });
        case 'subscript_expression': {
          const idx = named(field(ts, 'indices') || ts).filter((c) => !eq(c, field(ts, 'argument')));
          const n = add(g, 'index', { n: idx.length || 1 }); feed(g, n, 't', ex(g, field(ts, 'argument'))); idx.forEach((a, i) => feed(g, n, 'i' + i, ex(g, a))); return { node: n };
        }
        case 'cast_expression': return one('cast', { kind: 'c', type: sq(text(field(ts, 'type'))) }, { v: field(ts, 'value') });
        case 'sizeof_expression': case 'alignof_expression': {
          const op = ts.type === 'sizeof_expression' ? (/^sizeof\s*\.\.\./.test(text(ts)) ? 'sizeof...' : 'sizeof') : kids(ts)[0].type;
          const ty = field(ts, 'type');
          if (op === 'sizeof...') return { node: add(g, 'typeop', { op, type: sq(text(named(ts)[0])) }) };
          if (ty) return { node: add(g, 'typeop', { op, type: sq(text(ty)) }) };
          return one('typeop', { op }, { e: field(ts, 'value') || named(ts)[0] });
        }
        case 'new_expression': {
          const a = field(ts, 'arguments');
          const n = add(g, 'new', { head: sq(src.slice(ts.startIndex, a ? a.startIndex : ts.endIndex)), init: a ? (a.type === 'argument_list' ? '()' : '{}') : '', n: a ? named(a).length : 0 });
          if (a) named(a).forEach((x, i) => feed(g, n, 'a' + i, ex(g, x)));
          return { node: n };
        }
        case 'delete_expression': return one('delete', { array: /^(::\s*)?delete\s*\[\s*\]/.test(text(ts)) }, { p: named(ts).slice(-1)[0] });
        case 'lambda_expression': {
          const cap = field(ts, 'captures'), tp = field(ts, 'template_parameters'), dc = field(ts, 'declarator'), b = field(ts, 'body');
          const lg = newGraph('lambda', 'lambda', null);
          const pl = dc && field(dc, 'parameters');
          const en = add(lg, 'entry', { name: 'Lambda', params: pl ? paramNames(pl) : [], sig: pl ? inner(pl) : '' });
          chainInto(lg, en, 'next', kids(b), stmtItem);
          const n = add(g, 'lambda', { capture: sq(text(cap)), tparams: tp ? sq(text(tp)) : '', decl: dc ? sq(text(dc)) : '', graph: lg.id });
          lg.owner = n.id; lg.name = 'lambda in ' + g.name;
          return { node: n };
        }
        case 'initializer_list': { const a = named(ts); const n = add(g, 'initlist', { n: a.length }); a.forEach((x, i) => feed(g, n, 'a' + i, ex(g, x))); return { node: n }; }
        case 'compound_literal_expression': {
          const v = field(ts, 'value'), a = named(v);
          const n = add(g, 'construct', { type: sq(text(field(ts, 'type'))), brace: v.type === 'initializer_list', n: a.length }); a.forEach((x, i) => feed(g, n, 'a' + i, ex(g, x))); return { node: n };
        }
        case 'fold_expression': {
          const l = field(ts, 'left'), r = field(ts, 'right'), op = text(field(ts, 'operator'));
          if (l && r) return one('fold', { op, form: 'bright' }, { a: l, b: r });
          return l ? one('fold', { op, form: 'right' }, { a: l }) : one('fold', { op, form: 'left' }, { a: r });
        }
        case 'parameter_pack_expansion': return one('expand', {}, { a: field(ts, 'pattern') || named(ts)[0] });
        case 'requires_expression': return { node: add(g, 'requires', { text: sq(text(ts)) }) };
        case 'initializer_pair': { const d = field(ts, 'designator'); return one('desig', { field: sq(src.slice(ts.startIndex, field(ts, 'value').startIndex).replace(/=\s*$/, '')) }, { v: field(ts, 'value') }); }
        default: { const r = rawx(g, ts, ts.type === 'requires_clause' ? 17 : 0); r.node.p.why = ts.type.replace(/_/g, ' '); return r; }
      }
    }

    // ---- build the translation unit -------------------------------------------------------
    const fg = newGraph('Translation unit', 'file');
    proj.root = fg.id;
    const root = add(fg, 'file');
    const top = kids(tree.rootNode).filter((c) => c.isNamed && !SKIP.has(c.type));
    const items = [];
    let mi = 0;
    for (const c of top) {
      while (mi < mods.length && mods[mi].at < c.startIndex) { const m = mods[mi++]; items.push(add(fg, 'module', { kw: m.kw, name: m.name })); }
      items.push(...declItem(fg, c, []));
    }
    while (mi < mods.length) { const m = mods[mi++]; items.push(add(fg, 'module', { kw: m.kw, name: m.name })); }
    chainList(fg, root, 'next', items);
    for (const g of proj.graphs) BP.layout(g);
    proj.stats = { errors: (function count(n) { let k = n.type === 'ERROR' || n.isMissing ? 1 : 0; for (const c of n.children) k += count(c); return k; })(tree.rootNode) };
    return proj;
  };
})(window.BP = window.BP || {});
