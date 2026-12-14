// The node reference, written from the registry (used by the Help panel and by test/gen_docs.mjs).
import { allTypes, CATEGORIES, KINDS } from '../core/registry.js';

export function nodeReference() {
  const types = () => allTypes().filter((t) => !t.hidden);
  const L = ['# Node reference', '', `${types().length} node types in ${Object.keys(CATEGORIES).length} categories. Pins: ${Object.values(KINDS).map((k) => k.label).join(', ')}. Every number knob can be modulated unless noted.`, ''];
  for (const [c, meta] of Object.entries(CATEGORIES)) {
    const ts = types().filter((t) => t.cat === c); if (!ts.length) continue;
    L.push(`## ${meta.label}`, '');
    for (const t of ts) {
      L.push(`### ${t.type}`, '', t.doc || '', '');
      const pins = [...t.ins.map((p) => `in: ${p.name} (${KINDS[p.kind].label})`), ...t.outs.map((p) => `out: ${p.name} (${KINDS[p.kind].label})`)];
      if (pins.length) L.push('Pins: ' + pins.join(' · '), '');
      if (t.params.length) {
        L.push('| Param | Kind | Default | Range |', '|---|---|---|---|');
        for (const p of t.params) {
          const kind = p.opts ? 'menu' : { f: 'number', i: 'whole number', b: 'switch', c: 'colour', s: p.code ? 'code (' + p.code + ')' : 'text' }[p.kind];
          const def = p.opts ? p.opts[p.def] : p.kind === 'c' ? p.def.map((x) => +x.toFixed(2)).join(' ') : p.kind === 's' ? (p.code ? '(example code)' : JSON.stringify(String(p.def)).slice(0, 40)) : String(p.def);
          const rng = p.opts ? p.opts.join(', ') : p.kind === 'f' || p.kind === 'i' ? `${p.lo} … ${p.hi}` : '';
          L.push(`| \`${p.key}\` | ${kind}${p.mod ? '' : ' (fixed)'} | ${def.replace(/\|/g, '\\|')} | ${rng.replace(/\|/g, '\\|')} |`);
        }
        L.push('');
      }
    }
  }
  return L.join('\n');
}

