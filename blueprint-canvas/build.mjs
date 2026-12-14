// Assembles dist/: the app, its vendor libraries, docs and examples, and the C++ Blueprint editor in cpp/
// (with d3 loaded from the local copy, so the whole thing is self-contained). usage: node build.mjs
import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.dirname(new URL(import.meta.url).pathname), DIST = path.join(ROOT, 'dist'), CPP = path.join(ROOT, '../cpp-blueprint-editor');
fs.rmSync(DIST, { recursive: true, force: true });
const copy = (from, to) => fs.cpSync(from, to, { recursive: true, filter: (f) => !path.basename(f).startsWith('.') });
for (const f of ['index.html', 'css', 'js', 'vendor', 'docs', 'samples']) copy(path.join(ROOT, f), path.join(DIST, f));
fs.mkdirSync(path.join(DIST, 'cpp'));
for (const f of ['index.html', 'js', 'vendor']) copy(path.join(CPP, f), path.join(DIST, 'cpp', f));
const html = path.join(DIST, 'cpp/index.html');
let s = fs.readFileSync(html, 'utf8');
s = s.replace(/<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/d3\/7\.9\.0\/d3\.min\.js"><\/script>/, '<script src="../vendor/d3.min.js"></script>');
if (!s.includes('../vendor/d3.min.js')) throw new Error('could not point the C++ editor at the local d3');
fs.writeFileSync(html, s);
let n = 0, bytes = 0;
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else { n++; bytes += fs.statSync(p).size; } } })(DIST);
console.log(`dist/: ${n} files, ${(bytes / 1048576).toFixed(1)} MiB`);
