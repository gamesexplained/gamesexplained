'use strict';
// Writes ../rom-excerpt.json: the ROM's bytes the game reads, for the Play page (never the whole
// ROM). The game prints through the ROM (RST $10, with CHARS at $3C00) and takes its keys from the
// ROM's frame interrupt, so the port reads two pieces of the 48K ROM:
// - $0205-$028D: the keyboard's tables, which the interrupt's KEY-SCAN and KEY-DECODE read to turn
//   a key held into the code the game takes from LAST_K (the options, the version letter, a key to
//   start the tape);
// - $3D00-$3FFF: the font, the characters from space to the copyright sign, which every message
//   and the panel's text are printed in.
//   node scripts/rom-excerpt.js
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');
const crypto = require('crypto');
const rom = lib.rom();
const PIECES = [[0x0205, 0x028D], [0x3D00, 0x3FFF]];
const hex4 = a => '$' + a.toString(16).toUpperCase().padStart(4, '0');
const out = {
  rom: 'ZX Spectrum 48K ROM (© 1982 Sinclair Research Ltd)',
  source: '48.rom as SkoolKit ships it, sha1 ' + crypto.createHash('sha1').update(rom).digest('hex'),
  addresses: PIECES.map(([a, b]) => hex4(a) + '-' + hex4(b)).join(', '),
  why: 'The keyboard\'s tables, which the ROM\'s frame interrupt reads to turn a key held into the code the game takes from LAST_K; and the font, which the game\'s text is printed in through RST $10 (CHARS at $3C00).',
  pieces: PIECES.map(([a, b]) => ({ from: a, bytes: Buffer.from(rom.subarray(a, b + 1)).toString('base64') })),
};
fs.writeFileSync(path.join(lib.GAME, 'rom-excerpt.json'), JSON.stringify(out, null, 1) + '\n');
console.log('wrote rom-excerpt.json: ' + out.addresses + ', ' + PIECES.reduce((s, [a, b]) => s + b - a + 1, 0) + ' bytes');
