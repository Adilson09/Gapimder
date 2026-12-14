// Read and write Infinite's line-based patch format ("infinite-patch 1"), the subset this app uses.
// Layout as documented in Infinite's docs/reference/patch-format.md: one record per line, free text last,
// unknown tags or node types are skipped with a warning instead of failing the load.
import { typeOf, shapeOf, paramOf, KINDS } from './registry.js';

const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n');
const unesc = (s) => String(s).replace(/\\(\\|n)/g, (_, c) => (c === 'n' ? '\n' : '\\'));
const num = (v) => (Number.isInteger(v) ? String(v) : String(+(+v).toFixed(6)));
const slotName = (label) => String(label || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/** Graph -> patch text. */
export function writePatch(g) {
  const L = ['infinite-patch 1', 'rev 2'];
  const t = g.transport;
  L.push(`transport ${num(t.bpm)} ${t.num} ${t.den} ${t.key} ${t.scale}`);
  L.push(`resolution ${g.res.w} ${g.res.h}`);
  for (const gl of g.globs) L.push(`glob ${gl.name} ${gl.text}`);
  for (const n of g.nodes.values()) {
    L.push(`node ${n.idx} ${n.cat} ${n.type}`);
    L.push(`  pos ${Math.round(n.x)} ${Math.round(n.y)}`);
    L.push(`  flags ${+n.flags.showParams} ${+n.flags.bypassed} ${+n.flags.mini} 0`);
    if (n.title) L.push(`  label ${esc(n.title)}`);
    for (const p of shapeOf(n).params) {
      const v = n.p[p.key];
      if (v === undefined) continue;
      if (p.kind === 'f') L.push(`  f ${p.key} ${num(v)}`);
      else if (p.kind === 'i') L.push(`  i ${p.key} ${p.opts ? p.opts[v] ?? v : Math.round(v)}`);
      else if (p.kind === 'b') L.push(`  b ${p.key} ${v ? 1 : 0}`);
      else if (p.kind === 'c') L.push(`  c ${p.key} ${v.map(num).join(' ')}`);
      else L.push(`  s ${p.key} ${esc(v)}`);
    }
    L.push('end');
  }
  for (const c of g.cables) L.push(`${KINDS[c.kind].tag} ${c.dst} ${c.slot} ${c.src}${c.out ? ' ' + c.out : ''}`);
  for (const m of g.mods) L.push(`mod ${m.dst} ${m.param} ${m.src} ${m.out} 0 1 0 ${num(m.lo)} ${num(m.hi)} ${m.enabled ? 1 : 0}`);
  for (const e of g.exprs) L.push(`expr ${e.dst} ${e.param} ${e.text}`);
  return L.join('\n') + '\n';
}

/**
 * Patch text -> graph (cleared first). Returns { warnings }. Accepts hand-written files:
 * `id` names in place of indices, slot and output names in place of numbers, no `pos` lines.
 */
export function readPatch(g, text) {
  const warnings = [];
  const lines = String(text).replace(/^﻿/, '').split(/\r?\n/);
  if (!/^infinite-patch\s+1\b/.test((lines.find((l) => l.trim() && !l.trim().startsWith('#')) || '').trim()))
    throw new Error('Not an Infinite patch: the first line must be "infinite-patch 1"');
  g.clear();
  const ids = new Map(); // id word or file index -> graph index
  const later = []; // wires, resolved once every node exists
  let cur = null, curOk = false, anyPos = false;
  const rest = (s, n) => s.trim().split(/\s+/).slice(n).join(' ');
  lines.forEach((raw, i) => {
    const line = raw.trim(), ln = i + 1;
    if (!line || line.startsWith('#')) return;
    const w = line.split(/\s+/), tag = w[0];
    if (cur) {
      if (tag === 'end') { cur = null; return; }
      if (!curOk) return;
      const n = cur;
      if (tag === 'pos') { n.x = +w[1]; n.y = +w[2]; n.hasPos = true; anyPos = true; return; }
      if (tag === 'id') { ids.set(w[1], n.idx); return; }
      if (tag === 'flags') { n.flags.showParams = w[1] !== '0'; n.flags.bypassed = w[2] === '1'; n.flags.mini = w[3] !== '0'; return; }
      if (tag === 'label') { n.title = unesc(rest(raw, 1)); return; }
      if (tag === 'uid') { n.uid = w[1]; return; }
      if (!'fibcs'.includes(tag) || tag.length !== 1) { warnings.push(`line ${ln}: unknown node line "${tag}" skipped`); return; }
      const key = w[1];
      let v;
      if (tag === 'f') v = parseFloat(w[2]);
      else if (tag === 'b') v = w[2] === '1' || w[2] === 'true';
      else if (tag === 'c') v = [+w[2], +w[3], +w[4]];
      else if (tag === 's') v = unesc(rest(raw, 2));
      else {
        const p = paramOf(n, key);
        const word = rest(raw, 2);
        if (p && p.opts && !/^-?\d+$/.test(word)) {
          const k = p.opts.findIndex((o) => o.toLowerCase() === word.toLowerCase());
          if (k < 0) { warnings.push(`line ${ln}: ${n.type} has no ${key} option "${word}" (options: ${p.opts.join(', ')})`); return; }
          v = k;
        } else v = parseInt(word, 10);
      }
      if (tag !== 's' && tag !== 'c' && !Number.isFinite(+v)) { warnings.push(`line ${ln}: bad value for ${key}`); return; }
      if (!paramOf(n, key) && !(key in n.p)) warnings.push(`line ${ln}: ${n.type} has no param "${key}"; kept`);
      n.p[key] = v;
      return;
    }
    switch (tag) {
      case 'infinite-patch': case 'rev': case 'blendfix': return;
      case 'transport': Object.assign(g.transport, { bpm: +w[1] || 120, num: +w[2] || 4, den: +w[3] || 4, key: w[4] || 'C', scale: rest(raw, 5) || 'Major' }); return;
      case 'resolution': g.res = { w: Math.max(16, +w[1] || 960), h: Math.max(16, +w[2] || 540) }; return;
      case 'glob': g.globs.push({ name: w[1], text: rest(raw, 2) }); return;
      case 'node': {
        const type = rest(raw, 3);
        if (!typeOf(type)) {
          warnings.push(`line ${ln}: node type "${type}" is not in this app; skipped`);
          cur = {}; curOk = false; return;
        }
        let idx = +w[1];
        if (!(idx >= 1) || g.nodes.has(idx)) { warnings.push(`line ${ln}: bad or repeated node index ${w[1]}; renumbered`); idx = undefined; }
        cur = g.addNode(type, 0, 0, {}, idx);
        cur.hasPos = false;
        ids.set(w[1], cur.idx);
        curOk = true;
        return;
      }
      case 'cable': case 'geo': case 'aud': case 'note': case 'mod': case 'expr':
        later.push({ tag, w, raw, ln }); return;
      default:
        warnings.push(`line ${ln}: "${tag}" records are not used by this app; skipped`);
    }
  });
  const nodeRef = (s) => (ids.has(s) ? ids.get(s) : null);
  for (const { tag, w, raw, ln } of later) {
    const dst = nodeRef(w[1]);
    if (dst == null) { warnings.push(`line ${ln}: unknown node "${w[1]}"`); continue; }
    const dn = g.nodes.get(dst);
    if (tag === 'expr') { g.setExpr(dst, w[2], rest(raw, 3)); continue; }
    if (tag === 'mod') {
      const src = nodeRef(w[3]);
      if (src == null) { warnings.push(`line ${ln}: unknown node "${w[3]}"`); continue; }
      const sn = g.nodes.get(src), outs = shapeOf(sn).outs;
      let out = /^\d+$/.test(w[4] || '0') ? +(w[4] || 0) : outs.findIndex((o) => slotName(o.name) === w[4]);
      // a mod output is counted among the node's mod outputs only
      const modOuts = outs.map((o, k) => [o, k]).filter(([o]) => o.kind === 'mod');
      if (modOuts[out] && outs[out]?.kind !== 'mod') out = modOuts[out][1];
      else if (outs[out]?.kind !== 'mod' && modOuts.length) out = modOuts[0][1];
      let param = w[2];
      const ps = shapeOf(dn).params;
      if (/^\d+$/.test(param)) param = (ps.filter((p) => p.mod)[+param] || {}).key || param;
      const p = paramOf(dn, param);
      if (!p) { warnings.push(`line ${ln}: ${dn.type} has no param "${w[2]}"`); continue; }
      const hasRange = w.length >= 10;
      let lo = p.lo, hi = p.hi;
      if (hasRange) { lo = +w[8]; hi = +w[9]; }
      else if (w.length >= 8 && +w[5] === 1) { const depth = +w[6], centre = +w[7], span = (p.hi - p.lo) * Math.abs(depth) / 2; lo = centre - span; hi = centre + span; if (depth < 0) [lo, hi] = [hi, lo]; }
      const r = g.addMod(src, out, dst, p.key, lo, hi);
      if (r.error) warnings.push(`line ${ln}: ${r.error}`);
      else if (w.length >= 11) r.mod.enabled = w[10] !== '0';
      continue;
    }
    const src = nodeRef(w[3]);
    if (src == null) { warnings.push(`line ${ln}: unknown node "${w[3]}"`); continue; }
    const sn = g.nodes.get(src), ins = shapeOf(dn).ins, outs = shapeOf(sn).outs;
    const kind = { cable: 'image', geo: 'geo', aud: 'audio', note: 'note' }[tag];
    let slot = /^\d+$/.test(w[2]) ? +w[2] : ins.findIndex((p) => slotName(p.name) === w[2]);
    // Infinite numbers slots per kind; map "nth input of this kind" onto this app's pin list
    const ofKind = ins.map((p, k) => [p, k]).filter(([p]) => p.kind === kind);
    if (ins[slot]?.kind !== kind && ofKind[slot]) slot = ofKind[slot][1];
    else if (ins[slot]?.kind !== kind && ofKind.length) slot = ofKind[0][1];
    let out = w[4] == null ? 0 : /^\d+$/.test(w[4]) ? +w[4] : outs.findIndex((o) => slotName(o.name) === w[4]);
    const outsOfKind = outs.map((o, k) => [o, k]).filter(([o]) => o.kind === kind);
    if (outs[out]?.kind !== kind && outsOfKind[out]) out = outsOfKind[out][1];
    else if (outs[out]?.kind !== kind && outsOfKind.length) out = outsOfKind[0][1];
    const r = g.connect(src, out, dst, slot);
    if (r.error) warnings.push(`line ${ln}: ${r.error}`);
  }
  g.needsLayout = !anyPos;
  g.warnings = warnings;
  g.emit('load');
  return { warnings };
}

export { slotName };
