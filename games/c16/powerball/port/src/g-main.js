// The main program: the start, the stages of a game (a new game, a level's start, the main loop,
// a lost ball, the game over and the continue), and the routines the main loop calls once a
// frame: the timer, the ball's bounce, the platforms, the falling drop, the missile, the meanie,
// the chalice and the score.
(function (root) {
'use strict';
(root.PowerGroups = root.PowerGroups || {}).main = function (P) {
const M = P.M, io = P.io, Z = P.Z, T = P.T, POLL = P.POLL;
const ind = P.ind, rd = P.rd, wr = P.wr, B = a => P.irqByte(a);

// The program: start_game, then each stage the last one names.
P.program = function* () {
  let next = yield* P.start_game();
  for (;;) next = yield* P[next]();
};

// The start (start_game, $1677), as the loader's JSR $1677 enters it.
P.start_game = function* () {
  M[Z.freeze_request] = 0; M[Z.start_request] = 0; M[Z.voice1_effect] = 0; M[Z.voice2_effect] = 0;
  M[Z.scroll_request] = 0; M[Z.fine_scroll] = 0;
  M[Z.play_state] = 0x80;
  yield { cp: 0x1689 }; P.init_game_video();
  yield { cp: 0x168C }; P.fill_play_colours();
  return 'new_game';
};
P.init_game_video = function () { P.init_video_and_irq(); M[Z.cheat_on] = 0; };
P.init_video_and_irq = function () {
  io.sei();
  M[Z.fine_scroll] = 0;
  io.write(0xFF12, 0xC0);
  io.write(0xFF13, 0x19);
  io.write(0xFF19, 0x80);
  io.write(0xFF0A, 0x02);
  M[T.vector] = 0x44; M[T.vector + 1] = 0x12;
  io.cli();
};
P.fill_play_colours = function () {
  for (let x = 0; x < 0x100; x++) for (let p = 0; p < 4; p++) M[T.play_colours + 0x100 * p + x] = 0x3E;
};

// A new game (new_game, $2E3E), which runs on into start_level.
P.new_game = function* () {
  M[Z.freeze_request] = 0x80;
  yield { cp: 0x2E42 }; P.start_map_at_level_1();
  yield { cp: 0x2E45 }; P.clear_play_screen();
  yield { cp: 0x2E48 }; P.reset_score_and_lives();
  yield { cp: 0x2E4B }; P.reset_tile_reader();
  return 'start_level';
};
// A level's start (start_level, $2E4E), which runs on into resume_play and the main loop.
P.start_level = function* () {
  yield { cp: 0x2E4E }; yield* P.scroll_in_screen();
  M[Z.chalice_taken] = 0;
  M[Z.death_flag] = 0;
  M[Z.chalice_flag] = 0;
  yield { cp: 0x2E5B }; P.clear_objects_add_time();
  yield { cp: 0x2E5E }; yield* P.start_ball_for_level();
  return 'resume_play';
};
P.resume_play = function* () {
  M[Z.voice1_effect] = 0x82;
  return yield* P.main_loop();
};

// The main loop (main_loop, $2E65), once a frame, after the interrupt has moved the ball.
P.main_loop = function* () {
  for (;;) {
    yield { cp: 0x2E65 }; yield* P.pause_and_clear_edges();
    yield { cp: 0x2E68 };
    if (B(Z.key_esc)) return 'new_game';
    while (!B(Z.frame_flag)) yield POLL;
    M[Z.frame_flag] = 0;
    yield { cp: 0x2E74 }; P.tick_timer();
    yield { cp: 0x2E77 }; P.bounce_ball();
    yield { cp: 0x2E7A }; P.move_platforms();
    yield { cp: 0x2E7D }; P.move_faller();
    yield { cp: 0x2E80 }; P.move_missile();
    yield { cp: 0x2E83 }; P.move_meanie_if_any();
    yield { cp: 0x2E86 }; P.check_map_end();
    yield { cp: 0x2E89 }; P.check_chalice();
    yield { cp: 0x2E8C }; P.cheat_and_score_tick();
    if (B(Z.death_flag) & 0x80) return 'ball_lost';
    if (B(Z.level_cols) < 0xF3) continue;
    M[Z.freeze_request] = 0x80;
    yield { cp: 0x2E9D }; yield* P.level_bonus();
    return 'start_level';
  }
};

// A lost ball (ball_lost, $2EA3).
P.ball_lost = function* () {
  yield { cp: 0x2EA3 };
  if ((yield* P.lose_ball()).n) return 'game_over';
  M[Z.freeze_request] = 0x80;
  return 'restart_ball';
};
// The ball's restart (restart_ball, $2EAC) and the search for a place to land it
// (find_landing_place, $2EB6), then resume_play.
P.restart_ball = function* () {
  M[Z.death_flag] = 0;
  M[Z.chalice_flag] = 0;
  yield { cp: 0x2EB2 }; yield* P.prepare_landing_search();
  M[Z.landing_ptr + 1] = 0x0E;
  M[Z.ball_col] = 0x06;
  search: for (;;) {
    let ok = true;
    for (let y = 2; y >= 0; y--) if (!P.is_space_over_floor({ a: rd(ind(Z.landing_ptr, y)), y }).z) { ok = false; break; }
    if (ok) break;
    M[Z.ball_col] = (M[Z.ball_col] + 1) & 0xFF;
    M[Z.landing_ptr] = (M[Z.landing_ptr] + 1) & 0xFF;
    if (M[Z.ball_col] >= 0x23) {                         // landing_place_fallback
      M[Z.ball_col] = (io.read(0xFF00) & 0x0F) | 0x01;
      break search;
    }
  }
  P.clear_gravity();
  yield* P.restart_ball_with_time();
  return 'resume_play';
};
P.is_space_over_floor = function (r) {
  if (r.a !== 0x20) return { z: false };
  return { z: rd(ind(Z.landing_ptr, (r.y + 0x28) & 0xFF)) === 0x55 };
};
P.prepare_landing_search = function* () {
  M[Z.landing_ptr] = 0xAE;
  while (B(Z.freeze_request)) yield POLL;
};
P.clear_gravity = function () { M[Z.fall_gravity] = 0; };
P.restart_ball_with_time = function* () { yield* P.reset_ball(); P.refill_timer(); };
P.refill_timer = function () { P.clear_timer(); P.add_full_time(); };

// The game over (game_over, $2F2D): fire starts a new game, the stick down continues.
P.game_over = function* () {
  M[Z.freeze_request] = 0x80;
  while (B(Z.freeze_request)) yield POLL;
  yield { cp: 0x2F35 }; yield* P.shift_map_one_char();
  for (;;) {
    if (B(Z.joy_fire)) return 'new_game';
    if (B(Z.joy_dy)) return 'continue_game';
    while (!B(Z.frame_flag)) yield POLL;
    M[Z.frame_flag] = 0;
    yield { cp: 0x2F4E };
    const y = P.check_cheat_keys().y;
    for (let x = 0; x < 7; x++) M[T.game_over_block_char + x] = M[T.game_over_block_char + 1 + x];
    M[T.game_over_block_char + 7] = y;
  }
};
P.continue_game = function* () {
  yield { cp: 0x2F6B }; P.reset_for_continue();
  return 'restart_ball';
};
P.reset_for_continue = function () {
  P.reset_score_and_lives();
  for (let x = 0; x < 0x100; x++) { M[0x0D18 + x] = M[T.saved_play_area + x]; M[0x0E18 + x] = M[T.play_colours + x]; }
};
P.shift_map_one_char = function* () {
  M[Z.scroll_request] = 0xF8;
  while (B(Z.scroll_request)) yield POLL;
  yield { cp: 0x3F90 }; yield* P.save_play_area_show_game_over();
};
P.save_play_area_show_game_over = function* () {
  for (let x = 0; x < 0x100; x++) { M[T.saved_play_area + x] = M[0x0D18 + x]; M[T.play_colours + x] = M[0x0E18 + x]; }
  while (B(Z.joy_fire)) yield POLL;
  P.clear_play_screen();
  P.draw_game_over();
};
P.check_cheat_keys = function () {
  io.sei();
  io.write(0xFD30, 0xD1);
  io.write(0xFF08, 0xD1);
  const v = io.read(0xFF08);
  io.cli();
  if (v === 0xB8) P.turn_cheat_on();
  return { y: M[T.game_over_block_char] };
};
P.turn_cheat_on = function () { M[Z.cheat_on] = 0x01; io.write(0xFF19, 0xA2); };
P.draw_game_over = function () {
  for (let x = 0xC1; x > 0; x--) { const a = M[T.game_over_letters + x]; if (!(a & 0x80)) M[0x0DBA + x] = a; }
};

// The screen, the map and the objects at a game's and a level's start.
P.start_map_at_level_1 = function () {
  M[Z.events_ptr] = M[T.map_start + 1];
  M[Z.events_ptr + 1] = M[T.map_start + 5];
  M[T.map_read_ptr] = M[T.map_start + 9];
  M[T.map_read_ptr + 1] = M[T.map_start + 14];
};
P.clear_play_screen = function () {
  for (let x = 0; x < 0x100; x++) for (let p = 0; p < 4; p++) M[T.play_screen + 0x100 * p + x] = 0x20;
  for (let x = 0x27; x >= 0; x--) { M[0x0D18 + x] = 0x55; M[0x0ED0 + x] = 0x55; }
};
P.reset_tile_reader = function () {
  M[Z.tile_byte_index] = 0x09;
  for (const a of T.band_tile) { M[a] = 0xBD; M[a + 1] = 0x11; }
};
P.scroll_in_screen = function* () {
  M[Z.level_cols] = 0;
  for (;;) {
    if (B(Z.frame_flag)) { M[Z.frame_flag] = 0; M[Z.scroll_request] = 0xF8; }
    if (B(Z.level_cols) >= 0x28) return;
    yield POLL;
  }
};
P.clear_objects_add_time = function () { P.clear_objects(); P.add_full_time(); };
P.clear_objects = function () {
  M[Z.riser_on] = 0; M[Z.sinker_on] = 0; M[Z.faller_on] = 0; M[Z.missile_on] = 0; M[Z.meanie_on] = 0;
};
P.add_full_time = function () { P.add_to_timer({ a: M[T.full_time] }); };
P.start_ball_for_level = function* () {
  yield* P.reset_ball_for_level();
  M[Z.ball_dy] = 0;
  M[Z.voice2_effect] = 0x81;
  while (B(Z.voice2_effect)) yield POLL;
  M[Z.ball_dy] = 0x04;
};
P.reset_ball_for_level = function* () {
  M[Z.fall_gravity] = 0;
  M[Z.ball_col] = 0x02;
  yield* P.reset_ball();
};
P.reset_ball = function* () {
  M[Z.ball_row] = 0x0B;
  M[Z.scroll_request] = 0;
  M[Z.ball_x_shift] = 0; M[Z.ball_y_shift] = 0; M[Z.ball_dx] = 0;
  M[Z.ball_dy] = 0x02;
  for (let x = 0x47; x >= 0; x--) M[T.ball_shape + x] = M[T.ball_bitmap + x];
  yield* P.start_play();
};
P.start_play = function* () {
  M[Z.start_request] = 0x80;
  while (B(Z.start_request)) yield POLL;
};

// SPACE pauses until fire (check_pause, $2C2E), and the hidden rows are cleared.
P.pause_and_clear_edges = function* () {
  yield* P.check_pause();
  for (let x = 0x27; x >= 0; x--) for (const a of [0x0CA0, 0x0CC8, 0x0CF0, 0x0EF8, 0x0F20]) M[a + x] = 0x20;
};
P.check_pause = function* () {
  if (!B(Z.key_space)) return;
  M[Z.freeze_request] = 0x80;
  while (!B(Z.joy_fire)) yield POLL;
  M[Z.start_request] = 0x80;
};

// The timer (tick_timer, $2C80): a unit every 48 frames, the ball lost at 000, a noise each unit
// below 10 and every tenth unit.
P.tick_timer = function () {
  M[Z.timer_frames] = (M[Z.timer_frames] - 1) & 0xFF;
  if (M[Z.timer_frames]) return;
  M[Z.timer_frames] = 0x30;
  const r = P.count_timer_down();
  if (r.a & 0x80) { M[Z.death_flag] = r.a; return; }
  if (M[T.timer_tens] === 0x30 && M[T.timer_tens] < 0x35) {
    if (B(Z.voice2_effect)) return;
    M[Z.noise_step] = 0x02;
    M[Z.voice2_effect] = 0x82;
    return;
  }
  if (B(Z.voice2_effect)) return;
  if (M[T.timer_units] !== 0x30) return;
  M[Z.noise_step] = 0xBD;
  M[Z.voice2_effect] = 0x82;
};
P.count_timer_down = function () {
  for (let x = 2; x >= 0; x--) {
    if (M[T.timer_digits + x] !== 0x30) { M[T.timer_digits + x]--; return { a: 0 }; }
    M[T.timer_digits + x] = 0x39;
  }
  return P.clear_timer();
};
P.clear_timer = function () {
  for (let x = 2; x >= 0; x--) M[T.timer_digits + x] = 0x30;
  return { a: 0x80 };
};
P.add_to_timer = function (r) {
  M[Z.repeat_count] = r.a;
  for (;;) {
    let x = 2;
    for (;;) {
      if (M[T.timer_digits + x] !== 0x39) { M[T.timer_digits + x]++; break; }
      M[T.timer_digits + x] = 0x30;
      if (--x < 0) return;
    }
    M[Z.repeat_count] = (M[Z.repeat_count] - 1) & 0xFF;
    if (!M[Z.repeat_count]) return;
  }
};

// The score and the spare balls.
P.add_one_point = function () {
  for (let x = 9; x >= 0; x--) {
    if (M[T.score_digits + x] !== 0x39) { M[T.score_digits + x]++; return; }
    M[T.score_digits + x] = 0x30;
  }
};
P.add_points = function (r) {
  M[Z.repeat_count] = r.a;
  do { P.add_one_point(); M[Z.repeat_count] = (M[Z.repeat_count] - 1) & 0xFF; } while (M[Z.repeat_count]);
};
P.add_life_icon = function () {
  if (M[Z.lives] === 0x04) return;
  M[Z.lives] = (M[Z.lives] + 1) & 0xFF;
  const y = (M[Z.lives] << 1) & 0xFF;
  M[T.life_icons_top + y] = 0x28; M[T.life_icons_top + 1 + y] = 0x29;
  M[T.life_icons_bottom + y] = 0x2A; M[T.life_icons_bottom + 1 + y] = 0x2B;
};
// A spare ball taken (lose_life, $21AD): n set when there was none. With Plus/4 World's RTS poked
// in at its start it takes none, and n is as lose_ball left it, clear.
P.lose_life = function () {
  if (M[T.lose_life] === 0x60) return { n: false };
  if (M[Z.lives] === 0) return { a: 0x80, n: true };
  const y = (M[Z.lives] << 1) & 0xFF;
  M[T.life_icons_top + y] = 0x20; M[T.life_icons_top + 1 + y] = 0x20;
  M[T.life_icons_bottom + y] = 0x20; M[T.life_icons_bottom + 1 + y] = 0x20;
  M[Z.lives] = (M[Z.lives] - 1) & 0xFF;
  return { n: (M[Z.lives] & 0x80) !== 0 };
};
P.reset_score_and_lives = function () {
  P.clear_timer();
  M[Z.lives] = 0; P.add_life_icon();
  M[Z.lives] = 1; P.add_life_icon(); P.add_life_icon(); P.add_life_icon();
  for (let x = 9; x >= 0; x--) M[T.score_digits + x] = 0x30;
};
P.score_tick = function () {
  M[Z.score_frames] = (M[Z.score_frames] - 1) & 0xFF;
  if (M[Z.score_frames]) return;
  M[Z.score_frames] = 0x05;
  P.add_one_point();
};
P.cheat_and_score_tick = function () {
  if (M[Z.cheat_on]) M[Z.death_flag] = 0;
  P.score_tick();
};
P.check_chalice = function () {
  if (!M[Z.chalice_flag]) return;
  M[Z.chalice_flag] = 0;
  P.take_chalice();
};
P.take_chalice = function () {
  if (M[Z.chalice_taken]) return;
  M[Z.chalice_taken]++;
  M[Z.voice2_effect] = 0x81;
  for (let k = 0; k < 4; k++) P.add_points({ a: 0xFA });
};
// Meant to start the map again at level 1 (check_map_end, $2CC1); it reads $1112 and $1111.
P.check_map_end = function () {
  if (M[T.map_read_ptr] !== 0x3F) return;
  if (M[T.map_read_ptr - 1] < 0xF0) return;
  P.start_map_at_level_1();
};

// A lost ball shown (lose_ball, $2CD3): the explosion, two noises, 104 frames, a spare ball taken.
P.lose_ball = function* () {
  M[Z.ball_dy] = 0; M[Z.ball_dx] = 0;
  for (let x = 0x47; x >= 0; x--) M[T.ball_shape + x] = M[T.explosion_gfx + x];
  yield* P.play_noise_and_wait({ a: 0x80 });
  yield* P.play_noise_and_wait({ a: 0x30 });
  for (let y = 0x68; y > 0; y--) {
    while (!B(Z.top_split_flag)) yield POLL;
    M[Z.top_split_flag] = 0;
  }
  return P.lose_life();
};
P.play_noise_and_wait = function* (r) {
  M[Z.noise_step] = r.a;
  M[Z.voice2_effect] = 0x82;
  while (B(Z.voice2_effect)) yield POLL;
};
// The end of a level (level_bonus, $2DD1): four beeps, then the timer counted into the score.
P.level_bonus = function* () {
  for (let x = 3; x >= 0; x--) {
    M[Z.voice1_pitch] = 0xC4;
    M[Z.voice1_effect] = 0x82;
    while (B(Z.voice1_effect)) yield POLL;
  }
  for (;;) {
    if (!B(Z.voice1_effect)) { M[Z.voice1_pitch] = 0x7F; M[Z.voice1_effect] = 0x82; }
    while (!B(Z.top_split_flag)) yield POLL;
    M[Z.top_split_flag] = 0;
    if (P.count_timer_down().a & 0x80) break;
    P.add_points({ a: 0x0A });
  }
  for (let x = 0x60; x > 0; x--) {
    while (!B(Z.top_split_flag)) yield POLL;
    M[Z.top_split_flag] = 0;
  }
};

// The ball's collision and bounce (bounce_ball, $1692).
P.bounce_ball = function () {
  const y0 = (M[Z.ball_row] - 1) & 0xFF, x0 = (M[Z.ball_col] - 1) & 0xFF;
  const s = x0 + M[T.row_addr_lo + y0];
  M[Z.ball_screen_ptr] = s & 0xFF;
  M[Z.ball_screen_ptr + 1] = (M[T.row_addr_hi + y0] + (s >> 8)) & 0xFF;
  const t = (M[Z.ball_y_shift] + M[Z.ball_dy]) & 0xFF;
  if (t & 0x08) {
    if (t & 0x80) { P.bounce_off_ceiling(); return; }
    for (let y = 0xA1; y < 0xA4; y++) {
      const a = P.classify_char({ a: rd(ind(Z.ball_screen_ptr, y)) }).a;
      if (a & 0x80) return;
      if (a) { P.bounce_off_floor(); return; }
    }
  }
  P.bounce_off_walls();
};
P.bounce_off_floor = function () {
  M[Z.fall_gravity] = 0;
  M[Z.gravity_tick] = 0;
  M[Z.voice1_effect] = 0x81;
  let a;
  if (B(Z.joy_fire)) {
    if (M[Z.big_bounce]) a = 0xFB;
    else { M[Z.big_bounce] = (M[Z.big_bounce] + 1) & 0xFF; a = 0xFD; }
  } else { M[Z.big_bounce] = 0; a = 0xFE; }
  M[Z.ball_dy] = a;
  M[Z.ball_dx] = B(Z.joy_dx);
  P.bounce_off_walls();
};
P.bounce_off_ceiling = function () {
  for (let y = 1; y < 4; y++) {
    const a = P.classify_char({ a: rd(ind(Z.ball_screen_ptr, y)) }).a;
    if (a & 0x80) return;
    if (a) { M[Z.ball_dy] = P.negate_a({ a: M[Z.ball_dy] }).a; break; }
  }
  P.bounce_off_walls();
};
P.bounce_off_walls = function () {
  const s = (M[Z.ball_x_shift] + M[Z.ball_dx]) & 0xFF;
  if (s & 0x80 || s >= 0x05) {
    const cells = s & 0x80 ? T.left_side_cells : T.right_side_cells;
    for (let x = 2; x >= 0; x--) {
      const a = P.classify_char({ a: rd(ind(Z.ball_screen_ptr, M[cells + x])) }).a;
      if (a & 0x80) return;
      if (a) { M[Z.ball_dx] = P.negate_a({ a: M[Z.ball_dx] }).a; break; }
    }
  }
  P.apply_gravity();
};
P.apply_gravity = function () {
  let a = P.add_gravity_now({ a: M[Z.ball_dy] }).a;
  if (a & 0x80) { if (a < 0xF9) a = 0xF9; } else if (a >= 0x06) a = 0x05;
  M[Z.ball_dy] = a;
  M[Z.fall_gravity] = P.step_gravity({ a: M[Z.fall_gravity] }).a;
  if (M[Z.ball_row] >= 0x0E) P.fall_out_of_screen();
};
P.classify_char = function (r) {
  const a = r.a;
  if (a < 0x50 || a >= 0x84) return { a: 0 };
  if (a < 0x61) return { a: 0x20 };
  if (a < 0x6A) { M[Z.chalice_flag] = 0x80; return { a: 0 }; }
  M[Z.death_flag] = 0x80;
  return { a: 0x80 };
};
P.negate_a = function (r) { return { a: ((r.a ^ 0xFF) + 1) & 0xFF }; };
P.step_gravity = function (r) {
  let x = r.a;
  M[Z.gravity_tick] = (M[Z.gravity_tick] + 1) & 0xFF;
  if (M[Z.gravity_tick] >= 0x06) { M[Z.gravity_tick] = 0; x = (x + 1) & 0xFF; }
  return { a: x };
};
P.add_gravity_now = function (r) {
  return { a: M[Z.gravity_tick] ? r.a : (r.a + M[Z.fall_gravity]) & 0xFF };
};
P.fall_out_of_screen = function () {
  if (M[Z.cheat_on]) { P.cheat_bounce_up(); return; }
  M[Z.death_flag] = 0x80;
};
P.cheat_bounce_up = function () {
  M[Z.ball_dy] = 0xFB;
  M[Z.fall_gravity] = 0;
  M[Z.ball_dx] = B(Z.joy_dx);
};
};
})(typeof window !== 'undefined' ? window : globalThis);
