'use strict';
// The sound driver in bank 4 and the interrupt that runs it, checked alone against the game's code
// (check.js) on the moments the sessions call each: the tunes started at a room's change, the
// effects of play, and each frame's step of the three channels and their envelopes.
const { check, prefetch, entries } = require('./check.js');
const E = {
  irq: [0x8456], frame_timers: [0x8472], sound_irq: [0x853F], sound_requests: [0x8558],
  start_tune: [0xC0D7, 4], play_frame: [0xC17D, 4], start_effect: [0xC011, 4], channel_step: [0xC1C5, 4],
  note_command: [0xC31F, 4], arpeggio: [0xC390, 4], slide: [0xC420, 4], sound_start: [0xD0DA, 4],
  silence: [0xD182, 4], envelopes: [0xD1C3, 4], envelope_step: [0xD2D6, 4], sweep: [0xD37E, 4],
};
const OUTS = {};
const args = process.argv.slice(2);
const names = args.length ? args : Object.keys(E).concat(['tunes', 'effects']);
prefetch(names.filter(n => E[n]).map(n => E[n][0]), { play: 'mix' });
let fails = 0;
for (const n of names.filter(n => E[n])) {
  fails += check({ name: n, entry: E[n][0], bank: E[n][1], play: 'mix', outs: OUTS[n] || [] }).fails;
}
// The driver's requests with a byte of bank 4 set on both views of it (the processor's and the bank's).
const set4 = (c, a, v) => { c.banks[4][a - 0xC000] = v; if ((c.paging & 7) === 4) c.M[a] = v; };
if (names.includes('tunes')) {
  // each tune the game asks for, and silence, over a tune playing or none, with music or effects
  const tunes = [0x80, 0x81, 0x02, 0x00, 0x01, 0xFF, 0xFE];
  fails += check({ name: 'sound_requests (each tune)', entry: 0x8558, play: 'mix', cases: 300, setup: (c, rnd) => {
    c.M[0x8452] = tunes[rnd(tunes.length)]; c.M[0x8455] = rnd(2);
    if (rnd(2)) set4(c, 0xC006, 0);
  } }).fails;
}
if (names.includes('effects')) {
  // each effect of play started with no tune playing (the effects chosen on the title)
  fails += check({ name: 'sound_requests (each effect)', entry: 0x8558, play: 'mix', cases: 300, setup: (c, rnd) => {
    set4(c, 0xC006, 0); c.M[0x8452] = 0xFE; c.M[0x8455] = 1; c.M[0x8454] = rnd(2) ? 1 + rnd(13) : 0xFF;
  } }).fails;
  // and played to its end: sound_requests run 60 times over, from a loop written at $5BF0
  // (LD B,60; PUSH BC; CALL $8558; POP BC; DJNZ; RET) on the game's side and P's on the port's
  const LOOP = [0x06, 60, 0xC5, 0xCD, 0x58, 0x85, 0xC1, 0x10, 0xF9, 0xC9];
  fails += check({ name: 'sound_requests (each effect, 60 frames)', entry: 0x5BF0, bank: -1, play: 'mix', cases: 130,
    cases0: entries(0x8558, -1, { play: 'mix' }), ignore: [[0x5BF0, 0x5BFF]],
    setup: (c, rnd) => {
      set4(c, 0xC006, 0); c.M[0x8452] = 0xFE; c.M[0x8455] = 1; c.M[0x8454] = 1 + rnd(13);
      c.M.set(LOOP, 0x5BF0);
    },
    port: P => { P.CODE[0x5BF0] = 'frames60'; P.frames60 = () => { for (let i = 0; i < 60; i++) P.sound_requests({}); return {}; }; } }).fails;
}
process.exitCode = fails ? 1 : 0;
