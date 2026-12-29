// What the players pick up and use: keys, food, potions and their magic, the special powers, poison,
// transporters, exits; the scores; and hand-to-hand fights with generators.
(function (root) {
'use strict';
(root.GauntletGroups = root.GauntletGroups || {}).items = function (P) {
const { M, R, W } = P, N = root.GauntletNames, IO = P.io;
const cp = a => ({ cp: a });

const touched = p => R(0xC0 + 2 * p) | R(0xC1 + 2 * p) << 8;   // the tile each player pushes into
P.pickups = function* () {
  for (let p = 1; p >= 0; p--) {
    M[N.player_cur] = p;
    if (!R(N.player_state + p)) continue;
    const t = R(touched(p));
    if (t === 0) continue;
    M[N.tile_touched] = t;
    if (t >= 0x20 && t < 0x2F) P.fight_generator(p, t);
    else if (t === 0x30) P.teleport_try(p);
    else if (t === 0x36) P.exit_enter(p);
    else { W(touched(p), 0); yield* P.pickup_take(p, t); }
  }
  M[N.player_cur] = 0xFF;
};
const TAKES = ['door_unlock', 'door_unlock', 'chest_take', 'food_eat', 'food_eat', 'potion_take', 'potion_take', 'amulet_take',
  'power_armour', 'power_carry', 'power_magic', 'power_shot', 'power_speed', 'power_fight', 'key_take'];
P.pickup_take = function* (p, t) {
  const hi = R(0xC1 + 2 * p), lo = R(0xC0 + 2 * p);
  R(0xC0 + 2 * p);                                 // the game reads it a second time
  P.cell_blank(lo | hi << 8);
  if (t === 0x2F) { P.trap_set(); return; }
  if (t === 0x31) { yield* P.poison_eaten(p); return; }
  P.sfx_start(M[N.pickup_sounds + t - 0x11]);
  const take = TAKES[t - 0x11];
  if (take.startsWith('power_')) yield* P.special_power(p, 1 << (t - 0x19)); else P[take](p);
};

P.exit_enter = p => {
  const state = R(N.player_state + p);
  if (state & 0x80) return;
  W(N.player_state + p, state | 0x80);
  M[N.escaped + p] = M[N.treasure_time];
  M[N.freeze_p1 + p] = 15;
  W(N.exit_count + p, 0x30);
  W(N.mask_dummy_1 + p, 0);
  P.sfx_start(6);
};
const icon = (at, glyph, colour) => { M[0x4324 + at] = glyph; IO.colourWrite(0x324 + at, colour); };
P.door_unlock = p => {
  const lo = R(0xC0 + 2 * p), hi = R(0xC1 + 2 * p);
  for (const x of [0, 2]) { M[N.door_pos + x] = lo; M[N.door_pos_hi + x] = hi; }
  M[N.door_state] = 0x89; M[N.door_state_p2] = 0x8B;
  M[N.keys_held + p]--;
  M[0x439C + (M[N.keys_held + p] + M[N.panel_misc + p] & 255)] = 0;
  P.score_100(p);
};
P.key_take = p => {
  icon(0x78 + (M[N.keys_held + p] + M[N.panel_misc + p] & 255), 3, 7);
  M[N.keys_held + p]++;
  P.score_100(p);
};
P.potion_take = p => {
  icon(0x78 + (M[N.panel_potion_end + p] - M[N.potions_held + p] & 255), 4, 3);
  M[N.potions_held + p]++;
  P.score_100(p);
};
P.potion_drop = p => {
  M[N.potions_held + p]--;
  M[0x439C + (M[N.panel_potion_end + p] - M[N.potions_held + p] & 255)] = 0;
};
P.food_eat = p => { W(N.health_hi + p, P.addBCD(R(N.health_hi + p), 1, 0)); P.score_100(p); };
P.chest_take = p => { M[N.treasures_got + p]++; if (M[N.level_file] < 0x76) P.score_100(p); };
P.amulet_take = p => { W(N.amulet_time + p, 0xFF); W(N.player_state + p, 3); P.score_100(p); };
// While the amulet lasts the hero flickers, one pass on and one off
P.amulet_flash = () => {
  for (let p = 1; p >= 0; p--) {
    if (R(N.player_state + p) & 0x40) { W(N.sprites_on, M[N.bits_table_hi + p] & R(N.sprites_on)); continue; }
    if (!R(N.amulet_time + p)) continue;
    if (P.dec(N.amulet_time + p)) { W(N.sprites_on, M[N.bits_table + p] ^ R(N.sprites_on)); continue; }
    W(N.sprites_on, M[N.bits_table + p] | R(N.sprites_on));
    W(N.player_state + p, 1);
  }
};

// ---- the scores, three bytes of two digits a player. Each adder returns what the game's leaves in
// the accumulator, which shot_tile goes on to use
P.score_100 = p => {
  M[N.score_mid + p] = P.addBCD(M[N.score_mid + p], 1, 0);
  M[N.score_hi + p] = P.addBCD(M[N.score_hi + p], 0, P.carry);
  P.inc(N.panel_dirty);
};
const score = (p, points) => {
  let v = 0;
  for (const [a, n] of [[N.score_lo, points], [N.score_mid, 0], [N.score_hi, 0]]) {
    v = M[a + p] = P.addBCD(M[a + p], n, n ? 0 : P.carry);
    if (!P.carry) break;
  }
  return v;
};
P.score = score;
P.shot_score = s => { if (s >= 2) score(s - 2, 5); P.inc(N.panel_dirty); };
P.score_generator = (s, a = 0) => { P.carry = 0; const v = s >= 2 ? score(s - 2, 0x10) : a; P.inc(N.panel_dirty); return v; };
P.fight_score = p => { score(p, 0x25); P.inc(N.panel_dirty); };

// ---- a hero pushing at a generator: one blow every fourth pass
P.fight_generator = (p, t) => {
  M[N.fight_rate + 2 * p]--;
  if (M[N.fight_rate + 2 * p]) return;
  M[N.fight_rate + 2 * p] = 4;
  const a = touched(p);
  let left = (R(a) - M[N.fight_power + p]) & 255;
  W(touched(p), left);
  if (left < M[N.gen_thresholds + t - 0x20]) { left = 0; W(touched(p), 0); }
  P.tile_draw(left, touched(p));
  P.score_generator(p + 2);
};

// ---- magic. A potion's blast is under way while blast_owner is set: generators_run and monsters_run
// deal it out
P.magic_keys = () => {
  if (R(N.magic_debounce)) return;
  let s = R(N.player_state);
  if (s && !(s & 0x80) && !(R(N.keys_state) & 0x10) && R(N.keys_row6) & 0x10) P.magic_use(0);
  s = R(N.player2_state);
  if (s && !(s & 0x80) && (R(N.keys_row0) & 0x78) !== 0x78 && (R(N.keys_row1) & 0x18) === 0x18) P.magic_use(1);
};
P.magic_use = p => {
  if (M[N.blast_owner]) return;
  if (!M[N.potions_held + p]) { P.sfx_start(0x0D); return; }
  M[N.blast_owner] = p + 3;
  P.potion_drop(p);
  W(N.magic_debounce, 2);
  P.sfx_start(5);
};
P.potion_shot = a => {                             // a is the tile, or what a score left behind
  if (a !== 0x16 && (a < 0x18 || a >= 0x1F)) return;
  M[N.blast_owner] = 1;
  P.sfx_start(5);
};
P.magic_generator = (a, kind, owner) => {
  const left = (R(a) - M[N.magic_vs_generators + owner]) & 255;
  W(a, left);
  if (left >= M[N.gen_thresholds + kind]) {
    P.tile_draw(left, a);
    P.carry = 0;
    if (owner >= 2) P.score_generator(owner);
    return;
  }
  P.score_generator(owner);
  W(a, 0);
  P.cell_blank(a);
  P.carry = 0;
};

// ---- the six special powers
P.special_power = function* (p, bit) {
  if (bit & M[N.player_powers + p]) {              // had already: it is a potion like any other
    if ((M[N.keys_held + p] + M[N.potions_held + p] & 255) < M[N.carry_limit + p]) P.potion_take(p);
    return;
  }
  M[N.player_powers + p] |= bit;
  P.power_apply(p, bit);
  yield* P.power_message(p);
};
P.power_apply = (p, bit) => {
  const h = M[N.player_hero + p], at = M[N.panel_misc + p], i = 31 - Math.clz32(bit);
  M[N.power_index] = i;
  [() => {
    [N.damage_taken, N.damage_taken_2, N.damage_taken_3, N.damage_taken_4, N.damage_taken_5, N.damage_taken_6]
      .forEach((a, k) => { M[a + p] = M[N.armoured_damage + 4 * k + h]; });
    icon(at, 8, 7);
  }, () => { M[N.carry_limit + p] = 15; icon(1 + at, 7, 4); },
  () => { M[N.magic_value_2 + p] = M[N.magic_power_hi + h]; M[N.magic_value + p] = M[N.magic_tables + h]; icon(2 + at, 10, 5); },
  () => { M[N.shot_power + p] = M[N.power_tables + h]; M[N.shot_damage_base + p] = M[N.power_shot_lo + h]; icon(13 + at, 9, 7); },
  () => { M[N.shot_speed_base + p] = 8; icon(14 + at, 6, 1); },
  () => { M[N.fight_power + p] = M[N.power_fight_hi + h]; M[N.fight_damage_base + p] = M[N.power_fight_lo + h]; icon(15 + at, 5, 3); }][i]();
};
P.power_message = function* (p) {
  const i = N.power_names + 2 * M[N.power_index];
  yield* P.text_screen();
  P.text_row(0);
  P.print_hero_name(p);
  P.text_next_row();
  P.print_centred(N.str_now_has);
  P.text_next_row();
  P.print_centred(M[i] | M[i + 1] << 8);
  P.sfx_start(0x10);
  yield* P.wait_64_frames();
  P.maze_restore();
};
const RESETS = [(p, h) => {
  [N.damage_taken, N.damage_taken_2, N.damage_taken_3, N.damage_taken_4, N.damage_taken_5, N.damage_taken_6]
    .forEach((a, k) => { M[a + p] = M[N.base_damage + 4 * k + h]; });
}, p => { M[N.carry_limit + p] = 10; },
(p, h) => { M[N.magic_value_2 + p] = M[N.magic_base_hi + h]; M[N.magic_value + p] = M[N.magic_base_lo + h]; },
(p, h) => { M[N.shot_power + p] = M[N.base_shot_hi + h]; M[N.shot_damage_base + p] = M[N.base_shot_lo + h]; },
p => { M[N.shot_speed_base + p] = 0; },
(p, h) => { M[N.fight_power + p] = M[N.base_fight_hi + h]; M[N.fight_damage_base + p] = M[N.base_fight_lo + h]; }];
P.power_reset = (p, i) => RESETS[i](p, M[N.player_hero + p]);
P.player_powers_reset = p => {
  for (let i = 0; i < 6; i++) P.power_reset(p, i);
  W(N.dead_p1 + p, 0);
  M[N.keys_held + p] = M[N.potions_held + p] = M[N.player_powers + p] = 0;
};

// ---- poison
P.poison_eaten = function* (p) {
  yield* P.text_screen();
  P.text_row(0);
  P.print_centred(P.hero_name(p));
  P.text_next_row();
  P.print_centred(N.str_poisoned);
  P.text_next_row();
  P.print_centred(N.str_poisoned_food);
  P.poison(0);                                     // printing leaves X at 0: player one, whoever ate it
  P.sfx_start(0x10);
  yield* P.wait_64_frames();
  P.maze_restore();
};
P.poison = p => {
  if (!M[N.player_powers + p]) {
    if (M[N.potions_held + p]) P.potion_drop(p);
    P.poison_health(p);
    return;
  }
  let i;
  do i = M[N.poison_pick + (P.random() & 7)]; while (!(M[N.power_bits + i] & M[N.player_powers + p]));
  M[N.player_powers + p] &= M[N.clear_masks + i];
  P.power_reset(p, i);
  M[0x4324 + M[N.power_icon_cols + i] + M[N.panel_misc + p]] = 0;
};
// A hundred off in plain binary, though the byte holds two decimal digits
P.poison_health = p => { P.dec(N.health_hi + p); P.inc(N.panel_dirty); };

// ---- the transporters on screen, listed by generators_run
P.teleport_add = () => {
  const i = M[N.teleport_count]++;
  M[N.teleport_x + i] = 4 * M[N.tile_cur_x] & 0x7F;
  M[N.teleport_y + i] = 4 * M[N.tile_cur_y] & 0x7F;
};
P.teleport_try = p => { if (R(N.player_state + p) && R(N.player_moved + p)) P.teleport_use(p); };
// The point one tile ahead of the stick is the aim: the second nearest transporter to it is the one
P.teleport_use = p => {
  const way = R(N.stick_p1 + p) & 15;
  if (way === R(N.stick_p1 + p) || M[N.facing_of_dir + way] & 1) return;
  const x = M[N.teleport_aim_x] = ((R(N.player_world_x + p) & 0xF8) + M[N.dir_dx + way] & 255) >> 1;
  const y = M[N.teleport_aim_y] = ((R(N.player_world_y + p) & 0xF8) + M[N.dir_dy + way] & 255) >> 1;
  M[N.teleport_dist] = 0xFF;
  const n = M[N.teleport_count];
  if (n < 2) return;
  const off = (a, b) => { const d = P.wrap_delta(a - b & 255); return d >= 0x80 ? 256 - d : d; };
  for (let i = n; i >= 0; i--) M[N.teleport_dist + i] = off(x, M[N.teleport_x + i]) + off(y, M[N.teleport_y + i]);
  P.teleport_sort(p, n);
  P.teleport_place(p, n);
};
P.teleport_sort = (p, n) => {
  const D = N.teleport_dist, swap = a => { const v = M[a]; M[a] = M[a + 1]; M[a + 1] = v; };
  do {
    M[N.sort_swapped] = 0;
    for (let i = n - 2; i >= 0; i--) {
      if (M[D + i] < M[D + i + 1]) continue;
      if (M[D + i] === M[D + i + 1]) { if (!(R(N.health_lo + p) & 1)) continue; } else M[N.sort_swapped] = 1;
      swap(D + i); swap(N.teleport_x + i); swap(N.teleport_y + i);
    }
  } while (M[N.sort_swapped]);
};
P.teleport_place = (p, n) => {
  for (let i = 1; i === 1 || i < n; i++) {
    if (!M[N.teleport_dist + i]) continue;
    let d = M[N.facing_of_dir + (R(N.stick_p1 + p) & 15)];
    for (M[N.level_exits] = 7; ; d = d + 1 & 7) {
      const [tile, a] = P.teleport_free(d, i);
      if (tile === 0) {
        const s = M[N.facing_stick + d];
        const x = 2 * M[N.teleport_x + i] + M[N.dir_dx + s] & 255, y = 2 * M[N.teleport_y + i] + M[N.dir_dy + s] & 255;
        P.cell_clear(P.cell_addr(R(N.player_world_x + p), R(N.player_world_y + p)));
        W(N.player_world_y + p, y); W(N.player_world_x + p, x);
        W(0xC0 + 2 * p, a & 255); W(0xC1 + 2 * p, a >> 8);
        P.sfx_start(0x0B);
        return;
      }
      M[N.level_exits]--;
      if (M[N.level_exits] & 0x80) break;
    }
  }
};
// The tile beside transporter i in direction d, $FF when it is off the screen
P.teleport_free = (d, i) => {
  const col = (M[N.teleport_x + i] >> 2) + M[N.gen_dx + d] & 31, row = (M[N.teleport_y + i] >> 2) + M[N.gen_dy + d] & 31;
  const x = M[N.teleport_cell_x] = P.wrap_delta(4 * col - (2 * R(N.map_x) & 255) & 255);
  if (x < 2 || x >= 0x40) return [0xFF, 0];
  const y = M[N.teleport_cell_y] = P.wrap_delta(4 * row - (2 * R(N.map_y) & 255) & 255);
  if (y < 2 || y >= 0x28) return [0xFF, 0];
  const a = 0x0C00 + 32 * row + col;
  return [R(a), a];
};
};
})(typeof window !== 'undefined' ? window : globalThis);
