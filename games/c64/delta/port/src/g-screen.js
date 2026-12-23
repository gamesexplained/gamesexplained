// The picture between the bands: the stars, the colour fades, the panel, the banner between stages
// and the shapes swapped in for a stage.
(function (root) {
'use strict';
root.DeltaGroups = root.DeltaGroups || {};
root.DeltaGroups.screen = function (P) {
const V = root.DeltaVars, { M, io } = P;
const exit = () => P.irq_exit();
P.clear_screen = () => { for (let i = 0; i < 0x400; i++) { io.colourWrite(i, 0); M[0x4400 + i] = 0x2E; } };

// ---- the stars: three glyphs with one dot each, at six places in each quarter of the screen
const star = (at, c) => { for (let q = 0; q < 4; q++) M[0x43F8 + q * 0x100 + at] = c; };
P.stars_erase = () => { for (let x = 18; x; x--) star(M[0x1009 + x], 0x2E); };
P.stars_draw = () => { for (let x = 6; x; x--) { star(M[0x1015 + x], 0xB1); star(M[0x100F + x], 0x30); star(M[0x1009 + x], 0x6F); } };
// the dot moved left in its glyph, n pixels; past the edge it starts again and the six stars move a column
function scroll(row, from, n) {
  let v = M[row], c = 1;
  for (; n; n--) { v = v << 1 | c; c = v >> 8; v &= 255; }
  M[row] = v;
  if (!c) { M[row] = 0xFE; for (let a = from; a < from + 6; a++) M[a]--; }
}
P.stars_scroll_mid = () => scroll(0x4983, 0x1010, 1);
P.stars_scroll_fast = () => scroll(0x498E, 0x1016, 2);
P.stars_scroll_slow = () => scroll(0x4978, 0x100A, 1);
P.stars_update = () => {
  P.stars_erase(); P.erase_char_objects(); P.stars_scroll_mid(); P.stars_scroll_fast();
  M[0x101C] ^= 1;
  if (M[0x101C]) P.stars_scroll_slow();
  P.stars_draw();
};
P.colour_cycle_step = () => {
  let y = M[0x101E];
  if (++M[0x101D] === 4) { M[0x101D] = 0; if (++y === 6) y = 0; M[0x101E] = y; }
  for (let i = 0; i < 4; i++) M[0x12D6 + i] = M[0x101F + 6 * i + y];
};

// ---- the fades: a colour's next one is in CHAIN, and black is its end. NOT_BLACK counts
const darker = (from, n) => { for (let a = from + n - 1; a >= from; a--) { M[a] = M[V.CHAIN + M[a]]; if (!M[a]) M[V.NOT_BLACK]--; } };
P.fades_step = () => {
  if (++M[0x1129] === 4) {
    M[0x1129] = 0;
    if (M[V.FADE_OUT]) P.sprite_fade_step();
    if (M[V.FADE_IN]) P.colour_set_step();
    if (M[V.FADE_ROWS]) P.row_fade_step();
    if (M[V.TITLE_OUT]) P.interlude_colours_step();
    if (M[V.TITLE_IN]) P.interlude_colour_set();
  }
  if (M[V.PLAYING]) {
    if (M[V.SHOP]) M[V.SHOP_LAST] = M[V.SHOP];
    else if (M[V.SHOP_LAST]) {                                 // the shop has gone: what is left is paid out
      const y = --M[V.SHOP_LAST];
      M[V.BOUGHT] = y;
      if (!M[V.PAYING] && M[V.CREDITS]) { M[V.CHANGE] = M[V.CREDITS]; M[V.PAYING] = y + 1; }
    }
  }
  return P.shop_spend_step();
};
P.sprite_fade_step = () => { M[V.NOT_BLACK] = 10; darker(V.MULTI1, 2); darker(V.COLOUR, 8); if (!M[V.NOT_BLACK]) M[V.FADE_OUT] = 0; };
P.row_fade_step = () => { M[V.NOT_BLACK] = 3; darker(V.ROW_COLOURS, 3); if (!M[V.NOT_BLACK]) M[V.FADE_ROWS] = 0; };
P.interlude_colours_step = () => {
  M[V.NOT_BLACK] = 7; darker(0x0FAD, 2); darker(0x0FC8, 4); darker(0x0F2D, 1); M[V.ICON_COLOUR] = M[0x0F2D];
  if (!M[V.NOT_BLACK]) M[V.TITLE_OUT] = 0;
};
P.colour_set_step = () => {
  let y = M[0x114D];
  M[V.MULTI1] = M[0x1150 + y]; M[V.MULTI2] = M[0x1180 + y]; P.fill(V.COLOUR, V.COLOUR + 7, M[0x1184 + y]);
  if (++y === 4) { y = 0; M[V.FADE_IN] = 0; }
  M[0x114D] = y;
};
P.interlude_colour_set = () => {
  let y = M[0x0FCF];
  M[0x0FAD] = M[0x1154 + y]; M[0x0FAE] = M[0x1158 + y];
  for (let i = 0; i < 4; i++) M[0x0FC8 + i] = M[0x115C + 4 * i + y];
  M[0x0F2D] = M[V.ICON_COLOUR] = M[0x0FCA];
  if (++y === 4) { y = 0; M[V.TITLE_IN] = 0; }
  M[0x0FCF] = y;
};

// ---- the panel
P.panel_ship_spin = () => {
  const y = M[0x11AC];
  if (y) { M[V.PLAYING] = y; M[0x11C0] = y - 1; M[0x11AC] = y - 1; }
  if (M[0x11AD] && !M[0x11C0]) { M[0x11AD] = 0; M[V.PLAYING] = 0; }
  if (M[V.PLAYING] && --M[0x11AF] === 0) {
    M[0x11AF] = 4;
    let a = M[0x1312 + ++M[0x11C0]];
    if (a === 0xFF) { M[0x11C0] = 0; a = M[0x1312]; }
    M[M[V.PLAYER] ? 0x2A19 : 0x2A06] = a;                      // the frame irq_panel_sprites shows
  }
  return P.fades_unless_paused();
};
P.draw_lives = () => {
  P.setWord(V.CELL, 0x6600 | M[0x103E + M[V.PLAYER]]);
  const p = P.word(V.CELL), n = M[V.LIVES] << 2 & 255;
  M[0x112D] = n;
  let x = (n << 2 & 255) + n + (n << 2 >> 8 & 1) & 255;
  for (let y = 0; y !== 0x1E; y += 3, x = x + 2 & 255) { M[p + y] = M[0xFEA4 + x]; M[p + y + 1] = M[0xFEA5 + x]; }
};
P.lives_blink = () => { M[0x43F2]--; return P.draw_lives(); };
P.draw_score = () => {
  for (let y = 5; y; y--) {
    const x = M[V.SCORE + y] << 3 & 255;
    let at = M[0x11C5 + y];
    if (M[V.PLAYER] || at & 0x80) at = M[0x11CA + y];
    for (let k = 0; k < 8; k++) M[0x6564 + at + 3 * k] = M[0xFB20 + x + k];
  }
  M[V.CELL] = 1;
};

// ---- the banner: four lines of eight letters, drawn a pair of letters a frame
P.banner_text_fb70 = () => { M[0x3BB4] = M[0x3DA1] = 0x70; M[0x3BB5] = M[0x3DA2] = 0xFB; return P.banner_centre(); };
P.banner_text_eb80 = a => { M[V.BANNER_LINES + 2] = a + 0x11; M[0x3BB4] = M[0x3DA1] = 0x80; M[0x3BB5] = M[0x3DA2] = 0xEB; return P.banner_centre(); };
P.banner_from_fb70 = () => { [3, 0, 1, 2].forEach((v, i) => { M[V.BANNER_LINES + i] = v; }); return P.banner_text_fb70(); };
P.banner_centre = () => {
  M[V.BANNER_COL] = 0; M[V.BANNER_AT] = 0; M[V.BANNER_HOLD] = 1;
  const text = P.word(0x3DA1);
  for (let x = 3; x >= 0; x--) {
    M[V.LINE_SHIFT + x] = 0;
    const from = M[V.BANNER_LINES + x] << 3 & 255;
    M[V.POS_HI] = from;
    let y = from + 7 + (M[V.BANNER_LINES + x] >> 5 & 1) & 255;
    do { if (M[text + y] !== 0x1C) break; M[V.LINE_SHIFT + x] += 6; y = y - 1 & 255; } while (y !== from);
  }
};
P.cursor_reset = () => { M[V.BANNER_COL] = 0; M[V.BANNER_AT] = 0; M[V.DRAW_BANNER] = 1; };
P.banner_draw_step = () => {
  if (!M[V.DRAW_BANNER]) return M[0x3B86] === 0x7A ? P.banner_or_orbiter() : exit();
  do P.banner_letter(); while (M[V.BANNER_COL] & 1);
  if (M[V.BANNER_COL] === 8) M[V.BANNER_COL] = 0;
  if (++M[V.BANNER_AT] === 0x10) M[V.DRAW_BANNER] = 0;
  return exit();
};
// one letter, twelve pixels wide: the first of a pair starts on a byte, the second on half of one
P.banner_letter = () => {
  const x = M[V.BANNER_AT] >> 2;
  P.setWord(V.POS_X, (M[0x3B92] << 8) + (x >= 2 ? 0x100 : 0) + (x & 1 ? 0x21 : 0));
  const to = P.word(V.POS_X), y = (M[V.BANNER_LINES + x] << 3) + M[V.BANNER_COL] & 255;
  const c = M[P.word(0x3BB4) + y] << 2 & 255;
  M[0x116F] = c;
  const from = 0xFC60 + 5 * c;
  P.setWord(V.CELL, from);
  let d = (M[V.BANNER_COL] & 6) << 5 & 255;
  if (!(M[V.BANNER_COL] & 1)) {
    for (let s = 0; s < 0x14; s += 2, d = d + 3 & 255) { M[to + d] = M[from + s]; M[to + (d + 1 & 255)] = M[from + s + 1]; }
  } else {
    d++;
    for (let s = 0; s < 0x14; s += 2, d = d + 3 & 255) {
      const v = M[from + s] << 4 | M[from + s + 1] >> 4;
      M[0x11A6] = v; M[to + d] |= v >> 8; M[to + (d + 1 & 255)] = v;
    }
  }
  M[0x11A4] = d; M[0x11A5] = 0x14;
  M[V.BANNER_COL]++;
};
P.banner_or_orbiter = () => { const y = M[V.BANNER_HOLD]; if (y) { M[V.DRAW_BANNER] = y; M[V.BANNER_HOLD] = y - 1; } return P.orbiter_draw(); };
P.banner_player_setup = () => {
  M[0x11A3] = 0x0A; M[0x11A0] = 0x0B; M[0x11A1] = 0x0C; M[0x11A2] = 0x0D;
  M[0xFBC7] = M[V.PLAYER] + 0x1E;
  return P.banner_text_fb70();
};
P.stage_banner_setup = () => {
  M[0x11A3] = 0; M[0xEB86] = 0x1D;
  let n = M[V.STAGE] + 1 & 255;
  for (; n >= 10; n -= 10) M[0xEB86]++;
  M[0xEB87] = n + 0x1D;
  const y = M[V.STAGE] << 1 & 255;
  M[0x11A1] = (M[0xF880 + y] & 15) + 4; M[0x11A0] = M[0xF880 + y] >> 4;
  return P.banner_text_eb80(M[0xF881 + y]);
};

// ---- shapes copied and swapped a piece a frame
const swapHalf = (a, b) => { for (let y = 0; y < 0x80; y++) P.swap(a + y, b + y); };
P.swap_graphics_step = () => {
  let y = M[0x0FFF];
  if (!y) return P.title_picture_step();
  M[0x15EA] = M[0x15F4] = M[0xF0A7 + y]; M[0x15E9] = M[0x15F3] = M[0xF0B1 + y];
  M[0x15ED] = M[0x15F0] = M[0xF0BB + y]; M[0x15EC] = M[0x15EF] = M[0xF0C5 + y];
  if (++y === 0x0B) y = 0;
  M[0x0FFF] = y;
  swapHalf(P.word(0x15E9), P.word(0x15EC));
  return exit();
};
const copyRows = from => { for (let k = 0; k < 5; k++) for (let y = 29; y >= 0; y--) M[0x4221 + 0x40 * k + y] = M[from + 30 * k + y]; return exit(); };
P.copy_sprite_rows_a = () => copyRows(0xF5E0);
P.copy_sprite_rows_b = () => copyRows(0xF676);
P.copy_sprite_rows_c = () => copyRows(0xF70C);
P.title_picture_step = () => {
  const s = M[0x43E3], blocks = (from, to, n) => { for (let k = 0; k < n; k++) for (let y = 0; y < 30; y++) M[to + 0x40 * k + y] = M[from + 30 * k + y]; };
  if (s === 0) return M[V.IN_STAGE] ? P.game_over_step() : P.interlude_page_step();
  if (s === 1) { blocks(0xEFD0, 0x4200, 4); M[0x43E3]++; return exit(); }
  if (s === 2) { blocks(0xF048, 0x4300, 3); M[0x43E3]++; return exit(); }
  if (s === 3) { M[0x43E3]++; for (let k = 0; k < 15; k++) P.fill(0x401E + 0x40 * k, 0x4020 + 0x40 * k, 0); return exit(); }
  M[0x43E3] = 0;
  if (M[V.IN_STAGE]) return P.copy_sprite_rows_a();
  M[V.PAGE_STATE + M[V.TITLE_PAGE]]++;
  return P.interlude_page_step();
};
// Between stages: the enemies' shapes swapped with the other set, then the hazard rows' shapes made
P.stage_gfx_sequence = () => {
  if (M[0x43D6]) return P.stage_gfx_sequence_b(M[0x43D6]);
  let y = M[0x43D4];
  if (y) {
    const low = y & 1 ? 0 : 0x80;
    y++;
    for (const a of [0x95C2, 0x95C5, 0x95C8, 0x95CC]) M[a] = low;
    const p = (y >> 1) + 0x4B, q = p + 0x94;
    M[0x95C6] = M[0x95C9] = p; M[0x95C3] = M[0x95CD] = q;
    M[0x43D4] = y === 0x18 ? 0 : y;
    swapHalf(q << 8 | low, p << 8 | low);
    return exit();
  }
  y = M[0x43D5];
  if (!y) {
    const own = M[V.ROW_PAGE] >= 0xD5, there = M[0x4C3E] === 0xFF, x = own === there ? 1 : 0;
    M[0x43D4] = x; M[0x43D5] = x ^ 1;
    return exit();
  }
  const lo = M[0x43D7 + (y & 3)];
  y++;
  const hi = (y - 2 >> 2) + 0x40;
  M[0x9663] = M[0x966B] = M[0x9673] = lo; M[0x9664] = M[0x966C] = M[0x9674] = hi;
  const d4 = M[V.ROW_SHAPES]; M[0xD5] = d4 >> 2;
  const src = (M[0x43DF + (d4 & 3)] + lo);
  const s2 = src & 255, sh = hi + (d4 >> 2) + (src >> 8) + 0x0C;
  M[0x9660] = M[0x9668] = M[0x9670] = s2; M[0x9661] = M[0x9669] = M[0x9671] = sh;
  if (y === 0x10) { M[0x43D6] = 1; y = 0; }
  M[0x43D5] = y;
  return P.shape_mirror((sh & 255) << 8 | s2, hi << 8 | lo);
};
P.stage_gfx_sequence_b = y => {
  const page = M[V.ROW_PAGE];
  if (page >= 0xD5 || y >= 6) return exit();
  const lo = M[0x43DB + (y & 3)], hi = page === 0xD3 ? (y === 1 ? 0x4F : 0x50) : 0x55;
  M[0x96F0] = M[0x96F8] = M[0x9700] = lo; M[0x96F1] = M[0x96F9] = M[0x9701] = hi;
  const tl = M[0x43D7 + (y & 3)], th = y === 5 ? 0x57 : 0x56;
  M[0x96F3] = M[0x96FB] = M[0x9703] = tl; M[0x96F4] = M[0x96FC] = M[0x9704] = th;
  M[0x43D6] = y + 1;
  return P.shape_mirror(hi << 8 | lo, th << 8 | tl);
};
// 63 bytes of a shape copied with its rows the other way up: the bottom row's hazards are the top's
P.shape_mirror = (from, to) => {
  for (let row = 0; row < 21; row++) for (let i = 2; i >= 0; i--) M[to + 3 * row + i] = M[from + 60 - 3 * row + i];
  return exit();
};
};
})(typeof window !== 'undefined' ? window : globalThis);
