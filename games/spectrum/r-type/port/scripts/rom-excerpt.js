'use strict';
// Writes ../rom-excerpt.json: the ROM's bytes the game reads, for the Play page (never the whole
// ROM). The game reads the 48K ROM in three ways:
// - $0000-$00FF: an alien whose level code has just scored is sent along a path from the address
//   the score left in DE ($00nn), read until a byte of $80 or more ends it; and the random numbers,
//   which walk through memory from $0000 again each time a boss is destroyed, start there;
// - $0C00-$0EFF and $1C00-$1EFF: the noise effect (sound command 7, $FA71) plays bits 3 and 4 of
//   the bytes from $0EFF or $1EFF downwards, a burst at a time. The page carries only those two
//   bits of each, the values the game sends to the speaker, as masked: 0x18;
// - everywhere else, the random walk alone, which on the page reads a stand-in (page/runtime.js).
//   node rom-excerpt.js
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const lib = require('../test/lib.js');
const rom = lib.rom();
const PIECES = [[0x0000, 0x00FF, 0xFF], [0x0C00, 0x0EFF, 0x18], [0x1C00, 0x1EFF, 0x18]];
const hex = a => '$' + a.toString(16).toUpperCase().padStart(4, '0');
const out = {
  rom: 'ZX Spectrum 48K ROM (© 1982 Sinclair Research Ltd)',
  source: '48.rom as ZEsarUX 13.0 and SkoolKit 10.2 ship it, sha1 ' + crypto.createHash('sha1').update(rom).digest('hex'),
  addresses: PIECES.map(([a, b, m]) => hex(a) + '-' + hex(b) + (m === 0xFF ? '' : ' (bits 3 and 4)')).join(', '),
  why: 'An alien that has just scored follows a path from the address the score left behind, $00nn, which ends at the first byte of $80 or more; the random numbers walk from $0000 again after each boss (past $00FF the page gives numbers of its own). The noise effect plays bits 3 and 4 of the bytes from $0EFF and $1EFF downwards.',
  pieces: PIECES.map(([a, b, m]) => Object.assign({ from: a, bytes: Buffer.from(rom.subarray(a, b + 1).map(v => v & m)).toString('base64') }, m === 0xFF ? {} : { masked: m })),
};
fs.writeFileSync(path.join(lib.GAME, 'rom-excerpt.json'), JSON.stringify(out, null, 1) + '\n');
console.log('wrote rom-excerpt.json: ' + out.addresses);
