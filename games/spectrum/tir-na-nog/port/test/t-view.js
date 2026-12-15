'use strict';
// The view and hero group (src/a-view.js) checked routine by routine against the game's own code.
//   node port/test/t-view.js            (ONLY=name,name to check some)
const { check } = require('./check.js');
let fails = 0;
const run = o => { fails += check(o).fails; };
run({ name: 'select_area', outs: ['a'], cases: 100 });
run({ name: 'find_path', outs: ['a'], cases: 200 });
run({ name: 'cross_edge', cases: 50 });
run({ name: 'scroll_step', cases: 200 });
run({ name: 'draw_scene_cols', cases: 50 });
run({ name: 'show_name', cases: 50 });
run({ name: 'draw_scene', cases: 50 });
run({ name: 'hero_step', cases: 300, per: 8 });
run({ name: 'run_creatures', cases: 200 });
run({ name: 'draw_creatures', cases: 200 });
process.exit(fails ? 1 : 0);
