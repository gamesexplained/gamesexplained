'use strict';
// The objects: each handler the room's things run every pass, and the helpers they share, against
// the game's: on the moments the game calls each, and on any live record at a moment of play.
const { check, prefetch } = require('./check.js');
let fails = 0;
// the moments of play in every room (tour.js), two calls from each
const TOUR = { states: 't', most: 400, per: 2, passes: 20 };
const c = o => { fails += check(Object.assign({ cases: 40 }, o)).fails; };
const t = o => c(Object.assign({}, TOUR, o));
const liveIX = (k, r) => { for (let n = 0; n < 50; n++) { k.regs.ix = 0x5C08 + 32 * r(40); if (k.M[k.regs.ix] > 1) return; } };
const liveIY = (k, r) => { for (let n = 0; n < 50; n++) { k.regs.iy = 0x5C08 + 32 * r(40); if (k.M[k.regs.iy] > 1) return; } };
const helpers = ['is_solid', 'blocked_by_any', 'show_object', 'show_object_iy', 'make_deadly', 'deadly_show', 'move_object',
  'add_velocity', 'move_and_show', 'next_frame_pair', 'next_frame_4', 'head_for_player', 'face_direction', 'remove_object',
  'sound_and_show', 'ghost_speed', 'portcullis_drop', 'set_offset'];
const handlers = ['end_spiral', 'end_spiral_home', 'chasing_ball', 'collapsing_block', 'vanishing_block', 'block_patrol',
  'block_patrol_x', 'block_patrol_y', 'legs_walk', 'guard_head', 'gargoyle', 'spikes', 'spiked_ball', 'fire_patrol_x',
  'fire_patrol_y', 'fire_flicker', 'bouncing_ball', 'spawn_cauldron_magic', 'cauldron_magic', 'charm_vision', 'wolf_hunter',
  'ticking_block', 'chest', 'table', 'pushable', 'ghost', 'ghost_face', 'portcullis', 'arch_right', 'arch_left_tree', 'arch_left'];
const offsets = [...require('./standin.js').labels().byName.keys()].filter(k => /^offset_/.test(k));
prefetch(['build_draw_list', ...helpers, ...handlers, ...offsets], TOUR);
c({ name: 'is_solid', from: 'build_draw_list', setup: liveIY, outs: ['zf', 'a'] });
for (const name of helpers.slice(1)) {
  t({ name });
  c({ name, from: 'build_draw_list', setup: (k, r) => { liveIX(k, r); liveIY(k, r); }, cases: 20 });
}
for (const name of offsets) c({ name, from: 'build_draw_list', setup: liveIX, cases: 20 });
for (const name of handlers) {
  t({ name });
  c({ name, from: 'build_draw_list', setup: liveIX, cases: 20 });
}
process.exitCode = fails ? 1 : 0;
