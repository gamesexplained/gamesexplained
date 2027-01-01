'use strict';
// The machine as the Play page carries it: the game's data, and none of its program. The page starts
// at the game's first instruction ($0400) as the port's tests start the game (test/lib.js), but every
// byte of an instruction, as the listing marks them, is a zero. What is left is the tables, the texts,
// the shapes, the roads and the tunes, which the port reads where the game keeps them. The operands the
// game's code changes as it runs stay too, since the port keeps the same numbers in the same bytes:
// those port/src names. ../../test_play.js runs the page's machine on this beside the whole memory,
// and finds any other it reads.
//   node pack-data.js     print what it keeps
// pack() gives { state, kept }: kit/c64/machine.js's save() of the machine, its memory blanked, and
// [code bytes blanked, code bytes kept].
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
// instructions the game switches by writing another operation over them, and the twelve bytes of
// set_colour_bars that the title's longest bar takes its last colours from: the bar is longer than its table
const SWITCHES = ['dissolve_wait', 'speed_step_load', 'print_character', 'slow_text_switch'], BAR = [0x3B4D, 0x3B58];
function pack() {
  const lib = require(path.join(ROOT, 'test', 'lib.js'));
  const s = lib.boot().save(), ram = Uint8Array.from(Buffer.from(s.ram, 'base64'));
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, '../listing.json'), 'utf8'));
  const names = require(path.join(ROOT, 'test', 'lib.js')).N, named = new Set(Object.values(names)), SRC = path.join(ROOT, 'src');
  for (const f of fs.readdirSync(SRC)) for (const m of fs.readFileSync(path.join(SRC, f), 'utf8').matchAll(/0x([0-9A-Fa-f]{4})\b/g)) named.add(parseInt(m[1], 16));
  let blank = 0, kept = 0;
  for (const r of L.records) {
    if (r.t !== 'code') continue;
    for (let i = 0; i < r.b.length; i++) {
      if ((i === 0 && SWITCHES.some(n => names[n] === r.a)) || (r.a + i >= BAR[0] && r.a + i <= BAR[1])) { kept++; continue; }
      // an operand named, or the high byte of a word whose low byte is
      if (i && (named.has(r.a + i) || (i === 2 && named.has(r.a + 1)))) { kept++; continue; }
      ram[r.a + i] = 0; blank++;
    }
  }
  s.ram = Buffer.from(ram).toString('base64');
  const state = {};
  for (const k of ['ram', 'colour', 'vic', 'cmp', 'latch', 'enable', 'pra', 'ddra', 'ddrb', 'pra2', 'ddra2', 'lastLine']) state[k] = s[k];
  state.cpu = { pdir: s.cpu.pdir, pdata: s.cpu.pdata, p: s.cpu.p, cycles: s.cpu.cycles };
  return { state, kept: [blank, kept] };
}
if (require.main === module) { const [b, k] = pack().kept; console.log(b + ' bytes of code blanked, ' + k + ' kept that the game changes as it runs'); }
module.exports = { pack };
