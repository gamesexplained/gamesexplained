'use strict';
// The tunes and the sound effects, each against the game's, the T-states between the speaker's
// edges compared too. Cases come from moments of play, with IX pointed at records of the room.
const { check } = require('./check.js');
let fails = 0;
const c = o => { fails += check(Object.assign({ timed: true, from: 'build_draw_list', cases: 12 }, o)).fails; };
const anyIX = (k, r) => { k.regs.ix = 0x5C08 + 32 * r(10); };
c({ name: 'play_note', setup: (k, r) => { k.regs.d = 0xB2; k.regs.e = 0x0E + r(0xA7); k.regs.a = k.M[0xB200 + k.regs.e]; }, outs: ['de'] });
c({ name: 'play_tune', setup: k => { k.regs.d = 0xB2; k.regs.e = 0x0E; }, cases: 1, outs: ['de'] });
for (const name of ['snd_tick', 'snd_rom_noise', 'snd_jump', 'snd_noise', 'snd_blip', 'snd_pause']) c({ name });
for (const name of ['snd_sparkle_fade', 'snd_appear', 'snd_by_height', 'snd_by_x', 'snd_by_y', 'snd_by_xyz', 'snd_transform',
  'snd_roll', 'snd_step', 'snd_step_any']) c({ name, setup: anyIX });
c({ name: 'snd_bump', setup: (k, r) => { k.regs.a = r(256); } });
c({ name: 'snd_cycles', setup: (k, r) => { k.regs.b = r(256); k.regs.c = r(4); } });
process.exitCode = fails ? 1 : 0;
