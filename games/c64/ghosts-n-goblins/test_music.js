'use strict';
// Holds music.html's player, the game's own sound routine (play_sound $C9B1, started by tune_game
// $3B14 or tune_hiscore $3800, effects asked for through effect_request $CAF2) on the kit's 6502
// over the listing: both tunes are still playing after 12,000 frames, since their track lists
// start again, and effects 1 to 11 each end after the number of frames below, with the volume the
// game tune sets (an effect that writes no volume of its own, such as 9, is silent without it).
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const kit = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname);
const { createDriver } = g.run('music.html', 'createDriver', 'createDriver');
const ram = g.listing('listing.json').ram;
let bad = 0;
const check = (ok, msg) => { if (!ok) { console.log('FAIL ' + msg); bad++; } };
for (const n of [0, 1]) {
  const d = createDriver({ ram }, kit); d.init(n);
  let f = 0, sound = 0; while (d.playing() && f < 12000) { d.play(); if (d.writes.length) sound++; f++; }
  check(d.playing() && sound > 11000, `tune ${n} stopped or fell silent (${f} frames, ${sound} with SID writes)`);
}
const LENGTHS = [41, 91, 241, 19, 39, 73, 18, 18, 53, 14, 71];
for (let e = 1; e < 12; e++) {
  const d = createDriver({ ram, effects: true }, kit); d.init(e - 1);
  let f = 0; while (d.playing() && f < 2000) { d.play(); f++; }
  check(!d.playing() && f === LENGTHS[e - 1], `effect ${e} ends after ${f} frames, ${LENGTHS[e - 1]} expected`);
  check((d.sid[24] & 15) > 0, `effect ${e} plays with the SID's volume at 0, so the browser hears nothing`);
}
console.log(bad ? `${bad} failure(s)` : 'ok - both tunes play on and effects 1-11 end as music.html says');
process.exit(bad ? 1 : 0);
