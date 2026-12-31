'use strict';
// Writes port/page/cost.js, the pacing (cost.json) as a script, which every page with a stage of its
// own carries among the port's files. Then run kit/scripts/port_pages.py on the game's folder, which
// copies each file into the pages that name it.
//   node port/scripts/build-pages.js [--check]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'page/cost.js');
const text = '// What each routine and stretch of code costs the game in cycles, from port/cost.json: written by\n// port/scripts/build-pages.js.\n(function (root) { root.SPY_COST = ' + fs.readFileSync(path.join(ROOT, 'cost.json'), 'utf8').trim() + '; })(typeof window !== \'undefined\' ? window : globalThis);\n';
if (process.argv.includes('--check')) process.exit(fs.readFileSync(OUT, 'utf8') === text ? 0 : 1);
fs.writeFileSync(OUT, text);
