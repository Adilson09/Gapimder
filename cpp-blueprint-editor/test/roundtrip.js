// Round trip: C++ -> blueprint -> C++, then compile and run both with g++ and compare.
// usage: node roundtrip.js <node_modules dir> <file.cpp>...
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const NM = path.resolve(process.argv[2]);
global.window = {};
for (const f of ['nodes', 'compiler', 'layout', 'importer']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8'), { filename: f + '.js' });
global.BP = window.BP; delete global.window;
const P = require(path.join(NM, 'web-tree-sitter'));
(async () => {
  await P.init();
  const parser = new P();
  parser.setLanguage(await P.Language.load(path.join(NM, 'tree-sitter-cpp/tree-sitter-cpp.wasm')));
  const tmp = process.env.TMPDIR || '/tmp';
  let fail = 0;
  for (const file of process.argv.slice(3)) {
    const src = fs.readFileSync(file, 'utf8');
    const proj = BP.importCpp(src, parser);
    const { code, msgs } = BP.compile(proj);
    const proj2 = BP.importCpp(code, parser);
    const code2 = BP.compile(proj2).code;
    const nodes = proj.graphs.reduce((a, g) => a + g.nodes.length, 0);
    const raws = proj.graphs.flatMap((g) => g.nodes.filter((n) => n.t === 'raw' || n.t === 'rawexpr').map((n) => n.p.why + ': ' + n.p.code.slice(0, 60)));
    const out = path.join(tmp, path.basename(file).replace(/\.(cpp|cppm)$/, '') + '.rt' + path.extname(file));
    fs.writeFileSync(out, code);
    console.log(`\n== ${path.basename(file)}: ${proj.graphs.length} graphs, ${nodes} nodes, parse errors ${proj.stats.errors}, raw ${raws.length}, compiler errors ${msgs.filter((m) => m.lvl === 'error').length}`);
    raws.forEach((r) => console.log('   raw:', r));
    msgs.filter((m) => m.lvl === 'error').slice(0, 8).forEach((m) => console.log('   ERR', m.text));
    console.log('   fixpoint (compile(import(out)) == out):', code2 === code);
    if (code2 !== code) { fs.writeFileSync(out + '.2', code2); fail++; }
    const run = (f, exe) => { const isMod = /\.cppm$/.test(f); try { cp.execSync(`g++ -std=c++23 -w ${isMod ? '-fmodules-ts -x c++ -c' : ''} ${f} -o ${exe}`, { stdio: 'pipe' }); return isMod ? 'built' : cp.execSync(exe, { timeout: 10000 }).toString(); } catch (e) { return 'FAIL: ' + (e.stderr || e).toString().split('\n').slice(0, 6).join('\n'); } };
    const a = run(file, path.join(tmp, 'a.out')), b = run(out, path.join(tmp, 'b.out'));
    const same = a === b && !a.startsWith('FAIL');
    console.log('   original and round-tripped programs behave the same:', same);
    if (!same) { fail++; console.log('   original:', a.slice(0, 300)); console.log('   roundtrip:', b.slice(0, 600)); }
  }
  process.exit(fail ? 1 : 0);
})();
