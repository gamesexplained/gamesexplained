// Text, the panel and the screens around play ($BC10-$BF45, $BF45-$BFD2, $C397-$C43F, $C515-$C524,
// $D237-$D31F, $D666-$D6C8, $D811-$D864): the font printed into the picture buffer, the menu and
// its highlights, the rating, the days and lives, the inventory, the sun and moon in their window,
// the panel's frame and the border, and the copying of rectangles from the buffer to the screen.
// The buffer ($D8F3, 192 rows of 32 bytes, the bottom row first) is drawn into, then copied.
(function (root) {
'use strict';
const G = root.KLGroups = root.KLGroups || {};

G.panel = function (P) {
  const M = P.M;
  const FONT_PTR = 0x5BC7, TEXT_ATTR = 0x5BB6, TEXT_DRAWN = 0x5BB8;
  // DAA after an addition (N clear), given the sum's carry and half carry: [A, carry]
  const daaAdd = (a, c, h) => {
    let d = 0, cy = c;
    if (h || (a & 15) > 9) d = 6;
    if (c || a > 0x99) { d |= 0x60; cy = 1; }
    return [(a + d) & 255, cy];
  };
  P.daaAdd = daaAdd;

  // buffer_address ($D811): BC, a position (C x in pixels, B the row from the bottom), as an
  // address in the buffer: $D8F3 + B x 32 + C / 8; HL kept
  P.def(0xD811, 'buffer_address', r => ({ bc: (0xD8F3 + ((r.bc & 0xFFFF) >> 3)) & 0xFFFF }));
  // screen_address ($D826): the same position on the screen, in DE
  P.def(0xD826, 'screen_address', r => {
    const x = r.c & 255, ny = (~r.b) & 255;
    const e = ((x >> 3) & 0x1F) | ((ny << 2) & 0xE0);
    const d = (((ny & 7) | ((ny >> 3) & 0x18)) + 0x38) & 255;
    return { de: d << 8 | e, a: d };
  });
  // attr_address ($D848): HL, a position (L x, H the row from the bottom), as its attribute's
  // address, in DE; HL kept
  P.def(0xD848, 'attr_address', r => {
    const x = r.l & 255, ny = (~r.h) & 255;
    return { de: (0x5700 + ((ny >> 3) << 5) + (x >> 3)) & 0xFFFF };
  });

  // print_char ($BE7F): character A of the font at font_ptr (eight bytes, its top row first) into the
  // buffer at HL, each row 32 bytes below the last; HL moves on a byte
  P.def(0xBE7F, 'print_char', r => {
    let hl = r.hl & 0xFFFF, g = (P.w(FONT_PTR) + 8 * (r.a & 255)) & 0xFFFF, a = 0;
    for (let k = 0; k < 8; k++) { a = M[g]; P.wr(hl, a); g = (g + 1) & 0xFFFF; hl = (hl - 32) & 0xFFFF; }
    P.count('glyph');
    return { hl: (hl + 0x101) & 0xFFFF, a, b: r.b, c: r.c, d: r.d, e: r.e };
  });
  // The characters of a string at DE into the buffer at HL, until one with bit 7 set, each with the
  // attribute at, and moving along from, attribute address at
  const body = (hl, de, at, attr) => {
    for (;;) {
      const a = M[de];
      hl = P.print_char({ a: a & 0x7F, hl }).hl;
      de = (de + 1) & 0xFFFF;
      P.wr(at, attr);
      if (a & 0x80) return { hl, de, a: attr };
      at = (at & 0xFF00) | ((at + 1) & 255);
    }
  };
  const printFrom = (pos, de, attr) => {
    const hl = P.buffer_address({ bc: pos }).bc;
    const at = P.attr_address({ hl: pos }).de;
    return body(hl, de, at, attr);
  };
  // print_at ($BE31): the string at DE at position HL, in the main font, coloured text_attr
  P.def(0xBE31, 'print_at', r => {
    P.setw(FONT_PTR, 0x6108);
    return printFrom(r.hl & 0xFFFF, r.de & 0xFFFF, M[TEXT_ATTR]);
  });
  // print_string ($BE45): the string at DE at position HL, in the main font, its first byte its
  // attribute; print_string_font ($BE4C), entered by a jump with the position on the stack, in the
  // font at font_ptr
  const stringFont = (pos, de) => printFrom(pos, (de + 1) & 0xFFFF, M[de]);
  P.def(0xBE45, 'print_string', r => { P.setw(FONT_PTR, 0x6108); return stringFont(r.hl & 0xFFFF, r.de & 0xFFFF); });
  // print_lines ($BEBF): B strings from DE, each at the position in the word list at HL, coloured by
  // the bytes from DE'; then, the first time (text_drawn), the border drawn and the buffer copied
  P.def(0xBEBF, 'print_lines', r => {
    let at = r.de_ & 0xFFFF, hl = r.hl & 0xFFFF, de = r.de & 0xFFFF;
    for (let b = (r.b & 255) || 256; b; b--) {
      M[TEXT_ATTR] = M[at]; at = (at + 1) & 0xFFFF;
      const pos = P.w(hl); hl = (hl + 2) & 0xFFFF;
      de = P.print_at({ hl: pos, de }).de;
    }
    if (M[TEXT_DRAWN]) return {};
    M[TEXT_DRAWN] = 1;
    P.draw_border({});
    P.copy_buffer({});
    return {};
  });
  // draw_menu_text ($BEB3): the menu's eight lines
  P.def(0xBEB3, 'draw_menu_text', () => P.print_lines({ de_: 0xBDA2, hl: 0xBDAA, de: 0xBDBA, b: 8 }));
  // highlight_one ($BEA3): of B attributes from HL, entry A flashing (bit 7), the rest not
  P.def(0xBEA3, 'highlight_one', r => {
    let hl = r.hl & 0xFFFF;
    const a = r.a & 255, n = (r.b & 255) || 256;
    for (let i = 0; i < n; i++, hl = (hl + 1) & 0xFFFF) M[hl] = i === a ? M[hl] | 0x80 : M[hl] & 0x7F;
    return { hl, b: 0 };
  });
  // menu_highlight ($BD89): the control chosen flashing among options 1-4, and option 5 while
  // directional control is on
  P.def(0xBD89, 'menu_highlight', () => {
    const hl = P.highlight_one({ hl: 0xBDA3, a: (M[0x5BA4] >> 1) & 3, b: 4 }).hl;
    M[hl] &= 0x7F;
    if (M[0x5BA4] & 8) M[hl] |= 0x80;
    return {};
  });

  // print_bcd ($BCAE): B bytes of BCD from DE as two digits each at HL, in the main font
  const bcd = (hl, de, b, high) => {
    for (; b; b--) {
      if (high) hl = P.print_char({ a: M[de] >> 4, hl }).hl;
      high = true;
      hl = P.print_char({ a: M[de] & 15, hl }).hl;
      de = (de + 1) & 0xFFFF;
    }
    return { hl, de, b: 0 };
  };
  P.def(0xBCAE, 'print_bcd', r => { P.setw(FONT_PTR, 0x6108); return bcd(r.hl & 0xFFFF, r.de & 0xFFFF, (r.b & 255) || 256, true); });
  // calc_rating ($BC10): the rooms visited counted from the 256 bits of rooms_visited, less one, kept
  // in rooms_seen; then rooms + 2 x charms delivered, times 0.64103 (adding $A41A to HL that many
  // times, the carries counted in BCD) and 0.0006, as a BCD percentage in percent_hi and percent_lo;
  // printed with no leading zero when under 100
  P.def(0xBC10, 'calc_rating', () => {
    let e = 0;
    for (let k = 0; k < 32; k++) for (let v = M[0x5BE8 + k]; v; v >>= 1) e += v & 1;
    e &= 255;
    M[0x5BC6] = (e - 1) & 255;
    e = ((M[0x5BBB] << 1) + e) & 255;
    let hl = 0, a = 0, cy = 0;
    const add = n => { const s = hl + n; hl = s & 0xFFFF; const c = s > 0xFFFF ? 1 : 0; const h = (a & 15) + c > 15; const t = a + c; [a, cy] = daaAdd(t & 255, t > 255 ? 1 : 0, h); };
    for (let n = e || 256; n; n--) add(0xA41A);
    add(0x28);
    M[0x5BCA] = a;
    const hiC = cy;
    a = 0; [a, cy] = daaAdd(hiC, 0, false);
    M[0x5BC9] = a;
    if (M[0x5BC9]) return bcd(0xE4E6, 0x5BC9, 2, false);
    P.setw(FONT_PTR, 0x6108);
    return bcd(0xE4E7, 0x5BCA, 1, true);
  });
  // draw_days ($BC66): the day as two digits, their attributes white on black
  P.def(0xBC66, 'draw_days', () => {
    P.print_bcd({ hl: 0xD9E2, de: 0x5BB9, b: 1 });
    M[0x5AEF] = 0x47; M[0x5AF0] = 0x47;
    return { hl: 0x5AF0 };
  });
  // draw_lives_icon ($BC7A): Sabreman's small head (type 140) and its attributes
  P.def(0xBC7A, 'draw_lives_icon', () => {
    const ix = 0xBFDB;
    M[ix] = 0x8C; M[ix + 7] = 0; M[ix + 0x1A] = 0x10; M[ix + 0x1B] = 0x20;
    P.draw_sprite({ ix });
    P.fill_bytes({ a: 0x47, de: 0x5A42, b: 2 });
    return P.fill_bytes({ a: 0x47, de: 0x5A62, b: 4 });
  });
  // draw_lives ($BCA3): the lives as two digits
  P.def(0xBCA3, 'draw_lives', () => P.print_bcd({ de: 0x5BBA, b: 1, hl: 0xDDD7 }));
  // draw_day_label ($BCCA): DAY in its own font, its colour the room's complemented, plus 2
  P.def(0xBCCA, 'draw_day_label', () => {
    M[0xBCE7] = ((((~M[0x5BAD]) + 2) & 7) | 0x40);
    P.setw(FONT_PTR, 0xBCEC);
    return stringFont(0x0F70, 0xBCE7);
  });

  // fill_rect ($C515), fill_rect_dE ($C518): C rows of B bytes of A from HL, a row DE apart ($20)
  const fillRect = (hl, b, c, a, de) => {
    for (c = (c & 255) || 256; c; c--) {
      for (let k = 0, n = (b & 255) || 256; k < n; k++) P.wr(hl + k, a);
      P.count('fill', (b & 255) || 256);
      hl = (hl + de) & 0xFFFF;
    }
    return { hl, c: 0, b, a, de };
  };
  P.def(0xC515, 'fill_rect', r => fillRect(r.hl & 0xFFFF, r.b, r.c, r.a & 255, 0x20));
  P.def(0xC518, 'fill_rect_dE', r => fillRect(r.hl & 0xFFFF, r.b, r.c, r.a & 255, r.de & 0xFFFF));
  // copy_rect ($D67C): B rows of C bytes from the buffer at HL (a row 32 bytes up) to the screen at
  // DE (each row the screen row above)
  P.def(0xD67C, 'copy_rect', r => {
    let hl = r.hl & 0xFFFF, d = r.d & 255, e = r.e & 255;
    const c = r.c & 255, n = c || 0x10000;
    for (let b = (r.b & 255) || 256; b; b--) {
      for (let k = 0; k < n; k++) P.wr((d << 8 | e) + k, M[(hl + k) & 0xFFFF]);
      P.count('copy', n);
      hl = (hl + 32) & 0xFFFF;
      d = (d - 1) & 255;
      if (((~d) & 7) === 0) { const s = e - 0x20; e = s & 255; if (s >= 0) d = (d + 8) & 255; }
    }
    return { hl, de: d << 8 | e, b: 0, c };
  });
  // draw_repeated ($BEE4): the record at IX drawn B times, moved on by E across and D up each time
  P.def(0xBEE4, 'draw_repeated', r => {
    const ix = r.ix & 0xFFFF, e = r.e & 255, d = r.d & 255;
    for (let b = (r.b & 255) || 256; b; b--) {
      P.draw_sprite({ ix });
      M[ix + 0x1A] = (M[ix + 0x1A] + e) & 255;
      M[ix + 0x1B] = (M[ix + 0x1B] + d) & 255;
    }
    return { b: 0, de: r.de, hl: r.hl, ix };
  });
  // load_panel_record ($D237): a piece's type, flags (+7), x and y (+$1A, +$1B) from HL into IX's
  const load = (hl, ix) => {
    M[ix] = M[hl]; M[ix + 7] = M[hl + 1]; M[ix + 0x1A] = M[hl + 2]; M[ix + 0x1B] = M[hl + 3];
    return (hl + 4) & 0xFFFF;
  };
  P.def(0xD237, 'load_panel_record', r => ({ hl: load(r.hl & 0xFFFF, r.ix & 0xFFFF), a: M[(r.hl + 3) & 0xFFFF] }));
  const piece = (hl, ix) => { hl = load(hl, ix); P.draw_sprite({ ix }); return hl; };
  // draw_panel ($D255): the scrolls either side of the panel, five lengths and two ends each
  P.def(0xD255, 'draw_panel', () => {
    const ix = 0xBFDB;
    let hl = load(0xD27E, ix);
    P.draw_repeated({ ix, de: 0xF810, b: 5 });
    hl = piece(hl, ix); hl = piece(hl, ix);
    hl = load(hl, ix);
    P.draw_repeated({ ix, de: 0x0810, b: 5 });
    hl = piece(hl, ix);
    piece(hl, ix);
    return { ix };
  });
  // draw_border ($D296): the four corners, then the sides of the screen's frame
  P.def(0xD296, 'draw_border', () => {
    const ix = 0xBFDB;
    let hl = 0xD2CF;
    for (let k = 0; k < 4; k++) hl = piece(hl, ix);
    hl = load(hl, ix); P.draw_repeated({ ix, de: 0x0008, b: 0x18 });
    hl = load(hl, ix); P.draw_repeated({ ix, de: 0x0008, b: 0x18 });
    hl = load(hl, ix); P.draw_repeated({ ix, de: 0x0100, b: 0x80 });
    hl = load(hl, ix); P.draw_repeated({ ix, de: 0x0100, b: 0x80 });
    return { ix };
  });
  // colour_panel ($D2EF): the panel's attributes
  P.def(0xD2EF, 'colour_panel', () => {
    fillRect(0x5AB6, 1, 3, 0, 0x20);
    fillRect(0x5ABD, 1, 3, 0, 0x20);
    return fillRect(0x5A97, 6, 4, 0x42, 0x20);
  });
  // colour_sun_window ($D30D): the window yellow by day, white by night
  P.def(0xD30D, 'colour_sun_window', () => fillRect(0x5AB8, 4, 2, (M[0xC44D] & 1) ? 0x47 : 0x46, 0x20));

  // update_inventory ($BF45): the inventory redrawn when it has changed
  P.def(0xBF45, 'update_inventory', () => {
    if (!M[0x5BB4]) return {};
    M[0x5BB4] = 0;
    return P.draw_inventory({});
  });
  // draw_inventory ($BF4E): the three things carried, each in its box: the box cleared, the thing
  // drawn, copied to the screen and coloured by its type's low four bits
  P.def(0xBF4E, 'draw_inventory', () => {
    const ix = 0xBFDB;
    for (let b = 3, hl = 0x5BDC; b; b--, hl += 4) {
      const x = ((3 - b) * 24 + 0x10) & 255;
      M[ix + 0x1A] = x; M[ix + 0x1B] = 0;
      let pos = M[ix + 0x1B] << 8 | M[ix + 0x1A];
      fillRect(P.buffer_address({ bc: pos }).bc, 3, 0x18, 0, 0x20);
      if (M[hl]) { M[ix] = M[hl]; P.draw_sprite({ ix }); }
      pos = M[ix + 0x1B] << 8 | M[ix + 0x1A];
      const de = P.screen_address({ bc: pos }).de;
      P.copy_rect({ hl: P.buffer_address({ bc: pos }).bc, de, b: 0x18, c: 3 });
      const c = M[0xBFD3 + (M[hl] & 15)];
      const at = P.attr_address({ hl: ((M[ix + 0x1B] + 0x17) & 255) << 8 | M[ix + 0x1A] }).de;
      fillRect(at, 3, 3, c, 0x20);
    }
    return {};
  });

  // sun_moon_tick ($C397): every eighth pass the sun or moon moves a step along its window
  P.def(0xC397, 'sun_moon_tick', () => {
    if (M[0x5BA2] & 7) return {};
    M[0xC44D + 0x1A] = (M[0xC44D + 0x1A] + 1) & 255;
    return P.draw_sun_moon({ ix: 0xC44D });
  });
  // draw_sun_moon ($C3A4): the sun or moon at IX at its height for its place along the window
  // (sun_heights), and the window drawn; at the window's end ($E1) day and night change over
  P.def(0xC3A4, 'draw_sun_moon', r => {
    if (M[0x5BC3]) return {};
    const ix = r.ix & 0xFFFF;
    if (M[ix + 0x1A] === 0xE1) return P.day_night_flip({ ix });
    M[ix + 0x1B] = M[0xC440 + (((M[ix + 0x1A] + 0x10) & 255) >> 2 & 15)];
    return P.draw_window({ ix });
  });
  // draw_window ($C3C3): the window's 31 rows of 6 bytes cleared, the sun or moon at IX and the
  // window's two frame pieces drawn, copied to the screen
  P.def(0xC3C3, 'draw_window', r => {
    fillRect(0xD90A, 6, 0x1F, 0, 0x20);
    P.draw_sprite({ ix: r.ix & 0xFFFF });
    const ix = 0xBFDB;
    M[ix + 7] = 0; M[ix] = 0x5A; M[ix + 0x1A] = 0xB8; M[ix + 0x1B] = 0;
    P.draw_sprite({ ix });
    M[ix + 0x1A] = 0xD0; M[ix] = 0xBA;
    P.draw_sprite({ ix });
    P.copy_rect({ hl: 0xD90A, de: 0x57F7, b: 0x1F, c: 6 });
    return { ix };
  });
  // day_night_flip ($C3FF): sun becomes moon or moon sun, the window recoloured, back to the
  // start of the window, and Sabreman due to change (transform_due); at each dawn the day counts on,
  // and the fortieth is the end of the game
  P.def(0xC3FF, 'day_night_flip', r => {
    const ix = r.ix & 0xFFFF;
    M[ix] ^= 1;
    P.colour_sun_window({});
    M[ix + 0x1A] = 0xB0;
    M[0x5BB1] = 1;
    if (M[0xC44D] & 1) return {};
    const s = M[0x5BB9] + 1, [a] = daaAdd(s & 255, s > 255 ? 1 : 0, (M[0x5BB9] & 15) + 1 > 15);
    M[0x5BB9] = a;
    if (a === 0x40) throw P.OVER;
    P.draw_days({});
    P.copy_panel_cells({ bc: 0x0078 });
    return P.draw_window({ ix });
  });
  // copy_panel_cells ($C432): eight rows of two bytes at position BC copied from buffer to screen
  P.def(0xC432, 'copy_panel_cells', r => {
    const de = P.screen_address({ bc: r.bc }).de;
    return P.copy_rect({ hl: P.buffer_address({ bc: r.bc }).bc, de, b: 8, c: 2 });
  });

  // build_tables ($D69E): the shift tables at $F200-$FFFF (for each shift s of 1 to 7 and each byte,
  // the complements of its high and low halves shifted, $F0+2s and $F1+2s... as the drawing reads
  // them) and the bit-reversal table at $F100
  P.def(0xD69E, 'build_tables', () => {
    for (let l = 0; l < 256; l++) {
      let e = l, d = 0, h = 0xFF;
      for (let b = 7; b; b--) {
        d = ((d << 1) | (e >> 7)) & 255; e = (e << 1) & 255;
        M[h << 8 | l] = (~e) & 255; h--;
        M[h << 8 | l] = (~d) & 255; h--;
      }
    }
    for (let l = 0; l < 256; l++) {
      let rv = 0;
      for (let k = 0; k < 8; k++) if (l & (1 << k)) rv |= 0x80 >> k;
      M[0xF100 | l] = rv;
    }
    return {};
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
