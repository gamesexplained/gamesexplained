'use strict';
// Havok against each weapon, on the game's own code (the kit's 128, kit/spectrum/machine.js), from
// the moment of play saved in Havok's room, room 123 (work/states/r-13-14.json): Hiro faces left
// at Havok and fire is pressed over and over, held 12 fiftieths in 24 with the fists (a high
// kick) and 4 in 24 with a weapon. Hiro's energy and lives are kept full and a weapon's throws
// refilled, so that the fight goes on; the weapon is set as picking it up sets it (set_weapon,
// $98F3: its two characters at $6671 and its number at $664B, 1 to 6, and 7 the Fireblade).
// Prints, for each, the fiftieth Havok died in (the game won, $6652 bit 0) or his energy ($5E13,
// from 42) after 6,000 fiftieths. The Discoveries tab's table is this script's output.
//   node games/spectrum/switchblade/port/test/havok.js
const lib = require('./lib.js');
const CHARS = [0x5B, 0x5D, 0x5F, 0x61, 0x63, 0x3A, 0x3D, 0x3F];
function fight(weapon, frames) {
  const m = lib.restore(lib.readState('r-13-14.json')), M = m.ram;
  M[0x6642] = 0x20; M[0x664D] = 9;
  M[0x6671] = CHARS[weapon]; M[0x6672] = CHARS[weapon] + 1; M[0x664B] = weapon; M[0x6649] = weapon ? 0x10 : 0;
  const hits = [];
  let last = M[0x5E13];
  for (let f = 0; f < frames; f++) {
    m.joy = f < 6 ? lib.JOY.LEFT : (f % 24 < (weapon ? 4 : 12) ? lib.JOY.FIRE : 0);
    m.runFrames(1);
    M[0x6642] = 0x20; M[0x664D] = 9; if (weapon) M[0x6649] = 0x10;
    if (M[0x5E13] !== last) { hits.push(last - M[0x5E13]); last = M[0x5E13]; }
    if (M[0x6652] & 1) return { weapon, won: f + 1, hits };
  }
  return { weapon, energy: M[0x5E13], hits };
}
for (let w = 0; w <= 7; w++) console.log(JSON.stringify(fight(w, 6000)));
