// The player's ship: its moves, its weapons, the icons that show what it owns, and the shop.
(function (root) {
'use strict';
root.DeltaGroups = root.DeltaGroups || {};
root.DeltaGroups.ship = function (P) {
const V = root.DeltaVars, { M } = P;
const PARKED = 0x47F0;                                         // the cell a weapon that is not flying is drawn at

P.irq_controls = () => {
  if (M[V.LAUNCH] || M[V.GAME_OVER]) return P.xhigh_rebuild();
  if (M[V.KEYBOARD]) P.read_keys(); else P.read_joysticks();
  return P.ship_move();
};
// Up and down go eight pixels at a time, a character row, once begun. The ship's speed is a pair of
// steps, taken in turn
P.ship_move = () => {
  const step = () => { M[0x1106] ^= 1; return M[V.SPEED + M[0x1106]]; };
  const rise = () => { const d = step(); M[V.Y] -= d; M[V.MOVE_UP] -= d; }, sink = () => { const d = step(); M[V.Y] += d; M[V.MOVE_DOWN] -= d; };
  if (M[V.MOVE_UP]) rise();
  else if (M[V.MOVE_DOWN]) sink();
  else if (M[V.UP]) { if (M[V.Y] !== 0x36) { M[V.MOVE_UP] = 8; rise(); } }
  else if (M[V.DOWN] && M[V.Y] !== 0xDE) { M[V.MOVE_DOWN] = 8; sink(); }
  const across = () => { M[0x1107] ^= 1; return M[V.SPEED + M[0x1107]]; };
  if (M[V.LEFT] && (M[V.XHI] || M[V.X] >= 0x24)) { const x = M[V.X] - across(); M[V.X] = x; if (x < 0) M[V.XHI]--; }
  if (M[V.RIGHT] && !(M[V.XHI] && M[V.X] >= 0x30)) { const x = M[V.X] + across(); M[V.X] = x; if (x > 255) M[V.XHI]++; }
  return P.ship_cell_update();
};
P.ship_cell_update = () => {
  M[V.POS_X] = M[V.X]; M[V.POS_Y] = M[V.Y]; M[V.POS_HI] = M[V.XHI];
  P.sprite_to_cell(); M[V.SHIP_COL] = M[V.CELL]; M[V.SHIP_ROW] = M[V.CELL + 1];
  P.sprite_to_screen_ptr(); M[V.SHIP_CELL] = M[V.CELL]; M[V.SHIP_CELL + 1] = M[V.CELL + 1];
  return P.ship_fire();
};
// a sprite's place as a column and row, and as the address of that cell of the screen
P.sprite_to_cell = () => { M[V.CELL] = (M[V.POS_X] >> 3) - 3 + (M[V.POS_HI] ? 0x20 : 0); M[V.CELL + 1] = (M[V.POS_Y] >> 3) - 6; };
P.sprite_to_screen_ptr = () => { M[V.POS_Y] &= 0xF8; P.setWord(V.CELL, 0x430D + 5 * M[V.POS_Y] + (M[V.POS_X] >> 3) + (M[V.POS_HI] ? 0x20 : 0)); };

// ---- firing: each weapon in turn, whichever are owned and free
P.ship_fire = () => {
  if (M[V.FIRE_WAIT]) M[V.FIRE_WAIT]--;
  if (!M[V.FIRE]) { M[V.FIRE_LATCH] = 0; return P.play_frame_tail(); }
  if (M[V.FIRE_LATCH]) return P.play_frame_tail();
  M[V.FIRE_LATCH] = M[0x34B7];
  if (M[V.FIRE_WAIT] || !M[V.SHOTS_LEFT] || M[V.SHOTS_LEFT] + M[V.OWNED + 1] < 3) return P.ship_fire_extra();
  let x = 3;
  while (x && M[V.LASER_ON + x]) x--;
  if (!x) return P.ship_fire_extra();
  M[V.SHOTS_LEFT]--; M[V.LASER_COL + x] = M[V.SHIP_COL]; M[V.LASER_ON + x] = 1;
  P.setWord(0x47 + 2 * x, P.word(V.SHIP_CELL) + 0x29); M[V.FIRE_WAIT] = 8;
  return P.sfx_laser();
};
P.ship_fire_extra = () => {
  if (!M[V.OWNED + 2] || M[V.BURST]) return P.double_laser_fire();
  const c = P.word(V.SHIP_CELL);
  M[V.BURST] = 3; M[V.BACK_LEFT] = M[V.SHIP_COL]; M[V.UP_LEFT] = M[V.SHIP_ROW]; M[V.DOWN_AT] = M[V.SHIP_ROW] + 3;
  P.setWord(V.UP_SHOT, c + 1); P.setWord(V.BACK_SHOT, c + 0x28); P.setWord(V.DOWN_SHOT, c + 0x51);
  return P.sfx_extra();
};
P.double_laser_fire = () => {
  const y = M[V.OWNED + 3], c = P.word(V.SHIP_CELL);
  if (!y || M[V.BEAM_ON + 1] || M[V.BEAM_ON + 2]) return P.play_frame_tail();
  M[V.BEAM_ON + 1] = y; M[V.BEAM_ON + 2] = y; P.setWord(V.BEAM1, c); P.setWord(V.BEAM2, c + 0x50);
  M[V.BEAM_COL + 1] = M[V.SHIP_COL]; M[V.BEAM_COL + 2] = M[V.SHIP_COL];
  return P.sfx_double();
};

// ---- the weapons in flight, a cell a frame
P.lasers_move = () => { for (let y = 3; y; y--) if (M[V.LASER_ON + y]) P.laser_step(y); return P.extra_shots_move(); };
P.laser_step = y => {
  const p = 0x47 + 2 * y;
  P.setWord(p, P.word(p) + 1);
  if (M[V.LASER_COL + y] !== 0x24) { M[V.LASER_COL + y]++; return; }
  M[V.LASER_ON + y] = 0; M[V.SHOTS_LEFT]++; M[P.word(p)] = 0x2E; P.setWord(p, PARKED);
};
P.extra_shots_move = () => {
  if (M[V.BURST]) {
    const over = (count, p) => { M[count] = 0x80; M[V.BURST]--; P.setWord(p, PARKED); };
    for (const [count, p, d] of [[V.BACK_LEFT, V.BACK_SHOT, -1], [V.UP_LEFT, V.UP_SHOT, -0x28]]) {
      if (M[count] === 0) over(count, p);
      else if (M[count] !== 0x80) { M[count]--; P.setWord(p, P.word(p) + d); }
    }
    if (M[V.DOWN_AT] === 0x18) over(V.DOWN_AT, V.DOWN_SHOT);
    else if (M[V.DOWN_AT] !== 0x80) { M[V.DOWN_AT]++; P.setWord(V.DOWN_SHOT, P.word(V.DOWN_SHOT) + 0x28); }
  }
  return P.double_laser_move();
};
P.double_laser_move = () => { for (let x = 2; x; x--) if (M[V.BEAM_ON + x]) P.double_laser_step(x); return P.char_objects_step(); };
P.double_laser_step = x => {
  const p = x === 2 ? V.BEAM2 : V.BEAM1, c = x === 2 ? 0xF6 : 0xF8;
  if (M[V.BEAM_COL + x] === 0x25) { M[V.BEAM_ON + x] = 0; M[P.word(p) + 1] = 0x2E; return; }
  M[V.BEAM_COL + x]++; P.setWord(p, P.word(p) + 1);
  M[P.word(p)] = c; M[P.word(p) + 1] = c + 1;
};
// the orbiter: sixteen places round the ship, from a table of columns and rows
P.orbiter_step = () => {
  const y = M[V.OWNED + 4];
  if (y && !M[0x12CD]) {
    const x = M[V.ORBIT_AT];
    M[V.ORBIT] = y; M[V.ORBIT_COL] = M[0xFB00 + x]; M[V.ORBIT_ROW] = M[0xFB01 + x];
    M[V.ORBIT_AT] = x + 2 === 0x20 ? 0 : x + 2;
  }
  return P.enemies_hit_by_weapons();
};
P.orbiter_draw = () => {
  if (M[V.ORBIT]) {
    const down = M[V.ORBIT_ROW];
    let p = P.word(V.SHIP_CELL) - 0x52 + M[V.ORBIT_COL], shown;
    P.setWord(V.ORBITER, p);
    if (!down) shown = M[V.SHIP_ROW] >= 2;
    else { p += down; M[V.ORBITER] = p; shown = p >= 0x4400 && p < 0x47E8; if (shown) M[V.ORBITER + 1] = p >> 8; }
    if (shown) M[P.word(V.ORBITER)] = 0xB5; else P.setWord(V.ORBITER, P.word(V.SHIP_CELL));
    M[V.ORBIT] = 0;
  }
  return P.bullet_move(0);
};
P.ship_death_weapons = () => {
  P.fill(V.LASER_COL + 1, V.LASER_COL + 3, 0x24);
  if (M[V.UP_LEFT] !== 0x80) M[V.UP_LEFT] = 0;
  if (M[V.BACK_LEFT] !== 0x80) M[V.BACK_LEFT] = 0;
  if (M[V.DOWN_AT] !== 0x80) M[V.DOWN_AT] = 0x18;
  for (const p of [0x49, 0x4B, 0x4D]) M[P.word(p) + 1] = 0x2E;
  return P.weapons_clear_tail();
};
P.weapons_clear_tail = () => {
  M[P.word(V.BEAM1) + 1] = 0x2E; M[P.word(V.BEAM2) + 1] = 0x2E; M[V.BEAM_ON + 1] = 0; M[V.BEAM_ON + 2] = 0;
  P.fill(0x10A8, 0x10AF, 0); P.fill(0x10D8, 0x10DF, 0); M[0x12D4] = 1;
};
P.clear_bullets = () => { P.fill(0x10A8, 0x10AF, 0); P.fill(0x10D8, 0x10DF, 0); for (const p of [0x49, 0x4B, 0x4D, V.UP_SHOT, V.BACK_SHOT, V.DOWN_SHOT]) P.setWord(p, PARKED); };
P.char_ptrs_park = () => { for (let p = 0xE8; p < 0xF8; p += 2) P.setWord(p, 0x4400); for (let p = 0x1A; p < 0x28; p += 2) P.setWord(p, 0x4400); for (const p of [0x51, 0x53, 0x55]) P.setWord(p, 0x4400); };
P.char_ptrs_park_delayed = () => { if (!M[0x12D4]) return; M[0x12D4]--; return P.char_ptrs_park(); };

// ---- what the ship runs into: a shot under its middle, or an enemy's sprite
P.ship_scenery_or_exit = () => (M[V.IN_STAGE] ? P.ship_hit_by_fire() : P.irq_exit());
P.ship_hit_by_fire = () => { M[V.SHIP_HIT] = (M[P.word(V.SHIP_CELL) + 0x29] & 0x3F) < M[0x2BC9] ? 1 : 0; return P.irq_controls(); };
// in the shop the enemies' sprites are the icons, bought by touching them
P.ship_touch_icons = () => (M[V.SHIP_HIT] ? P.wave_or_scenery() : P.ship_icon_test());
P.ship_icon_test = () => {
  if (M[V.TOUCH] & M[0x2BDA]) for (let x = 7; x; x--) {
    if (!(M[V.TOUCH] & M[0x1088 + x]) || M[V.EXPLODING + x]) continue;
    const dy = M[V.Y + x] - M[V.Y] & 255;
    if (dy >= 0x14 && dy < 0xEC) continue;
    const dx = M[V.X + x] - M[V.X] + (M[V.XHI + x] - M[V.XHI] << 8);
    M[V.CELL] = dx;
    if (dx >= -0x17 && dx < 0x18) P.shop_try_buy(x);
  }
  return P.wave_or_scenery();
};
P.shop_try_buy = x => {
  if (!M[V.SHOP] || M[V.BOUGHT]) { M[V.SHIP_HIT] = 1; return; }
  M[V.PRICE] = x;
  const left = M[V.CREDITS] - x & 255;
  if (left & 0x80) { M[V.SHIP_HIT] = 1; return; }
  M[V.CHANGE] = left; M[V.BLINK_ICON] = x - 1; M[V.BLINKS] = 0x0E; M[V.BOUGHT] = 1; M[V.PAYING] = 1; M[V.TOUCHED + x] = 1;
  return P.sfx_buy(x);
};
P.shop_spend_step = () => {
  if (M[V.PAYING] && !M[0x11AA]) {
    if (--M[V.CREDITS] === 0) { M[V.PAYING] = 0; M[V.PENDING + 5] += M[V.CHANGE]; }
  }
  return P.icon_frame_extra();
};
P.icon_frame_extra = () => { M[0x0F1A] = M[V.SHIELD_LEFT] + 0x89; return P.ship_speed_set(); };
P.ship_speed_set = () => {
  M[0x34B7] = M[0x12D5] ^ 1;
  if (!M[V.MOVE_UP] && !M[V.MOVE_DOWN]) { const y = 2 * M[V.OWNED]; M[V.SPEED] = M[0x0FF1 + y]; M[V.SPEED + 1] = M[0x0FF2 + y]; }
  return P.icons_or_blank();
};
P.icons_or_blank = () => {
  if (!M[V.HIDE_ICONS]) return P.icons_update();
  P.fill(V.ICON_FRAME, V.ICON_FRAME + 7, 0x8D); P.fill(V.ICON_COLOUR, V.ICON_COLOUR + 7, 0x0E);
  return P.ship_touch_icons();
};
P.icons_update = () => {
  const own = V.OWNED, alt = V.ICON_ALT;
  M[V.ICON_FRAME + 1] = M[0x0F07 + (M[own] + M[alt] & 255)]; M[V.ICON_FRAME + 2] = M[0x0F0D + (M[own + 1] + M[alt + 1] & 255)];
  for (let i = 2; i < 7; i++) M[V.ICON_FRAME + 1 + i] = M[0x0F0D + 2 * i + (M[own + i] ^ M[alt + i])];
  M[V.ICON_FRAME] = M[V.CREDITS] + 0x8D;
  if (M[V.PLAYING] && M[V.SHOP]) { P.fill(V.COLOUR + 1, V.COLOUR + 7, 0x0C); for (let x = M[V.CREDITS]; x; x--) M[V.COLOUR + x & 255] = 0x0E; }
  return M[V.IN_STAGE] ? P.icons_or_stage2() : P.icon_blink();
};
P.icons_or_stage2 = () => (M[V.ROWS] === 2 ? P.ship_touch_icons() : P.icon_blink());
P.tail_or_stage2 = () => (M[V.ROWS] === 2 ? P.xhigh_rebuild() : P.ship_touch_icons());
P.frame_tail_select = () => (M[V.IN_STAGE] ? P.tail_or_stage2() : P.demo_input_step());
// an icon just bought blinks fourteen times, then counts as owned
P.icon_blink = () => {
  if (!M[V.BLINKS]) return P.anim_frames_update();
  const y = M[V.BLINK_ICON], tick = M[V.BLINK_TICK] + 1;
  if (tick !== M[V.BLINKS]) { M[V.BLINK_TICK] = tick; return P.anim_frames_update(); }
  M[V.BLINK_TICK] = 0;
  if (--M[V.BLINKS]) { M[V.ICON_ALT + y] ^= 1; return P.anim_frames_update(); }
  M[V.ICON_ALT + y] = 0;
  if (y === 0) M[V.OWNED] = M[V.OWNED] + 1 === 4 ? 0 : M[V.OWNED] + 1;
  else if (y === 1) M[V.OWNED + 1] = M[V.OWNED + 1] + 1 === 3 ? 2 : M[V.OWNED + 1] + 1;
  else M[V.OWNED + y] |= 1;
  return P.icon_bought_reset(y);
};
P.icon_bought_reset = y => {
  for (const t of [0x0F26, 0x0F46, 0x0F30, 0x0F37]) M[t + y] = 0;
  if (M[V.OWNED + y]) M[0x0F37 + y] = M[0x0F3E + y];
  return P.anim_frames_update();
};
// how long each icon lasts: every other frame a count for each, and near its end it flashes
P.anim_frames_update = () => {
  for (let x = 7; x; x--) M[V.ICON_COLOUR + x] = M[0x0F2D + M[0x0F25 + x]];
  M[0x0F2F] ^= 1;
  if (M[0x0F2F]) {
    M[0x0F45] ^= 1;
    for (let y = 7; y; y--) if (M[0x0F45 + y]) M[0x0F25 + y] = M[0x0F45];
    return P.frame_tail_select();
  }
  for (let y = 7; y; y--) {
    const left = M[0x0F2F + y];
    if (M[0x0F36 + y]) {
      if (!left && --M[0x0F36 + y] === 0) M[0x0F45 + y] = 1;
      M[0x0F2F + y] = left - 1;
    } else if (left > 1) M[0x0F2F + y] = left - 1;
    else if (left === 1) {
      M[0x0F45 + y] = 0; M[0x0F25 + y] = 0;
      if (--M[0x0EFF + y]) M[0x0F36 + y] = M[0x0F3D + y];
      M[0x0F2F + y] = 0;
    }
  }
  return P.frame_tail_select();
};
};
})(typeof window !== 'undefined' ? window : globalThis);
