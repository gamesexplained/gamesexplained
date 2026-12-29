// The title: its three pages in turn, its keys, the demonstration, the high scores and the way into
// a game and out of it.
(function (root) {
'use strict';
root.DeltaGroups = root.DeltaGroups || {};
root.DeltaGroups.title = function (P) {
const V = root.DeltaVars, { M, io } = P;
const exit = () => P.irq_exit();

// ---- the start of the program, with the interrupt held off
P.game_entry = () => {
  io.ciaWrite(0x0E, 0);
  M[V.BAND] = 0x88; M[V.BAND + 1] = 0x18;
  for (const [r, v] of [[0x11, 0], [0x12, 0x2E], [0x1A, 0x81], [0x20, 0], [0x21, 0], [0x15, 0xFF], [0x1C, 0xFF], [0x18, 0x12], [0x16, 7]]) io.vicWrite(r, v);
  io.cia2Write(2, 0x3F); io.cia2Write(0, 0x96);
  P.clear_screen(); P.title_init(); P.title_state_reset();
  io.vicRead(0x1E);
  P.set_tune(0x0B);
};
P.title_init = () => {
  M[0x11A9] = 1; M[V.KEY_LATCH] = 1;
  P.sprites_clear_xy(); M[V.XHI] = 0; M[V.X] = 0;
  M[V.OPTIONS_SHOWN] = 0; P.fill(V.PAGE_STATE, V.PAGE_STATE + 2, 0); M[V.DEMO] = 0;
  P.reset_1110_block(); P.clear_bullets(); P.char_ptrs_park();
  M[V.LAUNCH] = 0; P.setWord(0x3B86, 0x1768);                  // the banner drawer leaves the interrupt when done
};
P.title_state_reset = () => {
  M[V.TITLE_STEP] = 2; M[V.TITLE_PAGE] = 2;
  for (const a of [V.SHOP, V.IN_STAGE, 0x0FAF, V.TITLE_OUT, V.FADE_OUT, V.TITLE_IN, V.FADE_IN, 0x0FCF, 0x114D, V.MULTI1, V.MULTI2, 0x1084, V.HIDE_ICONS, 0x0F2D, 0x0FAD, 0x0FAE, V.ICON_COLOUR]) M[a] = 0;
  P.fill(V.COLOUR, V.COLOUR + 7, 0); P.fill(0x0FC8, 0x0FCB, 0);
  M[V.TOP_LINE] = 0x4C; M[V.TOP_BAND] = 0x64;
  P.setWord(0x3BB4, 0xF7B0); M[0x3765] = 0x82; P.setWord(0x376B, 0x0FCB);
  P.clear_slot_tables();
};
P.reset_1110_block = () => {
  P.fill(V.UP_LEFT, V.DOWN_AT, 0x80);
  for (const a of [0x12D0, 0x12D1, V.BURST, 0x110C, 0x110D, 0x110E]) M[a] = 0;
  M[V.SHOTS_LEFT] = 3;
};
P.clear_slot_tables = () => {
  for (let x = 7; x; x--) for (const a of [0x0EFF, 0x0F2F, 0x0F36, 0x0F45, 0x0F25, 0x0F1B, 0x9FC1, 0x1229, 0x1230, 0x9FCA, 0x9FD1, 0x9FD9]) M[a + x] = 0;
  M[V.BLINKS] = 0; M[V.CREDITS] = 0; M[V.PAUSED] = 0;
};

// ---- the pages in turn: shown, faded, and the next one's picture copied in
P.jmp_955b = () => {
  if (!M[V.DEMO]) return P.interlude_step(M[V.TITLE_STEP]);
  M[0x0FAF] = 1;                                               // the demonstration's weapons fly
  return P.lasers_move();
};
P.interlude_step = y => {
  if (y === 0) { if (--M[0x0FAF] === 0) M[V.TITLE_STEP] = 1; }
  else if (y === 1) { M[V.FADE_OUT] = 1; M[V.TITLE_OUT] = 1; M[V.TITLE_STEP]++; }
  else if (y === 2) {
    if (!M[V.FADE_OUT]) {
      const page = (M[V.TITLE_PAGE] + 1) % 3;
      M[V.TITLE_PAGE] = page; M[V.FRAME_HOLD] = 1; M[0x117F] = 1; M[V.PAGE_STATE + page] = 1; M[V.TITLE_STEP]++;
      P.sprites_clear_xy();
    }
  } else if (y === 3) {
    const page = M[V.TITLE_PAGE];
    if (!M[V.PAGE_STATE + page]) {
      M[0x117F] = 0; M[V.FADE_IN] = 1; M[V.TITLE_IN] = 1;
      M[0x1187] = M[0x0FEB + page]; M[0x1183] = M[0x1186] = M[0x0FEE + page]; M[0x1167] = M[0x1004 + page]; M[0x1166] = M[0x116B] = M[0x1007 + page];
      P.ship_reset_position(); M[V.TITLE_STEP]++;
    }
  } else if (!M[V.FADE_IN]) { M[V.TITLE_STEP] = 0; return P.demo_start(); }
  return P.banner_draw_step();
};
P.interlude_page_step = () => {
  const page = M[V.TITLE_PAGE], s = M[V.PAGE_STATE + page];
  const lines = (colour, from) => { M[V.PAGE_STATE + page]++; M[0x3B92] = colour; P.cursor_reset(); for (let i = 0; i < 4; i++) M[V.BANNER_LINES + i] = M[from + 4 * page + i]; };
  if (s === 1) { M[0x43E3] = 1; return page === 0 ? P.copy_sprite_rows_a() : page === 1 ? P.copy_sprite_rows_b() : P.copy_sprite_rows_c(); }
  if (s === 2) lines(0x40, 0x1040);
  else if (s && !M[V.DRAW_BANNER]) { if (s === 3) lines(0x4A, 0x104C); else M[V.PAGE_STATE + page] = 0; }
  return P.jmp_955b();
};

// ---- the demonstration: joystick input recorded for eight frames a byte
P.demo_start = () => {
  if (M[V.TITLE_PAGE] === 2) {
    M[V.GROUP_SIZE] = 7; P.enemies_clear();
    M[V.DEMO_TICK] = 0; M[V.DEMO_AT] = 0; M[V.OWNED + 3] = 0; M[V.SHOP] = 0;
    P.purchase_state_clear();
    M[V.DEMO] = 1; M[0x0F91] = 0x1F; M[V.CREDITS] = 3;
    P.setWord(0x8089, 0xB991); P.setWord(0x8152, 0xB991);
    M[V.WAVE] = 0xFF; P.setWord(V.NEXT_GROUP, 0xABF0);
  }
  return P.banner_draw_step();
};
P.demo_joystick_patch = () => { P.setWord(0x3389, 0x0F90); };
P.demo_input_step = () => {
  if (!M[V.DEMO]) return exit();
  let y = M[V.DEMO_TICK] + 1;
  if (y === 8) { M[V.DEMO_AT]++; y = 0; }
  M[V.DEMO_TICK] = y;
  const v = M[0x9F40 + M[V.DEMO_AT]];
  if (v === 0xFF) { M[V.DEMO] = 0; return exit(); }
  M[0x0F91] = v;
  P.demo_joystick_patch(); P.read_joysticks();
  return exit();
};
P.demo_ship_move = () => (M[V.DEMO] ? P.ship_move() : P.xhigh_rebuild());
P.title_icon_collisions = () => { M[V.TOUCH] = io.vicRead(0x1E); return P.ship_icon_test(); };

// ---- the keys
const row = v => { io.ciaWrite(0, v); return io.ciaRead(1); };
P.scan_title_keys = () => {
  P.fill(0x43D0, 0x43D3, 0);
  const v = row(0xFE);
  if (!(v & 0x10)) M[0x43D0] = 1;                              // F1
  if (!(v & 0x20)) M[0x43D1] = 1;                              // F3
  if (!(v & 0x40)) M[0x43D2] = 1;                              // F5
  if (!(row(0x7F) & 0x10)) M[0x43D3] = 1;                      // Space
  io.ciaWrite(0, 0xFF);
};
P.irq_title_keys = () => {
  if (M[V.LAUNCH]) return exit();
  P.scan_title_keys();
  if (M[V.KEYBOARD]) P.read_keys(); else P.joystick_read_real();
  const held = M[V.KEY_LATCH];
  if (M[V.FIRE]) return held ? exit() : P.title_start_game();
  if (M[0x43D3]) return held ? exit() : P.title_key_latch();
  if (M[0x43D0]) return held ? exit() : P.title_toggle_f1();
  if (M[0x43D1]) return held ? exit() : P.title_toggle_f3();
  if (M[0x43D2]) return held ? exit() : P.title_toggle_f5();
  M[V.KEY_LATCH] = 0;
  if (M[V.OPTIONS_SHOWN]) M[V.OPTIONS_SHOWN]--;
  return exit();
};
P.title_key_latch = () => { M[V.OPTIONS_SHOWN] = 0xFF; M[V.KEY_LATCH] = 1; return exit(); };
P.title_toggle_f1 = () => { M[V.TWO_PLAYERS] ^= 1; return P.title_key_latch(); };
P.title_toggle_f3 = () => { M[V.KEYBOARD] ^= 1; return P.title_key_latch(); };
P.title_toggle_f5 = () => { M[V.EFFECTS] ^= 1; return P.title_key_latch(); };
P.title_start_game = () => { M[V.LAUNCH] = 1; M[V.OPTIONS_SHOWN] = 0; return P.start_mark_bullets(); };
P.start_mark_bullets = () => { for (const p of [0x4D, V.BEAM1, V.BEAM2]) M[P.word(p) + 1] = 0x2E; return exit(); };
P.read_controls = () => (M[V.KEYBOARD] ? P.read_keys() : P.read_joysticks());
P.read_keys = () => {
  P.fill(V.FIRE, V.RIGHT, 0);
  if (!(row(0xFE) & 2)) M[V.FIRE] = 1;                         // Return
  if (!(row(0xFD) & 2)) M[V.UP] = 1;                           // W
  if (!(io.ciaRead(1) & 4)) M[V.LEFT] = 1;                     // A
  if (!(row(0xFB) & 4)) M[V.RIGHT] = 1;                        // D
  if (!(io.ciaRead(1) & 0x80)) M[V.DOWN] = 1;                  // X
};
P.joystick_read_real = () => { P.setWord(0x3389, 0xDBFF); return P.read_joysticks(); };
P.read_joysticks = () => {
  io.ciaWrite(0x0D, 0x7F);
  P.fill(V.FIRE, V.RIGHT, 0);
  const from = P.word(0x3389);                                 // the ports, or the demonstration's input
  for (let y = 2; y; y--) {
    const v = P.rd(from + y);
    M[0x10FF] = v;
    if (!(v & 0x10)) M[V.FIRE] = 1;
    for (let b = 0; b < 4; b++) if (!(v & 1 << b)) M[V.UP + b] = 1;
  }
  io.ciaWrite(0x0D, 0x81);
};

// ---- into a game
P.game_start_scores = () => {
  P.fill(V.SCORE + 1, V.SCORE + 5, 0); P.fill(V.PENDING + 1, V.PENDING + 6, 0); P.fill(0x9FB8, 0x9FBE, 0); M[0x9FC9] = 0;
  M[V.PLAYER] = 1;
  if (M[V.TWO_PLAYERS]) { M[V.LIVES] = 3; M[V.OTHER_LIVES] = 3; P.draw_lives(); } else { M[V.LIVES] = 0; P.draw_lives(); M[V.LIVES] = 3; }
  P.draw_score(); M[V.PLAYER]--; P.draw_score(); P.draw_lives();
  return exit();
};
P.interlude_game_start = y => {
  if (y === 2) {
    if (!M[V.FADE_OUT]) { P.banner_player_setup(); M[V.LAUNCH]++; P.play_patches_on(); M[V.BANNER_HOLD] = 0; M[V.DRAW_BANNER] = 1; M[0x117F] = 1; }
    return exit();
  }
  if (M[V.DRAW_BANNER]) return P.banner_draw_step();
  P.wave_setup_start();
  M[V.STAGE_START] = 1; M[V.RESTART] = 1; M[V.TIMER_HI] = 1; M[0x0FFF] = 1;
  P.set_tune_request(1);
  M[V.TIMER] = 0x60; M[V.SHIP_HIT] = 3; M[V.LAUNCH] = 0;
  return exit();
};
P.wave_setup_start = () => {
  M[V.IN_STAGE] = 1; M[V.TOP_LINE] = 0xF3; M[V.TOP_BAND] = 0xD0;
  P.set_stage_rows_y(0);
  for (const a of [0x1229, V.ROWS_WANTED, V.STAGE, 0x114D, V.CLEARED]) M[a] = 0;
  P.purchase_reset(); P.reset_1110_block(); P.char_ptrs_park(); P.clear_bullets();
  M[V.MID_LINE] = 0xC5; M[V.MID_BAND] = 0x44; M[0x1183] = 0x0B; M[0x1186] = 0x0B; M[0x1187] = 0x0C;
  M[V.WAVE_SAVED] = 0xFF; M[0x9FC1] = 0xFF; P.setWord(V.SAVED_GROUP, 0xAE38); P.setWord(0x9FBF, 0xAE38);
  P.sprites_clear_xy(); M[V.XHI] = 0; M[V.X] = 0;
  M[0x0F2D] = 0x0E; M[V.ICON_COLOUR] = 0x0E;
  P.setWord(0x3B86, 0x3C7A); P.setWord(0x3389, 0xDBFF);        // the banner drawer goes on to the orbiter; the real joysticks
  P.set_speed_jumps();
  for (const a of [V.ANY_HIT, V.WAVE_TIME, V.HIDE_ICONS, V.TOUCH, 0x1117, 0x112B]) M[a] = 0;
  M[V.FRAME_HOLD] = 1; M[0x43F0] = 1; M[0x43F1] = 1;
};
P.play_patches_on = () => {
  M[0x3B92] = 0x4A; M[0x3765] = 0x5E; P.setWord(0x376B, 0x105F); M[0x36EE] = 0; M[V.PLAYING] = 0; M[0x2A06] = 0xA9; M[0x2A19] = 0xA9;
  P.clear_slot_tables();
};
P.set_stage_rows_y = y => { M[V.ROWS] = y; M[V.LOOPS] = y; M[V.LOOPS + 1] = y; };

// ---- out of it
P.game_over_begin = () => { M[V.FADE_OUT] = 1; M[V.FADE_ROWS] = 1; M[V.GAME_OVER] = 1; M[V.SHIP_HIT] = 0; return P.xhigh_rebuild(); };
P.game_over_step = () => {
  const y = M[V.GAME_OVER];
  if (y === 0) return P.game_over_wait();
  if (y === 1) {
    if (!M[V.FADE_ROWS] && !M[V.FADE_OUT]) { M[0x0FFF] = 1; M[0x43E3] = 1; P.title_init(); M[V.GAME_OVER]++; }
    return exit();
  }
  P.title_state_reset(); M[V.GAME_OVER] = 0; M[V.PLAYING] = 0;
  return exit();
};
P.game_over_wait = () => (M[V.STAGE_START] === 2 && !M[V.FADE_IN] ? P.stage_gfx_sequence() : P.banner_draw_step());
P.game_over_start = () => {
  M[V.FADE_OUT] = 1; M[V.FADE_ROWS] = 1; M[V.GAME_OVER] = 1; M[V.PLAYING] = 0; M[V.SHIP_HIT] = 0; M[V.SHOP] = 0;
  M[V.TOP_SPEED] = 3; M[V.LOW_SPEED] = 3; P.fill(V.Y, V.Y + 7, 3);
  P.ship_death_weapons(); P.stars_update(); M[V.TUNE] = 0x0C;
  return P.irq_panel_sprites();
};
P.pause_check = () => {
  if (M[V.PAUSED]) return P.paused_step();
  if (M[V.IN_STAGE] && !M[V.SHIP_HIT] && !M[V.CLEARED] && !M[V.LAUNCH] && !M[V.GAME_OVER]) {
    if (row(0x7F) & 0x80) M[V.PAUSE_LATCH] = 0;                // RUN/STOP
    else if (!M[V.PAUSE_LATCH]) {
      M[V.TOP_SPEED] = 0; M[V.LOW_SPEED] = 0; M[V.PAUSED] = 1; M[V.PAUSE_LATCH] = 1;
      return P.pause_delay();
    }
  }
  P.stars_update();
  return P.irq_panel_sprites();
};
P.paused_step = () => {
  const fire = M[V.KEYBOARD] ? !(row(0xFE) & 2) : !(io.ciaRead(0) & 0x10) || !(io.ciaRead(1) & 0x10);
  if (fire) {
    if (M[V.PAUSE_LATCH]) return P.pause_delay();
    M[V.PAUSED] = 0; M[V.PAUSE_LATCH] = 1; M[V.TOP_SPEED] = 3; M[V.LOW_SPEED] = 3;
    P.stars_update();
    return P.irq_panel_sprites();
  }
  M[V.PAUSE_LATCH] = 0;
  if (row(0xFB) & 0x40) return P.pause_delay();                // T
  M[V.PAUSED] = 0;
  return P.game_over_start();
};
P.pause_delay = () => P.irq_panel_sprites();

// ---- the high scores: kept in the letters' alphabet, where 0 is $1D
P.hiscore_insert = () => {
  for (let x = 5; x; x--) M[V.SCORE + x] += 0x1D;
  let at = 0;
  for (; at < 0x40; at += 0x10) {
    M[V.CELL] = at;
    let x = 0;
    while (x < 5 && M[V.SCORE + 1 + x] === M[0xF7EA + at + x]) x++;
    if (x < 5 && M[V.SCORE + 1 + x] > M[0xF7EA + at + x]) break;
  }
  if (at === 0x40) { M[0x12FD] = 0; return; }
  M[0x12FE] = at;
  // the entries below it move down, their fourteen bytes each
  for (let e = 0x20; e >= at; e -= 0x10) for (let i = 14; i; i--) M[0xF7F9 + e + i] = M[0xF7E9 + e + i];
  for (let y = 0; y < 5; y++) M[0xF7EA + at + y] = M[V.SCORE + 1 + y];
  for (let i = 0, from = 0xF0D0 + (M[V.PLAYER] ? 8 : 0); i < 8; i++) M[0xF7F0 + at + i] = M[from + i];
  M[0x12FD] = 1;
};
P.game_over_hiscore_prep = () => {
  M[V.TIMER] = 0x40; M[V.TIMER_HI] = 1; M[V.KEEP_ROWS] = 1; M[V.DEATH] = 1; M[V.STAGE_START] = 1; M[V.NAME_ENTRY] = 1;
  [14, 15, 16, 10].forEach((v, i) => { M[V.BANNER_LINES + i] = v; });
  M[0xFBC7] = M[V.PLAYER] + 0x1E;
  P.banner_text_fb70(); P.hiscore_insert();
  return P.play_frame_tail();
};
const otherPlays = () => M[V.TWO_PLAYERS] && M[V.OTHER_LIVES];
P.hiscore_entry_step = () => {
  const s = M[V.NAME_ENTRY];
  if (s === 0) return P.jmp_1ff5();
  if (s === 1) {
    M[V.NAME_ENTRY] = 0;
    if (!M[0x12FD]) return otherPlays() ? P.next_player_turn() : P.game_over_tune();
    M[V.NAME_SETUP] = M[0x12FD];
    return P.name_entry_tune();
  }
  if (s === 2) return P.name_entry_wait();
  P.read_controls(); P.hiscore_repeat();
  let letter = true;
  if (!M[V.FIRE]) M[V.KEY_LATCH] = 0;
  else if (!M[V.KEY_LATCH]) {
    if (M[0x12FF] + 1 === 8) return P.hiscore_entry_done();
    M[0x12FF]++; M[V.KEY_LATCH] = 1; letter = false;
  }
  if (letter) {
    if (M[0x1170]) { const a = 0xF7F0 + P.hiscore_letter_index(); M[a] = M[a] + 1 === 0x1D ? 0 : M[a] + 1; }
    if (M[0x1171]) { const a = 0xF7F0 + P.hiscore_letter_index(); M[a] = M[a] === 0 ? 0x1C : M[a] - 1; }
    M[0x1170] = 0; M[0x1171] = 0;
  }
  P.hiscore_cursor_pos(); P.hiscore_draw_digit();
  return P.play_frame_tail();
};
P.name_entry_tune = () => { M[V.TUNE] = 0x0C; return P.hiscore_sprites_setup(); };
P.hiscore_sprites_setup = () => {
  M[V.HIDE_ICONS] = M[0x12FD];
  for (let n = 0; n < 8; n++) { M[V.X + n] = M[0x0FC0 + n]; M[V.Y + n] = 0x80; M[V.XHI + n] = 0; M[V.FRAME + n] = n + 0x28; }
  M[0x2F] = 1; M[V.NAME_ENTRY] = 2;
  return P.play_frame_tail();
};
P.name_entry_wait = () => { if (!M[V.NAME_SETUP] && !M[V.FADE_IN]) { M[0x12FF] = 0; M[V.NAME_ENTRY]++; } return P.play_frame_tail(); };
P.name_entry_setup_step = () => {
  const s = M[V.NAME_SETUP];
  if (s === 1) {
    M[V.DRAW_BANNER] = 1; M[V.NAME_SETUP]++; M[V.BANNER_COL] = 0; M[V.BANNER_AT] = 0;
    M[0x11A1] = 0x18; M[0x11A3] = 0x18; P.setWord(0x3BB4, 0xF7B0);
    M[0x11A0] = (M[0x12FE] >> 3) + 7; M[0x11A2] = M[0x11A0] + 1; M[V.KEY_LATCH] = 1;
  } else if (s && !M[V.DRAW_BANNER]) { M[V.NAME_SETUP] = 0; M[V.FADE_IN] = 1; }
  return P.swap_graphics_step();
};
P.hiscore_letter_index = () => M[0x12FE] + M[0x12FF] & 255;
// a direction held repeats: left and right every 6 frames, up and down every 3
P.hiscore_repeat = () => {
  const [flag, tick, n] = M[V.LEFT] ? [0x1171, 0x110B, 6] : M[V.RIGHT] ? [0x1170, 0x110B, 6] : M[V.UP] ? [0x1171, 0x114F, 3] : M[V.DOWN] ? [0x1170, 0x114F, 3] : [0];
  if (flag && ++M[tick] === n) { M[flag]++; M[tick] = 0; }
};
P.hiscore_cursor_pos = () => { M[V.BANNER_COL] = M[0x12FF] & 6; M[V.BANNER_AT] = (M[0x12FF] & 6) / 2 + 8; M[V.DRAW_BANNER] = 1; };
P.hiscore_draw_digit = () => {
  const x = M[0x12FF] & 1 ? 4 : 0, y = (M[0x12FF] & 6) << 5;
  for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) { M[0x4B21 + y + 3 * i + k] = M[0x1172 + x + i + 2 * k]; M[0x4AE1 + y + 3 * i + k] = 0; }
};
P.clear_4be1 = () => { P.fill(0x4BE1, 0x4BE6, 0); };
P.hiscore_entry_done = () => {
  P.clear_4be1(); M[V.NAME_ENTRY] = 0;
  for (let i = 0, to = 0xF0D0 + (M[V.PLAYER] ? 8 : 0); i < 8; i++) M[to + i] = M[0xF7F0 + M[0x12FE] + i];
  return otherPlays() ? P.next_player_tune() : P.game_over_begin();
};
P.jmp_1ff5 = () => (M[V.GAME_OVER] ? P.play_frame_tail() : P.death_or_turn());
P.next_player_tune = () => { M[V.TUNE] = 1; return P.banner_message_setup(); };
P.game_over_tune = () => { M[V.TUNE] = 0x0C; return P.game_over_begin(); };
P.banner_message_setup = () => { P.setWord(0x3BB4, 0xFB70); M[0x43EF] = 1; M[V.DEATH] = 1; M[V.DRAW_BANNER] = 0; M[V.HIDE_ICONS] = 0; return P.xhigh_rebuild(); };
P.death_or_turn = () => { if (!M[0x43EF]) return P.ship_death_step(); M[0x43EF]--; return P.next_player_turn(); };
};
})(typeof window !== 'undefined' ? window : globalThis);
