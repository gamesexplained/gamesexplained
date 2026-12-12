'use strict';
// Writes ../rom-excerpt.json: the ROM's bytes the game reads, for the Play page (never the whole
// ROM). The game reads three pieces of the 48K ROM:
// - $0000-$00FF: its random numbers add the byte at $00nn, nn the low byte of the pass counter
//   ($5DCC), each pass ($69D6);
// - $0244: after a game's first frame tick, the instruction at $69D3 reads its byte from here in
//   place of $5DCE (the operand unpatch, $698B, writes);
// - $3C00-$3FFF: the characters it prints, through CHARS ($5C36, $3C00) at 8 bytes a character: the
//   font from $3D00 and, for a digit of lives past 207 (lives + $30 wraps below $20), the $FF bytes
//   before it.
//   node rom-excerpt.js
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');
const crypto = require('crypto');
const rom = lib.rom();
const PIECES = [[0x0000, 0x00FF], [0x0244, 0x0244], [0x3C00, 0x3FFF]];
const out = {
  rom: 'ZX Spectrum 48K ROM (© 1982 Sinclair Research Ltd)',
  source: '48.rom as ZEsarUX 13.0 and SkoolKit 10.2 ship it, sha1 ' + crypto.createHash('sha1').update(rom).digest('hex'),
  addresses: PIECES.map(([a, b]) => '$' + a.toString(16).toUpperCase().padStart(4, '0') + (a === b ? '' : '-$' + b.toString(16).toUpperCase().padStart(4, '0'))).join(', '),
  why: 'The random numbers add a byte of $0000-$00FF each pass (the address\'s low byte is the pass counter\'s), and after the first frame tick also the byte at $0244 ($C1); the text is printed in the ROM\'s own font, through CHARS ($3C00), and a digit of lives past 207 reads the bytes before the font.',
  pieces: PIECES.map(([a, b]) => ({ from: a, bytes: Buffer.from(rom.subarray(a, b + 1)).toString('base64') })),
};
fs.writeFileSync(path.join(lib.GAME, 'rom-excerpt.json'), JSON.stringify(out, null, 1) + '\n');
console.log('wrote rom-excerpt.json: ' + out.addresses + ', ' + PIECES.reduce((s, [a, b]) => s + b - a + 1, 0) + ' bytes');
