'use strict';
// The machine as the Play page carries it: the game's data, and none of its program. The page
// starts where the loader hands over to the game ($F068), with the 48 KB from $4000 as the listing
// holds it, but every byte of an instruction, as the listing marks it, is a zero. What is left is
// the camp's map and its tiles, the rooms, the people, their routes and pictures, the masks, the
// texts, the font and the menu's tune, which the port reads where the game keeps them. The screen
// is not in the listing (the loading picture is still on it at the hand-over), and the page starts
// with it clear: the game's first act is to clear it.
// Some instructions are the game's state too, and the port keeps that state where the game does:
// operands the code rewrites. Those bytes stay, wherever port/src names their address. So does code
// the game reads as data (KEEP). test/t-page.js runs the page's machine on this beside the whole
// memory, and finds any byte it reads that this misses.
//
//   node pack-data.js [out.json]    (default: print what it keeps; with a file, write it)
const fs = require('fs'), path = require('path');
const GAME = path.join(__dirname, '..', '..');
const LISTING = path.join(GAME, 'listing.json');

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
// Code the game also reads as data, kept whole: [from, to)
const KEEP = [
  // the four input routines the menu copies to $F075 ($FE00 keys, $FE47 Protek, $FE7E Kempston,
  // $FECD Sinclair), which the port tells apart by their first bytes there
  [0xFE00, 0xFEF4],
  // the bytes each plotter's columns write with, an LD (HL),A or a NOP, which the set-up rewrites
  // to clip a sprite and the port reads to know which columns to write (port/src/sprites.js)
  ...[0xE188, 0xE199, 0xE1AA, 0xE1BF, 0xE259, 0xE26A, 0xE27B, 0xE290, 0xE319, 0xE32A, 0xE340, 0xE3C5, 0xE3D6, 0xE3EC].map(a => [a, a + 1]),
];
const kept = a => KEEP.some(([f, t]) => a >= f && a < t);

// the 64 KB as the listing holds it, the ROM and the screen left at 0
function memory() {
  const ram = new Uint8Array(0x10000);
  for (const r of JSON.parse(fs.readFileSync(LISTING, 'utf8')).records) if (r.b) ram.set(r.b, r.a);
  ram.fill(0, 0, 0x4000);
  return ram;
}

// o.whole: the same machine with nothing blanked (test/t-page.js runs the page on both); the
// blanked addresses are in .blank, a Uint8Array(0x10000)
function pack(o = {}) {
  if (!fs.existsSync(LISTING)) throw new Error('pack-data: no listing.json yet, so no way to tell code from data');
  const ram = memory(), keep = named(), blank = new Uint8Array(0x10000);
  let n = 0, state = 0, read = 0;
  for (const r of JSON.parse(fs.readFileSync(LISTING, 'utf8')).records) {
    if (r.t !== 'code' || !r.b) continue;
    for (let i = 0; i < r.b.length; i++) {
      const a = r.a + i;
      if (a < 0x4000) continue;
      if (keep.has(a)) { state++; continue; }
      if (kept(a)) { read++; continue; }
      if (!o.whole) ram[a] = 0;
      blank[a] = 1; n++;
    }
  }
  const data = { ram: Buffer.from(ram.subarray(0x4000)).toString('base64'), from: 0x4000, border: 0 };
  return { state: data, blank, kept: [n, 0xC000 - n, state, read] };
}

if (require.main === module) {
  const p = pack();
  const [n, k, st, rd] = p.kept;
  console.log(n + ' bytes of code blanked, ' + k + ' kept: ' + st + ' of them code the port keeps state in, ' + rd + ' code the game reads as data');
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(p.state));
}
module.exports = { pack, memory, KEEP };
