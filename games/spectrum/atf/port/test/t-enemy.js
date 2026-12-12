'use strict';
// The enemy aircraft's routines checked alone against the game's (check.js).
const { check, prefetch } = require('./check.js');
const names = ['scramble_interceptors', 'launch_interceptor', 'move_interceptors', 'interceptor_into_view', 'enemy_aircraft',
  'move_enemy_aircraft', 'free_riding_interceptor', 'draw_enemy_aircraft', 'enemy_fires', 'enemy_shots'];
prefetch(names);
let fails = 0;
for (const o of [
  { name: 'scramble_interceptors' }, { name: 'launch_interceptor' }, { name: 'move_interceptors' },
  { name: 'interceptor_into_view' }, { name: 'enemy_aircraft' }, { name: 'move_enemy_aircraft' },
  { name: 'free_riding_interceptor' }, { name: 'draw_enemy_aircraft' }, { name: 'enemy_fires' }, { name: 'enemy_shots' },
]) fails += check(o).fails;
process.exitCode = fails ? 1 : 0;
