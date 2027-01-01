// The main program ($0400-$04B5, $13CE-$1E90): a game from the title to the map or the ending, one
// step of play after another, the stage's start, the panel, the road's schedule, the fuel and the
// keys, and the traffic that the later stages add.
(function (root) {
'use strict';
const N = root.LedStormNames;
root.LedStormGroups.main = function (P) {
  const M = P.M, w = P.w, vic = P.vic;
  const PT = N.pointer_or_temporary, P4 = N.second_pointer;
  const PAUSE = 0xDF, QUIT = 0xBF;                 // the keyboard's row with the Commodore key, and with Q
  const cia = r => P.io.ciaRead(r);

  // one digit pair of a decimal sum, as the processor adds it: the carry out is bit 8
  P.add_decimal = (a, b, carry) => {
    let low = (a & 15) + (b & 15) + carry;
    if (low > 9) low += 6;
    let sum = (a & 0xF0) + (b & 0xF0) + (low > 15 ? 16 : 0) + (low & 15);
    if (sum >= 0xA0) sum += 0x60;
    return sum & 255 | (sum > 255 ? 256 : 0);
  };
  // the four bytes of score_values that end at y, added to the score
  P.add_score = y => {
    let carry = 0;
    for (let x = 3; x >= 0; x--, y = y - 1 & 255) { const sum = P.add_decimal(M[N.score_values + y], M[N.score_1 + x], carry); M[N.score_1 + x] = sum; carry = sum >> 8; }
  };

  // --- the program's start, and the program
  P.start_game = function* () {
    P.sei();
    P.io.ciaWrite(2, 0xFF); P.io.cia2Write(2, 0xFF);
    P.io.ciaWrite(0, 0x7F); P.io.cia2Write(0, 0x94);
    P.fill_colour_memory(0);
    for (let x = 0x7F; x >= 0; x--) M[N.sprite_fe + x] = 0;
    for (let x = 0x2E; x >= 0; x--) vic(x, M[N.video_setup + x]);
    vic(0x11, P.io.vicRead(0x11) & 0x7F);
    P.io.ciaWrite(13, 0x7F); P.io.cia2Write(13, 0x7F); P.io.ciaRead(13); P.io.cia2Read(13);
    vic(0x19, 0xFF); vic(0x1A, 1);
    M.fill(0, 2, 0x100);
    M[0] = 0x2F; M[1] = 0x35;                      // the processor's port, which find_ground can come to read
    P.clear_picture();
    vic(0x12, 0xFB); vic(0x1C, 0xFF);
    w(0xFFFE, N.bottom_irq); w(0xFFFF, N.bottom_irq >> 8);
    w(N.interrupt_vectors, 0x56); w(N.interrupt_vectors + 1, 0x45);
    for (const r of [14, 15]) { P.io.ciaWrite(r, 1); P.io.cia2Write(r, 1); }
    P.set_filter_base();
    P.stop_music_store();
    w(N.hold_play_irq, 0xFF); w(N.bars_off, 0xFF);
    do { M[N.random_low] = P.io.vicRead(0x12); M[N.random_high] = M[N.random_low] << 1 ^ P.io.ciaRead(4); } while (M[N.random_high] === 0);
    P.reset_sprites();
    yield { cp: 0x13CE };
    yield* P.main_program();
  };
  P.main_program = function* () {
    P.cli();
    for (;;) { const y = yield* P.show_title(); yield* P.play_game(y); }
  };
  // y is what the title leaves in Y: show_map keeps it
  P.play_game = function* (y) {
    P.init_game();
    for (let x = 0; ; ) {
      yield* P.show_map(x, y);
      yield { cp: 0x13E0 };
      yield* P.start_stage();
      yield { cp: 0x13E3 };
      w(N.background_off, M[N.stage_background_switch]);
      P.run_actors();
      if (yield* P.play_loop()) return;
      x = yield* P.finish_stage();
      if (x === 0) return;
      y = M[N.stage_number] << 2;
    }
  };
  // one step of play after another: true when the game is over or given up
  P.play_loop = function* () {
    do {
      yield { cp: 0x13EB };
      const tick = P.M[N.frame_tick];
      while (P.M[N.frame_tick] === tick) yield;
      yield { cp: 0x13F1 }; P.scroll_road();
      yield { cp: 0x13F4 }; const count = P.build_sprites();
      yield { cp: 0x13F7 }; P.sort_sprites(count);
      yield { cp: 0x13FA }; P.run_schedule();
      yield { cp: 0x13FD }; P.run_actors();
      yield { cp: 0x1400 }; P.move_background();
      yield { cp: 0x1403 }; if (M[N.road_end_flag] === 0) P.unpack_road_row();
      yield { cp: 0x140A }; P.update_panel();
      yield { cp: 0x140D }; if (yield* P.burn_fuel()) return true;
      yield { cp: 0x1410 };
    } while (M[N.road_end_flag] === 0 || M[N.road_end_flag] >= 0xFE);
    return false;
  };
  // returns which of MAX's texts comes next, or 0 after the last stage, whose end is the game's
  P.finish_stage = function* () {
    yield* P.stop_and_clear();
    yield* P.wait_frame();
    w(N.frame_count, 0); w(N.frame_tick, 0);
    w(N.hold_play_irq, 0xFF); w(N.picture_mode, 0xFF);
    yield* P.wait_frame();
    P.clear_picture();
    if (M[N.stage_number] === 8) { yield* P.show_ending(); return 0; }
    M[N.stage_number]++;
    if (P.r(N.fuel_left) < 8) return 1;
    P.add_score(0x2B);
    return 2;
  };
  P.init_game = () => {
    P.release_keyboard();
    w(N.road_colour_1, 0); w(N.road_colour_2, 0);
    M[N.fuel_can_lights] = 0; M[N.stage_number] = 0;
    for (let x = 0; x < 4; x++) M[N.score_1 + x] = 0;
    vic(0x26, 0);
    M[N.saucer_drop_number] = 0;
    vic(0x25, 7); vic(0x1C, 0xFF);
  };

  // --- the ending
  P.show_ending = function* () {
    P.prepare_logo();
    M[N.dissolve_wait] = 0x2C;                     // BIT: no wait for a frame in a dissolve, for good
    yield* P.dissolve_in();
    w(N.picture_mode, 1);
    vic(0x22, 0); vic(0x23, 0);
    P.fill_colour_memory(8);
    for (let y = 0; y < 256; y++) M[0xCE00 + y] = M[0xCF00 + y] = M[N.logo_colours + (y & 0x1F)];
    for (let x = 7; x >= 0; x--) M[0xC800 + x] = 0xAA;
    for (let a = 0xC400; a < 0xC800; a++) w(a, 0);
    for (let a = 0xC800; a < 0xCE00; a++) M[a] ^= 0xFF;
    P.setWord(PT, 0xC4FA);
    for (let x = 0x0E; x > 0; x--) { M.fill(0x2F, P.word(PT), P.word(PT) + 0x14); P.add_to_pointer_02(0x28); }
    P.print_text(N.ending_text, 0, 0xFF);
    yield* P.pick_ending_message();
  };
  P.pick_ending_message = function* () {
    const x = M[N.rival_state] === 0x0A ? 2 : 0;
    M[N.ending_page_2_switch] = x;
    P.print_text_at(M[N.ending_messages + x] | M[N.ending_messages_high + x] << 8);
    M[N.ending_bars_top] = 0xFA;
    yield* P.ending_colour_bars();
    P.fill_colour_memory(0);
    yield* P.wait_fire_press_release();
    if (x === 0) yield* P.ending_page_2();
  };
  P.ending_colour_bars = function* () {
    do {
      yield* P.wait_frame();
      vic(0x22, 0);
      for (let x = 0, y = M[N.ending_bars_top]; y !== 0xFB; x++, y++) { const a = M[0xCE00 + x]; yield { wait: y }; vic(0x22, a); }
      if (M[N.ending_bars_top] !== 0x3C) M[N.ending_bars_top]--;
    } while (cia(0) & 0x10);
  };
  P.ending_page_2 = function* () { P.print_text(N.ending_page_2_text, 0, 0xFB); yield* P.drive_ending_car(); };
  P.drive_ending_car = function* () {
    for (const r of [0, 2, 4, 6, 0x10, 0x17, 0x1D]) vic(r, 0);
    vic(0x15, 0x0F);
    vic(0x27, 0x0B); vic(0x28, 0x0B); vic(0x29, 0x0C); vic(0x2A, 0x0C);
    vic(0x25, 2); M[N.step_count] = 2; vic(0x26, 3);
    M[PT] = 0xAC;
    P.show(0xC7F8, 0xF5); P.show(0xC7F9, 0xF6);
    for (const r of [1, 3, 5, 7]) vic(r, 0xAA);
    do {
      yield* P.wait_frame();
      M[PT]--;
      if (!(P.r(N.frame_count) & 3) && --M[N.step_count] & 0x80) M[N.step_count] = 2;
      const dust = (M[N.step_count] << 1) + 0xF7;
      P.show(0xC7FA, dust); P.show(0xC7FB, dust + 1);
      vic(0x10, 0);
      let at = M[PT];
      for (let x = 0; x < 8; x += 2) {
        M[P4] = at;
        vic(x, at << 1);
        if (at & 0x80) vic(0x10, P.io.vicRead(0x10) | M[N.ending_x_high_bits + x]);
        at = at + 0x0C & 255;
      }
    } while (cia(0) & 0x10);
    P.clear_picture();
    yield* P.wait_fire_press_release();
  };

  // --- a stage's start
  P.start_stage = function* () {
    P.reset_sprites();
    M[N.fuel_interval] = 0x20 - M[N.stage_number];
    w(N.background_off, 0xFF);
    vic(0x1B, 0);
    for (const a of [N.protection_steps, N.fuel_quarters_given, N.road_end_flag, N.road_fine_column, N.road_fine_scroll, N.road_fine_row,
      N.background_column, N.hold_play_irq, N.background_line, N.frogs_on_car]) w(a, 0);
    P.clear_picture();
    const x = M[N.stage_number], tile = M[N.stage_background_tile + x], pattern = M[N.stage_background + x];
    M[N.background_tile] = tile; M[N.stage_background_switch] = tile;
    P.setWord(PT, M[N.background_patterns + pattern] | M[N.background_patterns_high + pattern] << 8);
    for (let y = 0x7F; y >= 0; y--) M[N.road_characters + y] = M[P.word(PT) + y];
    for (let y = 0x1F; y >= 0; y--) for (let c = 0; c < 4; c++) M[0x0400 + 0x40 * c + y] = M[0x0420 + 0x40 * c + y] = M[N.road_characters + 0x20 * c + y];
    P.fill_colour_memory(M[N.stage_colour_3 + x]);
    P.fill_characters(0);
    const y = yield* P.unpack_road();
    for (let i = 0x77; i >= 0; i--) M[0xC400 + i] = 0x2F;
    P.print_text(N.panel_text, 0xFF, y);
    yield* P.finish_stage_setup();
  };
  P.finish_stage_setup = function* () {
    for (let y = M[N.fuel_can_lights]; y > 0; y--) P.colour(0x38 + y, 0x0F);
    for (let x = 0x0F; x >= 0; x--) vic(x, 0);
    vic(0x15, 0xFF);
    M[N.state_steps] = 0xFF;
    const x = M[N.stage_number];
    w(N.road_colour_1, M[N.stage_colour_1 + x]); w(N.road_colour_2, M[N.stage_colour_2 + x]);
    M[N.road_column] = M[N.stage_start_column + x];
    M[N.schedule_pointer] = M[N.stage_schedule_low + x]; M[N.schedule_pointer_high] = M[N.stage_schedule_high + x];
    M[N.ground_table_pointer] = M[N.stage_ground_low + x]; M[N.ground_table_pointer_high] = M[N.stage_ground_high + x];
    M[N.progress] = 0; M[N.progress_rows] = 1;
    w(N.fuel_left, 0x20);
    P.update_panel();
    for (let i = 9; i >= 0; i--) M[N.actor_type + i] = 0xFF;
    P.init_player_and_rival();
    P.scroll_road();
    M[N.saucer_list_position] = M[N.stage_saucer_list + x];
    yield* P.start_tune(M[N.stage_tune + x]);
    yield* P.dissolve_picture_in(M[N.stage_character_set + x]);
  };
  P.init_player_and_rival = () => {
    for (const a of [N.rival_state, N.rival_frame, N.rival_vertical_speed, N.rival_timer, N.rival_x_high, N.change_steps, N.ramp_boost, N.progress,
      N.player_state, N.actor_x_high, N.clock_minutes, N.clock_seconds, N.clock_hundredths, N.actor_frame, N.actor_vertical_speed, N.actor_timer]) M[a] = 0;
    vic(0x17, 0); vic(0x1D, 0);
    M[N.player_speed] = 1;
    M[N.player_colour] = 2; M[N.actor_colour] = 2;
    M[N.actor_x] = 0x56; M[N.actor_y] = 0xFA; M[N.player_y_copy] = 0xFA;
    M[N.actor_type] = 1;
    P.set_car_picture(0);
    M[N.rival_colour] = 6; M[N.rival_type] = 0x29; M[N.rival_x] = 0x66;
    M[N.rival_y] = M[N.stage_number] === 0 ? 0x88 : 0xFF;
    M[N.rival_shape] = 4;
  };

  // --- the panel
  P.draw_gauge = (value, at) => {
    P.setWord(PT, at);
    let y = 0;
    for (; value >= 4; value -= 4) { M[P4] = value - 4; M[at + y] = 0x64; if (++y === 8) return; }
    M[P4] = value;
    M[at + y] = value | 0x60;
    while (++y < 8) M[at + y] = 0x60;
  };
  P.update_panel = () => { P.draw_gauge(M[N.progress], 0xC456); P.draw_gauge(M[N.fuel_left], 0xC46A); P.show_speed(); };
  P.show_speed = () => {
    if (M[N.player_speed] === 0) { P.print_speed(0); return; }
    const a = M[N.player_speed] << 5 & 255;
    M[PT] = a;
    M[N.shown_speed] = M[N.shown_speed] & 7 | a | (M[N.actor_frame] & 0x80 ? 8 : 0);
    if (!(P.r(N.frame_tick) & 0x1F)) { const r = P.random_byte(); if (r & 0x80) M[N.shown_speed] += M[N.speed_wobble + (r & 15)]; }
    P.print_speed(M[N.shown_speed]);
  };
  P.print_speed = a => {
    M[0xC444] = a % 10; M[0xC443] = (a / 10 | 0) % 10; M[0xC442] = a / 100 | 0;
    P.print_clock_and_score();
  };
  P.print_clock_and_score = () => {
    M[0xC42F] = M[N.clock_minutes];
    M[0xC431] = M[N.clock_seconds] >> 4; M[0xC432] = M[N.clock_seconds] & 15;
    M[0xC434] = M[N.clock_hundredths] >> 4; M[0xC435] = M[N.clock_hundredths] & 15;
    M[PT] = 0;
    for (let y = 0; y < 8; y++) {
      const pair = M[N.score_1 + (y >> 1)], digit = y & 1 ? pair & 15 : pair >> 4;
      if (digit !== 0 || M[PT] & 0x80) { M[PT]--; M[0xC410 + y] = digit; }
    }
    P.light_speed_arrows();
  };
  P.light_speed_arrows = () => {
    const a = M[N.speed_bar_colours + M[N.player_speed]], controls = M[N.player_controls];
    for (let i = 0x61; i <= 0x66; i++) P.colour(i, a);
    for (const i of [0x5F, 0x60]) P.colour(i, controls & 4 ? 0x0D : 8);
    for (const i of [0x67, 0x68]) P.colour(i, controls & 8 ? 0x0D : 8);
  };

  // --- what the road brings
  P.run_schedule = () => {
    if (M[N.road_end_flag] !== 0) return;
    const row = M[N.road_row_low];
    if (!(row & 0x7F) && row === M[N.fuel_bonus_rows + M[N.fuel_quarters_given]]) { 
      // the game loads 7, a sound for the fuel, into X and then stores A, which is the row: $80 at the
      // first and the third quarter, no sound, and 0 halfway, the sound of a jump
      w(N.effect_request, row);
      M[N.fuel_quarters_given]++;
      P.add_fuel(4);
    }
    const at = M[N.saucer_list_position];
    if (row === M[N.saucer_rows + at] && M[N.road_row_high] === M[N.saucer_rows_high + at]) {
      M[N.saucer_list_position] = at + 2;
      const x = P.find_free_slot();
      M[N.actor_colour + x] = 2; M[N.actor_shape + x] = 0x42; M[N.actor_x + x] = 0xB8; M[N.actor_x_high + x] = 0;
      M[N.actor_timer + x] = 0; M[N.actor_y + x] = 0xF0; M[N.actor_vertical_speed + x] = 8; M[N.actor_type + x] = 0x1E;
    }
    P.add_scheduled_actors();
  };
  P.add_scheduled_actors = () => {
    for (; ; P.setWord(N.schedule_pointer, P.word(N.schedule_pointer) + 4)) {
      const entry = P.word(N.schedule_pointer);
      if (M[entry] !== M[N.road_row_low] || M[entry + 1] !== M[N.road_row_high]) return;
      const x = P.find_free_slot_9_to_1();
      if (x < 0) continue;
      M[N.actor_type + x] = M[entry + 2];
      let column = M[entry + 3] - M[N.road_column];
      if (column < 0) column += 0x50;
      column &= 255;
      M[PT] = column >> 6 & 1;
      M[N.actor_x + x] = column << 2; M[N.actor_x_high + x] = M[PT];
      P.move_actor_right(x, M[N.road_fine_column] >> 1);
      M[PT] = 0x22 - (M[N.road_fine_scroll] << 1);
      M[N.actor_y + x] = (M[N.road_fine_row] << 3) + M[PT];
      M[N.actor_shape + x] = 0x12;
    }
  };

  // --- the fuel and the keys: true when the game ends
  P.burn_fuel = function* () {
    if (M[N.road_end_flag] === 0 && M[N.actor_type] === 0) {
      const steps = M[N.fuel_step_count];
      M[N.fuel_step_count]++;
      if (steps === M[N.fuel_interval]) {
        M[N.fuel_step_count] = 0;
        if (--M[N.fuel_left] & 0x80) {
          yield* P.stop_and_clear();
          yield* P.wait_frame();
          w(N.hold_play_irq, 0xFF); w(N.picture_mode, 0xFF);
          yield* P.show_map(0xFF, M[N.stage_number] << 2 | M[N.fuel_quarters_given]);
          return true;
        }
      }
    }
    return yield* P.read_play_keys();
  };
  const key = () => { P.io.ciaWrite(0, 0x7F); return cia(1); };
  P.read_play_keys = function* () {
    const k = key();
    if (k === PAUSE) { yield* P.pause_game(); return false; }
    if (k === QUIT) { for (let x = 3; x >= 0; x--) M[N.score_1 + x] = 0; yield* P.stop_and_clear(); return true; }
    P.release_keyboard();
    return false;
  };
  P.stop_and_clear = function* () {
    yield* P.stop_music();
    vic(0x15, 0);
    w(N.background_off, 0xFF);
    yield* P.dissolve_picture_out();
  };
  P.pause_game = function* () {
    const background = M[N.background_off];
    w(N.background_off, 0xFF);
    for (let x = 9; x >= 0; x--) { M[0xC45F + x] = M[N.paused_text + x]; P.colour(0x5F + x, 7); }
    yield* P.wait_commodore_released();
    do yield* P.wait_frame(); while (key() !== PAUSE);
    yield* P.wait_commodore_released();
    for (let x = 9; x >= 0; x--) M[0xC45F + x] = M[N.panel_text_row_2 + x];
    P.light_speed_arrows();
    w(N.background_off, background);
    P.release_keyboard();
  };
  P.wait_commodore_released = function* () { do yield* P.wait_frame(); while (key() === PAUSE); };

  // --- the traffic of the stages with no moving background
  P.add_stage_hazards = () => {
    if (M[N.road_end_flag] !== 0) return;
    const stage = M[N.stage_number], low = M[N.road_row_low], last = M[N.road_row_high] === 0x9C;
    if (stage === 1) {
      if (!P.room_for_hazard()) return;
      const x = P.find_free_slot_9_to_1();
      if (x < 0) return;
      if (!last || low >= 0xDE) P.add_spider_or_racer(x);
      else if (low >= 0x78) P.place_hazard_at_random(x, 0x3F);
    } else if (stage === 4) P.stage_5_hazards(low, last);
    else if (stage === 6) P.stage_7_hazards();
  };
  P.add_spider_or_racer = x => { if (M[N.actor_type] === 0) P.place_hazard_at_random(x, M[N.random_hazard_types + (P.random_byte() & 1)]); };
  P.stage_5_hazards = (low, last) => {
    if (last && low < 0x31) { vic(0x1B, 0xFF); return; }
    if (last && low < 0x42) return;
    if (last && low < 0x7A) {
      if (M[N.step_count] & 15 || !(M[N.actor_type_9] & 0x80)) return;
      const x = P.random_byte() & 1;
      M[N.actor_x_9] = ((P.random_byte() & 3) << 4) + 0x20;
      M[N.actor_x_high_9] = 0; M[N.actor_y_9] = 0;
      M[N.actor_type_9] = 0x4F; M[N.actor_shape_9] = M[N.desert_vehicle_shapes + x]; M[N.actor_colour_9] = M[N.desert_vehicle_colours + x];
      return;
    }
    if (last && low < 0x80 || !P.room_for_hazard()) return;
    const x = P.find_free_slot_9_to_1();
    if (x >= 0) P.add_spider_or_racer(x);
  };
  P.stage_7_hazards = () => {
    if (!P.room_for_hazard()) return;
    const row = P.word(N.road_row_low), within = (from, to) => { for (let y = 0; y < 6; y += 2) if (P.word(from + y) >= row && P.word(to + y) < row) return true; return false; };
    if (within(N.fast_car_stretches, N.fast_car_stretches_end_low)) P.add_where_clear(0x3D, 0xC798);
    else if (M[N.frogs_on_car] !== 3 && within(N.frog_stretches, N.frog_stretches_end_low)) P.add_where_clear(0x0F, 0xC4A0);
  };
  P.add_where_clear = (type, from) => {
    const x = P.find_free_slot_9_to_1();
    if (x < 0) return;
    const column = M[PT] = ((P.random_byte() & 15) << 1) + 4;
    if (P.ground(from + column) !== 0) return;
    M[N.actor_type + x] = type;
    P.place_hazard_at_x(x, column << 2);
  };
  P.place_hazard_at_random = (x, type) => { M[N.actor_type + x] = type; P.place_hazard_at_x(x, ((P.random_byte() & 0x1F) << 2) + 0x10); };
  P.place_hazard_at_x = (x, at) => { M[N.actor_x + x] = at; M[N.actor_x_high + x] = 0; M[N.actor_y + x] = 0x32; M[N.actor_shape + x] = 0x12; };
  P.room_for_hazard = () => {
    if (M[N.step_count] & 3) return false;
    let taken = 0;
    for (let x = 9; x >= 0; x--) if (!(M[N.actor_type + x] & 0x80)) taken++;
    return taken < 5;
  };
  P.find_free_slot_9_to_1 = () => { for (let x = 9; x > 0; x--) if (M[N.actor_type + x] & 0x80) return x; return -1; };
  P.reset_sprites = () => {
    for (let x = 0x13; x >= 0; x--) { M[N.sprite_x + x] = 0; M[N.sprite_y + x] = 0xFF; w(N.sorted_sprite_y + x, 0xFF); M[N.sprite_order + x] = x; }
    M[N.sprites_ready] = 0;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
