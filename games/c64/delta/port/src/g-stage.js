// A stage from its banner to its end, the ship's death, the turns of two players, and the hazard
// rows.
(function (root) {
'use strict';
root.DeltaGroups = root.DeltaGroups || {};
root.DeltaGroups.stage = function (P) {
const V = root.DeltaVars, { M } = P;
const exit = () => P.irq_exit(), tail = () => P.play_frame_tail();

// ---- the chain of steps after the enemies: each hands on to the next while it has nothing to do
P.shield_step = () => {
  if (M[V.SHIELD_WAIT]) { M[V.SHIELD_WAIT]--; M[V.SHIP_HIT] = 0; }
  else if (M[V.OWNED + 6] && M[V.SHIP_HIT]) {
    M[V.SHIP_HIT] = 0;
    if (--M[V.SHIELD_LEFT] === 0) for (const a of [V.OWNED + 6, 0x0F36, 0x0F3D, 0x0F4C, 0x0F2C]) M[a] = 0;
    M[V.SHIELD_WAIT] = 0x10;
  }
  return P.death_sequence_step();
};
P.death_sequence_step = () => {
  const y = M[V.DEATH];
  if (y === 0) return P.stage_start_step();
  if (y === 1) {
    M[V.FADE_OUT] = 1; P.ship_death_weapons(); M[V.DEATH]++;
    if (!M[V.KEEP_ROWS] && M[V.ROWS]) M[V.FADE_ROWS] = 1;
  } else if (!M[V.FADE_OUT] && !M[V.FADE_ROWS]) M[V.DEATH] = 0;
  return tail();
};
P.stage_start_step = () => {
  const y = M[V.STAGE_START];
  if (y === 0) return P.death_restart_step();
  if (y === 1) return P.jmp_1ce0();
  if (y === 2) {
    if (!M[V.FADE_IN]) {
      if (!M[V.TIMER]) M[V.TIMER_HI]--;
      M[V.TIMER]--;
      if (!M[V.TIMER_HI]) { M[0x43D6] = 0; M[V.FADE_OUT]++; M[V.STAGE_START]++; }
    }
    return tail();
  }
  if (!M[V.FADE_OUT]) {
    P.stage_start_flag();
    const rows = M[V.ROWS_WANTED];
    if (rows === 0) { M[V.ROWS] = 0; M[V.TOP_LINE] = 0xF3; M[V.TOP_BAND] = 0xD0; }
    else if (rows === 1) { M[V.MID_LINE] = 0xDD; M[V.MID_BAND] = 0x74; }
    else { M[V.MID_LINE] = 0xC5; M[V.MID_BAND] = 0x44; }
  }
  return tail();
};
P.stage_start_flag = () => { if (M[V.CLEARED]) M[V.SHIP_HIT] = 0; M[V.STAGE_START] = 0; };
P.jmp_1ce0 = () => { if (M[V.DRAW_BANNER]) return tail(); M[V.FADE_IN] = 1; P.set_speed_jumps(); return P.stage_bands_setup(); };
// the wave lists of stages 1-22 and 23-32: the page they are read from
P.set_speed_jumps = () => {
  let page = 0xB8;
  if (M[V.STAGE] >= 0x16) { if (M[V.STAGE] === 0x16) P.set_129a_if_129b(); page++; }
  for (const a of [0x3F85, 0x8089, 0x8152]) P.setWord(a, page << 8);
};
P.set_129a_if_129b = () => { if (M[V.CLEARED]) M[V.WAVE] = 1; };
P.stage_bands_setup = () => {
  M[V.FRAME_HOLD] = 1; M[0x11A9] = 0;
  P.sprites_from_template();
  const rows = M[V.ROWS_WANTED] || M[V.ROWS];
  M[V.TOP_LINE] = 0x7E; M[V.TOP_BAND] = 0xC8;
  if (!rows) { M[V.END_LINE] = 0xF3; M[V.END_BAND] = 0xD0; return P.stage_rows_next(); }
  M[V.MID_LINE] = 0x7E; M[V.MID_BAND] = 0xC8;
  const [line, band, low, end, last] = rows === 1 ? [0x47, 0x67, 0xE0, 0xDD, 0x74] : [0x45, 0x2A, 0xCB, 0xC5, 0x44];
  M[V.TOP_LINE] = line; M[V.TOP_BAND] = band; M[V.LOW_Y] = low; M[V.END_LINE] = end; M[V.END_BAND] = last;
  return P.jmp_19c2();
};
P.jmp_19c2 = () => { if (!M[V.TWO_PLAYERS] || M[V.KEEP_ROWS]) return P.stage_rows_next(); M[V.STAGE_START]++; return P.hazards_stage_setup(); };
P.stage_rows_next = () => { M[V.STAGE_START]++; return M[V.ROWS] === M[V.ROWS_WANTED] ? tail() : P.hazards_stage_setup(); };
P.death_restart_step = () => {
  const y = M[V.RESTART];
  if (y === 0) return P.hiscore_entry_step();
  if (y === 1) {
    P.wave_type1_count(); M[0x11A9] = 1; P.sprites_clear_xy(); P.ship_reset_position(); M[V.RESTART]++;
    if (M[V.ROWS_WANTED]) { M[V.TOP_RUNS] = 1; M[V.LOW_RUNS] = 1; M[V.ROWS_ENDING] = 0; }
  } else if (!M[V.FADE_IN]) { M[V.RESTART] = 0; M[V.KEEP_ROWS] = 0; P.clear_0f70(); }
  return tail();
};
P.wave_type1_count = () => { M[V.FADE_IN] = 1; M[0x90AE] = M[0xFA80 + M[V.STAGE]]; };
P.clear_0f70 = () => { P.fill(V.SHOTS, V.IN_FLIGHT, 0); return P.difficulty_set(); };
P.difficulty_set = () => {
  const from = 0xFA20 + 32 * Math.min(M[V.LOOPS], 2);
  for (let x = 0; x < 32; x++) M[0x9F00 + x] = M[from + x];
  M[0xB382] = 2; M[0xB383] = 0; M[0x117C] = 0;
};
P.ship_reset_position = () => {
  M[V.XHI] = 0; M[V.FRAME] = 0xA4; M[V.X] = 0x40; M[V.Y] = 0x5E; M[V.ANIM_AT] = 0x12; M[V.ANIM_FROM] = 0x12; M[V.MOVE_UP] = 0; M[V.MOVE_DOWN] = 0;
};

// ---- the ship hit
P.ship_death_step = () => {
  const y = M[V.SHIP_HIT];
  if (y === 0) return P.stage_clear_step();
  if (y === 1) {
    M[0x11AD] = 1; M[V.ANIM_FROM] = 0; M[V.ANIM_AT] = 2; M[V.PENDING] = 0x40; M[V.SHIP_HIT]++; M[V.LIVES]--;
    P.sfx_death(); P.attack_pattern_pick();
    M[V.WAVE_SAVED] = M[V.WAVE] - 1;
    return tail();
  }
  if (y === 2) {
    if (M[V.PENDING]) { M[V.PENDING]--; return tail(); }
    M[V.SHIP_HIT]++;
    if (!M[V.LIVES]) return P.game_over_hiscore_prep();
    if (M[V.TWO_PLAYERS] && M[V.OTHER_LIVES]) return P.next_player_turn();
    M[V.KEEP_ROWS] = 1; M[V.ROWS_WANTED] = M[V.ROWS];
    return P.turn_start();
  }
  M[V.SHIP_HIT] = 0; P.set_1288_12fa(0);
  return P.stage_restart(1);
};
P.set_1288_12fa = x => { M[V.SHOP] = x; M[V.SHOP_LAST] = x; };
P.attack_pattern_pick = () => {
  const at = M[P.word(0x3F85) + M[V.WAVE]] * 8;
  M[V.SAVED_GROUP] = M[0x08] = at & 255;
  return P.attack_pattern_hi(at >> 8);
};
P.attack_pattern_hi = hi => { M[V.SAVED_GROUP + 1] = M[0x09] = hi + 0xAB; M[V.GROUP_SIZE] = M[P.word(0x08) + 3] & 7; };
P.next_player_turn = () => {
  M[V.ROWS_WANTED] = M[0x1229];
  P.swap_players();
  M[V.ROWS] = M[0x1229]; M[V.KEEP_ROWS] = 0;
  return P.turn_start();
};
P.turn_start = () => {
  M[V.TIMER] = 0x80; M[V.TIMER_HI] = 1; M[V.DEATH] = 1; M[V.STAGE_START] = 1; M[V.RESTART] = 1;
  P.banner_player_setup();
  return tail();
};
P.stage_restart = x => {
  M[0x11AC] = x; M[V.NEXT_GROUP] = M[V.SAVED_GROUP]; M[V.NEXT_GROUP + 1] = M[V.SAVED_GROUP + 1]; M[V.WAVE] = M[V.WAVE_SAVED];
  P.enemies_clear();
  return P.wave_delay_set();
};
P.wave_delay_set = () => { M[V.WAVE_WAIT] = 0x30; return tail(); };
P.swap_players = () => {
  for (let y = 2; y; y--) { P.swap(0x107B + y, 0x9FB7 + y); P.swap(0x12F4 + y, 0x9FBE + y); P.swap(0x0F22 + y, 0x9FC8 + y); }
  P.swap(V.LIVES, V.OTHER_LIVES); P.swap(V.ROWS, 0x1229); P.swap(V.WAVE_SAVED, 0x9FC1);
  for (let y = 5; y; y--) P.swap(V.SCORE + y, 0x9FB9 + y);
  M[V.PLAYER] ^= 1;
  return P.swap_players_icons();
};
P.swap_players_icons = () => {
  for (let y = 7; y; y--) for (const [a, b] of [[0x0EFF, 0x9FC1], [0x0F2F, 0x1229], [0x0F36, 0x1230], [0x0F45, 0x9FCA], [0x0F1B, 0x9FD1], [0x0F25, 0x9FD9]]) P.swap(a + y, b + y);
  P.swap(V.GROUP_SIZE, 0x9FD9);
  return P.swap_players_b();
};
P.swap_players_b = () => { for (let y = 5; y; y--) P.swap(0x12F6 + y, 0x9FE4 + y); P.swap(V.LOOPS, V.LOOPS + 1); };

// ---- the stage cleared
P.stage_clear_step = () => {
  const y = M[V.CLEARED];
  if (y === 0) return P.orbiter_step();
  if (y === 1) { P.set_collisions_y(0); M[0x112B] = 0; return P.stage_advance(); }
  M[V.CLEARED] = 0; M[V.SHIP_HIT] = 0; P.enemies_clear_7();
  return tail();
};
P.set_collisions_y = y => { M[0x1117] = y; M[V.TOUCH] = y; };
P.stage_advance = () => { const y = M[V.STAGE] + 1 & 255; if (y === 0x20) return P.game_completed(); M[V.STAGE] = y; return P.next_stage_setup(); };
P.next_stage_setup = () => {
  M[V.ROWS_WANTED] = M[0xF900 + (M[V.STAGE] << 2 & 255)] & 3;
  M[V.DEATH] = 1; M[V.STAGE_START] = 1; M[V.RESTART] = 1; M[V.KEEP_ROWS] = 1; M[V.TIMER] = 0x80; M[V.TIMER_HI] = 1; M[V.CLEARED]++;
  P.stage_banner_setup();
  return tail();
};
P.game_completed = () => {
  M[V.TUNE] = 0x0D; M[V.STAGE] = 0xFF; M[V.WAVE] = 0xFF; M[V.DEATH] = 1; M[V.STAGE_START] = 1; M[V.KEEP_ROWS] = 0; M[V.TIMER] = 0x80; M[V.TIMER_HI] = 3;
  P.banner_from_fb70(); P.enemies_clear(); M[V.LOOPS]++;
  return tail();
};
P.enemies_clear_7 = () => { M[V.GROUP_SIZE] = 7; return P.enemies_clear(); };
P.enemies_clear = () => {
  M[V.FRAME_HOLD] = 0;
  for (const t of [V.ALIVE, V.DELAY, V.EXPLODING, V.DX, V.DY]) P.fill(t + 1, t + 7, 0);
  M[V.TO_COME] = 0; M[V.SPAWNER] = 0; M[V.ESCAPED] = 1;
  return P.waves_reset();
};
P.waves_reset = () => { M[V.GONE] = 7; M[V.NEED] = M[V.GROUP_SIZE]; M[V.WHOLE_WAVE] = 1; M[V.SHIP_HIT] = 0; return P.fire_rate_set(); };
P.fire_rate_set = () => { M[V.FIRE_RATE] = M[0x9F00 + (Math.min(M[V.STAGE], 15) >> 1)]; P.fill(V.FIRE_COUNT + 1, V.FIRE_COUNT + 7, 0); };
P.purchase_state_clear = () => { P.fill(V.BOUGHT, V.CHANGE, 0); P.fill(0x9FE5, 0x9FE9, 0); M[0x9FD9] = 7; };
P.purchase_reset = () => { M[V.GROUP_SIZE] = 7; M[0x9FD9] = 7; return P.purchase_state_clear(); };

// ---- the score
P.score_add_points = a => {
  if (a === 100) { M[V.PENDING + 4]++; return; }
  for (; a >= 10; a -= 10) M[V.PENDING + 5]++;
  M[V.PENDING + 6] += a;
};
P.score_add_pending = () => {
  for (let x = 5; x; x--) {
    let v = M[V.SCORE + x] + M[V.PENDING + 1 + x] & 255;
    for (; v >= 10; v -= 10) M[V.PENDING + x]++;
    M[V.SCORE + x] = v; M[V.PENDING + 1 + x] = 0;
  }
  return P.extra_life_check();
};
P.extra_life_check = () => {
  const at = 0x43F0 + M[V.PLAYER];
  if (M[at] !== M[V.SCORE + 2]) return;
  M[at] = (M[at] + 1) % 10; M[0x43F2]++;
  M[V.LIVES] = M[V.LIVES] + 1 === 10 ? 9 : M[V.LIVES] + 1;
  P.sfx_extra_life();
};

// ---- the hazard rows: seven sprites along the top and seven along the bottom, each hazard two
// sprites high, taken from a list as a sprite comes free
P.hazards_stage_setup = () => {
  const n = M[V.ROWS_WANTED], y = M[V.STAGE] << 2 & 255;
  if (!n) { M[V.ROWS_ENDING] = 1; return tail(); }
  M[V.ROWS] = n; M[V.TOP_RUNS] = 1; M[V.LOW_RUNS] = 1; M[V.ROWS_ENDING] = 0;
  M[V.ROW_COLOURS] = M[0xF901 + y] >> 4; M[V.ROW_COLOURS + 1] = M[0xF901 + y] & 15; M[V.ROW_COLOURS + 2] = M[0xF902 + y] & 15;
  M[V.TOP_AT] = 0;
  P.set_d4_from_f900(y); P.hazard_rows_clear();
  return tail();
};
P.set_d4_from_f900 = y => { M[V.ROW_SHAPES] = M[0xF900 + y] >> 2; return P.hazard_rows_config(y); };
P.hazard_rows_config = y => { M[V.LOW_AT] = M[0xF902 + y] >> 4; for (const a of [V.ROW_PAGE, 0x20EF, 0x2107, 0x212F]) M[a] = M[0xF903 + y]; };
P.hazard_rows_clear = () => { for (const t of [V.TOP_X, V.LOW_X, V.TOP_ON, V.LOW_ON]) P.fill(t + 1, t + 7, 0); M[V.TOP_HI] = 0; M[V.LOW_HI] = 0; };
P.hazard_rows_step = () => {
  M[0x1037] = M[0x1037] + 1 & 7;
  if (M[0x1037]) return exit();
  // no new hazards while a stage's banner has long enough to run
  if ((M[V.CLEARED] || !M[V.KEEP_ROWS]) && M[V.STAGE_START] === 2 && !M[V.ROWS_ENDING] && M[V.TIMER] >= 0x68 && M[V.TIMER_HI]) return exit();
  return P.hazard_rows_spawn();
};
P.hazard_rows_spawn = () => {
  const free = on => { let x = 7; while (x && M[on + x]) x--; return x; };
  // one row's next hazard: true when it could not be placed, or the list has come to its end
  const spawn = (on, at, page, upper) => {
    const x = free(on);
    if (!x) return true;
    const n = M[(M[page] << 8) + M[at]];
    if (!n) return true;
    if (upper) { P.top_slot_anim_start(M[0xD000 + n], x, n); M[V.TOP_HI] |= M[0x1088 + x]; } else { P.bottom_slot_anim_start(M[0xD100 + n], x, n); M[V.LOW_HI] |= M[0x1088 + x]; }
    M[on + x] = 1;
    M[(upper ? V.TOP_X : V.LOW_X) + x] = 0x4F;
    if (upper) P.top_slot_anim_start_b(M[0xD100 + n], x, n); else P.bottom_slot_anim_start_b(M[0xD000 + n], x, n);
    return !M[(M[page + 0x28] << 8) + (M[at] + 1 & 255)];
  };
  if (M[V.TOP_RUNS]) { M[V.TOP_AT]++; if (spawn(V.TOP_ON, V.TOP_AT, V.ROW_PAGE, true) && M[V.ROWS_ENDING]) M[V.TOP_RUNS]--; }
  if (M[V.LOW_RUNS]) { M[V.LOW_AT]++; if (spawn(V.LOW_ON, V.LOW_AT, 0x2107, false) && M[V.ROWS_ENDING]) M[V.LOW_RUNS]--; }
  return exit();
};
// a hazard's frames: a list of steps in the tables at $D200, $FF going back to its start. The top
// row's sprites number their frames from $30 or $4A, the bottom row's from the stage's ROW_SHAPES;
// frame $9B is the empty one
const topFrame = a => { if (a >= 0x0F) { a = a + 0x30 & 255; if (a !== 0x9B) a = a + 0x19 + (a > 0x9B ? 1 : 0) & 255; } return a; };
const lowFrame = a => { a = a + 0x30 & 255; return a === 0x9B ? a : a + M[V.ROW_SHAPES] + (a > 0x9B ? 1 : 0) & 255; };
// from stage page $D5 on a hazard keeps still: its place in the list is its frame
const still = a => (a === 0x9B ? a : a - M[V.ROW_SHAPES] - 0x30 - (a < M[V.ROW_SHAPES] ? 1 : 0) & 255);
const moving = () => M[V.ROW_PAGE] < 0xD5;
const start = (pos, from, frames, fMoving, fStill) => (a, x, y) => {
  M[pos + x] = a; M[from + x] = a;
  if (moving()) { M[V.POS_HI] = y; M[frames + x] = fMoving(M[0xD200 + a]); M[pos + x] = a + 1; } else M[frames + x] = fStill(a);
};
P.top_slot_anim_start = start(0x9F86, 0x9FA2, 0xBE, topFrame, still);
P.top_slot_anim_start_b = start(0x9F7F, 0x9F9B, 0xB7, topFrame, still);
P.bottom_slot_anim_start = start(0x9F94, 0x9FB0, 0xCC, lowFrame, a => a);
P.bottom_slot_anim_start_b = start(0x9F8D, 0x9FA9, 0xC5, lowFrame, a => a);
P.wave_tail_9480 = () => { if (M[V.STAGE_START] === 1 || M[V.RESTART] !== 1) return P.hazard_frames_step(); };
P.hazard_frames_step = () => {
  const y = M[0x43C7] = M[0x43C7] + 1 & 3;
  if (y & 1) {
    if (!M[V.PLAYING]) return;
    return M[0x43F2] ? P.lives_blink() : P.enemy_ai_step();
  }
  return y ? P.hazard_frames_top() : P.hazard_frames_bottom();
};
const frames = (pos, from, to, f) => {
  for (let x = 14; x; x--) {
    let at = M[pos + x], a = M[0xD200 + at];
    if (a === 0xFF) { at = M[from + x]; a = M[0xD200 + at]; }
    M[to + x] = f(a); M[pos + x] = at + 1;
  }
};
P.hazard_frames_top = () => { if (moving()) return frames(0x9F7F, 0x9F9B, 0xB7, topFrame); for (let x = 14; x; x--) M[0xB7 + x] = still(M[0x9F7F + x]); };
P.hazard_frames_bottom = () => { if (moving()) return frames(0x9F8D, 0x9FA9, 0xC5, lowFrame); for (let x = 14; x; x--) M[0xC5 + x] = M[0x9F8D + x]; };
};
})(typeof window !== 'undefined' ? window : globalThis);
