'use strict';
// The machine as the Play page carries it: the game's data, and none of its program. The page
// starts where the loader hands over to the game ($5E24), with memory from $5B00 to $FFFF as the
// loader leaves it (work/entry.sna: the system variables, the BASIC loader, the game and its font),
// but every byte of an instruction, as listing.json marks it, is a zero. What is left is the game's
// tables, shapes, texts and records, which the port reads where the game keeps them. Some
// instructions are the game's data too, and stay:
// - the operands the code rewrites, and any other byte port/src names by its address (M[$xxxx],
//   or a helper given the address first), each with the two bytes after it;
// - the jump tables at the start of each group ($5E24, $6CFC, $7B0C, $891C, $DF82): the handler
//   table at $7663 names a creature's routine by its slot, and the port follows the slot's JP as
//   the processor does (P.jump, src/core.js);
// - the two tables of JRs at $5E9F and $5EA7 (step_right and step_left), one for each way the
//   camera faces: the port reads the JR to find which step to take (src/a-view.js).
// The screen is left out: the options clear it before anything is shown. regs holds the registers
// the game's own code needs at the hand-over (../test_play.js runs it): pc, sp, iy (the ROM's
// system variables, which the interrupt and the main loop read through it), i and the interrupt
// mode.
//   node pack-data.js [out.json]    (default: print what it keeps; with a file, write it)
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');
const { loadSna } = require(path.join(lib.ROOT, 'kit/spectrum/machine.js'));

const GAME = lib.GAME;
const LISTING = path.join(GAME, 'listing.json');
const FROM = 0x5B00, TO = 0x10000;
const TABLES = [0x5E24, 0x6CFC, 0x7B0C, 0x891C, 0xDF82];
const RANGES = [[0x5E9F, 0x5EAE]];

const SRC = path.join(__dirname, '../src');
function named() {
  const keep = new Set();
  for (const f of fs.readdirSync(SRC)) {
    const text = fs.readFileSync(path.join(SRC, f), 'utf8');
    for (const m of text.matchAll(/(?:\bM\[\(?\s*|\b([A-Za-z_][\w.]*)\((?:M,\s*)?)0x([0-9A-Fa-f]{4})\b/g)) {
      if (m[1] && /(^|\.)def$/.test(m[1])) continue;           // a routine's name, not a read
      const a = parseInt(m[2], 16);
      for (let k = 0; k < 3; k++) keep.add((a + k) & 0xFFFF);
    }
  }
  return keep;
}

// o.whole: the same machine with nothing blanked (test/t-page.js runs the page on both). blank[a] is
// 1 for each byte the page's copy leaves out.
function pack(o = {}) {
  const { ram, regs, border } = loadSna(path.join(GAME, 'work', 'entry.sna'));
  const mem = ram.slice();
  const keep = named();
  const records = JSON.parse(fs.readFileSync(LISTING, 'utf8')).records;
  const at = new Map(records.map(r => [r.a, r]));
  for (const t of TABLES) {
    for (let a = t; at.has(a) && at.get(a).b && at.get(a).b[0] === 0xC3 && at.get(a).b.length === 3; a += 3) for (let k = 0; k < 3; k++) keep.add(a + k);
  }
  for (const [a, b] of RANGES) for (let k = a; k <= b; k++) keep.add(k);
  const blank = new Uint8Array(0x10000);
  let n = 0, state = 0;
  for (const r of records) {
    if (r.t !== 'code' || !r.b) continue;
    for (let i = 0; i < r.b.length; i++) {
      const a = r.a + i;
      if (a < FROM || a >= TO) continue;
      if (keep.has(a)) { state++; continue; }
      if (!o.whole) mem[a] = 0;
      blank[a] = 1; n++;
    }
  }
  const ex = JSON.parse(fs.readFileSync(path.join(GAME, 'rom-excerpt.json'), 'utf8'));
  const data = { ram: Buffer.from(mem.subarray(FROM, TO)).toString('base64'), from: FROM, border: (border || 0) & 7, tstates: 0,
    iff1: regs.iff1 ? 1 : 0,
    regs: { pc: regs.pc, sp: regs.sp, iy: regs.iy, i: regs.i, im: regs.im }, rom: ex.pieces };
  return { state: data, blank, kept: [n, TO - FROM - n, state] };
}

if (require.main === module) {
  const p = pack();
  const [n, k, st] = p.kept;
  console.log(n + ' bytes of code blanked, ' + k + ' kept: ' + st + ' of them code the port keeps state in or reads');
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(p.state));
}
module.exports = { pack };
