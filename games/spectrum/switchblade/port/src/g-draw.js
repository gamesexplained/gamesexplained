// The room's drawing: cells of the room map unpacked from the tile graphics into the buffer of
// three-pixel columns and copied to the screen, the black of cells not yet seen, and the large
// picture of the boss ($8769-$8DFD).
(function (root) {
'use strict';
(root.SBGroups = root.SBGroups || {}).draw = P => {
  const M = P.M;
  const IB = a => P.irqByte(a);
  const rlc = v => ((v << 1) | (v >> 7)) & 255, rrc = v => ((v >> 1) | (v << 7)) & 255;
  const ST = (a, v) => P.store(a, v & 255);

  // big_object ($872B): run_object's way for an object of type $25 (the dissolving picture):
  // drawn each pass (draw_big); once its word timer has run out, the mask at $878F counts down,
  // an effect every 16, and at 0 the object stops, the game waits, game_over_8 runs, $6652 bit 6
  // is set and the string at $82E0 printed. Returns from run_object.
  P.def(0x872B, 'big_object', function* (r) {
    const iy = r.iy;
    if (!(IB(iy + 0x10) & 0x20)) { P.draw_big({ iy }); return {}; }
    const a = (M[0x878F] - 1) & 255;
    M[0x878F] = a;
    if (!(a & 0x0F)) ST(0x8454, 4);
    P.draw_big({ iy });
    if (a) return {};
    M[iy + 2] = 0;
    yield* P.delay_bc({ bc: 0 });
    P.shield({ b: 0, c: 0 });
    ST(0x6652, P.irqByte(0x6652) | 0x40);
    P.print_string({ hl: 0x82E0 });
    return {};
  });

  // draw_big ($8769): the 48 x 80 picture at $7F23 (or $7F3B when the object's $00 has no low
  // bits) drawn at the object's place, each byte ANDed with the mask at $878F; the buffer from
  // $7F7D shifted first to the object's pixel (shift_big).
  P.def(0x8769, 'draw_big', r => {
    const iy = r.iy;
    let de = P.screen_row_8828({ a: M[iy + 0x2A], e: M[iy + 0x2C] }).de;
    de = P.shift_big({ de, iy }).de;
    let hl = (M[iy] & 7) ? 0x7F23 : 0x7F3B;
    let d = de >> 8, e = de & 255;
    for (let b = 10; b; b--) {
      const c = d;
      for (let n = 8; n; n--) {
        let ee = e;
        for (let k = 6; k; k--) { M[d << 8 | ee] = M[hl] & M[0x878F]; hl = (hl + 1) & 0xFFFF; ee = (ee + 1) & 255; }
        d = (d + 1) & 255;
      }
      e += 0x20;
      if (e < 256) d = c; else e &= 255;
    }
    return { de: d << 8 | e, hl };
  });
  // shift_big ($87A6): the 384 bytes at $7F7D rotated by the change in the object's pixel within
  // its byte (three pixels to each unit of its $2A), kept at $87AC; DE the screen byte.
  P.def(0x87A6, 'shift_big', r => {
    const iy = r.iy;
    const e0 = r.de & 0xFFE0;
    const prev = M[0x87AC];
    const c = (M[iy + 0x2A] * 3) & 255;
    const now = c & 7;
    M[0x87AC] = now;
    let diff = (now - prev) & 255;
    if (diff) {
      let carry = 0;
      if (diff & 0x80) {
        diff = (-diff) & 255;
        for (let n = diff; n; n--) {
          for (let hl = 0x80FC; hl >= 0x7F7D; hl--) { const v = M[hl]; M[hl] = ((v << 1) | carry) & 255; carry = v >> 7; }
        }
      } else {
        for (let n = diff; n; n--) {
          for (let hl = 0x7F7D; hl <= 0x80FC; hl++) { const v = M[hl]; M[hl] = (v >> 1) | (carry << 7); carry = v & 1; }
        }
      }
    }
    return { de: (e0 + (c >> 3)) & 0xFFFF };
  });

  // cell_screen ($8803): room cell E (0-239, twenty to a row) to its screen address DE: two
  // character rows a row of cells from the second, a cell and a half to a column from the second;
  // the cell's column x 4 kept at $732A and its odd half at $8879.
  P.def(0x8803, 'cell_screen', r => {
    let a = r.e, e = 0;
    while (a >= 20) { a -= 20; e++; }
    e = (e << 1) & 255;
    M[0x732A] = (a * 4) & 255;
    const b = e, c = (a + (a >> 1)) & 255;
    M[0x8879] = a & 1;
    const rr = P.next_char_row({ b, c });
    return { de: (rr.de & 0xFF00) | ((rr.de + 1) & 255), b: rr.b, c };
  });
  // screen_row_8828 ($8828): the screen address for a picture at row E (characters, the next row
  // down) and the column kept at $732A, with the column's offset from the table at $FDF5.
  P.def(0x8828, 'screen_row_8828', r => {
    const x2 = r.a >> 2;
    const c = (x2 + (x2 >> 1)) & 255;
    const rr = P.next_char_row({ b: r.e, c });
    const b = rr.de & 0xE0;
    const s = M[0x732A];
    const t = M[0xFDF5 + (s & 7)];
    const q = (s & 0xF8) >> 2;
    const x = ((q >> 1) + q + t) & 255;
    const e = ((x | b) + 1) & 255;
    return { de: (rr.de & 0xFF00) | e, b, c: q };
  });

  // hide_unseen ($8852): every cell of the room whose bits at $6700 the mask at $6DFF has not
  // seen drawn black, or redrawn when it has something in it; hide_cells ($8855) with the mask
  // in A.
  P.def(0x8852, 'hide_unseen', () => P.hide_cells({ a: M[0x6DFF] }));
  P.def(0x8855, 'hide_cells', r => {
    const c = r.a & 0xFC;
    for (let l = 0; l < 0xDC; l++) P.hide_cell({ c, l });
    return {};
  }, false);
  // hide_cell ($8867): cell L with mask C (hide_cell_a, $8868, with the mask in A): a cell whose
  // $6700 bits the mask holds is drawn (show_cell) if it has a tile in any of its four layers,
  // else blacked (black_cell); one the mask does not hold is blacked unless $6DFF holds it.
  P.def(0x8867, 'hide_cell', r => P.hide_cell_a({ a: r.c, c: r.c, l: r.l }));
  P.def(0x8868, 'hide_cell_a', r => {
    const l = r.l;
    if (r.a & M[0x6700 + l]) {
      if (M[0x6800 + l] | M[0x6900 + l] | M[0x6A00 + l] | M[0x6B00 + l]) return P.show_cell({ l, c: r.c });
      return P.black_cell({ l });
    }
    if (M[0x6DFF] & M[0x6700 + l]) return {};
    return P.black_cell({ l });
  }, false);
  // black_cell ($8873): cell L blacked out on the screen: twelve pixels across two character
  // rows, the left or right half of the middle byte by the cell's column (mask_rows, $888D).
  P.def(0x8873, 'black_cell', r => {
    let hl = P.cell_screen({ e: r.l }).de;
    const [d, e] = M[0x8879] ? [0xF0, 0x00] : [0x00, 0x0F];
    const c = hl >> 8;
    P.mask_rows({ hl, d, e });
    let l = (hl & 255) + 0x20, h = ((hl >> 8) + 8) & 255;
    if (l < 256) h = c;
    hl = h << 8 | (l & 255);
    P.mask_rows({ hl, d, e });
    return {};
  }, false);
  P.def(0x888D, 'mask_rows', r => {
    let h = r.hl >> 8; const l = r.hl & 255;
    for (let b = 8; b; b--) {
      M[h << 8 | l] &= r.d;
      M[h << 8 | ((l + 1) & 255)] &= r.e;
      h = (h + 1) & 255;
    }
    return {};
  }, false);
  // show_cell ($889C): cell L drawn (draw_cell) and, in a room whose cells have colours of their
  // own (the operand at $88AE), its attribute set from the table at $66F7 by the top bits of its
  // $6C00 byte; then copied to the screen (copy_cell).
  P.def(0x889C, 'show_cell', r => {
    const l = r.l;
    const de = P.draw_cell({ l }).de;
    if (M[0x88AE]) {
      const c = M[0x66F7 + (M[0x6C00 + l] >> 4 & 0x0F)];
      let at = (((de >> 8) >> 3 & 3) | 0x58) << 8 | (de & 255);
      M[at] = c; M[(at + 1) & 0xFFFF] = c;
      at = (at + 0x20) & 0xFFFF;
      M[at] = c; M[(at + 1) & 0xFFFF] = c;
    }
    return P.copy_cell({ de });
  }, false);
  // draw_cell ($88DB): cell L's layers unpacked into the column buffer at $5D4A (the back layers
  // by draw_row_back, the front by draw_row_front), the copy's size ($8C76 4 columns, $8D27 16
  // rows), and DE its screen address.
  P.def(0x88DB, 'draw_cell', r => {
    P.draw_rows_8x({ bc: 0x898C, l: r.l });
    P.draw_rows_8x({ bc: 0x8943, l: r.l });
    M[0x8C76] = 4; M[0x8D27] = 0x10;
    return P.cell_screen({ e: r.l });
  });
  // draw_rows_8x ($88F9): one row of four columns at $5D4A by the row drawer whose address is in
  // BC (written into the CALL at $8932).
  P.def(0x88F9, 'draw_rows_8x', r => {
    P.setw(0x8933, r.bc);
    return P.draw_rows_at({ a: 4, b: 1, c: 0, de: 0x5D4A, l: r.l });
  }, false);
  // draw_rows ($8907): the room's cells row by row ($69DE rows) from the cell at $A56E into the
  // buffer from ($74BA), sixteen buffer rows to a row of cells, each by the row drawer in BC (the
  // CALL at $8932), from the column part ($732A) and as many columns as $8C76.
  P.def(0x8907, 'draw_rows', r => {
    P.setw(0x8933, r.bc);
    const l = M[0xA56E], b = M[0x69DE];
    const c = ((M[0x732A] & 3) * 6) & 255;
    return P.draw_rows_at({ a: M[0x8C76], b, c, de: P.w(0x74BA), l });
  });
  P.def(0x8926, 'draw_rows_at', r => {
    M[0x892E] = r.a;
    let l = r.l, de = r.de, b = r.b;
    for (; b; b--) {
      M[0x89F6] = M[0x892E];
      P.jump(P.w(0x8933), { l, de, c: r.c, b });
      de = (de & 0xFF00) | ((de + 0x10) & 255);
      l = (l + 0x14) & 255;
    }
    return { l, de, b: 0 };
  }, false);
  // draw_row_front ($8943): along a row of cells from L, for $89F6 columns, the front layers
  // ($6A00, $6B00) of each cell the mask at $6DFF has seen, or tile $43 (black) for one it has
  // not; a seen cell with neither layer is passed over.
  P.def(0x8943, 'draw_row_front', r => {
    let l = r.l, d = r.de >> 8, c = r.c;
    const e = r.de & 255;
    for (;;) {
      let t;
      if (!(M[0x6DFF] & M[0x6700 + l] & 0xFC)) t = P.tile_any({ a: 0x43, l, h: 0x67, d, e, c });
      else {
        const b = M[0x6B00 + l], a6 = M[0x6A00 + l];
        if (b && a6) t = P.tile_two({ a: b, b, l, h: 0x6A, d, e, c });
        else if (b) t = P.tile_any({ a: b, b, l, h: 0x6A, d, e, c });
        else if (a6) t = P.tile_any({ a: a6, l, h: 0x6A, d, e, c });
        else {
          let n = M[0x89F6], a = c;
          for (;;) {
            d = (d + 1) & 255;
            n = (n - 1) & 255;
            if (!n) break;
            a = (a + 6) & 255;
            if (a === 0x18) break;
          }
          M[0x89F6] = n;
        }
      }
      if (t) d = t.d;
      l = (l + 1) & 255; c = 0;
      if (!M[0x89F6]) return { l, de: d << 8 | e, c: 0, a: 0 };
    }
  }, false);
  // draw_row_back ($898C): along a row of cells from L, for $89F6 columns, the back layers
  // ($6800, $6900) of each cell, or tile $43 for a cell with neither.
  P.def(0x898C, 'draw_row_back', r => {
    let l = r.l, d = r.de >> 8, c = r.c;
    const e = r.de & 255;
    for (;;) {
      const b = M[0x6900 + l], a8 = M[0x6800 + l];
      let t;
      if (b && a8) t = P.tile_two({ a: b, b, l, h: 0x68, d, e, c });
      else t = P.tile_plain({ a: b || a8 || 0x43, l, h: 0x68, d, e, c });
      d = t.d;
      l = (l + 1) & 255; c = 0;
      if (!M[0x89F6]) return { l, de: d << 8 | e, c: 0, a: 0 };
    }
  }, false);
  // tile_two ($89B2): the cell's lower layer (page H at L) then its upper (B) drawn into the same
  // columns.
  P.def(0x89B2, 'tile_two', r => {
    const n = M[0x89F6];
    P.tile_any({ a: M[r.h << 8 | r.l], l: r.l, d: r.d, e: r.e, c: r.c });
    M[0x89F6] = n;
    return P.tile_any({ a: r.b, l: r.l, d: r.d, e: r.e, c: r.c });
  }, false);
  // tile_any ($89CE): tile A by its kind: from $4B a tile drawn through its outline mask
  // (tile_masked, $89C9), else tile_plain.
  P.def(0x89C9, 'tile_masked', r => P.tile_with({ a: r.a, hl: 0x8C0A, d: r.d, e: r.e, c: r.c }), false);
  P.def(0x89CE, 'tile_any', r => (r.a >= 0x4B ? P.tile_masked(r) : P.tile_plain(r)), false);
  // tile_plain ($89D2): tile A copied whole (tile_copy, $89D5); from $1B, a tile whose cell has an
  // overlay in the low bits of its $6C00 byte has it ANDed over (tile_overlay).
  P.def(0x89D2, 'tile_plain', r => {
    const o = r.a >= 0x1B ? M[0x6C00 + r.l] & 0x0F : 0;
    if (o) return P.tile_overlay({ a: r.a, l: r.l, d: r.d, e: r.e, c: r.c, o });
    return P.tile_copy({ a: r.a, d: r.d, e: r.e, c: r.c });
  }, false);
  P.def(0x89D5, 'tile_copy', r => P.tile_with({ a: r.a, hl: 0x8BC8, d: r.d, e: r.e, c: r.c }), false);
  // tile_with ($89D9): the tile's graphics (tile_addr) unpacked column by column by the routine
  // at HL (written into the CALL at $89F0): tile_cols ($89DF), six bytes a column from C, until
  // $89F6 runs out or the tile's fourth column is done, D moving on a page a column.
  P.def(0x89D9, 'tile_with', r => {
    P.setw(0x89F1, r.hl);
    const hl = P.tile_addr({ a: r.a }).hl;
    return P.tile_cols({ hl, d: r.d, e: r.e, c: r.c });
  }, false);
  P.def(0x89DF, 'tile_cols', r => {
    let hl = (r.hl + r.c) & 0xFFFF, d = r.d, c = r.c;
    M[0x8C1E] = 0x50; M[0x8C13] = 0x0E;
    for (;;) {
      hl = P.jump(P.w(0x89F1), { hl, de: d << 8 | r.e, b: 2, c }).hl;
      const n = (M[0x89F6] - 1) & 255;
      M[0x89F6] = n;
      if (!n) return { d, e: r.e, c, hl };
      d = (d + 1) & 255;
      if (c === 0x12) return { d, e: r.e, c, hl };
      c = (c + 6) & 255;
    }
  }, false);
  // tile_overlay ($8A06): the tile copied, then tile $43 + n (the overlay) ANDed over it in the
  // same columns (and_unpack).
  P.def(0x8A06, 'tile_overlay', r => {
    const n = M[0x89F6];
    P.tile_copy({ a: r.a, d: r.d, e: r.e, c: r.c });
    M[0x89F6] = n;
    P.setw(0x89F1, 0x8A2F);
    const hl = P.tile_addr({ a: (r.o + 0x43) & 255 }).hl;
    return P.tile_cols({ hl, d: r.d, e: r.e, c: r.c });
  }, false);
  // and_unpack ($8A2F): B groups of three bytes at HL, eight three-bit values each, ANDed into the
  // column at DE.
  P.def(0x8A2F, 'and_unpack', r => {
    let hl = r.hl; const d = r.de & 0xFF00; let e = r.de & 255;
    for (let b = r.b; b; b--) {
      const v = P.unpack8(hl);
      hl = (hl + 3) & 0xFFFF;
      for (const x of v) { M[d | e] &= x; e = (e + 1) & 255; }
    }
    return { hl, de: d | e };
  }, false);
  // eight three-bit values from the three bytes at a, top bits first
  P.unpack8 = a => {
    const w = M[a] << 16 | M[(a + 1) & 0xFFFF] << 8 | M[(a + 2) & 0xFFFF];
    return [21, 18, 15, 12, 9, 6, 3, 0].map(s => (w >> s) & 7);
  };
  // unpack ($8BC8): B groups of three bytes at HL, eight three-bit values each, written down the
  // column at DE; unpack_5b50 ($8BC5) into the buffer at $5B50.
  P.def(0x8BC5, 'unpack_5b50', r => P.unpack({ hl: r.hl, de: 0x5B50, b: r.b, c: r.c }));
  P.def(0x8BC8, 'unpack', r => {
    let hl = r.hl; const d = r.de & 0xFF00; let e = r.de & 255;
    for (let b = r.b; b; b--) {
      for (const x of P.unpack8(hl)) { M[d | e] = x; e = (e + 1) & 255; }
      hl = (hl + 3) & 0xFFFF;
    }
    P.N.tile += r.b;
    return { hl, de: d | e, b: 0 };
  }, false);
  // unpack_masked ($8C0A): B groups unpacked to $5B50, then blended down the column at DE from
  // the value at $5B00 + ($8C1E), $8C13 + 2 values: each cleared through the outline masks at
  // $6F00 of itself and the values above and below it, then ORed in.
  P.def(0x8C0A, 'unpack_masked', r => {
    const u = P.unpack_5b50({ hl: r.hl, b: r.b });
    return P.blend({ hl: u.hl, de: r.de });
  }, false);
  P.blend = r => {
    const n = M[0x8C13], T = 0x6F00;
    let sp = 0x5B00 | M[0x8C1E];
    const d = r.de & 0xFF00; let e = r.de & 255;
    const put = (mask, v) => { M[d | e] = (mask & M[d | e]) | v; e = (e + 1) & 255; };
    let c = M[sp], b = M[sp + 1]; sp++;
    put(M[0x8C16] & M[T + b], c);
    for (let k = n; k; k--) {
      const m = M[T + b] & M[T + c];
      c = M[sp]; b = M[sp + 1]; sp++;
      put(m & M[T + b], c);
    }
    put(M[T + b] & M[T + c], b);
    P.N.spr++;
    return { hl: r.hl, de: d | e };
  };
  // unpack_mirror ($8C51): as unpack_masked with the values turned left to right through the
  // table at $7A00 first; HL comes back at $5B4F.
  P.def(0x8C51, 'unpack_mirror', r => {
    P.unpack_5b50({ hl: r.hl, b: r.b });
    let hl = (0x5B4F + ((r.b * 8) & 255)) & 0xFFFF;
    for (let k = (r.b * 8) & 255; k; k--) { M[hl] = M[0x7A00 + M[hl]]; hl = (hl & 0xFF00) | ((hl - 1) & 255); }
    return P.blend({ hl: 0x5B4F, de: r.de });
  }, false);

  // copy_cell ($8C72): the cell just drawn, $8D27 rows of the column buffer from $5D4A, $8C76
  // columns (the LD BC's operand, written by draw_cell and others), packed (pack_rows) and copied
  // to the screen at DE.
  P.def(0x8C72, 'copy_cell', r => P.copy_rows({ h: 0x5D, de: r.de }), false);
  // copy_rows ($8C74 with H and BC): pack_rows from page H, row C, B columns, then the packed
  // rows at $6F08 written to the screen at DE ($8D27 / 8 character rows), the first and last
  // bytes of each line through their masks, those between whole (a jump into the LDI run at
  // $8CBA by the width, or the one-byte copier at $8CD9).
  P.def(0x8C74, 'copy_rows', r => {
    let de = r.de;
    let a = P.pack_rows({ h: r.h, b: M[0x8C76], c: M[0x8C75], de }).a;
    let hl = 0x8CD9;
    a = (a - 1) & 255;
    if (a) {
      let l = 0x16;
      do { l = (l - 2) & 255; a = (a - 1) & 255; } while (a);
      M[0x8CB9] = l;
      hl = 0x8CAD;
    }
    P.setw(0x8CA0, hl);
    let b = (M[0x8D27] >> 3) & 0x1F;
    hl = 0x6F08;
    let d = de >> 8, e = de & 255;
    for (; b; b--) {
      const c = d;
      const res = P.jump(P.w(0x8CA0), { hl, de: d << 8 | e });
      hl = res.hl; d = res.de >> 8;
      e += 0x20;
      if (e < 256) d = c; else e &= 255;
    }
    return { de: d << 8 | e, hl, b: 0 };
  }, false);
  // copy_wide ($8CAD): eight lines from HL to DE: the first byte through the mask at $8CB3, the
  // middle ones copied (as many as the JR at $8CB8 skips none of), the last through $8CD0.
  P.def(0x8CAD, 'copy_wide', r => {
    let hl = r.hl, de = r.de;
    const mid = (0x14 - M[0x8CB9]) >> 1;
    for (let b = 8; b; b--) {
      let a = de;
      M[a] = (M[a] & M[0x8CB3]) | M[hl]; hl = (hl + 1) & 0xFFFF; a = (a + 1) & 0xFFFF;
      for (let k = 0; k < mid; k++) { M[a] = M[hl]; hl = (hl + 1) & 0xFFFF; a = (a + 1) & 0xFFFF; }
      M[a] = (M[a] & M[0x8CD0]) | M[hl]; hl = (hl + 1) & 0xFFFF;
      de = (de + 0x100) & 0xFFFF;
      P.N.byte += mid + 2;
    }
    return { hl, de };
  }, false);
  // copy_one ($8CD9): eight lines of one byte from HL to DE through the mask at $8CDD.
  P.def(0x8CD9, 'copy_one', r => {
    let hl = r.hl, d = r.de >> 8; const e = r.de & 255;
    for (let b = 8; b; b--) { const a = d << 8 | e; M[a] = (M[a] & M[0x8CDD]) | M[hl]; hl++; d = (d + 1) & 255; }
    P.N.byte += 8;
    return { hl, de: d << 8 | e };
  }, false);
  // pack_rows ($8CE5): rows C on of the column buffer from page H, $8D27 of them, each packed
  // from three-bit values into bytes at $6F08 on by the unrolled packer at $8D45: entered at the
  // place for the column part (the table at $FD98, which also gives the first byte's mask) and
  // stopped by a RET written where the width ends (the table at $FDAD, with the last byte's
  // mask), the byte it covers kept at $8D42 and put back after. A, the bytes to a row.
  P.def(0x8CE5, 'pack_rows', r => {
    const s = M[0x732A] & 7;
    let t = 0xFD98 + s * 3;
    const entry = P.w(t), first = M[t + 2];
    P.setw(0x8D2D, entry);
    M[0x8CB3] = first;
    t = t + 2 + 0x13 + (r.b * 3 & 255);
    const stop = P.w(t), last = M[t + 2];
    P.setw(0x8D3F, stop);
    M[0x8CD0] = last;
    M[0x8CDD] = last | first;
    M[0x8D42] = M[stop];
    let bc = 0x6F08, de = bc;
    const h = r.h;
    let l = r.c;
    for (let n = M[0x8D27]; n; n--) {
      de = bc;
      bc = P.packLine(entry, stop, h, l, bc);
      l = (l + 1) & 255;
    }
    M[stop] = M[0x8D42];
    return { a: (bc - de) & 255, de: r.de };
  }, false);
  // The unrolled packer at $8D45-$8DFD, from entry to stop: the values M[H, L], M[H+1, L], ...
  // (one page a three-pixel column) packed eight to three bytes at BC. Each step is one value:
  // [kind, its first address, the address where A is complete, where it sets E from A]. An entry
  // at a step's LD E,A starts a line with E = 0 there; the RET written at a step's INC H (or its
  // LD (BC),A) ends the line with A, which the caller writes.
  const PACK = [];
  for (let k = 0; k < 3; k++) {
    const g = 0x8D45 + k * 0x3F;
    PACK.push(['RR3', g, g + 4, g + 5], ['RL2', g + 6, g + 10, -1], ['SPLIT1', g + 11, g + 22, g + 23],
      ['RR4', g + 24, g + 30, g + 31], ['RL1', g + 32, g + 35, -1], ['SPLIT2', g + 36, g + 51, g + 52],
      ['RL3', g + 53, g + 58, -1]);
    if (k < 2) PACK.push(['OUT', g + 59, g + 60, -1]);
  }
  P.packLine = (entry, stop, h, l, bc) => {
    let a = 0, d = 0, e = 0, i = PACK.findIndex(p => p[1] === entry);
    if (i < 0) {
      i = PACK.findIndex(p => p[3] === entry);
      if (i < 0) throw new Error('pack_line: no entry $' + entry.toString(16));
      e = a; i++;
    }
    for (;; i++) {
      if (i >= PACK.length) throw new Error('pack_line: no stop at $' + stop.toString(16));
      const [op, start, done] = PACK[i];
      if (start === stop) break;
      const v = M[h << 8 | l];
      switch (op) {
        case 'RR3': a = rrc(rrc(rrc(v))); break;
        case 'RL2': a = rlc(rlc(v)) | e; break;
        case 'SPLIT1': d = (v & 1) << 7; a |= v >> 1; M[bc] = a; bc = (bc + 1) & 0xFFFF; a = d; break;
        case 'RR4': a = rrc(rrc(rrc(rrc(v)))) | e; break;
        case 'RL1': a = rlc(v) | e; break;
        case 'SPLIT2': d = ((v & 2) << 6) | ((v & 1) << 6); a |= v >> 2; M[bc] = a; bc = (bc + 1) & 0xFFFF; a = d; break;
        case 'RL3': a = rlc(rlc(rlc(v))) | e; break;
        case 'OUT': a |= v; break;
      }
      if (done === stop) break;
      h = (h + 1) & 255;
      if (op === 'OUT') { M[bc] = a; bc = (bc + 1) & 0xFFFF; }
      else if (PACK[i][3] >= 0) e = a;
    }
    M[bc] = a;
    return (bc + 1) & 0xFFFF;
  };
  // tile_addr ($8EA3): HL, tile A's 24 bytes in the table at $D104 (tile 1 first).
  P.def(0x8EA3, 'tile_addr', r => ({ hl: (0xD104 + ((r.a - 1) & 255) * 24) & 0xFFFF }));
};
})(typeof window !== 'undefined' ? window : globalThis);
