'use strict';
// The machine as the Play page carries it: the game's data, and none of its program. The page
// starts where the game starts ($6900), with the 48 KB from $4000 as test/lib.js's memory() holds
// it (the listing's bytes, the loading screen among them, and the system variables and variables
// the loader leaves), but every byte of an instruction, as the listing marks it, is a zero. What
// is left is the game's skool and its characters' buffers, its graphics, fonts, texts, command
// lists, timetable and tunes, which the port reads where the game keeps them. Some instructions
// are the game's state too, and the port keeps that state where the game does: operands and
// opcodes the code rewrites. Those bytes stay, wherever port/src names their address (M[$xxxx],
// or a helper given the address first, but not the routines' own addresses), with the two bytes
// after it. ../test_play.js runs the
// page's machine on this beside the whole memory, and finds any byte it reads that this misses.
//
//   node pack-data.js            print what it keeps
//   node pack-data.js --rom      write ../../rom-excerpt.json from the ROM (test/lib.js's ROM)
// The ROM's bytes the page carries are rom-excerpt.json's, which names the ROM; never the whole ROM.
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');

const GAME = path.join(__dirname, '..', '..');
const LISTING = path.join(GAME, 'listing.json');
const EXCERPT = path.join(GAME, 'rom-excerpt.json');
const SRC = path.join(__dirname, '../src');

// The ROM's bytes the game reads: the key tables the ROM's interrupt decodes a key with, and the
// two bytes the jump's sound reads by mistake.
const PARTS = [
  { from: 0x0205, to: 0x022B, why: "The main key table, the code of each of the 39 keys other than CAPS SHIFT, which the ROM's interrupt (KEYBOARD, $02BF; K-TEST, $031E) gives a key held: the letters as capitals, the digits, SPACE, ENTER and SYMBOL SHIFT. The game takes its keys from LAST_K ($5C08), which the interrupt fills from it." },
  { from: 0x0260, to: 0x0283, why: "K-DECODE's ($0333) tables for a key held with a shift: CAPS SHIFT with a digit ($0260-$0269, the editing codes) and SYMBOL SHIFT with a letter ($026A-$0283, the symbols). The game reads none of their codes as an action, but they reach LAST_K as the ROM gives them." },
  { from: 0x0361, to: 0x0362, why: "Two bytes of K-DECODE's code ($C6 $20, ADD A,$20) that the jump's sound reads as data: jump_sound ($EAEB) loads HL with $0310, meant for its sweep, then calls $F562 instead, which reads the bytes at $0361 and $0362 for Eric's place." },
];

function writeExcerpt() {
  lib.needRom('the excerpt');
  const out = {
    rom: 'ZX Spectrum 48K ROM (© 1982 Sinclair Research Ltd)',
    source: '48.rom as SkoolKit ships it, sha1 ' + require('crypto').createHash('sha1').update(lib.ROM).digest('hex'),
    parts: PARTS.map(p => ({ addresses: '$' + p.from.toString(16).toUpperCase().padStart(4, '0') + '-$' + p.to.toString(16).toUpperCase().padStart(4, '0'),
      from: p.from, why: p.why, hex: Buffer.from(lib.ROM.subarray(p.from, p.to + 1)).toString('hex') })),
  };
  fs.writeFileSync(EXCERPT, JSON.stringify(out, null, 2) + '\n');
  console.log('wrote rom-excerpt.json: ' + out.parts.map(p => p.addresses).join(', '));
}

function named() {
  const keep = new Set();
  for (const f of fs.readdirSync(SRC)) {
    const text = fs.readFileSync(path.join(SRC, f), 'utf8');
    for (const m of text.matchAll(/(?:\bM\[\(?\s*|\b([A-Za-z_][\w.]*)\((?:M,\s*)?)0x([0-9A-Fa-f]{4})\b/g)) {
      if (m[1] && /(^|\.)(def|jump|jumpGen|Restart|at|sound|run|check|cp)$/.test(m[1])) continue;
      const a = parseInt(m[2], 16);
      for (let k = 0; k < 3; k++) keep.add((a + k) & 0xFFFF);
    }
  }
  return keep;
}

// o.whole: nothing blanked. The blanked addresses are in .blank, a Uint8Array(0x10000).
function pack(o = {}) {
  const ram = lib.memory().slice();
  const keep = named(), blank = new Uint8Array(0x10000);
  let n = 0, state = 0;
  for (const r of JSON.parse(fs.readFileSync(LISTING, 'utf8')).records) {
    if (r.t !== 'code' || !r.b) continue;
    for (let i = 0; i < r.b.length; i++) {
      const a = r.a + i;
      if (keep.has(a)) { state++; continue; }
      if (!o.whole) ram[a] = 0;
      blank[a] = 1; n++;
    }
  }
  const ex = JSON.parse(fs.readFileSync(EXCERPT, 'utf8'));
  // where the blanked bytes are, as [from, length] runs: the random numbers read a byte of every
  // address (the port's readAt), and the page gives those it lacks a stand-in of its own
  const runs = [];
  for (let a = 0x4000; a < 0x10000; a++) {
    if (!blank[a]) continue;
    const last = runs[runs.length - 1];
    if (last && last[0] + last[1] === a) last[1]++; else runs.push([a, 1]);
  }
  const data = { ram: Buffer.from(ram.subarray(0x4000)).toString('base64'), from: 0x4000, border: 7,
    rom: ex.parts.map(p => ({ from: p.from, bytes: Buffer.from(p.hex, 'hex').toString('base64') })), blank: runs };
  return { state: data, blank, kept: [n, 0xC000 - n, state] };
}

if (require.main === module) {
  if (process.argv[2] === '--rom') writeExcerpt();
  else {
    const p = pack();
    const [n, k, st] = p.kept;
    console.log(n + ' bytes of code blanked, ' + k + ' kept: ' + st + ' of them code the port keeps state in');
  }
}
module.exports = { pack, PARTS };
