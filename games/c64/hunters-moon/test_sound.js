#!/usr/bin/env node
// Hold the How it works page's music and effects players against the game's own code. index.html's
// hm-sound block (createDriver) runs the game's music driver and effects driver over HM_RANGES only,
// for each button of the music player (HM_TUNES) and of the effects player (HM_EFFECTS). Here the
// game's own path runs on the kit's simulator over the whole listing: for a tune, the store of its
// number in music_state ($0C4E, as the title at $8DBB, the end at $1268 and the game over at $91D9
// do), then music_play ($0D9E) once a frame, as the title's and the play interrupts call it ($8FA5,
// $1B77); for an effect, sfx_init ($4DDF, as the cold start calls it), the request bytes the game
// writes for that event ($4DA0, $4DA7, $4DAE, or the flags $4DDD and $4DDE), then sfx_play ($4E15)
// once a frame, as the play interrupt calls it with no music on ($1B7D). Both must write the same
// values to the same registers of the sound chip in the same order, frame by frame, for 3,000
// frames a button, with $D41B read as the same value; and the page's button must stop on the frame
// the game's state says: music_state 0 for a tune, and for an effect 50 frames after every voice's
// delay ($4DBB, $4DC2, $4DC9) has run out. Every button must write to the chip. Exits 1 on any
// difference.
//   node games/c64/hunters-moon/test_sound.js
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const kit = require(path.join(ROOT, 'kit/cpu/cpu6502.js')), { CPU } = kit;
const g = game(__dirname);
const { createDriver, HM_TUNES, HM_EFFECTS, HM_RANGES } = g.run('index.html', 'hm-sound', 'createDriver', 'HM_TUNES', 'HM_EFFECTS', 'HM_RANGES');
const L = g.listing();
const FRAMES = 3000;
let bad = 0, frames = 0;
const ends = [];
const fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); };
const mem = HM_RANGES.map(([a, b]) => [a, Array.from(L.ram.subarray(a, b + 1))]);
[['tunes', HM_TUNES], ['effects', HM_EFFECTS]].forEach(([set, list]) => list.forEach((c, t) => {
  const m = L.ram.slice(), frame = { w: [] };
  let osc = 0;
  const io = {
    read(a) { if (a === 0xD41B) return osc; throw new Error('read $' + a.toString(16)); },
    write(a, v) { if (a >= 0xD400 && a <= 0xD418) frame.w.push(a - 0xD400, v); else throw new Error('write $' + a.toString(16)); },
  };
  const cpu = new CPU(m, { port: 0x35, io });
  const drv = createDriver({ mem, list }, kit);
  if (c.tune) m[0x0C4E] = c.tune;
  else {
    cpu.call(0x4DDF, {});
    if (c.flag) m[c.flag] = 0xFF; else { m[0x4DA0] = c.req[0]; m[0x4DA7] = c.req[1]; m[0x4DAE] = c.req[2]; }
  }
  drv.init(t);
  let done = -1, sounded = false, tail = 0;
  for (let f = 0; f < FRAMES && done < 0; f++) {
    osc = (f * 37 + 11) & 0xFF;
    drv.readback(0, osc, 0);
    frame.w = [];
    cpu.call(c.tune ? 0x0D9E : 0x4E15, {}, { maxSteps: 200000 });
    drv.play();
    if (frame.w.join() !== drv.writes.join()) fail(set, c.name, 'frame ' + f, frame.w.join(), '|', drv.writes.join());
    if (drv.times.length * 2 !== drv.writes.length) fail(set, c.name, 'frame ' + f, 'times and writes differ in number');
    if (frame.w.length) sounded = true;
    if (c.tune) { if (!m[0x0C4E]) done = f; }
    else if (!m[0x4DBB] && !m[0x4DC2] && !m[0x4DC9]) { if (++tail >= 50) done = f; } else tail = 0;
    if ((done >= 0) === drv.playing()) fail(set, c.name, 'frame ' + f, 'game', done >= 0 ? 'done' : 'playing', 'page', drv.playing() ? 'playing' : 'stopped');
    frames++;
  }
  if (!sounded) fail(set, c.name, 'wrote nothing to the sound chip');
  ends.push(c.name + ' ' + (done < 0 ? 'plays on' : done + 1 + ' frames'));
}));
console.log(`${HM_TUNES.length + HM_EFFECTS.length} buttons, ${frames} frames: ` + (bad ? bad + ' differences' : 'every write matches the game\'s code; ' + ends.join(', ')));
process.exit(bad ? 1 : 0);
