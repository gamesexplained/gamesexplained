#!/usr/bin/env node
// Hold the Music tab's player against the game's own players. music.html's ln2-music block
// (createDriver) runs each tune's player on the kit's 6502, handed in as sid.js hands it, for every
// button (LN2_TUNES): the title card's driver from its title load, the level's from its level load
// with the bytes it loads with (LN2_LOADED) put back. The same calls on the kit's simulator over the
// part's whole listing, with the same bytes put back and the SID's data bus answering reads as VICE's
// does (C64Sid.engine().createBus), must write the same values to the same registers in the same
// order, frame by frame. The calls are the game's: for a title, music_state set to 1 as
// TitleWaitForFire sets it ($1716) and music_play ($4002) once a frame ($1725); for a level, the
// raster interrupt's music_state set to 1 when it finds 0 ($1F59-$1F60) and music_play ($1F76).
// 6,000 frames a tune. It exits 1 on any difference.
//   node games/c64/last-ninja-2/test_music.js [page.html]
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const kit = require(path.join(ROOT, 'kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname), page = process.argv[2] || 'music.html';
const { createDriver, LN2_TUNES, ln2TuneMem, LN2_LOADED } = g.run(page, 'ln2-music', 'createDriver', 'LN2_TUNES', 'ln2TuneMem', 'LN2_LOADED');
g.lib('sid');
const Z = { a: 0, x: 0, y: 0, n: 0, v: 0, d: 0, z: 0, c: 0 };
const FRAMES = 6000;
let bad = 0, frames = 0, gates = 0;
const fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); };
const listings = new Map();
const listing = (part) => { if (!listings.has(part)) listings.set(part, g.listing(`parts/${part}/listing.json`)); return listings.get(part); };
// every engine call of music_play and every write of music_state is one of those the test makes
const E = listing('engine'), calls = [];
for (const r of E.listing.records) if (r.t === 'code' && r.oa >= 0x4000 && r.oa <= 0x4002 && ['jsr', 'sta'].includes(r.m)) calls.push(r.a.toString(16));
if (calls.join() !== '1716,1725,1810,1f60,1f76') fail('the engine touches the driver at', calls.join(), 'not at 1716, 1725, 1810, 1f60 and 1f76');
const tunes = LN2_TUNES.map((c) => Object.assign({}, c, { mem: ln2TuneMem(c, listing(c.part)) }));
tunes.forEach((c, t) => {
  const m = listing(c.part).ram.slice(), frame = { w: [] };
  for (const [a, v] of (c.loaded ? LN2_LOADED[c.loaded] : [])) m.set(v, a);
  const bus = C64Sid.engine().createBus('8580');
  const io = {
    read(a, cpu) { if (a >= 0xD400 && a <= 0xD41F) return bus.read(a & 31, cpu.cycles, 0); throw new Error('read $' + a.toString(16)); },
    write(a, v, cpu) { if (a >= 0xD400 && a <= 0xD418) { frame.w.push(a - 0xD400, v); bus.write(v, cpu.cycles); } else throw new Error('write $' + a.toString(16)); },
  };
  const cpu = new CPU(m, { port: { dir: 0x2F, data: 0x35 }, io });
  const drv = createDriver({ tunes }, kit);
  drv.init(t);
  if (c.title) m[0x4000] = 1;
  for (let f = 0; f < FRAMES; f++) {
    frame.w = [];
    if (!c.title && m[0x4000] === 0) m[0x4000] = 1;
    cpu.call(0x4002, Z, { maxSteps: 200000 });
    drv.play();
    if (frame.w.join() !== drv.writes.join()) fail(c.name, 'frame ' + f, frame.w.join(), '|', drv.writes.join());
    for (let k = 0; k < frame.w.length; k += 2) if (frame.w[k] % 7 === 4 && frame.w[k] < 21 && frame.w[k + 1] & 1) gates++;
    frames++;
  }
  if (!drv.playing()) fail(c.name, 'stopped');
});
if (!gates) fail('no voice was ever gated on: the test played silence');
console.log(`${LN2_TUNES.length} tunes, ${frames} frames, ${gates} gate writes: ` + (bad ? bad + ' differences' : 'every write matches the game\'s players'));
process.exit(bad ? 1 : 0);
