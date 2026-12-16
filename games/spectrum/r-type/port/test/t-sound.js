'use strict';
// The sound against the game's: each channel's slot as the frame's interrupt runs it (the
// commands, the noise and the notes, with every write to the speaker and the T-states they take),
// and play_effect as the game calls it.
const { check, prefetch } = require('./check.js');
const A = { channel_1: 0xF8E8, channel_2: 0xF8F8, channel_3: 0xF908, play_effect: 0xF87C };
const only = process.argv.slice(2);
const gifts = { 1: [3, 3, 3, 7, 8, 9], 2: [4, 4, 7], 3: [5, 5, 5, 8, 9] };
const O = { levels: [1, 2, 3, 4, 5, 6, 7, 8], seeds: [1, 2, 3], frames: 3000, per: 25, every: 3, after: 20, god: true, gifts };
prefetch(Object.entries(A).filter(([k]) => !only.length || only.includes(k)).map(([, v]) => v), O);
let f = 0;
const t = o => {
  if (only.length && !only.includes(o.name)) return;
  f += check(Object.assign({ cases: 400, addr: A[o.name], tstates: true, ignore: [[0xFBC9, 0xFBCA]] }, O, o, { name: o.label || o.name })).fails ? 1 : 0;
};
t({ name: 'channel_1', call: P => P.channel_1() });
t({ name: 'channel_2', call: P => P.channel_2() });
t({ name: 'channel_3', call: P => P.channel_3() });
// the commands the game's own effects never use (6, 14 and 15) and those play rarely meets (1, 2 and
// 9-13), as lists of their own written at $4000 for channel 3, each followed by a note and the end,
// in each of the three voices. The notes stay in the table at $FB66, as the game's own do: one past
// its 49th reads the stack pointer the notes keep at $FBC9, which the port does not have. A jump
// to another effect is played long or middle: a noise of a low note in the short voice plays 256
// bursts, read down through the stack
const VOICES = [0xF952, 0xF963, 0xF975];
const CMDS = [1, 2, 6, 8, 9, 10, 11, 12, 13, 14, 15];
const UP = { 9: 2, 10: 1, 13: 3, 14: 1, 15: 1 };
const synth = (c, rnd) => {
  const cmd = CMDS[rnd(CMDS.length)], arg = rnd(4);
  const note = cmd === 6 ? 1 + rnd(20) : rnd(49 - (UP[cmd] || 0) * arg);
  c.M.set([cmd << 4 | arg, note, 0x80, rnd(49), 0, 0], 0x4000);
  c.M[0xFBD1] = 0x00; c.M[0xFBD2] = 0x40;
  const v = VOICES[rnd(cmd === 6 ? 2 : 3)];
  c.M[0xF911] = v & 255; c.M[0xF912] = v >> 8;
};
t({ name: 'channel_3', label: 'channel_3 on commands play rarely meets', setup: synth, call: P => P.channel_3() });
t({ name: 'play_effect', call: (P, r) => P.play_effect(r.hl), tstates: false });
process.exitCode = f ? 1 : 0;
