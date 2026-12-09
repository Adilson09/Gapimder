# Appended to build.py: adds The Art of Computer Programming and the three-form trail renderer.
import glob
exec(open('/tmp/claude-0/s/770039394836/scratchpad/tr/taocp_topic.py').read())
for x in tsteps:
    if x['who'].startswith('Donald Knuth · TAOCP Volume 4B'): x['date'] = '2023'
tsteps.sort(key=lambda x: -yr(x['date']))
words = lambda s: len(re.findall(r'\w+', s))
ledger = sum(words(open(f).read()) for f in glob.glob('/tmp/claude-0/s/770039394836/scratchpad/up/taocp2/*.md'))
lines = sum(len(open(f).read().splitlines()) for f in glob.glob('/tmp/claude-0/s/770039394836/scratchpad/up/taocp2/*.md'))
shown = sum(words(x['claim']) + words(x['form']['if']) + words(x['form']['then']) + words(x['form']['result']) for x in tsteps)
texplain['body'][2] = (f'The proof is in the count. The supplied ledger states 55 works in {lines:,} lines and {ledger:,} words across twelve files. '
    f'Here those works and Knuth’s own, {len(tsteps)} in all, take {shown:,} words, because what every entry in a pigeonhole shares is said once, by the pigeonhole. '
    'Nothing the ledger asserted about a work is dropped: its topic, problem, method, result and application each have a fixed place.')
ttopic['coverage'] = ttopic['coverage'].replace('85 entries', f'{len(tsteps)} entries')
A['topics'] = [t for t in A['topics'] if t['title'] != ttopic['title']] + [ttopic]
if ttopic['title'] not in A['order']: A['order'].append(ttopic['title'])
A['explain'][ttopic['title']] = texplain
json.dump(A, open(OUT + 'data/additions.json', 'w'), ensure_ascii=False, indent=1)

js = open(OUT + 'index.js').read()
ROW_OLD = "t.append(elt('strong', x.who), elt('p', x.claim));"
ROW_NEW = ("t.append(elt('strong', x.who), elt('p', x.claim)); if (x.form) { const f = x.form; row.dataset.hole = f.hole; "
           "t.append(elt('p', `If the task is to ${f.if}, the method is ${f.then}.`, 'cond')); const c = elt('p', undefined, 'concl'); "
           "c.append(elt('span', '∴', 'therefore'), elt('b', f.result)); const tags = elt('span', undefined, 'tags'); "
           "for (const s of [f.hole, f.vol, f.use]) tags.append(elt('span', s, 'tag')); c.append(tags); t.append(c); }")
LIST_OLD = "box.append(list, elt('p', 'The earliest entry"
LIST_NEW = ("if (found.steps.some(x => x.form)) { const holes = new Map(); for (const x of found.steps) if (x.form) holes.set(x.form.hole, (holes.get(x.form.hole) || 0) + 1); "
            "const bar = elt('div', undefined, 'holes'); bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Filter the trail by pigeonhole'); "
            "const pick = h => { for (const li of list.children) li.hidden = !!h && li.dataset.hole !== h; for (const b of bar.children) b.setAttribute('aria-pressed', String(b.dataset.h === (h || ''))); }; "
            "const chip = (label, n, h) => { const b = elt('button'); b.type = 'button'; b.className = 'chip'; b.dataset.h = h; b.append(elt('b', String(n)), label); b.onclick = () => pick(h); bar.append(b); }; "
            "chip('All', found.steps.length, ''); for (const [h, n] of [...holes].sort((a, b) => b[1] - a[1])) chip(h, n, h); box.append(bar); pick(''); } "
            + LIST_OLD)
STYLE = ("const css = elt('style'); css.textContent = `ol.trail li .cond{color:var(--muted);font-size:15px}ol.trail li .concl{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 10px;margin:6px 0 4px}"
         "ol.trail li .therefore{font:600 20px/1 var(--display);color:var(--ruby)}ol.trail li .concl b{font:600 19px/1.25 var(--display);color:var(--brass)}"
         "ol.trail li .tags{display:flex;flex-wrap:wrap;gap:5px}ol.trail li span.tag{font:500 11px/1.6 'IBM Plex Mono',ui-monospace,monospace;letter-spacing:.04em;border:1px solid var(--line2);border-radius:2px;padding:0 6px;color:var(--steel)}"
         ".holes{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 14px}.holes .chip[aria-pressed=true]{background:rgba(31,58,138,.2);border-color:var(--brass)}`; document.head.append(css);\n")
FIG3 = r"""  holes(c, w, h) { const t = library.find(x => x.title === 'The Art of Computer Programming'); if (!t) return; const m = new Map(); for (const s of t.steps) if (s.form) m.set(s.form.hole, (m.get(s.form.hole) || 0) + 1);
    const SHORT = { 'Languages and compilers': 'Languages', 'Backtracking and satisfiability': 'Backtracking, SAT', 'Analysis of algorithms': 'Analysis', 'Graphs and optimisation': 'Graphs', 'Information structures': 'Data structures' }, H = [...m].sort((a, b) => b[1] - a[1]), cols = 3, rows = Math.ceil(H.length / cols), cw = (w - 16) / cols, ch = (h - 30) / rows;
    c.strokeStyle = BRASS; c.lineWidth = 1.2; c.strokeRect(8, 8, w - 16, rows * ch);
    H.forEach(([name, n], i) => { const x = 8 + (i % cols) * cw, y = 8 + Math.floor(i / cols) * ch; c.strokeStyle = DIM; c.lineWidth = 1; c.strokeRect(x, y, cw, ch);
      c.fillStyle = `rgba(111,143,224,${.06 + n / 60})`; c.fillRect(x + 3, y + 3, cw - 6, ch - 6);
      c.fillStyle = i ? INK : RUBY; c.font = `600 ${Math.min(ch * .52, 26)}px "Cormorant Garamond", Georgia, serif`; c.textAlign = 'left'; c.fillText(String(n), x + 7, y + ch * .55);
      const nm = SHORT[name] || name; txt(c, nm, x + 7, y + ch - 6, STEEL, Math.min(10, cw / (nm.length * .62))); });
    txt(c, 'every work in a hole shares its problem', w / 2, h - 6, DIM, 10, 'center'); },
"""
if 'row.dataset.hole' not in js:
    assert js.count(ROW_OLD) == 1 and js.count(LIST_OLD) == 1
    js = js.replace(ROW_OLD, ROW_NEW).replace(LIST_OLD, LIST_NEW)
    js = js.replace("// ---------- trace ----------", STYLE + "// ---------- trace ----------", 1)
if 'holes(c, w, h)' not in js: js = js.replace('  // sda:fig-begin\n', FIG3 + '  // sda:fig-begin\n')
open(OUT + 'index.js', 'w').write(js)

H = open(OUT + 'index.html').read()
for a, b in [('Visitors search eighteen topic records', 'Visitors search nineteen topic records'), ('<h2>Eighteen topics, one record shape</h2>', '<h2>Nineteen topics, one record shape</h2>'),
             ('Eight are new, the latest Transistors and Arithmetica Universalis.', 'Nine are new, the latest Transistors, Arithmetica Universalis and The Art of Computer Programming.')]:
    assert H.count(a) == 1, a; H = H.replace(a, b)
open(OUT + 'index.html', 'w').write(H)
print(len(tsteps), 'TAOCP steps;', ledger, 'ledger words;', shown, 'shown words;', A['order'][-3:])
