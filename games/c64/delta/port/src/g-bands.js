// The raster bands: the interrupt handler, the band it runs, and the sprites each puts on the lines
// below it. A frame of play goes: the panel ($19E0), the ship and enemies ($1888), a hazard row at
// the top, the enemies again under it, a row at the bottom, the icons ($18D0).
(function (root) {
'use strict';
root.DeltaGroups = root.DeltaGroups || {};
root.DeltaGroups.bands = function (P) {
const V = root.DeltaVars, { M, io, tick } = P;
// a write to the video chip, or to a sprite's pointer, c cycles after the last
const vic = (r, v, c) => { tick(c); io.vicWrite(r, v & 255); };
const ptr = (n, v, c) => { tick(c); P.show(0x47F8 + n, v); };
const next = (line, band) => { io.vicWrite(0x12, line); M[V.BAND] = band; };
// the count-down the game waits for the beam in: LDX #n, DEX, BNE
const spin = n => tick(5 * n + 1);
const exit = () => P.irq_exit();
// the band pointer's low byte, and the routine there
const BANDS = {
  0x0E: 'irq_band_top', 0x2A: 'irq_band_182a', 0x37: 'irq_band_1837', 0x44: 'irq_band_1844', 0x51: 'irq_band_1851', 0x5E: 'irq_title_band_a',
  0x61: 'irq_title_band_b', 0x64: 'irq_band_09e7', 0x67: 'irq_band_1837', 0x74: 'irq_band_1874', 0x88: 'irq_band_first', 0xA0: 'irq_band_frame_top',
  0xA3: 'irq_title_bottom', 0xA6: 'irq_title_top', 0xA9: 'irq_title_1c80', 0xAC: 'irq_band_0a80', 0xC5: 'irq_title_band_c', 0xC8: 'irq_band_1940',
  0xCB: 'irq_band_1960', 0xD0: 'irq_band_bottom', 0xEB: 'irq_band_1980',
};
P.BANDS = BANDS;
P.timed({
irq_handler() {
  vic(0x19, 1, 26);
  tick(8);
  const name = BANDS[M[V.BAND]];
  if (M[V.BAND + 1] !== 0x18 || !name) throw new Error('no band at $' + P.word(V.BAND).toString(16));
  return P[name]();
},
irq_exit() { tick(25); },
irq_band_first() { vic(0x16, 7, 6); tick(3); return P.irq_band_top(); },
irq_band_top() {
  vic(0x11, 0x5C, 6); tick(8); io.vicWrite(0x12, M[V.TOP_LINE]); tick(8); M[V.BAND] = M[V.TOP_BAND];
  tick(10);
  return M[V.ROWS] ? P.mux_upper_row_32() : P.mux_upper_ships();
},
irq_band_182a() { tick(12); next(0x5B, 0x37); tick(3); return P.irq_top_row(); },
irq_band_1837() { tick(14); next(M[V.MID_LINE], M[V.MID_BAND]); tick(3); tick(4); M[0x1117] = io.vicRead(0x1E); tick(7); return P.mux_upper_rest(); },
irq_band_1844() { tick(12); next(0xDE, 0x51); tick(3); return P.irq_collide_2440(); },
irq_band_1851() { tick(12); next(0xF3, 0xD0); tick(3); return P.irq_bottom_row(); },
irq_band_1874() { tick(12); next(0xF3, 0xD0); return P.irq_collide_2440(); },
irq_collide_2440() { tick(4); M[V.TOUCH] = io.vicRead(0x1E); tick(6); return P.mux_lower_row(); },
irq_band_bottom() {
  tick(12); next(0xF9, 0xA0);
  tick(4); M[0x112B] = io.vicRead(0x1E); tick(10);
  P.bottom_icons_setup();
  tick(7);
  if (M[V.ROWS]) return exit();
  M[V.TOUCH] = M[0x112B]; M[0x1117] = 0; M[0x112B] = 0;
  tick(17);
  return exit();
},
bottom_icons_setup() { vic(0x16, 0x17, 6); tick(6); P.icons_sprites_set(); vic(0x10, 0xC0, 6); tick(6); },
irq_icons_after() { vic(0x10, 0xC0, 6); tick(12); P.icons_sprites_set(); P.icons_colours_set(); return exit(); },
irq_band_frame_top() { vic(0x11, 0x40, 6); tick(12); next(0x2D, 0x88); tick(6); P.enemy_fire_setup(); tick(3); return P.pause_check(); },
// The bands of the banner between stages: each line of it shifted to its middle
irq_band_1940() {
  tick(4);
  for (let x = 4; x; x--) { vic(2 * x - 2, M[0x1137 + x] + M[V.LINE_SHIFT + 1], 15); tick(9); }
  tick(12); next(0x86, 0xCB); return exit();
},
irq_band_1960() {
  tick(4);
  for (let x = 4; x; x--) { vic(2 * x + 6, M[0x113B + x] + M[V.LINE_SHIFT + 2], 15); tick(9); }
  tick(12); next(0x93, 0xEB); return exit();
},
irq_band_1980() {
  tick(6);
  for (let x = 4; x; x--) { vic(2 * x + 6, M[0x113B + x] + M[V.LINE_SHIFT + 3], 15); tick(9); }
  tick(16); next(M[V.END_LINE], M[V.END_BAND]); tick(12);
  if (!M[V.NAME_ENTRY]) P.hazard_frames_step();
  return exit();
},
// ---- the sprites of play
mux_upper_ships() { tick(6); P.mux_sprite0_ship(); return P.mux_upper_rest(); },
mux_sprite0_ship() {
  vic(0, M[V.X], 7); vic(1, M[V.Y], 7); ptr(0, M[V.FRAME], 7); vic(0x27, M[V.COLOUR], 7);
  M[V.TOP_HI] = M[V.TOP_HI] & 0xFE | M[V.XHI]; M[V.LOW_HI] = M[V.LOW_HI] & 0xFE | M[V.XHI];
  tick(32);
},
mux_upper_rest() {
  vic(0x10, M[V.SPR_HI], 8); vic(0x25, M[V.MULTI1], 8); vic(0x26, M[V.MULTI2], 8); tick(4);
  for (let x = 7; x; x--) { ptr(x, M[V.FRAME + x], 9); vic(2 * x, M[V.X + x], 9); vic(2 * x + 1, M[V.Y + x], 9); vic(0x27 + x, M[V.COLOUR + x], 9); tick(9); }
  tick(6);
  P.colour_cycle_step(); tick(3);
  return P.play_colours_set();
},
play_colours_set() { for (let i = 0; i < 4; i++) vic(0x21 + i, M[0x12D6 + i], 8); tick(3); return P.panel_ship_spin(); },
mux_upper_row_32() {
  tick(6); P.mux_sprite0_ship();
  rowSprites(0x32, 0xB7, V.TOP_X, V.TOP_HI);
  rowScroll(V.TOP_ON, V.TOP_X, V.TOP_HI, V.TOP_SPEED);
  tick(3); return exit();
},
mux_lower_row() {
  rowSprites(M[V.LOW_Y], 0xC5, V.LOW_X, V.LOW_HI);
  rowScroll(V.LOW_ON, V.LOW_X, V.LOW_HI, V.LOW_SPEED);
  tick(12);
  if (!M[V.ROWS]) return exit();
  return M[V.ROWS] === 2 ? P.icons_unless_1112() : P.hazards_unless_paused();
},
// Halfway down a row the same seven sprites start again with the lower half's frames
irq_top_row() { rowHalf(0x47, 0xBE); return P.top_row_tail(); },
irq_bottom_row() { rowHalf(0xE0, 0xCC); return P.bottom_row_tail(); },
irq_panel_sprites() {
  const F = [0x95, 0x96, 0x99, M[0x2A06], 0x97, 0x98, 0x9A, M[0x2A19]];
  F.forEach((v, n) => ptr(n, v, 6));
  tick(2);
  for (let n = 0; n < 8; n++) vic(2 * n + 1, 0x16, 4);
  for (const [r, v, c] of [[0, 0x1F, 6], [12, 0x25, 6], [2, 0x37, 6], [14, 0x37, 4], [4, 0x55, 6], [6, 0x67, 6], [8, 0xEF, 6], [10, 7, 6], [0x10, 0xE0, 6]]) vic(r, v, c);
  tick(2);
  for (let n = 0; n < 8; n++) vic(0x27 + n, 0x0E, 4);
  tick(3); return P.name_setup_unless_paused();
},
icons_sprites_set() {
  for (let n = 0; n < 8; n++) ptr(n, M[V.ICON_FRAME + n], 8);
  tick(2);
  for (let n = 0; n < 8; n++) vic(2 * n + 1, M[0x36EE], 4);
  [0x1F, 0x47, 0x6F, 0x97, 0xBF, 0xE7, 0x0F, 0x37].forEach((v, n) => vic(2 * n, v, 6));
  tick(6);
},
icons_colours_set() {
  for (let n = 0; n < 8; n++) vic(0x27 + n, M[V.ICON_COLOUR + n], 8);
  vic(0x25, M[0x1000 | M[0x3765]], 8); vic(0x26, M[M[0x376B] | M[0x376C] << 8], 8);
  tick(6);
},
// ---- the title's bands; page 0 is the logo, 1 the high scores, 2 the demonstration
irq_band_09e7() {
  tick(12); next(0x77, 0x5E); tick(4);
  if (M[0x117F]) {
    P.sprites_clear_xy(); M[V.XHI] = 0; M[V.X] = 0;
    next(0xE8, 0xA3); tick(26); return exit();
  }
  tick(8);
  if (M[V.TITLE_PAGE] === 0) {
    M[V.SPR_HI] = 0; tick(6);
    for (let x = 0; x < 8; x++) { M[V.X + x] = M[0x0FB0 + x]; M[V.Y + x] = M[0x0FB8 + x]; M[V.FRAME + x] = x + 0x30; }
    tick(8 * 31); return exit();
  }
  if (M[V.TITLE_PAGE] === 1) {
    M[V.SPR_HI] = 0x80; tick(12);
    for (let x = 0; x < 8; x++) { M[V.X + x] = M[0x0FC0 + x]; M[V.Y + x] = 0x5B; M[V.FRAME + x] = x; }
    tick(8 * 25); spin(0xBE); tick(4);
    for (let n = 7; n >= 0; n--) { ptr(n, 0x9B, 5); tick(5); }
    return exit();
  }
  tick(10);
  if (!M[V.FRAME_HOLD]) P.wave_spawn_step();
  P.enemy_anim_step();
  return P.demo_ship_move();
},
irq_title_band_a() {
  tick(12); next(0xAA, 0x61); tick(7);
  const page = M[V.TITLE_PAGE];
  if (page === 0) return P.title_logo_pairs();
  if (page === 1) {
    tick(8);
    for (let n = 7; n >= 0; n--) { vic(2 * n + 1, 0x7B, 7); vic(0x27 + n, M[0x0FAD], 9); tick(9); }
    vic(0x26, M[0x0FAE], 8); spin(0x4C);
    for (let n = 0; n < 8; n++) ptr(n, n, n ? 6 : 4);
    return exit();
  }
  spin(0x30); tick(8);
  for (let n = 7; n >= 0; n--) { vic(2 * n + 1, 0x90, 7); vic(2 * n, M[0x0FD0 + n], 9); vic(0x27 + n, M[0x0FAD], 9); ptr(n, n, 7); tick(9); }
  vic(0x10, 0, 6); vic(0x26, M[0x0FAE], 8); tick(3);
  return P.title_icon_collisions();
},
title_logo_pairs() {
  ptr(1, 0x3B, 9); ptr(0, 0x3A, 6);
  vic(3 - 2, 0x7B, 8); vic(3, 0x7B, 4); vic(0, 0xCF, 6); vic(2, 0xE7, 6); vic(7, 0x7B, 8); vic(9, 0x7B, 4);
  spin(0x18); ptr(3, 0x38, 4); ptr(4, 0x39, 4);
  tick(12); next(0x8B, 0xAC); return exit();
},
irq_band_0a80() {
  tick(12); next(0xAA, 0x61); vic(4, 0x57, 6); vic(10, 0xFF, 6); tick(4);
  for (let n = 7; n >= 0; n--) { vic(2 * n + 1, 0x90, 5); tick(7); }
  tick(24);
  [2, 6, 7, 3, 4, 0, 1, 5].forEach((n, i) => ptr(n, 0x3C + i, i < 3 ? 4 : 6));
  return exit();
},
irq_title_band_b() {
  tick(12); next(0xCC, 0xC5); tick(7);
  const page = M[V.TITLE_PAGE];
  if (page === 1) {
    tick(8);
    for (let n = 7; n >= 0; n--) { vic(2 * n + 1, 0xB0, 7); vic(0x27 + n, M[0x0FC8], 9); ptr(n, 0x28 + n, 11); tick(9); }
    vic(0x26, M[0x0FC9], 8); spin(0x4C); tick(8);
    for (let n = 7; n >= 0; n--) { ptr(n, 0x9B, 5); tick(5); }
    return exit();
  }
  if (page) { M[0x36EE] = 0xB4; tick(14); return P.irq_icons_after(); }
  vic(1, 0xB8, 6); vic(0, 0xAB, 6); ptr(0, 4, 6); tick(4);
  for (let n = 3; n >= 0; n--) { vic(2 * n + 3, 0xC3, 7); vic(2 * n + 2, M[0x0FD2 + n] + 6, 13); ptr(n + 1, n, 7); vic(0x28 + n, M[0x0FAD], 9); tick(9); }
  vic(0x27, M[0x0FAD], 4); vic(0x26, M[0x0FAE], 8);
  return exit();
},
irq_set_four_x() { tick(4); for (let n = 3; n >= 0; n--) { vic(2 * n + 2, M[0x0FD2 + n], 9); tick(9); } return exit(); },
irq_title_band_c() {
  tick(12); next(0xE8, 0xA3); tick(7);
  const page = M[V.TITLE_PAGE];
  if (page === 0) return P.irq_set_four_x();
  if (page === 1) {
    tick(8);
    for (let n = 7; n >= 0; n--) { vic(2 * n + 1, 0xD0, 7); vic(0x27 + n, M[0x0FCA], 9); tick(9); }
    vic(0x26, M[0x0FCB], 8); spin(0x46);
    for (let n = 0; n < 8; n++) ptr(n, 0x28 + n, 6);
    return exit();
  }
  tick(8);
  for (let n = 1; n >= 0; n--) { vic(2 * n + 1, 0xD4, 7); vic(2 * n, M[0x0FD3 + n], 9); vic(0x27 + n, M[0x0FC8], 9); tick(9); }
  vic(0x10, 0, 6); vic(0x26, M[0x0FC9], 8);
  M[0x0FAC] = (M[0x0FAC] + 1) % 0x20;
  const on = M[0x0FAC] & 0x10;                                 // the prompt blinks
  tick(24); ptr(0, on ? 0x28 : 0x9B, 4); ptr(1, on ? 0x29 : 0x9B, 4);
  return exit();
},
irq_title_bottom() {
  tick(12); next(0xF9, 0xA6); tick(4);
  for (let n = 7; n >= 0; n--) { vic(2 * n + 1, 0xFC, 7); vic(2 * n, M[0x0FD8 + n], 9); vic(0x27 + n, 0x0F, 7); ptr(n, n + 8, 11); tick(9); }
  vic(0x10, 0, 6); vic(0x25, 1, 6); vic(0x26, 0x0C, 6); tick(3);
  return P.irq_title_keys();
},
irq_title_top() {
  vic(0x11, 0x40, 6); tick(12); next(0x1F, 0xA9); tick(2); spin(0x71); tick(4);
  for (let n = 7; n >= 0; n--) { ptr(n, 0x9B, 5); tick(5); }
  tick(3);
  for (let n = 7; n >= 0; n--) { vic(2 * n + 1, M[0x43C8 + n], 9); vic(2 * n, M[0x0FE0 + n], 9); tick(9); }
  tick(6); P.stars_update(); tick(6);
  if (M[V.OPTIONS_SHOWN]) { ptr(5, M[0x43C0 + M[V.TWO_PLAYERS]], 12); ptr(6, M[0x43C2 + M[V.KEYBOARD]], 12); ptr(7, M[0x43C4 + M[V.EFFECTS]], 12); }
  tick(9);
  const step = M[V.LAUNCH];
  if (step === 0) return P.title_picture_step();
  if (step !== 1) return P.interlude_game_start(step);
  M[V.FADE_OUT] = 1; M[V.TITLE_OUT] = 1; M[V.DRAW_BANNER] = 0; M[V.FADE_IN] = 0; M[V.TITLE_IN] = 0; M[V.TITLE_STEP] = 0; M[V.LAUNCH]++;
  tick(36);
  return P.game_start_scores();
},
irq_title_1c80() { tick(12); next(0x2E, 0x0E); tick(2); for (let n = 4; n >= 0; n--) { ptr(n, n + 8, 7); tick(7); } return exit(); },
});
P.TIMED.add('rows');
// seven sprites of a hazard row: line, frames from the table before `frames`, places and high bits
function rowSprites(line, frames, xs, hi) {
  vic(0x25, M[V.ROW_COLOURS], 8); vic(0x26, M[V.ROW_COLOURS + 1], 8); tick(4);
  for (let x = 1; x < 8; x++) vic(2 * x + 1, line, 4);
  for (let x = 1; x < 8; x++) ptr(x, M[frames + x], 7);
  for (let x = 1; x < 8; x++) vic(2 * x, M[xs + x], 7);
  vic(0x10, M[hi], 8); tick(4);
  for (let x = 1; x < 8; x++) vic(0x27 + x, M[V.ROW_COLOURS + 2], 4);
  tick(2);
}
// the row's hazards, moved left; one that leaves the screen frees its sprite
function rowScroll(on, xs, hi, speed) {
  for (let x = 7; x; x--) {
    tick(11);
    if (!M[on + x]) continue;
    const v = M[xs + x] - M[speed];
    M[xs + x] = v; tick(13);
    if (v >= 0) continue;
    tick(18);
    if (M[hi] & M[0x1088 + x]) M[hi] ^= M[0x1088 + x];
    else { M[xs + x] = 0; M[on + x] = 0; }
  }
}
function rowHalf(line, frames) {
  tick(6); for (let x = 1; x < 8; x++) vic(2 * x + 1, line, 4);
  tick(9);
  for (let x = 1; x < 8; x++) ptr(x, M[frames + x], x < 4 ? 4 : 7);
  tick(3);
}
// ---- what follows a band's sprites
P.xhigh_rebuild = () => {
  let v = 0;
  for (let x = 0; x < 8; x++) if (M[V.XHI + x]) v |= M[0x1088 + x];
  M[V.SPR_HI] = v;
  return exit();
};
P.top_row_tail = () => { if (M[V.ROWS] === 2) P.wave_tail_9480(); return exit(); };
P.bottom_row_tail = () => { P.score_add_pending(); return P.hazards_unless_paused(); };
P.hazards_unless_paused = () => (M[V.PAUSED] ? exit() : P.hazard_rows_step());
P.fades_unless_paused = () => (M[V.PAUSED] ? exit() : P.fades_step());
P.name_setup_unless_paused = () => (M[V.PAUSED] ? exit() : P.name_entry_setup_step());
P.icons_unless_1112 = () => (M[V.HIDE_ICONS] ? P.xhigh_rebuild() : P.icons_unless_paused());
P.icons_unless_paused = () => (M[V.PAUSED] ? P.xhigh_rebuild() : P.icon_blink());
// Common end of a frame's steps
P.play_frame_tail = () => {
  if (M[V.IN_STAGE]) {
    if (M[V.ROWS] === 2) return exit();
    if (M[V.PLAYING]) P.score_add_pending();
    P.wave_tail_9480();
  }
  return P.xhigh_rebuild();
};
P.sprites_clear_xy = () => { P.fill(V.XHI + 1, V.XHI + 7, 0); P.fill(V.X + 1, V.X + 7, 0); M[V.SPR_HI] = 0; };
P.sprites_from_template = () => {
  for (let x = 0; x < 8; x++) {
    M[V.FRAME + x] = M[0x1130 + x]; M[V.X + x] = M[0x1138 + x] + M[V.LINE_SHIFT]; M[V.Y + x] = M[0x1140 + x];
    M[V.XHI + x] = 0; M[V.COLOUR + x] = 0;
  }
  M[V.SPR_HI] = 0; M[V.MULTI1] = 0; M[V.MULTI2] = 0;
};
};
})(typeof window !== 'undefined' ? window : globalThis);
