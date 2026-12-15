'use strict';
// Moments of play for the tests, saved in work/states: the game from the hand-over into play, then
// played by a seeded run of keys (player, which the lockstep uses too), a state saved every
// `every` passes.
//   node port/test/sessions.js [name] [passes] [every] [seed] [area x y camera] [door=ABCD] [give=6D,2A]
// With an area, the hero is first taken there: the options called up with 6, the area, the place
// and the camera written in, and the game resumed with 1, which draws the scene where he stands;
// with door= (a door's record, in hex), through that door from the area instead (x and y are
// left out then, and the camera is the third number). give= puts objects in his hands (their
// shapes, in hex) on the way.
const lib = require('./lib.js');

// The keys held for a stretch of passes: mostly walking, with turns, thrusts and the object keys
// (Q takes, W drops, 2 and 3 choose), each object key for two passes.
const MOVES = [['X'], ['X'], ['X'], ['X'], ['Z'], ['Z'], ['Z'], ['A'], ['S'], ['Q'], ['W'], ['2'], ['3'], ['SPACE'],
  ['X', 'SPACE'], ['Z', 'SPACE'], []];
function player(rnd) {
  let held = [], left = 0;
  return (n, m) => {
    if (left-- <= 0) {
      held = MOVES[rnd(MOVES.length)];
      left = held.length && (held[0] === 'A' || held[0] === 'S' || /[QW23]/.test(held[0])) ? 2 : 4 + rnd(30);
    }
    m.releaseAll();
    for (const k of held) m.press(k);
  };
}

if (require.main === module) {
  const args = process.argv.slice(2), opt = {};
  for (const a of args.filter(a => a.includes('='))) { const [k, v] = a.split('='); opt[k] = v; }
  const [name = 'walk', passes = 600, every = 20, seed = 1, area, x, y, cam] = args.filter(a => !a.includes('='));
  const play = player(lib.makeRnd(+seed));
  const m = lib.boot();
  lib.toPlay(m);
  const give = opt.give ? opt.give.split(',').map(h => parseInt(h, 16)) : null;
  if (opt.door) lib.teleportDoor(m, +area, parseInt(opt.door, 16), { give, cam: +(x || 0) });
  else if (area !== undefined) lib.teleport(m, +area, +x, +y, +(cam || 0), { give });
  else if (give) throw new Error('give= needs a place');
  let n = 0;
  m.onPass = () => {
    play(n, m);
    if (n % +every === 0) lib.writeState(name + '-' + String(n).padStart(5, '0'), m);
    n++;
    return n > +passes;
  };
  const t0 = Date.now();
  m.runUntilPass(() => n > +passes);
  console.log(name + ': ' + n + ' passes, ' + m.frames + ' frames, ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s; area ' + m.ram[0xDFDD] + ' X ' + (m.ram[0xDFC3] | m.ram[0xDFC4] << 8) + ' Y ' + (m.ram[0xDFC5] | m.ram[0xDFC6] << 8));
}
module.exports = { player, MOVES };
