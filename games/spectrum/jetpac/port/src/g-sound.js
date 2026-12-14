// The beeper ($67ED-$6874) and the game's delay loops: each a loop of the processor's own, so the
// port counts the T-states its instructions take (P.T, from the listing's instructions, with no
// contention) and gives each write to the speaker that count, for the page to place it in time.
(function (root) {
'use strict';
const G = root.JPGroups = root.JPGroups || {};
G.sound = function (P) {
  const M = P.M;
  P.T = 0;
  // a DJNZ loop of b turns (0 is 256): 13 T-states a turn taken, 8 the last
  const djnz = b => 13 * ((b || 256) - 1) + 8;
  // beep ($680D, entered at $6812 by engine_sound, part_in_sound and pickup_sound with B as it
  // stands): c clicks of the speaker, d turns high and d turns low
  const beep = (d, c, b) => {
    let first = b !== undefined;
    do {
      if (!first) { P.T += 7; P.io.out(0x10FE, 0x10); P.T += 11 + 4; b = d; }
      first = false;
      P.T += djnz(b);
      P.T += 4; P.io.out(0x00FE, 0); P.T += 11 + 4;
      P.T += djnz(d);
      c = (c - 1) & 255;
      P.T += 4 + (c ? 12 : 7);
    } while (c);
  };
  P.def(0x680D, 'beep', (d, c) => beep(d, c));
  // engine_sound ($67ED): the rocket's, its pitch from the height
  P.def(0x67ED, 'engine_sound', (ix, b) => {
    const y = M[ix + 2];
    beep((((y >> 4) | (y << 4)) & 0x7F) | 0x40, 0x10, b === undefined ? 0 : b);
  });
  P.def(0x67FD, 'part_in_sound', b => beep(0x20, 0x50, b === undefined ? 0 : b));
  P.def(0x6803, 'pickup_sound', b => beep(0x50, 0x28, b === undefined ? 0 : b));
  P.def(0x6809, 'bonus_sound', () => beep(0x30, 0x40));
  // laser_sound ($681E): 48 clicks, each a turn further apart
  P.def(0x681E, 'laser_sound', () => {
    for (let c = 8; c < 0x38; c++) {
      P.T += 4 + djnz(c);
      P.T += 7; P.io.out(0x10FE, 0x10); P.T += 11;
      P.T += 4 + djnz(c);
      P.T += 4; P.io.out(0x00FE, 0); P.T += 11 + 4 + 4 + 7 + 12;
    }
  });
  // sound_tone ($685F): c clicks, each c turns high and c low, c down by one each click
  const tone = c => {
    do {
      P.T += 7; P.io.out(0x10FE, 0x10); P.T += 11 + 4 + djnz(c);
      P.T += 4; P.io.out(0x00FE, 0); P.T += 11 + 4 + djnz(c);
      c = (c - 1) & 255;
      P.T += 4 + (c ? 12 : 7);
    } while (c);
  };
  P.def(0x685F, 'sound_tone', tone);
  // start_sound ($6834): the effect record at $5D28 from the table at $6847
  P.def(0x6834, 'start_sound', a => {
    const c = (a << 1) & 255;
    M[0x5D28] = M[0x6847 + c]; M[0x5D29] = M[0x6848 + c];
  });
  // sound_off ($6870)
  P.def(0x6870, 'sound_off', ix => { M[ix] = 0; });
  // sound_low ($684B): type 13, 4 passes of a fixed tone; sound_rising ($6854): type 12, higher
  // each pass
  P.def(0x684B, 'sound_low', ix => {
    M[ix + 1] = (M[ix + 1] - 1) & 255;
    if (!M[ix + 1]) return P.sound_off(ix);
    tone(0x10);
  });
  P.def(0x6854, 'sound_rising', ix => {
    M[ix + 1] = (M[ix + 1] - 1) & 255;
    if (!M[ix + 1]) return P.sound_off(ix);
    tone((M[ix + 1] + 0x18) & 255);
  });
  // a DEC HL loop from hl down to 0 (0 is 65,536 turns): 26 T-states a turn, 21 the last
  P.delay = hl => { P.T += 26 * ((hl || 65536) - 1) + 21; };
};
})(typeof window !== 'undefined' ? window : globalThis);
