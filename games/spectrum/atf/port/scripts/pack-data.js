'use strict';
// The machine as the Play page carries it: the game's data, and none of its program. The page
// starts where the loader hands over to the security check ($E800), with the 48 KB of RAM as the
// listing holds it (test/lib.js's memory()), but every byte of an instruction, as the listing marks
// them, is a zero. What is left is the game's tables, maps, pictures, texts, tunes and the panel,
// which the port reads where the game keeps them.
// Some instructions are the game's state too, and the port keeps that state where the game does:
// operands the code rewrites. Those bytes stay, wherever port/src names their address. So does
// code the game reads as data (KEEP). Of the ROM the page carries only what the missile's noise
// computes from its first 4 KB (ATSound.noiseTable, from ../rom-excerpt.json, which names the
// ROM): the noise itself, never the ROM's bytes. test/t-page.js runs the page's machine on this
// beside the whole memory, and finds any byte it reads that this misses.
//
//   node pack-data.js [out.json]    (default: print what it keeps; with a file, write it)
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');
const { loadPort } = require('../test/port.js');

const GAME = path.join(__dirname, '..', '..');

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
  // hand_half_to_enemy ($89A0) measures every distance after an object's first from the "point"
  // at $89E3, where distance ($B976) leaves IX: the bytes of the code there ($89E4-$89E7)
  [0x89E3, 0x89E8],
];
const kept = a => KEEP.some(([f, t]) => a >= f && a < t);

// o.whole: the same memory with nothing blanked (test/t-page.js runs the page on both); the
// blanked addresses are in .blank, a Uint8Array(65536)
function pack(o = {}) {
  const ram = lib.memory().slice();
  const keep = named(), blank = new Uint8Array(0x10000);
  let n = 0, state = 0, read = 0;
  const L = JSON.parse(fs.readFileSync(path.join(GAME, 'listing.json'), 'utf8'));
  for (const r of L.records) {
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
  // the missile's noise from the ROM's first 4 KB, the only ROM it reads ($CAC0 stays in $0000-$0FFF)
  const rom = new Uint8Array(0x4000);
  rom.set(lib.ROM, lib.EXCERPT.from);
  loadPort();
  const noise = globalThis.ATSound.noiseTable(rom);
  const data = { ram: Buffer.from(ram.subarray(0x4000)).toString('base64'), border: 0, tstates: 0,
    noise: Buffer.from(noise).toString('base64') };
  return { state: data, blank, kept: [n, 0xC000 - n, state, read] };
}

if (require.main === module) {
  const p = pack();
  const [n, k, st, rd] = p.kept;
  console.log(n + ' bytes of code blanked, ' + k + ' kept: ' + st + ' of them code the port keeps state in, ' + rd + ' code the game reads as data');
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(p.state));
}
module.exports = { pack };
