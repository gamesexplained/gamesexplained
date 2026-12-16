'use strict';
// A session through the ways in and out of play that the scripted sessions (test/lib.js script)
// seldom reach, each forced in turn, for a machine or a page alike: the game started from the
// credits, played for a while, paused with the Commodore key and let go with fire, paused and
// ended with RUN/STOP, ended by the last life lost, and ended through the way out. The last two are
// forced where the game would set them: game_over ($04B8), as lose_life sets it, and the way out's
// three bytes ($04B9, $02CB, $02F7), as the type 24 creature's handler sets them, each poked at a
// frame's start. scripts/time-routines.js measures the game along it, and ../../test_play.js
// drives the page alone along it.
//   const drive = require('./paths.js').driver(seed)
//   const { joy, keys, poke } = drive(frame, M)   M the game's memory as the frame begins; joy
//       the joystick's bits pressed (1 up, 2 down, 4 left, 8 right, 16 fire), keys the names of
//       the keys held (kit/c64/machine.js's), poke [address, value] pairs to write before the frame
const path = require('path');
const lib = require(path.join(__dirname, '../test/lib.js'));

const STAGES = ['credits', 'play', 'pause', 'play', 'quit', 'credits', 'play', 'game over', 'credits', 'play', 'way out', 'credits', 'play'];
function driver(seed = 7) {
  const moves = lib.script(200000, seed);
  let stage = 0, at = 0, k = 140, fired = -1;
  const next = f => { stage++; at = f + 1; };
  return function (f, M) {
    const out = { joy: 0, keys: [], poke: [], stage: STAGES[Math.min(stage, STAGES.length - 1)] };
    const t = f - at;
    switch (STAGES[stage]) {
      case 'credits':                          // fire for six frames, a second after the credits are up
        if (fired < 0 && M[0x04BF] === 1 && t >= 60) fired = f;
        if (fired >= 0) { out.joy = 16; if (f - fired >= 6) { fired = -1; next(f); out.joy = 0; } }
        break;
      case 'play':                             // the scripted moves, for 300 frames
        out.joy = moves[k++];
        if (t >= 300) next(f);
        break;
      case 'pause':                            // the Commodore key, a second with the stick let go, fire
        if (t < 3) out.keys = ['CBM'];
        else if (t >= 50 && t < 54) out.joy = 16;
        else if (t >= 60) next(f);
        break;
      case 'quit':                             // paused, then RUN/STOP: the credits come back
        if (t < 3) out.keys = ['CBM'];
        else if (t >= 30 && t < 33) out.keys = ['STOP'];
        else if (t >= 40) next(f);
        break;
      case 'game over':                        // the last life lost: until the credits come back
        if (t === 0) out.poke = [[0x04B8, 1], [0x8014, 1]];
        else if (M[0x04BF] === 1) next(f);
        break;
      case 'way out':                          // the way out reached: until the credits come back
        if (t === 0) out.poke = [[0x04B9, 1], [0x02CB, 1], [0x02F7, 1]];
        else if (M[0x04BF] === 1) next(f);
        break;
      default: out.joy = moves[k++];
    }
    return out;
  };
}
module.exports = { driver, STAGES };
