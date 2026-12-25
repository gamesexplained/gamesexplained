// The main program: the start of a game, the loop, and the way from one level to the next
// ($1000-$1202, $317C-$3411, $34F4-$360E, $B026-$B13B).
(function (root) {
'use strict';
const N = root.CitadelNames;
root.CitadelGroups.flow = function (P) {
  const M = P.M, io = P.io, st = P.store, rd = P.irqByte;
  const H = y => M[P.word(N.level_header) + y];
  const picture = v => { st(0x73F8, v); st(0x77F8, v); };
  // the frames since frame_count was set to 0
  P.wait_frames = function* (n) { while (M[N.frame_count] < n) yield* P.turn(); };

  // from the loader's hand-over, or from the head of the main loop (going)
  P.main = function* (going) {
    for (; ; going = false) {
      try { if (!going) yield* P.set_up_game(); yield* P.main_loop(); } catch (e) { if (!P.isRestart(e)) throw e; }
    }
  };
  P.set_up_game = function* () {
    P.sei();
    M[0xFFFA] = M[0xFFFC] = 0x99; M[0xFFFB] = M[0xFFFD] = 0x10;
    yield* P.title_screen();
    for (const a of ['shown_screen', 'interrupt_index', 'key_held', 'lid_opening', 'doors_to_redraw', 'probe_active', 'probe_timer', 'press_count', 'fire_ready',
      'lid_busy', 'monitor_moving', 'icon_state', 'icon_wanted', 'monitor_dying', 'monitor_animation_delay', 'monitor_animation', 'score_low', 'score_middle',
      'score_high', 'score_spare', 'energy', 'playfield_background', 'playfield_colour_1', 'playfield_colour_2', 'sprite_colour', 'current_level', 'entering_level',
      'objects_placed', 'door_switches', 'door_columns', 'trap_contents', 'fine_scroll_x', 'fine_scroll_y', 'cell_quarters_left', 'sort_page_ready', 'monitors_flashing',
      'monitor_colour_index', 'intro_music_on', 'deeper_level', 'mission_message']) M[N[a]] = 0;
    io.vicWrite(0x1C, 0xFF); io.ciaWrite(0, 0xFF); io.ciaWrite(2, 0xFF);
    for (const a of ['quarter_0_drawn', 'quarter_1_drawn', 'quarter_2_drawn', 'quarter_3_drawn', 'traps_searched', 'guards_done', 'lid_started', 'probe_target',
      'captured_trap', 'leaving_level', 'spare_56', 'game_paused', 'leaving_by_shaft', 'next_city_flag', 'saved_cell_x', 'carried_robot_type']) M[N[a]] = 0xFF;
    P.fill_sort_page();
    for (let x = 15; x >= 0; x--) {
      M[N.object_y + x] = M[N.parked_heights + x]; M[N.object_type + x] = M[N.object_trap + x] = M[N.object_captured + x] = 0; M[N.object_animation_step + x] = 1;
    }
    P.sort_sprites();
    M[N.level_header_high] = 0xEC; M[N.door_switches_high] = 0xED; M[N.door_columns_high] = 0xEE; M[N.door_rows_high] = 0xEF;
    M[N.trap_status] = M[N.guards_in_hatch] = 0x40; M[N.trap_status_high] = 0xF1; M[N.guards_in_hatch_high] = 2;
    M[N.frame_phase] = M[N.monitors_left] = 3; M[N.travel_direction] = 0x0F; picture(0x25);
    M[N.lid_x] = M[N.lid_x_high] = 0; M[N.lid_y] = 0xD0;
    io.vicWrite(0x16, 0x10); io.vicWrite(0x18, 0xCE);
    M[0xFFFE] = M[N.frame_vector] = 0x26; M[0xFFFF] = M[N.frame_vector_high] = 0x13;
    io.cia2Write(0x0D, 0x81); io.vicWrite(0x12, 0x25); io.vicWrite(0x1A, 1);
    P.cli();
    yield* P.enter_level();
  };
  P.fill_sort_page = () => { for (let x = 0x87; x > 0; x--) st(0x0100 + x, 0xAA); };

  // round and round, many times a frame: each step looks whether its turn in the four frames has come
  P.main_loop = function* () {
    for (;;) {
      yield* P.at(0x11D8);
      if (rd(N.game_paused) & 0x80) continue;
      if (rd(N.leaving_level) & 0x80 && rd(N.frame_count) >= 0x20) { yield* P.at(0x11E7); yield* P.change_level(); }
      yield* P.at(0x11EA); yield* P.draw_and_check();
      yield* P.at(0x11ED); yield* P.find_traps();
      yield* P.at(0x11F0); yield* P.run_guards();
      yield* P.at(0x11F3);
      if (M[N.sort_page_ready] & 0x80) continue;
      yield* P.at(0x11F8); P.fill_sort_page(); M[N.sort_page_ready] = 0xFF;
    }
  };

  // --- out of a level, by lift or shaft or because the Monitor is destroyed
  P.change_level = function* () {
    yield* P.at(0x317C);
    st(N.game_paused, 0xFF); M[N.beams_resting] = M[N.gothic_trap_wait] = 0xFF; st(N.captured_trap, 0xFF);
    st(N.shown_screen, 0); M[N.fade_index] = M[N.beam_rest_count] = 0; io.vicWrite(0x18, 0xCE);
    do {
      st(N.frame_count, 0); P.fade_step();
      yield* P.wait_frames(4); yield* P.at(0x31A5);
    } while (++M[N.fade_index] < 5);
    P.pack_robot();
    for (let x = 15; x >= 0; x--) {
      st(N.object_type + x, 0); st(N.object_moves + x, 0); st(N.object_captured + x, 0); st(N.object_animation_step + x, 1);
      st(N.object_y + x, M[N.parked_heights + x]);
      const t = M[N.object_trap + x], a = P.word(N.trap_status) + t;
      if (t !== 0xFF) M[a] &= 0xDF;
    }
    picture(0x25);
    if (M[N.monitor_dying] & 0x80) {
      if (--M[N.monitors_left] & 0x80) throw P.newGame();
      yield* P.enter_level();
      return;
    }
    if (M[N.next_city_flag] & 0x80) P.next_city(); else P.other_level();
    yield* P.show_level();
  };
  // a captured guard comes too, by a lift, from within one cell
  P.pack_robot = () => {
    st(N.carried_robot_type, 0xFF);
    if (M[N.next_city_flag] & 0x80) return;
    for (let y = 15; y >= 0; y--) {
      if (!(M[N.object_captured + y] & 0x80)) continue;
      if (M[N.object_type + y] < 0x20) return;
      M[N.carried_robot_armour] = M[N.object_strength + y];
      if (Math.abs(M[N.object_cell_x + y] - M[N.monitor_cell_x]) < 2 && Math.abs(M[N.object_cell_y + y] - M[N.monitor_cell_y]) < 2)
        st(N.carried_robot_type, M[N.object_type + y]);
      return;
    }
  };
  P.fade_step = () => {
    const x = M[N.fade_index];
    st(N.playfield_background, M[N.fade_backgrounds + x]);
    const c = M[N.fade_colours_1 + x];
    st(N.playfield_colour_1, c); st(N.sprite_colour, c); io.vicWrite(0x28, c);
    for (let y = 15; y >= 0; y--) st(N.object_colour + y, c);
    st(N.playfield_colour_2, M[N.fade_colours_2 + x]); io.vicWrite(0x26, M[N.playfield_colour_2]);
  };

  // --- into one: with a new Monitor, its basic weapon and its energy, or straight on
  P.enter_level = function* () {
    M[N.panel_monitors] = M[N.panel_monitors + 0x400] = Math.min(M[N.monitors_left], 9);
    if (--M[N.monitor_colour_index] & 0x80) M[N.monitor_colour_index] = 3;
    st(N.monitor_colour, M[N.monitor_colours + M[N.monitor_colour_index]]);
    P.reset_weapon();
    if (M[N.monitor_dying] & 0x80) { P.silence_sound(); st(N.effect_request_1, 0x19); st(N.effect_request_2, 0x1A); }
    M[N.energy] = M[N.panel_weapon] = M[N.panel_weapon + 0x400] = 0; M[N.energy_refilling] = 0xFF;
    yield* P.show_level();
  };
  P.show_level = function* () {
    yield* P.at(0x32FC); yield* P.build_level();
    if (M[N.next_city_flag] & 0x80) yield* P.place_monitor();
    yield* P.at(0x3307);
    M[N.last_column] = 0xFF; P.draw_window_a(0x27);
    P.list_visible_traps();
    st(N.entering_level, 0xFF);
    const deep = M[N.deeper_level] & 0x80 ? 0x0C : 1;   // the city's colours, or its others
    for (const a of [N.fade_backgrounds, N.fade_background_1, N.fade_colour_1_2, N.fade_colour_2_3]) M[a] = H(deep);
    for (const a of [N.fade_colours_1, N.fade_colour_1_1, N.fade_colour_2_2]) M[a] = H(deep + 1);
    M[N.fade_index] = 4; io.vicWrite(0x27, 4); picture(0xBF);
    do {
      st(N.frame_count, 0); P.fade_step();
      yield* P.wait_frames(4); yield* P.at(0x3359);
    } while (!(--M[N.fade_index] & 0x80));
    P.level_colours(deep);
    st(N.frame_count, 0);
    yield* P.wait_frames(0x10); yield* P.at(0x33B5);
    for (let x = 0; x < 4; x++) {                  // up out of the shaft
      st(N.frame_count, 0);
      yield* P.wait_frames(4); yield* P.at(0x33C1);
      picture(M[N.arrival_pictures + x]);
    }
    for (const a of [N.leaving_by_shaft, N.game_paused, N.entering_level, N.objects_placed, N.monitor_dying]) st(a, 0);
    while (M[N.frame_phase]) yield* P.turn();
    yield* P.at(0x33E1);
    st(N.leaving_level, 0); M[N.shaft_used] = 0; M[N.fire_released] = 0;
  };
  P.level_colours = deep => {
    st(N.playfield_background, H(deep)); st(N.playfield_colour_1, H(deep + 1)); st(N.playfield_colour_2, H(deep + 2));
    st(N.sprite_colour, H(deep + 3)); io.vicWrite(0x28, H(deep + 3));
    for (let y = 15; y >= 0; y--) {
      st(N.queued_trap + y, 0xFF); st(N.queued_source + y, 0xFF); st(N.opening_queue + y, 0xFF);
      const type = M[N.object_type + y];
      st(N.object_colour + y, type === 0 ? 0 : type === 1 ? M[N.sprite_colour] : M[N.object_colours + (M[N.object_trap + y] & 15)]);
    }
  };
  const points = high => { M[N.points_low] = 0; M[N.points_high] = high; P.add_score(); };
  // a thousand for a city, and nine more after the eighth, when the first comes again with random traps
  P.next_city = () => {
    M[N.saved_cell_x] = M[N.energy_refilling] = 0xFF; M[N.energy] = 0;
    points(0x10);
    st(N.current_level, (M[N.current_level] & 0x0E) + 2);
    if (M[N.current_level] < 0x10) return;
    M[N.random_traps] = M[N.deeper_level] = M[N.mission_message] = 0xFF; st(N.current_level, 0);
    points(0x90);
  };
  const SAVED = [['saved_column', 'scroll_column'], ['saved_row', 'scroll_row'], ['saved_fine_x', 'fine_scroll_x'], ['saved_fine_y', 'fine_scroll_y'], ['saved_x', 'monitor_x'],
    ['saved_x_high', 'monitor_x_high'], ['saved_y', 'monitor_y'], ['saved_cell_x', 'monitor_cell_x'], ['saved_cell_y', 'monitor_cell_y']];
  P.other_level = () => {                          // by lift; the next Monitor, too, starts from here
    st(N.current_level, M[N.current_level] ^ 1);
    for (const [to, from] of SAVED) M[N[to]] = M[N[from]];
  };
  P.restore_position = () => { for (const [from, to] of SAVED) st(N[to], M[N[from]]); };
  P.place_monitor = function* () {
    if (M[N.monitor_dying] & 0x80) {
      if (!(M[N.saved_cell_x] & 0x80)) { P.restore_position(); P.set_shot_origin(); return; }
    } else {
      P.clear_playfield();
      M[N.kept_fine_y] = M[N.fine_scroll_y];
      st(N.fine_scroll_y, 0); st(N.playfield_background, 0); st(N.playfield_colour_1, 0); st(N.playfield_colour_2, 0);
      yield* P.city_intro();
      P.clear_playfield();
      st(N.fine_scroll_y, M[N.kept_fine_y]);
    }
    P.start_position();
    P.city_sounds_and_walls();
    P.set_shot_origin();
  };
  P.city_sounds_and_walls = () => {
    const l = M[N.current_level], y = l << 4 & 255, from = M[N.city_characters_low + (l >> 1)] | M[N.city_characters_high + (l >> 1)] << 8;
    for (let i = 0; i < 16; i++) { M[N.sound_hum_1 + i] = M[N.city_hums + (y + i & 255)]; M[N.motion_hum_1 + i] = M[N.city_hums + (y + 16 + i & 255)]; }
    M[N.copy_from] = from; M[N.copy_from_high] = from >> 8;
    for (let i = 0x7F; i >= 0; i--) M[N.city_wall_characters + i] = M[from + i];
    // the first character that stops a shot: in the Void city they fly over more of the ground
    const w = l >= 0x0A && l < 0x0C ? 0xE3 : 0x80;
    M[N.shot_wall_char] = w; st(N.shot_stops_at, w);
  };
  P.set_shot_origin = () => { st(N.shot_origin_x, (P.half(N.monitor_x_high, N.monitor_x) >> 2) - 3); st(N.shot_origin_y, (M[N.monitor_y] >> 3) - 7); };
  P.start_position = () => {
    const y = N.start_positions + (M[N.current_level] << 2);
    [N.scroll_column, N.scroll_row, N.fine_scroll_x, N.fine_scroll_y, N.monitor_x, N.monitor_x_high, N.monitor_y].forEach((a, i) => st(a, M[y + i]));
    st(N.monitor_cell_x, H(8) >> 2); st(N.monitor_cell_y, H(9) >> 2);
  };

  // --- "prepare to enter", or "mission complete", over the picture of the complex, until fire
  P.city_intro = function* () {
    yield* P.at(0xB026);
    for (let y = 0; y < 256; y++) M[N.playfield_characters_2 + y] = M[N.intro_letters + y];
    const line = (to, from, n) => { for (let y = 0; y < n; y++) { M[to + y] = M[from + y]; P.wr(to + 0x6800 + y, 0); } };
    if (M[N.mission_message] & 0x80) {
      M[N.mission_message] = 0;
      P.start_music(3); st(N.intro_music_on, 0xFF);
      line(0x70FC, N.text_mission_complete, 16); line(0x714C, N.text_the_deeper_level, 16);
      line(0x719C, N.text_complexes_have, 16); line(0x71EC, N.text_been_activated, 16);
    } else {
      P.start_music(2); st(N.intro_music_on, 0xFF);
      line(0x70FC, N.text_prepare, 16); line(0x71EE, N.text_city_complex, 12); line(0x7178, N.city_names + ((M[N.current_level] & 0x0E) << 2), 8);
    }
    for (let y = 0; y < 256; y++) M[0x728D + y] = M[N.intro_picture + y];
    for (let y = 0x26; y >= 0; y--) M[0x738D + y] = M[N.intro_picture_end + y];
    yield* P.bars_and_fire();
    st(N.intro_music_on, 0); st(N.music_playing, 0);
    P.silence_sound(); st(N.effect_request_1, 0x19); st(N.effect_request_2, 0x1A);
    for (let y = 0; y < 256; y++) M[N.playfield_characters_2 + y] = M[N.playfield_letters_copy + y];
    for (let y = 15; y >= 0; y--) for (const a of [0xD8FC, 0xD94C, 0xD978, 0xD99C, 0xD9EC, 0xD9EE]) P.wr(a + y, 8);
  };
  // the main program follows the beam here: a background colour a line, from line $5F
  P.bars_and_fire = function* () {
    const line = () => io.vicRead(0x12);
    do {
      while (line() >= 0x48) yield* P.turn();
      let x = 0x39, a = 3, v = 0x5E;
      for (;;) {
        while (v >= line()) yield* P.turn();
        P.tick(9); io.vicWrite(0x21, a);
        if (--x < 0) break;
        v++; a = M[N.intro_bars + x];
      }
      yield* P.at(0xB0B0);
      io.vicWrite(0x21, H(0x1C)); io.vicWrite(0x22, H(0x1D)); io.vicWrite(0x23, H(0x1E));
    } while (io.ciaRead(0) & 0x10);
    yield* P.at(0xB0CA);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
