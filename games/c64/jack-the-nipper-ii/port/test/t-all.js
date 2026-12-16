'use strict';
// Every plain routine of the port checked alone against the game's (check.js), on moments of play.
//   node t-all.js [cases] [name filter]
const { check } = require('./check.js');
const cases = +(process.argv[2] || 300), filter = process.argv[3] || '';
const slot = (M, c, rnd) => { const x = rnd(6); return { x, y: 2 * x }; };
const R = [
  // the view
  ['scroll_view'], ['shift_sprites_with_view'], ['buffer_not_ready', {}, ['a']], ['redraw_if_moved'], ['copy_buffer_to_screen'],
  ['shift_buffer_window'], ['scroll_and_update'], ['spawn_creatures'],
  // the interrupt's frame
  ['move_carriers'], ['move_creatures'], ['explode_creatures'], ['animate_charset'], ['find_touches'], ['dark_passage'],
  ['dying'], ['ropes_and_lianas'], ['nappy_landing'], ['ride_path'], ['find_ride'], ['deadly_floor'], ['deadly_ceiling'],
  ['sink_in_mud'], ['fall_in_water'], ['cart_touch'], ['creature_touch'], ['use_item'], ['jack_update'], ['pick_up'],
  ['dissolve_block'],
  // the main loop's
  ['despawn_far_creatures'], ['checkpoint_if_safe'], ['draw_pocket'], ['add_points'], ['trick_done'], ['draw_lives'],
  ['draw_score'], ['draw_naughtyometer'], ['save_checkpoint'],
  // helpers
  ['towards_jack_x', { setup: slot }, ['a']], ['above_jack', { setup: slot }, ['a']], ['touches_jack', { setup: slot }, ['a']],
  ['touches_thrown', { setup: slot }, ['a']], ['screen_cell_under', { setup: slot }, ['c']], ['edge_of_screen', { setup: slot }, ['a']],
  ['no_floor_below', {}, ['a']], ['no_floor_left', {}, ['a']], ['slope_below', {}, ['a']], ['slope_below_left', {}, ['a']],
  ['free_creature', { setup: slot }, []], ['clear_pocket', {}, []],
];
let fails = 0;
for (const [name, o = {}, outs = []] of R) {
  if (filter && !name.includes(filter)) continue;
  try {
    const r = check(Object.assign({ name, cases, outs, show: 2 }, o));
    if (r.fails) fails++;
  } catch (e) { fails++; console.log('FAIL ' + name + ': ' + (e.stack || e.message).split('\n').slice(0, 4).join(' | ')); }
}
console.log(fails ? fails + ' routine(s) differ' : 'all identical');
process.exitCode = fails ? 1 : 0;
