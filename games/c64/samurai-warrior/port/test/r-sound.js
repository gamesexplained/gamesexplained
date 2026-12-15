'use strict';
// The sound's routines (src/g-sound.js).
module.exports = add => {
  add('tune_start', { outs: ['a'], setup: (M, c, rnd) => { if (rnd(2)) M[0x540F] = rnd(7); return { a: rnd(2) ? rnd(7) : 7 + rnd(10) }; } });
  add('music_play', { cases: 100, outs: [] });
};
