'use strict';
// Movement: the collisions with the walls, the floor and other objects, the doorways, and
// Sabreman's controls, turns, jumps, steps and exits, each against the game's, on moments of play.
const { check } = require('./check.js');
let fails = 0;
const c = o => { fails += check(Object.assign({ from: 'build_draw_list', cases: 40 }, o)).fails; };
const liveIX = (k, r) => { for (let n = 0; n < 50; n++) { k.regs.ix = 0x5C08 + 32 * r(40); if (k.M[k.regs.ix] > 1) return; } };
const liveIY = (k, r) => { for (let n = 0; n < 50; n++) { k.regs.iy = 0x5C08 + 32 * r(40); if (k.M[k.regs.iy] > 1) return; } };
const small = r => (r(17) - 8) & 255;
const deltas = (k, r) => { k.regs.c = small(r); k.regs.l = small(r); k.regs.h = small(r); };
const both = (k, r) => { liveIX(k, r); liveIY(k, r); deltas(k, r); };
const speeds = (k, r) => { liveIX(k, r); const x = k.regs.ix; if (r(2)) { k.M[x + 9] = small(r); k.M[x + 10] = small(r); k.M[x + 11] = small(r); } };
const man = (k, r) => { k.regs.ix = 0x5C08; k.regs.c = r(32); };
c({ name: 'toward_zero', setup: (k, r) => { k.regs.a = r(256); }, outs: ['a', 'zf'] });
for (const name of ['overlap_x', 'overlap_y', 'overlap_z']) c({ name, setup: both, outs: ['cf'], cases: 200 });
c({ name: 'clip_to_floor', setup: (k, r) => { liveIX(k, r); k.regs.h = small(r) || 0xF8; }, outs: ['h'] });
c({ name: 'wall_x', setup: (k, r) => { liveIX(k, r); k.regs.c = small(r) || 3; }, outs: ['c'], cases: 100 });
c({ name: 'wall_y', setup: (k, r) => { liveIX(k, r); k.regs.l = small(r) || 3; }, outs: ['l'], cases: 100 });
c({ name: 'collide_x', setup: (k, r) => { both(k, r); k.regs.c = k.regs.c || 3; }, outs: ['c'], cases: 100 });
c({ name: 'collide_y', setup: (k, r) => { both(k, r); k.regs.l = k.regs.l || 3; }, outs: ['l'], cases: 100 });
c({ name: 'collide_z', setup: (k, r) => { both(k, r); k.regs.h = k.regs.h || 0xFE; }, outs: ['h'], cases: 100 });
c({ name: 'collide_move', setup: speeds, cases: 100 });
c({ name: 'collide_move', from: 'collide_move', cases: 100 });
c({ name: 'near_doorway', setup: (k, r) => { both(k, r); k.regs.l = r(32); k.regs.h = r(32); }, outs: ['cf'], cases: 100 });
c({ name: 'mark_in_doorway', setup: (k, r) => { liveIX(k, r); k.regs.l = r(64); k.regs.h = r(64); } });
c({ name: 'door_guide', from: 'door_guide' });
c({ name: 'door_guide', setup: (k, r) => { liveIX(k, r); k.M[k.regs.ix + 9] = k.M[0x5C09] + r(16) - 8; k.M[k.regs.ix + 10] = k.M[0x5C0A] + r(16) - 8; k.M[k.regs.ix + 11] = k.M[0x5C0B]; k.M[0x5C0F] |= 8; } });
c({ name: 'facing', setup: liveIX, outs: ['a'] });
c({ name: 'stop_xy', setup: liveIX });
c({ name: 'walk_step', setup: (k, r) => { liveIX(k, r); k.M[k.regs.ix + 14] = small(r); k.M[k.regs.ix + 15] = small(r); } });
c({ name: 'next_walk_frame', setup: (k, r) => { liveIX(k, r); k.M[k.regs.ix] = (k.M[k.regs.ix] & 0xF8) | r(8); } });
c({ name: 'animate_walk', setup: (k, r) => { man(k, r); k.M[0x5C08] = (k.M[0x5C08] & 0xF8) | r(6); k.M[0x5C14] ^= r(2) << 3; } });
c({ name: 'start_jump', setup: (k, r) => { man(k, r); k.M[0x5C14] &= r(2) ? 0xFF : 0x07; k.M[0x5C13] = small(r); } });
c({ name: 'turn_rotational', setup: (k, r) => { man(k, r); k.M[0x5C15] &= r(2) ? 0xFF : 0xF8; } });
c({ name: 'player_turn', setup: (k, r) => { man(k, r); k.M[0x5BA4] = r(16); k.M[0x5C14] = r(2) ? 4 : k.M[0x5C14]; k.M[0x5C15] &= 0xF8; }, cases: 100 });
c({ name: 'inside_room', setup: man, outs: ['cf'] });
// exit_room drops two returns and pushes IX: called this shallow, that lands above the stack, so
// the case is made deeper and the stack ($5B00-$5B9F) left out
const deep = k => { k.sp = (k.sp - 8) & 0xFFFF; };
c({ name: 'try_exits', setup: (k, r) => { man(k, r); deep(k); k.M[0x5C0F] |= r(2); k.M[0x5C11] = small(r) * 4 & 255; k.M[0x5C12] = small(r) * 4 & 255; k.M[0x5C09] ^= r(2) ? 0 : 0x7F; }, ignore: [[0x5B00, 0x5B9F]] });
c({ name: 'exit_room', setup: (k, r) => { liveIX(k, r); deep(k); k.regs.a = r(256); }, ignore: [[0x5B00, 0x5B9F]] });
c({ name: 'player_move', setup: (k, r) => { man(k, r); k.M[0x5BC4] = r(4) ? 0 : 1; } });
c({ name: 'player_legs', setup: man });
c({ name: 'player_man', from: 'player_man' });
c({ name: 'player_wolf', from: 'player_wolf' });
process.exitCode = fails ? 1 : 0;
