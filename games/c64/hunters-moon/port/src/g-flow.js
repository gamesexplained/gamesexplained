// The program: the cold start ($190C), the main loop ($1A17), the end of a level and the start of the
// next ($374F-$3BB5), the waits that keep the panels going, and Off-Duty mode ($430D).
(function (root) {
'use strict';
const N = root.HunterNames;
root.HunterGroups.flow = function (P) {
  const M = P.M, I = P.I, io = P.io, neg = P.neg, t = P.tick, vic = (r, v) => io.vicWrite(r, v);
  const at = (table, x) => M[table + x];
  const req = (a, b, c) => { [a, b, c].forEach((v, i) => { if (v) P.store([N.sfx_request, N.sfx_request_2, N.sfx_request_3][i], v); }); };
  const frames0 = () => P.store(N.frames, 0);
  const colours = v => { vic(0x23, v); vic(0x22, v >> 4); };
  const border = v => { vic(0x20, v); vic(0x21, v); };
  const quit = () => { if (P.key(0x7F, 0x40)) throw P.jump(); };
  P.req = req;

  P.main = function* () {
    for (;;) {
      try { yield* P.cold_start(); yield* P.main_loop(); } catch (e) { if (!P.isJump(e)) throw e; P.leave = false; }
    }
  };
  P.cold_start = function* () {
    P.sei();
    yield { cp: 0x1913 };
    vic(0x11, 0); vic(0x20, 0); vic(0x21, 0); vic(0x22, 0); vic(0x23, 0);
    io.cia2Write(2, io.cia2Read(2) | 3); io.cia2Write(0, io.cia2Read(0) & 0xFC | 2);
    vic(0x16, io.vicRead(0x16) | 0x10); vic(0x17, 0);
    io.ciaWrite(13, 0x7F); io.ciaWrite(0, 0xFF);
    vic(0x1A, 1); vic(0x12, 0xFA);
    P.setWord(0xFFFA, 0x1AF8);
    P.bank(0x35);
    M[N.dark_flags] = 0;
    yield* P.init_tables();
    P.sfx_init();
    io.sidWrite(0x12, 0x80); io.sidWrite(0x0F, 0xFF);   // voice 3 is the game's random numbers
    M[N.collide_hi] = 0x71; M[N.collide2_hi] = 0x75; P.setWord(N.twinkle_lo, 0x7000);
    for (const a of [N.level_won, N.bonus, N.game_over, N.ship_frames_set, N.player1_out, N.player2_out, N.one_life_switch, N.swap_done,
      N.screen_buf, N.panel_colours, N.speed_sub, N.unused_1af6, N.paused, N.after_bonus, N.step_frame]) P.store(a, 0);
    M[N.layer_slow] = 1; M[N.anim_slow] = 2;
    yield { cp: 0x19BA };
    // a key held chooses the star system
    M[N.system] = P.key(0x7F, 8) ? 1 : P.key(0xFD, 1) ? 2 : (io.ciaRead(1) & 8) === 0 ? 3 : 0;
    io.ciaWrite(0, 0xFF);
    vic(0x1A, 1); vic(0x12, 0xFA);
    P.store(N.ship_hidden, 0xFF); M[N.new_game] = 0xFF; P.store(N.irq_count, 0xFF);
    P.store(0xFFFE, 0xF9); P.store(0xFFFF, 0x1A);
    P.cli();
    yield { cp: 0x1A8C };
    yield* P.level_over();
  };
  P.init_tables = function* () {
    P.screens_clear();
    vic(0x11, 0x1B);
    for (let y = 7; y >= 0; y--) {
      M[N.pen_count1 + y] = M[N.pen_count2 + y] = 0;
      for (const a of [N.title_star_3, N.title_star_4, N.title_star_5, N.title_star_6]) M[a + y] = 0;
      M[N.pens_lo + y] = 0xF4; M[N.pens_hi + y] = 0x71;
    }
    P.trails_off();
    P.stars_scatter();
    M[N.pattern_ring] = M[N.fine_y] = M[N.fine_x] = 0;
    M[N.stopped] = M[N.level_frozen] = 0xFF;
    yield* P.title();
    M[N.level_frozen] = 0;
  };
  // the pattern's trails off the screen
  P.trails_off = () => { M.fill(0xE8, 0x4700, 0x4700 + 0x80); M.fill(0x73, 0x4780, 0x4780 + 0x80); };

  // ---- the main loop: each routine does its work once a step, and passes until the next
  P.main_loop = function* () {
    for (;;) {
      yield { cp: 0x1A17 };
      if (neg(N.paused)) {
        yield { cp: 0x1A1C };
        yield* P.pause_menu();
        yield { cp: 0x1A1F };
        quit();
        io.ciaWrite(0, 0xFF);
        if (io.ciaRead(0) & 0x10 && io.ciaRead(1) & 0x10) continue;
        M[N.paused] = 0; P.store(N.input_mute, 4);
        P.setWord(N.panel_ptr_lo, 0x54D2);
        P.panel_char(0); P.colour_ram_fill();
      }
      yield { cp: 0x1A5E }; P.cells_erase();
      yield { cp: 0x1A61 }; P.workers();
      yield { cp: 0x1A64 }; P.gates_emit();
      yield { cp: 0x1A67 }; P.flyers_move();
      yield { cp: 0x1A6A }; P.starcells();
      yield { cp: 0x1A6D }; P.bricks_crumble();
      yield { cp: 0x1A70 }; P.cells_place();
      yield { cp: 0x1A73 }; P.render();
      yield { cp: 0x1A76 }; P.spore_noise();
      yield { cp: 0x1A79 }; P.pause_check();
      yield { cp: 0x1A7C };
      if (!(I(N.level_won) & 0x80) && !(I(N.ship_lost) & 0x80)) continue;
      if (I(N.frames) < 0x32) continue;
      yield { cp: 0x1A8C };
      yield* P.level_over();
    }
  };
  P.colour_ram_fill = () => {
    colours(M[N.lvl_colours]);
    M[N.panel_colours] = 1;
    P.colour_fill(M[N.lvl_flags] & 0x40 ? 12 : 9);
  };
  P.colour_fill = v => { t(5700); for (let i = 0; i < 0x400; i++) io.colourWrite(i, v); };
  P.pause_check = () => {
    if (!neg(N.bonus) && P.key(0x7F, 0x80)) {
      M[N.paused] = 0xFF;
      P.setWord(N.panel_ptr_lo, 0x54D2);
      P.panel_char(0x19);
      M[N.panel_colours] = 2; M[N.message_no] = 0;
      P.message();
    }
    io.ciaWrite(0, 0xFF);
  };

  // ---- waits
  // a frame's work while a screen waits: the panels every fourth frame
  P.frame_wait = function* () {
    if (I(N.frame_tick) & 0x80) return;
    yield { cp: 0x3C65 };
    M[N.starcells_done] = 0;
    P.starcells();
    if (neg(N.after_bonus)) P.bonus_colours();
    P.store(N.frame_tick, 0xFF);
  };
  // the same until n frames have been counted: head and turn are the loop's checkpoints
  P.frame_count = function* (head, turn, n) {
    do { yield { cp: head }; yield* P.frame_wait(); yield { cp: turn }; } while (I(N.frames) < n);
  };
  P.wait_fire = function* () {
    do { yield { cp: 0x3C3F }; yield* P.frame_wait(); yield { cp: 0x3C42 }; } while (!(I(N.sticks) & 0x10));
    for (;;) {
      yield { cp: 0x3C48 }; yield* P.frame_wait(); yield { cp: 0x3C4B };
      quit();
      if (!(I(N.sticks) & 0x10)) break;
    }
  };

  // ---- the end of a level, and the way into the next
  P.level_won_show = function* () {
    frames0(); req(0x16);
    vic(0x22, 1); vic(0x23, 1);
    yield* P.until(0x3CE4, () => I(N.frames) >= 2);
    M[N.scheme_index] = 0;
    do {
      frames0();
      P.scheme_set();
      yield* P.until(0x3CF6, () => I(N.frames) >= 4);
    } while (P.inc(N.scheme_index) < 4);
  };
  P.scheme_set = () => {
    const x = M[N.scheme_index];
    vic(0x22, at(N.scheme_d022, x)); vic(0x23, at(N.scheme_d023, x));
    P.colour_fill(at(N.scheme_ram, x));
  };
  P.level_over = function* () {
    P.store(N.level_frozen, 0xFF);
    if (I(N.level_won) & 0x80) yield* P.level_won_show();
    P.store(N.screen_buf, 1); vic(0x18, 0xCE);
    M[N.dark_flags] = 0;
    P.screens_clear();
    vic(0x22, 6); vic(0x23, 8);
    P.store(N.fine_y, 0); P.store(N.fine_x, 0);
    yield* P.raster_wait(0x377E);
    P.stars_stamp(); P.stars_scatter();
    P.level_reset();
    yield { cp: 0x3866 };
    if (neg(N.new_game)) {                         // the panels come up
      frames0();
      yield* P.frame_count(0x386E, 0x3871, 3); M[N.panel_colours] = 1;
      yield* P.frame_count(0x387B, 0x387E, 6); M[N.panel_colours] = 2;
      yield* P.frame_count(0x3888, 0x388B, 12);
      yield { cp: 0x3891 };
      P.coords_new();
    }
    if (neg(N.bonus)) return yield* P.bonus_over();
    if (I(N.level_won) & 0x80) return yield* P.level_next();
    if (I(N.game_over) & 0x80) { P.store(N.game_over, 0); yield* P.game_over_check(); }
    yield* P.life_next();
  };
  // everything the last level left, set for the next
  P.level_reset = () => {
    for (let y = 7; y >= 0; y--) {
      for (const a of [N.crumble_live, N.gates, N.flyers, N.flyer_under, N.flyer_age, N.worker_under, N.worker_halfstep, N.reverse_count, N.bonus_workers_hit]) M[a + y] = 0;
      for (const a of [N.worker_turn1, N.worker_turn2, N.pen_count1, N.pen_count2, N.spore_delay]) P.store(a + y, 0xFF);
      M[N.worker_slow + y] = 2; P.store(N.pens_lo + y, 0x1B); P.store(N.pens_hi + y, 0x72);
    }
    P.trails_off();
    for (const a of [N.pattern_on, N.offduty_on, N.starting, N.stopping, N.paused, N.shield_on, N.countdown_over, N.hit_pending, N.hit_first, N.hit_second,
      N.shot_live, N.shot_live_1, N.shot_live_2, N.brick_broken, N.tough_count, N.speed, N.sfx_explosion, N.sfx_starcell, N.sfx_lock, N.swing_down,
      N.life_gained, N.flash_phase, N.panel_dim, N.countdown_slow, N.fire_delay]) P.store(a, 0);
    P.store(N.stopped, 0xFF); P.store(N.fire_last, 0xFF); P.store(N.pattern_ring, 0xFF);
    P.store(N.anim_frame, 5); P.store(N.coord_chosen, 3); M[N.no_spores] = 0x32; M[N.flash_slow] = 2;
    for (let y = 3; y >= 0; y--) { P.store(N.starcell_touched + y, 0); M[N.starcell_taken + y] = 0xFF; }
    M.fill(8, 0x4500, 0x4500 + 0x200);
    P.trails_record();
  };
  // a bonus round over: a shield whatever happened, and a life if it was won
  P.bonus_over = function* () {
    if (I(N.level_won) & 0x80) P.store(N.lives, I(N.lives) + 1);
    P.store(N.level_won, 0xFF); M[N.shields]++; M[N.shield_on] = 0xFF;
    P.ship_show();
    M[N.coords_got] = 0xFF;
    for (let x = 3; x >= 0; x--) P.store(N.coord1 + x, at(N.coords_earned, x));
    M[N.after_bonus] = 0xFF; M[N.bonus] = 0;
    P.coords_new(); P.screens_clear();
    req(9, 0x1F, 0x12);
    yield* P.level_load();
  };
  P.level_next = function* () {
    M[N.countdown_value] = 0;
    yield* P.starmap();
    P.screens_clear();
    M[N.countdown_value] = 8;
    if (neg(N.to_bonus)) yield* P.level_from(P.random() & 7); else yield* P.level_load();
  };
  P.game_over_check = function* () {
    yield { cp: 0x38ED };
    yield* P.game_over_screen();
    M[N.player1_out + M[N.player]] = 0xFF;
    P.screens_clear(); P.stars_stamp(); P.stars_scatter();
    if (neg(N.two_players) && !(neg(N.player1_out) && neg(N.player2_out))) return;
    if ([N.system, N.system_p1, N.system_p2].some(a => M[a] >= 10)) yield* P.end_prepare();
    throw P.jump();
  };
  P.life_next = function* () {
    P.store(N.glowing, 0);
    if (neg(N.two_players) && !neg(N.swap_done)) { P.player_swap(); if (neg(N.player1_out) || neg(N.player2_out)) M[N.swap_done] = 0xFF; }
    M[N.panel_colours] = 1; M[N.message_no] = 8;
    P.message();
    M[N.new_game] = 0; M[N.countdown_value] = 0;
    P.coords_draw();
    M[N.top_badge] = at(N.player_badges, M[N.player]);
    req(0x16, 0x16, 9);
    yield* P.level_load();
  };
  P.level_load = function* () {
    // the last level done is the end of the game
    if (M[N.level] >= 0x80) { yield* P.game_over_check(); return yield* P.life_next(); }
    yield* P.level_from(M[N.level]);
  };
  P.level_from = function* (n) {
    const p = (neg(N.bonus) ? 0x5080 : 0xE000) + 64 * n;
    P.setWord(N.level_ptr_lo, p);
    for (let y = 0x3F; y >= 0; y--) M[N.lvl_types2 + y] = M[p + y];
    M[N.starcells_left] = M[N.lvl_starcells];
    M[N.flash_starcell] = P.random() & M[N.lvl_starcells];
    for (let x = 3; x >= 0; x--) M[N.starcell_taken + x] = 0;
    M[N.flash_delay] = M[N.lvl_types2] & 15;
    const x = M[N.lvl_flags] & 1 ? P.random() & 3 : 0, type = M[N.lvl_type];
    P.store(N.next_x, at(N.start_cols, x)); P.store(N.view_col, at(N.start_cols, x));
    P.store(N.next_y, at(N.start_rows, x)); P.store(N.view_row, at(N.start_rows, x));
    P.store(N.anim2_src_lo, at(N.anim_lo, type)); P.store(N.anim2_src_hi, at(N.anim_hi, type));
    M[N.gate_sfx_2] = at(N.gate_sound_v2, type); M[N.gate_sfx_3] = at(N.gate_sound_v3, type);
    P.store(N.pattern_slow, 0x3F);
    const turns = neg(N.after_bonus) ? 4 : 2;
    P.store(N.pattern_left, turns); P.store(N.pattern_spin_slow, turns); P.store(N.pattern_spin, 6);
    if (!neg(N.after_bonus) && !(I(N.level_won) & 0x80)) {
      yield* P.wait_fire();
      P.screens_clear();
      M[N.countdown_value] = 8;
      P.ship_show();
      P.store(N.level_won, 0xFF);
    }
    yield { cp: 0x3A72 };
    P.store(N.note_delay, 0); P.store(N.pattern_on, 0xFF);
    P.map_clear();
    // the city grows for a while before the player comes
    if (M[N.lvl_prebuild]) do {
      yield { cp: 0x3A84 }; yield* P.frame_wait(); yield { cp: 0x3A87 };
      P.store(N.erase_done, 0);
      P.cells_erase(); P.workers(); P.cells_place();
    } while (P.dec(N.lvl_prebuild));
    do { yield { cp: 0x3A9C }; yield* P.frame_wait(); yield { cp: 0x3A9F }; } while (I(N.pattern_left));
    if (!neg(N.bonus) && M[N.to_bonus]) { M[N.to_bonus] = 0; if (M[N.system]) yield* P.system_message(); }
    yield* P.level_begin();
  };
  // a new star system, and what to beware of there
  P.system_message = function* () {
    yield { cp: 0x3AB4 };
    yield* P.wait_fire();
    P.store(N.level_won, 0); M[N.shield_on] = 0;
    P.ship_hide();
    M[N.panel_colours] = 1; M[N.message_no] = 9;
    P.message();
    req(3, 9, 0x18);
    yield { cp: 0x3ADB };
    yield* P.wait_fire();
    M[N.after_bonus] = 0;
    P.screens_clear();
    M[N.countdown_value] = 8;
    P.store(N.level_won, 0xFF);
    P.ship_show();
  };
  P.level_begin = function* () {
    yield { cp: 0x3AF3 };
    if (!neg(N.bonus)) M[N.panel_colours] = 1;
    req(0, 0x0A, 0x0B);
    for (let x = 3; x >= 0; x--) { M[N.coords_saved + x] = I(N.coord1 + x); P.store(N.coord1 + x, 0); }
    frames0();
    for (;;) {                                     // the screen flashes
      yield { cp: 0x3B17 };
      const x = I(N.frames);
      if (x >= 16) break;
      border(at(N.level_flash, x));
      yield* P.frame_wait();
    }
    border(0); colours(M[N.lvl_colours]);
    if (!neg(N.bonus)) {
      P.store(N.pattern_on, 0);
      for (let x = 3; x >= 0; x--) P.store(N.coord1 + x, at(N.coords_saved, x));
      P.coords_show(N.coord_index);
    }
    yield { cp: 0x3B83 };
    M[N.home_delay] = M[N.lvl_timer]; M[N.dark_flags] = M[N.lvl_flags];
    P.screens_clear(); P.stars_stamp();
    P.store(N.input_mute, 8);
    P.ship_show();
    M[N.message_no] = 0;
    for (const a of [N.level_won, N.ship_lost, N.level_frozen, N.bonus_frames, N.bonus_steps]) P.store(a, 0);
    yield* P.until(0x3BAF, () => I(N.step_frame) === 0);
  };

  // ---- Off-Duty mode: the pattern to play with
  P.offduty = function* () {
    P.store(N.level_frozen, 0xFF); P.store(N.stopped, 0xFF);
    P.ship_hide(); P.screens_clear();
    P.store(N.fine_y, 0); P.store(N.fine_x, 0);
    yield* P.raster_wait(0x4323);
    P.stars_stamp(); P.stars_scatter();
    M[N.message_no] = 10;
    P.message();
    M[N.paused] = 0;
    for (let y = 7; y >= 0; y--) { P.store(N.pen_count1 + y, 0); P.store(N.pen_count2 + y, 0); P.store(N.pens_lo + y, 0x1B); P.store(N.pens_hi + y, 0x72); }
    P.trails_off();
    P.store(N.pattern_ring, 0); P.store(N.speed, 0); frames0(); P.store(N.coord_chosen, 3);
    yield* P.until(0x4370, () => I(N.sticks) === 0x1F);
    let back = false;
    yield* P.until(0x4376, () => (I(N.sticks) & 0x1F) !== 0x1F || (back = P.key(0x7F, 0x20)) || I(N.frames) >= 0xC8);
    if (!back) yield* P.offduty_play();
    P.ship_show();
    M[N.panel_colours] = 1; P.store(N.offduty_on, 1);
    P.screens_clear();
    io.sidWrite(0x18, 0x0F);
    yield* P.level_begin();
  };
  // until C=; RUN/STOP holds the pattern, any stick lets it go on
  P.offduty_play = function* () {
    M[N.dark_flags] = 0; P.screens_clear(); M[N.dark_flags] = M[N.lvl_flags];
    M[N.panel_colours] = 0;
    io.sidWrite(0x18, 2);
    for (let x = 3; x >= 0; x--) { P.setWord(N.panel_ptr_lo, 0x5400 | at(N.coords_at, x)); M[N.offduty_index] = x; P.panel_char(I(N.coord1 + x)); }
    P.store(N.offduty_on, 0xFF); P.store(N.pattern_on, 0xFF);
    for (;;) {
      yield { cp: 0x43C9 };
      if (P.key(0x7F, 0x20)) return;
      if (P.key(0x7F, 0x80)) { P.store(N.pattern_on, 0); P.setWord(N.panel_ptr_lo, 0x54D2); P.panel_char(0x19); }
      if (!neg(N.pattern_on) && (io.ciaRead(1) & 0x40) === 0) throw P.jump();
      yield { cp: 0x4402 };
      if ((I(N.sticks) & 0x1F) !== 0x1F) P.store(N.pattern_on, 0xFF);
    }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
