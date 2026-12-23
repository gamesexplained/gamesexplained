// The screens round the race ($0800-$0D50, $BE18-$C246, $EFA7-$EFFB, $F2C1-$F4C5): the title with
// its scores, the course menu, the bonus count, the score table and the entry of a name.
(function (root) {
'use strict';
const N = root.BuggyNames;
root.BuggyGroups.title = function (P) {
  const M = P.M, col = P.col;
  const copy = (from, to, n) => { for (let i = 0; i < n; i++) M[to + i] = M[from + i]; };
  const paint = (to, n, c) => { for (let i = 0; i < n; i++) col(to + i, c); };
  const stick = () => P.io.read(0xDC90);
  const BLANK = 0x20, ZERO = 0x30;

  // --- waiting
  // for line 48 of the next frame, once the raster has been past 255
  P.wait_raster_48 = function* () { yield { cp: 0x0941, frame: 1 }; };
  // for fire, or y*256 turns of a loop that turns only while the raster's low byte reads 0
  P.wait_fire_y = function* (y) { yield { cp: 0x0958, fire: y }; };
  P.wait_fire_or_timeout = function* () { yield* P.wait_fire_y(2); };
  // 32 turns of a shorter loop of the same kind, about six frames
  const wait32 = function* (at) { yield { cp: at, turns: 32 }; };
  P.fire_newly_pressed = () => {
    if (stick() & 0x10) { M[N.fire_was_down] = 0; return false; }
    if (M[N.fire_was_down]) return false;
    M[N.fire_was_down] = 1;
    return true;
  };

  // --- the title
  P.title_and_menu = function* () {
    const vic = P.io.vicWrite;
    P.swap_char_glyphs();
    P.clear_screen();
    yield { cp: 0x0827 };
    vic(0x15, 0);
    M[N.course] = 0;
    vic(0x11, 0x1B); vic(0x18, 0x1A); vic(0x16, 0x10);
    P.io.cia2Write(0, P.io.cia2Read(0) & 0xFC | 2);
    vic(0x21, 0x0C); vic(0x20, 0x0C);
    M[N.title_lower_colour] = 0x0C;
    vic(0x22, 0); vic(0x23, 2);
    for (let row = 0; row < 7; row++) copy(N.title_logo_rows + 21 * row, 0x440A + 40 * row, 21);
    M[0x452D] = 0xED;
    paint(0xD800, 0x140, 0x0F);
    col(0xD844, 0); col(0xD845, 0);
    for (let row = 0; row < 8; row++) paint(0xD812 + 40 * row, 9, 9);
    col(0xD8DA, 0x0F); col(0xD8DB, 0x0F); col(0xD86A, 0x0F);
    yield* P.install_title_irq();
    for (;;) {
      P.show_credits_page();
      yield* P.wait_fire_or_timeout();
      if (P.fire_newly_pressed()) break;
      P.show_high_score_page();
      if (yield* P.scroll_high_scores()) break;
    }
    M[N.title_lower_colour] = 6;
    P.swap_char_glyphs();
    yield* P.course_menu();
    P.swap_course_graphics();
    yield* P.start_screen_flash();
    yield* P.wait_raster_48();
    yield* P.swap_course_data();
    vic(0x20, 0);
  };
  P.install_title_irq = function* () {
    yield { cp: 0x0903 };
    P.sei();
    P.io.ciaWrite(0x0D, 0x7F);
    P.setWord(0xFFFE, 0x0C91); P.setWord(0xFFFC, 0x0932); P.setWord(0xFFFA, 0x0932);
    P.io.vicWrite(0x1A, 0x81);
    P.cli();
  };
  P.clear_title_lower = () => { M.fill(0, 0x4540, 0x4800); paint(0xD940, 0x2C0, 1); };
  P.show_credits_page = () => {
    P.clear_title_lower();
    copy(N.credits_text, 0x4597, 26); copy(N.credits_text + 26, 0x45E7, 26); copy(N.credits_text + 52, 0x46AF, 26);
    copyright();
  };
  const copyright = () => { copy(N.copyright_text, 0x4777, 26); copy(N.copyright_text + 26, 0x47C7, 26); };
  P.show_high_score_page = () => {
    P.clear_title_lower();
    copy(N.course_names_panel, 0x4593, 14); paint(0xD993, 14, 0x0D);
    [0x45E3, 0x45F8, 0x4648, 0x4698, 0x46E8].forEach((at, i) => {   // place, score, name
      M[at] = 0x31 + i;
      M[at + 7] = ZERO;
      copy(N.high_scores + 7 * i, at + 3, 4);
      copy(N.high_scores + 7 * i + 4, at + 10, 3);
      paint(at + 0x9400, 3, 6);
    });
    copyright();
  };
  // The other courses' tables come in from the right, a column a frame, out of a buffer in the
  // bitmap. True when fire is pressed.
  P.scroll_high_scores = function* () {
    yield* P.wait_fire_y(1);
    if (P.fire_newly_pressed()) return true;
    M[N.scroll_column] = 0;
    M[N.temp_4D] = 1;
    copy(0x4590, 0x7590, 0x168);
    for (;;) {
      const c = 2 * M[N.temp_4D];
      P.setWord(N.ptr_lo, P.word(N.course_name_addresses + c));
      copy(P.word(N.ptr_lo), 0x7593, 14);
      P.setWord(N.ptr_lo, P.word(N.course_score_tables + c));
      P.setWord(0xBE7B, 0x75E6); P.setWord(0xBE96, 0x75E9);   // the operands of its two stores
      for (let x = 0; x < 10; x += 2) {
        const p = P.word(N.ptr_lo);
        copy(p, P.word(0xBE7B), 4);
        for (const a of [0xD9E2, 0xD9F7, 0xDA47, 0xDA97, 0xDAE7]) paint(a, 4, 6);
        copy(p + 4, P.word(0xBE96) + 4, 3);
        P.setWord(N.ptr_lo, p + 7);
        M[0xBE7B] = M[N.score_row_offsets + x]; M[0xBE96] = M[0xBE7B] + 3;
        M[0xBE7C] = M[0xBE97] = M[N.score_row_offsets + 1 + x];
      }
      do {
        yield* P.wait_raster_48();
        const x = M[N.scroll_column];
        for (const row of [0x4590, 0x45E0, 0x4630, 0x4680, 0x46D0]) {
          for (let i = 0; i < 39; i++) { M[row + i] = M[row + i + 1]; col(row + 0x9400 + i, P.io.colourRead(row - 0x4400 + i + 1)); }
          col(row + 0x9427, P.io.colourRead(row - 0x4400));   // the colours go round
          M[row + 39] = M[row + 0x3000 + x];
        }
        M[N.scroll_column]++;
      } while (M[N.scroll_column] !== 0x28);
      yield* P.wait_fire_y(1);
      if (P.fire_newly_pressed()) return true;
      M[N.scroll_column] = 0;
      if (P.inc(N.temp_4D) === 5) return false;
    }
  };

  // --- the course menu
  P.course_menu = function* () {
    P.clear_screen();
    P.draw_menu_frame();
    for (const [c, at] of [[1, 0x44A2], [2, 0x44F2], [3, 0x4542], [4, 0x4592], [0, 0x4452]]) { M[N.course] = c; P.print_course_name(at & 255, at >> 8); }
    copy(N.menu_text_select, 0x4662, 18); copy(N.menu_text_moving, 0x46B0, 22); copy(N.menu_text_updown, 0x4706, 10);
    copy(N.menu_text_then, 0x4759, 4); copy(N.menu_text_press, 0x47A2, 19);
    M[N.menu_stick_delay] = 0x10;
    M[N.course] = 0;
    choose();
    for (;;) {
      yield* P.wait_raster_48();
      P.cycle_menu_map_colours();
      if (P.dec(N.menu_stick_delay)) { if (P.fire_newly_pressed()) return; continue; }
      M[N.menu_stick_delay] = 0x20;
      const s = stick();
      if (s === 0x7E) M[N.course] = M[N.course] ? M[N.course] - 1 : 4;
      else if (stick() === 0x7D) M[N.course] = M[N.course] === 4 ? 0 : M[N.course] + 1;
      else continue;
      choose();
    }
  };
  const choose = () => {                           // the chosen course's name and map
    for (let row = 0; row < 5; row++) paint(0xD852 + 80 * row, 8, 7);
    for (let row = 0; row < 10; row++) { paint(0xD863 + 40 * row, 19, 9); M.fill(0, 0x4463 + 40 * row, 0x4476 + 40 * row); }
    const c = 2 * M[N.course];
    P.setWord(N.ptr_lo, P.word(N.course_name_addresses + c));
    copy(P.word(N.ptr_lo), 0x443A, 14); paint(0xD83A, 14, 0x0D);
    P.setWord(N.map_marker_lo, P.word(N.menu_map_marker_starts + c));
    P.draw_course_map(M[N.menu_map_origins + c], M[N.menu_map_origins + 1 + c]);
  };
  P.draw_menu_frame = () => {
    M.fill(0x1C, 0x4411, 0x4428); M.fill(0x1C, 0x45F1, 0x4608);
    paint(0xD811, 23, 7); paint(0xD9F1, 23, 7);
    for (let row = 0; row < 11; row++) { copy(N.menu_frame_chars, 0x4439 + 40 * row, 23); paint(0xD839 + 40 * row, 23, 7); }
  };
  P.cycle_menu_map_colours = () => {
    if ((M[N.menu_stick_delay] & 7) !== 7) return;
    P.setWord(N.ptr_lo, P.word(N.menu_map_colour_addresses + 2 * M[N.course]));
    for (let y = 7; y >= 0; y--) { const a = P.word(N.ptr_lo) + y; P.wr(a, P.rd(a) + 1 & 7 | 1); }
  };
  P.start_screen_flash = function* () {
    M[N.menu_stick_delay] = 1;
    P.set_course_streams();
    P.play_tune(4);
    M[N.temp_4D] = M[N.temp_4E] = 0;
    for (;;) {
      yield* P.wait_raster_48();
      if (!M[N.current_tune]) return;
      P.cycle_menu_map_colours();
      if (P.dec(N.menu_stick_delay)) continue;
      M[N.menu_stick_delay] = 0x0C;
      let x = M[N.temp_4D];
      const next = () => { const c = M[N.frame_flash_colours + x]; x = x + 1 & 3; return c; };
      for (let y = 0; y < 22; y++) { const c = next(); col(0xD811 + y, c); col(0xD9F1 + y, c); }
      for (let y = 0; y < 256; y += 40) { const c = next(); for (const a of [0xD839, 0xD84E, 0xD8D9, 0xD8EE]) col(a + y, c); }
      if (P.inc(N.temp_4D) === 4) M[N.temp_4D] = 0;
    }
  };

  // --- the end of a game: the bonuses, the table, a name
  P.game_over = function* () {
    yield* P.install_title_irq();
    copy(0x44DE, N.final_score, 4);
    P.clear_screen();
    for (let i = 0; i < 256; i++) { col(0xDAA8 + i, 9); col(0xDAFF + i, 9); }
    P.io.vicWrite(0x15, 0);
    for (const r of [4, 11, 18]) P.io.sidWrite(r, 0);
    M[N.title_lower_colour] = 0x0C; P.io.vicWrite(0x20, 0x0C);
    P.draw_end_map();
    yield* P.show_bonus_screen();
    P.swap_course_graphics();
    const table = P.word(N.course_score_tables + 2 * M[N.course]);
    P.setWord(0xC05B, table); P.setWord(0xC06C, table); P.setWord(N.ptr_lo, table);
    M[N.temp_4D] = M[N.score_place] = 0;
    // the first place whose score is no better
    while (M[N.temp_4D] !== 0x38) {
      let i = 0;
      while (i < 4 && M[table + M[N.temp_4D] + i] === M[N.final_score + i]) i++;
      if (i === 4 || M[table + M[N.temp_4D] + i] < M[N.final_score + i]) break;
      M[N.temp_4D] += 7; M[N.score_place]++;
    }
    if (M[N.temp_4D] !== 0x38) {
      const at = M[N.temp_4D];
      for (let y = 0x37; y > at + 6; y--) M[table + y] = M[table + y - 7];
      // moved a byte at a time, seven times over, which leaves the byte at the gap in all of it
      M.fill(M[table + at], table + at, table + at + 7);
      copy(N.final_score, table + at, 4);
      P.setWord(N.table_entry_lo, table);
      M[N.table_entry_offset] = at + 4;
    }
    yield* P.show_score_table();
  };
  P.show_score_table = function* () {
    copy(N.table_91D6, 0x4405, 28); paint(0xD805, 28, 7);
    P.setWord(N.ptr_lo, 0x4458);
    M[N.temp_4D] = 0x31;
    for (let i = 0; i < 8; i++) {
      const p = P.word(N.ptr_lo);
      M[p] = M[N.temp_4D];
      copy(P.word(0xC05B) + 7 * i, p + 9, 4); M[p + 13] = ZERO;
      copy(P.word(0xC06C) + 7 * i + 4, p + 22, 3);
      P.setWord(N.ptr_lo, p + 80);
      M[N.temp_4D]++;
    }
    if (M[N.score_place] !== 8) return yield* P.enter_name();
    copy(N.your_score_text, 0x4712, 10); paint(0xDB12, 10, 1); paint(0xDB62, 10, 1);
    copy(N.final_score, 0x4767, 4); M[0x476B] = ZERO;
    yield* P.wait_fire_y(4);
    yield* P.swap_course_data();
    P.sei();
  };
  P.enter_name = function* () {
    M[N.temp_4D] = 0;
    P.play_tune(5);
    const place = 2 * M[N.score_place];
    P.setWord(N.ptr_lo, P.word(N.name_row_addresses + place));
    P.setWord(N.stream_ptr_lo, P.word(N.name_colour_addresses + place));
    const row = P.word(N.ptr_lo), hue = P.word(N.stream_ptr_lo);
    M.fill(0x1B, row + 22, row + 25);
    for (let y = 22; y < 25;) {
      yield* wait32(0xC0FF);
      for (let i = 24; i >= 0; i--) P.wr(hue + i, P.rd(hue + i) + 1 & 7 | 2);
      if (!(stick() & 4)) { M[row + y]--; if (!M[row + y]) M[row + y] = 0x1E; continue; }
      if (!(stick() & 8)) { if (P.inc(row + y) === 0x1F) M[row + y] = 1; continue; }
      if (stick() & 0x10) { P.name_fire_released(); continue; }
      if (M[N.temp_4D]) continue;
      M[N.temp_4D] = 1;
      if (M[row + y] === 0x1D) {                   // the arrow back
        M[row + y] = 0x1B;
        if (y !== 22) { y--; continue; }
      }
      y++;
    }
    for (let i = 24; i >= 0; i--) P.wr(hue + i, 7);
    P.setWord(N.stream_ptr_lo, P.word(N.table_entry_lo));
    copy(row + 22, P.word(N.stream_ptr_lo) + M[N.table_entry_offset], 3);
    M[N.fade_volume] = 0x0F;
    do {
      yield* P.wait_fire_y(1);
      M[N.fade_volume]--;
      P.io.sidWrite(0x18, M[N.fade_volume]);
    } while (M[N.fade_volume]);
    yield* P.swap_course_data();
    P.sei();
  };
  P.name_fire_released = () => { M[N.temp_4D] = 0; };
  P.draw_end_map = () => {
    P.print_course_name(0xF9, 0x46);
    paint(0xDAF8, 8, 6);
    const c = 2 * M[N.course];
    M[N.map_marker_hi] = M[N.end_marker_origins + 1 + c]; M[N.map_marker_lo] = M[N.end_marker_origins + c];
    P.draw_course_map(M[N.end_map_origins + c], M[N.end_map_origins + 1 + c]);
    if (!M[N.map_move_index]) return;
    M[N.temp_4D] = M[N.map_move_index];            // round the map again, as far as the buggy got
    M[N.map_move_index] = 0;
    do { M[N.map_units_to_move] = 1; P.step_map_marker(); } while (M[N.map_move_index] !== M[N.temp_4D]);
  };
  P.show_bonus_screen = function* () {
    const leg = M[N.leg_number];
    if (!leg && !M[N.time_flag_column]) return;
    copy(N.bonus_heading, 0x4437, 10); copy(N.bonus_text_rest_time, 0x44CF, 10); copy(N.bonus_text_bonus_gate, 0x4596, 10); copy(N.bonus_text_leg_bonus, 0x44E0, 10);
    if (leg >= 5) copy(N.bonus_text_goal, 0x45F8, 10);
    if (leg >= 4) copy(N.bonus_text_4th, 0x45D0, 10);
    if (leg >= 3) copy(N.bonus_text_3rd, 0x45A8, 10);
    if (leg >= 2) copy(N.bonus_text_2nd, 0x4580, 10);
    if (leg >= 1) copy(N.bonus_text_1st, 0x4558, 10);
    copy(N.bonus_text_time, 0x451E, 10); copy(N.bonus_text_gates, 0x45E6, 10); copy(N.your_score_text, 0x4663, 10);
    if (leg === 5) P.show_time_left();
    M[0x45E9] = (M[N.time_flag_column] >> 1) + ZERO;
    if (!M[N.course]) {                            // Offroad's legs are worth 2,000 each, and 5,000
      if (leg >= 5) { M[0x45FD] = BLANK; M[0x45FE] = 0x35; }
      if (leg >= 4) M[0x45D6] = 0x32;
      if (leg >= 3) M[0x45AE] = 0x32;
      if (leg >= 2) M[0x4586] = 0x32;
    }
    copy(N.final_score, 0x466E, 4);
    M[N.bonus_leg_counted] = 0;
    M[N.bonus_tick] = 8;
    M[0x4672] = ZERO;
    M[N.temp_4D] = 0xA0;
    do {
      yield* wait32(0xF3A1);
      if (!P.dec(N.bonus_tick)) {
        M[N.bonus_tick] = 2;
        const add = () => { P.play_tune(9); M[N.temp_4D] = 6; P.add_bonus_hundreds(0x32); };
        if (M[N.bonus_leg_counted] !== M[N.leg_number]) {
          add();
          P.count_down_digits(M[N.bonus_leg_counted]);
          const p = P.word(N.call_ptr_lo);
          if (M[p + 1] === ZERO && M[p + 2] === ZERO) M[N.bonus_leg_counted]++;
        } else if (M[0x45E9] !== ZERO) { add(); M[0x45E9]--; } else P.count_time_bonus();
      }
      for (let i = 10; i >= 0; i--) col(0xD837 + i, P.io.colourRead(0x37 + i) + 1 & 7 | 0x0A);
    } while (P.dec(N.temp_4D));
    copy(0x466E, N.final_score, 4);
    M.fill(BLANK, 0x4400, 0x4680);
  };
  P.count_down_digits = a => {
    P.setWord(N.call_ptr_lo, P.word(N.bonus_row_addresses + 2 * a));
    const p = P.word(N.call_ptr_lo);
    M[p + 2] -= 5;
    if (M[p + 2] !== 0x2B) return;
    M[p + 2] = 0x35;
    if (P.dec(p + 1) !== 0x2F) return;
    M[p + 1] = 0x39; M[p] = BLANK;
  };
  P.add_bonus_hundreds = a => {                    // one more ten than asked for
    M[N.bonus_add_count] = a;
    do {
      let x = 3;
      while (P.inc(0x466E + x) === 0x3A) { M[0x466E + x] = ZERO; x = x - 1 & 255; }   // from 99,990 the carry goes to $476D
    } while (!(P.dec(N.bonus_add_count) & 0x80));
  };
  P.show_time_left = () => {
    let t = M[N.time_copy];
    if (t >= 10) { M[0x4520] = 0x31; t -= 10; }
    M[0x4521] = t + ZERO;
  };
  P.count_time_bonus = () => {
    if (M[0x4521] === ZERO && M[0x4520] === ZERO) return;
    if (P.dec(0x4521) === 0x2F) {
      if (M[0x4520] === ZERO) M[0x4521]++;
      else { M[0x4521] = 0x39; M[0x4520]--; }
    }
    P.play_tune(9);
    M[N.temp_4D] = 6;
    P.add_bonus_hundreds(0x19);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
