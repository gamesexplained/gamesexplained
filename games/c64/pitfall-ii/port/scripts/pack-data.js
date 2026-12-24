'use strict';
// The game as the Play page carries it: the game's data, and none of its program. The game reads
// no byte outside its cartridge image ($8000-$BFFF) before it writes it (test/lib.js), so the page
// carries that image alone, from the listing's records, with every byte of an instruction, as the
// listing marks them, a zero. What is left is the game's tables, map, character rows, templates,
// sprite shapes, character set, digits and tunes, which the port reads where the game keeps them.
//   node pack-data.js [out.json]    (default: print what it keeps; with a file, write it)
// The result is { at: $8000, image: base64 of the 16 KB }; blanked(a) is true for an address it
// zeroed.
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');
function pack() {
  const L = JSON.parse(fs.readFileSync(path.join(lib.GAME, 'listing.json'), 'utf8'));
  const ram = lib.listingRam();
  const code = new Set();
  for (const r of L.records) if (r.t === 'code') for (let i = 0; i < r.b.length; i++) code.add(r.a + i);
  for (const a of code) ram[a] = 0;
  const image = ram.slice(0x8000, 0xC000);
  return { data: { at: 0x8000, image: Buffer.from(image).toString('base64') }, blanked: a => code.has(a), code: code.size };
}
if (require.main === module) {
  const p = pack();
  console.log(p.code + ' bytes of code blanked, ' + (0x4000 - p.code) + ' kept');
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(p.data));
}
module.exports = { pack };
