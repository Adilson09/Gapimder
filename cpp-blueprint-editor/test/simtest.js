// Run each file through the simulator and compare with the real program built by g++.
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const NM = path.resolve(process.argv[2]);
global.window = {};
for (const f of ['nodes', 'compiler', 'layout', 'importer', 'sim']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8'), { filename: f + '.js' });
global.BP = window.BP; delete global.window;
const P = require(path.join(NM, 'web-tree-sitter'));
(async () => {
  await P.init();
  const parser = new P();
  parser.setLanguage(await P.Language.load(path.join(NM, 'tree-sitter-cpp/tree-sitter-cpp.wasm')));
  const tmp = process.env.TMPDIR || '/tmp';
  for (const file of process.argv.slice(3)) {
    const r = BP.simulate(BP.importCpp(fs.readFileSync(file, 'utf8'), parser));
    cp.execSync(`g++ -std=c++23 -w ${file} -o ${tmp}/s.out`);
    const real = cp.execSync(`${tmp}/s.out`).toString();
    console.log(`== ${path.basename(file)}: steps ${r.steps}, error ${r.error ? r.error.text : 'none'}, matches g++: ${r.out === real}`);
    if (r.out !== real) console.log('SIM:\n' + r.out + '\nREAL:\n' + real);
  }
})();
