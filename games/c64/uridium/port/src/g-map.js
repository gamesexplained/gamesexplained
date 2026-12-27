// The Dreadnought ($2B40-$3085): built from its pieces, scrolled, and drawn with its
// stars, its generator ports and its colours; and its vaporising ($16D2, $173B).
(function (root) {
'use strict';
const N = root.UridiumNames;
const RANDOM = 0x0800;                             // the table of random bytes, a page
root.UridiumGroups.map = function (P) {
  const M = P.M, vic = (r, v) => P.io.vicWrite(r, v);
  const rowAt = r => M[N.row_hi + r] << 8 | M[N.row_lo + r];

  P.scroll_step = () => {
    const s = M[N.speed];
    P.setWord(N.map_pos, P.word(N.map_pos) - (s << 24 >> 24));
    M[N.fine_scroll] = 8 - M[N.map_pos] & 7;
  };
  P.draw_map = () => {
    const col = P.word(N.map_pos) + 7 >> 3;
    M[N.tmp0] = col >> 8 & 1;
    M[N.map_col] = col; M[N.map_col_hi] = 0x82 | M[N.tmp0];
    let from = M[N.map_col_hi] << 8 | M[N.map_col], to = 0x48F0;
    P.tick(75);
    for (let row = 0; row < 17; row++, from += 0x200, to += 40) {
      // from its last character to its first, some fourteen cycles each: the beam is on its way
      for (let y = 38; y >= 0; y--) { P.tick((from & 255) + y > 255 ? 15 : 14); M[to + y] = M[from + y]; }
      P.tick(32);
    }
    P.setWord(0x2C20, from - 0x200); P.setWord(0x2C23, to - 40);
    const at = M[N.map_col] + 0x12;
    M[N.under_manta] = at;
    M[N.under_manta_hi] = ((M[N.manta_y] - 0x58 & 0xF8) >> 2) + M[N.map_col_hi] + (at >> 8);
    M[N.vis_left] = (M[N.map_col_hi] & 1) << 7 | M[N.map_col] >> 1;
    M[N.vis_right] = M[N.vis_left] + 0x14;
    P.tick(80);
  };

  // --- building it
  P.index_pieces = () => {
    let p = 0xE100, x = 1;
    for (;;) {
      M[0xA400 + x] = p; M[0xA500 + x] = p >> 8;
      M[N.tmp2] = 0; P.setWord(N.ptr_c, p);
      x = x + 1 & 255;
      if (!x || !M[p]) return;
      let y = 1;
      for (let n = M[p]; n > 0; n--) y += M[p + y] + 1;
      M[N.count] = 0;
      p += y;
    }
  };
  P.clear_piece_index = () => M.fill(0, 0xA400, 0xA600);
  const piece = n => M[0xA400 + n] | M[0xA500 + n] << 8;
  P.build_map = () => {
    M[N.ports] = 0xFF;
    const l = M[N.level] & 15;
    let list = M[N.level_map_lo + l] | M[N.level_map_hi + l] << 8;
    for (let row = 0; row < 17; row++) M.fill(0x20, 0x8200 + 0x200 * row, 0x8240 + 0x200 * row);
    // the pieces side by side, each column from the bottom row up
    let col = 0xA240;
    while (col < 0xA400) {
      const n = M[list];
      if (n) list++;
      const p = piece(n || 1);
      P.setWord(N.ptr_c, p);
      let y = 1;
      for (let left = M[p]; left > 0 && col < 0xA400; left--, col++) {
        let d = col, k = M[p + y++] & 0x1F;
        for (; k > 0; k--, d -= 0x200) M[d] = M[p + y++];
        for (; d >= 0x8200; d -= 0x200) M[d] = 0x20;
        M[N.tmp2] = y;
      }
    }
    list++;
    // then pieces laid over it, each a row, a column and a number
    let at = col;
    for (;;) {
      const hi = (M[list] | 0x80) & 0xBF;
      at = hi << 8 | at & 0xFF;
      if (hi >= 0xA4) break;
      at = hi << 8 | M[list + 1];
      const n = M[list + 2];
      if (!n) break;
      list += 3;
      const p = piece(n);
      P.setWord(N.ptr_c, p);
      let y = 1;
      for (let left = M[p]; left > 0; left--, at++) {
        let d = at;
        for (let k = M[p + y++] & 0x1F; k > 0; k--, d -= 0x200) {
          const c = M[p + y++];
          M[N.tmp2] = y; P.setWord(N.ptr_d, d);
          if (c !== 0x20) M[d] = c;
          P.note_port(c, d);
        }
        P.setWord(N.ptr_d, d);
      }
      M[N.count] = 0;
    }
    P.setWord(N.ptr_a, list); P.setWord(N.ptr_b, at);
  };
  // a generator port: where it is, for its flashing and for the mines
  P.note_port = (c, d) => {
    if (c < 0x59 || c >= 0x5C) return;
    const y = M[N.ports] + 1 & 255;
    if (y >= 16) return;
    M[N.ports] = y;
    const hi = d >> 8;
    M[N.port_col_hi + y] = hi & 1;
    M[N.port_row + y] = hi - 0x82 + 12 >> 1;
    M[N.port_col + y] = d;
    M[N.port_half_col + y] = (d & 0x1FF) >> 1;
    M[N.port_screen_col + y] = 0xFF;
  };

  // --- the stars
  P.make_stars = () => {
    for (let c = 0x14; c <= 0x18; c++) M[N.star_cols_used + c] = 1;
    let i = 0;
    const next = () => M[RANDOM + i++];
    for (let s = 15; s >= 0; s--) {
      let row = (next() & 15) + 7;
      if (M[N.star_rows_used + row]) row = P.pick_star_row(row);
      M[N.star_rows_used + row]++;
      let col = next() & 0x1F;
      if (col >= 0x14) col += 5;
      if (M[N.star_cols_used + col]) col = P.pick_star_column(col);
      M[N.star_cols_used + col]++;
      const lo = M[N.row_lo + row] + col;
      M[N.stars_lo + s] = lo; M[N.stars_hi + s] = M[N.row_hi + row] + (lo >> 8);
      M[N.stars_colour_hi + s] = M[N.colour_row_hi + row] + (lo >> 8);
      M[N.stars_char + s] = (next() & 1) + 0x42;
    }
    M[N.tmp1] = i;
    M.fill(0, N.star_rows_used, N.star_rows_used + 0x41);
  };
  const pick = (used, size) => x => {
    for (M[N.count] = M[N.tries]; ;) {
      x = (x + 7) & 255;
      if (x >= size) x -= used === N.star_rows_used ? 16 : size;
      if (!P.dec(N.count) || !M[used + x]) return x;
    }
  };
  P.pick_star_row = pick(N.star_rows_used, 0x17);
  P.pick_star_column = pick(N.star_cols_used, 0x27);
  P.draw_stars = () => {
    let p = 0;
    for (let x = M[N.tries]; x >= 0; x--) {
      p = M[N.stars_hi + x] << 8 | M[N.stars_lo + x];
      const space = M[p] === 0x20;
      if (space) M[p] = M[N.stars_char + x];
      p = M[N.stars_colour_hi + x] << 8 | p & 0xFF;
      P.wr(p, M[space ? N.star_colour : N.map_colour]);
      P.tick(space ? 56 : 50);
    }
    P.setWord(N.ptr_b, p);
    // the star characters shifted against the fine scroll, so that they stand still
    M[0x7A15] = M[0x7A1A] = M[0x7A1B] = M[N.star_masks + M[N.fine_scroll]];
    P.tick(34);
  };
  // the two rows above the playfield and the two below
  P.star_row = () => {
    const d = P.word(N.ptr_d);
    for (let y = 38; y >= 0; y--) {
      const r = M[RANDOM + M[N.tmp1]++];
      M[d + y] = r < 0xF0 ? 0x20 : r >= 0xF8 ? 0x42 : 0x43;
    }
  };
  P.star_rows = () => {
    M[N.tmp1] = 0x30;
    for (const d of [0x48A0, 0x48C8, 0x4B98, 0x4BC0]) { P.setWord(N.ptr_d, d); P.star_row(); }
    for (let y = 0; y < 6; y++) M[0x4BAC + y] = M[0x4BD4 + y] = 0x20;
  };

  // --- colours
  P.level_colours = () => {
    const s = M[N.mono] ? 0 : M[N.level_scheme + M[N.level]];
    for (let y = 0; y < 5; y++) M[N.level_mc2 + y] = M[N.colour_schemes + 5 * s + y];
    vic(0x23, M[N.level_mc2]); vic(0x22, M[N.level_mc1]); vic(0x25, M[N.manta_mc]); vic(0x26, 0xF1);
    M[N.star_colour] = M[N.map_colour] & 0xF7;
    M[N.count] = 0;
    P.setWord(N.ptr_d, 0xD8A0);
    P.fill_rows(2, M[N.star_colour]); P.fill_rows(17, M[N.map_colour]); P.fill_rows(2, M[N.star_colour]);
  };
  P.port_colour = () => { M[N.port_colour_now] = M[N.port_colours + (M[N.frame] >> 3 & 7)]; };
  P.draw_ports = () => {
    let x = M[N.ports];
    if (x & 0x80) return;
    P.count('port', x + 1);
    for (; x >= 0; x--) {
      const row = M[N.port_row + x], cell = M[N.colour_row_hi + row] << 8 | M[N.row_lo + row];
      P.setWord(N.port_cell, cell);
      const was = M[N.port_screen_col + x], half = M[N.port_half_col + x];
      if (!(was & 0x80)) P.wr(cell + was, M[N.map_colour]);
      if (half < M[N.vis_left] || half >= M[N.vis_right]) { M[N.port_screen_col + x] = 0xFF; continue; }
      const col = M[N.port_screen_col + x] = M[N.port_col + x] - M[N.map_col] & 255;
      if (col & 0x80) M[N.port_screen_col + x] = 0xFF; else P.wr(cell + col, M[N.port_colour_now]);
    }
  };

  // --- the end of it
  P.random_heights = () => {
    P.setWord(N.vapour, 0x83E0);
    let h = 8;
    for (let x = 17; x > 0; x--) {
      const r = P.random();
      if (r >= 0xAA) { if (h) h--; } else if (r >= 0x55 && h < 16) h++;
      M[N.vapour_heights + x] = h;
    }
    M[N.tmp0] = h;
  };
  P.vaporise_column = () => {
    let p = P.word(N.vapour);
    P.setWord(N.ptr_a, p);
    if (p >> 8 === 0x82 && (p & 255) < 0x20) return;
    for (let x = 17; x > 0; x--, p += 0x200) {
      const a = p + M[N.vapour_heights + x];
      for (let i = 0; i < 3; i++) if (M[a + i] !== 0x20) M[a + i] = (P.random() & 1) + 0xF9 + 2 * i;
      for (let i = 3; i < 6; i++) M[a + i] = 0x20;
    }
    P.setWord(N.ptr_a, p);
    P.setWord(N.vapour, P.word(N.vapour) - 1);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
