'use strict';
// The two programs as the Play page carries them: their data, and none of their code. The page
// starts where the port's tests do (test/lib.js), but every byte of an instruction, as the listings
// mark them, is a zero. What is left is the tables, texts, fonts, sprites, level files, tunes and
// pictures, which the port reads where the programs keep them. The operands the code changes as it
// runs, and the variables it keeps among its instructions, stay too, since the port keeps the same
// numbers in the same bytes: those its names give. ../../test_play.js runs the page's machine on
// this beside the whole memory, and finds any other byte it reads.
//   node pack-data.js     print what it keeps
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const b64 = a => Buffer.from(a).toString('base64');

// ram with the code of a part's listing blanked, but for what names (address: true) says
function blank(ram, part, names, count) {
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, '../parts', part, 'listing.json'), 'utf8'));
  for (const r of L.records) {
    if (r.t !== 'code') continue;
    for (let i = 0; i < r.b.length; i++) {
      if (i && (names.has(r.a + i) || (i === 2 && names.has(r.a + 1)))) { count.kept++; continue; }
      ram[r.a + i] = 0; count.blank++;
    }
  }
  return ram;
}
function pack() {
  const lib = require('../test/lib.js'), count = { blank: 0, kept: 0 };
  require('../src/names.js');
  const { ram, files, vic } = lib.frontMemory(), m = new lib.Machine({ ram: ram.slice(), vic, pc: 0x2800, dma: true, cia: true }), s = m.save();
  const front = { ram: b64(blank(ram, 'front', new Set(Object.values(globalThis.GauntletFrontNames)), count)) };
  for (const k of ['colour', 'vic', 'cmp', 'pra', 'ddra', 'ddrb', 'pra2', 'ddra2', 'lastLine']) front[k] = s[k];
  front.cpu = { cycles: s.cpu.cycles };
  // the tune, the font and the pictures are the files' own; the program loads them where they go
  const game = b64(blank(lib.memory(), 'game', new Set(Object.values(lib.N)), count));
  return { data: { front, files: files.map(f => b64(f || [])), game, levels: lib.LEVELS.map(b64) }, count };
}
if (require.main === module) { const { count, data } = pack(); console.log(count.blank + ' bytes of code blanked, ' + count.kept + ' kept that the port reads or changes; ' + Math.round(JSON.stringify(data).length / 1024) + ' KB'); }
module.exports = { pack };
