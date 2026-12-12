'use strict';
// The machine as the Play page carries it (page/runtime.js, create's data): the 32 KB the tape loads
// at $8000, rebuilt from the committed listing, with the game's code ($85CC-$934B) and the remnant
// of its source text that follows it ($934C-$9CFF) blanked, since the port is the program and the
// game reads neither as data; the screen as the loader leaves it (mm1's white attributes, a clear
// bitmap); and the ROM's font from rom-excerpt.json.
//   const { pack } = require('./pack-data.js'); pack()   // { ram, from, screen, rom }
const fs = require('fs'), path = require('path');
const GAME = path.resolve(__dirname, '../..');
function pack() {
  const L = JSON.parse(fs.readFileSync(path.join(GAME, 'listing.json'), 'utf8'));
  const mem = new Uint8Array(0x10000);
  for (const r of L.records) if (r.b) for (let i = 0; i < r.b.length; i++) mem[r.a + i] = r.b[i];
  mem.fill(0, 0x85CC, 0x9D00);
  const screen = new Uint8Array(6912);
  screen.fill(0x38, 6144);
  const ex = JSON.parse(fs.readFileSync(path.join(GAME, 'rom-excerpt.json'), 'utf8'));
  return {
    from: 0x8000, ram: Buffer.from(mem.subarray(0x8000)).toString('base64'),
    screen: Buffer.from(screen).toString('base64'), border: 7,
    rom: { from: ex.from, hex: ex.hex },
  };
}
module.exports = { pack };
