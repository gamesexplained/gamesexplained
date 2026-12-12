'use strict';
// Writes ../rom-excerpt.json: what the Play page carries of the 48K ROM (AGENTS.md, "No binaries,
// ever"), from SkoolKit's copy (test/lib.js). Two parts:
// - the font, $3D00-$3FFF, the bytes the game prints with (CHARS, $5C36, is $3C00);
// - the top bit of each byte from $0000 to $21FF, a value the game computes from them:
//   place_objects ($A2BD) scatters the room's objects by bit 7 of 512 ROM bytes from
//   ((pass counter AND $1F) x 256 + FRAMES). Packed eight to a byte, the lowest address in bit 7.
// death_noise ($BEEE) reads sixteen bytes there too, for the lengths of its waves (bits 0-6): the page
// does not carry those, and plays waves of lengths of its own (page/runtime.js).
//   node rom-excerpt.js
const fs = require('fs'), path = require('path');
const lib = require('../test/lib.js');
const ROM = lib.rom();
const bits = new Uint8Array(0x2200 / 8);
for (let a = 0; a < 0x2200; a++) if (ROM[a] & 0x80) bits[a >> 3] |= 0x80 >> (a & 7);
const hex = b => Buffer.from(b).toString('hex');
const out = {
  rom: 'ZX Spectrum 48K ROM (© 1982 Sinclair Research Ltd)',
  source: '48.rom as SkoolKit 10.2 ships it, sha1 5ea7c2b824672e914525d1d5c419d71b84a426a2',
  parts: [
    { addresses: '$3D00-$3FFF', from: 0x3D00, why: 'The font: the game prints its scores, its messages, the menu and the hall of fame in the ROM\'s own characters, eight bytes each from CHARS ($5C36, $3C00) + 8 x the character code (print_char $B589).', hex: hex(ROM.subarray(0x3D00, 0x4000)) },
    { addresses: '$0000-$21FF, bit 7 only', from: 0, bits: true, length: 0x2200, why: 'place_objects ($A2BD) puts an object in a room\'s place where bit 7 of the ROM byte at ((pass counter AND $1F) x 256 + FRAMES) + n is clear, n counting on over the 512 places. Only that bit of each byte is here, eight to a byte, the lowest address in bit 7.', hex: hex(bits) },
  ],
};
fs.writeFileSync(path.join(__dirname, '..', '..', 'rom-excerpt.json'), JSON.stringify(out, null, 1) + '\n');
console.log('wrote rom-excerpt.json: ' + out.parts.map(p => p.addresses + ' (' + p.hex.length / 2 + ' bytes)').join(', '));
