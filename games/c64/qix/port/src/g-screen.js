// The planes, the text and the panel. The game keeps its field three times over: the bitmap on view
// at $2000, a copy at $6000 that holds only the marker's own lines, and one at $E000 that it tests.
(function (root) {
'use strict';
root.QixGroups.screen = function (P) {
  const M = P.M, io = P.io, REST = P.REST;
  const FONT = 0xBD00, DIGITS = 0x874C;

  // ---- whole planes
  P.fill_plane = (a, x, y) => {
    M[0x2C] = y; M[0x2D] = x + 0x1F;
    const p = x << 8 | y;
    M.fill(a, p, p + 0x1F40);
  };
  P.fill_1k = (a, x, y) => {
    M[0x2C] = y; M[0x2D] = x + 4;
    const p = x << 8 | y;
    for (let i = 0; i < 0x400; i++) { if (p + i >= 0xD800 && p + i < 0xDC00) io.colourWrite(p + i - 0xD800, a); else M[p + i] = a; }
  };
  P.copy_plane = (x, y) => {
    M[0x07] = x + 0x1F; M[0x09] = y + 0x1F; M[0x06] = M[0x08] = 0;
    M.copyWithin(y << 8, x << 8, (x << 8) + 0x1F40);
  };
  P.copy_2000_to_E000 = () => P.copy_plane(0x20, 0xE0);
  P.copy_E000_to_C000 = () => P.copy_plane(0xE0, 0xC0);
  P.copy_C000_to_6000 = () => P.copy_plane(0xC0, 0x60);
  P.copy_music_to_E000 = () => P.copy_plane(0x40, 0xE0);
  P.copy_bitmap_down = () => {
    M[0x57] = M[0x59] = 0; M[0x58] = 0x1F; M[0x5A] = 0xBF;
    // from the top down, $40 bytes of the top page first, then whole pages: page $20 of each ends it
    for (let p = 0x3F, q = 0xDF, y = 0x40; p >= 0x20; p--, q--) { do { y = y - 1 & 255; M[q << 8 | y] = M[p << 8 | y]; } while (y); }
  };
  P.clear_play_memory = function* () {
    yield* P.clear_planes();
    P.level_params();
    P.irq_play_ports();
  };
  P.clear_planes = function* () {
    P.fill_plane(0, 0x60, 0); yield REST;
    P.fill_plane(0, 0xE0, 0); yield REST;
    if (M[0x1558] & 0x80) yield* P.redraw_panel_edges(); else P.fill_plane(0, 0x20, 0);
    yield* P.draw_border();
    M[0x4F] = 0x55; M[0x50] = 0xAA;
  };

  // ---- the panel's strips, merged from the $6000 plane half a cell at a time
  const MASK = [0xF0, 0x0F];
  P.merge_column = (x, y, rows) => {
    let d = P.word(0x06), s = P.word(0x08);
    for (; rows; rows--) {
      const p = d + y & 0xFFFF;
      M[p] = M[p] & ~MASK[x] | M[s + y & 0xFFFF] & MASK[x];
      d += 0x140; s += 0x140;
    }
    P.setWord(0x06, d); P.setWord(0x08, s); M[0xA1] = 0;
  };
  P.merge_strip = function* (to, from, end, rows) {
    M[0x88B7] = 0;
    do {
      for (let x = 0; x < 2; x++) {
        for (let i = 0; i < 8; i++) { P.setWord(0x06, to); P.setWord(0x08, from); P.merge_column(x, M[0x88B7] + i, rows); }
      }
      M[0x88B7] += 8;
      yield REST;
    } while (M[0x88B7] !== end);
  };
  P.redraw_panel_edges = function* () {
    P.fill_plane(0, 0x60, 0);
    yield* P.draw_border_solid();
    yield* P.redraw_panel_strips();
  };
  P.redraw_panel_strips = function* () {
    yield* P.merge_strip(0x2140, 0x6140, 0, 24);
    yield* P.merge_strip(0x2240, 0x6240, 0x10, 24);
  };

  // ---- characters: 8 bytes each from '(' on, the space apart
  P.glyph = a => {                                  // $04/$05, and its address or 0 for a space
    M[0x04] = 0; M[0x05] = 0xBD;
    if (a === 0x20) return 0;
    const n = (a - 0x28 & 0x3F) * 8;
    M[0x04] = n; M[0x05] += n >> 8;
    return FONT + n;
  };
  const WIDE = Array.from({ length: 256 }, (_, v) => [0xC0, 0x30, 0x0C, 0x03].reduce((w, m) => w | (v & m ? m : 0), 0));
  const cell = (a, f) => { const p = P.word(0x02), g = P.glyph(a); for (let y = 0; y < 8; y++) M[p + y & 0xFFFF] = g ? f(M[g + y], M[p + y & 0xFFFF]) : 0; };
  P.draw_glyph = a => cell(a, v => v);
  P.font_char = a => cell(a, v => WIDE[v]);         // each pair with a bit set drawn solid
  P.xor_glyph = a => cell(a, (v, old) => WIDE[v] ^ old);
  P.print_char = a => { P.font_char(a); P.addWord(0x02, 8); M[0xAC]++; };
  P.print_char_copy = a => { P.draw_glyph(a); P.addWord(0x02, 8); M[0xAC]++; };
  // The text the game keeps in line after a JSR: groups of an address, characters and a 0, and a 0
  // to end. after is the JSR's last byte, where the game's return address points.
  P.next_inline_byte = () => { P.addWord(0x06, 1); return M[P.word(0x06)]; };
  P.print_inline = function* (after) {
    P.setWord(0x06, after);
    let a = P.next_inline_byte();
    do {
      M[0x02] = a; M[0x03] = P.next_inline_byte();
      while ((a = P.next_inline_byte())) { P.xor_glyph(a); P.addWord(0x02, 8); }
      yield REST;
    } while ((a = P.next_inline_byte()));
  };
  // a string at from, ended by a byte with nothing in its low seven bits
  P.print_at = (to, from) => {
    P.setWord(0x02, to); M[0xAC] = 0;
    for (let c; (c = M[from + M[0xAC]] & 0x7F);) P.print_char(c);
  };

  // ---- numbers
  P.score_to_digits = (a, x, y) => {
    let n = a | x << 8 | y << 16;
    M[0x8727] = 0; M[0x8726] = 0x80;
    let d = 0x30;
    for (let i = 0x20; i >= 0; i -= 4) {
      const ten = M[0x8728 + i] | M[0x8729 + i] << 8 | M[0x872A + i] << 16;
      for (d = 0x30; n >= ten; n -= ten) d++;
      if (d !== 0x30 || !(M[0x8726] & 0x80)) { M[0x8726] = d & 0x7F; P.digit_store(d); }
    }
    M[0x8723] = n; M[0x8724] = n >> 8; M[0x8725] = n >> 16;
    if (M[0x8726] & 0x80) P.digit_store(d);
  };
  P.digit_store = a => { let y = M[0x8727]; M[DIGITS + y++] = a; M[DIGITS + y] = 0; M[0x8727] = y; };
  P.print_number = (a, x, y) => {
    if (!(a | x | y)) return P.print_char(0x30);
    P.score_to_digits(a, x, y);
    M[0xAC] = 0;
    for (let c; (c = M[DIGITS + M[0xAC]]);) P.print_char(c);
  };

  // ---- the panel
  const panel = (to, from) => { P.setWord(0x02, to); M[0xAC] = 0; for (let c; (c = M[from + M[0xAC]]);) P.print_char_copy(c); };
  P.copy_panel_glyphs = () => { for (let i = 0; i < 32; i++) { M[0x23A0 + i] = M[FONT + i]; M[0x24E0 + i] = M[FONT + 32 + i]; } };
  P.draw_status = () => {
    P.copy_panel_glyphs();
    P.draw_score_line();
    panel(0x2760, 0x1F06);                          // "CLM"
    P.score_to_digits(M[0xB8], 0, 0);
    panel(0x28A0, DIGITS); P.print_char_copy(0x3A);
    P.score_to_digits(M[0x020A], 0, 0);
    panel(0x29E0, DIGITS); P.print_char_copy(0x3A);
    if (M[0xAC] < 3) P.draw_glyph(0x3F);
    if (!(M[0x1553] & 0x80)) {
      panel(0x2C60, 0x1F0A);                        // "LVL"
      P.score_to_digits(M[0xB7], 0, 0);
      panel(0x2DA8, DIGITS); P.print_char_copy(0x3F);
    }
    P.panel_colours();
  };
  P.panel_colours = () => {
    for (let y = 3; y >= 0; y--) {
      for (const [a, v] of [[0x044C, 0x77], [0x0474, 0x77], [0x049C, 0x77], [0x04C4, 0x77], [0x04EC, 0x66], [0x0514, 0x22], [0x053C, 0x11], [0x058C, 0x55], [0x05B4, 0x22]]) M[a + y] = v;
    }
  };
  P.draw_score_line = () => {
    const two = M[0x1552] === 0x32;
    if (two) P.extra_life_p2(); else P.extra_life_p1();
    for (let y = 0x10; y >= 0; y--) { M[0x0400 + y] = two ? 0x12 : 0x21; M[0x0412 + y] = two ? 0x21 : 0x12; }
    if (M[0x1553] & 0x40) return P.draw_hiscore();
    P.print_player_name(0);
    if (M[0x1553] & 0x80) return;
    P.draw_player_score(0x31, 0x1560, 0x2050);
    if (!(M[0x159A] & 0x80)) return;
    P.print_player_name(0x90);
    P.draw_player_score(0x32, 0x1563, 0x20E0);
  };
  const glyphs = c => { P.draw_glyph(c); P.addWord(0x02, 8); };
  P.draw_player_score = (digit, score, to) => {     // draw_scores, for one player
    glyphs(0x20);
    P.draw_glyph(digit);
    P.score_to_digits(M[score], M[score + 1], M[score + 2]);
    P.setWord(0x02, to); M[0xAC] = 0;
    for (let c; (c = M[DIGITS + M[0xAC]]); M[0xAC]++) glyphs(c);
  };
  // " HI SCORE " printed in line, then the number
  P.draw_hiscore = () => {
    P.setWord(0x06, 0x1E09);
    let a = P.next_inline_byte();
    do {
      M[0x02] = a; M[0x03] = P.next_inline_byte();
      while ((a = P.next_inline_byte())) { P.xor_glyph(a); P.addWord(0x02, 8); }
    } while ((a = P.next_inline_byte()));
    P.print_number(M[0x5DF0], M[0x5DF1], M[0x5DF2]);
  };
  P.print_player_name = at => {
    const from = M[0x1553] & 0x80 ? 0x1EF6 : 0x1EFF;
    P.setWord(0x02, 0x2000 | at); M[0xAC] = 0;
    for (let c; (c = M[from + M[0xAC]] & 0x7F); M[0xAC]++) glyphs(c);
  };
  P.draw_lives = () => {
    if (M[0x1553] & 0x80) return;
    const most = M[0x1566];
    for (let y = 0; y < most; y++) M[0x0423 + y] = 0x20;
    for (let y = -M[0x026E] & 0xFF; y >= 0x80 && y < 0x100; y++) M[0x0328 + y] = 0x21;
    P.setWord(0x02, 0x2118); M[0x1CDD] = 0;
    do { glyphs(0x3B); M[0x1CDD]++; } while (M[0x1CDD] < most);
  };
  const extraLife = (at, score) => {
    if ((M[at] | M[at + 1] << 8 | M[at + 2] << 16) < (M[score] | M[score + 1] << 8 | M[score + 2] << 16) && M[0x026E] < M[0x1566]) {
      M[0x026E]++;
      P.play_sfx(6);
      const n = (M[at] | M[at + 1] << 8 | M[at + 2] << 16) + 0xC350;   // every 50,000 points
      M[at] = n; M[at + 1] = n >> 8; M[at + 2] = n >> 16;
    }
    P.draw_lives();
  };
  P.extra_life_p1 = () => extraLife(0x1F90, 0x1560);
  P.extra_life_p2 = () => extraLife(0x1F93, 0x1563);

  // ---- the message box
  P.clear_message_cells = function* () {
    for (let y = 0x0D; y >= 0; y--) M[0x05C4 + y] = M[0x05EC + y] = M[0x0614 + y] = 0xF7;
    yield* P.draw_message_box();
  };
  P.draw_message_box = function* () {
    P.setWord(0x02, 0x2B90);
    for (M[0x1882] = 7; M[0x1882]; M[0x1882]--) {
      M[0x1883] = M[0x02]; M[0x1884] = M[0x03]; M[0xAC] = 0;
      while (M[0xAC] < 0x12) P.print_char(0x3E);
      P.setWord(0x02, P.word(0x1883) + 0x140);
      yield REST;
    }
    M[0x50] = M[0x51] = 0; M[0x4F] = 0xFF;
    for (let i = 0; i < 0x10; i++) {
      M[0x1885] = i;
      P.line_begin_erase(M[0x1886 + i], M[0x1896 + i]);
      P.line_all_to(M[0x18A6 + i], M[0x18B6 + i]);
      yield REST;
    }
    M[0x1885] = 0x10;
  };
  P.msg_player = function* () {
    io.vicWrite(0x30, 0);
    yield* P.draw_message_box();
    M[0x1A72] = M[0x1552];
    P.print_at(0x2E38, 0x1A6A);
  };
  P.msg_game_over = function* () { yield* P.msg_player(); P.print_at(0x30B8, 0x1A0B); yield* P.wait_frames(256); };
  P.msg_get_ready = function* () { yield* P.msg_player(); P.print_at(0x30B8, 0x1A36); yield* P.wait_frames(256); };
  P.level_messages = function* () {
    if (M[0xB7] >= 9) return;
    const kind = M[0x1785];
    if (!kind) return;
    yield* P.clear_message_cells();
    if (kind === 2) yield* P.print_inline(0x1724);
    else if (kind === 1) yield* P.print_inline(0x1755);
  };
  P.level_summary = function* () {
    if (M[0xAB] & 0x80) {
      yield* P.print_inline(0x17AD);
      P.print_number(M[0x0291] + 1 & 255, 0, 0);
      P.print_char(0x58);
    } else if (M[0x028F] | M[0x0290]) {
      yield* P.print_inline(0x17DB);
      P.print_number(M[0x028F], M[0x0290], 0);
    } else yield* P.print_inline(0x17F6);
    yield* P.print_inline(0x1805);
    P.print_number(M[0x020A], 0, 0);
    P.print_char(0x3A);
    yield* P.print_inline(0x1821);
    P.print_number(M[0xB7], 0, 0);
  };
  P.msg_drive_error = function* () {
    yield* P.clear_message_cells();
    yield* P.print_inline(0x1C32);
    yield { cp: 0x1C70, until: () => (io.ciaRead(0) ^ io.ciaRead(1)) & 0x10 };
    yield* P.clear_message_cells();
    yield* P.print_inline(0x1C75);
  };

  // ---- a level's settings, and the colours of its field
  P.level_params = () => {
    let x = M[0xB7];
    if (x >= 0x0B) x = x & 1 | 0x0A;
    for (const [to, from] of [[0x1785, 0x1181], [0x6F, 0x11A1], [0x91D9, 0x11EE], [0x91D5, 0x11CD], [0x91D6, 0x11D8], [0x91D7, 0x11E3], [0x6E, 0x11AC], [0x6D, 0x11B7], [0xB8, 0x11F9], [0x6C, 0x1204], [0xBB, 0x120F]]) M[to] = M[from + x];
    M[0xBE] = M[0x1553] & 0x80 ? 0x80 : M[0x11C2 + x];
    M[0x159B] = M[0x1196 + x]; M[0x15BE] = M[0x118B + x];
    const c = M[0x0205];
    M[0x90EB] = M[0x15B7] = M[0x15BB] = c;
    M[0x15B8] = M[0x15BC] = c >> 4;
    M[0x15B9] = M[0x15BA] = 1;
    let p = 0x0428;
    for (let r = 0; r < 24; r++, p += 0x28) { M.fill(c, p, p + 0x23); M[p + 0x23] = 0x22; }
    P.setWord(0x57, p);
    P.panel_colours();
    P.fill_1k(1, 0xD8, 0);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
