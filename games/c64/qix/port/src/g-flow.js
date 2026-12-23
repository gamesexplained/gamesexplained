// The run of the game: the start, the rounds, the main loop, deaths, claims, the end of a level.
(function (root) {
'use strict';
root.QixGroups.flow = function (P) {
  const M = P.M, io = P.io, REST = P.REST;

  // ---- waits
  P.wait_bottom_sprites_off = function* () { io.vicWrite(0x30, 0); yield { cp: 0x9058, line: 251 }; io.vicWrite(0x15, 0); };
  P.wait_frames = function* (n) { for (; n; n--) yield { cp: 0x1A89, line: 256, after: true }; };   // wait_48 and its entries
  // true when the stick or fire was used; false after a count of 256 turns on the lines whose low byte is 0
  P.wait_frames_or_input = function* () {
    if (P.irq(0x1B96)) return true;
    yield { cp: 0x8206, frames: 22 };
    return false;
  };

  // ---- the start-up, and what the crack's loader leaves for it: the drive's number, PAL or NTSC
  P.game_entry = function* () {
    M[0xFFFA] = M[0x0318] = 0x80; M[0xFFFB] = M[0x0319] = 0x11;
    return 'game_boot';
  };
  P.game_boot = function* () {
    yield { cp: 0x8013 };
    P.sei();
    if (M[0xBA] !== 9) M[0xBA] = 8;
    M[0x1550] = M[0xBA];
    M[0x1551] = M[0x02A6];
    // the music's start of a frame: LDA #$06, which skips one in six, or on PAL a branch past it
    const pal = M[0x02A6] & 1;
    M[0x410D] = pal ? 0xF0 : 0xA9; M[0x410E] = pal ? 5 : 6;
    yield* P.title_screen_setup();
    yield* P.show_title_picture();
    P.shuffle_tunes(); P.next_tune(); P.fill_pattern_pick();
    return ['title_loop', 10];
  };

  // ---- a game
  P.game_start = function* () { yield* P.new_game(); return 'next_round'; };
  P.next_round = function* () { P.sei(); yield* P.round_setup(); return 'round_start'; };
  P.startLevel = 1;                                 // the page's level picker sets another
  P.new_game = function* () {
    P.sei();
    yield* P.wait_bottom_sprites_off();
    io.vicWrite(0x11, 0);
    yield* P.clear_play_memory();
    P.copy_bitmap_down(); yield REST;
    P.clear_player_state();
    P.irq_play_install();
    M[0x026E] = M[0x1567]; M[0xB7] = P.startLevel;
    for (let a = 0x155C; a <= 0x1565; a++) M[a] = 0;
    M[0x8DB6] = 0; M[0x02B3] = M[0x02B2] = 0x80;
    yield* P.round_setup();
    P.qix_reset();
    P.draw_status();
    io.vicWrite(0x16, 0xD8);
    io.vicWrite(0x18, io.vicRead(0x18) | 8);
    io.cia2Write(0, io.cia2Read(0) | 3);
    for (const a of [0x1F90, 0x1F93]) { M[a] = 0x50; M[a + 1] = 0xC3; M[a + 2] = 0; }
    M[0x0291] = 0;
    yield* P.sprites_reset();
    P.save_player1_state();
  };
  P.round_setup = function* () {
    M[0x33] = M[0x1569];
    for (const a of [0x0A, 0x91D8, 0xA5, 0xA6, 0x1559, 0x155A, 0x020A, 0x0203]) M[a] = 0;
    const x = M[0x1576] - M[0x1575] >> 1, y = M[0x1578];
    M[0x31] = M[0x29] = x; M[0x32] = M[0x2A] = y;
    P.line_walkers_reset(x, y, 1);
    P.qix_reset();
    P.sprite_colours_init();
    yield* P.clear_play_memory();
    yield* P.sparx_start_point();
    M[0x0205] = M[0x121B + (P.random() & 0x1F)];
    P.fill_pattern_pick();
    M[0x028F] = M[0x0290] = 0; M[0x154D] = 0; M[0x0202] = 0;
  };
  P.round_start = function* () {                    // $8A24
    yield { cp: 0x8A24 };
    P.cli();
    yield* P.wait_bottom_sprites_off();
    io.vicWrite(0x11, 0x3B);
    M[0x0A] = 0; M[0x91D8] = 0;
    yield* P.sound_off_quick();
    P.level_params();
    P.draw_status(); P.draw_lives();
    yield* P.sparx_start_point();
    P.play_sfx(1);
    yield* P.round_intro();
    yield* P.sprites_reset();
    M[0x1559] = M[0x155A] = M[0x5E] = 0;
    M[0x9122] = 0x20;
    P.timer_bar_init();
    return 'fill_done';
  };
  P.fill_done = function* () {                      // $8A60: after each claim, and at the start
    P.cli();
    P.fill_vars_reset();
    P.marker_place();
    P.fill_plane(0, 0x60, 0);
    P.draw_status();
    return 'level_loop';
  };
  P.level_loop = function* () {
    for (;;) {
      yield { cp: 0x8A73 };
      P.store(0xB2, 1); M[0x28] = 0;
      P.qix_step(); P.check_death();
      yield { cp: 0x8A81 };
      P.enemies_step(); P.check_death();
      yield { cp: 0x8A87 };
      P.fuse_tick(); P.check_death();
      io.vicWrite(0x27, M[0x23] & 0x80 && !(M[0x154D] & 0x80) ? 2 : 1);
      yield { cp: 0x8A9D };
      P.timer_bar_tick();
      P.cli();
      yield { cp: 0x8AA5, until: () => M[0xB2] & 0x80 };
      if (!M[0x8B08]) P.marker_step();
      yield { cp: 0x8AAD };
      P.check_death();
      if (M[0x8B08]) { M[0x8B08]--; P.draw_step(); }
      yield { cp: 0x8ABB };
      P.check_death();
      yield* P.after_claim();
    }
  };
  P.check_death = () => { if (M[0x1E] & 0x80) throw P.jump('life_lost'); };

  // ---- the panel's bar, which counts the Sparx in
  P.timer_bar_init = () => {
    if (M[0x91D8] & 0x80) return;
    P.timer_bar_reset();
    let p = P.word(0x06);
    for (let r = 0; r < 24; r++, p += 0x140) for (let y = r ? 0 : 1; y < 8; y++) M[p + y] = M[p + y] & 0x0F | 0x50;
    P.timer_bar_reset();
  };
  P.timer_bar_reset = () => { P.setWord(0x06, 0x2258); P.setWord(0x08, 0x3F18); M[0xA1] = 1; M[0xA2] = 7; M[0xA3] = 0x80; M[0xA4] = 0x60; };
  P.timer_bar_tick = () => {
    if (M[0x91D8] & 0x80) return;
    M[0xA4]--;
    if (!(M[0xA4] & 0x80)) return;
    M[0xA4] = M[0x1553] & 0x80 || M[0x6C] & 0x40 ? 3 : M[0x6C] & 0x80 ? 5 : 7;
    M[0xA3] ^= 0x80;
    if (M[0xA3] & 0x80) P.timer_bar_eat_bottom(); else P.timer_bar_eat_top();
  };
  P.timer_bar_eat_top = () => {
    let y = M[0xA1];
    const p = P.word(0x06) + y;
    if (!M[p]) return;
    M[p] &= 0x0F;
    if (++y > 7) { P.addWord(0x06, 0x140); y = 0; }
    M[0xA1] = y;
  };
  P.timer_bar_eat_bottom = () => {
    let y = M[0xA2];
    const p = P.word(0x08) + y;
    if (!M[p]) return P.timer_bar_empty();
    M[p] &= 0x0F;
    if (--y < 0) { P.addWord(0x08, -0x140); y = 7; }
    M[0xA2] = y;
  };
  P.timer_bar_empty = () => {
    M[0x0A]++;
    if (M[0x1553] & 0x80) return;
    if (M[0x0A] >= M[0x91D9]) M[0x91D8] = 0x80;
    P.timer_bar_init();
    if (M[0x0A] !== M[0x91D6] || !(M[0x159B] & 0x80)) return;
    M[0x94] = M[0x92] = M[0xB587]; M[0x95] = M[0x93] = M[0xB588];
    P.store(0x8813, 0xFF);
    P.play_sfx(5);
  };

  // ---- a life lost
  P.life_lost = function* () {
    P.fuse_off();
    P.timer_bar_init();
    M[0x154D] = 0;
    P.play_sfx(9);
    yield* P.wait_bottom_sprites_off();
    P.unwind_line(); P.unwind_trail();
    yield* P.marker_burst();
    P.marker_reset();
    yield* P.sound_off_quick();
    M[0x0202] = 0x80;
    if (!M[0x026E] && !(M[0x1553] & 0x80)) {
      yield* P.msg_game_over();
      if (!(M[0x159A] & 0x80) || M[0x8DB6] & 0x80) return 'reload_alien';
      M[0x8DB6] = 0x80;
      yield* P.switch_player();
    } else if (M[0x159A] & 0x80 && !(M[0x8DB6] & 0x80)) yield* P.switch_player();
    P.marker_reset();
    return 'round_start';
  };
  P.switch_player = function* () {
    M[0x1552] = M[0x1552] === 0x31 ? 0x32 : 0x31;
    P.copy_2000_to_E000(); yield REST;
    yield* P.redraw_panel_edges();
    yield* P.msg_get_ready();
    P.sei();
    P.swap_player_state();
    P.cli();
    P.level_params();
    P.draw_status();
    P.copy_C000_to_6000();
    yield* P.redraw_panel_strips();
    P.copy_E000_to_C000();
    yield* P.rebuild_bitmap();
  };
  P.swap_player_state = () => {
    for (let y = 2; y < 256; y++) for (const [a, b] of [[y, 0x5E00 + y], [0x0200 + y, 0x5F00 + y]]) { const v = M[a]; M[a] = M[b]; M[b] = v; }
  };
  P.save_player1_state = () => { for (let y = 2; y < 256; y++) { M[0x5E00 + y] = M[y]; M[0x5F00 + y] = M[0x0200 + y]; } };
  P.clear_player_state = () => {
    for (let y = 2; y < 256; y++) M[y] = M[0x5E00 + y] = M[0x0200 + y] = M[0x5F00 + y] = 0;
    M[1] = 0x35; M[0] = 0x2F;
  };
  // the $E000 plane made again from the bitmap: colour 3 stays the edge, any other is filled ground
  P.rebuild_bitmap = function* () {
    M[0x0A] = 0; M[0x91D8] = 0; M[0x57] = M[0x5B] = 0;
    for (let h = 0x3F; h >= 0x20; h--) { P.rebuild_page(h, h === 0x3F ? 0x40 : 0x100); if (!(h & 3)) yield REST; }
    M[0x58] = 0x1F; M[0x5C] = 0xDF; M[0x4E] = 0x80;
    yield* P.draw_border();
  };
  P.rebuild_page = (h, n) => {
    for (let y = n - 1; y >= 0; y--) {
      const v = M[h << 8 | y];
      let w = 0;
      for (let x = 0; x < 4; x++) { const m = M[0x150B + x]; if (v & m) w |= (v & m) === m ? m : M[0x150F + x]; }
      M[(h | 0xC0) << 8 | y] = w;
    }
  };

  // ---- a line closed
  P.after_claim = function* () {
    P.check_death();
    if (!(M[0x28] & 0x80)) return;
    P.fuse_off();
    P.play_sfx(M[0x23] & 0x80 && !(M[0x154D] & 0x80) ? 8 : 7);
    M[0x70] = M[0x71] = M[0x8EB7] = M[0x8EB8] = 0;
    P.finish_line();
    if (M[0xBB] & 0x80) {
      P.split_mark();
      yield* P.split_test();
      P.split_unmark();
      if (M[0xAB] & 0x80) {                         // the two Qix parted: the level is won
        M[0x0291]++;
        P.walker_pair_a(); P.walker_pair_b(); P.walker_pair_c();
        yield* P.wait_bottom_sprites_off();
        throw P.jump('level_end');
      }
    }
    throw P.jump('claim_wait');
  };
  P.claim_wait = function* () {
    for (;;) {
      yield { cp: 0x8E08 };
      if (yield* P.fill_find_side()) return 'claim_check';
      yield* P.fill_start();
    }
  };
  P.claim_check = function* () {
    const pct = Math.min(P.score_fill(), 0x63);
    M[0x020A] = pct;
    if (pct < M[0xB8]) {
      const lives = M[0x026E];
      P.draw_status();
      if (lives !== M[0x026E]) yield* P.wait_frames(48);
      return 'fill_done';
    }
    const over = pct - M[0xB8];
    if (over) {                                     // 1,000 for each per cent over
      const n = over * 1000;
      M[0x8E5F] = n;
      P.add_bonus(n & 255, n >> 8 & 255);
    }
    return 'level_end';
  };
  P.score_fill = () => {
    let n = P.word(0x70) >> 1;
    if (M[0x154D] & 0x80 || !(M[0x23] & 0x80)) n *= 2;
    // twice for each split of the Qix, with a slip: only the low byte is doubled
    for (let i = M[0x0291]; i; i--) n = (n & 0xFF00) + (n & 255) * 2 & 0xFFFF;
    P.setWord(0x70, n);
    const one = M[0x1552] === 0x31, total = one ? 0x155C : 0x155E;
    P.setWord(total, P.word(total) + P.word(0x8EB7) + 1);   // one more, from the carry the test of the player left
    return P.add_score();
  };
  P.add_score = () => {
    const one = M[0x1552] === 0x31, a = one ? 0x1560 : 0x1563;
    const n = (M[a] | M[a + 1] << 8 | M[a + 2] << 16) + P.word(0x70);
    M[a] = n; M[a + 1] = n >> 8; M[a + 2] = n >> 16;
    return M[one ? 0x155D : 0x155F];
  };
  P.add_bonus = (a, x) => P.setWord(0x028F, P.word(0x028F) + a + (x << 8));

  // ---- the end of a level
  P.level_end = function* () {
    yield* P.sound_off_quick();
    P.timer_bar_init();
    yield* P.wait_bottom_sprites_off();
    M[0x70] = M[0x028F]; M[0x71] = M[0x0290];
    P.add_score();
    const lives = M[0x026E];
    P.draw_status();
    if (lives !== M[0x026E]) yield* P.wait_frames(48);
    return 'level_complete';
  };
  P.level_complete = function* () {
    P.timer_bar_init();
    M[0x1B95] = 0;
    const a = M[0x1552] === 0x31 ? 0x155C : 0x155E;
    M[a] = M[a + 1] = 0;
    M[0x1880] = P.next_tune();
    if (M[0x1553] & 0x80) { yield* P.msg_game_over(); return 'reload_alien'; }
    yield* P.clear_message_cells();
    yield* P.level_summary();
    P.copy_music_to_E000(); yield REST;
    yield* P.sound_off_quick();
    P.music_stop();
    P.sei();
    M[0xFFFE] = 0x88; M[0xFFFF] = 0x16;
    P.cli();
    P.music_halt();
    P.music_start(M[0x1880]);
    P.store(0x1881, 0xFF);
    yield { cp: 0x163B };
    // the tune, until fire or its end; some seconds in, the hint for the levels to come
    const fire = () => (io.ciaRead(0) ^ io.ciaRead(1)) & 0x10;
    const done = () => fire() || !M[0x1881];
    let left = P.LEVEL_WAIT;
    const waited = () => (io.levelWaited ? io.levelWaited() : --left <= 0);
    let hint = false;
    while (!(hint = waited()) && !done()) yield;
    if (hint) {
      yield { cp: 0x1654 };
      yield* P.level_messages();
      while (!done()) yield;
    }
    yield { cp: 0x1666 };
    M[0x8836] = 0;
    yield* P.sound_off();
    P.music_halt();
    for (let y = 0; y < 256; y++) { M[0x6000 + y] = M[y]; M[0x6100 + y] = M[0x0200 + y]; }
    yield* P.load_taito();
    return 'next_level';
  };
  P.LEVEL_WAIT = 26250;                             // $163F's count of turns, in lines of the screen
  P.next_level = function* () {
    P.sei();
    P.irq_play_install();
    M[1] = 0x35; M[0] = 0x2F;
    yield* P.wait_bottom_sprites_off();
    io.vicWrite(0x11, 0x3B); io.vicWrite(0x16, 0xD8); io.vicWrite(0x18, 0x18);
    io.cia2Write(0, io.cia2Read(0) | 3);
    if (M[0x1553] & 0x80) return 'reload_alien';
    for (let y = 0; y < 256; y++) { M[y] = M[0x6000 + y]; M[0x0200 + y] = M[0x6100 + y]; }
    M[0xB7]++;
    yield* P.redraw_panel_edges();
    return 'next_round';
  };

  // ---- the loads. The game reads its own files again after a game, a demonstration and a level
  P.reload_alien = function* () {
    yield* P.sound_off_quick();
    P.music_stop();
    if (!(M[0x1553] & 0x80)) P.high_score();
    P.load_prepare();
    M[0x15CF] = 2;
    P.load('ALIEN');
    return 'game_entry';
  };
  P.high_score = () => {
    const n = a => M[a] | M[a + 1] << 8 | M[a + 2] << 16, best = Math.max(n(0x1560), n(0x1563), n(0x5DF0));
    M[0x5DF0] = best; M[0x5DF1] = best >> 8; M[0x5DF2] = best >> 16;
  };
  P.load_taito = function* () { P.load_prepare(); M[0x15CF] = 2; P.load('TAITO'); };
  const ALIEN = [[0x0800, 0x1160], [0x1180, 0x1FE8], [0x4000, 0x5D51], [0x6000, 0xB6A8], [0xB800, 0xBC39], [0xBD00, 0xC853], [0xCA00, 0xE000]];
  // A file's bytes put where the loader puts them. TAITO's 257 go to $6200, where nothing reads them
  P.load = name => {
    if (io.loading) io.loading(name);
    if (name === 'ALIEN') for (const [a, b] of ALIEN) M.set(P.disk.subarray(a, b), a);
    else if (name === 'SCENE') M.set(P.disk.subarray(0x6000, 0x7F40), 0x6000);
  };
  P.load_prepare = () => {
    P.sei();
    P.irq_play_install();
    M.fill(0, 0x02, 0x100); M.fill(0, 0x0200, 0x0300);
    io.vicWrite(0x15, 0); io.vicWrite(0x30, 0);
    M[1] = 0x36; M[0] = 0x2F;
    io.vicWrite(0x1A, 0xF0); io.vicWrite(0x19, 0xF0);
    for (let y = 0; y <= 0x10; y++) M[0x0280 + y] = M[0x1B64 + y];
    for (let y = 0; y <= 0x1F; y++) M[0x0314 + y] = M[0x1B75 + y];
    M[0xBA] = M[0x1550]; M[0x02A6] = M[0x1551];
  };

  // ---- the game's own crash screen, for a search that runs out of room; then the start again
  P.fatal_error = function* ({ code, at }) {
    M[0xC000] = code; M[0xC001] = at; M[0xC002] = at >> 8;
    P.sei();
    io.vicWrite(0x30, 0);
    yield* P.clear_message_cells();
    P.print_at(0x2F68, 0x19DE);
    P.print_char(0x3F); P.print_number(M[0xC000], 0, 0);
    P.print_at(0x2E28, 0x19E4);
    P.print_char(0x3E); P.print_number(M[0xC001], M[0xC002], 0);
    io.vicWrite(0x11, 0x3B); io.vicWrite(0x16, 0xD8); io.vicWrite(0x18, 0x18);
    // the border runs through its colours a line at a time, 256 times over, then 128 of that
    for (M[0x1881] = 0x80; M[0x1881]; M[0x1881]--) for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { yield { cp: 0x19CD, line: x }; io.vicWrite(0x20, x); }
    // The game goes to $8013 from here, for code at $C7ED that its first game has wiped, and falls
    // over. The port reads its file again first, as after any game
    if (io.crashed) io.crashed();
    P.load('ALIEN');
    return 'game_entry';
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
