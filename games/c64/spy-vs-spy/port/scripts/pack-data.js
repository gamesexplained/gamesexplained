'use strict';
// The machine as the Play page carries it: the game's data, and none of its program. The page
// starts at the game's first instruction ($6600) as the port's tests start the game (test/lib.js),
// but every byte of an instruction, as the listing marks them, is a zero. What is left is the
// tables, texts, fonts, pictures, shapes, levels, the demonstration's moves and the tunes, which the
// port reads where the game keeps them. ../../test_play.js runs the page's machine on this beside
// the whole memory, and finds any byte of the code it reads.
//   node pack-data.js     print how much code it leaves out
// pack() gives { state, blank }: kit/c64/machine.js's save() of the machine, its memory blanked, and
// how many bytes of code went.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');

function pack() {
  const lib = require(path.join(ROOT, 'test', 'lib.js'));
  const s = lib.boot().save(), ram = Uint8Array.from(Buffer.from(s.ram, 'base64'));
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, '../listing.json'), 'utf8'));
  let blank = 0;
  for (const r of L.records) if (r.t === 'code') { ram.fill(0, r.a, r.a + r.b.length); blank += r.b.length; }
  s.ram = Buffer.from(ram).toString('base64');
  const state = {};
  for (const k of ['ram', 'colour', 'vic', 'cmp', 'latch', 'enable', 'pra', 'ddra', 'ddrb', 'pra2', 'ddra2', 'lastLine']) state[k] = s[k];
  state.cpu = { pdir: s.cpu.pdir, pdata: s.cpu.pdata, p: s.cpu.p, cycles: s.cpu.cycles };
  return { state, blank };
}
if (require.main === module) console.log(pack().blank + ' bytes of code left out');
module.exports = { pack };
