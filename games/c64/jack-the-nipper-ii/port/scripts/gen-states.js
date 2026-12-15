'use strict';
// Moments of play for the routines' checks and the lockstep (work/states, never committed): the
// game from the loader's hand-over, driven by scripted input (test/lib.js script), saved at the
// start of a pass every so many frames.
//   node gen-states.js [frames] [every] [seed]
const lib = require('../test/lib.js');
const frames = +(process.argv[2] || 6000), every = +(process.argv[3] || 100), seed = +(process.argv[4] || 1);
const input = lib.script(frames, seed);
const m = lib.boot();
let last = -every, n = 0, f = 0;
m.onPass = mm => {
  if (mm.frames - last >= every && mm.frames > 130) { lib.save(mm, 's' + seed + '-' + String(mm.frames).padStart(6, '0'), mm.frames); last = mm.frames; n++; }
  return false;
};
while (m.frames < frames) {
  m.joy = 0x1F & ~input[Math.min(m.frames, input.length - 1)];
  m.runCycles(lib.FRAME / 4);
}
console.log(n + ' states saved to ' + lib.STATES);
