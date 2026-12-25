'use strict';
// Routines of the port alone against the game's own (kit/cpu/cpu6502.js, cpu.call), on moments of
// play made here on the kit's C64 with the bytes each reads changed at random: the cases that
// lockstep sessions seldom or never reach, and the routines the game never calls. Memory, colour
// RAM and what was written to the video chip and the SID are compared after each.
//   node port/test/routines.js [cases each, default 1500] [routine, or all]
const path = require('path');
const lib = require('./lib.js');
const { CPU } = require(path.join(lib.REPO, 'kit/cpu/cpu6502.js'));
const { PortChips } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');
const F = loadPort(), { N, ROUTINES } = lib;
ROUTINES.start_tree_green = 0x1860;
const CASES = +(process.argv[2] || 1500), ONLY = process.argv[3];

const moments = [];
for (let course = 0; course < 5; course++) {
  const m = lib.boot({ collide: false }), play = lib.player({ course, wild: 10 }, 3 + course), v = lib.view(m);
  for (let f = 0; f < 3400; f++) {
    if (m.passes && m.ram[N.lights_left] && m.ram[N.light_timer] > 2) m.ram[N.light_timer] = 1;
    play(v); m.runFrames(1);
    if (m.passes && !m.ram[N.lights_left] && f % 90 === 0) moments.push({ ram: m.ram.slice(), vic: m.vic.slice(), colour: m.colour.slice(), sidw: m.sidw.slice() });
  }
}
const r = lib.rng(4242), some = a => a[r(a.length)], byte = () => r(256), flag = () => r(2);
const chips = (s, input) => {
  const c = new PortChips();
  c.vic.set(s.vic); c.colour.set(s.colour); c.sidw.set(s.sidw);
  c.vic[0] = input.x; c.vic[2] = input.x + 0x18; c.vic[1] = input.y;
  c.game = { keys: new Set(), joy: input.joy, joy1: 31, cpu: { cycles: 0 } };
  const rd = c.ioRead;
  c.ioRead = function (a) { return a === 0xD012 ? 0xF5 : rd.call(this, a); };   // the raster off the road
  return c;
};
// --- states
const stage = () => (r(2) ? 0xFF : r(0x14));
const lines = M => {                               // four lines in perspective, or any bytes at all
  const any = r(4) === 0;
  for (const a of [N.road_left_edge_x, N.road_line_2_x, N.road_line_3_x, N.road_right_edge_x]) {
    let x = byte(), d = (r(200) - 100) / 40;
    for (let i = 0; i < 72; i++) { M[a + i] = any ? byte() : x; x += d; }
  }
};
const road = M => {
  lines(M);
  for (let i = N.edge_limit_1; i <= N.edge_limit_8; i++) M[i] = r(3) ? M[N.tunnel_edge_x + r(0x28)] : byte();
  for (const a of [N.structure_stage, N.wall_stage, N.ramp_stage]) M[a] = stage();
  if (M[N.ramp_stage] === 0x13) M[N.ramp_stage] = 0x12;
  M[N.tunnel_in_stage] = some([0, 0, 0, 8, 0x18, 0x48, 0x51]); M[N.tunnel_out_stage] = some([0, 0, 0, 8, 0x20, 0x28, 0x4F]);
  M[N.water_kind] = some([0, 0, 0x55, 0xFF]);
  for (const a of [N.water_near_row, N.water_far_row, N.bridges_near_row, N.bridges_far_row]) M[a] = r(3) ? 0 : r(0x49);
  for (const a of [N.road_top_cover, N.road_top_cover_right, N.water_top_row, N.ramp_cover_row, N.ramp_first_row, N.ramp_foot_row]) M[a] = r(2) ? 0 : r(0x49);
  M[N.ramp_height] = some([0, 1, 2, 0xF0]); M[N.structure_flag] = flag(); M[N.buggy_stopped] = some([0, 0, 1, 7, 0xFF]); M[N.edge_fill_pattern] = some([0x55, 0xAA]);
  M[N.jump_stage] = r(3) ? 0 : 2; M[N.stop_stage] = r(3) ? 0 : 1 + r(4); M[N.road_speed] = r(33); M[N.crash_count] = r(4) ? 0 : 5;
  M[N.turn_rate] = r(13); M[N.stick_direction] = 2 * r(7); M[N.road_heading] = byte(); M[N.bridges_side_flag] = flag();
  M[N.bend_pending] = some([0, 3, 0xFD]);
  for (let i = N.line3_slope_frac; i <= N.line4_offset; i++) M[i] = byte();
  for (const a of [N.line1_slope_frac, N.line1_offset, N.line2_slope_frac, N.line2_offset]) M[a] = byte();
  for (const a of [N.line1_slope_whole, N.line2_slope_whole, N.line3_slope_whole, N.line4_slope_whole]) M[a] = some([1, 0xFF]);
  for (let i = 0; i < 72; i++) { M[0x0448 + i] = byte(); M[0x0490 + i] = byte(); }
  return {};
};
const structures = M => {
  road(M);
  M[N.wall_stage_timer] = some([0, 1, 0xF0]); M[N.log_stage] = some([0, 1, 0xF0]); M[N.ramp_stage9_flag] = flag();
  if (!r(2)) { M[N.ramp_draw_hi] = 0x74 + r(8); M[N.ramp_draw_lo] = 8 * r(32); }
  M[N.water_colour_on] = some([0, 1, 0xFF]); M[N.bridge_rails_on] = some([0, 1, 0xFF]);
  M[N.tunnel_lit] = flag(); M[N.tunnel_in_steps] = r(3); M[N.tunnel_out_steps] = r(3);
  return {};
};
const tunnel = M => {
  structures(M);
  M[N.tunnel_in_stage] = some([0, 8, 0x10, 0x18, 0x20, 0x28, 0x30, 0x38, 0x40, 0x48, 0x4F, 0x50, 0x51]);
  M[N.tunnel_out_stage] = some([0, 0, 8, 0x18, 0x20, 0x28, 0x30, 0x38, 0x40, 0x48, 0x4F, 0x50]);
  for (let i = 0; i < 0x78; i++) if (!r(9)) M[0x4608 + i] = 0x3F;
  return {};
};
// a slot with an object in it, near the buggy or not
const slot = types => M => {
  const y = 2 + r(5), x = 2 * r(0x3C);
  lines(M);
  M[N.slot_object_type + y] = some(types); M[N.slot_lane + y] = r(7); M[N.slot_progress + y] = x; M[N.race_sprite_shape + y] = 0x27 + r(0x40); M[N.race_sprite_x + y] = byte(); M[N.race_sprite_y + y] = 0x80 + r(0x70);
  M[N.lower_x_high] = byte(); M[N.lower_expand_x] = byte(); M[N.lower_expand_y] = byte(); M[N.moving_frames] = r(4); M[N.race_sprite_x] = byte(); M[N.race_sprite_y] = r(3) ? 0xE0 : 0xC0; M[N.buggy_y_right] = some([0xE0, 0xD0, 0xC0]);
  for (const a of [N.crash_count, N.jump_stage, N.two_wheels, N.kerb_ride_state, N.ball_kicked, N.flag_order_off]) M[a] = r(3) ? 0 : 1;
  M[N.gate_score_delay] = r(3) ? 0 : 3; M[N.current_tune] = r(11); M[N.sprite_collisions] = r(4); M[N.shown_speed] = r(0xE3); M[N.flags_taken] = r(5);
  M[N.road_speed] = r(33); M[N.stick_direction] = 2 * r(7); M[N.bend_now] = some([0, 3, 0xFD]);
  return { y, x: M[N.slot_progress + y] };
};
const vehicle = M => {
  const q = slot([0x1B, 0x1B, 0x1B, 0])(M);
  for (let a = 0xBE00; a < 0xBE0C; a++) M[a] = r(3) ? r(4) : byte();
  M[0xBE00] = 1 + r(8); M[0xBE01] = flag(); M[0xBE08] = 2 * r(6); M[0xBE03] = some([1, 0x30, 0xD0, byte()]); M[0xBE06] = r(3); M[0xBE0A] = some([0, 0, 1, 7, 0x0F, 0x20]);
  for (const a of [N.byte_23DE, N.byte_24FD, N.water_count, N.byte_B9DA]) M[a] = r(3) ? 0 : r(12);
  M[N.tunnel_in_stage] = some([0, 0, 0, 8, 0x40, 0x48]); M[N.water_far_row] = r(0x49);
  return q;
};
const record = M => { M[N.stream_ptr_lo] = 0x80; M[N.stream_ptr_hi] = 5; M[0x0581] = r(0x2B); M[0x0582] = byte(); M[N.course] = r(5); return { x: 2 + r(5), y: 2 }; };
const buggy = M => {
  lines(M);
  M[N.crash_count] = some([0, 0, 1, 2, 0x0B, 0x17, 0x23, 0x2F, 0x3B, 0x47, 0x53, 0x5F, 0x60]); M[N.jump_stage] = some([0, 0, 1, 2, 3, 4]); M[N.bounce_velocity] = some([0xFF, 0xF8, 0, 4, 6, 7, 8, 0x0B, 0x0C]); M[N.bounce_timer] = 1 + r(3);
  M[N.jump_land_velocity] = some([8, 0x0C]); M[N.two_wheels] = r(3) ? 0 : 1; M[N.two_wheels_side] = flag(); M[N.kerb_ride_state] = some([0, 0, 1, 2]); M[N.byte_23DE] = some([0, 0x0A, 0x0C]); M[N.kerb_fall_speed] = r(9);
  M[N.buggy_stopped] = some([0, 0, 1, 2, 7, 0x0F, 0x17, 0xFF]); M[N.stop_stage] = r(5); M[N.water_kind] = some([0, 0x55, 0xFF]); M[N.bridges_far_row] = some([0, 0x40]); M[N.bridge_side_move] = some([0, 0x28, 0xD8]); M[N.buggy_lane] = r(4); M[N.buggy_place_x] = some([0xA0, 0xE7, byte()]);
  M[N.road_speed] = r(33); M[N.stick_direction] = 2 * r(7); M[N.buggy_anim_timer] = 1 + r(3); M[N.buggy_anim_rate] = 3 + r(8); M[N.edge_touch] = r(3); M[N.wall_stage] = some([0xFF, 0, 7, 9]); M[N.slide_fraction] = r(16);
  M[N.race_sprite_x] = 0x50 + r(0x98); M[N.buggy_x_right] = byte(); M[N.race_sprite_y] = some([0xE0, 0xB0, 0xC4]); M[N.buggy_y_right] = some([0xE0, 0xD0]); M[N.water_colour_on] = flag(); M[N.bridge_rails_on] = flag(); M[N.off_bridge_flag] = flag();
  M[0x40A2] = some([0x55, 0x75]); M[0x4222] = some([0x55, 0x5D]); M[0xA392] = some([0x55, 0x5D]); M[N.buggy_frame_toggle] = flag();
  M[N.shown_speed] = some([0, 5, 7, 0x4F, 0x50, 0x59, 0x5A, 0x6E, 0xA5, 0xA6, 0xB4, 0xDE, 0xE2, r(0xE3)]); M[N.target_speed] = r(0xE3); M[N.gear_high] = flag(); M[N.engine_step_delay] = 1 + r(2); M[N.time_left] = r(3); M[N.lights_left] = r(5) ? 0 : 2; M[N.fire_held_gear] = flag(); M[0x44E4] = some([0x68, 0x20]);
  return {};
};
const panel = M => {
  M[N.lights_left] = r(3) ? 0 : 1 + r(4); M[N.light_timer] = 1 + r(2); M[N.goal_message_state] = r(3); M[N.big_message_timer] = 1 + r(2); M[N.extend_time_timer] = some([0, 0x0F, 0x1E, 0x2E, 0x7F, 0x80]); M[N.time_flag_column] = 2 * r(6); M[N.time_gates_pending] = r(2);
  M[N.flag_taken_pending] = flag(); M[N.flag_box_column] = 3 * r(5); M[N.flags_taken] = r(5); M[N.flag_order_off] = r(3); M[N.flag_rotate_timer] = 4 + r(2); M[N.score_tens_to_add] = r(3); M[N.score_hundreds_to_add] = r(3);
  for (let i = 0; i < 5; i++) M[0x44DE + i] = r(2) ? 0x39 : 0x30 + r(10);
  M[N.map_blink_timer] = 1 + r(2); M[N.map_units_to_move] = r(3); if (!r(4)) M[N.map_move_index] = 0x31; M[N.leg_number] = r(5); M[N.clock_frames] = 1; M[N.time_left] = r(3) ? 1 + r(100) : 0;
  for (const a of [0x4462, 0x4464, 0x44BE, 0x44C0, 0x44C2]) { M[a] = 0x47 + 2 * (r(2) ? 9 * flag() : r(10)); M[a + 1] = M[a] + 1; }
  M[N.shown_speed] = some([0, 1, 0xE1, 0xE2, r(0xE3)]); M[N.target_speed] = some([M[N.shown_speed], byte()]);
  M[N.current_tune] = r(11); M[N.flag_change_timer_lo] = 1 + r(2); M[N.flag_change_timer_hi] = 1 + r(2);
  return { y: 2 + r(6) };
};
const sound = M => {
  M[N.current_tune] = r(11); M[N.current_effect] = r(6); M[N.effect_pitch_lo] = some([0, 1, 3, 5, 6, 0x18, 0x1C, 0x24, 0x28, 0x80, byte()]); M[N.effect_pitch_hi] = byte(); M[0xCB66] = some([0, 1, 3, 0x4F]); M[0xCB65] = flag(); M[N.shown_speed] = r(0xE3); M[N.gear_high] = flag(); M[N.flag_order_off] = flag();
  for (let i = 0; i < 3; i++) { M[N.voice_note_length + i] = 1 + r(4); M[N.voice_note_frames + i] = r(2) ? M[N.voice_note_length + i] : 1 + r(4); M[N.voice_repeat_count + i] = r(3); }
  M[N.tune_leaves_engine] = flag();
  const s = P => P;
  return s({ a: 1 + r(10) });
};
const cell = M => { tunnel(M); return { x: r(40) }; };
const Y = q => [q.y], X = q => [q.x], A = q => [q.a], NONE = () => [];

const TESTS = {};
const group = (set, args, names) => { for (const n of names.trim().split(/\s+/)) TESTS[n] = { set, args }; };
group(road, NONE, `draw_road_rows draw_road_if_moving compute_road_lines build_row_bend_unused bend_rows_right bend_rows_left apply_bend colour_kerbs steer_and_edges steer_from_stick
  turn_left_if_moving turn_right_if_moving turn_road_left turn_road_right lower_turn_rate_unused raise_turn_rate_unused turn_and_slow_unused`);
group(structures, NONE, 'draw_ramp draw_roadside_wall end_wall_structure restore_horizon_row draw_log_structure draw_water_rows draw_bridge_rails');
group(M => { structures(M); M[N.ramp_stage] = r(0x13); return {}; }, NONE, 'finish_ramp_stage');
group(tunnel, NONE, 'draw_tunnel_entrance draw_tunnel_exit prepare_tunnel init_tunnel_tables');
group(cell, X, `fill_tunnel_rows_1 fill_tunnel_rows_2 fill_tunnel_rows_3 fill_tunnel_rows_4 fill_tunnel_rows_5 fill_tunnel_rows_6 fill_tunnel_rows_7 fill_tunnel_rows_8 fill_tunnel_rows_9 fill_tunnel_rows_all fill_tunnel_column ground_column
  restore_row_15 restore_row_14 restore_row_13 restore_row_12_unused restore_row_11_unused restore_row_10_unused ground_cell_row_16 ground_cell_row_17 ground_cell_row_18 ground_cell_row_19 ground_cell_row_20 ground_cell_row_21 ground_cell_row_22 ground_cell_row_23 ground_cell_row_24`);
group(slot([1, 9, 0]), Y, 'update_left_object'); group(slot([8, 0x0A, 0x0D, 0x20, 0x21]), Y, 'update_object_grow'); group(slot([2, 3, 4, 5, 6]), Y, 'update_flag');
group(slot([0x0B, 0x0C, 0x0F, 0x1F, 0x22, 0x23]), Y, 'update_obstacle'); group(slot([0x11, 0x12]), Y, 'update_ball'); group(slot([7, 0x18, 0x19, 0x1A]), Y, 'update_gate gate_shapes_10 gate_shapes_20 gate_shapes_30 gate_shapes_50 gate_shapes_60 gate_shapes_70 shift_sprite_left');
group(slot([0x1A, 2, 0]), NONE, 'cycle_flag_shapes roadside_objects_frame');
group(vehicle, Y, 'update_type_1B');
group(record, X, `object_none start_palm_small object_start_17AB start_post_tall start_type_11 start_water_flag_south start_bridge_rails start_football start_tree_white start_tree_wide start_bush start_boulder start_type_0B
  start_tree_green start_brick_wall start_post start_stones start_palm_tall start_flag_change start_type_08 object_start_1A7B start_flag_blue start_flag_purple start_flag_red start_flag_cyan start_flag_yellow start_gate start_bridge start_water
  start_kerb_ramp start_wall_ahead start_log_ahead start_type_1B start_checkpoint start_tunnel_lit start_tunnel_entrance start_tunnel_exit start_double_bridge start_double_bridge_end object_end_marker place_new_object place_new_object_wide`);
const counts = M => {
  M[N.moving_frames] = r(4); for (const a of [N.tunnel_in_count, N.tunnel_out_count]) M[a] = 2 * r(0x80); for (const a of [N.kerb_ramp_steps]) M[a] = 2 * r(5); for (const a of [N.wall_steps, N.log_steps]) M[a] = 2 * r(3);
  for (const a of [N.ramp_height, N.wall_stage_timer, N.log_stage]) M[a] = some([0, 1, 0xF0]); M[N.buggy_stopped] = r(3) ? 0 : 1; M[N.kerb_ride_state] = r(2);
  M[N.water_count] = some([0x3E, 0x4F, r(0x3E)]); M[N.bridges_count] = some([0x3E, 0x4F, r(0x3E)]); M[N.water_step_index] = r(0x2C); M[N.bridges_step_index] = r(0x2C); if (r(2)) { M[N.water_count] = M[N.water_step_counts + M[N.water_step_index]] - 1; M[N.bridges_count] = M[N.water_step_counts + M[N.bridges_step_index]] - 1; }
  M[N.water_kind] = some([0x55, 0xFF]); M[N.bridges_kind] = some([0x55, 0xFF]);
  return {};
};
group(counts, NONE, 'update_tunnel_entrance update_tunnel_exit update_kerb_ramp update_wall_ahead update_log_ahead update_water update_double_bridge');
const beam = M => {
  lines(M);
  for (const i of [2, 3]) { M[N.slot_progress + i] = 2 * r(0x35); M[N.slot_lane + i] = some([2, 3]); M[N.slot_object_type + i] = 0x1D; }
  M[N.beam_lift] = some([0, 0x15]); M[N.beam_state_1] = r(3) ? r(0x16) : 0x15; M[N.beam_state_2] = r(8); M[N.beam_count] = 3 * r(11); M[N.moving_frames] = r(3); M[N.lower_expand_y] = some([0xFC, 0]); M[N.upper_x_high] = byte(); M[N.lower_x_high] = byte();
  M[N.leg_index] = 2 * r(5); M[0x44DB] = 0x31 + M[N.leg_index] / 2; M[N.leg_number] = r(5); M[N.time_flag_column] = 2 * r(6);
  return {};
};
group(beam, NONE, 'update_checkpoint');
group(buggy, NONE, `speed_and_gears change_gear horizon_scroll_rate update_buggy steer_buggy pick_buggy_frame slide_buggy_sideways crash_sequence show_wrecked_buggy jump_sequence spin_wheels_left spin_wheels_right spin_wheels_raised draw_two_wheels
  update_kerb_ride draw_kerb_ride check_bridge_rail check_bridge_water place_buggy_on_bridge steer_in_water reset_speedometer sink_buggy put_buggy_at_place show_splash restart_after_stop show_buggy_red place_player_buggy`);
group(panel, NONE, 'read_bend_stream update_speedometer count_down_clock add_leg_time show_taken_flags rotate_flag_order update_panel_time show_extend_time add_to_score move_map_marker start_lights flash_goal_message');
group(panel, Y, 'update_flag_change');
group(sound, NONE, `silence_all sound_reset update_tune update_effect run_effect_frame start_engine_voices engine_start_sound effect_rise_start effect_fall_start effect_thud_start effect_splash_start effect_kick_start effect_rise_frame effect_fall_frame
  effect_thud_frame effect_splash_frame effect_kick_frame update_engine_sound engine_sound`);
group(sound, A, 'start_tune play_tune'); TESTS.start_effect = TESTS.play_effect = { set: M => { sound(M); return { a: 1 + r(5) }; }, args: A };
group(M => { M[N.course] = r(5); M[N.leg_index] = 2 * r(5); M[N.menu_stick_delay] = 8 * r(4) + 7; return {}; }, NONE, `clear_screen draw_race_panel show_gear_lo show_gear_hi set_sprite_layout set_course_streams swap_course_graphics
  swap_char_glyphs swap_graphics_none swap_graphics_north swap_graphics_east swap_graphics_west swap_graphics_south set_bitmap_mode restore_kernal_irq reset_game_variables clear_title_lower show_credits_page show_high_score_page draw_menu_frame cycle_menu_map_colours draw_end_map
  show_time_left count_time_bonus`);
group(M => { M[N.start_banner_timer] = some([0, 4, 8, 3]); M[N.course] = r(5); return {}; }, NONE, 'draw_start_ground');
TESTS.fire_newly_pressed = { set: M => { M[N.fire_was_down] = flag(); return {}; }, args: NONE, ret: c => !c.z };
TESTS.add_bonus_hundreds = { set: M => { for (let i = 0; i < 4; i++) M[0x466E + i] = r(4) || !i ? 0x30 + r(9) : 0x39; return { a: some([0x19, 0x32]) }; }, args: A };
TESTS.count_down_digits = { set: M => { const a = r(5), p = M[N.bonus_row_addresses + 2 * a] | M[N.bonus_row_addresses + 1 + 2 * a] << 8; M[p] = some([0x20, 0x31]); M[p + 1] = 0x30 + r(10); M[p + 2] = some([0x30, 0x35]); return { a }; }, args: A };
TESTS.fill_sprite_column = { set: () => ({ a: byte() }), args: A };
TESTS.road_x_to_column = { set: () => { const a = byte(); return { a, n: a >> 7 }; }, args: A, out: (c, v) => c.a === v };
TESTS.print_course_name = { set: M => { M[N.course] = r(5); return { x: byte(), y: 0x44 + r(3) }; }, args: q => [q.x, q.y] };
TESTS.draw_course_map = { set: M => { const c = M[N.course] = r(5), k = some([N.menu_map_origins, N.course_map_origins, N.end_map_origins]); return { x: M[k + 2 * c], y: M[k + 1 + 2 * c] }; }, args: q => [q.x, q.y] };
TESTS.swap_graphics_page = { set: () => some([[0, 4], [2, 6], [4, 0], [0x0A, 2], [6, 0], [8, 2]]).reduce((o, v, i) => Object.assign(o, i ? { y: v } : { x: v }), {}), args: q => [q.x, q.y] };
const LANES = ['lane_left_edge', 'lane_line_2', 'lane_line_3', 'lane_right_edge', 'lane_between_1_2', 'lane_between_2_4', 'lane_between_1_3'];
TESTS.place_object_sideways = { set: M => { const q = slot([1, 7, 0x1D])(M); q.x = 2 * r(0x3C); return q; }, args: q => [q.y, q.x] };

const hex = v => '$' + v.toString(16).toUpperCase();
const drain = (P, f, a) => { let v = f(...a); if (v && typeof v.next === 'function') { let s, n = 0; while (!(s = v.next()).done) if (++n > 4000) throw new Error('never ends'); v = s.value; } return v; };
function main() {
  let fails = 0;
  for (const [name, t] of Object.entries(TESTS)) {
    if (ONLY && ONLY !== name) continue;
    let bad = 0, n = 0, skipped = 0;
    for (; n < CASES && bad < 3; n++) {
      const s = some(moments), G = s.ram.slice(), input = { joy: r(32), x: byte(), y: some([0xE0, 0xC0]) };
      const regs = t.set(G), B = G.slice(), ca = chips(s, input), cb = chips(s, input);
      const cpu = new CPU(G, { port: { dir: 0x2F, data: 0x35 }, io: { read: a => ca.ioRead(a), write: (a, v) => ca.ioWrite(a, v) } });
      cpu.sp = 0xFF;
      const wr = (a, v) => cb.ioWrite(a & 0xFFFF, v & 255), rd = a => cb.ioRead(a & 0xFFFF);
      const P = F.makePort(B, { read: rd, write: wr, vicRead: q => rd(0xD000 | q), vicWrite: (q, v) => wr(0xD000 | q, v), sidRead: q => rd(0xD400 | q), sidWrite: (q, v) => wr(0xD400 | q, v),
        colourRead: i => cb.colour[i], colourWrite: (i, v) => wr(0xD800 | i, v), ciaRead: q => rd(0xDC00 | q), ciaWrite: (q, v) => wr(0xDC00 | q, v), cia2Read: q => rd(0xDD00 | q), cia2Write: (q, v) => wr(0xDD00 | q, v) });
      const diffs = [];
      try { cpu.call(ROUTINES[name], regs, { maxSteps: 2e6 }); } catch (e) { skipped++; if (skipped > CASES / 4) { diffs.push('the game: ' + e.message); } else continue; }
      try {
        const out = drain(P, P[name], t.args(regs));
        if (t.ret && !!out !== t.ret(cpu)) diffs.push('returns ' + t.ret(cpu) + ', port ' + out);
        if (t.out && !t.out(cpu, out)) diffs.push('returns ' + cpu.a + ', port ' + out);
      } catch (e) { diffs.push(e.stack.split('\n').slice(0, 3).join(' ')); }
      for (let a = 2; a < 65536 && diffs.length < 8; a++) if ((a < 0x100 || a > 0x1FF) && G[a] !== B[a]) diffs.push(hex(a) + ' game ' + hex(G[a]) + ' port ' + hex(B[a]));
      for (const k of ['colour', 'vic', 'sidw']) for (let i = 0; i < ca[k].length; i++) if (ca[k][i] !== cb[k][i]) { diffs.push(k + ' ' + hex(i) + ' game ' + ca[k][i] + ' port ' + cb[k][i]); break; }
      if (diffs.length) { bad++; console.log('FAIL ' + name + ' case ' + n + ': ' + diffs.join(', ')); }
    }
    if (bad) fails++; else console.log('ok   ' + name + ', ' + n + ' cases' + (skipped ? ', ' + skipped + ' the game itself never returns from left out' : ''));
  }
  console.log(fails ? 'FAIL: ' + fails + ' routines' : 'ok: every routine as the game\'s');
  process.exitCode = fails ? 1 : 0;
}
if (require.main === module) main();
module.exports = { road, structures, moments, chips, some, r, F, N };
