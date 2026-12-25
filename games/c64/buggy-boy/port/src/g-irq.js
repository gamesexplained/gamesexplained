// The interrupts ($0C91-$0CC3, $10E3-$14DF): one on the title, and four in a race, each setting the
// line and the address of the next. The first of the four, at the top of the frame, runs the game.
(function (root) {
'use strict';
const N = root.BuggyNames;
root.BuggyGroups.irq = function (P) {
  const M = P.M, io = P.io, t = P.tick;
  // a load and a store to the video chip, n cycles, the write on the last
  const vic = (r, v, n = 6) => { t(n); io.vicWrite(r, v & 255); };
  const vector = a => { t(12); P.setWord(0xFFFE, a); };
  const enter = () => t(34);
  P.IRQS = { 0x0C91: 'title_irq', 0x11C5: 'irq_top_of_frame', 0x134C: 'irq_horizon', 0x141A: 'irq_lower_sprites', 0x10E3: 'irq_ground_stripes' };

  P.title_irq = () => {
    t(28);
    P.ack_raster_irq(1);
    t(9);
    if (io.vicRead(0x12) < 0xA0) { vic(0x21, 0x0C, 8); vic(0x12, 0xA0); }
    else { vic(0x21, M[N.title_lower_colour], 11); t(12); P.update_tune(); vic(0x12, 0); }
    P.irq_return();
  };
  P.ack_raster_irq = a => { t(10); io.vicWrite(0x19, a); };
  P.irq_return = () => t(25);
  P.irq_entry_hook = () => {};

  // line 0: the keys, then the game's own frame
  P.irq_top_of_frame = () => {
    enter();
    vic(0x21, M[N.sky_colour], 8); vic(0x22, 0); vic(0x23, 1); vic(0x11, 0x1B); vic(0x18, 0x1A);
    t(8); M[N.sprite_collisions] = io.vicRead(0x1E);
    M[N.keyboard_mask] = 0;
    t(10); io.ciaWrite(0, 0);
    const go = P.frame_keys();
    io.ciaWrite(0, 0x7F);
    if (go) P.run_frame_logic();
    P.end_frame_logic();
  };
  // the keyboard with every row selected, so a key is known by its column; true when the game runs
  P.frame_keys = () => {
    t(30);
    const S = N.pause_state;
    if (M[N.lights_left]) return true;
    const k = M[N.keyboard_column_read] = io.ciaRead(1);
    if (!M[S]) {
      if (k === 0xFD) { M[N.time_left] = M[N.shown_speed] = 0; return false; }
      if (k !== 0x7F) return true;
      M[S]++;
      P.sound_reset();
      M[N.speed_before_pause] = M[N.road_speed]; M[N.road_speed] = 0;
      return false;
    }
    if (M[S] === 1) { if (k === 0xFF) M[S]++; return false; }
    if (M[S] === 2) {
      if (k !== 0x7F) return false;
      M[N.road_speed] = M[N.speed_before_pause];
      M[S] = 0xE0;                                 // and counts up to 0, deaf to the keys
      P.engine_start_sound();
      return true;
    }
    M[S]++;
    return true;
  };
  P.run_frame_logic = () => {
    P.roadside_objects_frame();
    if (M[N.moving_frames]) M[N.moving_frames]--;
    for (const name of ['horizon_scroll_rate', 'count_down_clock', 'update_speedometer', 'cycle_flag_shapes', 'show_taken_flags', 'update_panel_time',
      'read_bend_stream', 'update_buggy', 'update_tune', 'update_effect', 'engine_sound', 'start_lights', 'flash_goal_message']) P[name]();
  };
  P.end_frame_logic = () => {
    if (M[N.upper_sprites_on] || M[N.start_banner_timer]) {
      t(12);
      for (let x = 5; x >= 0; x--) {
        vic(2 * x, M[N.panel_sprite_x + x], 9); vic(2 * x + 1, M[N.panel_sprite_y + x], 9);
        t(9); M[0x47F8 + x] = M[N.panel_sprite_shape + x];
        vic(0x27 + x, M[N.panel_sprite_colour + x], 9);
        t(9);
      }
      vic(0x0C, M[N.race_sprite_x_6], 8); vic(0x0D, M[N.race_sprite_y_6], 8); vic(0x0E, M[N.race_sprite_x_7], 8); vic(0x0F, M[N.race_sprite_y_7], 8);
      vic(0x1D, M[N.upper_expand_x], 8); vic(0x17, M[N.upper_expand_y], 8); vic(0x10, M[N.upper_x_high], 8); vic(0x15, M[N.upper_enable], 8);
    } else { t(18); P.place_sprites_lower(); }
    vector(0x134C);
    vic(0x12, 0x7B); vic(0x19, 1);
    t(7);
    if (!M[N.time_left]) {
      M[N.target_speed] = 0;
      if (!M[N.shown_speed]) { P.sound_reset(); P.over = true; return; }
    }
    P.irq_return();
  };
  P.place_sprites_lower = () => {
    t(4);
    for (let x = 7; x >= 0; x--) {
      vic(2 * x, M[N.race_sprite_x + x], 9); vic(2 * x + 1, M[N.race_sprite_y + x], 9);
      t(9); M[0x47F8 + x] = M[N.race_sprite_shape + x];
      vic(0x27 + x, M[N.race_sprite_colour + x], 9);
      t(9);
    }
    vic(0x1D, M[N.lower_expand_x], 8); vic(0x17, M[N.lower_expand_y], 8); vic(0x10, M[N.lower_x_high], 8);
    t(6);
  };

  // line 123: the hills, three rows of characters that turn round as they scroll
  P.irq_horizon = () => {
    enter();
    vic(0x21, M[N.course_colours + 15 + M[N.course]], 12); vic(0x22, 0x0B); vic(0x23, 0x0C); vic(0x11, 0x13);
    t(20);
    if (M[N.road_speed] && !M[N.tunnel_out_stage] && !M[N.tunnel_in_stage] && !M[N.horizon_still]) {
      const F = N.horizon_fine_scroll, by = M[N.horizon_scroll_speed];
      M[F] += by;
      if (!(by & 0x80)) { if (M[F] >= 0x18) { M[F] -= 8; turnHills(true); } } else if (M[F] < 0x10) { M[F] += 8; turnHills(false); }
    }
    vic(0x16, M[N.horizon_fine_scroll], 7);
    vector(0x141A);
    vic(0x12, M[N.lower_split_line], 8); vic(0x19, 1);
    P.irq_return();
  };
  // Each row moves a character, then the cell left free takes the one at the other end: after the
  // move, so it is the wrong one, a character is lost and its neighbour is there twice
  const turnHills = right => {
    for (const row of [0x4608, 0x4630, 0x4658]) {
      if (right) { M.copyWithin(row + 1, row, row + 39); M[row] = M[row + 39]; }
      else { M.copyWithin(row, row + 1, row + 40); M[row + 39] = M[row]; }
    }
    t(1380);
  };

  P.irq_lower_sprites = () => {
    enter();
    t(10);
    if (M[N.upper_sprites_on] || M[N.start_banner_timer]) { t(6); P.place_sprites_lower(); }
    vector(0x10E3);
    t(4); vic(0x12, M[N.band_lines], 4); M[N.band_line] = M[N.band_lines]; t(3);
    vic(0x19, 1); vic(0x15, M[N.lower_enable], 8);
    P.irq_return();
  };

  // the bands of the kerbs, thirteen lines down the ground; after the last, the buggy moves on
  P.irq_ground_stripes = () => {
    enter();
    const x = M[N.band_index];
    t(13);
    if (M[N.band_line] !== M[N.band_lines + x]) return P.irq_return();
    vic(0x11, 0x3B); vic(0x16, 0x10); vic(0x21, M[N.band_colours + x], 8);
    if (x + 1 !== 0x0D) {
      M[N.band_index] = x + 1;
      vic(0x12, M[N.band_lines + 1 + x], 18); M[N.band_line] = M[N.band_lines + 1 + x];
      vic(0x19, 1, 9); t(3);
      return P.irq_return();
    }
    vic(0x12, 0, 12);
    M[N.band_index] = 0;
    if (M[N.upper_sprites_frames]) { M[N.upper_sprites_frames]--; M[N.upper_sprites_on]++; }
    vector(0x11C5);
    vic(0x19, 1);
    if (!M[N.pause_state] || M[N.pause_state] >= 3) P.advance_buggy();
    P.irq_return();
  };
  P.advance_buggy = () => {
    t(30);
    P.speed_and_gears();
    const v = M[N.step_counter] - M[N.road_speed];
    M[N.step_counter] = v;
    if (v >= 0) return;
    t(330);
    M[N.step_counter] = v + 0x20;                  // a step along the road
    if (!P.inc(N.distance_lo)) M[N.distance_hi]++;
    M[N.moving_frames]++;
    if (P.inc(N.steps_in_unit) === M[N.course_step_length + M[N.course]]) { M[N.steps_in_unit] = 0; M[N.map_units_to_move]++; }
    M[N.band_step] += 0x0D;
    if (M[N.band_step] === 0x41) {                 // after five sets of lines, the two colours change over
      M[N.band_step] = 0;
      const a = M[N.band_colour_b], b = M[N.panel_colour_pair];
      M[N.panel_colour_pair] = a; M[N.band_colour_b] = b;
      for (let x = 0; x < 14; x += 2) { M[N.band_colours + x] = a; M[N.band_colours + 1 + x] = b; }
      M[N.score_tens_to_add]++;
    }
    for (let y = 0; y < 0x0D; y++) M[N.band_lines + y] = M[N.band_line_sets + M[N.band_step] + y];
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
