'use strict';
// The machine as the Play page carries it: the game's data, and none of its program. The page
// starts at the game's first instruction ($1000) as the port's tests start the game (test/lib.js),
// but every byte of an instruction, as the listing marks them, is a zero. What is left is the
// tables, texts, characters, sprites, maps, traps, effects and tunes, which the port reads where the
// game keeps them. The operands the game's code changes as it runs stay too, since the port keeps
// the same numbers in the same bytes: those the port names (port/src/names.js). ../../test_play.js
// runs the page's machine on this beside the whole memory, and finds any other it reads.
//   node pack-data.js     print what it keeps
// pack() gives { state, kept }: kit/c64/machine.js's save() of the machine, its memory blanked, and
// [code bytes blanked, code bytes kept].
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');

function pack() {
  const lib = require(path.join(ROOT, 'test', 'lib.js'));
  const s = lib.boot().save(), ram = Uint8Array.from(Buffer.from(s.ram, 'base64'));
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, '../listing.json'), 'utf8'));
  const named = new Set(Object.values(lib.N));
  let blank = 0, kept = 0;
  for (const r of L.records) {
    if (r.t !== 'code') continue;
    for (let i = 0; i < r.b.length; i++) {
      if (i && named.has(r.a + i)) { kept++; continue; }      // an operand named
      ram[r.a + i] = 0; blank++;
    }
  }
  s.ram = Buffer.from(ram).toString('base64');
  const state = {};
  for (const k of ['ram', 'colour', 'vic', 'cmp', 'latch', 'enable', 'pra', 'ddra', 'ddrb', 'pra2', 'ddra2', 'lastLine']) state[k] = s[k];
  state.cpu = { pdir: s.cpu.pdir, pdata: s.cpu.pdata, p: s.cpu.p, cycles: s.cpu.cycles };
  return { state, kept: [blank, kept] };
}
if (require.main === module) { const [b, k] = pack().kept; console.log(b + ' bytes of code blanked, ' + k + ' kept that the game reads or changes as it runs'); }
module.exports = { pack };
