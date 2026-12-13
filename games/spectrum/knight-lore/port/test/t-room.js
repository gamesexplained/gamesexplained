'use strict';
// A new game's charms and start, a new life, and each room as Sabreman enters it, each against
// the game's, on moments of play.
const { check } = require('./check.js');
let fails = 0;
const c = o => { fails += check(Object.assign({ from: 'build_draw_list', cases: 20 }, o)).fails; };
const room = (k, r) => { k.regs.ix = 0x5C08; k.M[0x5C10] = r(256); };
for (const name of ['rotate_charm_list', 'init_sun', 'scatter_charms', 'init_player_records', 'save_movables'])
  c({ name, setup: (k, r) => { k.M[0x5BA0] = r(256); } });
c({ name: 'new_life', setup: (k, r) => { k.M[0x5BBA] = r(3); k.M[0xC44D] ^= r(2); } });
c({ name: 'mark_visited', setup: room });
c({ name: 'build_room', setup: room, cases: 60 });
c({ name: 'load_movables', setup: room, cases: 40 });
c({ name: 'enter_room', from: 'enter_room', cases: 40 });
c({ name: 'place_at_door', from: 'place_at_door', cases: 40 });
process.exitCode = fails ? 1 : 0;
