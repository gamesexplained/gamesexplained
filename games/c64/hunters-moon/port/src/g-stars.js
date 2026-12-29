// The starfield behind the play area ($243D-$27A4), from the interrupt: ten star cells a page of the
// screen, and four star characters whose pixels are drawn again every frame so that the stars drift
// against the scroll. And the main program's part, which stamps the cells on a cleared screen.
(function (root) {
'use strict';
const N = root.HunterNames;
root.HunterGroups.stars = function (P) {
  const M = P.M, neg = P.neg, t = P.tick;
  const at = (table, x) => M[table + x];
  const flip = a => { M[a] ^= 1; };

  P.stars = () => {
    for (const c of [N.star_char_3, N.star_char_4, N.star_char_5, N.star_char_6]) M.fill(0, c, c + 8);
    P.stars_pixels();
    if (neg(N.level_frozen)) {
      if (M[N.star_frozen_slow]) return;
      M[N.star_pattern] ^= 0xFF;
    } else {
      if (M[N.step_frame]) return;
      M[N.star_pattern] = 0;
      if (M[N.screen_buf]) return P.stars_cells(0x7400, N.star_pattern_b, N.star_pattern_a);
    }
    const swap = neg(N.star_pattern);
    P.stars_cells(0x7000, swap ? N.star_pattern_b : N.star_pattern_a, N.star_pattern_a, swap);
    // one star a frame that twinkles anywhere on the screen at $7000
    let p = P.word(N.twinkle_lo);
    if (M[p] === 7) M[p] = 0;
    M[N.twinkle_lo] = P.random(); M[N.twinkle_hi] = (P.random() & 3) + 0x70;
    p = P.word(N.twinkle_lo);
    if (M[p] === 0) M[p] = 7;
  };
  // the star cells of a screen's four pages, where nothing else stands
  P.stars_cells = (screen, first, second, swap = true) => {
    const seven = screen === 0x7400;
    const pages = seven ? [N.star_pattern_b, N.star_pattern_a, N.star_pattern_b, N.star_pattern_a]
      : [first, second, N.star_pattern_b, swap ? N.star_pattern_a : N.star_pattern_b];
    for (let x = 9; x >= 0; x--) {
      const y = M[N.star_cells + x];
      t(60);
      for (let n = 0; n < 4; n++) if ((n < 3 || y < 0xE8) && M[screen + 256 * n + y] === 0) M[screen + 256 * n + y] = at(pages[n], x);
    }
  };

  P.stars_pixels = () => {
    P.stars_phase();
    const row = 8 * M[N.star_row_half] + M[N.fine_y], x = 8 * M[N.star_col_half] + M[N.fine_x];
    M[N.star_row] = at(N.star_cols, row); M[N.star_col] = at(N.star_cols, x);
    const y = at(N.star_rows, row);
    const again = neg(N.level_frozen) ? P.inc(N.star_frozen_slow) >= 4 : M[N.step_frame] === 0;
    if (again) {
      M[N.star_frozen_slow] = 0;
      M[N.star_pick_1] = P.random() & 0x80; M[N.star_pick_2] = P.random() ^ 0xFF;
      M[N.star_pick_3] = P.random() & 0x80; M[N.star_pick_4] = P.random() ^ 0xFF;
    }
    const draw = (pick, a, b, play, title) => { M[play + y] = M[title + y] = at(neg(pick) ? b : a, x); };
    draw(N.star_pick_1, N.star_bits_a, N.star_bits_b, N.star_char_3, N.title_star_3);
    draw(N.star_pick_2, N.star_bits_a, N.star_bits_c, N.star_char_4, N.title_star_4);
    draw(N.star_pick_3, N.star_bits_b, N.star_bits_c, N.star_char_5, N.title_star_5);
    draw(N.star_pick_4, N.star_bits_a, N.star_bits_b, N.star_char_6, N.title_star_6);
    P.stars_follow();
  };
  // which half of its cell the stars' column and row are in, after a start, a stop, a turn or a cell
  P.stars_phase = () => {
    const settle = () => {
      if (P.inc(N.star_settle) < 4) return;
      const h = M[N.heading];
      if (at(N.star_flip_row, h) === M[N.fine_y]) flip(N.star_row_half);
      if (at(N.star_flip_col, h) === M[N.fine_x]) flip(N.star_col_half);
    };
    const flips = (col, row, h) => { if (at(col, h) & 0x80) flip(N.star_col_half); if (at(row, h) & 0x80) { flip(N.star_row_half); return true; } return false; };
    if (neg(N.starting)) { M[N.star_settle] = 4; return; }
    if (neg(N.stopping)) return settle();
    const h = M[N.heading];
    if (neg(N.star_flag_turn)) {
      const side = neg(N.star_flag_side);
      if (flips(side ? N.star_turn_col : N.star_side_col, side ? N.star_turn_row : N.star_side_row, h)) return settle();
    } else if (neg(N.star_flag_start) && flips(N.star_start_col, N.star_start_row, h)) return settle();
    if (!neg(N.stopped)) return settle();
    if (!neg(N.star_flag_stop)) { M[N.star_settle] = 4; return; }
    flips(N.star_step_col, N.star_step_row, M[N.heading_stopped]);
  };
  // the star cells follow the ship from cell to cell
  P.stars_follow = () => {
    if (neg(N.starting)) return;
    const stoppedNow = !neg(N.stopping) && neg(N.stopped);
    if (stoppedNow ? !neg(N.star_flag_stop) : M[N.star_settle] < 4) return;
    M[N.star_settle] = 0; M[N.star_shift] = 4;
    const h = M[N.heading];
    let x = h;
    if (neg(N.star_flag_turn)) {
      x = at(neg(N.star_flag_side) ? N.star_shift_turn : N.star_shift_side, h);
      M[N.star_flag_side] = M[N.star_flag_turn] = 0;
    } else if (neg(N.star_flag_start)) { x = at(N.star_shift_start, h); M[N.star_flag_start] = 0; }
    else if (neg(N.star_flag_stop)) { x = at(N.star_shift_stop, M[N.heading_stopped]); M[N.star_flag_stop] = 0; }
    P.stars_cells_shift(x);
  };
  P.stars_cells_shift = x => {
    const col = M[N.star_col] + at(N.star_step_col, x) & 255, row = M[N.star_row] + at(N.star_step_row, x) & 255;
    if (col === 0xFF) M[N.star_shift]--; else if (col === 8) M[N.star_shift]++;
    if (row === 0xFF) M[N.star_shift] -= 3; else if (row === 8) M[N.star_shift] += 3;
    const s = M[N.star_shift], by = at(N.star_cell_steps, s);
    M[N.star_offset] = by;
    for (let y = 9; y >= 0; y--) M[N.star_cells + y] += s >= 4 ? by : -by;
  };

  // ---- from the main program
  P.stars_stamp = () => {
    for (let x = 9; x >= 0; x--) {
      const y = P.I(N.star_cells + x), a = at(N.star_pattern_a, x), b = at(N.star_pattern_b, x);
      M[0x7000 + y] = a; M[0x7100 + y] = a; M[0x7200 + y] = b;
      if (y < 0xE8) M[0x7300 + y] = b;
    }
  };
  P.stars_scatter = () => {
    let c = P.I(N.star_cells);
    [0x12, 0x2D, 0x19, 0x2F, 0x1B, 0x2A, 0x1B, 0x2D, 0x19, 0x2F].forEach((d, i) => { c = c + d & 255; P.store(N.star_cells + i, c); });
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
