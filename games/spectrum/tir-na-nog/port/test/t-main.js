'use strict';
// The doors, the creatures of the fourth group and the main program's routines (src/d-text.js,
// src/e-main.js) checked routine by routine against the game's own code. The options, the tape
// and the main loop wait for keys and frames, and are checked in the lockstep (lockstep.js).
//   node port/test/t-main.js            (ONLY=name,name to check some)
const { check } = require('./check.js');
let fails = 0;
const run = o => { fails += check(o).fails; };
run({ name: 'exits', cases: 100 });
run({ name: 'through_door', cases: 50 });
run({ name: 'guardian_rise', cases: 50, states: 'guard' });
run({ name: 'blink', cases: 50, states: 'eyes' });
run({ name: 'seal_stone', cases: 50 });
run({ name: 'ogham_stone', cases: 50, states: 'ogham' });
run({ name: 'hidden_treasure', cases: 50 });
run({ name: 'blit', cases: 50 });
run({ name: 'link_free', cases: 20 });
run({ name: 'clear_creatures', cases: 50 });
process.exit(fails ? 1 : 0);
