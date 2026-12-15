// The areas, the scroll and the background: an area read from its record and its first screen
// built (area_start), the figures it starts with (figures_reset, figures_spawn, fig_spawn), the
// scenery built a column at a time from seven layers of tiles and the objects (column_build), the
// scroll (scroll_step and scroll_flip at the top of each frame, screen_prepare in the panel's
// interrupt: two playfield screens, one shown while the other is copied shifted a column), the
// test for the scroll's speed (scroll_start_test) and the area's end, the animated characters and
// the tile set swapped with the one kept under the I/O chips (tileset_load).
// scroll_step, scroll_flip, screen_prepare and colours_scroll run in the interrupts (P.inIrq set by
// their caller); column_build and what it calls run there too, and in the main program when an
// area starts.
(function (root) {
'use strict';
const G = root.SWGroups = root.SWGroups || {};
// The camera ($A4/$A5), which scroll_step moves in the interrupt at the frame's top and fig_spawn
// and scroll_start_test read in the main program (g-figures.js lists it too).
root.SWIrqBytes = (root.SWIrqBytes || []).concat([0xA4, 0xA5]);
G.areas = function (P) {
  const M = P.M, B = P.B, io = P.io, N = root.SWNames;
  const { figure_pair, type_height, type_listen, type_script_low, type_script_high, type_actions_low,
    type_actions_high, type_frames_low, type_frames_high, type_colour, type_health, type_width,
    type_piece_set, slot_first_wait, slot_height_add, fig_piece_set, object_low, object_high, tile_low,
    tile_high, ground_low, ground_high, colour_table_low, colour_table_high, column_chars, column_colours,
    ground_height, ground_event, column_now, column_offsets, area_low, area_high, colour_band_starts,
    copy_speeds, scroll_up_at, scroll_down_below, scroll_speed_up, scroll_speed_down, anim_low, anim_high,
    tileset_now, column_write_ops } = N;
  // The processor's interrupt flag, for a routine that saves it (PHP, SEI ... PLP): 1 when held off
  const iflag = () => (io.iflag ? io.iflag() : 0);
  // A pointer in zero page plus Y, as (zp),Y reads it
  const ind = P.ind;

  // fig_spawn ($5436): figure type A at X columns (of eight pixels) right of the camera, in the
  // first free slot (flags $62 bit 6 clear), its variables from the type's tables; its sprite pair
  // off screen, set with the interrupts held off. Carry clear when every slot is taken; else set,
  // with the slot in X.
  P.fig_spawn = function (r) {
    const off = r.x & 255, t = r.a & 255;
    P.store(0xEB, off);
    let x = 0;
    for (;;) {
      P.count('slot_test');
      if (!(B(0x62 + x) & 0x40)) break;
      if (++x === 4) return { a: 0x40, x: 4, y: t, c: 0 };
    }
    const lo = ((off << 3) & 255) + B(0xA4);
    M[0x56 + x] = lo & 255;
    M[0x5A + x] = ((off >> 5) + B(0xA5) + (lo >> 8)) & 255;
    M[0x26C4 + x] = 0; M[0x26E0 + x] = 0; M[0x2710 + x] = 0; M[0x66 + x] = 0;
    M[0x2718 + x] = 0x2D;
    M[0x26C8 + x] = M[slot_first_wait + x];
    M[0x5E + x] = (M[type_height + t] + M[slot_height_add + x]) & 255;
    P.store(0x62 + x, 0x40);
    M[0x66 + x] = 0;
    M[0x6E + x] = M[type_listen + t];
    M[0x26CC + x] = M[type_script_low + t];
    M[0x26D0 + x] = M[type_script_high + t];
    M[0x26D4 + x] = M[type_actions_low + t];
    M[0x26D8 + x] = M[type_actions_high + t];
    M[0x2724 + x] = M[type_frames_low + t];
    M[0x2728 + x] = M[type_frames_high + t];
    M[0x272C + x] = M[type_colour + t];
    M[0x2714 + x] = M[type_health + t];
    M[0x271C + x] = M[type_width + t];
    M[0x2720 + x] = (0x28 - M[0x271C + x]) & 255;
    M[fig_piece_set + x] = M[type_piece_set + t];
    M[0x2730 + x] = 0xFF; M[0x2734 + x] = 0xFF;
    const y = M[figure_pair + x];
    const i = iflag();
    P.sei();
    P.store(0x28 + y, 0); P.store(0x20 + y, 1); P.store(0x1C + y, 0x96); P.store(0x2C + y, 0);
    if (!i) P.cli();
    return { a: 0, x, y, c: 1 };
  };
  // figures_reset ($54F6): every figure's flags and the controls ($44) cleared, then Usagi (type 0)
  // started twelve columns right of the camera.
  P.figures_reset = function () {
    M[0x44] = 0;
    for (let x = 0; x < 4; x++) M[0x62 + x] = 0;
    return P.fig_spawn({ a: 0, x: 0x0C });
  };
  // object_draw ($5723): column X of object A ($80-$BF), from its list (object_low/object_high): its
  // width, its count of parts, then three bytes a part (first column, row, tile); each part whose
  // sixteen columns take in this one draws its tile's column there (tile_column). Carry clear when
  // X is past the object's width.
  P.object_draw = function (r) {
    const col = r.x & 255;
    M[0x81] = col;
    const o = r.a & 0x7F;
    M[0x7F] = M[object_low + o]; M[0x80] = M[object_high + o];
    const w = M[ind(0x7F, 0)];
    if (w < col) return { a: w, x: col, y: 0, c: 0 };
    M[0x82] = M[ind(0x7F, 1)];
    M[0x83] = 2;
    let y = 2, x = col;
    do {
      P.count('object_part');
      const d = (M[0x81] - M[ind(0x7F, y)]) & 255;
      if (d < 0x10) {
        M[0x84] = M[ind(0x7F, (y + 1) & 255)];
        x = P.tile_column({ a: M[ind(0x7F, (y + 2) & 255)], x: d, y: M[0x84] }).x;
      }
      M[0x83] = y = (M[0x83] + 3) & 255;
      M[0x82] = (M[0x82] - 1) & 255;
    } while (M[0x82]);
    return { a: y, x, y, c: 1 };
  };
  // tile_column ($576B): column X of tile A into the column being built (column_chars and
  // column_colours) from row Y. A tile is a header (width in columns, low nibble; height in rows,
  // high nibble), a colour index into the area's colour table at ($7D), a ground entry
  // (ground_adjust, when not 0), then its characters a column at a time. A tile of $80 or more is
  // a ground entry alone (A AND $3F), in its first five columns. Carry clear when X is past the
  // tile's width.
  P.tile_column = function (r) {
    const row = r.y & 255, t = r.a & 255;
    let x = r.x & 255;
    M[0x76] = row;
    if (t & 0x80) {
      if (x >= 5) return { a: x, x, y: t, c: 0 };
      const g = P.ground_adjust({ a: t & 0x3F, x });
      return { a: g.a, x: g.x, y: g.y, c: 1 };
    }
    M[0x77] = x;
    M[0x72] = M[tile_low + t]; M[0x73] = M[tile_high + t];
    const last = ((M[ind(0x72, 0)] & 0x0F) - 1) & 255;
    if (last < M[0x77]) return { a: last, x, y: row, c: 0 };
    M[0x77] = x; M[0x76] = row;
    M[0x78] = M[ind(0x7D, M[ind(0x72, 1)])];
    const g = M[ind(0x72, 2)];
    if (g) { P.ground_adjust({ a: g, x }); x = M[0x77]; }
    const h = M[ind(0x72, 0)] >> 4;
    M[0x79] = h; M[0x7A] = h;
    if (h === 3) {
      let y = (M[column_offsets + x] + 3) & 255;
      const at = M[0x76];
      M[column_chars + at] = M[ind(0x72, y)]; y = (y + 1) & 255;
      M[column_chars + 1 + at] = M[ind(0x72, y)]; y = (y + 1) & 255;
      M[column_chars + 2 + at] = M[ind(0x72, y)];
      P.count('tile_char', 3);
      const c = M[0x78];
      M[column_colours + at] = c; M[column_colours + 1 + at] = c; M[column_colours + 2 + at] = c;
      return { a: c, x: at, y, c: 1 };
    }
    let y = (P.multiply({ a: h, x }).a + 3) & 255;
    x = M[0x76];
    do {
      M[column_chars + x] = M[ind(0x72, y)];
      y = (y + 1) & 255; x = (x + 1) & 255;
      M[0x79] = (M[0x79] - 1) & 255;
      P.count('tile_char');
    } while (M[0x79]);
    const c = M[0x78];
    x = M[0x76];
    y = M[0x7A];
    do { M[column_colours + x] = c; x = (x + 1) & 255; y = (y - 1) & 255; } while (y);
    return { a: c, x, y: 0, c: 1 };
  };
  // ground_adjust ($580F): sub-column X's pair of ground entry A (ground_low/ground_high): the first,
  // when not 0, raises the column's ground ($A6); the second, when not 0, is its event ($A7).
  P.ground_adjust = function (r) {
    const e = r.a & 255, x = r.x & 255;
    M[0x74] = M[ground_low + e]; M[0x75] = M[ground_high + e];
    let y = (x << 1) & 255;
    let a = M[ind(0x74, y)];
    if (a) M[0xA6] = (a + M[0xA6]) & 255;
    y = (y + 1) & 255;
    a = M[ind(0x74, y)];
    if (a) M[0xA7] = a;
    return { a, x, y };
  };
  // colour_table_set ($582E): ($7D) at colour table A, which turns a tile's colour index into a
  // colour.
  P.colour_table_set = function (r) {
    const y = r.a & 255;
    M[0x7D] = M[colour_table_low + y]; M[0x7E] = M[colour_table_high + y];
    return { a: M[0x7E], y };
  };
  // ground_shift ($583A): the 40 columns' ground heights and events one place left.
  P.ground_shift = function () {
    for (let y = 0; y < 0x27; y++) {
      M[ground_height + y] = M[ground_height + 1 + y];
      M[ground_event + y] = M[ground_event + 1 + y];
    }
    return { a: M[ground_event + 0x27], x: 0, y: 0x27 };
  };
  // column_write ($584F): the column built (column_chars, column_colours), rows 2 to 22, into screen
  // column column_now of both playfield screens and of colour RAM, through the three stores whose
  // addresses it writes into its own code (column_write_ops); then the column's ground height and
  // event, and its colours of rows 2 to 6 in the message window's copy at $2590.
  P.column_write = function () {
    const ops = [column_write_ops, column_write_ops + 3, column_write_ops + 9];
    const lo = (M[column_now] + 0x50) & 255;
    for (const o of ops) M[o] = lo;
    M[ops[0] + 1] = 0x28; M[ops[1] + 1] = 0x2C; M[ops[2] + 1] = 0xD8;
    const at = o => M[o] | M[o + 1] << 8;
    for (let y = 2; y < 0x17; y++) {
      const ch = M[column_chars + y];
      P.wr(at(ops[0]), ch);
      P.wr(at(ops[1]), ch);
      P.wr(at(ops[2]), M[column_colours + y]);
      const s = M[ops[0]] + 0x28;
      for (const o of ops) M[o] = s & 255;
      if (s > 255) for (const o of ops) M[o + 1] = (M[o + 1] + 1) & 255;
    }
    const y = M[column_now];
    M[ground_height + y] = M[0xA6];
    M[ground_event + y] = M[0xA7];
    for (let k = 0; k < 5; k++) M[0x2590 + 0x28 * k + y] = M[column_colours + 2 + k];
    return { a: M[column_colours + 6], y };
  };
  // multiply ($58CC): A times X by shifts and adds, the low byte of the product in A; it stops when
  // a sum comes to 0, as the game's loop does.
  P.multiply = function (r) {
    let m = r.x & 255, n = r.a & 255, a = 0;
    for (;;) {
      P.count('multiply_step');
      const c = n & 1;
      n >>= 1;
      let z = n === 0;
      if (c) { a = (a + m) & 255; z = a === 0; }
      if (z) break;
      m = (m << 1) & 255;
    }
    M[0x7B] = m; M[0x7C] = n;
    return { a };
  };
  // column_build ($5976): the next column of scenery: the ground's height ($A6) from the area's
  // ($AF), the seven layers (layers_draw), the objects (objects_draw), the column written to the
  // screens (column_write), the figures that start at it (figures_spawn). Every five columns ($A0)
  // each layer moves on to its next tile; the area's column count ($A8/$A9) counts on.
  P.column_build = function () {
    M[0xA6] = M[0xAF];
    M[0xA7] = 0;
    const l = P.layers_draw();
    const o = P.objects_draw({ x: l.x });
    P.column_write();
    const r = P.figures_spawn({ x: o.x });
    let a = M[0xA0] = (M[0xA0] + 1) & 255;
    if (a >= 5) {
      a = M[0xA0] = 0;
      for (let k = 0; k < 7; k++) M[0x97 + k] = (M[0x97 + k] + 1) & 255;
    }
    M[0xA8] = (B(0xA8) + 1) & 255;
    if (!M[0xA8]) M[0xA9] = (B(0xA9) + 1) & 255;
    return { a, x: r.x, y: r.y };
  };
  // area_end_test ($59AB): carry set while the area's column count ($A8/$A9) is below its end
  // ($AA/$AB), the high bytes first; a high byte above the end's still tests the low bytes.
  P.area_end_test = function () {
    let a = B(0xA9);
    if (a < M[0xAB]) return { a, c: 1 };
    a = B(0xA8);
    return { a, c: a < M[0xAA] ? 1 : 0 };
  };
  // area_exit_test ($59BB): carry set when Usagi leaves the area: $AE set (the demo or a script
  // ended it), or the scroll at the area's end, his sprite pair on screen ($20), no figure holding
  // the exit (boss_test) and his sprite's X ($1C) 40 or more.
  P.area_exit_test = function () {
    const e = M[0xAE];
    if (e) return { a: e, c: 1 };
    const t = P.area_end_test();
    if (t.c) return { a: t.a, c: 0 };
    const h = B(0x20);
    if (!h) return { a: h, c: 0 };
    const b = P.boss_test();
    if (b.c) return { a: b.a, c: 0 };
    const a = B(0x1C);
    return { a, c: a >= 0x28 ? 1 : 0 };
  };
  // layers_draw ($59D6): this column of each of the seven layers, at rows 2, 5, 8 ... 20 (tile_column):
  // layer k's list at ($85 + 2k), at its own place ($97 + k), names a tile for every five columns,
  // and $FF in it starts the list again.
  P.layers_draw = function () {
    let r;
    for (let k = 0; k < 7; k++) {
      let a;
      while ((a = M[ind(0x85 + 2 * k, M[0x97 + k])]) === 0xFF) { M[0x97 + k] = 0; P.count('layer_restart'); }
      r = P.tile_column({ a, x: M[0xA0], y: 2 + 3 * k });
    }
    return r;
  };
  // objects_draw ($5A71): the objects this column falls in, from the area's list at ($93): four bytes
  // each (column high, column low, row, tile or object $80-$BF), in column order. An object past
  // the column (carry clear from its drawing) or behind it moves the list's pointer on by one
  // entry, dropping the first, and the list is read again from there.
  P.objects_draw = function (r0) {
    let y = 0, x = r0 && r0.x;
    for (;;) {
      P.count('object_test');
      const hi = M[ind(0x93, y)], a9 = B(0xA9);
      let drop = hi < a9;
      if (!drop) {
        if (hi !== a9) return { a: (hi - a9) & 255, x, y };
        y = (y + 1) & 255;
        const d = (B(0xA8) - M[ind(0x93, y)]) & 255;
        if (d & 0x80) return { a: d, x, y };
        M[0xA1] = d;
        y = (y + 1) & 255;
        M[0xA2] = M[ind(0x93, y)];
        y = (y + 1) & 255;
        const t = M[ind(0x93, y)];
        y = (y + 1) & 255;
        M[0xA3] = y;
        const r = (t & 0x80) && t < 0xC0 ? P.object_draw({ a: t, x: M[0xA1], y: M[0xA2] })
          : P.tile_column({ a: t, x: M[0xA1], y: M[0xA2] });
        y = M[0xA3];
        x = r.x;
        drop = !r.c;
      }
      if (drop) {
        const p = M[0x93] + 4;
        M[0x93] = p & 255;
        if (p > 255) M[0x94] = (M[0x94] + 1) & 255;
        y = 0;
      }
    }
  };
  // figures_spawn ($5AC0): the figures the area's spawn list at ($95) starts at this column: five
  // bytes each (column high, column low, column offset, limit, type), read in order from $9F to the
  // first still ahead. Each starts by fig_spawn; a limit not 0 gives it the X (the camera plus 8 ×
  // limit, $2730/$2734) past which it gets event 8. With no slot free the entry is passed over.
  P.figures_spawn = function (r0) {
    let x = r0 && r0.x;
    for (;;) {
      P.count('spawn_test');
      let y = M[0x9F];
      let a = M[ind(0x95, y)];
      if (a !== B(0xA9)) return { a, x, y };
      y = (y + 1) & 255;
      a = B(0xA8);
      if (a < M[ind(0x95, y)]) return { a, x, y };
      y = (y + 1) & 255;
      const off = M[ind(0x95, y)];
      y = (y + 1) & 255;
      const limit = M[ind(0x95, y)];
      y = (y + 1) & 255;
      const t = M[ind(0x95, y)];
      y = (y + 1) & 255;
      M[0x9F] = y;
      const r = P.fig_spawn({ a: t, x: off });
      x = r.x;
      if (!r.c) return { a: limit, x, y: r.y };
      if (!limit) continue;
      const v = limit << 3;
      P.store(0x02, v >> 8);
      const lo = (v & 255) + B(0xA4);
      M[0x2730 + r.x] = lo & 255;
      M[0x2734 + r.x] = (B(0xA5) + M[0x02] + (lo >> 8)) & 255;
      x = r.x;
    }
  };
  // area_start ($5B05): area A's record (area_low/area_high, 28 bytes): the seven layer lists, the
  // object and spawn lists ($85-$96), the tile set (low nibble; its colour table, high nibble), the
  // stage ($55), the start and end columns ($A8-$AB), the two shared character colours ($D022,
  // $D023) and the two next areas ($AC, $AD). The tile set loaded with its animation and colour
  // table, every list's place cleared, and the first 40 columns built.
  P.area_start = function (r) {
    const y = r.a & 255;
    M[0x02] = M[area_low + y]; M[0x03] = M[area_high + y];
    const rec = k => M[ind(0x02, k)];
    for (let k = 0; k < 14; k++) M[0x85 + k] = rec(k);
    M[0x93] = rec(14); M[0x94] = rec(15); M[0x95] = rec(16); M[0x96] = rec(17);
    const ts = rec(18);
    M[0x55] = rec(19);
    M[0xA8] = rec(20); M[0xA9] = rec(21); M[0xAA] = rec(22); M[0xAB] = rec(23);
    P.wr(0xD022, rec(24));
    P.wr(0xD023, rec(25));
    M[0xAC] = rec(26); M[0xAD] = rec(27);
    P.tileset_load({ a: ts & 0x0F });
    P.anim_set({ a: ts & 0x0F });
    P.colour_table_set({ a: ts >> 4 });
    for (let k = 0; k < 7; k++) M[0x97 + k] = 0;
    M[0xA0] = 0; M[0x9E] = 0; M[0x9F] = 0;
    M[0xAE] = 0; M[0xAF] = 0;
    M[column_now] = 0;
    for (;;) {
      P.column_build();
      if (M[column_now] >= 0x27) return { a: M[column_now], c: 1 };
      M[column_now] = (M[column_now] + 1) & 255;
    }
  };
  // colours_scroll ($5BA6): colour RAM one column left, as the screens swap ($BD counts the swaps).
  // A tile's colour fills its five columns, so only one column in five moves: the one this
  // sub-column ($A0) puts at a tile's edge, eight to a row. The rows the message window keeps
  // ($E9) move in their copy at $2590, the playfield's below them in colour RAM in bands, to row 20
  // plus $B1 less $14.
  P.colours_scroll = function () {
    M[0xBD] = (M[0xBD] + 1) & 255;
    const rd = P.rd, wr = P.wr;
    // eight columns, five apart, of rows from base + y, each moved one place left; y on a row
    // (40, within the byte) after each
    const rows = (base, y, n, ram) => {
      do {
        P.count('colour_row');
        for (let k = 0; k < 40; k += 5) {
          if (ram) M[base - 1 + k + y] = M[base + k + y];
          else wr(base - 1 + k + y, rd(base + k + y));
        }
        y = (y + 0x28) & 255;
        n = (n - 1) & 255;
      } while (n);
      return y;
    };
    let y = (M[colour_band_starts + M[0xB0]] - M[0xA0]) & 255;
    if (M[0xE9]) y = rows(0x2590, y, M[0xE9], true);
    const a1 = (6 - M[0xB0]) & 255;
    const n = (a1 - M[0xE9]) & 255;
    if (n && a1 >= M[0xE9]) y = rows(0xD850, y, n, false);
    const y0 = (5 - M[0xA0]) & 255;
    rows(0xD940, y0, 6, false);
    rows(0xDA30, y0, 6, false);
    y = rows(0xDB20, y0, (M[0xB1] - 0x11) & 255, false);
    return { a: y, x: 0, y };
  };
  // screen_copy_left ($5D64): column Y + 1 of the screen at $2800 into column Y of the one at $2C00,
  // rows 2 to 22.
  P.screen_copy_left = function (r) {
    const y = r.y & 255;
    let a = 0;
    for (let k = 0; k < 21; k++) M[0x2C4F + 0x28 * k + y] = a = M[0x2850 + 0x28 * k + y];
    return { a, y };
  };
  // screen_copy_right ($5DE3): the same from the screen at $2C00 to the one at $2800.
  P.screen_copy_right = function (r) {
    const y = r.y & 255;
    let a = 0;
    for (let k = 0; k < 21; k++) M[0x284F + 0x28 * k + y] = a = M[0x2C50 + 0x28 * k + y];
    return { a, y };
  };
  // scroll_flip ($5E62), in the interrupt at the frame's top: when a column step is due ($B5) and
  // the hidden screen is ready ($B6), colour RAM scrolled (colours_scroll), the other screen shown
  // ($BA bit 4), the new right-hand column built (column_build) and the ground moved
  // (ground_shift); then the hidden screen's copy started again from column 1, at copy_speeds by
  // the speed ($B4) columns a frame.
  P.scroll_flip = function () {
    let a = M[0xB5];
    if (!a) return { a };
    a = M[0xB6];
    if (!a) return { a };
    P.colours_scroll();
    M[0xBA] ^= 0x10;
    P.column_build();
    P.ground_shift();
    M[0xB5] = 0; M[0xB7] = 1; M[0xB6] = 0;
    const y = M[0xB4];
    M[0xB8] = a = M[copy_speeds + y];
    return { a, y };
  };
  // screen_prepare ($5E8D), in the panel's interrupt: the next $B8 columns of the shown screen
  // ($BA bit 4) copied a column left into the hidden one, from column $B7; once all 40 are,
  // the hidden screen is ready ($B6).
  P.screen_prepare = function () {
    let y = M[0xB7];
    if (y !== 0x29) {
      M[0xB9] = M[0xB8];
      const copy = M[0xBA] & 0x10 ? P.screen_copy_right : P.screen_copy_left;
      for (;;) {
        P.count('column_copy');
        copy({ y });
        y = M[0xB7] = (M[0xB7] + 1) & 255;
        if (y === 0x29) break;
        M[0xB9] = (M[0xB9] - 1) & 255;
        if (!M[0xB9]) break;
      }
      if (M[0xB7] !== 0x29) return { a: M[0xB7], y };
    }
    M[0xB6] = 1;
    return { a: 1, y };
  };
  // scroll_start_test ($5EC9): for Usagi (figure X with $62 bit 7) the scroll's speed $B4 (0, 1 or
  // 2) from his distance from the camera: up a step at scroll_up_at, down one below
  // scroll_down_below, 2 when he is past the screen's 256th pixel, down one when he stands or walks
  // left ($26C4 0 or negative); 0 when the scroll is held ($BC) or the area is at its end.
  P.scroll_start_test = function (r) {
    const x = r.x & 255;
    M[0x43] = x;
    let y = 0;
    if (!(B(0x62 + x) & 0x80)) return { a: 0, x, y };
    const set = a => { M[0xB4] = y; return { a, x: M[0x43], y }; };
    const down = a => { y = M[scroll_speed_down + M[0xB4]]; return set(a); };
    if (M[0xBC]) return set(M[0xBC]);
    const t = P.area_end_test();
    if (!t.c) return set(t.a);
    const sp = M[0x26C4 + x];
    if (sp & 0x80 || !sp) return down(sp);
    const d = M[0x56 + x] - B(0xA4);
    P.store(0x02, d & 255);
    const hi = (M[0x5A + x] - B(0xA5) - (d < 0 ? 1 : 0)) & 255;
    if (hi & 0x80) return down(hi);
    if (hi) { y = 2; return set(hi); }
    const a = M[0x02], s = M[0xB4];
    y = M[scroll_speed_up + s];
    if (a >= M[scroll_up_at + s]) return set(a);
    y = M[scroll_speed_down + s];
    if (a < M[scroll_down_below + s]) return set(a);
    return { a, x: M[0x43], y };
  };
  // scroll_reset ($5F1B): the scroll stopped (speed, fine scroll, held, the swaps counted, the
  // message's rows kept all 0), the screen at $2800 shown ($BA = $AC), and the whole shown screen
  // copied a column left into the hidden one, so that the first column step can come at once.
  P.scroll_reset = function () {
    M[0xB5] = 0; M[0xB4] = 0; M[0xBB] = 0; M[0xBD] = 0; M[0xBC] = 0; M[0xE9] = 0;
    M[0xB6] = 1; M[0xB8] = 1; M[0xB7] = 1;
    M[0xB0] = 0; M[0xB1] = 0x14; M[0xBA] = 0xAC;
    let a = 0xAC, y;
    while ((y = M[0xB7]) !== 0x29) {
      a = P.screen_copy_left({ y }).a;
      M[0xB7] = (M[0xB7] + 1) & 255;
    }
    return { a, y };
  };
  // scroll_step ($5F4C), in the interrupt at the frame's top: while the area is not at its end, the
  // fine scroll ($BB) moved on by the speed ($B4); past a column it asks for a column step ($B5),
  // or holds at 0 while the hidden screen is not ready ($B6). The camera ($A4/$A5) moves on by the
  // speed, and each sprite pair's X back: what is left of it in $28 first, then $1C/$20, which
  // goes to $196 (off screen) below 0.
  P.scroll_step = function () {
    const t = P.area_end_test();
    if (!t.c) return { a: t.a, c: 0 };
    const sp = M[0xB4];
    const f = M[0xBB] - sp;
    if (f >= 0) M[0xBB] = f;
    else if (!M[0xB6]) M[0xBB] = 0;
    else { M[0xB5] = 1; M[0xBB] = (f + 8) & 255; }
    const c = M[0xA4] + sp;
    M[0xA4] = c & 255;
    M[0xA5] = (M[0xA5] + (c >> 8)) & 255;
    let a = 0;
    for (let x = 0; x < 4; x++) {
      const v = a = (M[0x28 + x] - sp) & 255;
      M[0x28 + x] = v;
      if (!(v & 0x80)) continue;
      a = 0;
      const s = v + M[0x1C + x];
      M[0x1C + x] = s & 255;
      if (s < 256) {
        M[0x20 + x] = (M[0x20 + x] - 1) & 255;
        if (!(M[0x20 + x] & 0x80)) { M[0x28 + x] = 0; continue; }
        M[0x20 + x] = 1;
        M[0x1C + x] = 0x96;
      }
      M[0x28 + x] = 0;
    }
    return { a, x: 4, c: 1 };
  };
  // chars_animate ($6678): every 12 passes ($EE), the tile set's animation list at ($EC) from its
  // place ($EF): pairs of characters whose eight bytes are swapped (chars_swap), to a pair whose
  // second is 0 (the turn's end) or 1 (the list starts again next time).
  P.chars_animate = function () {
    M[0xEE] = (M[0xEE] - 1) & 255;
    if (M[0xEE]) return {};
    M[0xEE] = 0x0C;
    for (;;) {
      let y = M[0xEF];
      const x = M[ind(0xEC, y)];
      y = (y + 1) & 255;
      const a = M[ind(0xEC, y)];
      y = (y + 1) & 255;
      M[0xEF] = y;
      if (a === 0) return { a, x, y };
      if (a === 1) { M[0xEF] = 0; return { a: 0, x, y }; }
      P.chars_swap({ a, x });
    }
  };
  // chars_swap ($669F): the eight bytes of characters A and X of the character set at $3000
  // swapped.
  P.chars_swap = function (r) {
    const a = r.a & 255, x = r.x & 255;
    M[0x03] = ((a >> 5) + 0x30) & 255; P.store(0x02, (a << 3) & 255);
    M[0x05] = ((x >> 5) + 0x30) & 255; M[0x04] = (x << 3) & 255;
    let t = 0;
    for (let y = 0; y < 8; y++) {
      const p = ind(0x02, y), q = ind(0x04, y);
      t = M[p]; M[p] = M[q]; M[q] = t;
    }
    return { a: t, x: t, y: 8 };
  };
  // anim_set ($66D4): tile set A's animation list (anim_low/anim_high), from its start, the next
  // turn twelve passes away.
  P.anim_set = function (r) {
    const y = r.a & 255;
    M[0xEC] = M[anim_low + y]; M[0xED] = M[anim_high + y];
    M[0xEF] = 0; M[0xEE] = 0x0C;
    return { a: 0x0C, y };
  };
  // tileset_load ($66FA): tile set A put in use when it is not (tileset_now): the character set
  // at $3000-$35FF, the tile pointers at $1C00 and the tiles at $F000-$F8FF swapped with those under
  // the I/O chips at $D000, $D600 and $D700 (pages_swap).
  P.tileset_load = function (r) {
    const a = r.a & 255;
    if (a === M[tileset_now]) return { a, z: 1 };
    M[tileset_now] = a;
    P.pages_swap({ a: 6, x: 0x30, y: 0xD0 });
    P.pages_swap({ a: 1, x: 0x1C, y: 0xD6 });
    return P.pages_swap({ a: 9, x: 0xF0, y: 0xD7 });
  };
  // pages_swap ($671E): A pages swapped between page Y and page X, with the chips switched out
  // ($01 = $30) and the interrupts held off.
  P.pages_swap = function (r) {
    const i = iflag();
    P.sei();
    M[0x06] = r.a & 255;
    M[1] = 0x30;
    M[0x08] = r.y & 255; M[0x0A] = r.x & 255;
    M[0x07] = 0; M[0x09] = 0;
    let t = 0;
    do {
      P.count('page_swap');
      const p = M[0x08] << 8, q = M[0x0A] << 8;
      for (let y = 0; y < 256; y++) { t = M[p + y]; M[p + y] = M[q + y]; M[q + y] = t; }
      M[0x0A] = (M[0x0A] + 1) & 255;
      M[0x08] = (M[0x08] + 1) & 255;
      M[0x06] = (M[0x06] - 1) & 255;
    } while (M[0x06]);
    M[1] = 0x35;
    if (!i) P.cli();
    return { a: 0x35, x: t, y: 0 };
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
