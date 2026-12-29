// The title, the menu and the demonstration.
(function (root) {
'use strict';
root.QixGroups.title = function (P) {
  const M = P.M, io = P.io, REST = P.REST;

  // ---- the order of the tunes, and the patterns that go with one
  P.shuffle_tunes = () => {
    M[0x16C7] = 9;
    M.fill(0x80, 0x16BD, 0x16C7);
    for (let x = 9; x >= 0; x--) {
      let a;
      do {
        a = ((io.beam ? io.beam() : io.vicRead(0x12) ^ io.ciaRead(4) ^ io.cia2Read(4)) ^ io.sidRead(0x1B)) & 0x0F;
        P.shuffle_turn();
        if (a >= 10) a -= 9;
      } while (M.subarray(0x16BD, 0x16C7).includes(a));
      M[0x16BD + x] = a;
    }
  };
  P.shuffle_turn = () => {};                        // a turn of its loop, for the page's clock
  P.next_tune = () => {
    for (;;) {
      const a = M[0x16BD + M[0x16C7]];
      M[0x16C7]--;
      if (!(M[0x16C7] & 0x80)) return a;
      P.shuffle_tunes();
    }
  };
  P.fill_pattern_pick = () => {
    const x = M[0x16BD + M[0x16C7]] * 16 & 255;
    for (let i = 0; i < 16; i++) { M[0x02A1 - i] = M[0x1000 + (x + i & 255)]; M[0x02B1 - i] = M[0x10B0 + (x + i & 255)]; }
  };

  // ---- the pictures
  const blank = function* () { yield* P.wait_bottom_sprites_off(); io.vicWrite(0x11, 0); };
  const colours = from => {                         // two nibbles a byte: the low ones for the first and third 256 cells
    for (let y = 0; y < 256; y++) {
      const a = M[from + y], b = M[from + 0x100 + y];
      io.colourWrite(y, a & 15); io.colourWrite(0x100 + y, a >> 4); io.colourWrite(0x200 + y, b & 15); io.colourWrite(0x300 + y, b >> 4);
    }
  };
  const showBitmap = function* () { yield* P.wait_bottom_sprites_off(); io.vicWrite(0x11, 0x3B); };
  P.show_title_picture = function* () {
    yield* blank();
    io.vicWrite(0x16, 0xD8); io.vicWrite(0x18, 0x18);
    io.cia2Write(0, io.cia2Read(0) | 3);
    P.title_unpack(); yield REST;
    M[1] = 0x35;
    P.title_colours();
    yield* showBitmap();
  };
  P.title_unpack = () => { M.copyWithin(0x2000, 0x6000, 0x8000); M[0x06] = 0; M[0x07] = 0x80; M[0x08] = 0; M[0x09] = 0x40; };
  P.title_colours = () => { M.copyWithin(0x0400, 0xD400, 0xD800); colours(0xCE00); };
  P.show_menu_picture = function* () {
    yield* blank();
    io.vicWrite(0x20, 0); io.vicWrite(0x21, 0); io.vicWrite(0x16, 0xD8); io.vicWrite(0x18, 0x18);
    P.unpack_menu(); yield REST;
    yield* P.menu_colours();
  };
  // $DB, a count and a value stand for one more copy than the count; any other byte for itself
  P.unpack_menu = () => {
    let from = 0xD800, to = 0x2000;
    M[0x15D2] = 0x40;
    while (to < 0x4000) {
      const b = M[from];
      if (b !== 0xDB) { M[to++] = b; from++; continue; }
      const n = M[from + 1] + 1, v = M[from + 2];
      M.fill(v, to, to + n);
      to += n & 255; from += 3;
    }
    P.setWord(0x06, from); P.setWord(0x08, to);
  };
  P.menu_colours = function* () {
    P.menu_colour_copy();
    M[1] = 0x35;
    yield* showBitmap();
  };
  P.menu_colour_copy = () => { M.copyWithin(0x0400, 0xD000, 0xD400); colours(0xCC00); };
  const bar = () => { M[0x8255] = 0; M[0x8256] = 0; M[0x8257] = 0x7F; M[0x8258] = 0x95; };
  P.title_screen_setup = function* () {
    yield* blank();
    io.vicWrite(0x30, 0); io.vicWrite(0x15, 0);
    P.irq_play_install();
    M[0xFFFE] = 0x0A; M[0xFFFF] = 0x82;
    M[0x1B95] = 0x80;
    bar();
    P.copy_music_to_E000();
    M[1] = 0x35;
    P.cli();
    yield* P.sound_off_quick();
    P.music_halt();
  };
  P.menu_draw = function* () { yield* blank(); io.vicWrite(0x30, 0); io.vicWrite(0x15, 0); bar(); };

  // ---- the title: a tune to its end, then the demonstration
  P.title_loop = function* (tune) {
    yield { cp: 0x8055 };
    P.music_start(tune);
    P.store(0x1881, 0xFF);
    yield { cp: 0x805D };
    P.cli();
    for (;;) {
      do yield; while (!(M[0x1B96] & 0x10) && M[0x1881]);
      if (M[0x1B96] & 0x10) return 'menu_draw_first';
      if (!(yield* P.wait_frames_or_input())) break;
    }
    P.music_halt();
    yield* P.attract_demo();
    yield* P.title_screen_setup();
    yield* P.show_title_picture();
    const next = P.next_tune();
    P.fill_pattern_pick();
    return ['title_loop', next];
  };
  P.menu_start = function* () { yield* P.title_screen_setup(); return 'menu_draw_first'; };
  P.menu_draw_first = function* () {                // $808A
    yield { cp: 0x808A };
    yield* P.menu_draw();
    M[0x8259] = 0;
    yield* P.show_menu_picture();
    while (M[0x1B96] & 0x1F) yield;
    M[0x8255] = 0; M[0x8256] = 0x0A; M[0x8257] = 0x7F; M[0x8258] = 0x95;
    while (M[0x1B96] & 0x10) yield;
    return 'menu_loop';
  };
  const BANDS = [[0x7F, 0x95], [0xA7, 0xBD], [0xCF, 0xE5]];
  P.menu_loop = function* () {
    for (;;) {
      let v;
      do {
        if (!M[0x1881]) yield* P.menu_timeout();
        v = M[0x1B96];
        if (!v) yield;
      } while (!v);
      if (v === 0x10) return 'menu_fire';
      if (v & 2) M[0x8259] = M[0x8259] >= 2 ? 0 : M[0x8259] + 1;
      else if (v & 1) M[0x8259] = M[0x8259] ? M[0x8259] - 1 : 2;
      yield { cp: 0x8114, line: 240 };
      const b = BANDS[M[0x8259]];
      M[0x8257] = b[0]; M[0x8258] = b[1];
      yield* P.wait_frames(16);
    }
  };
  P.menu_timeout = function* () {
    yield* P.wait_frames_or_input(); yield* P.wait_frames_or_input();
    if (yield* P.wait_frames_or_input()) return;
    P.music_start(P.next_tune());
    P.store(0x1881, 0xFF);
    yield { cp: 0x8137 };
  };
  P.menu_fire = function* () {
    const n = M[0x8259];
    M[0x1553] = n === 2 ? 0x80 : 0; M[0x159A] = n === 1 ? 0x80 : 0;
    M[0x8836] = 0;
    yield* P.sound_off();
    P.music_halt();
    P.sei();
    M[0x1552] = 0x31;
    P.fill_plane(0, 0x20, 0); P.fill_plane(0, 0xC0, 0); yield REST;
    M[0x1558] = 0;
    P.shuffle_tunes();
    yield* P.sound_off_quick();
    return 'game_start';
  };

  // ---- the demonstration: a game the program plays to itself from short lists of directions
  const TEXT = { 1: 0xC357, 2: 0xC38A, 3: 0xC3B9, 4: 0xC3C9, 5: 0xC3D9, 6: 0xC3F4, 7: 0xC404, 8: 0xC412, 9: 0xC420, 10: 0xC42F, 11: 0xC452 };
  const text = function* (n) { yield* P.print_inline(TEXT[n]); };   // a second time takes it off again
  P.demo_wait_frame = function* () {
    yield { cp: 0xC4B0, line: 252, after: true };
    if (!(M[0x1B96] & 0x10)) return;
    M[0x0A] = 0; M[0x91D8] = 0; M[0x1E] = 0;
    yield* P.sound_off_quick();
    P.music_stop();
    throw P.jump('menu_start');
  };
  P.demo_wait = function* (n) { for (; n; n--) yield* P.demo_wait_frame(); };
  P.demo_clear = function* () {
    P.fill_plane(0, 0x60, 0);
    yield* P.merge_strip(0x2000, 0x6000, 0, 25);
    yield* P.merge_strip(0x2100, 0x6100, 0x40, 25);
  };
  P.demo_round_vars = function* () {
    yield* P.wait_bottom_sprites_off();
    M[0x1559] = M[0x155A] = M[0x5E] = 0;
    M[0x9122] = 0x20;
    for (let a = 0x15C9; a <= 0x15CE; a++) M[a] = 0x40;
    io.vicWrite(0x10, 0); io.vicWrite(0x17, 0); io.vicWrite(0x1D, 0);
    M[0x0A] = 0; M[0x91D5] = 0; M[0xBD] = 0;
    io.vicWrite(0x1C, 0xFE);
  };
  P.demo_line_done = function* () {
    if (!(M[0x28] & 0x80)) return;
    P.fuse_off();
    P.play_sfx(M[0x23] & 0x80 && !(M[0x154D] & 0x80) ? 8 : 7);
    M[0x70] = M[0x71] = M[0x8EB7] = M[0x8EB8] = 0;
    P.finish_line();
    while (!(yield* P.fill_find_side())) yield* P.fill_start();
    P.fill_vars_reset();
    P.marker_place();
    yield* P.demo_round_vars();
  };
  P.demo_qix_step = () => {
    P.erase_trail1();
    P.qix_colour(); P.qix_pattern();
    const n = M[0x15D0];
    M[0xD3] = M[0x0287] = M[0x0210] = M[0x020C] = M[0xCA00 + n];
    M[0xD5] = M[0x0288] = M[0x0212] = M[0x020E] = M[0xCA80 + n];
    M[0xD4] = M[0x0289] = M[0x0211] = M[0x020D] = M[0xCB00 + n];
    M[0xD6] = M[0x028A] = M[0x0213] = M[0x020F] = M[0xCB80 + n];
    P.draw_qix_line();
    const i = M[0xB5];
    M[0x021E + i] = M[0xD3]; M[0x0232 + i] = M[0xD5]; M[0x0228 + i] = M[0xD4]; M[0x023C + i] = M[0xD6];
    M[0xAF] = i;
    M[0xB5]--;
    if (M[0xB5] & 0x80) M[0xB5] = M[0x156B];
  };
  // a list of n directions with their lengths, each a step of the marker and then turn's work
  P.demo_script = function* (n, ways, lengths, turn) {
    for (M[0x15D0] = 0; M[0x15D0] < n; M[0x15D0]++) {
      P.store(0x2E, M[ways + M[0x15D0]]);
      for (M[0x15D1] = M[lengths + M[0x15D0]]; M[0x15D1]; M[0x15D1]--) {
        P.marker_step();
        if (yield* turn()) return;
      }
    }
  };
  // one step a time, count up to 256
  const until0 = function* (from, step, frames) { for (M[0x15D0] = from; M[0x15D0]; M[0x15D0]++) { if (step) P[step](); yield* P.demo_wait(frames); } };
  P.attract_demo = function* () {
    P.sei();
    yield* P.demo_clear();
    yield* P.sound_off_quick();
    yield* P.wait_bottom_sprites_off();
    io.vicWrite(0x11, 0);
    for (let x = 7; x >= 0; x--) { M[0x07F8 + x] = 0; io.vicWrite(x, 0); io.vicWrite(8 + x, 0); io.vicWrite(0x27 + x, 0); }
    M[0xB7] = 2; M[1] = 0x35;
    io.vicWrite(0x16, 0xD8); io.vicWrite(0x18, 0x18); io.cia2Write(0, 0xC7);
    yield* P.round_setup();
    P.qix_reset(); P.fill_vars_reset();
    yield* P.sprites_reset();
    M[0x1558] = 0;
    yield* P.clear_play_memory();
    M[0x1552] = 0x31; M[0x1553] = 0x40;
    P.copy_panel_glyphs(); P.draw_score_line();
    M[0xFFFE] = 0xCC; M[0xFFFF] = 0xC4;
    P.cli();
    yield* P.sound_off_quick();
    P.music_stop();
    yield* P.wait_bottom_sprites_off();
    io.vicWrite(0x11, 0x3B);
    M[0x0A] = 0; M[0x91D8] = 0;
    P.level_params();
    yield* P.sparx_start_point();
    P.play_sfx(1);
    yield* P.demo_round_intro();
    yield* P.sprites_reset();
    M[0x1559] = M[0x155A] = M[0x5E] = 0; M[0x9122] = 1;
    yield* P.demo_round_vars();
    yield* P.demo_run();
    P.fuse_off();
    M[0x154D] = 0;
    P.play_sfx(9);
    yield* P.wait_bottom_sprites_off();
    yield* P.marker_burst();
    M[0x0A] = 0; M[0x91D8] = 0; M[0x1E] = 0;
    yield* P.sound_off_quick();
    P.music_stop();
    yield* P.redraw_panel_edges();
    P.load_prepare();
    M[0x15CF] = 2;
    P.load('SCENE');
  };
  P.demo_run = function* () {
    yield* text(11);
    P.store(0x2E, 4);
    for (M[0x15D1] = 0x30; M[0x15D1]; M[0x15D1]--) { P.marker_step(); yield* P.demo_wait(2); }
    for (M[0x15D1] = 0x40; M[0x15D1]; M[0x15D1]--) yield* P.demo_wait(3);
    yield* text(11); yield* text(2);
    // a slow box, a fast one
    yield* P.demo_script(3, 0xC31B, 0xC31E, function* () { yield* P.demo_line_done(); yield* P.demo_wait(4); });
    yield* text(2); yield* text(3);
    P.store(0x2E, 0x18);
    for (M[0x15D1] = 0x20; M[0x15D1]; M[0x15D1]--) { P.marker_step(); yield* P.demo_wait(2); }
    yield* text(1);
    yield* P.demo_script(3, 0xC321, 0xC324, function* () { yield* P.demo_line_done(); yield* P.demo_wait(2); });
    yield* text(1); yield* text(4);
    // the Qix, the Sparx, the Spritz, the Fuse, the spiral
    yield* text(10);
    for (M[0x15D0] = 0; !(M[0x15D0] & 0x80); M[0x15D0]++) { P.demo_qix_step(); yield* P.demo_wait_frame(); }
    yield* text(10); yield* text(4); yield* text(3); yield* text(9);
    yield* until0(0xB0, 'walker_pair_a', 2);
    yield* text(8);
    yield* until0(0xC0, 'walker_pair_a', 2);
    P.spritz1_spawn(); P.spritz1_wait(); P.spritz2_spawn(); P.spritz2_wait();
    M[0x1556] = M[0x9C56] = M[0x1557] = M[0x9C57] = 1;
    io.vicWrite(0x1C, io.vicRead(0x1C) & 0xF3);
    M[0xBE] = 0x80;
    yield* until0(0xFE, 'spritz_step', 4);
    for (M[0x15D0] = 0x80; M[0x15D0]; M[0x15D0]--) yield* P.demo_wait_frame();
    yield* until0(0xF9, 'spritz_step', 4);
    yield* text(7);
    yield* until0(0xF8, 'spritz_step', 4);
    const burn = function* () { P.fuse_tick(); yield* P.demo_wait(2); };
    yield* P.demo_script(4, 0xC327, 0xC32B, burn);
    yield* text(6);
    yield* P.demo_script(5, 0xC32F, 0xC334, burn);
    yield* text(5);
    M[0x1E] = 0;
    yield* P.demo_script(14, 0xC339, 0xC347, function* () { if (M[0x1E] & 0x80) return true; yield* burn(); return false; });
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
