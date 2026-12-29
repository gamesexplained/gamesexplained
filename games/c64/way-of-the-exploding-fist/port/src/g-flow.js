// Set-up, the title loop, the three kinds of game, the exchange loop, the judge ($18E8-$1FF9).
(function (root) {
'use strict';
const N = root.FistNames;
root.FistGroups.flow = function (P) {
  const M = P.M, io = P.io;
  const NOVICE_X = 0x19;
  // The whole program, from the hand-over ($1AED): F5 comes back to main_loop from anywhere
  P.main = function* () {
    P.machine_setup();
    for (;;) {
      try { yield* P.main_loop(); } catch (e) { if (!P.isJump(e)) throw e; }
    }
  };
  P.machine_setup = () => {
    P.sei();
    M[N.speech_off] = 0; M[N.song] = 0; M[N.spr012_fighter] = 0; M[N.shape_direct] = 0; M[N.keyboard_mode] = 0;
    P.install_vectors();
    for (let i = 0; i < 0x200; i++) M[N.speech_period_lo + i] = M[0xC700 + i];
    P.setup_vic();
    M[N.random_frame] = 0x53;
    M[N.backdrop_shown] = 1;
  };
  P.colour_panel_rows = () => { for (let i = 0; i < 0xC8; i++) io.colourWrite(i, 6); };
  P.clear_panel_rows = () => { M.fill(0x20, 0xCC00, 0xCCC8); };
  // the floor, rows 17-24: every colour yellow
  P.colour_floor_rows = () => {
    for (let i = 0; i < 256; i++) { io.colourWrite(0x2A8 + i, 7); io.colourWrite(0x300 + i, 7); }
    M.fill(0x77, 0xCEA8, 0xD000);
  };
  P.install_vectors = () => {
    M[N.cpu_port] = 7;
    io.ciaWrite(13, 0x7F);
    io.vicWrite(0x1A, 1);
    M[N.cpu_port] = 5;
    P.vector(0x31F2);
    P.setWord(0xFFFC, 0x1990);
    io.cia2Write(13, 0x7F);
    P.setWord(0xFFFA, 0x2FF2);
    io.cia2Write(13, 0x82);
    io.cia2Write(6, 0xBC); io.cia2Write(7, 0x16);
    io.ciaWrite(2, 0);
  };
  P.clear_sprite_block0 = () => { M.fill(0, 0xC000, 0xC03F); };
  P.setup_vic = () => {
    io.cia2Write(0, 0);
    io.vicWrite(0x18, 0x38);
    P.clear_sprite_block0();
    io.vicWrite(0x21, 1); io.vicWrite(0x20, 3);
    M[N.panel_bg] = 3;
    io.vicWrite(0x11, 0x3B); io.vicWrite(0x12, 0xFF); io.vicWrite(0x16, 0x18);
    io.vicWrite(0x25, 0); io.vicWrite(0x26, 0x0A);
    M[N.fighter_colour] = 1; M[N.fighter_colour_f1] = 2;
    io.vicWrite(0x1C, 0xFF); io.vicWrite(0x15, 0x3F);
    P.colour_floor_rows(); P.colour_panel_rows(); P.clear_panel_rows();
    io.vicWrite(0x1B, 0); io.vicWrite(0x22, 0); io.vicWrite(0x23, 1);
    // the cells the yin-yang symbols are drawn in, multicolour
    for (const i of [3, 4, 6, 7, 0x2B, 0x2C, 0x2E, 0x2F, 0x20, 0x21, 0x23, 0x24, 0x48, 0x49, 0x4B, 0x4C]) io.colourWrite(i, 0x0E);
  };

  // --- the exchange: from the bow until a fighter is down, the clock runs out or fire is pressed
  P.init_exchange = () => {
    M[N.fighter_x] = 0x3E; M[N.fighter_x_f1] = 0x5A;
    M[N.fighter_y] = 0x50; M[N.fighter_y_f1] = 0x50;
    M[N.anim_reverse] = 0; M[N.anim_reverse_f1] = 0;
    M[N.fighter_facing] = 0; M[N.fighter_facing_f1] = 1;
    M[N.anim_request] = 0x17; M[N.anim_request_f1] = 0x17;
    M[N.anim_loaded] = 0; M[N.anim_loaded_f1] = 0;
    M[N.knockdown_result] = 0;
    P.init_fighter_state(0); P.init_fighter_state(1);
    M[N.sprite_buffer] = 0; M[N.sprite_buffer_f1] = 2;
    M[N.fighter_colour_f1] = 2;
    M[N.reaction_delay] = 8; M[N.reaction_delay_f1] = 8;
    P.ai_level_setup(0); P.ai_level_setup(1);
  };
  P.init_fighter_state = x => {
    M[N.hit_state + x] = 0; M[N.fighter_flag_67 + x] = 0; M[N.move_hold + x] = 0;
    M[N.fighter_move + x] = 0x17;
  };
  // Returns A as the game leaves it: bit 7 set when the player stopped the demonstration, the
  // reaction of the fighter floored, or 1 when the clock ran out
  P.run_exchange = function* () {
    M[N.shape_direct] = 0;
    P.init_exchange();
    P.fighter_animate(0); P.fighter_animate(1);
    P.cli();
    io.vicWrite(0x15, io.vicRead(0x15) | 0x3F);
    do {
      yield* P.beam(0x1A9D, 0xFD);
      M[N.opponent] = 0;
      yield { cp: 0x1AA3 };
      yield* P.fighter_update(1);
      M[N.opponent] = 1;
      yield* P.fighter_update(0);
      P.step_random();
      const key = P.poll_function_keys();
      if (key & 0x80) return key;
      if (M[N.knockdown_result]) return M[N.knockdown_result];
      if (!M[N.hit_state] && !M[N.hit_state_f1] && M[N.fighter_move] !== 0x17) P.bout_clock_tick();
    } while (!M[N.time_up]);
    // time: both stand to attention where they are
    M[N.fighter_frame] = 0x37; M[N.fighter_frame_f1] = 0x37;
    M[N.fighter_y] = 0x50; M[N.fighter_y_f1] = 0x50;
    M[N.fighter_spr_y] = 0xA0; M[N.fighter_spr_y_f1] = 0xA0;
    P.build_fighter_sprites(0); P.build_fighter_sprites(1);
    return 1;
  };
  const lfsr = v => ((v << 1) & 255) ^ (v & 0x80 ? 0x1D : 0);
  P.step_random = () => { M[N.random_frame] = lfsr(M[N.random_frame]); };
  // the computer's random numbers; P.rc, the carry its shift leaves, which two callers add
  P.random_next = () => { P.rc = M[N.random_state] >> 7; return M[N.random_state] = lfsr(M[N.random_state]); };

  const start_bout_clock = () => {
    M[N.clock_frames] = 0x32; M[N.clock_seconds] = 0x1E; M[N.time_up] = 0;
    P.bout_clock_reset();
    P.select_backdrop();
  };
  const clear_halves = () => {
    M[N.halves] = 0; M[N.halves_f1] = 0; M[N.bout_points] = 0; M[N.bout_points_f1] = 0;
    P.clear_yinyang(0); P.clear_yinyang(0x1D);
  };
  const one_landed = () => ((M[N.hit_state] ^ M[N.hit_state_f1]) & 0x10) !== 0;

  // --- two players: four bouts, one a backdrop, on points
  P.two_player_game = function* () {
    M[N.stage] = 0; M[N.is_computer] = 0; M[N.is_computer_f1] = 0;
    P.panel_clear_labels(); P.panel_clear_rank();
    P.clear_yinyang(0); P.clear_yinyang(0x1D);
    M[N.game_running] = 1;
    P.clear_score_field(9); P.clear_score_field(0x19);
    M[N.song] = 3;
    for (;;) {
      start_bout_clock();
      const a = yield* P.two_player_bout();
      if (a & 0x80) return a;
      M[N.stage] = (M[N.stage] + 1) & 255;
      if (M[N.stage] === 4) break;
      yield* P.wait_6x_frames(0x0F);
    }
    M[N.stage]--;
    let x = P.compare_scores();
    if (x & 0x80) { yield* P.play_both_end_animations(); x = 0; }
    else { P.show_judge_decision(x); yield* P.play_end_animation(x); }
    P.hiscore_update(x);
    yield* P.wait_6x_frames(0x14);
    return 0;
  };
  P.two_player_bout = function* () {
    for (;;) {
      const a = yield* P.run_exchange();
      if (a & 0x80) return a;
      if (one_landed()) P.score_add_award(M[N.hit_state] ? NOVICE_X : 9);
      P.clear_yinyang(0); P.clear_yinyang(0x1D);
      if (M[N.time_up]) return M[N.time_up];
    }
  };

  // --- one player: two bouts to a rank, the bull after every fourth backdrop
  P.one_player_game = function* () {
    M[N.rank_text_col] = 0; M[N.stage] = 0; M[N.is_computer] = 0; M[N.fighter_level_f1] = 0;
    P.panel_clear_labels(); P.panel_clear_rank();
    M[N.is_computer_f1] = 1; M[N.game_running] = 1;
    M[N.wins_to_rank] = 2;
    P.clear_score_field(9); P.clear_score_field(0x19);
    M[0xCC2D + 0x19] = 0x20;                       // player 2 has no score: its nought goes too
    M[N.random_state] = M[N.random_frame];
    P.setWord(N.text_ptr, 0xCCA0);
    M[N.hiscore_rank] = 0;
    P.rank_text_draw(0);
    M[N.song] = 2;
    for (;;) {
      clear_halves();
      start_bout_clock();
      const a = yield* P.one_player_bout();
      if (a === 0x81) { yield* P.play_both_end_animations(); continue; }
      if (a & 0x80 || a === 0) break;
      M[N.wins_to_rank]--;
      if (M[N.wins_to_rank]) continue;
      M[N.wins_to_rank] = 2;
      if ((M[N.stage] & 3) === 3) yield* P.bull_round();
      if (M[N.stage] >= 0x0A) { P.rank_past_tenth_dan(); continue; }
      M[N.fighter_level_f1]++; M[N.stage]++;
      P.setWord(N.text_ptr, 0xCCA0);
      const rank = M[N.level_rank_table + M[N.fighter_level_f1]];
      M[N.hiscore_rank] = rank;
      P.rank_text_draw(rank);
    }
    P.hiscore_update(0);
    P.panel_show_hiscore();
    return 0;
  };
  P.rank_past_tenth_dan = () => {
    M[N.stage]++;
    M[N.stage] = (M[N.stage] & 3) | 0x20;
    M[N.fighter_level_f1] = (P.random_next() & 3) + 7;
  };
  // Returns 1 for a bout won, 0 for one lost, $81 for a tie, or bit 7 alone as run_exchange does
  P.one_player_bout = function* () {
    const won = function* () { yield* P.play_end_animation(0); yield* P.time_bonus_count(); return 1; };
    const lost = function* () { yield* P.play_end_animation(1); return 0; };
    do {
      const a = yield* P.run_exchange();
      if (a & 0x80) return a;
      if (one_landed()) {
        if (M[N.hit_state]) { P.bout_points_add(1); if (P.add_yinyang(1)) return yield* lost(); }
        else { P.score_add_award(9); P.bout_points_add(0); if (P.add_yinyang(0)) return yield* won(); }
      }
    } while (!M[N.time_up]);
    let d = M[N.halves] - M[N.halves_f1];
    if (d === 0) d = M[N.bout_points] - M[N.bout_points_f1];
    if (d === 0) return 0x81;
    P.show_judge_decision(d > 0 ? 0 : 1);
    return d > 0 ? yield* won() : yield* lost();
  };

  // --- the demonstration: two computer fighters, a bout on each backdrop
  P.attract_mode = function* () {
    M[N.stage] = 0;
    M[N.random_state] = M[N.random_frame];
    M[N.fighter_level] = (P.random_next() & 7) + 3 + P.rc;
    M[N.fighter_level_f1] = (P.random_next() & 7) + 3 + P.rc;
    P.panel_clear_rank(); P.panel_show_demo();
    M[N.is_computer] = 1; M[N.is_computer_f1] = 1;
    M[N.song] = 1;
    M[0x04F0] = 0xFF;                              // the end of pattern 4 of the title tune
    do {
      clear_halves();
      start_bout_clock();
      const a = yield* P.demo_bout();
      if (a & 0x80) return a;
      M[N.stage]++;
    } while (M[N.stage] !== 4);
    return 4;
  };
  P.demo_bout = function* () {
    do {
      const a = yield* P.run_exchange();
      if (a & 0x80) return a;
      if (one_landed()) {
        const x = M[N.hit_state] ? 1 : 0;
        if (P.add_yinyang(x)) { yield* P.play_end_animation(x); return 0; }
      }
    } while (!M[N.time_up]);
    return 0;
  };

  // --- the yin-yang symbols: x's halves go up by the blow's, and the panel shows them, the first
  // whole one outermost. True when four halves win the bout
  P.add_yinyang = x => {
    const n = M[N.halves + x] = (M[N.halves + x] + M[N.blow_value + x]) & 255;
    const first = x ? 0x1D : 3, second = x ? 0x20 : 0;
    if (n === 1) P.draw_half_yinyang(first);
    else {
      P.draw_whole_yinyang(first);
      if (n === 3) P.draw_half_yinyang(second);
      else if (n !== 2) P.draw_whole_yinyang(second);
    }
    return n >= 4;
  };
  const symbol = (y, c) => { M[0xCC03 + y] = c; M[0xCC04 + y] = c + 1; M[0xCC2B + y] = c + 2; M[0xCC2C + y] = c + 3; };
  P.draw_whole_yinyang = y => symbol(y, 0x21);
  P.draw_half_yinyang = y => symbol(y, 0x25);
  P.clear_yinyang = y => { for (const a of [3, 4, 6, 7]) { M[0xCC00 + a + y] = 0x20; M[0xCC28 + a + y] = 0x20; } };

  // --- the bows at a bout's end
  P.reset_fighter_pose = x => {
    M[N.anim_request + x] = 0x19; M[N.fighter_y + x] = 0x50;
    M[N.anim_loaded + x] = 0; M[N.anim_reverse + x] = 0;
  };
  P.play_end_animation = function* (x) {
    P.reset_fighter_pose(x);
    do {
      P.fighter_animate(x);
      yield* P.beam(0x1E3F, 0xFE);
    } while (!M[N.anim_ended + x]);
  };
  P.play_both_end_animations = function* () {
    P.reset_fighter_pose(0); P.reset_fighter_pose(1);
    do {
      P.fighter_animate(0); P.fighter_animate(1);
      yield* P.beam(0x1E5F, 0xFE);
    } while (!M[N.anim_ended_f1]);
  };

  // --- the function keys, once a pass: $80 to start a game from the demonstration, else 0
  P.poll_function_keys = () => {
    io.ciaWrite(2, 0xFF); io.ciaWrite(3, 0); io.ciaWrite(0, 0xFE);
    const row = io.ciaRead(1);
    if (row !== M[N.last_key_row]) {
      M[N.last_key_row] = row;
      const idle = !M[N.game_running];
      if (row === 0xEF) { if (idle) return 0x80; }                       // F1
      else if (row === 0xDF) {                                           // F3
        if (idle) {
          M[N.players_minus_one]++;
          if (M[N.players_minus_one] === 2) M[N.players_minus_one] = 0;
          P.panel_show_players(); P.panel_show_hiscore();
        }
        return 0;
      } else if (row === 0xBF) throw P.jump('main_loop');                // F5
      else if (row === 0xF7) {                                           // F7
        if (idle) { M[N.keyboard_mode] ^= 1; P.panel_show_controls(); }
        return 0;
      } else if (row === 0xFE) {                                         // DEL
        if (idle) M[N.speech_off] ^= 1;
        return 0;
      }
    }
    return !M[N.game_running] && !(io.ciaRead(0) & 0x10) ? 0x80 : 0;     // fire on port 2
  };
  P.main_loop = function* () {
    M[N.players_minus_one] = 0;
    for (;;) {
      P.panel_show_hiscore(); P.panel_show_players(); P.panel_show_controls();
      M[N.game_running] = 0;
      P.clear_score_field(9); P.clear_score_field(0x19);
      if (!((yield* P.attract_mode()) & 0x80)) continue;
      if (M[N.players_minus_one] === 0) {
        yield* P.one_player_game();
        yield* P.hiscore_after_game();
        P.clear_top_rows();
      } else while ((yield* P.two_player_game()) & 0x80);
    }
  };

  // --- the judge: sprites 6 and 7 over the judge drawn into the backdrop, his flag in the
  // winner's colour
  P.show_judge_decision = x => {
    const rd = r => io.vicRead(r), wr = (r, v) => io.vicWrite(r, v & 255);
    wr(0x2D, 0x0C); wr(0x2E, x + 1);
    M[0xCFFF] = 0x51;
    const y = M[N.stage] & 3;
    M[0xCFFE] = M[N.judge_sprite_ptrs + y];
    wr(0x0C, M[N.judge_x_lo + y]);
    wr(0x10, (rd(0x10) & 0x3F) | M[N.scene_sprite67_xmsb + y]);
    wr(0x0D, M[N.scene_sprite6_y + y]);
    if (M[0xCFFE] === 0x5C) { wr(0x0E, rd(0x0C) - 2); wr(0x0F, rd(0x0D) + 6); }
    else { wr(0x0E, rd(0x0C) + 4); wr(0x0F, rd(0x0D)); }
    wr(0x15, rd(0x15) | 0xC0);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
