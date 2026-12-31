// The main program ($0800, $0D68-$10DE, $2700-$2893) and what it sets up: a game from its first
// instruction to its last, with the race's panel, sprites and maps, and the course's data and
// graphics swapped in and out.
(function (root) {
'use strict';
const N = root.BuggyNames;
root.BuggyGroups.main = function (P) {
  const M = P.M, col = P.col;
  const copy = (from, to, n) => { for (let i = 0; i < n; i++) M[to + i] = M[from + i]; };
  const paint = (to, n, c) => { for (let i = 0; i < n; i++) col(to + i, c); };

  P.main = function* () {
    for (;;) {
      yield* P.game_start();
      const race = P.race_start();
      P.over = false;
      for (let r = race.next(); !P.over; r = race.next()) { yield r.value; if (P.over) break; }
      P.over = false;
      yield* P.game_over();
    }
  };
  P.game_start = function* () {
    P.reset_game_variables();
    P.sound_reset();
    yield* P.title_and_menu();
    yield { cp: 0x9C72 };
    P.set_bitmap_mode();
    yield* P.install_race_irq();
    P.over = false;
    yield { cp: 0x0E84 };
    P.draw_race_panel();
    yield { cp: 0x14E1 };
    P.set_sprite_layout();
    P.draw_start_ground();
    P.engine_start_sound();
    P.place_player_buggy();
  };
  P.reset_game_variables = () => {
    for (const a of [N.bend_pending, N.band_step, N.zp_48, N.band_index, N.band_line, N.objects_off, N.moving_frames, N.distance_hi, N.distance_lo, N.zp_6C,
      N.flutter_timer, N.water_rows_to_add, N.water_row, N.crash_count, N.shown_speed, N.target_speed, N.byte_9A94, N.flag_box_column, N.time_flag_column,
      N.time_gates_pending, N.flag_taken_pending, N.flags_taken, N.score_tens_to_add, N.jump_stage, N.map_move_index, N.map_units_to_move, N.two_wheels,
      N.kerb_ride_state, N.byte_23DE, N.gear_high, N.byte_F2BF, N.steps_in_unit, N.edge_touch, N.fire_was_down, N.score_hundreds_to_add, N.leg_number,
      N.upper_sprites_on, N.tunnel_lit, N.water_colour_on, N.bridge_rails_on, N.leg_index, N.horizon_still, N.pause_state, N.off_bridge_flag,
      N.goal_message_state, N.road_speed, N.zp_4C]) M[a] = 0;
    M[N.engine_step_delay] = M[N.big_message_timer] = 1;
    M[N.light_timer] = 0x20;
    M[N.map_blink_timer] = M[N.slide_fraction] = 8;
    M[N.count_14C4] = M[N.lights_left] = M[N.byte_B72A] = 4;
    M[N.step_counter] = 0x20;
    M[N.clock_frames] = 0x28;
    M[N.time_left] = 0x46;
    M[N.flag_order_off] = 0xF0;
    M[N.horizon_scroll_frac] = M[N.horizon_scroll_step] = 0x10;
    M[N.lower_split_line] = 0x9E;
    for (const a of [N.slot_object_type, N.slot_lane, N.slot_screen_row, N.slot_progress, N.slot_extra]) M.fill(0, a, a + 8);
    M[N.slot8_type] = M[N.slot9_type] = 0;
    copy(N.panel_init_bytes, N.band_lines, 13);
    M[N.stick_direction] = 6;
    M[N.byte_B5A9] = 0x1A; M[N.byte_B5AA] = 0x82;
    M[N.start_banner_timer] = 8;
    M.fill(0xFF, N.race_sprite_x, N.race_sprite_x + 16);
    M.fill(0xFF, N.panel_sprite_x, N.panel_sprite_x + 12);
  };
  P.set_bitmap_mode = () => {
    const io = P.io;
    io.vicWrite(0x11, io.vicRead(0x11) | 0x20); io.vicWrite(0x16, io.vicRead(0x16) | 0x10); io.vicWrite(0x18, io.vicRead(0x18) | 0x0A);
    io.cia2Write(0, io.cia2Read(0) & 0xFC | 2);
  };
  P.install_race_irq = function* () {
    yield { cp: 0x10C0 };
    P.sei();
    P.io.ciaWrite(0x0D, 0x7F);
    P.setWord(0xFFFE, 0x11C5);
    P.io.vicWrite(0x1A, 0x81); P.io.vicWrite(0x11, 0x3B); P.io.vicWrite(0x12, 0);
    P.cli();
  };
  // never called: the KERNAL's interrupt again
  P.restore_kernal_irq = () => {
    P.sei();
    M[N.kernal_irq_hi] = 0xEA; M[N.kernal_irq_lo] = 0x31;
    P.io.ciaWrite(0x0D, 0x81); P.io.vicWrite(0x1A, 0xF0);
    P.cli();
  };

  // --- the race
  P.race_start = function* () {
    yield { cp: 0x2700 };
    const c = M[N.course], colours = N.course_colours + c;
    M[N.course_colour_1] = M[colours]; M[N.course_colour_2] = M[colours + 5];
    M[N.course_horizon_char] = M[colours + 20]; M[N.course_ground_colour] = M[colours + 25];
    M[N.turn_rate] = 8;
    M[N.byte_02B2] = M[N.byte_02B3] = M[N.bend_rate] = 1;
    for (const a of [N.road_top_cover, N.road_top_cover_right, N.tunnel_in_steps, N.tunnel_in_stage, N.tunnel_out_steps, N.tunnel_out_stage, N.tunnel_out_count,
      N.buggy_stopped, N.water_kind, N.ramp_cover_row, N.ramp_first_row, N.ramp_foot_row, N.water_top_row, N.wall_stage_timer, N.left_wall_stage, N.stop_stage,
      N.x_to_row_offset, N.water_count, N.bridges_rows, N.bridges_far_row, N.bridge_side_move, N.byte_3506, N.bridges_near_row, N.ramp_draw_lo,
      N.water_near_row, N.water_far_row, N.ramp_height]) M[a] = 0;
    M[N.ramp_draw_hi] = 0x74;
    M[N.line1_slope_frac] = 0x20; M[N.line1_offset] = 0xF9; M[N.line1_slope_whole] = 1;
    M[N.line2_slope_frac] = 0x23; M[N.line2_offset] = 0xEC; M[N.line2_slope_whole] = 0xFF;
    M[N.ramp_row] = M[N.ramp_stage] = M[N.wall_stage] = M[N.structure_stage] = 0xFF;
    M[N.line3_slope_frac] = 0x60; M[N.line3_offset_far] = 0x0B; M[N.line3_slope_whole] = 1;
    M[N.line4_slope_frac] = 0x65; M[N.line4_offset_far] = 0xF6; M[N.line4_slope_whole] = 0xFF;
    M[N.zp_53] = 0x80; M[N.bend_step] = 0x20; M[N.road_heading] = 0x80;
    M[N.bend_now] = M[N.water_row] = 0;
    const { AT_LEFT, AT_TWO, AT_THREE, AT_RIGHT, keep, base } = P.ROAD;
    for (let x = 0; x < 72; x++) {
      for (const t of [AT_LEFT, AT_TWO, AT_THREE, AT_RIGHT]) keep(t, x, base(x));
      M[0x0448 + x] = M[0x0490 + x] = 0;
      for (const line of [N.road_right_kerb_x, N.road_left_kerb_x, N.verge_right_line_x, N.verge_left_line_x]) M[line + x] = 0;
      M[0x0400 + x] = x + 6;
    }
    M.fill(0xFF, 0x7400, 0x7F40);
    P.setWord(N.ptr_lo, 0x7F00);
    if (c === 4) { M[N.water_colour_on] = 1; M[N.water_top_row] = 0x48; }   // South starts beside the sea
    yield { cp: 0x2855 };
    P.compute_road_lines();
    yield* P.draw_road_rows();
    P.colour_kerbs();
    P.init_tunnel_tables();
    for (;;) {
      yield { cp: 0x2861 };
      if (M[N.pause_state] && M[N.pause_state] < 3) { yield* P.draw_road_rows(); continue; }
      yield { cp: 0x2870 }; yield* P.steer_and_edges();
      yield { cp: 0x2873 }; P.apply_bend();
      yield { cp: 0x2876 }; yield* P.draw_road_if_moving();
      yield { cp: 0x2879 }; yield* P.draw_tunnel_entrance();
      yield { cp: 0x287C }; yield* P.draw_ramp();
      yield { cp: 0x287F }; yield* P.draw_roadside_wall();
      yield { cp: 0x2882 }; yield* P.draw_left_wall();
      yield { cp: 0x2885 }; yield* P.draw_water_ahead();
      yield { cp: 0x2888 }; P.draw_water_rows();
      yield { cp: 0x288B }; P.draw_bridge_rails();
      yield { cp: 0x288E }; yield* P.drive_on_bridges();
    }
  };

  // --- the panel
  P.clear_screen = () => { M.fill(0, 0x4400, 0x4800); paint(0xD800, 1024, 1); };
  P.draw_race_panel = () => {
    const vic = P.io.vicWrite, c = M[N.course], sky = N.course_colours + c;
    vic(0x23, 1);
    M[N.horizon_fine_scroll] = 0x10;
    vic(0x22, 0);
    M[N.horizon_scroll_speed] = 0;
    M.fill(0, 0x4400, 0x4680); M.fill(0, 0x4680, 0x4700); paint(0xD800, 0x300, 9);
    M.fill(M[sky + 20], 0x4680, 0x47F8); paint(0xDA80, 0x178, M[sky + 25]);
    if (!c) { M[0x44F8] = 0x93; M[0x44F9] = 0x80; }
    else {                                         // where the course starts
      const at = P.word(N.course_start_marks + 2 * c);
      for (let i = 0; i < 3; i++) { M[at + i] = 0x24 + i; col(at + 0x9400 + i, 0); }
      P.setWord(N.ptr_lo, at + 0x9400);
    }
    P.draw_course_map(M[N.course_map_origins + 2 * c], M[N.course_map_origins + 1 + 2 * c]);
    copy(N.panel_text_rows, 0x443A, 20); copy(N.panel_text_row_2, 0x4462, 20); copy(N.panel_text_row_3, 0x44B2, 20);
    M[0x44E5] = 0x22; M[0x455D] = 0x23;
    P.show_gear_lo();
    M[0x44DB] = 0x31; M.fill(0x30, 0x44DE, 0x44E3);
    copy(N.start_light_chars, 0x450F, 8); copy(N.start_light_chars + 8, 0x4537, 8); copy(N.start_light_chars + 16, 0x455F, 8);
    for (const a of [0xD90F, 0xD937, 0xD95F]) paint(a, 8, 8);
    P.print_course_name(0x2A, 0x44);
    // the course's name across the hills: $20 and a count is a gap, $FF ends it
    P.setWord(N.ptr_lo, P.word(N.course_captions + 2 * c));
    for (let p = P.word(N.ptr_lo), x = 0; M[p] !== 0xFF; p++) {
      if (M[p] === 0x20) { x += M[++p] || 256; M[N.temp_4D] = 0; } else M[0x4608 + (x++ & 255)] = M[p];
    }
    M[N.sky_colour] = M[sky + 15];
    const a = M[N.panel_colour_pair] = M[N.kerb_colour_1 + c], b = M[N.band_colour_b] = M[N.kerb_colour_2 + c];
    for (let y = 0; y < 14; y += 2) { M[N.band_colours + y] = a; M[N.band_colours + 1 + y] = b; }
    for (let row = 0; row < 3; row++) paint(0xDA08 + 40 * row, 40, M[sky + 5 * row]);
    for (const [at, n, v] of [[0xD83A, 4, 1], [0xD8B2, 3, 1], [0xD8B6, 5, 1], [0xD8DB, 1, 1], [0xD8DE, 5, 1], [0xD8E5, 1, 1], [0xD95D, 1, 1], [0xD8BE, 6, 0x0F],
      [0xD8C4, 2, 1], [0xD862, 4, 0x0B], [0xD8E4, 1, 9], [0xD90C, 1, 0x0F], [0xD934, 1, 0x0F], [0xD82A, 7, 1]]) paint(at, n, v);
  };
  const lever = (a, b, c, d) => { M[0x44E4] = a; M[0x450C] = b; M[0x4534] = c; M[0x455C] = d; };
  P.show_gear_lo = () => lever(0x68, 0x6F, 0x7A, 0x20);
  P.show_gear_hi = () => lever(0x20, 0x2E, 0x5E, 0x6A);
  P.set_sprite_layout = () => {
    M[N.upper_expand_x] = 0x1E; M[N.upper_expand_y] = 0xC0; M[N.upper_x_high] = 0xA0; M[N.lower_x_high] = 0xA8; M[N.lower_expand_x] = 0; M[N.lower_expand_y] = 0xF8;
    P.fill_sprite_column(0xE4);
    copy(N.start_sprites_upper, N.panel_sprite_x, 6); copy(N.start_upper_y, N.panel_sprite_y, 6);
    copy(N.start_upper_colour, N.panel_sprite_colour, 6); copy(N.start_upper_shape, N.panel_sprite_shape, 6);
    copy(N.start_sprites_lower, N.race_sprite_x, 8); copy(N.start_lower_y, N.race_sprite_y, 8);
    copy(N.start_lower_colour, N.race_sprite_colour, 8); copy(N.start_lower_shape, N.race_sprite_shape, 8);
  };
  // the start line passes under the banner
  P.draw_start_ground = () => {
    const c = M[N.course], ground = M[N.course_colours + 25 + c], ch = M[N.course_colours + 20 + c], left = M[N.start_banner_timer];
    const row = (at, v, colour) => { M.fill(v, at, at + 40); paint(at + 0x9400, 40, colour); };
    if (left === 8) row(0x4770, 0x61, 0x61);
    else if (left === 4) { row(0x4770, ch, ground); row(0x4798, 0x61, 0x61); }
    else if (!left) row(0x4798, ch, ground);
  };

  // --- maps: a chain of characters, and beside it a chain of moves from each to the next
  P.draw_course_map = (lo, hi) => {
    let at = lo | hi << 8;
    const c = 2 * M[N.course], chars = P.word(N.map_char_starts + c), moves = P.word(N.map_move_starts + c);
    P.setWord(0x25F2, chars);                      // the operands of the loads that read them
    P.setWord(0x25FB, moves); P.setWord(0x9CDD, moves); P.setWord(0x9CF2, moves);
    for (let x = 0; M[chars + x] !== 0xFF; x = x + 1 & 255) {
      M[at] = M[chars + x];
      const v = M[moves + x];
      M[N.temp_4D] = v & 0x80 ? -v : v;
      at = at + (v & 0x80 ? v - 256 : v) & 0xFFFF;
    }
    P.setWord(N.ptr_lo, at);
  };
  P.print_course_name = (lo, hi) => {
    P.setWord(N.ptr_lo, lo | hi << 8);
    let x = M[N.course_name_offsets + M[N.course]];
    for (let at = lo | hi << 8; M[N.course_names_text + x] !== 0x20; x++) M[at++] = M[N.course_names_text + x];
  };

  // --- the course's things, swapped into their places and, after the race, back
  const swap = (a, b, n) => { for (let i = 0; i < n; i++) { const v = M[a + i]; M[a + i] = M[b + i]; M[b + i] = v; } };
  P.swap_course_data = function* () {
    yield { cp: 0xED40 };
    const c = 2 * M[N.course], from = P.word(N.table_9F80 + c), n = P.word(N.table_9F80 + c + 2) - from & 0xFFFF, to = P.word(N.course_work_area);
    P.sei();
    // the count runs a byte at a time, its high byte once more than it holds
    const all = (n & 255 || 256) + 256 * (n >> 8);
    M[N.swap_byte] = M[from + all - 1];
    swap(from, to, all);
    M[N.swap_count_lo] = 0; M[N.swap_count_hi] = 0xFF;
    M[N.stream_ptr_lo] = from; M[N.stream_ptr_hi] = (from >> 8) + (all >> 8);
    M[N.call_ptr_lo] = to; M[N.call_ptr_hi] = (to >> 8) + (all >> 8);
    P.cli();
  };
  P.swap_char_glyphs = () => {
    M[N.temp_4D] = M[0x6D38 + 0x237];
    swap(0x6D38, N.race_glyphs_store, 0x238);
  };
  P.swap_course_graphics = () => {
    P.setWord(N.course_graphics_routine, P.word(N.course_graphics_routines + 2 * M[N.course]));
    P['swap_graphics_' + ['none', 'north', 'east', 'west', 'south'][M[N.course]]]();
  };
  P.swap_graphics_page = (x, y) => {
    P.setWord(N.ptr_lo, P.word(N.graphics_stores + x)); P.setWord(N.stream_ptr_lo, P.word(N.graphics_targets + y));
    M[N.swap_scratch] = M[P.word(N.ptr_lo) + 255];
    swap(P.word(N.ptr_lo), P.word(N.stream_ptr_lo), 256);
  };
  P.swap_graphics_none = () => {};
  P.swap_graphics_north = () => { P.swap_graphics_page(0, 4); P.swap_graphics_page(2, 6); P.swap_graphics_page(4, 0); };
  P.swap_graphics_east = () => { P.swap_graphics_page(0x0A, 2); P.swap_graphics_page(6, 0); };
  P.swap_graphics_west = () => { P.swap_graphics_page(6, 0); P.swap_graphics_page(8, 2); };
  P.swap_graphics_south = () => { P.swap_graphics_page(0x0A, 2); P.swap_graphics_page(6, 0); };
  P.set_course_streams = () => {
    const c = 2 * M[N.course], leg = M[N.leg_index];
    const bends = P.word(P.word(N.bend_stream_tables + c) + leg), table = P.word(N.object_stream_tables + c), objects = P.word(table + leg);
    M[N.bend_stream_lo] = bends; M[N.bend_stream_hi] = bends >> 8;
    P.setWord(N.call_ptr_lo, table);
    M[N.object_stream_lo] = objects; M[N.object_stream_hi] = objects >> 8;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
