'use strict';
// The machine as the Play page carries it: the game's data, and none of its program. The page
// starts at the game's cold start ($190C) as the port's tests start the game (test/lib.js),
// but every byte of an instruction, as the listing marks them, is a zero. What is left is the
// tables, texts, fonts, sprites, levels and the tunes, which the port reads where the game keeps them.
// The operands the game's code changes as it runs stay too, since the port keeps the same numbers in the
// same bytes: those port/src names by address. What nothing reads is a zero as well: the programmer's
// screen left at $0400, the tune player's own test. ../../test_play.js runs the page's machine on this
// beside the whole memory, and finds anything else it reads.
//   node pack-data.js     print what it keeps
// pack() gives { state, kept }: kit/c64/machine.js's save() of the machine, its memory blanked, and
// [code bytes blanked, code bytes kept].
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');

const UNREAD = [[0x04BB, 0x04FF], [0x0614, 0x06FF], [0x0725, 0x07FF], [0x0D6B, 0x0D9D], [0x0DAE, 0x0DBE], [0x124A, 0x125A]];

function pack() {
  const lib = require(path.join(ROOT, 'test', 'lib.js'));
  const s = lib.boot().save(), ram = Uint8Array.from(Buffer.from(s.ram, 'base64'));
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, '../listing.json'), 'utf8'));
  const named = new Set(), SRC = path.join(ROOT, 'src');
  for (const f of fs.readdirSync(SRC)) for (const m of fs.readFileSync(path.join(SRC, f), 'utf8').matchAll(/0x([0-9A-Fa-f]{4})\b/g)) named.add(parseInt(m[1], 16));
  let blank = 0, kept = 0;
  for (const r of L.records) {
    if (r.t !== 'code' || r.a < 0x100) continue;   // zero page holds variables, whatever the listing reads them as
    for (let i = 0; i < r.b.length; i++) {
      // an operand named, or the high byte of a word whose low byte is
      if (i && (named.has(r.a + i) || (i === 2 && named.has(r.a + 1)))) { kept++; continue; }
      ram[r.a + i] = 0; blank++;
    }
  }
  for (const [a, b] of UNREAD) ram.fill(0, a, b + 1);
  s.ram = Buffer.from(ram).toString('base64');
  const state = {};
  for (const k of ['ram', 'colour', 'vic', 'cmp', 'latch', 'enable', 'pra', 'ddra', 'ddrb', 'pra2', 'ddra2', 'lastLine']) state[k] = s[k];
  state.cpu = { pdir: s.cpu.pdir, pdata: s.cpu.pdata, p: s.cpu.p, cycles: s.cpu.cycles };
  return { state, kept: [blank, kept] };
}
if (require.main === module) { const [b, k] = pack().kept; console.log(b + ' bytes of code blanked, ' + k + ' kept that the game reads or changes as it runs'); }
module.exports = { pack, UNREAD };
