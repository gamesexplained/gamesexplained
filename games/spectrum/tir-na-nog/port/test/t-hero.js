'use strict';
// The hero group (src/c-hero.js) checked routine by routine against the game's own code.
//   node port/test/t-hero.js            (ONLY=name,name to check some)
const { check } = require('./check.js');
let fails = 0;
const run = o => { fails += check(o).fails; };
run({ name: 'draw_block', outs: ['a'], cases: 200 });
run({ name: 'sky_motion', cases: 200 });
run({ name: 'clear_lower', cases: 20, from: 'blit' });
run({ name: 'show_carried', cases: 100 });
run({ name: 'xor_object', cases: 50 });
run({ name: 'take_object', cases: 100 });
run({ name: 'drop_object', cases: 100 });
run({ name: 'select_object', cases: 50 });
run({ name: 'draw_hero', cases: 300 });
run({ name: 'erase_hero', cases: 300 });
run({ name: 'find_segment', outs: ['cf', 'ix'], cases: 200 });
run({ name: 'nearest_turn', outs: ['cf'], cases: 200 });
run({ name: 'sidhe_move', cases: 300 });
run({ name: 'sidhe_step', cases: 300 });
run({ name: 'draw_creature', cases: 300 });
run({ name: 'sidhe_restore', cases: 100 });
run({ name: 'guardian', cases: 50, states: 'guard' });
run({ name: 'wraith', cases: 50, states: 'wraith' });
process.exit(fails ? 1 : 0);
