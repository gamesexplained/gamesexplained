'use strict';
// The Graphics tab (graphics.html) against the game's own code and bytes:
// - its port files are play.html's, so the story is drawn by the code the Play tab plays;
// - the creature types it shows (block sb-kinds) are the ones the rooms list, with the count of
//   rooms for each, as the Map tab's copy of enter_room finds them (levels.html, sb-rooms);
// - block sb-frames reads a frame's three-bit values in the order the port's unpack ($8BC8) writes
//   them down the buffer, for every frame of every set, and each set's count of frames fills the
//   room up to the next set's first frame;
// - the six story screens (block sb-story) are the screens the game's own intro_pages ($D3D0) has
//   drawn, run on the Z80 (kit/spectrum/z80.js) from the same bytes, each time it waits for fire.
//   node games/spectrum/switchblade/test_graphics.js
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { CPU } = require(path.resolve(__dirname, '../../../kit/spectrum/z80.js'));
const g = game(__dirname);

let fails = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails++; };

const FILES = ['core.js', 'g-text.js', 'g-irq.js', 'g-sound.js'];
for (const f of FILES) g.sameBlock('port/src/' + f, 'play.html');
check(true, 'graphics.html carries the same ' + FILES.length + ' port files as play.html');

g.lib('spectrum');
const main = g.listing('parts/main/listing.json').ram, bank4 = g.listing('parts/bank-04/listing.json').ram;
const page = require('fs').readFileSync(path.join(__dirname, 'graphics.html'), 'utf8');
const kinds = JSON.parse(page.match(/<script type="application\/json" id="sb-kinds">([^<]*)<\/script>/)[1]);

// the creature types against the rooms
g.run('levels.html', 'port/src/core.js', 'SBPort');
for (const f of ['g-sprite.js', 'g-text.js', 'g-object.js', 'g-draw.js', 'g-room.js']) g.run('levels.html', 'port/src/' + f, 'SBGroups');
const { sbRooms } = g.run('levels.html', 'sb-rooms', 'sbRooms');
const R = sbRooms(main, g.json('rom-excerpt.json'));
const count = {};
for (const r of R.rooms) for (const k of new Set(R.enter(r.n).creatures.map(c => c.kind & 0x7F))) if (k >= 0x23) count[k] = (count[k] || 0) + 1;
const want = Object.keys(count).map(Number).sort((a, b) => a - b).map(k => [k, count[k]]);
check(JSON.stringify(want) === JSON.stringify(kinds), 'the ' + kinds.length + ' creature types and their rooms are the ones the rooms list');

// the frames against the port's unpack; How it works draws its rewards and Discoveries its weapons
// with the same block
const shared = g.sameBlock('sb-frames');
check(shared.pages.length >= 2, 'the frames block is the same on ' + shared.pages.join(' and '));
const { sbFrames } = g.run('graphics.html', 'sb-frames', 'sbFrames');
const F = sbFrames(main);
const P0 = global.SBPort.makePort(main.slice(), { in: () => 0xFF, out: () => {} });
let frames = 0, wrong = [];
const bases = [];
for (let i = 0; i < 24; i++) bases.push(F.set(i).base);
for (let i = 0; i < 24; i++) {
  const s = F.set(i), next = Math.min(...bases.filter(b => b > s.base), 0xFD98);
  if (s.base + F.count(i) * s.size > next || next - (s.base + F.count(i) * s.size) >= s.size) wrong.push('set ' + i + ' count');
  for (let f = 0; f < F.count(i); f++, frames++) {
    const fr = F.frame(i, f);
    let a = s.base + f * s.size;
    for (let c = 0; c < s.cols; c++) for (let gr = 0; gr < s.lines >> 3; gr++, a += 3) {
      const vals = P0.unpack8(a);
      for (let r = 0; r < 8; r++) {
        const y = gr * 8 + r, v = fr.px[y * fr.w + c * 3] << 2 | fr.px[y * fr.w + c * 3 + 1] << 1 | fr.px[y * fr.w + c * 3 + 2];
        if (v !== vals[r]) { wrong.push('set ' + i + ' frame ' + f); c = s.cols; break; }
      }
    }
  }
}
check(!wrong.length, frames + ' frames in 24 sets read as unpack reads them' + (wrong.length ? ': ' + wrong.slice(0, 5).join(', ') : ''));
const walk = F.template(0x65CA);
check(walk.set === 3 && walk.frames.join() === '37,38,39,40,41,42' && walk.time === 3, 'Hiro walks on frames 37 to 42 of set 3, three fiftieths each');
check([0x26, 0x27, 0x28, 0x29].every(k => F.creature(k).set === 2 && F.creature(k).points === 5000), 'the four big creatures are drawn from set 2 and score 5,000');

// the story against the game's intro_pages on the Z80
for (const f of FILES) g.run('graphics.html', 'port/src/' + f, f === 'core.js' ? 'SBPort' : 'SBGroups');
const { sbStory } = g.run('graphics.html', 'sb-story', 'sbStory');
const screens = sbStory(main, bank4);
const m = new Uint8Array(0x10000);
m.set(main); m.set(bank4.subarray(0xC000), 0xC000);
const cpu = new CPU(m, { io: { in: () => 0xFF, out: () => {} } });
cpu.setRegs({ pc: 0xD3D0, sp: 0x5FF0 }); m[0x5FF0] = 0; m[0x5FF1] = 0;
const z80 = [];
for (let n = 0; cpu.pc !== 0; n++) {
  if (n > 5e7) throw new Error('intro_pages did not return');
  // wait_fire ($831F) and the short waits ($8321, H turns of five frames): the screen kept at
  // each wait for fire, and every wait ended at once, fire not pressed (NZ)
  if (cpu.pc === 0x831F || cpu.pc === 0x8321) {
    if (cpu.pc === 0x831F) z80.push(m.slice(0x4000, 0x5B00));
    cpu.f &= ~0x40; cpu.pc = cpu.pop(); continue;
  }
  cpu.step();
}
check(screens.length === 6 && z80.length === 6, 'the story stops for fire six times (page ' + screens.length + ', game ' + z80.length + ')');
const same = screens.filter((s, k) => z80[k] && Buffer.compare(Buffer.from(s), Buffer.from(z80[k])) === 0).length;
check(same === z80.length, same + ' of ' + z80.length + ' story screens the same as the game draws them, byte for byte');

// Discoveries 01: the seven weapons as hiro_attack ($926E) throws them, type $3F + the weapon's
// number, each template's power byte (what hit_one, $970A, takes off a creature's energy) and its
// frame set, which must be one of the thrown weapons' sets (7 and 8) or the points figures' (9).
{
  const { sbWeapons } = g.run('discoveries.html', 'sb-weapons', 'sbWeapons');
  const W = sbWeapons(main);
  check(W.map(w => w.power).join(',') === '3,3,1,3,0,3,3' && W.every(w => w.set >= 7 && w.set <= 9 && w.frame < F.count(w.set)),
    'the weapons: powers ' + W.map(w => w.power).join(', ') + ', sets ' + W.map(w => w.set).join(', '));
  // hiro_attack makes the type with DEC A; ADD A,$40 from the weapon's number ($9288)
}
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
