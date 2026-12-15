'use strict';
// Moments of play for the tests, saved in work/states: the game from the hand-over into play, then
// played by a seeded run of keys, a state saved every `every` passes.
//   node port/test/sessions.js [name] [passes] [every] [seed] [area x y camera]
// With an area, the hero is first taken there: the options called up with 6, the area, the place
// and the camera written in, and the game resumed with 1, which draws the scene where he stands.
const lib = require('./lib.js');
const [name = 'walk', passes = 600, every = 20, seed = 1, area, x, y, cam] = process.argv.slice(2);
const rnd = lib.makeRnd(+seed);
const m = lib.boot();
lib.toPlay(m);
if (area !== undefined) lib.teleport(m, +area, +x, +y, +(cam || 0));
// the keys held for a stretch of passes: mostly walking, with turns, thrusts and the object keys
const MOVES = [['X'], ['X'], ['X'], ['X'], ['Z'], ['Z'], ['Z'], ['A'], ['S'], ['Q'], ['W'], ['2'], ['3'], ['SPACE'],
  ['X', 'SPACE'], ['Z', 'SPACE'], []];
let held = [], left = 0, n = 0;
m.onPass = () => {
  if (left-- <= 0) {
    held = MOVES[rnd(MOVES.length)];
    left = held.length && (held[0] === 'A' || held[0] === 'S' || /[QW23]/.test(held[0])) ? 2 : 4 + rnd(30);
  }
  m.releaseAll();
  for (const k of held) m.press(k);
  if (n % +every === 0) lib.writeState(name + '-' + String(n).padStart(5, '0'), m);
  n++;
  return n > +passes;
};
const t0 = Date.now();
m.runUntilPass(() => n > +passes);
console.log(name + ': ' + n + ' passes, ' + m.frames + ' frames, ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s; area ' + m.ram[0xDFDD] + ' X ' + (m.ram[0xDFC3] | m.ram[0xDFC4] << 8) + ' Y ' + (m.ram[0xDFC5] | m.ram[0xDFC6] << 8));
