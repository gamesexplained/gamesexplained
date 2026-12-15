'use strict';
// Writes ../rom-excerpt.json: the ROM's bytes the game reads, for the Play page (never the whole
// ROM). The game, and the ROM's routines it runs (src/rom.js), read two pieces of the 48K ROM:
// - $0205-$0283: the keyboard's tables, which the frame's interrupt (KEYBOARD, $02BF) turns a key
//   into the code it puts in LAST_K with (the main keys, the shifted and symbol-shifted ones);
// - $3C00-$3FFF: the font. The game prints a character below Q ($51) from the ROM's font, through
//   CHARS ($3C00), and from Q up from its own ($FC00); $3C00-$3CFF lies below the first character
//   and is carried so that CHARS + 8 x code always lands in the excerpt.
//   node rom-excerpt.js
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');
const crypto = require('crypto');
const rom = lib.rom();
const PIECES = [[0x0205, 0x0283], [0x3C00, 0x3FFF]];
const hex = a => '$' + a.toString(16).toUpperCase().padStart(4, '0');
const out = {
  rom: 'ZX Spectrum 48K ROM (© 1982 Sinclair Research Ltd)',
  source: '48.rom as ZEsarUX 13.0 and SkoolKit 10.2 ship it, sha1 ' + crypto.createHash('sha1').update(rom).digest('hex'),
  addresses: PIECES.map(([a, b]) => hex(a) + (a === b ? '' : '-' + hex(b))).join(', '),
  why: 'The frame\'s interrupt turns the key held into a code through the keyboard\'s tables ($0205-$0283), and the options and every message print their letters below Q in the ROM\'s own font, through CHARS ($3C00).',
  pieces: PIECES.map(([a, b]) => ({ from: a, bytes: Buffer.from(rom.subarray(a, b + 1)).toString('base64') })),
};
fs.writeFileSync(path.join(lib.GAME, 'rom-excerpt.json'), JSON.stringify(out, null, 1) + '\n');
console.log('wrote rom-excerpt.json: ' + out.addresses + ', ' + PIECES.reduce((s, [a, b]) => s + b - a + 1, 0) + ' bytes');
