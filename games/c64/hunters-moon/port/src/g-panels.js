// The panels ($32BD-$3541, $3D2C-$3E5F): the score, the lives, the countdown, the co-ordinates, the
// shield gauge and the radar, all drawn into the pixels of the panels' sprites.
(function (root) {
'use strict';
const N = root.HunterNames;
root.HunterGroups.panels = function (P) {
  const M = P.M, I = P.I, io = P.io, neg = P.neg;
  const at = (table, x) => M[table + x];

  // the starcells on the map and the radar, and the panels, once a step
  P.starcells = () => {
    if (neg(N.starcells_done)) return;
    P.count('starcells_on');
    M[N.radar_x] = (I(N.view_col) & 0x7F) + 0x13 & 0x7F; M[N.radar_y] = (I(N.view_row) & 0x3F) + 0x0E & 0x3F;
    P.radar_cell();
    const back = (v, d, size) => { v -= d; return v < 0 ? v + size : v; };
    M[N.radar_view_x] = back(M[N.radar_x], 8, 0x12); M[N.radar_view_y] = back(M[N.radar_y], 6, 0x0D);
    M.fill(0, 0x6F00, 0x6F00 + 0x40);
    if (!neg(N.bonus)) for (let x = M[N.lvl_starcells]; x >= 0; x--) if (!(at(N.starcell_taken, x) & 0x80)) P.starcell(x);
    M[N.score_flash] = 0;
    P.hiscore_check();
    if (neg(N.got_hiscore) && !M[N.hs_place]) M[N.score_flash] = 0xFF;
    P.score_draw();
    if (neg(N.bonus)) { M[N.coords_got] = 2; P.loopspace_gain(0xFF); } else P.countdown();
    P.gauge_draw();
    M[N.starcells_done] = 0xFF;
  };
  P.starcell = x => {
    P.count('starcell');
    M[N.cell_col] = M[N.radar_x] = at(N.lvl_cell_cols, x); M[N.cell_row] = M[N.radar_y] = at(N.lvl_cell_rows, x);
    if (I(N.starcell_touched + x) & 0x80) {
      M[N.cell_char] = 0xF6; P.store(N.starcell_touched + x, 0); M[N.starcell_taken + x] = 0xFF;
      P.score(2, 0x50);
      if (M[N.countdown_value] && x === M[N.flash_starcell]) {   // in time: a co-ordinate
        P.loopspace_gain(x);
        M[N.flash_won] = M[N.countdown_over] = 0xFF; io.vicWrite(0x20, 6); io.vicWrite(0x21, 6);
      }
      if (P.dec(N.starcells_left) & 0x80) {        // the last: the level is won
        P.score(5, 0);
        P.store(N.frames, 0); P.store(N.level_won, 0xFF); P.store(N.sfx_request, 0x16);
      }
    } else M[N.cell_char] = M[N.lvl_flags] & 0x40 ? 0x5D : 0xC0;
    M[N.starcell_index] = x;
    P.map_brick(); P.radar_cell(); P.radar_plot();
  };
  // a place on the map as a place on the radar, 18 columns by 13 rows
  P.radar_cell = () => {
    const place = (table, v) => { if (!v) return 0; let y = 0; while (v >= at(table, y)) y++; return y - 1 & 255; };
    M[N.radar_x] = place(N.radar_cols, M[N.radar_x]); M[N.radar_y] = place(N.radar_rows, M[N.radar_y]);
  };
  P.radar_plot = () => {
    if ((neg(N.level_frozen) || M[N.countdown_value]) && M[N.starcell_index] === M[N.flash_starcell]) {
      M[N.radar_blink] ^= 0xFF;
      if (!neg(N.radar_blink)) return;
    }
    const wrap = (a, from, size) => { const v = M[a] - M[from]; M[a] = v < 0 ? v + size : v; };
    wrap(N.radar_x, N.radar_view_x, 0x12); wrap(N.radar_y, N.radar_view_y, 0x0D);
    const x = at(N.radar_row_bytes, M[N.radar_y]) + at(N.radar_col_bytes, M[N.radar_x]) & 255, b = at(N.radar_col_bits, M[N.radar_x]);
    M[0x6F00 + x] |= b; M[0x6F00 + (x + 3 & 255)] |= b;
  };
  // the shield gauge, which blinks when there are none
  P.gauge_draw = () => {
    M[N.gauge_blink] ^= 0xFF;
    const n = neg(N.gauge_blink) ? 0 : M[N.shields];
    const from = [N.gauge_none, N.gauge_one, N.gauge_two][n] || N.gauge_three;
    for (let y = 10; y >= 0; y--) M[N.gauge_sprite + at(N.gauge_offsets, y)] = at(from, y);
  };
  // the time left for the flashing starcell, twelve steps a digit, or the engine's letter
  P.countdown = () => {
    P.setWord(N.panel_ptr_lo, 0x54D2);
    if (!neg(N.level_frozen) && P.inc(N.countdown_slow) >= 12) {
      M[N.countdown_slow] = 0;
      const n = P.dec(N.countdown_value);
      if (n === 0 || n & 0x80) {
        M[N.countdown_value] = 0;
        if (!neg(N.countdown_over)) {
          if (!(I(N.exploding) & 0x80)) { P.store(N.sfx_request_2, 1); P.store(N.sfx_request_3, 0x17); }
          M[N.countdown_over] = 0xFF;
        }
      }
    }
    P.panel_char(M[N.countdown_value] || at(N.engine_letters, M[N.engine]));
  };
  P.loopspace_gain = x => { M[N.save_x2] = x; if (P.inc(N.coords_got) === 4) M[N.coords_got] = 3; P.coords_draw(); };
  // the co-ordinates earned so far, and a dimmed cell for each of the others
  P.coords_show = index => {
    for (let x = 0; x < 4; x++) {
      P.setWord(N.panel_ptr_lo, 0x5400 | at(N.coords_at, x));
      if (neg(N.coords_got) || x > M[N.coords_got]) M[N.panel_dim] = 0xFF;
      M[index] = x;
      P.panel_char(at(N.coords_earned, x));
      M[N.panel_dim] = 0;
    }
  };
  P.coords_draw = () => P.coords_show(N.coords_index);
  P.coords_new = () => {
    const x = 2 * (P.random() & 15), a = at(N.coord_sets, x), b = at(N.coord_sets, x + 1);
    M[N.coords_earned] = a >> 4; M[N.coords_earned_2] = a & 15; M[N.coords_earned_3] = b >> 4; M[N.coords_earned_4] = b & 15;
  };

  // character c of the panel font into a sprite, every third byte
  P.panel_char = c => {
    const f = N.panel_font + (8 * c & 255), p = P.word(N.panel_ptr_lo), dim = neg(N.panel_dim);
    for (let i = 0; i < 8; i++) M[p + 3 * i] = dim ? 0x55 : M[f + i];
  };

  // ---- the score, three bytes of decimal digits, and a life every 10,000
  P.score = (hi, lo) => { M[N.score_lo] = lo; M[N.score_hi] = hi; P.score_add(); };
  P.score_add = () => {
    let c = 0;
    const add = (a, v) => {                        // as the processor adds decimal digits
      let l = (M[a] & 15) + (v & 15) + c, h = (M[a] >> 4) + (v >> 4);
      if (l > 9) { l += 6; h++; }
      c = h > 9 ? 1 : 0;
      M[a] = (h > 9 ? h + 6 : h) << 4 | l & 15;
    };
    const was = M[N.score_top_was] = M[N.score_h];
    add(N.score_l, M[N.score_lo]); add(N.score_m, M[N.score_hi]); add(N.score_h, 0);
    if (M[N.score_h] !== was) { P.store(N.lives, I(N.lives) + 1); M[N.life_gained] = 0xFF; }
  };
  P.score_draw = () => {
    P.lives_draw(); P.score_digits();
    M[N.panel_dim] = 0;
    if (neg(N.score_flash)) { M[N.score_second] = 0xFF; P.score_digits(); M[N.score_flash] = M[N.score_second] = 0; }
  };
  P.score_digits = () => {
    const [a, b, c, d] = neg(N.score_second) ? [N.score2_at_lo, N.score2_at_hi, N.score2_at2_lo, N.score2_at2_hi]
      : [N.score_at_lo, N.score_at_hi, N.score_at2_lo, N.score_at2_hi];
    for (let x = 2; x >= 0; x--) {
      M[N.score_index] = x;
      for (const [lo, hi, v] of [[a, b, at(N.score_l, x) >> 4], [c, d, at(N.score_l, x) & 15]]) { M[N.panel_ptr_lo] = at(lo, x); M[N.panel_ptr_hi] = at(hi, x); P.panel_char(v); }
    }
  };
  P.lives_draw = () => {
    P.setWord(N.panel_ptr_lo, 0x5597);
    M[N.panel_dim] = 0;
    if (neg(N.life_gained)) { M[N.life_gained] = 0; M[N.lives_flash] = 0x19; }
    if (P.dec(N.lives_flash) & 0x80) M[N.lives_flash] = 0;
    if (M[N.lives_flash] & 4) { M[N.panel_dim] = 0xFF; if (!neg(N.bonus)) P.store(N.sfx_request, 0x1D); }
    P.panel_char(I(N.lives));
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
