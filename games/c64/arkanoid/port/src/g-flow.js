// The game's loops: a round played frame by frame, the attract mode, a round cleared, a Vaus lost,
// the players' turns, and Doh's end.
(function (root) {
'use strict';
const N = root.ArkanoidNames;
root.ArkanoidGroups.flow = function (P) {
  const M = P.M, io = P.io;

  // The game jumps from loop to loop: each stage here returns the name of the one it jumps to.
  P.play = function* (stage) { for (;;) stage = yield* STAGES[stage](); };
  const loopFor = () => (P.round() === 0x20 ? 'doh_loop' : 'game_loop');
  const STAGES = {
    *game_loop() {
      if (!(M[N.death_frame] | M[N.exiting])) {
        P.silver_shine(); P.held_ball(); P.read_input_move_vaus(); P.move_balls(); P.update_capsule(); P.update_lasers();
        P.capsule_letter(); P.enemies_vs_enemies(); P.balls_vs_enemies(); P.vaus_vs_enemies(); P.update_enemies(); P.update_gate();
      }
      P.laser_off_shape(); P.vaus_resize();
      if (P.break_exit()) return 'round_cleared';
      yield* P.check_vaus_lost();
      P.update_scores_display();
      return 'game_loop_wait';
    },
    *game_loop_wait() {
      yield* P.wait_tick();
      return M[N.bricks_left] ? loopFor() : 'round_cleared';
    },
    *round_cleared() {
      yield* P.wait_tune_end();
      yield* P.screen_off_after_tick();
      M[N.round_p1 + M[N.current_player]]++;
      if (P.round() < 0x20) {
        P.reset_life_state(); P.draw_playfield_background(); P.draw_walls(); P.draw_round_wall();
        yield* P.round_start();
        return 'game_loop';
      }
      P.draw_walls(); P.doh_setup(); P.reset_life_state(); P.exit_gate_close();
      yield* P.round_start();
      M[N.bricks_left] = 0x16;
      return 'doh_loop';
    },
    *doh_loop() {
      if (!(M[N.death_frame] | M[N.exiting])) {
        P.held_ball(); P.read_input_move_vaus(); P.move_balls(); P.vaus_vs_enemies(); P.laser_off_shape(); P.doh_mouth(); P.move_doh_shots();
        if (!M[N.bricks_left] && !M[N.doh_flash_count]) M[N.doh_flash_count] = 0x80;
        P.doh_flash();
      }
      P.vaus_resize();
      yield* P.check_vaus_lost();
      P.update_scores_display();
      yield* P.wait_tick();
      return M[N.bricks_left] & 0x80 ? 'doh_defeated' : loopFor();
    },
    *doh_defeated() { yield* P.doh_defeated(); return 'game_loop_wait'; },
  };

  P.attract_mode = function* () {
    P.mux_init(); P.nmi_timer_init(); P.irq_init(); P.cli();
    yield* P.screen_off_after_tick();
    const round = M[N.attract_rounds + (M[N.attract_count]++ & 3)];
    M[N.round_p1] = round; M[N.round_p2] = round;
    yield* P.new_game_init();
    M[N.ball_speed] = 4;
    do {
      M[N.vaus_x] = M[N.ball_x] - 8;                // the Vaus under the ball
      P.place_vaus(); P.silver_shine(); P.held_ball(); P.move_balls(); P.update_capsule(); P.update_lasers();
      P.capsule_letter(); P.enemies_vs_enemies(); P.balls_vs_enemies(); P.vaus_vs_enemies(); P.update_enemies(); P.update_gate();
      P.laser_off_shape(); P.vaus_resize();
      // the way out leads to a real game; but the Vaus is put back under the ball every frame, so it
      // starts to leave and never gets there
      if (P.break_exit()) yield* P.play('round_cleared');
      yield* P.check_vaus_lost();
      P.update_scores_display();
      yield* P.wait_tick();
      M[N.fire_now] = 1;
    } while ((io.ciaRead(0) & io.ciaRead(1)) === 0x7F && M[N.bricks_left]);
    throw P.jump();
  };

  P.new_game_init = function* () {
    P.text_screen_mode();
    M.fill(0, N.score_p1, N.score_p1 + 6);
    M[0x092F] = 0; M[0x0932] = 0; M[0x092E] = 0x20; M[0x0931] = 0x20;
    M[N.lives_p1] = 4; M[N.lives_p2] = M[N.players_left] ? 4 : 0x99;
    io.vicWrite(0x1D, 0); io.vicWrite(0x10, 0);
    P.clear_variables();
    P.draw_side_panel(); P.draw_playfield_background(); P.draw_walls(); P.draw_round_wall(); P.draw_lives(); P.draw_round_numbers();
    io.vicWrite(0x15, 0xFF);
    M.fill(0xFF, N.obj_y, N.obj_y + 12);
    // both players' saved walls from the first round's map
    for (let y = 0xA0; y; y--) M[0x0458 + y] = M[0x04F8 + y] = M[0x7FFF + y];
    M[N.obj_y] = 0xE0; M[N.vaus_right_y] = 0xE0;
    io.vicWrite(1, 0xEC); io.vicWrite(3, 0xEC);
    M[N.obj_x] = 0x80; M[N.vaus_right_x] = 0x88; M[N.ball_x] = 0x8C;
    M[N.vaus_stretch] = 4; M[N.vaus_x] = 0x80;
    M[N.slot_colours] = 2; M[N.slot_colour_1] = 2;
    io.vicWrite(0x27, 0); io.vicWrite(0x28, 0);
    M[N.slot_colour_4] = 0x0B; M[N.slot_colour_5] = 0x0B; M[N.slot_colour_6] = 0x0B;
    M[N.sprite_pointers] = 0x96; M[N.sprite_pointers + 1] = 0x97;
    M[N.slot_shape_4] = 0x42; M[N.slot_shape_5] = 0x42; M[N.slot_shape_6] = 0x42; M[N.slot_shape_7] = 0x95;
    M[N.slot_colour_7] = 6;
    io.vicWrite(0x1C, 0xFC);
    M[N.ball_dy] = 0xFF; M[N.ball_dx] = 1; M[N.ball_rate_y] = 0xFF; M[N.ball_rate_x] = 0xF0;
    M[N.ball_active] = 1; M[N.ball_held] = 1; M[N.ball_speed] = 2; M[N.catch_offset] = 0xF8;
    yield* P.round_start();
    P.store(N.frame_counter, 0);
    M[N.gate_stage] = 3;
  };
  P.round_start = function* () {
    P.vaus_shapes_clear();
    yield* P.screen_on_after_tick();
    P.music_start_tune(P.round() === 0x20 ? 0x13 : 0x0C);
    yield* P.vaus_appear();
    P.vaus_shapes_restore();
    io.vicWrite(0x15, 0xFF);
    yield* P.wait_tune_end();
    P.store(N.frame_ticks, 0); P.store(N.frame_counter, 0);
  };
  P.reset_life_state = () => {
    for (let y = 0; y < 0x100; y++) { P.store(0x200 + y, 0); M[0x300 + y] = 0; }
    M.fill(0, N.laser_y, N.laser_y + 9);
    M[N.vaus_x] = 0x80; M[N.obj_x] = 0x80; M[N.vaus_right_x] = 0x88; M[N.ball_x] = 0x8C;
    M[N.obj_y] = 0xE0; M[N.vaus_right_y] = 0xE0; M[N.vaus_stretch] = 4;
    M[N.ball_dy] = 0xFF; M[N.ball_dx] = 1; M[N.ball_active] = 1; M[N.ball_y] = M[N.obj_y] + 8;
    M[N.ball_rate_y] = 0xFF; M[N.ball_rate_x] = 0xF0;
    P.capsule_clear();
    M[N.fire_prev] = M[N.fire_now];
    M[N.ball_held] = 1; M[N.ball_speed] = 2; M[N.gate_stage] = 3; M[N.catch_offset] = 0xF8;
  };

  // ---- a Vaus lost, and whose turn it is
  P.check_vaus_lost = function* () {
    if (!M[N.death_frame]) {
      if (!M[N.ball_active] && !M[N.ball_active + 1] && !M[N.ball_active + 2]) P.vaus_destroyed();
      return;
    }
    if (++M[N.death_divider] < 3) return;
    M[N.death_divider] = 0;
    if (P.explosion_frame(M[N.death_frame])) return;
    M[N.obj_y] = 0; M[N.vaus_right_y] = 0;
    if (P.sound_busy()) return;
    P.save_wall_of_player();
    M[N.death_frame] = 0;
    const p = M[N.current_player], left = P.bcdSub1(M[N.lives_p1 + p]);
    M[N.lives_p1 + p] = left;
    if (left === 0x99) { yield* P.game_over(); return; }
    M[N.bricks_saved + p] = M[N.bricks_left];
    if (M[N.players_left]) M[N.current_player] ^= 1;
    yield* P.resume_player();
  };
  P.vaus_destroyed = () => {
    M[N.death_frame] = 0; M[N.vaus_stretch] = 0x0C;
    P.place_vaus();
    io.vicWrite(0x15, 0xFC);
    M[N.tune_hold_kind] = 2; P.store(N.tune_hold, 2);
    P.sound_reset();
    P.effect(0x2345);
    P.explosion_frame(0);
  };
  // the explosion's frame y, false when there are no more
  P.explosion_frame = y => {
    const s = M[N.vaus_explode_frames + y];
    if (!s) return false;
    M[N.slot_shapes] = s; M[N.slot_shape_1] = s + 1; M[N.death_frame] = y + 1;
    return true;
  };
  P.game_over = function* () {
    M.fill(0, N.obj_y, N.obj_y + 12);
    P.music_start_tune(0x21);
    let x = M[N.game_over_msg_index + (M[N.two_players] ? M[N.current_player] + 1 : 0)];
    for (let y = M[N.game_over_text + x++]; ; y++) {
      const c = M[N.game_over_text + x++];
      if (c & 0x80) break;
      M[0xC2F8 + y] = (c & 0x3F) === 0x20 ? 0x1C : c & 0x3F;
      P.col(0xDAD0 + y, 0); P.col(0xDB20 + y, 0); P.col(0xDAF8 + y, 1);
    }
    yield* P.wait_tune_end();
    P.store(N.frame_ticks, 0);
    for (let k = 0x32; k >= 0; k--) yield* P.wait_tick();
    if (!M[N.players_left]) { yield* P.screen_off_after_tick(); throw P.jump(); }
    M[N.players_left]--;
    M[N.current_player] ^= 1;
    yield* P.resume_player();
  };
  P.resume_player = function* () {
    yield* P.screen_off_after_tick();
    P.draw_side_panel(); P.reset_life_state(); P.draw_lives(); P.draw_round_numbers();
    if (P.round() !== 0x20) {
      P.exit_gate_close(); P.draw_playfield_background(); P.draw_walls(); P.rebuild_wall_from_buffer();
    } else {
      M[N.bricks_left] = M[N.bricks_saved + M[N.current_player]];
      P.draw_walls(); P.reset_life_state(); P.doh_setup(); P.exit_gate_close();
    }
    io.vicWrite(0x15, 0xFF);
    yield* P.round_start();
  };

  // ---- Doh's end: it flashes and dissolves, the title picture, the last text, and the game is over
  P.doh_defeated = function* () {
    M[N.round_p1] = 0;
    do { P.doh_flash(); yield* P.wait_tick(); } while (M[N.doh_flash_count]);
    yield* P.wait_tune_end();
    P.effect(0x23FF);
    yield* P.doh_dissolve();
    P.store(N.drum_mode, 0xFF);
    P.music_start_tune(0x28);
    io.vicWrite(0x15, 0);
    P.start_drums(2, 0xAB10);
    P.show_title_picture();
    yield* P.title_wait_loop();
    P.sound_reset();
    P.cli();
    P.text_screen_mode();
    P.clear_text_screen();
    P.print_ending_text();
    for (let x = 0xFA; x; x--) yield* P.wait_tick();
    P.clear_text_screen();
    P.store(N.drum_mode, 0);
    io.vicWrite(0x15, 0xFF);
    M[N.lives_p1 + M[N.current_player]] = 0x99;
    yield* P.game_over();
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
