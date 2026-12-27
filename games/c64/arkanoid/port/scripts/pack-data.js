'use strict';
// The machine as the Play page carries it: the game's data, and none of its program. The page
// starts where the loader jumps ($9400) as the port's tests start the game (test/lib.js), but every
// byte of an instruction, as the listing marks them, is a zero, and so are the older builds and the
// other code that nothing runs. What is left is the tables, texts, fonts, sprites, rounds and tunes,
// which the port reads where the game keeps them. The operands the game's code changes as it runs
// stay too, since the port keeps the same numbers in the same bytes: those port/src names by address
// or by the listing's name. ../../test_play.js runs the page's machine on this beside the whole
// memory, and finds any other it reads.
//   node pack-data.js     print what it keeps
// pack() gives { state, kept, blanked }: kit/c64/machine.js's save() of the machine, its memory
// blanked; [code bytes blanked, code bytes kept]; and a 1 for each address blanked.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');

const DEAD = /^(stale|old_build|unused|undoc|start_hop|start_dead|start_drop|entry_nop|wipe_memory|protection_(check_plain|status)|chars_unused|spare_rts|title_filter)/;

function pack() {
  const lib = require(path.join(ROOT, 'test', 'lib.js'));
  const s = lib.boot().save(), ram = Uint8Array.from(Buffer.from(s.ram, 'base64'));
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, '../listing.json'), 'utf8'));
  const named = new Set(), SRC = path.join(ROOT, 'src');
  for (const f of fs.readdirSync(SRC)) for (const m of fs.readFileSync(path.join(SRC, f), 'utf8').matchAll(/0x([0-9A-Fa-f]{4})\b/g)) named.add(parseInt(m[1], 16));
  for (const a of Object.values(lib.N)) named.add(a);
  let blank = 0, kept = 0, dead = false;
  const blanked = new Uint8Array(65536);
  for (const r of L.records) {
    // code the listing holds as bytes: older builds and what nothing reaches, up to the next label
    if (r.l) dead = DEAD.test(r.l);
    if (!r.b || (r.t !== 'code' && !dead)) continue;
    for (let i = 0; i < r.b.length; i++) {
      // an operand named, or the high byte of a word whose low byte is
      if (!dead && i && (named.has(r.a + i) || (i === 2 && named.has(r.a + 1)))) { kept++; continue; }
      ram[r.a + i] = 0; blanked[r.a + i] = 1; blank++;
    }
  }
  s.ram = Buffer.from(ram).toString('base64');
  const state = {};
  for (const k of ['ram', 'colour', 'vic', 'cmp', 'latch', 'enable', 'pra', 'ddra', 'ddrb', 'pra2', 'ddra2', 'lastLine']) state[k] = s[k];
  state.cpu = { pdir: s.cpu.pdir, pdata: s.cpu.pdata, p: s.cpu.p, cycles: s.cpu.cycles };
  return { state, kept: [blank, kept], blanked };
}
if (require.main === module) { const [b, k] = pack().kept; console.log(b + ' bytes of code blanked, ' + k + ' kept that the game reads or changes as it runs'); }
module.exports = { pack };
