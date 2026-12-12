'use strict';
// Writes games/spectrum/mindfighter/rom-excerpt.json: the bytes of the Spectrum 128's ROM 1 (the
// 48 BASIC ROM the game runs on) that the port reads, from SkoolKit's own copy: the game reads
// $004B itself, and the ROM routines it calls read the rest, which the port runs (src/rom.js).
//   node rom-excerpt.js
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const GAME = path.resolve(__dirname, '../..');
const lib = require('../test/lib.js');
const PARTS = [
  [0x004B, 0x004B, "The byte IS128 ($85E8) reads to tell the 128's ROM from the 48K's: $BF on a 48K, other here, so the game knows to use the 128's banks."],
  [0x0205, 0x0284, "The keyboard's tables, which the frame interrupt's KEY-SCAN and KEY-DECODE read to turn a key held into the character the game takes from LAST_K: the main keys, the extended mode's, the symbol shift's, and the digits' control codes."],
  [0x09A1, 0x09F3, "The tape's messages ('Start tape, then press any key.', 'Program: ', 'Bytes: ' and the rest), which the ROM's LD-CONTRL prints through the game's own text (REDIRECT, $7E00) while a position loads."],
];
function main() {
  const rom = lib.wl.rom128().subarray(0x4000);
  const sha = crypto.createHash('sha1').update(rom).digest('hex');
  const out = {
    rom: 'ZX Spectrum 128 ROM 1, the 48 BASIC ROM of the Spectrum 128 (© 1985 Sinclair Research Ltd)',
    source: '128-1.rom as SkoolKit ships it, sha1 ' + sha,
    parts: PARTS.map(([a, b, why]) => ({ addresses: '$' + a.toString(16).toUpperCase().padStart(4, '0') + (b > a ? '-$' + b.toString(16).toUpperCase().padStart(4, '0') : ''),
      from: a, why, hex: Buffer.from(rom.subarray(a, b + 1)).toString('hex') })),
  };
  fs.writeFileSync(path.join(GAME, 'rom-excerpt.json'), JSON.stringify(out, null, 1) + '\n');
  console.log('wrote rom-excerpt.json:', out.parts.map(p => p.addresses).join(', '));
}
main();
