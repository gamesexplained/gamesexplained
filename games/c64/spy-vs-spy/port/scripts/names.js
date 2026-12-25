// Writes src/names.js: the addresses of the listing's labels that the port's source names (T.<label>),
// so that the port reads the game's tables by the listing's names. Run it when a label changes or
// the source names another.  node port/scripts/names.js
'use strict';
const fs = require('fs'), path = require('path');
const SRC = path.resolve(__dirname, '../src'), L = require('../../listing.json');
function make() {
  const at = new Map(L.index.map(i => [i.n, i.a])), used = new Set();
  for (const f of fs.readdirSync(SRC)) if (f !== 'names.js') for (const m of fs.readFileSync(path.join(SRC, f), 'utf8').matchAll(/\bT\.(\w+)/g)) used.add(m[1]);
  const missing = [...used].filter(n => !at.has(n));
  if (missing.length) throw new Error('not in the listing: ' + missing.join(' '));
  const hex = a => '0x' + a.toString(16).toUpperCase().padStart(4, '0');
  let out = '// The game\'s tables by the listing\'s labels, written by scripts/names.js: do not edit.\n(function (root) {\nroot.SpyNames = {\n', line = ' ';
  for (const n of [...used].sort((a, b) => at.get(a) - at.get(b) || (a < b ? -1 : 1))) {
    const w = ' ' + n + ': ' + hex(at.get(n)) + ',';
    if (line.length + w.length > 110) { out += line + '\n'; line = ' '; }
    line += w;
  }
  return out + line + '\n};\n})(typeof window !== \'undefined\' ? window : globalThis);\n';
}
if (require.main === module) { fs.writeFileSync(path.join(SRC, 'names.js'), make()); console.log('wrote src/names.js'); }
module.exports = { make };
