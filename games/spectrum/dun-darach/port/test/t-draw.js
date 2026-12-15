'use strict';
// The street's drawing, the controls, the inventory and the player's picture ($917B-$A016), and the
// sprites and actors ($A992-$ACF0), each routine checked alone against the game's (check.js).
//   node test/t-draw.js [name ...]
const { check, prefetch } = require('./check.js');
const o = { seeds: [1, 2, 3, 4], frames: 3000, per: 40, every: 2 };
const carry = (cpu, res) => ({ carry: [cpu.f & 1, res ? 1 : 0] });
const T = {
  xor_sprite_to_buffer: [(P, r) => P.xor_sprite_to_buffer(r.hl, r.ix)],
  object_in_view: [(P, r) => P.object_in_view(r.a, r.ix, r.f & 1), { outs: carry }],
  draw_door_number: [(P, r) => P.draw_door_number(r.a, r.hl)],
  draw_scenery_column: [(P, r) => P.draw_scenery_column(r.ix)],
  draw_view_column: [(P, r) => P.draw_view_column(r.hl, r.ix)],
  mirror_sprite: [(P, r) => P.mirror_sprite(r.l)],
  read_keyboard_rows: [P => P.read_keyboard_rows()],
  read_controls: [P => P.read_controls()],
  xor_sprite_cell: [(P, r) => P.xor_sprite_cell(r.b, r.c)],
  build_sign_text: [(P, r) => P.build_sign_text(r.hl, r.b)],
  draw_street_sign: [(P, r) => P.draw_street_sign(r.a, r.hl, r.b)],
  draw_char_nibble: [(P, r) => P.draw_char_nibble(r.a, r.hl, r.de, r.bc)],
  draw_frame_piece: [(P, r) => P.draw_frame_piece(r.l, r.bc, r.a)],
  draw_inventory_panel: [P => P.draw_inventory_panel()],
  show_item: [(P, r) => P.show_item(r.a)],
  pick_up: [P => P.pick_up()],
  drop: [P => P.drop()],
  select_next: [P => P.select_next()],
  draw_scene_with_player: [P => P.draw_scene_with_player()],
  draw_scene_pose: [(P, r) => P.draw_scene_pose(r.a), { addr: 0x9F16 }],
  restore_under_player: [P => P.restore_under_player()],
  draw_sprite_clipped: [(P, r) => P.draw_sprite_clipped(r.a, r.ix)],
  restore_saved_backgrounds: [P => P.restore_saved_backgrounds()],
  abs_difference: [(P, r) => P.abs_difference(r.hl, r.de), { outs: (cpu, v) => ({ hl: [cpu.h << 8 | cpu.l, v] }) }],
  alloc_actor: [P => P.alloc_actor(), { outs: (cpu, v) => ({ ix: [cpu.f & 0x40 ? 0 : cpu.ix, v] }) }],
  sprite_header: [(P, r) => P.sprite_header(r.l)],
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(T);
prefetch(names.map(n => (T[n][1] && T[n][1].addr) || n), o);
let fails = 0;
for (const name of names) {
  const [call, x] = T[name];
  fails += check(Object.assign({ name, call }, o, x || {})).fails;
}
process.exitCode = fails ? 1 : 0;
