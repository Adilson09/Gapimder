// Which of the C++ tree's concepts does each sample use?  node coverage.js <node_modules> files...
const fs = require('fs'), path = require('path'), vm = require('vm');
global.window = {};
for (const f of ['concepts', 'nodes', 'compiler', 'layout', 'importer', 'library']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8'), { filename: f + '.js' });
global.BP = window.BP; delete global.window;
const P = require(path.join(path.resolve(process.argv[2]), 'web-tree-sitter'));
(async () => {
  await P.init(); const parser = new P();
  parser.setLanguage(await P.Language.load(path.join(path.resolve(process.argv[2]), 'tree-sitter-cpp/tree-sitter-cpp.wasm')));
  const leaves = BP.conceptList.filter((c) => !c.c.length);
  const missing = leaves.filter((c) => !c.test).map((c) => c.n);
  const unknown = Object.keys(BP.CONCEPT_RULES).filter((k) => !BP.conceptByName.has(k));
  console.log('concepts', BP.conceptList.length, 'leaves', leaves.length, 'leaves without rule:', missing, 'rules for unknown names:', unknown);
  const merged = new Set();
  for (const f of process.argv.slice(3)) {
    const proj = BP.importCpp(fs.readFileSync(f, 'utf8'), parser);
    const a = BP.analyze(proj);
    const miss = leaves.filter((c) => !a.uses.get(c.id).length).map((c) => c.n);
    leaves.forEach((c) => { if (a.uses.get(c.id).length) merged.add(c.id); });
    console.log(path.basename(f), 'covered entries', a.covered.size, '/', BP.conceptList.length, '| unused leaves:', miss.join(', '));
  }
  console.log('leaves used by all files together:', merged.size, '/', leaves.length);
})();
