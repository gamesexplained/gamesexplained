// The moving objects the map's events start (draw_new_column, in the interrupt), moved once a
// frame by the main loop: the rising and the sinking platforms, the falling drop, the missile and
// the meanie. Each is drawn in the play screen's characters at its column, counted as level_cols
// counts, and is taken off once that column leaves the screen.
(function (root) {
'use strict';
(root.PowerGroups = root.PowerGroups || {}).objects = function (P) {
const M = P.M, Z = P.Z, T = P.T;
const ind = P.ind, rd = P.rd, wr = P.wr, B = a => P.irqByte(a);
const cell = y => ind(Z.object_cell_ptr, y);

// A column, counted as level_cols counts, on the screen (column_on_screen, $22EC): n when off it.
P.column_on_screen = function (r) {
  const d = (r.a - B(Z.level_cols)) & 0xFF;
  if (d >= 0x28) return { a: 0x80, n: true };
  return { a: d, y: d, n: false };
};
P.point_at_object_cell = function (r) {
  const c = P.column_on_screen({ a: r.a });
  if (c.n) return { n: true };
  const s = c.a + M[T.row_addr_lo + r.x];
  M[Z.object_cell_ptr] = s & 0xFF;
  M[Z.object_cell_ptr + 1] = (M[T.row_addr_hi + r.x] + (s >> 8)) & 0xFF;
  return { n: false, y: 0 };
};
P.next_object_cell = function () { return P.point_at_object_cell({ a: M[Z.object_col], x: M[Z.object_row] }); };
P.erase_object_cell = function () { wr(cell(0), 0x20); wr(cell(0x28), 0x20); };

// The platforms.
P.move_platforms = function () {
  if (M[Z.riser_on]) P.move_riser();
  if (M[Z.sinker_on]) P.move_sinker();
};
// Spaces in a platform's three columns of two rows: n when its right-hand column is off the screen.
P.erase_platform = function (r) {
  M[Z.object_row] = r.x;
  M[Z.object_col] = r.a;
  if (!P.point_at_object_cell({ a: r.a, x: r.x }).n) P.erase_object_cell();
  M[Z.object_col]++;
  if (!P.next_object_cell().n) P.erase_object_cell();
  M[Z.object_col]++;
  const c = P.next_object_cell();
  if (c.n) return { n: true };
  P.erase_object_cell();
  return { n: false };
};
P.move_riser = function () {
  if (M[Z.riser_line]) {
    M[Z.riser_line]--;
    for (let x = 0; x < 0x0F; x++) M[T.riser_chars + x] = M[T.riser_chars + 1 + x];
    M[T.riser_chars + 0x0F] = 0;
    return;
  }
  M[Z.riser_line] = 0x07;
  if (!P.erase_platform({ x: M[Z.riser_row], a: M[Z.riser_col] }).n) { P.riser_up_a_row(); return; }
  M[Z.riser_on] = 0;
};
P.riser_up_a_row = function () {
  M[Z.riser_row] = (M[Z.riser_row] - 1) & 0xFF;
  P.wrap_riser_row();
  for (let x = 8; x >= 0; x--) M[T.riser_chars + 7 + x] = M[T.riser_chars + x];
  for (let x = 7; x >= 0; x--) M[T.riser_chars + x] = 0;
  P.draw_riser({ x: M[Z.riser_row], a: M[Z.riser_col] });
};
P.wrap_riser_row = function () { if (M[Z.riser_row] & 0x80) M[Z.riser_row] = 0x0E; };
P.draw_riser = function (r) {
  M[Z.object_row] = r.x;
  M[Z.object_col] = r.a;
  if (!P.point_at_object_cell({ a: r.a, x: r.x }).n) P.draw_riser_cell();
  M[Z.object_col]++;
  if (!P.next_object_cell().n) P.draw_riser_cell();
  M[Z.object_col]++;
  if (!P.next_object_cell().n) P.draw_riser_cell();
};
P.draw_riser_cell = function () { wr(cell(0), 0x56); wr(cell(0x28), 0x57); };
P.move_sinker = function () {
  if (M[Z.sinker_line] !== 0x07) {
    M[Z.sinker_line]++;
    for (let x = 0x0E; x >= 0; x--) M[T.sinker_chars + 1 + x] = M[T.sinker_chars + x];
    M[T.sinker_chars] = 0;
    return;
  }
  M[Z.sinker_line] = 0;
  if (P.erase_platform({ x: M[Z.sinker_row], a: M[Z.sinker_col] }).n) { M[Z.sinker_on] = 0; return; }
  M[Z.sinker_row]++;
  if (M[Z.sinker_row] >= 0x0F) M[Z.sinker_row] = 0;
  for (let x = 0; x < 9; x++) M[T.sinker_chars + x] = M[T.sinker_chars + 7 + x];
  for (let x = 6; x >= 0; x--) M[T.sinker_chars + 9 + x] = 0;
  M[Z.object_row] = M[Z.sinker_row];
  M[Z.object_col] = M[Z.sinker_col];
  if (!P.point_at_object_cell({ a: M[Z.sinker_col], x: M[Z.sinker_row] }).n) P.draw_sinker_cell();
  M[Z.object_col]++;
  if (!P.next_object_cell().n) P.draw_sinker_cell();
  M[Z.object_col]++;
  if (!P.next_object_cell().n) P.draw_sinker_cell();
};
P.draw_sinker_cell = function () { wr(cell(0), 0x58); wr(cell(0x28), 0x59); };

// The falling drop (move_faller, $264F): two lines a frame, a row every fourth frame.
const F0 = T.faller_chars, F1 = T.faller_chars + 0x10;
P.move_faller = function () {
  if (!M[Z.faller_on]) return;
  if (M[Z.faller_line] !== 0x03) {
    M[Z.faller_line]++;
    for (let x = 0x0D; x >= 0; x--) { M[F0 + 2 + x] = M[F0 + x]; M[F1 + 2 + x] = M[F1 + x]; }
    for (let x = 1; x >= 0; x--) { M[F0 + x] = 0; M[F1 + x] = 0; }
    return;
  }
  M[Z.faller_line] = 0;
  M[Z.object_row] = M[Z.faller_row];
  M[Z.object_col] = M[Z.faller_col];
  if (!P.point_at_object_cell({ a: M[Z.faller_col], x: M[Z.faller_row] }).n) P.erase_object_cell();
  M[Z.object_col]++;
  if (P.next_object_cell().n) { M[Z.faller_on] = 0; return; }
  P.erase_object_cell();
  M[Z.faller_row]++;
  if (M[Z.faller_row] >= 0x0F) { M[Z.faller_on] = 0; return; }
  for (let x = 0; x < 0x0A; x++) { M[F0 + x] = M[F0 + 6 + x]; M[F1 + x] = M[F1 + 6 + x]; }
  for (let x = 5; x >= 0; x--) { M[F0 + 0x0A + x] = 0; M[F1 + 0x0A + x] = 0; }
  M[Z.object_col] = M[Z.faller_col];
  M[Z.object_row] = M[Z.faller_row];
  if (!P.point_at_object_cell({ a: M[Z.faller_col], x: M[Z.faller_row] }).n) {
    P.check_ball_below();
    wr(cell(0), 0x74); wr(cell(0x28), 0x75);
  }
  M[Z.object_col]++;
  if (P.next_object_cell().n) return;
  P.check_ball_below();
  wr(cell(0), 0x76); wr(cell(0x28), 0x77);
};
P.check_ball_below = function () {
  const v = rd(cell(0x50));
  if (v >= 0x47 && v < 0x50) M[Z.death_flag] = 0x80;
  return { y: 0 };
};

// An object's picture drawn into the characters at object_char_ptr over those under it, one cell
// at a time, as draw_ball draws the ball: each cell's character kept in under, the ball's own
// characters ($47 to $4F) taken as a space and the ball lost.
function drawCell(y, under) {
  let a = rd(cell(y));
  if (a >= 0x47 && a < 0x50) { M[Z.death_flag] = 0x80; a = 0x20; }
  M[under] = a;
  const v = (a | 0x03 << 8) << 3;
  M[Z.object_bg_ptr] = v & 0xFF;
  M[Z.object_bg_ptr + 1] = (v >> 8) & 0xFF;
  for (let k = 7; k >= 0; k--) {
    const g = rd(ind(Z.object_gfx_ptr, k));
    let o;
    if (g === 0) o = rd(ind(Z.object_bg_ptr, k));
    else {
      M[Z.object_mask_temp] = ((g << 1) & 0xFF) | g;
      o = ((((g >> 1) | g | M[Z.object_mask_temp]) ^ 0xFF) & rd(ind(Z.object_bg_ptr, k))) | g;
    }
    wr(ind(Z.object_char_ptr, k), o);
  }
}

// The missile (move_missile, $2845): a multicolour pixel left a frame, four cells in a row.
const MS = T.missile_shape;
P.move_missile = function () {
  if (!M[Z.missile_on]) return;
  if (!M[Z.missile_new]) {
    M[Z.object_col] = M[Z.missile_col];
    M[Z.object_row] = M[Z.missile_row];
    if (!P.point_at_object_cell({ a: M[Z.missile_col], x: M[Z.missile_row] }).n) wr(cell(0), M[T.missile_under]);
    M[Z.object_col]++;
    if (!P.next_object_cell().n) wr(cell(0), M[T.missile_under + 1]);
    M[Z.object_col]++;
    if (!P.next_object_cell().n) wr(cell(0), M[T.missile_under + 2]);
    M[Z.object_col]++;
    if (P.next_object_cell().n) { M[Z.missile_on] = 0; return; }
    wr(cell(0), M[T.missile_under + 3]);
  }
  M[Z.missile_new] = 0;
  if (M[Z.missile_shift]) M[Z.missile_shift]--;
  else {
    M[Z.missile_shift] = 0x03;
    M[Z.missile_col] = (M[Z.missile_col] - 1) & 0xFF;
    for (let x = 7; x >= 0; x--) { M[MS + 0x18 + x] = M[MS + 0x10 + x]; M[MS + 0x10 + x] = M[MS + 8 + x]; M[MS + 8 + x] = M[MS + x]; M[MS + x] = 0; }
  }
  for (let k = 0; k < 2; k++) for (let x = 7; x >= 0; x--) {
    let c = 0;
    for (const o of [0x18, 0x10, 0x08, 0x00]) { const v = (M[MS + o + x] << 1) | c; c = v >> 8; M[MS + o + x] = v & 0xFF; }
  }
  if (P.point_at_object_cell({ a: M[Z.missile_col], x: M[Z.missile_row] }).n) { M[Z.missile_on] = 0; return; }
  M[Z.object_gfx_ptr] = 0x9C; M[Z.object_gfx_ptr + 1] = 0x03;
  M[Z.object_char_ptr] = 0xD8; M[Z.object_char_ptr + 1] = 0x1B;
  M[Z.object_char] = 0x7B;
  for (let x = 3; x >= 0; x--) {
    drawCell(x, T.missile_under + x);
    const s1 = M[Z.object_gfx_ptr] - 8;
    M[Z.object_gfx_ptr] = s1 & 0xFF;
    M[Z.object_char_ptr] = (M[Z.object_char_ptr] - 8 - (s1 < 0 ? 1 : 0)) & 0xFF;
    wr(cell(x), M[Z.object_char]);
    M[Z.object_char] = (M[Z.object_char] - 1) & 0xFF;
  }
};

// The meanie (move_meanie, $29E0): walks left along a floor a multicolour pixel a frame, drops off
// its end two lines a frame, and is drawn in nine cells as the ball is.
const MN = T.meanie_shape, M1 = MN + 0x18, M2 = MN + 0x30;
P.move_meanie_if_any = function () {
  if (!M[Z.meanie_on]) return;
  if (M[Z.meanie_new]) for (let x = 0x47; x >= 0; x--) M[MN + x] = M[T.meanie_gfx + x];
  P.move_meanie();
};
function onFloor() {
  for (let x = 2; x >= 0; x--) {
    const v = rd(cell(M[T.cells_below_meanie + x]));
    if (v >= 0x50 && v < 0x61) return true;
  }
  return false;
}
P.move_meanie = function () {
  if (!M[Z.meanie_new]) {
    if (P.point_at_object_cell({ a: M[Z.meanie_col], x: M[Z.meanie_row] }).n) { M[Z.meanie_on] = 0; return; }
    for (let x = 8; x >= 0; x--) wr(cell(M[T.ball_cell_offsets + x]), M[T.meanie_under + x]);
    if (M[Z.meanie_falling]) {
      if (!M[Z.meanie_drop_line]) {
        if (onFloor()) { M[Z.meanie_falling] = 0; return draw(); }
        M[Z.meanie_row] = (M[Z.meanie_row] + 1) & 0xFF;
        M[Z.meanie_drop_line] = 0x03;
        for (let x = 0; x < 0x12; x++) { M[MN + x] = M[MN + 6 + x]; M[M1 + x] = M[M1 + 6 + x]; M[M2 + x] = M[M2 + 6 + x]; }
        for (let x = 5; x >= 0; x--) P.clear_meanie_lines({ a: 0, x });
      }
      M[Z.meanie_drop_line]--;
      for (let x = 0x15; x >= 0; x--) { M[MN + 2 + x] = M[MN + x]; M[M1 + 2 + x] = M[M1 + x]; M[M2 + 2 + x] = M[M2 + x]; }
      for (let x = 1; x >= 0; x--) { M[MN + x] = 0; M[M1 + x] = 0; M[M2 + x] = 0; }
    } else {
      if (!M[Z.meanie_shift]) {
        if (!onFloor()) { M[Z.meanie_falling] = 1; return draw(); }
        M[Z.meanie_shift] = 0x04;
        M[Z.meanie_col] = (M[Z.meanie_col] - 1) & 0xFF;
        for (let x = 0x17; x >= 0; x--) { M[M2 + x] = M[M1 + x]; M[M1 + x] = M[MN + x]; M[MN + x] = 0; }
      }
      M[Z.meanie_shift]--;
      for (let k = 0; k < 2; k++) for (let x = 0x17; x >= 0; x--) {
        let c = 0;
        for (const o of [M2, M1, MN]) { const v = (M[o + x] << 1) | c; c = v >> 8; M[o + x] = v & 0xFF; }
      }
      return draw();
    }
  }
  M[Z.meanie_new] = 0;
  return draw();
};
P.clear_meanie_lines = function (r) { M[MN + 0x12 + r.x] = r.a; M[M1 + 0x12 + r.x] = r.a; M[M2 + 0x12 + r.x] = r.a; };
// the meanie drawn (from j_2AC5), or taken off at the screen's left edge or the bottom
function draw() {
  if (((M[Z.meanie_col] - B(Z.level_cols)) & 0xFF) < 0x02 || M[Z.meanie_row] >= 0x0E ||
      P.point_at_object_cell({ a: M[Z.meanie_col], x: M[Z.meanie_row] }).n) { M[Z.meanie_on] = 0; return; }
  M[Z.object_gfx_ptr] = 0xA8; M[Z.object_gfx_ptr + 1] = 0x03;
  M[Z.object_char_ptr] = 0xD8; M[Z.object_char_ptr + 1] = 0x1B;
  M[Z.object_char] = 0x7B;
  for (let x = 8; x >= 0; x--) {
    drawCell(M[T.ball_cell_offsets + x], T.meanie_under + x);
    const s1 = M[Z.object_gfx_ptr] + 8;
    M[Z.object_gfx_ptr] = s1 & 0xFF;
    const s2 = M[Z.object_char_ptr] + 8 + (s1 >> 8);
    M[Z.object_char_ptr] = s2 & 0xFF;
    if (s2 > 0xFF) M[Z.object_char_ptr + 1] = (M[Z.object_char_ptr + 1] + 1) & 0xFF;
    wr(cell(M[T.ball_cell_offsets + x]), M[Z.object_char]);
    M[Z.object_char] = (M[Z.object_char] + 1) & 0xFF;
  }
}
};
})(typeof window !== 'undefined' ? window : globalThis);
