'use strict';
// The machine as the Play page carries it: the game's data, and none of its program. The page
// starts where the loader hands over to the start-up ($5CFA, the joystick menu), with the banks as
// the listings hold them and what the start-up wrote over put back (test/lib.js's handover()), but
// every byte of an instruction, as the listings
// mark them, is a zero. What is left is the game's tables, rooms, pictures, texts, tunes and the
// panel, which the port reads where the game keeps them.
// Some instructions are the game's state too, and the port keeps that state where the game does:
// operands the code rewrites (the joystick menu's choice, the frame counter) and the code the
// menu copies in for the controls. Those bytes stay, wherever port/src names their address (in
// bank 0 and bank 4 both, for an address above $C000). test/t-page.js runs the page's machine on
// this beside the whole memory, and finds any byte it reads that this misses.
//
//   node pack-data.js [out.json]    (default: print what it keeps; with a file, write it)
// The result is kit/spectrum/machine.js's save() of the machine at the hand-over, cut to what
// the page reads (the banks, the paging, the AY, the border and the clock), its banks blanked, and
// ROM 1's bytes the game reads (rom-excerpt.json, which names the ROM; never the whole ROM).
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');

const GAME = path.join(__dirname, '..', '..');
// the parts' listings and the banks they hold: main's $4000-$FFFF is banks 5, 2 and 0
const PARTS = { main: null, 'bank-04': 4 };

// The addresses the port reads or writes in the game's code, as port/src names them: M[$xxxx] and
// any helper given an address first, each with the two bytes after it (an instruction's operand,
// where the helper takes the instruction's address).
const SRC = path.join(__dirname, '../src');
function named() {
  const keep = new Set();
  for (const f of fs.readdirSync(SRC)) {
    const text = fs.readFileSync(path.join(SRC, f), 'utf8');
    for (const m of text.matchAll(/(?:\bM\[\(?\s*|\b[A-Za-z_][\w.]*\((?:M,\s*)?)0x([0-9A-Fa-f]{4})\b/g)) {
      const a = parseInt(m[1], 16);
      for (let k = 0; k < 3; k++) keep.add((a + k) & 0xFFFF);
    }
  }
  return keep;
}
// The start-up's copy of page $66's tail at $6FCA-$7047 (test/lib.js's handover): the code there
// ($6682-$66F6, the pause and the messages) is blanked in the copy as it is in place
const COPIES = [[0x6FCA, 0x6682, 0x66F7]];
// Code the game also reads as data, kept whole: [bank, from, to), by address
const KEEP = [
  // the controls' code at $8529-$853A, which the joystick menu writes over and the port reads to
  // know which was chosen
  [2, 0x8529, 0x853B],
];
const kept = (bank, a) => KEEP.some(([b, f, t]) => b === bank && a >= f && a < t);
// Each bank's offset of an address in a part, or -1
const where = (bank, a) => {
  if (bank !== null) return a >= 0xC000 ? [[bank, a - 0xC000]] : [];
  if (a < 0x4000) return [];
  return [[a < 0x8000 ? 5 : a < 0xC000 ? 2 : 0, a & 0x3FFF]];
};

// o.whole: the same machine with nothing blanked (test/t-page.js runs the page on both); the
// blanked addresses are in .blank, a Uint8Array(0x4000) for each bank
function pack(o = {}) {
  const m = lib.handover();
  const s = m.save(), keep = named();
  const banks = s.banks.map(b => new Uint8Array(Buffer.from(b, 'base64')));
  const blank = banks.map(() => new Uint8Array(0x4000));
  let n = 0, state = 0, read = 0;
  for (const [part, bank] of Object.entries(PARTS)) {
    const L = JSON.parse(fs.readFileSync(path.join(GAME, 'parts', part, 'listing.json'), 'utf8'));
    for (const r of L.records) {
      if (r.t !== 'code' || !r.b) continue;
      for (let i = 0; i < r.b.length; i++) {
        const a = r.a + i;
        if (keep.has(a)) { state++; continue; }
        for (const [b, j] of where(bank, a)) {
          if (kept(b, a)) { read++; continue; }
          if (!o.whole) banks[b][j] = 0; blank[b][j] = 1; n++;
        }
      }
    }
  }
  // the excerpt's ranges, from $0000 to the last, with zeros between them (lib.ROM1 holds only those)
  const end = Math.max(...lib.EXCERPT.ranges.map(r => r.from + r.hex.length / 2));
  for (const [to, from, end] of COPIES) for (let a = from; a < end; a++) {
    const j = (to + a - from) & 0x3FFF, b = 5;
    if (!o.whole) banks[b][j] = 0; blank[b][j] = 1; n++;
  }
  const rom = Buffer.from(lib.ROM1.subarray(0, end));
  const data = { banks: banks.map(b => Buffer.from(b).toString('base64')), paging: s.paging, ay: s.ay, border: s.border, ear: s.ear,
    tstates: s.cpu.tstates, iff1: 0, rom: { from: 0, bytes: rom.toString('base64') } };
  return { state: data, blank, kept: [n, 8 * 0x4000 - n, state, read] };
}

if (require.main === module) {
  const p = pack();
  const [n, k, st, rd] = p.kept;
  console.log(n + ' bytes of code blanked, ' + k + ' kept: ' + st + ' of them code the port keeps state in, ' + rd + ' code the game reads as data');
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(p.state));
}
module.exports = { pack };
