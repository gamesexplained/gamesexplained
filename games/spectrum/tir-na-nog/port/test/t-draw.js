'use strict';
// The drawing group (src/b-draw.js) checked routine by routine against the game's own code.
//   node port/test/t-draw.js            (ONLY=name,name to check some)
const { check } = require('./check.js');
let fails = 0;
const run = o => { fails += check(o).fails; };
run({ name: 'in_view', outs: ['cf'], cases: 300 });
run({ name: 'swap_shape', outs: ['a'], cases: 200 });
run({ name: 'draw_object_col', cases: 300 });
run({ name: 'flip_shape', cases: 100 });
run({ name: 'draw_column', outs: ['a'], cases: 300 });
run({ name: 'special_object', cases: 50 });
run({ name: 'letter_on_shape', cases: 50 });
run({ name: 'read_controls', outs: ['a'], cases: 200 });
run({ name: 'draw_shape_at', cases: 200 });
run({ name: 'serpent', cases: 50 });
run({ name: 'serpent_head', cases: 50 });
run({ name: 'serpent_coil', cases: 50 });
run({ name: 'shifter', cases: 50 });
run({ name: 'message', outs: ['after'], cases: 30 });
process.exit(fails ? 1 : 0);
