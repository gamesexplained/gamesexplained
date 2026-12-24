// The shots: the players', the demons' fireballs and the lobbers' rocks, and what each hits.
(function (root) {
'use strict';
(root.GauntletGroups = root.GauntletGroups || {}).shots = function (P) {
const { M, R, W } = P, N = root.GauntletNames;

P.shots_fire = () => { P.shot_fire(1); P.shot_fire(0); };
P.shot_fire = p => {
  const s = p + 2;
  if (R(N.shot_type + s)) return;
  const state = R(N.player_state + p);             // $911E,x with x the slot, 2 or 3
  if (state === 0 || state >= 4) return;
  const stick = R(N.stick_p1 + p);
  if (stick >= 0x10) return;
  let d = M[N.facing_of_dir + stick];
  if (d & 0x80) d = R(N.player_facing + p);        // the stick centred: the way the hero faces
  M[N.shot_dir + s] = d;
  W(N.sprite_ptrs + s, d | M[N.shot_shapes + s]);
  W(N.shot_x + s, R(N.player_world_x + p));
  W(N.shot_y + s, R(N.player_world_y + p));
  W(N.shot_type + s, M[N.player_hero + p] + 1);
  P.shot_sprite(s);
  P.sfx_start(4);
  M[N.idle_count] = M[N.idle_reload + M[N.idle_stage]];
};
P.shot_clear = s => { for (const a of [N.shot_type, N.sprite_x, N.sprite_x_high, N.sprite_y]) W(a + s, 0); };
P.shot_sprite = s => {
  const x = R(N.shot_x + s) - R(N.scroll_x_units) & 255;
  if (!(x & 0x80)) {
    W(N.sprite_x + s, 2 * x + 0x38);
    W(N.sprite_x_high + s, 2 * x + 0x38 >> 8);
    const y = R(N.shot_y + s) - R(N.scroll_y_units) & 255;
    if (y < 0x50) { W(N.sprite_y + s, 2 * y + 0x37); return; }
  }
  P.shot_clear(s);
};

P.shots_hit_tiles = () => {
  for (let s = 3; s >= 0; s--) {
    const type = R(N.shot_type + s);
    if (type === 0 || type === 6) continue;
    const y = R(N.shot_y + s) >> 2, x = R(N.shot_x + s) >> 2;
    M[N.shot_cell_y + s] = y; M[N.shot_cell_x + s] = x;
    const a = 0x0C00 + ((y >> 1) << 5) + (x >> 1);
    P.shot_tile(s, a, R(a) & 0x7F);
  }
};
// What the shot does to tile t: flies over it, stops, or takes it away with it
P.shot_tile = (s, a, t) => {
  const flies = t === 0 || t === 0x18 || t === 0x1F || t === 0x2F || t === 0x30 || t >= 0x36;
  if (flies) return;
  const gone = v => { P.potion_shot(v); W(a, 0); P.cell_blank(a); P.shot_clear(s); };
  const stays = v => { P.tile_draw(v, a); if (s >= 2) P.score_generator(s); P.shot_clear(s); };
  if (t >= 0x33) {                                 // a crumbling wall, a stage a hit
    W(a, t + 1);
    if (t + 1 === 0x36) gone(0x36); else stays(t + 1);
  } else if (t >= 0x20 && t < 0x2F) {
    const left = R(a) - M[N.shot_power_gen + s] & 255;
    W(a, left);
    // a generator destroyed goes on as a potion would, and potion_shot looks at what the score
    // left in the accumulator: a score byte of 16, 18 or 19 sets off a blast
    if (left < M[N.gen_thresholds + t - 0x20]) gone(P.score_generator(s, left)); else stays(left);
  } else if (t === 0x14 || t === 0x16 || t === 0x31 || (t > 0x18 && t < 0x1F)) gone(t);
  else P.shot_clear(s);
};

// ---- monsters hit. True when the monster is gone and the last one is in its place
P.shots_hit_monsters = () => {
  if (M[N.monster_count] === 0xFF) return;
  for (let i = 0; ;) {
    if (!P.shot_hits_monster(i)) i++;
    if (M[N.monster_count] === 0xFF || i > M[N.monster_count]) return;
  }
};
P.shot_hits_monster = i => {
  if (M[0x0640 + i] & 8) return false;             // a sorcerer unseen
  const y = M[N.monster_cell_y] = M[0x04C0 + i] >> 1, x = M[N.monster_cell_x] = M[0x0400 + i] >> 1;
  const near = (a, b) => (a - b + 1 & 255) < 3;
  let s = 3;
  for (; s >= 0; s--) {
    if (i === M[N.shot_owner + s]) continue;
    const type = R(N.shot_type + s);
    if (type === 0 || (type === 6 && R(N.rock_steps + s))) continue;
    if (near(M[N.shot_cell_x + s], x) && near(M[N.shot_cell_y + s], y)) break;
  }
  if (s < 0) return false;
  P.shot_clear(s);
  const strength = M[0x0580 + i];
  if (strength >= 0xC0) {                          // Death: a point, and the next of its prices
    if (s >= 2) { P.score(s - 2, 1); P.death_points(); }
    return false;
  }
  const left = strength - M[N.shot_damage + s];
  if (left >= 0) M[0x0580 + i] = left;
  P.shot_score(s);
  if (left >= 0) return false;
  M[N.cell_pos_x] = M[0x0400 + i]; M[N.cell_pos_y] = M[0x04C0 + i];
  P.monster_unplot(P.cell_ptrs());
  P.monster_take_last(i);
  return true;
};
P.death_points = () => { M[N.death_score] = M[N.death_scores + (M[N.death_index] & 7)]; M[N.death_index]++; };

// ---- players hit
P.shots_hit_players = () => {
  for (let p = 1; p >= 0; p--) for (let s = 3; s >= 0; s--) {
    if (!R(N.shot_type + s) || s === p + 2) continue;
    if ((R(N.shot_x + s) & 0xF8) !== (R(N.player_world_x + p) & 0xF8)) continue;
    if ((R(N.shot_y + s) & 0xF8) !== (R(N.player_world_y + p) & 0xF8)) continue;
    P.shot_hits_player(s, p);
    P.shot_clear(s);
  }
};
P.lose_health = (p, n) => {                        // true when it runs out
  W(N.health_lo + p, P.subBCD(R(N.health_lo + p), n, 1));
  if (P.carry) return false;
  W(N.health_hi + p, P.subBCD(R(N.health_hi + p), 0, 0));
  return !P.carry;
};
P.shot_hits_player = (s, p) => {
  const type = R(N.shot_type + s);
  let harm = type === 5 ? 0x10 : 3;
  if (type !== 5 && type !== 6) {                  // the other player's
    if (M[N.level_flags] & 2) W(N.exit_wait_p1 + p, 5);
    if (!(M[N.level_flags] & 1)) return;
    harm = M[N.shot_damage + s] >> 2;
  }
  W(N.health_lo + p, P.subBCD(R(N.health_lo + p), harm, 1));
  W(N.health_hi + p, P.subBCD(R(N.health_hi + p), 0, P.carry));
  if (!P.carry) P.inc(N.dead_p1 + p);
  P.inc(N.panel_dirty);
  P.sfx_start(8);
};

// ---- the monsters' own shots, in slots 1 and 0
P.fireball_fire = i => {
  const s = R(N.shot_type_1) === 0 ? 1 : R(N.shot_type) === 0 ? 0 : -1;
  if (s < 0) return;
  W(N.shot_type + s, 5);
  M[0x0640 + i] |= 0x20;
  M[N.shot_owner + s] = i;
  M[N.shot_colours + s] = 7;
  const d = M[N.shot_dir + s] = M[0x0580 + i] & 7;
  W(N.sprite_ptrs + s, d | 0xB8);
  W(N.shot_x + s, 2 * M[0x0400 + i]);
  W(N.shot_y + s, 2 * M[0x04C0 + i]);
};
P.rock_throw = (i, p) => {
  if (P.timer(4) & 7) return;
  const s = P.rock_path(p);
  if (s < 0) return;
  W(N.shot_y + s, 2 * M[0x04C0 + i]);
  W(N.shot_x + s, 2 * M[0x0400 + i]);
  M[0x0640 + i] |= 0x20;
  M[N.shot_owner + s] = i;
  M[N.shot_colours + s] = 7;
  W(N.sprite_ptrs + s, 0xAD);
  W(N.shot_type + s, 6);
  P.sfx_start(0x0C);
};
// The rock's flight to player p: a step along each axis and the number of them. Returns the slot,
// or -1 with both in use or the player too far
P.rock_path = p => {
  const dx = M[N.target_dx + p], dy = M[N.target_dy + p], size = v => (v & 0x80 ? 256 - v : v) >> 1;
  M[N.rock_work] = dx; M[N.rock_dy] = dy;
  const hx = M[N.rock_dx_half] = size(dx), hy = M[N.rock_dy_half] = size(dy), swapped = hx < hy;
  M[N.rock_swapped] = swapped ? 1 : 0;
  const long = M[N.rock_long] = 2 * Math.max(hx, hy), short = M[N.rock_short] = 2 * Math.min(hx, hy);
  const s = R(N.shot_type_1) === 0 ? 1 : R(N.shot_type) === 0 ? 0 : -1;
  if (s < 0) return -1;
  const each = ((long - 1 & 255) >> 4) + 1;
  if (each >= 8) return -1;
  const steps = Math.min(15, Math.floor(((each >> 1) + long) / each)), half = steps >> 1;
  const other = Math.floor((half + short) / steps);
  W(N.rock_steps + s, steps);
  M[N.rock_half + s] = half;
  const [x, y] = swapped ? [other, each] : [each, other];
  M[N.rock_step_x + s] = dx & 0x80 ? -2 * x : 2 * x;
  M[N.rock_step_y + s] = dy & 0x80 ? -2 * y : 2 * y;
  return s;
};
};
})(typeof window !== 'undefined' ? window : globalThis);
