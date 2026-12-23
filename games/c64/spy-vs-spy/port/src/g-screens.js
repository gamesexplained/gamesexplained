// The options screen, the text, and the airport.
(function (root) {
'use strict';
(root.SpyGroups = root.SpyGroups || {}).screens = P => {
const { M, T, V, RESTART } = P, io = P.io, neg = v => (v & 0x80) !== 0;
const ROW = 0x0F;                                  // the option under the cursor

P.options_screen = function* () {
  for (;;) {
    M[V.host] = 0; yield* P.monitor_off();
    M[V.host] = 1; yield* P.monitor_off();
    for (let i = 0x18; i >= 0; i--) for (const r of [0x52, 0x7A, 0xA2, 0xCA, 0xF2, 0x11A, 0x142, 0x16A, 0x192, 0x232, 0x25A, 0x282, 0x2AA, 0x2D2, 0x2FA, 0x322, 0x34A, 0x372]) io.colourWrite(r + i, 0x0A);
    M[V.row] = 2;
    for (let s = 0; s < 0x12; s++) {
      M[0x0A] = s;
      P.point(0x17, T.string_lo, T.string_hi, s);
      const last = M[T.string_len + s] - 1;
      M[V.col] = last + 2;
      P.draw_text(last);
      if (s === 8) M[V.row] = 0x0E; else M[V.row]++;
    }
    M[ROW] = 0;
    M[V.demo_mode] = M[T.demo_mode_value];
    M[4] = 4;
    P.toggle_cursor();
    if (yield* P.options_loop()) return;
  }
};
// True when a game starts, false to draw the screen again (F5)
P.options_loop = function* () {
  for (;;) {
    M[V.idle + 1] = 3; M[V.idle] = 0x58;
    let d = 0xFD;                                  // the first four rounds step the cursor through the options
    if (M[4]) M[4]--;
    else {
      yield* P.delay(0xC8);
      for (;;) {
        d = P.irq(V.sticks) & 0x1F;
        if (d !== 0x1F) break;
        d = P.irq(V.sticks + 1) & 0x1F;
        if (d !== 0x1F) break;
        if (neg(P.irq(V.keys))) return false;
        P.toggle_cursor(); yield* P.delay(0x14);
        P.toggle_cursor(); yield* P.delay(0x14);
        if (P.dec(V.idle) === 0 && P.dec(V.idle + 1) === 0) { M[V.demo_mode] = 0xFF; yield* P.options_done(); return true; }
      }
    }
    M[0x0D] = d;
    P.toggle_cursor();
    if (!(d & 0x10)) { yield* P.options_done(); return true; }
    const was = M[ROW], r = was + M[T.stick_delta + (d & 3)] & 0xFF, row = neg(r) ? 3 : r < 4 ? r : 0;
    P.sound(0, row === was ? 0x11 : 4);
    M[ROW] = row;
    P.toggle_cursor();
    P.point(0x17, T.option_var_lo, T.option_var_hi, row);
    const a = P.ptr(0x17), max = M[T.option_max + row], n = M[a] + M[T.stick_delta + (d >> 2 & 3)] & 0xFF;
    M[a] = n < 1 ? max : n <= max ? n : 1;
    P.draw_score_digit(M[a], 4 + row, 0);
    if (row !== 1) continue;
    const lv = M[V.opt_level] - 1;                 // the level's rooms, traps and minutes
    P.draw_two_digits(M[T.level_rooms + lv], 8);
    P.draw_two_digits(2 * M[T.level_rooms + lv], 0x0A);
    P.draw_two_digits(M[T.level_minutes_bin + lv], 0x0C);
  }
};
P.draw_two_digits = (n, slot) => {
  M[0x12] = slot; M[0x0C] = n / 10;
  P.draw_score_digit(n % 10, slot, 0);
  P.draw_score_digit(n / 10 | 0, slot + 1, 0);
};
P.options_done = function* () {
  M[V.host] = 0; yield* P.monitor_off();
  M[V.host] = 1; yield* P.monitor_off();
  P.draw_screen_colours();
  const demo = M[V.demo_mode] !== 0;
  M[V.level] = demo ? 4 : M[V.opt_level] - 1;
  P.store(V.minutes, M[T.level_minutes + M[V.level]]); P.store(V.minutes + 1, M[T.level_minutes + M[V.level]]);
  M[V.show_airport] = demo ? 1 : M[V.opt_hide] - 1;
  M[V.players] = demo ? 2 : M[V.opt_players];
  M[V.iq] = demo ? 2 : M[V.opt_iq];
};
P.toggle_cursor = () => {
  P.point(0xE5, T.option_cursor_lo, T.option_cursor_hi, M[ROW]);
  for (let i = 1; i >= 0; i--) M[P.ptr(0xE5) + M[T.cursor_bytes + i]] ^= 0xFF;
};
P.draw_string = s => { P.point(0x17, T.string_lo, T.string_hi, s); P.draw_text(M[T.string_len + s] - 1); };
P.draw_text = last => {                            // from its last letter back, five lines a letter
  const text = P.ptr(0x17);
  for (let i = last; i >= 0; i--) {
    M[0x0B] = i;
    P.count('letter');
    P.point(0xE5, T.font_lo, T.font_hi, M[text + i]);
    const line = M[V.row] << 3 & 0xFF, to = (M[V.lines_lo + line] | M[V.lines_hi + line] << 8) + (M[V.col] << 3 & 0xFF), from = P.ptr(0xE5);
    M[0x10] = M[V.col] << 3;
    P.setPtr(0xE7, to);
    for (let b = 4; b >= 0; b--) M[to + b] = M[from + b];
    M[V.col]--;
  }
};
P.draw_score_digit = (v, slot, x) => {
  v &= 0x0F;
  if (x < 1) P.point(T.digit_dest_lo, T.digit_pos_lo, T.digit_pos_hi, slot); else P.point(T.digit_dest_lo, T.digit_pos_black_lo, T.digit_pos_black_hi, slot);
  if (slot === 7) P.point(T.sd_glyph_op_lo, T.yn_glyph_lo, T.yn_glyph_hi, v); else P.point(T.sd_glyph_op_lo, T.digit_glyph_lo, T.digit_glyph_hi, v);
  const to = P.ptr(T.digit_dest_lo), from = P.ptr(T.sd_glyph_op_lo);
  for (let i = 4; i >= 0; i--) M[to + i] = M[from + i];
};

// ---- the airport
P.escape_to_airport = function* () {
  const x = M[V.spy];
  M[V.host] = x;
  P.store(V.clock_on, 0); P.store(V.clock_on + 1, 0);
  yield* P.monitor_off();
  M[V.host] = M[V.other];
  yield* P.monitor_off();
  M[V.colour + x] = 5;
  // the picture's colours: a frame of $5C round nine rows of $1A
  const at = M[T.airport_matrix_lo + x] | M[T.airport_matrix_hi + x] << 8;
  for (let r = 0; r < 11; r++) for (let c = 0; c < 0x1B; c++) M[at + 40 * r + c] = r === 0 || r === 10 || c === 0 || c === 0x1A ? 0x5C : 0x1A;
  P.setPtr(0xE5, at + 400);
  yield* P.airport_scene();
};
P.airport_scene = function* () {
  const x = M[V.spy];
  M.fill(0, 0x600, 0x800);
  M[V.floor] = M[T.floor_line]; M[V.floor + 1] = M[T.floor_line + 1];
  M[V.map_page] = 0; M[V.map_page + 1] = 1;
  M[V.by_computer + x] = 1;
  M[V.facing + x] = 3;
  for (const v of [V.frozen, V.clock_out, V.hits, V.walking, V.recopy, V.height]) M[v + x] = 0;
  M[V.fuse] = M[V.fuse + 1] = M[V.items] = M[V.items + 1] = 0;
  M[V.fire + x] = 0x80;
  for (const v of [V.held, V.hit_frame, V.cpu_stick]) M[v + x] = 0xFF;
  M[V.host] = M[V.front] = M[V.front_was] = 0xFF;
  M.copyWithin(0x6400, T.plane_sprites, T.plane_sprites + 0x200);
  const face = x < 1 ? T.winner_sprite_white : T.winner_sprite_black;
  M.copyWithin(0x6400, face, face + 0x40);
  P.point(T.unpack_dst_lo, T.backdrop_page_lo, T.backdrop_page_hi, x);
  P.point(T.unpack_zero_lo, T.backdrop_page_lo, T.backdrop_page_hi, x);
  P.unpack_rows(0xF700, 9);
  P.restore_room(x);
  M[V.depth + x] = 0x11; M[V.across + x] = 0x0E;
  M[0x242] = 0;
  M[V.frame + x] = M[T.airport_frame + x];
  M[V.plane_x] = 0x0C; M[V.plane_y] = M[V.floor + x];
  io.vicWrite(0x25, M[T.airport_sprite_col + x]);
  io.vicWrite(0x27, 0x0A);
  M[V.airport] = 0x80;
  P.final_score(x);
  M[V.row] = M[T.ranking_row + x]; M[V.col] = 0x1A;
  P.draw_string(0x13);
  M[V.row] = M[T.rank_row + x]; M[V.col] = 0x1A;
  P.draw_string(0x14 + (M[V.score_hi + x] >> 4));
  P.save_both_backdrops();
  M[4] = 0;
  yield* P.airport_walk();
};
// Seven points for every second left on the clock
P.final_score = x => {
  M[7] = x;
  const down = v => ((v & 0x0F) ? v - 1 : v - 7);
  let min = P.irq(V.minutes + x), sec = P.irq(V.seconds + x);
  M[0x0D] = min;
  if (min | sec) {
    for (;;) {
      P.count('second');
      let c = 0;
      if (sec) sec = down(sec); else { sec = 0x59; c = 1; }
      M[0x10] = sec;
      if (c) { if (!min) { M[0x0D] = 0x99; break; } min = down(min); }
      M[0x0D] = min;
      const lo = M[V.score_lo + x], units = (lo & 0x0F) + 7, sum = units > 9 ? lo + 13 : lo + 7, over = sum >= 0xA0;
      M[V.score_lo + x] = over ? sum - 0xA0 : sum;
      if (!over) continue;
      const hi = M[V.score_hi + x];
      if (hi !== 0x99) { M[V.score_hi + x] = (hi & 0x0F) === 9 ? hi + 7 : hi + 1; continue; }
      if (neg(M[V.score_neg + x])) { M[V.score_neg + x] = 0; M[V.score_hi + x] = 0; } else M[V.score_hi + x] = 0x99;
    }
  }
  if (neg(M[V.score_neg + x])) M[V.score_lo + x] = M[V.score_hi + x] = 0;
  P.draw_score_digit(M[V.score_lo + x], 0, x);
  P.draw_score_digit(M[V.score_lo + x] >> 4, 1, x);
  P.draw_score_digit(M[V.score_hi + x], 2, x);
  P.draw_score_digit(M[V.score_hi + x] >> 4, 3, x);
};
// The winner walks left to the plane by himself, with one stop at its door
P.airport_walk = function* () {
  for (;;) {
    const x = M[V.spy];
    if (!M[V.frozen + x]) {
      const at = M[V.across + x];
      if (!M[4] && !neg(at) && at < 4) { M[4]++; M[V.frozen + x] = 0x14; } else {
        if (neg(at) && at < 0xF0) return yield* P.plane_takeoff(x);
        M[V.cpu_stick + x] = 0xFB;
      }
    }
    yield* P.spy_turn();
    yield* P.delay(0x18);
  }
};
P.plane_takeoff = function* (x) {
  const pitch = d => { P.setPtr(5, P.ptr(5) + d); io.sidWrite(0, M[5]); io.sidWrite(1, M[6]); };
  P.restore_room(x);
  M[V.airport] = 0x81;
  P.sound(0, 0); P.sound(1, 0);
  io.sidWrite(4, 0);
  yield* P.delay(0x50);
  io.sidWrite(5, 0); io.sidWrite(6, 0xF0);
  P.setPtr(5, 0x0100);
  io.sidWrite(0, 0); io.sidWrite(1, 1);
  io.sidWrite(4, 0x81);
  yield* P.delay_long(1);
  for (let i = 0xFF; i > 0; i--) { pitch(2); yield* P.delay(6); }
  M[4] = 0xA0;
  do {
    if (P.inc(V.plane_x) >= 0x4B && !(M[V.plane_x] & 3)) M[V.plane_y]--;
    let wait = 0x12;
    if (M[4] >= 0x64) { const d = M[4] - 0x64; wait = (d >> 1) + 0x12 + (d & 1); pitch(0x11); }
    yield* P.delay(wait);
  } while (P.dec(4));
  for (let v = 0x0F; v >= 0; v--) { io.sidWrite(0x18, v); yield* P.delay(0x9B); }
  for (const r of [4, 5, 6]) io.sidWrite(r, 0);
  M[V.by_computer + M[V.spy]] = 0;
  for (let i = 0; i < 256; i++) {
    if (!(P.irq(V.sticks) & 0x10) || !(P.irq(V.sticks + 1) & 0x10)) break;
    yield* P.delay(0x1A);
  }
  M[V.host] = M[V.other]; yield* P.monitor_off();
  P.draw_screen_colours();
  M[V.host] = M[V.spy]; yield* P.monitor_off();
  throw RESTART;
};
};
})(typeof window !== 'undefined' ? window : globalThis);
