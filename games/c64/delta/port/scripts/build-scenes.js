'use strict';
// Writes games/c64/delta/reference/delta-port.js, which the pages' demonstrations run: the port's
// sources (port/src, core.js and vars.js first) and port/page/scene.js. ../../test_pages.js finds
// it out of date.
//   node build-scenes.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, '../reference/delta-port.js');
function make() {
  const FIRST = ['core.js', 'vars.js'];
  const src = FIRST.concat(fs.readdirSync(path.join(ROOT, 'src')).filter(f => f.endsWith('.js') && !FIRST.includes(f)).sort()).map(f => 'src/' + f).concat('page/scene.js');
  return '// Delta: the game ported to JavaScript, for the demonstrations on its pages. Written by\n// port/scripts/build-scenes.js from port/src and port/page/scene.js; change those.\n' +
    src.map(f => '/* port/' + f + ' */\n' + fs.readFileSync(path.join(ROOT, f), 'utf8')).join('');
}
if (require.main === module) { fs.writeFileSync(OUT, make()); console.log('wrote reference/delta-port.js'); }
module.exports = { make, OUT };
