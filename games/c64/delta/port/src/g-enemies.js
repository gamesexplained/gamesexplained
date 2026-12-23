// The attack waves: enemies spawned from the stage's list, flown along their paths, shot and
// shooting. An enemy's slot, x, is 1-7.
(function (root) {
'use strict';
root.DeltaGroups = root.DeltaGroups || {};
root.DeltaGroups.enemies = function (P) {
const V = root.DeltaVars, { M } = P;
P.wave_or_scenery = () => (M[V.IN_STAGE] ? P.wave_step() : P.enemies_hit_by_weapons());
P.wave_step = () => {
  if (!M[V.FRAME_HOLD]) { M[V.SLOWED] = M[V.OWNED + 5] ? M[0x0F2F] : 0; P.wave_spawn_step(); }
  P.enemy_anim_step();
  if (!M[V.SHIP_HIT] && (M[0x1117] | M[0x112B]) & 1) M[V.SHIP_HIT] = 1;
  return P.shield_step();
};
// ---- the wave list: which group comes next, and when
P.wave_spawn_step = () => {
  if (M[V.SLOWED]) return P.enemies_wave_timers();
  const type = M[V.SPAWNER];
  if (type) {
    M[0x43F3] = M[0x9F20 + type]; M[0x43F4] = M[0x9F21 + type];
    if (P.word(0x43F3) !== 0x908F) throw new Error('no wave type ' + type);
    return P.wave_type_1();
  }
  if (M[V.TO_COME]) return P.wave_spawn_free_slot();
  if (M[V.WAVE_WAIT] && M[V.WAVE] !== M[V.WAVE_SAVED] && --M[V.WAVE_WAIT]) return P.enemies_wave_timers();
  if (M[V.WHOLE_WAVE] ? M[V.GONE] !== 7 : M[V.GONE] < M[V.NEED]) return P.enemies_wave_timers();
  M[V.TO_COME] = M[V.NEED]; M[V.SPAWNED] = 0; M[V.MEMBER] = 0; M[V.WAVE_TIME] = 0;
  M[V.GROUP] = M[V.NEXT_GROUP]; M[V.GROUP + 1] = M[V.NEXT_GROUP + 1];
  const y = M[V.WAVE] = M[V.WAVE] + 1;
  const at = M[P.word(0x8089) + (y + 1 & 255)] * 8 + 0xAB00;   // the group after this one: its size is wanted now
  P.setWord(0x08, at); P.setWord(V.NEXT_GROUP, at);
  M[V.NEED] = M[P.word(0x08) + 3] & 7;
  if (!M[V.ESCAPED]) {
    if (M[V.EARNS]) M[V.CREDITS]++;
    else if (M[V.COSTS] && M[V.CREDITS]) return P.credit_lose(M[V.CREDITS] - 1);
  }
  return P.enemies_wave_timers();
};
P.wave_type_1 = () => {
  if (M[V.SPAWN_WAIT]) M[V.SPAWN_WAIT]--;
  if (M[V.GONE]) {
    if (M[V.MEMBER] === 7) M[V.MEMBER] = 0;
    if ((M[V.SPAWNED] + 1 & 255) === M[0x90AE]) M[V.SPAWNER] = 0;
    else { M[V.SPAWNED]++; M[V.TO_COME] = 1; return P.wave_spawn_free_slot(); }
  }
  return P.enemies_wave_timers();
};
P.wave_spawn_free_slot = () => {
  let x = 7;
  while (x && (M[V.ALIVE + x] || M[V.DELAY + x])) x--;
  if (x) P.enemy_spawn(x);
  return P.enemies_wave_timers();
};
// a sum of ADCs with no CLC between them: each takes the last one's carry
const chain = (...v) => { let a = 0, c = 0; for (const n of v) { a = a + n + c; c = a >> 8; a &= 255; } return a; };
// seven times n, plus the member's number: each of a list's records is seven long
const member7 = (n, m) => { const n2 = n << 1 & 255, n4 = n2 << 1, c = n4 >> 8; return chain(n4 & 255, n2 + c, n, m); };
P.enemy_spawn = x => {
  const m = M[V.MEMBER];
  for (const t of [V.FLIP_Y, V.LEG_DONE, 0x11F8, V.CAN_AIM, V.FINAL, V.FIRE_COUNT]) M[t + x] = 0;
  M[V.POS_Y] = 0; M[V.WHOLE_WAVE] = 0; M[V.SHOP] = 0; M[V.EARNS] = 0; M[V.COSTS] = 0; M[V.ESCAPED] = 0;
  M[V.CELL] = M[V.GROUP]; M[V.CELL + 1] = M[V.GROUP + 1];
  M[V.WAVE_NOW] = M[P.word(0x8152) + M[V.WAVE]];
  if (M[V.WAVE_NOW] === 0xFF) { if (!M[V.CLEARED] && !M[V.SHIP_HIT]) M[V.CLEARED] = 1; return; }
  const r = P.word(V.CELL), [hits, shape, look, how, worth, path, high, wait] = M.subarray(r, r + 8);
  M[V.HITS_LEFT + x] = M[0xA100 + member7(hits, m)];
  M[V.SHAPE + x] = shape;
  M[V.COLOUR + x] = M[0xA801 + ((look & 15) << 3) + m];
  if (look & 0x80) M[V.FLIP_Y + x] = 1;
  if (look & 0x40 && !M[V.WAVE_TIME]) M[V.WAVE_TIME] = M[V.HITS_LEFT + 7];
  if (look & 0x20) M[V.WHOLE_WAVE] = 1;
  if (look & 0x10) M[V.SHOP] = 1;
  const right = how & 8 ? 1 : 0;                               // the edge it comes in at
  M[V.FLIP_X + x] = right; M[V.XHI + x] = right; M[V.X + x] = right ? 0x4F : 7;
  if (how & 0x40) M[V.CAN_AIM + x] = 1;
  M[V.POINTS + x] = M[0x11D8 + (worth & 7)];
  if (worth & 0x80) M[V.EARNS] = 1;
  if (worth & 0x40) M[V.COSTS] = 1;
  const type = M[V.SPAWNER] = (worth & 0x38) >> 2;
  M[0x43F3] = M[0x9F30 + type]; M[0x43F4] = M[0x9F31 + type];
  const p2 = path << 1 & 255;
  P.setWord(V.POS_X, 0xA400 + (p2 << 1) + p2 + path);
  const leg = M[P.word(V.POS_X) + m] << 1 & 255;
  M[V.PATH + x] = M[0xA300 + leg]; M[V.PATH_HI + x] = M[0xA301 + leg];
  M[V.POS_HI] = wait << 1;
  M[V.Y + x] = M[0xA600 + member7(high, m)];
  const w = wait << 1 & 255, w4 = w << 1;
  M[0x43F6] = chain(w4 & 255, w + (w4 >> 8), wait);
  M[V.DELAY] = x;
  M[V.DELAY + x] = M[0xA700 + member7(wait, m)] + x;
  M[V.TO_COME]--; M[V.GONE]--; M[V.MEMBER]++; M[V.ENTERING + x] = 1;
  const go = P.word(0x43F3);
  if (go === 0x90C2) return P.wave_spawn_type_1(x);
  if (go !== 0x90D5) throw new Error('no spawner ' + type);
};
P.wave_spawn_type_1 = x => { if (!M[V.SPAWN_WAIT]) M[V.DELAY + x] = 1; M[V.SPAWN_WAIT] = M[0xA701 + M[0x43F6]]; };

// ---- the movers
P.enemies_wave_timers = () => {
  let all = false;                                             // the whole group goes at once
  if (M[V.WAVE_TIME] && M[V.ANY_HIT]) {
    if (M[V.HITS_LEFT + 1] !== 0xFF) all = --M[V.WAVE_TIME] === 0;
    else if (M[V.SHOT + 7] && !M[V.HITS_LEFT + 7]) { M[0x029E] = 0; M[0x129F] = 0x20; all = true; }
  }
  if (all) for (let x = 7; x; x--) { M[V.SHOT + x] = 1; M[V.HITS_LEFT + x] = 0; }
  return P.enemies_move();
};
P.enemies_move = () => {
  if (!M[V.SLOWED]) for (let x = 7; x; x--) if (M[V.DELAY + x] && --M[V.DELAY + x] === 0) { M[V.ALIVE + x] = 1; M[V.NEW_LEG + x] = 1; }
  for (let x = 1; x < 8; x++) if (M[V.ALIVE + x]) P.enemy_move(x);
  return P.enemies_flags_clear();
};
P.enemy_move = x => {
  if (M[V.EXPLODING + x]) {
    if (M[V.FRAME + x] === 0x9B) { M[V.EXPLODING + x] = 0; M[V.ALIVE + x] = 0; M[V.ANIM_AT + x] = 0; M[V.ANIM_FROM + x] = 0; M[V.GONE]++; }
    return;
  }
  if (M[V.SHOT + x] && P.enemy_hit(x)) return;
  if (M[V.TOUCHED + x]) return P.enemy_vanish(x);
  if (M[V.SLOWED]) return;
  if (M[V.NEW_LEG + x]) return P.enemy_next_leg(x);
  const left = M[V.STEP_LEFT + x] - 1 & 255;
  if (left === 1 && M[V.LEG_DONE + x] === 1) { M[V.LEG_DONE + x] = 0; return P.enemy_next_leg(x); }
  M[V.STEP_LEFT + x] = left;
  if (M[V.Y + x] < 0x38 || M[V.Y + x] >= 0xE1) {
    M[V.POINTS + x] = 0; M[V.HITS_LEFT + x] = 0;
    P.enemy_hit(x);
    return;
  }
  if (M[V.XHI + x] && M[V.X + x] >= 0x58) { M[V.POINTS + x] = 0; return P.enemy_vanish(x); }
  if (left === 0) {
    M[V.STEP_LEFT + x] = M[V.STEP_TIME + x];
    const v = M[V.MOVES + x] | M[V.MOVES_HI + x] << 8;
    M[V.DY + x] = M[V.FLIP_Y + x] ? -M[v + 1] : M[v + 1];
    M[V.DX + x] = M[V.FLIP_X + x] ? -M[v] : M[v];
    M[V.MOVES + x] = v + 2; M[V.MOVES_HI + x] = v + 2 >> 8;
  }
  M[V.CELL] = M[V.MOVES + x]; M[V.CELL + 1] = M[V.MOVES_HI + x];
  if (M[P.word(V.CELL)] === 0x80) M[V.LEG_DONE + x] = 1;
};
// shot: true when it is destroyed. Some change shape first and fight on
P.enemy_hit = x => {
  const n = M[V.HITS_LEFT + x];
  if (n === 0xFF) return false;
  let boom = 2;
  if (n) {
    M[V.HITS_LEFT + x] = n - 1;
    if (n - 1 || !M[V.CHANGES + x]) return false;
    const y = M[V.ANIM_FROM + x];
    boom = M[0x12FE + y];
    M[V.ANIM_FROM + x] = boom; M[V.SHAPE + x] = boom;
    if (boom) { M[V.HITS_LEFT + x] = M[0x12FF + y]; if (M[0x12FF + y] === 0xFF) M[V.FINAL + x] = 0xFF; return false; }
  }
  M[V.ANIM_AT + x] = boom; M[V.ANIM_FROM + x] = boom; M[V.DX + x] = 0; M[V.DY + x] = 0; M[V.EXPLODING + x] = 1;
  P.score_add_points(M[V.POINTS + x]);
  return true;
};
P.enemy_vanish = x => { M[V.DX + x] = 0; M[V.DY + x] = 0; M[V.ANIM_AT + x] = 0; M[V.ANIM_FROM + x] = 0; M[V.FRAME + x] = 0x9B; M[V.EXPLODING + x] = 1; M[V.ESCAPED] = 1; };
// the next leg of its path: a list of steps to take, how long each lasts, and the shape for it
P.enemy_next_leg = x => {
  const p = M[V.PATH + x] | M[V.PATH_HI + x] << 8;
  M[V.CELL] = p; M[V.CELL + 1] = p >> 8;
  if (M[p + 1] === 0xFF) { M[V.PATH + x] = M[p + 2]; M[V.PATH_HI + x] = M[p + 3]; } else { M[V.PATH + x] = p + 1; M[V.PATH_HI + x] = p + 1 >> 8; }
  const leg = 0xA880 + 4 * M[p];
  P.setWord(V.POS_X, leg);
  const v = M[leg] << 1 & 255, shape = M[leg + 2] + M[V.SHAPE + x];
  M[V.MOVES + x] = M[0xA080 + v]; M[V.MOVES_HI + x] = M[0xA081 + v];
  M[V.ANIM_FROM + x] = shape;
  if (M[V.ENTERING + x]) { M[V.ENTERING + x] = 0; M[V.ANIM_AT + x] = shape; }
  M[V.MAY_FIRE + x] = M[leg + 1];
  M[V.CHANGES + x] = M[leg + 3] >> 7; M[V.STEP_TIME + x] = M[leg + 3] & 0x7F; M[V.STEP_LEFT + x] = 1; M[V.NEW_LEG + x] = 0;
};
P.enemies_flags_clear = () => { P.fill(V.SHOT + 1, V.SHOT + 7, 0); P.fill(V.TOUCHED + 1, V.TOUCHED + 7, 0); M[V.ANY_HIT] = 0; return P.enemies_apply_velocity(); };
P.enemies_apply_velocity = () => {
  if (M[V.SLOWED]) return;
  for (let x = 7; x; x--) {
    if (!M[V.ALIVE + x]) continue;
    const d = M[V.DX + x] << 24 >> 24, to = M[V.X + x] + d;
    M[V.X + x] = to;
    if (to < 0 || to > 255) M[V.XHI + x] ^= 1;
    M[V.Y + x] += M[V.DY + x];
  }
};
P.enemy_anim_step = () => {
  if (!M[0x11A9]) return;
  let x = M[0x11AA];
  do {
    let a = M[0x1300 + M[V.ANIM_AT + x]];
    if (a === 0xFF) { M[V.ANIM_AT + x] = M[V.ANIM_FROM + x]; a = M[0x1300 + M[V.ANIM_AT + x]]; }
    M[V.FRAME + x] = a; M[V.ANIM_AT + x]++;
  } while (++x & 1);
  M[0x11AA] = x & 7;
};

// ---- the player's weapons are characters: an enemy is hit when one of the four cells at its
// corner holds one of theirs, and the character says which weapon to stop
const STOPS = { 0x2B7C: [0x110F, 0x24], 0x2B84: [0x1110, 0x24], 0x2B8C: [0x1111, 0x24], 0x2B94: [0x12D2, 0x25], 0x2B9C: [0x12D3, 0x25], 0x2BA4: [0x1114, 0], 0x2BAC: [0x1115, 0], 0x2BB4: [0x1116, 0x18] };
P.enemies_hit_by_weapons = () => {
  for (let x = 7; x; x--) {
    let hit = 0;
    if (!M[V.FINAL + x] && M[V.ALIVE + x] && !M[V.EXPLODING + x]) {
      M[V.POS_X] = M[V.X + x]; M[V.POS_Y] = M[V.Y + x]; M[V.POS_HI] = M[V.XHI + x];
      P.sprite_to_screen_ptr();
      if (M[V.POS_HI] || M[V.POS_X] >= 0x10) for (const d of [0x29, 0x28, 1, 0]) {
        const c = M[P.word(V.CELL) + d] & 0x3F;
        if (c >= 0x32) { hit = P.weapon_hit(c & 15); break; }
      }
    }
    M[V.SHOT + x] = hit;
  }
  return P.ship_scenery_or_exit();
};
P.weapon_hit = n => {
  M[0x0F4E] = M[0x0F50 + 2 * n]; M[0x0F4F] = M[0x0F51 + 2 * n];
  const stop = STOPS[P.word(0x0F4E)];
  if (stop) M[stop[0]] = stop[1];
  M[V.ANY_HIT] = 1;
  return 1;
};

// ---- enemy fire: what this frame allows
P.enemy_fire_setup = () => {
  let kind = M[0xFA00 + M[V.STAGE]] + M[V.OWNED + 3] + M[V.OWNED + 5];
  if (kind >= 4) kind = 3;
  M[0x92EF] = M[0x9310] = M[0x9FE1 + kind];
  const boss = M[V.CAN_AIM + 1];
  if (!boss) {
    if (M[V.WAVE_NOW] === 0x6E) kind |= 0x40;
    else { if (!M[0x0F7A] || !M[V.OWNED + 4]) kind |= 0x80; if (M[V.OWNED + 6]) kind |= 0x40; }
  }
  M[V.FIRE_KIND] = kind;
  if (boss) { M[V.BUDGET] = 0x24; M[V.FIRE_RATE] = boss; } else M[V.BUDGET] = M[0x9F08 + M[0x9F10 + Math.min(M[V.STAGE] + (M[V.WAVE_TIME] ? 1 : 0) & 255, 15)]];
  return P.icons_colours_set();
};
// one enemy a frame is asked whether it fires. y is its slot less one
P.enemy_fire_decide = () => {
  const y = M[V.FIRE_SLOT] = M[V.FIRE_SLOT] + 1 === 7 ? 0 : M[V.FIRE_SLOT] + 1, x = y + 1;
  if (!M[V.ALIVE + x] || M[V.ENTERING + x] || !(M[V.MAY_FIRE + x] & 0x40) || M[V.EXPLODING + x]) return;
  if (M[V.XHI + x] ? M[V.X + x] >= 0x48 : M[V.X + x] < 0x18) return;
  const n = M[V.FIRE_COUNT + x] + 1 & 255;
  if (n !== M[V.FIRE_RATE]) { M[V.FIRE_COUNT + x] = n; return; }
  return P.enemy_fire_aim(x);
};
P.enemy_fire_aim = x => {
  M[V.FIRE_COUNT + x] = 0;
  M[V.POS_X] = M[V.X + x]; M[V.POS_Y] = M[V.Y + x]; M[V.POS_HI] = M[V.XHI + x];
  P.sprite_to_cell(); M[V.FROM_COL] = M[V.CELL]; M[V.FROM_ROW] = M[V.CELL + 1];
  P.sprite_to_screen_ptr();
  M[0x0F7A] ^= 1;
  const kind = M[V.FIRE_KIND];
  M[V.AIM_X] = (kind & 3) + 1 + M[0x0F7A];
  // sprite_to_screen_ptr leaves XHI in Y, so what the game looks up here is not this enemy but the one
  // in slot 1, or slot 2 for one at the right of the screen
  if (M[V.CAN_AIM + 1 + M[V.POS_HI]] && M[0x12F1]) return P.enemy_fire_bullet_aim(kind);
  M[0x0FA7] = kind & 0x80;
  if (M[0x0FA7] || M[0x0F79]) return P.enemy_fire_shot();
  if (kind & 0x40) { M[V.AIM_Y] = 0; return P.enemy_fire_bomb(1); }
  // the way to the ship, both distances halved together until the larger is small
  let dx = Math.abs(M[V.SHIP_COL] - M[V.FROM_COL]), dy = Math.abs(M[V.SHIP_ROW] - M[V.FROM_ROW]);
  if (dy >= dx) {
    for (dy >>= 1; dy >= M[0x92EF]; dy >>= 1) dx >>= 1;
    const c = dx & 1; dx >>= 1;
    dy = dx;                                                   // LDA $12DD: the way down is lost, and the bomb goes no steeper than 45 degrees
    if (!dx && !c) dx = 0xFF;
  } else {
    for (dx >>= 1; dx >= M[0x9310]; dx >>= 1) dy >>= 1;
    const c = dy & 1; dy >>= 1;
    if (!dy && !c) dy = 0xFF;
  }
  M[V.AIM_X] = dx + 1; M[V.AIM_Y] = dy + 1;
  return M[V.AIM_Y] ? P.enemy_fire_bomb(0) : P.enemy_fire_shot();
};
// a shot along the row: six at most, each 5 of what may be in flight
P.enemy_fire_shot = () => {
  if (M[V.SHOTS] === 6) { if (M[0x0FA7]) return; M[V.AIM_Y] = 0; return P.enemy_fire_bomb(0); }
  if ((M[V.IN_FLIGHT] + 5 & 255) >= M[V.BUDGET]) return;
  M[V.IN_FLIGHT] += 5; M[V.SHOTS]++;
  let n = 5;
  while (n >= 0 && M[V.SHOT_ON + n]) n--;
  M[V.SHOT_ON + n] = 1;
  return P.enemy_fire_launch(n);
};
// a bomb, two characters square: two at most, each 10. steers: whether it follows the ship
P.enemy_fire_bomb = steers => {
  M[0x0F90] = steers;
  if (M[V.BOMBS] === 2 || (M[V.IN_FLIGHT] + 10 & 255) >= M[V.BUDGET]) return;
  M[V.IN_FLIGHT] += 10; M[V.BOMBS]++;
  let n = 1;
  while (n >= 0 && M[V.BOMB_ON + n]) n--;
  M[V.BOMB_ON + n] = 1;
  const y = M[V.AIM_Y], row = M[V.FROM_ROW];
  M[V.BOMB_ROW + n] = row; M[V.BOMB_DY + n] = M[(row >= M[V.SHIP_ROW] ? 0x0F93 : 0x0F9C) + y]; M[0x0FA5 + n] = steers;
  return P.enemy_fire_launch(6 + n);
};
P.enemy_fire_launch = n => {
  const col = M[V.FROM_COL] + 2 & 255;
  M[V.SHOT_COL + n] = col; M[V.SHOT_DX + n] = M[(col >= M[V.SHIP_COL] ? 0x0F7E : 0x0F87) + M[V.AIM_X]];
  M[V.SHOT_CELL + 2 * n] = M[V.CELL]; M[V.SHOT_CELL + 1 + 2 * n] = M[V.CELL + 1];
  return P.sfx_enemy_fire();
};
P.aim_row_sign = () => { M[V.AIM_Y] = M[V.SHIP_ROW] >= M[V.FROM_ROW] ? 1 : 0xFF; };
P.aim_col_sign = () => { M[V.AIM_X] = M[V.SHIP_COL] >= M[V.FROM_COL] ? 1 : 0xFF; };
P.enemy_fire_bullet_aim = kind => { if (kind & 0x80) M[V.AIM_Y] = 0; else P.aim_row_sign(); P.aim_col_sign(); return P.enemy_fire_bullet(); };
P.enemy_fire_bullet = () => {
  if (M[V.BULLETS] === 7 || (M[V.IN_FLIGHT] + 1 & 255) >= M[V.BUDGET]) return;
  M[V.IN_FLIGHT]++; M[V.BULLETS]++;
  let n = 6;
  while (n >= 0 && M[V.BULLET_ON + n]) n--;
  M[V.BULLET_ON + n] = 1; M[V.BULLET_DX + n] = M[V.AIM_X]; M[V.BULLET_DY + n] = M[V.AIM_Y];
  M[V.BULLET_COL + n] = M[V.FROM_COL] + 2; M[V.BULLET_ROW + n] = M[V.FROM_ROW];
  M[V.BULLET_CELL + 2 * n] = M[V.CELL]; M[V.BULLET_CELL + 1 + 2 * n] = M[V.CELL + 1];
};
// the random byte is the next of a walk through the game's own code at $3000
P.enemy_ai_step = () => {
  M[V.RANDOM] = M[0x3000 + M[V.RANDOM]] >> 1;
  M[0x12F1] = M[V.RANDOM] & 3; M[0x0F79] = M[V.RANDOM] & 1;
  if (M[V.CLEARED]) return;
  if (M[V.WAVE_NOW] === 0x6E) P.boss_step();
  if (M[0x43C7] === 3) return P.draw_score();
  P.enemy_fire_decide();
  return P.bombs_home_step();
};
// the boss of the last wave moves towards the ship, across and up or down by turns
P.boss_step = () => {
  M[V.POS_X] = M[V.X + 7]; M[V.POS_Y] = M[V.Y + 7]; M[V.POS_HI] = M[V.XHI + 7];
  P.sprite_to_cell();
  if (M[V.STEP_LEFT + 7] >= 8) { M[0x117C] = 0; return; }
  if (M[0x117C]) return;
  M[0x117C]++; M[0x0F7B] ^= 1;
  if (M[0x0F7B]) { M[0xB382] = M[V.SHIP_COL] >= M[V.CELL] ? 0xFE : 2; M[0xB383] = 0; } else { M[0xB383] = M[V.SHIP_ROW] >= M[V.CELL + 1] ? 2 : 0xFE; M[0xB382] = 0; }
};
P.bombs_home_step = () => {
  const x = M[0x43E4] = M[0x43E4] + 1 === 4 ? 0 : M[0x43E4] + 1;
  for (let n = 1; n >= 0; n--) {
    if (!M[0x0FA5 + n]) continue;
    if (M[V.BOMB_ROW + n] >= M[V.SHIP_ROW]) { if (M[V.BOMB_DY + n] !== 0xFC) M[V.BOMB_DY + n] -= M[0x43E5 + x]; } else if (M[V.BOMB_DY + n] !== 4) M[V.BOMB_DY + n] += M[0x43E5 + x];
    if (M[V.BOMB_COL + n] >= M[V.SHIP_COL]) { if (M[V.BOMB_DX + n] !== 0xC0) M[V.BOMB_DX + n] -= M[0x43EA + x]; } else if (M[V.BOMB_DX + n] !== 0x40) M[V.BOMB_DX + n] += M[0x43EA + x];
  }
};

// ---- enemy fire in flight, drawn as characters made afresh over the stars they pass
P.char_objects_step = () => {
  for (let n = 0; n < 2; n++) if (M[V.BOMB_ON + n]) P.move_enemy_bomb(n);
  for (let n = 0; n < 6; n++) if (M[V.SHOT_ON + n]) P.move_enemy_shot(n);
  // the player's own: the burst, then the lasers
  M[P.word(V.UP_SHOT)] = 0x32; M[P.word(V.BACK_SHOT)] = 0x33; M[P.word(V.DOWN_SHOT)] = 0x34;
  for (let i = 0; i < 3; i++) M[P.word(0x49 + 2 * i)] = 0xFE - 2 * i;
  for (let i = 0; i < 3; i++) M[P.word(0x49 + 2 * i) + 1] = 0xFF - 2 * i;
  return P.irq_exit();
};
P.erase_char_objects = () => {
  const at = p => P.word(p), big = [];
  for (let p = 0x1A; p < 0x28; p += 2) M[at(p)] = 0x2E;
  for (const p of [0x49, 0x4B, 0x4D, 0x51, 0x53, 0x55, 0xA0, 0xA2, 0xA4]) M[at(p)] = 0x2E;
  for (let p = 0xE8; p < 0xF8; p += 2) big.push(at(p));
  for (const p of big) { M[p] = 0x2E; M[p + 1] = 0x2E; }
  for (const p of big.slice(6)) { M[p + 0x28] = 0x2E; M[p + 0x29] = 0x2E; }
  return P.char_ptrs_park_delayed();
};
// one character along or back when the part of a cell it has moved carries: 128 parts a cell. False at
// the edge of the screen
function along(n, pos) {
  const v = M[V.SHOT_DX + n], cell = V.SHOT_CELL + 2 * n;
  if (!v) return true;
  let a = M[pos] + v;
  if (v < 0x80) {
    if (M[V.SHOT_COL + n] === 0x28) return false;
    a &= 255;
    if (a >= 0x80) { a -= 0x80; M[V.SHOT_COL + n]++; P.setWord(cell, P.word(cell) + 1); }
  } else {
    if (!M[V.SHOT_COL + n]) return false;
    if (a < 0x100) { a += 0x80; M[V.SHOT_COL + n]--; P.setWord(cell, P.word(cell) - 1); }
  }
  M[pos] = a;
  return true;
}
P.move_enemy_shot = n => { if (along(n, V.SHOT_POS + n)) return P.draw_enemy_shot(n); M[V.SHOT_ON + n] = 0; return P.shot_ended_count(); };
P.shot_ended_count = () => { M[V.SHOTS]--; M[V.IN_FLIGHT] -= 5; };
P.big_object_ended_count = () => { M[V.BOMBS]--; M[V.IN_FLIGHT] -= 10; };
P.move_enemy_bomb = n => {
  const end = () => { M[V.BOMB_ON + n] = 0; return P.big_object_ended_count(); };
  if (!along(6 + n, V.BOMB_POS + n)) return end();
  const v = M[V.BOMB_DY + n], cell = V.BOMB_CELL + 2 * n;
  let a = M[V.BOMB_Y + n] + v;
  if (v && v < 0x80) {
    a &= 255;
    if (a >= 8) {
      if (M[V.BOMB_ROW + n] + 1 === 0x17) return end();
      a -= 8; M[V.BOMB_ROW + n]++; P.setWord(cell, P.word(cell) + 0x28);
    }
  } else if (v && a < 0x100) {
    const row = M[V.BOMB_ROW + n] - 1 & 255;
    if (row & 0x80) return end();
    a += 8; M[V.BOMB_ROW + n] = row; P.setWord(cell, P.word(cell) - 0x28);
  }
  if (v) M[V.BOMB_Y + n] = a;
  return P.draw_enemy_bomb(n);
};
const glyph = (p, d) => 0x4800 + ((M[P.word(p) + d] & 0x3F) << 3);
const SHOT_CHAR = [0xD0, 0xD2, 0xC8, 0xCA, 0xCC, 0xCE];
P.draw_enemy_shot = n => {
  const p = V.SHOT_CELL + 2 * n, c = SHOT_CHAR[n], to = 0x4800 + ((c & 0x3F) << 3), x = M[V.SHOT_POS + n];
  P.setWord(0xF8, glyph(p, 0)); P.setWord(0xFA, glyph(p, 1));
  const a = P.word(0xF8), b = P.word(0xFA);
  for (let y = 0; y < 8; y++) { M[to + y] = M[0xFF70 + (x + y & 255)] & M[a + y]; M[to + 8 + y] = M[0xFF78 + (x + y & 255) & 0xFFFF] & M[b + y]; }
  M[P.word(p)] = c; M[P.word(p) + 1] = c + 1;
};
const BOMB_OPS = [[0x28C1, 0x28DE, 0x28C9, 0x28E6], [0x299C, 0x29B9, 0x29A4, 0x29C1]];
P.draw_enemy_bomb = n => {
  const p = V.BOMB_CELL + 2 * n, c = 0xC0 + 4 * n, to = 0x4800 + 0x20 * n, row = M[V.BOMB_Y + n], ops = BOMB_OPS[n];
  P.setWord(0xF8, glyph(p, 0)); P.setWord(0xFC, glyph(p, 1)); P.setWord(0xFA, glyph(p, 0x28)); P.setWord(0xFE, glyph(p, 0x29));
  const tl = P.word(0xF8), tr = P.word(0xFC), bl = P.word(0xFA), br = P.word(0xFE);
  for (let y = row - 1; y >= 0; y--) { M[to + y] = M[tl + y]; M[to + 0x10 + y] = M[tr + y]; }
  M[ops[0]] = M[ops[1]] = M[V.BOMB_POS + n] + 0x70; M[ops[2]] = M[ops[3]] = M[ops[0]] + 8;
  const left = 0xFF00 | M[ops[0]], right = 0xFF00 | M[ops[2]];
  let x = 0;
  for (let y = row; y < 8; y++, x++) { M[to + y] = M[left + x & 0xFFFF] & M[tl + y]; M[to + 0x10 + y] = M[right + x & 0xFFFF] & M[tr + y]; }
  for (let y = 0; y < row; y++, x++) { M[to + 8 + y] = M[left + x & 0xFFFF] & M[bl + y]; M[to + 0x18 + y] = M[right + x & 0xFFFF] & M[br + y]; }
  for (let y = row; y < 8; y++) { M[to + 8 + y] = M[bl + y]; M[to + 0x18 + y] = M[br + y]; }
  const at = P.word(p);
  M[at] = c; M[at + 1] = c + 2; M[at + 0x28] = c + 1; M[at + 0x29] = c + 3;
};
P.bullet_move = n => {
  if (M[V.BULLET_ON + n]) {
    const p = V.BULLET_CELL + 2 * n, dx = M[V.BULLET_DX + n], dy = M[V.BULLET_DY + n];
    let gone = false;
    if (dx) {
      const back = dx & 0x80;
      if (M[V.BULLET_COL + n] === (back ? 0 : 0x28)) gone = true;
      else { M[V.BULLET_COL + n] += back ? -1 : 1; P.setWord(p, P.word(p) + (dx << 24 >> 24)); }
    }
    if (dy && !gone) {
      const up = dy & 0x80;
      if (M[V.BULLET_ROW + n] === (up ? 0 : 0x17)) gone = true;
      else { M[V.BULLET_ROW + n] += up ? -1 : 1; P.setWord(p, P.word(p) + (up ? -0x28 : 0x28)); }
    }
    if (gone) { M[V.BULLET_ON + n] = 0; M[V.BULLETS]--; M[V.IN_FLIGHT]--; } else M[P.word(p)] = 0xED;
  }
  return n === 6 ? P.lasers_move() : P.bullet_move(n + 1);
};
};
})(typeof window !== 'undefined' ? window : globalThis);
