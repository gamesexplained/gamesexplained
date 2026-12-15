'use strict';
// The machine as the Play page carries it: the game's data, and none of its program. The page
// starts where the BASIC loader hands over to the game ($6908), with memory from $5B00 to $FFFF as
// the listing holds it (test/lib.js's memory(): the game, and the system variables and channels as
// the loader leaves them), but every byte of an instruction, as the listing marks it, is a zero.
// What is left is the game's tables, sprites, texts, maps and records, which the port reads where
// the game keeps them. Some instructions are the game's state too: the operands the code rewrites
// (draw_view_column keeps three registers in its own code at $96E7), which the port keeps where the
// game does. Those bytes stay, wherever port/src names their address. The screen is left out: the
// options screen clears it before anything is shown.
//   node scripts/pack-data.js [out.json]    (default: print what it keeps; with a file, write it)
// The result is that memory (ram, from $5B00), its border, and the ROM's bytes the game reads
// (rom-excerpt.json, which names the ROM; never the whole ROM).
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');

const GAME = path.join(__dirname, '..', '..');
const LISTING = path.join(GAME, 'listing.json');
const FROM = 0x5B00, TO = 0x10000;

// The addresses the port reads or writes in the game's code, as port/src names them: M[$xxxx] and
// any helper given an address first (P.def's naming of a routine aside), each with the two bytes
// after it (an instruction's operand, where the helper takes the instruction's address).
const SRC = path.join(__dirname, '../src');
function named() {
  const keep = new Set();
  for (const f of fs.readdirSync(SRC)) {
    const text = fs.readFileSync(path.join(SRC, f), 'utf8');
    for (const m of text.matchAll(/(?:\bM\[\(?\s*|\b([A-Za-z_][\w.]*)\((?:M,\s*)?)0x([0-9A-Fa-f]{4})\b/g)) {
      if (m[1] && /(^|\.)(def|pair)$/.test(m[1])) continue;     // a routine's name, not a read
      const a = parseInt(m[2], 16);
      for (let k = 0; k < 3; k++) keep.add((a + k) & 0xFFFF);
    }
  }
  return keep;
}

// o.whole: the same machine with nothing blanked (../test_play.js runs the page on both). blank[a]
// is 1 for each byte the page's copy leaves out.
function pack(o = {}) {
  const ram = lib.memory().slice();
  const keep = named();
  const blank = new Uint8Array(0x10000);
  let n = 0, state = 0;
  for (const r of JSON.parse(fs.readFileSync(LISTING, 'utf8')).records) {
    if (r.t !== 'code' || !r.b) continue;
    for (let i = 0; i < r.b.length; i++) {
      const a = r.a + i;
      if (a < FROM || a >= TO) continue;
      if (keep.has(a)) { state++; continue; }
      if (!o.whole) ram[a] = 0;
      blank[a] = 1; n++;
    }
  }
  const ex = JSON.parse(fs.readFileSync(path.join(GAME, 'rom-excerpt.json'), 'utf8'));
  const data = { ram: Buffer.from(ram.subarray(FROM, TO)).toString('base64'), from: FROM, border: 7, tstates: 0, iff1: 1,
    rom: ex.pieces };
  return { state: data, blank, kept: [n, TO - FROM - n, state] };
}

if (require.main === module) {
  const p = pack();
  const [n, k, st] = p.kept;
  console.log(n + ' bytes of code blanked, ' + k + ' kept: ' + st + ' of them code the port keeps state in');
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(p.state));
}
module.exports = { pack };
