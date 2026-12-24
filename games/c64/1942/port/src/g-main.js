// The program from the loader's hand-over: the start-up, the title's round, a game ($0A53-$0CB3,
// $1442-$16E5) and what its parts share: the score, the panel, the counts.
(function (root) {
'use strict';
const N = root.Play1942Names;
root.Play1942Groups.main = function (P) {
  const M = P.M, r = P.r, w = P.w, vic = P.vic;
  const SCORE = 0x4452, HIGH = 0x446E, LIVES = 0x445D, ROLLS = 0x4465;   // on the panel, in screen memory

  // --- small things
  P.silence_voices = function* () {
    w(N.sfx_request, 0); w(N.sfx_playing, 0);
    P.io.sidWrite(4, 0); P.io.sidWrite(11, 0); P.io.sidWrite(18, 0);
    yield* P.wait_x(10);
  };
  // the delay loop: x times x turns of eight cycles, paid by the page's clock as own
  P.wait_x = function* (x) { M[N.scratch_a] = M[N.scratch_b] = 0; yield { cp: 0x0AC2, own: 8 + x * (10 + 8 * x) }; };
  P.screen_on = function* () { yield { cp: 0x0AA4 }; vic(0x11, P.io.vicRead(0x11) | 0x10); };
  P.screen_off = function* () { yield { cp: 0x0AAD }; vic(0x11, P.io.vicRead(0x11) & 0xEF); };
  P.fill_play_area = (x, y) => {
    M[N.fill_or_argument] = x;
    for (let i = 0; i < 256; i++) for (const a of [0x478, 0x500, 0x600, 0x700]) { M[0x4000 + a + i] = x; P.io.colourWrite(a - 0x400 + i & 0x3FF, y); }
  };
  P.idle_interrupts = () => {
    P.sei();
    w(0xFFFE, 0x01); w(0xFFFF, 0x0B);
    P.io.ciaWrite(14, 1); vic(0x1A, 0xF0);
    P.cli();
  };
  P.draw_panel = () => { for (let x = 0x77; x >= 0; x--) { w(0x4400 + x, M[N.panel_text + x]); P.io.colourWrite(x, M[N.panel_colours + x]); } };
  const charset = from => {
    M.copyWithin(0x4800, from, from + 0x800);
    P.setWord(N.scratch_a, from + 0x800); P.setWord(N.copy_target_low, 0x5000);
  };
  P.load_landscape_charset = () => charset(N.landscape_charset);
  P.load_title_charset = () => charset(N.title_charset);
  // what a cheat may have changed: the lives and the collision test, and the first stage
  P.restore_patched_code = () => {
    M[N.starting_lives_operand] = 2;
    M[N.collision_read_low] = 0x1E; M[N.collision_read_high] = 0xD0;
    M[N.start_stage_operand] = M[N.start_stage_operand_source];
  };

  // --- the program
  // where: the page's jumps, to the title (RESTORE) or straight to a game
  P.main = function* () {
    let go = 'start';
    for (;;) {
      try {
        if (go === 'start') P.start_up();
        for (;;) {
          if (go !== 'game') yield* P.attract_loop();
          go = 'title';
          yield* P.new_game();
          yield* P.game_loop();
        }
      } catch (e) { if (!P.isJump(e)) throw e; go = e.go; }
    }
  };
  P.start_up = () => {
    P.sei();
    P.cpuPort = 0x35;
    P.setWord(N.hardware_vectors, N.nmi_restore); w(0xFFFE, 0x01); w(0xFFFF, 0x0B);
    P.cli();
    M[N.pause_unlocked] = M[N.stage_select_unlocked] = 0;
    P.setWord(N.nmi_vector, N.attract_loop);
    P.io.cia2Write(0, 0x96);
    M[N.kernal_screen_page] = 0x44; M[N.demo_number] = 0;
    P.fill_play_area(0x20, 8);
    P.build_row_table(); P.build_map_row_table(); P.draw_panel();
  };
  // the title and the high scores by turns, until fire
  P.attract_loop = function* () {
    P.cpuPort = 0x35;
    yield* P.screen_off(); yield* P.silence_voices();
    P.restore_patched_code();
    yield* P.wait_x(0x1E);
    P.play_title_tune();
    yield* P.wait_x(0x14);
    for (;;) {
      P.idle_interrupts();
      for (let x = 0x1F; x > 0; x--) vic(x - 1, M[N.video_chip_start + x]);
      vic(0x16, 0xD0);
      P.idle_interrupts();
      P.load_title_charset();
      if (!(yield* P.show_overlay(1, 0, 0))) return;
      P.idle_interrupts();
      vic(0x15, 0xFF);
      let x = M[N.demo_number];
      if (x === 4) x = M[N.demo_number] = 0;
      M[N.demo_number]++;
      M[N.stages_left] = M[N.demo_stages + x];
      const skip = M[N.demo_skips + x];
      P.set_stage_pointers();
      if (skip) for (let i = skip; i >= 0; i--) P.next_record();
      P.read_landscape_record();
      yield* P.advance_map();
      P.fill_play_area(0x20, 8);
      M[N.scroll_on] = 0;
      P.load_landscape_charset();
      yield* P.draw_landscape();
      if (!(yield* P.show_overlay(0, 0x19, 0xFF))) return;
    }
  };
  P.new_game = function* () {
    yield* P.screen_off(); yield* P.silence_voices();
    P.load_landscape_charset();
    yield* P.wait_x(10);
    P.idle_interrupts();
    M[N.controls_on] = 0;
    yield* P.start_play_interrupts();
    yield* P.reset_game();
    P.play_title_tune();
    yield* P.draw_landscape();
    yield* P.screen_on();
    M[N.scroll_on] = M[N.controls_on] = 1;
  };
  // Passes of play, each when an interrupt has asked for one: a row of landscape (row_scrolled) or a
  // frame (frame_passed). What the flags held as a pass ended, the game's own reads say (r); from the
  // next turn of the loop on, each is seen as it is set (now).
  P.game_loop = function* () {
    const now = a => M[a];
    for (let see = r; ;) {
      const busy = yield* P.play_frame(see);
      if (busy) see = r;
      if (M[N.game_over]) break;
      if (!M[N.shot_timer] && see(N.fire_wanted)) {
        yield { cp: 0x0C80 };
        P.fire_volley(); w(N.fire_wanted, 0);
        see = r;
      } else if (!busy) { yield; see = now; }
    }
    yield { cp: 0x0C89 };
    M[N.scroll_on] = 0;
    yield* P.silence_voices();
    P.play_game_over_tune();
    yield* P.show_overlay(2, M[N.stages_left], 0xFF);
  };
  P.reset_game = function* () {
    M[N.stages_left] = M[N.start_stage_operand];
    vic(0x20, 0);
    for (const a of [N.wave_wanted, N.stage_ending, N.stage_finished, N.rolling, N.frame_passed, N.dying, N.game_over, N.row_scrolled, N.volley_set, N.shot_timer, N.pickup_out, N.wide_gun,
      N.fire_bonus, N.stages_done, N.fire_held, N.wide_gun_kept, N.paused, N.pause_key_held, N.homing_half_step]) w(a, 0);
    M[N.pickup_extra] = 1;
    P.reset_wingmen(); P.reset_kill_counts();
    w(N.lives_left, M[N.starting_lives_operand]); w(N.rolls_left, M[N.starting_lives_operand]);
    P.clear_explosions(); P.clear_enemies(); P.clear_shots();
    for (let x = 2; x >= 0; x--) { w(N.medium_flash + x, 0); w(N.medium_flash_timer + x, 0); }
    P.reset_hit_points();
    P.fill_play_area(0x20, 8);
    M[N.scroll_on] = 0;
    vic(0x15, 0xFF); vic(0x1C, 0xFF); vic(0x25, 1); vic(0x26, 0); vic(0x2E, 15);
    yield* P.begin_stage();
    P.read_landscape_record();
    P.draw_panel();
  };

  // --- the score and the panel
  // adds a to digit y (0 the millions, 6 the units), as the panel's own characters
  P.add_score = (a, y) => {
    for (let x = 6; x >= 0; x--) w(N.points_to_add + x, 0);
    w(N.points_to_add + y, a);
    w(N.old_100000s, r(SCORE + 1));
    let c = 0;
    for (let x = 6; x >= 0; x--) {
      let v = r(SCORE + x) + r(N.points_to_add + x) + c;
      c = v >= 0x3A ? 1 : 0;
      if (c) v -= 10;
      w(SCORE + x, v);
    }
    if (r(SCORE + 1) !== r(N.old_100000s) && r(N.lives_left) < 5) { P.inc(N.lives_left); P.draw_lives_and_rolls(); }
    // the high score follows once it is passed
    for (let x = 0; x < 256; x++) {
      const s = r(SCORE + x), h = r(HIGH + x);
      if (s === h) continue;
      if (s < h) { P.carry = 0; return; }
      break;
    }
    P.carry = 1;
    for (let x = 6; x >= 0; x--) { const v = r(SCORE + x); w(HIGH + x, v); w(N.panel_high_score + x, v); }
  };
  P.draw_lives_and_rolls = () => {
    for (let x = 4; x >= 0; x--) { w(LIVES + x, 0x20); w(ROLLS + x, 0x20); }
    const lives = r(N.lives_left);
    if (lives < 0x80) for (let x = lives; x >= 0; x--) w(LIVES + x, 0x1B);
    const rolls = r(N.rolls_left);
    if (rolls < 0x80) for (let x = rolls; x >= 0; x--) w(ROLLS + x, 0x1C);
  };
  P.count_kill = () => { P.inc(N.wave_kills + (r(N.waves_sent) - 1 & 255)); };
  P.total_kills = () => {
    let k = 0, e = 0, c = 0;
    for (let x = 5; x >= 0; x--) { k += r(N.wave_kills + x) + c; c = k >> 8; k &= 255; }
    c = 0;
    for (let x = 5; x >= 0; x--) { e += M[N.wave_sizes + x] + c; c = e >> 8; e &= 255; }
    M[N.kills_total] = k; M[N.enemies_total] = e;
  };

  // --- setting things up
  P.centre_player = () => { w(N.player_x, 0xA7); w(N.player_x_high, 0); w(N.player_y, 0xB1); };
  P.clear_explosions = () => { for (let x = 11; x >= 0; x--) { w(N.enemy_exploding + x, 0); w(N.enemy_may_fire + x, 0); } };
  P.clear_enemies = () => { for (let x = 11; x >= 0; x--) w(N.enemy_present + x, 0); };
  P.reset_hit_points = () => { for (let x = 2; x >= 0; x--) w(N.medium_hit_points + x, 12); w(N.big_hit_points, 16); w(N.giant_hit_points, 16); };
  P.clear_shots = () => {
    for (let x = 7; x >= 0; x--) for (const a of [N.enemy_shot_on, N.player_shot_on, N.enemy_shot_right_half, N.enemy_shot_lower_half, N.enemy_shot_owner]) w(a + x, 0);
    for (let x = 11; x >= 0; x--) w(N.enemy_has_shot + x, 0);
  };
  P.reset_wingmen = () => { w(N.left_wingman_on, 0); w(N.right_wingman_on, 0); w(N.right_limit, 0x2D); w(N.left_limit, 0x2B); };
  P.reset_kill_counts = () => { w(N.waves_sent, 0); for (let x = 5; x >= 0; x--) { w(N.wave_kills + x, 0); w(N.wave_sizes + x, 0); } };
};
})(typeof window !== 'undefined' ? window : globalThis);
