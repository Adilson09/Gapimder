/* Recipe: turn a blueprint project into numbered, human-readable build instructions.
   BP.recipe(proj) walks every graph along its exec wires, the same way the compiler does,
   and describes each node: which node to add, what to type into it, what to wire into its
   pins (shown as the C++ that flows in) and what goes on each of its exec outputs.
   It works on any project, so the steps always match the graph on screen. */
(function (BP) {
  const T = BP.types;
  const short = (s, n) => { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > (n || 120) ? s.slice(0, (n || 120) - 1) + '…' : s; };
  const c = (s) => '`' + short(s).replace(/`/g, "'") + '`';

  BP.recipe = function (proj) {
    const C = BP.compile(proj);
    const byG = new Map(proj.graphs.map((g) => [g.id, g]));
    const idx = new Map();
    const ix = (g) => { if (!idx.has(g.id)) idx.set(g.id, BP.index(g)); return idx.get(g.id); };
    const title = (n) => { try { return T[n.t].title(n.p || {}) || n.t; } catch (e) { return n.t; } };
    const sub = (n) => { try { return T[n.t].sub ? T[n.t].sub(n.p || {}) || '' : ''; } catch (e) { return ''; } };
    const x = (g, n, key) => { try { return C.expr(g, n, key); } catch (e) { return null; } };
    const srcOf = (g, n, key) => { const l = ix(g).inL.get(n.id + ':' + key); return l ? ix(g).byId.get(l.a) : null; };
    const seenGraphs = new Set();

    // "int i = 0", "vector<int> d(n, INF)", "Point p{1, 2}"
    function declText(g, n) {
      const p = n.p, args = () => Array.from({ length: +p.n || 0 }, (_, i) => x(g, n, 'a' + i) || '…').join(', ');
      return BP.joinDecl(p.pre, p.decl) + (p.init === '=' ? ' = ' + (x(g, n, 'v') || '…') : p.init === '{}' ? '{' + args() + '}' : p.init === '()' ? '(' + args() + ')' : '');
    }
    const kid = (label, steps) => ({ label, steps });

    function chain(g, from, key) {
      return C.chainNodes(g, from, key).map((m) => step(g, m));
    }
    function graphSteps(gid) {
      const sg = byG.get(gid); if (!sg) return [];
      seenGraphs.add(gid);
      const root = BP.rootOf(sg);
      return root ? chain(sg, root, 'next') : [];
    }
    function step(g, n) {
      const p = n.p || {}, at = { g: g.id, n: n.id };
      const S = (text, kids) => ({ text, at, kids: (kids || []).filter((k) => k.steps.length) });
      switch (n.t) {
        case 'var': {
          const ty = BP.joinDecl(p.pre, p.decl).replace(new RegExp('\\b' + (p.name || '').replace(/\W/g, '') + '\\b(?!.*\\b' + (p.name || '').replace(/\W/g, '') + '\\b)'), '').trim();
          const how = p.init === '=' ? `, set to ${c(x(g, n, 'v') || '…')}` : p.init === '()' || p.init === '{}' ? `, constructed with ${c(declText(g, n).slice(BP.joinDecl(p.pre, p.decl).length))}` : '';
          return S(`Add a **Variable** ${c(p.name || p.decl)} of type ${c(ty || p.pre)}${how}.`);
        }
        case 'set': return S(`Add a **Set${p.op && p.op !== '=' ? ' ' + p.op : ''}** node: ${c((x(g, n, 't') || '…') + ' ' + (p.op || '=') + ' ' + (x(g, n, 'v') || '…'))}.`);
        case 'eval': {
          const m = srcOf(g, n, 'e'), e = x(g, n, 'e') || '…';
          const what = !m ? 'Evaluate' : m.t === 'call' ? (m.p.method ? 'Call method' : 'Call') : m.t === 'incdec' ? (m.p.op === '++' ? 'Increment' : 'Decrement') : m.t === 'assign' ? 'Assign' : 'Evaluate';
          return S(`**${what}**: ${c(e)}.`);
        }
        case 'print': return S(`Add a **Print** node with ${+p.n || 0} value${+p.n === 1 ? '' : 's'}: ${c([p.stream || 'cout', ...Array.from({ length: +p.n || 0 }, (_, i) => x(g, n, 'a' + i) || '…')].join(' << '))}.`);
        case 'if': {
          const cond = p.condText || x(g, n, 'c') || (/consteval/.test(p.mode || '') ? p.mode : '…');
          return S(`Add a **Branch** on ${c(cond)}.`, [kid('Init', chain(g, n, 'init')), kid('True', chain(g, n, 'true')), kid('False', chain(g, n, 'false'))]);
        }
        case 'switch': return S(`Add a **Switch** on ${c(p.condText || x(g, n, 'c') || '…')}.`, BP.util.list(p.cases).map((lab, i) => kid(lab, chain(g, n, 'c' + i))));
        case 'while': return S(`Add a **While loop**, condition ${c(p.condText || x(g, n, 'c') || '…')}.`, [kid('Loop body', chain(g, n, 'body')), kid('Completed', [])]);
        case 'dowhile': return S(`Add a **Do-while loop**, repeating while ${c(x(g, n, 'c') || '…')}.`, [kid('Loop body', chain(g, n, 'body'))]);
        case 'for': {
          const init = C.chainNodes(g, n, 'init').map((m) => (m.t === 'var' ? declText(g, m) : x(g, m, 'e') || title(m))).join('; ');
          const parts = [init && 'Init ' + c(init), x(g, n, 'c') && 'Condition ' + c(x(g, n, 'c')), x(g, n, 's') && 'Step ' + c(x(g, n, 's'))].filter(Boolean);
          return S(`Add a **For loop**${parts.length ? ': ' + parts.join(', ') : ''}.`, [kid('Loop body', chain(g, n, 'body'))]);
        }
        case 'rangefor': return S(`Add a **For each** over ${c(x(g, n, 'r') || '…')}, element ${c(p.decl)}.`, [kid('Init', chain(g, n, 'init')), kid('Loop body', chain(g, n, 'body'))]);
        case 'ret': return S(p.hasValue ? `**${title(n)}** ${c(x(g, n, 'v') || '…')}.` : `**${title(n)}**.`);
        case 'break': return S('**Break** out of the loop.');
        case 'continue': return S('**Continue** with the next iteration.');
        case 'throw': return S(p.hasValue ? `**Throw** ${c(x(g, n, 'v') || '…')}.` : '**Throw** again (rethrow).');
        case 'try': return S('Add a **Try** node.', [kid('Try', chain(g, n, 'try')), ...BP.util.list(p.catches).map((h, i) => kid('catch (' + h + ')', chain(g, n, 'h' + i)))]);
        case 'block': return S('Add a **Block { }**.', [kid('Body', chain(g, n, 'body'))]);
        case 'raw': return S(`Add a **C++ code** node containing ${c(p.code, 90)}.`);
        case 'access': return S(`Mark the following members ${c(p.level + ':')}.`);
        case 'func': {
          const sig = `${p.name}(${p.params || ''})${p.post ? ' ' + p.post : ''}`;
          const ret = String(p.pre || '').trim();
          const head = `Add a **Function** ${c(sig)}${ret ? ' returning ' + c(ret) : ''}`;
          if (p.body === 'graph' && p.graph) return S(head + '; open its graph and build:', [kid('Graph ' + p.name, graphSteps(p.graph))]);
          return S(head + (p.body === 'none' ? ' (declaration only).' : ' (= ' + p.body + ').'));
        }
        case 'class': return S(`Add a **Class** node: ${c((p.key || 'class') + ' ' + (p.name || '') + (p.bases ? ' : ' + p.bases : ''))}.`, [kid('Body', chain(g, n, 'body'))]);
        default: {
          const ty = T[n.t] || { pins: () => ({}) };
          let pins = { ins: [], xouts: [] };
          try { pins = BP.pinsOf(n); } catch (e) { /* unknown */ }
          const ins = pins.ins.map((q) => { const v = x(g, n, q.k); return v ? `${q.label || q.k} = ${c(v)}` : ''; }).filter(Boolean);
          const s = sub(n);
          const kids = pins.xouts.filter((o) => o.k !== 'next').map((o) => kid(o.label || o.k, chain(g, n, o.k)));
          if (p.graph && byG.has(p.graph)) kids.push(kid('Graph', graphSteps(p.graph)));
          return S(`Add **${title(n)}**${s && s !== title(n) ? ' (' + c(s) + ')' : ''}${ins.length ? ': ' + ins.join(', ') : ''}.`, kids);
        }
      }
    }

    const root = byG.get(proj.root);
    seenGraphs.add(proj.root);
    const sections = [{ title: 'Top level (the translation unit)', steps: chain(root, BP.rootOf(root), 'next') }];
    // lambdas and anything not reached from the top level get their own section
    for (const g of proj.graphs) {
      if (seenGraphs.has(g.id)) continue;
      const owner = proj.graphs.find((h) => h.nodes.some((m) => m.id === g.owner));
      sections.push({ title: (g.kind === 'lambda' ? 'Lambda' : 'Graph') + ' ' + c(g.name) + (owner ? ' (inside ' + c(owner.name) + ')' : ''), steps: graphSteps(g.id) });
    }
    const nodes = proj.graphs.reduce((a, g) => a + g.nodes.length, 0);
    return { sections, nodes, graphs: proj.graphs.length, code: C.code };
  };

  // ---- renderers ------------------------------------------------------------------------------------
  BP.recipeMarkdown = function (rec) {
    const out = [];
    const list = (steps, depth) => steps.forEach((s, i) => {
      const pad = '   '.repeat(depth);
      out.push(`${pad}${i + 1}. ${s.text}`);
      for (const k of s.kids) { out.push(`${pad}   - **${k.label}:**`); list(k.steps, depth + 2); }
    });
    for (const sec of rec.sections) {
      if (!sec.steps.length) continue;
      out.push('', `**${sec.title}**`, '');
      list(sec.steps, 0);
    }
    return out.join('\n').replace(/^\n/, '');
  };
  BP.recipeHTML = function (rec, esc) {
    const inl = (t) => esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
    const list = (steps) => '<ol>' + steps.map((s) => `<li><span class="rs" data-g="${s.at.g}" data-n="${s.at.n}">${inl(s.text)}</span>` +
      s.kids.map((k) => `<div class="rk"><span class="rl">${esc(k.label)}</span>${list(k.steps)}</div>`).join('') + '</li>').join('') + '</ol>';
    return rec.sections.filter((s) => s.steps.length).map((s) => `<div class="rsec"><h4>${inl(s.title)}</h4>${list(s.steps)}</div>`).join('');
  };
})(window.BP = window.BP || {});
