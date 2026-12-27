// The monsters: up to 192 in a table (X at $0400, Y at $04C0, kind, level and facing at $0580, flags
// at $0640, Death's touches at $0700), drawn as characters into the maze's maps. A kind byte is the
// monster's strength too.
(function (root) {
'use strict';
(root.GauntletGroups = root.GauntletGroups || {}).monsters = function (P) {
const { M, R, W } = P, N = root.GauntletNames, IO = P.io;
const X = 0x0400, Y = 0x04C0, KIND = 0x0580, FLAGS = 0x0640, DRAIN = 0x0700;
const GHOST = 0, DEMON = 0x10, LOBBER = 0x18, SORCERER = 0x20, DEATH = 0x28;
const kindOf = i => M[KIND + i] & 0x38;
const wrap = (c, dx, dy) => 0x3000 | (c + 64 * dy & 0xFC0) | (c + dx & 0x3F);

// ---- where a monster stands: its cell in the character map, from cell_pos_x and cell_pos_y. At the
// maze's right and bottom edges its cells wrap to the other side
P.cell_ptrs = () => 0x3000 | (M[N.cell_pos_y] >> 1 & 0x3F) << 6 | M[N.cell_pos_x] >> 1 & 0x3F;
const atEdge = () => M[N.cell_pos_x] > 0x7D || M[N.cell_pos_y] > 0x7D;
const cells = c => (atEdge() ? [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => wrap(c, x, y)) : [c, c + 1, c + 0x40, c + 0x41]);
const allEmpty = list => { let v = 0; for (const a of list) v |= R(a); return (v | M[N.attack_flag]) === 0; };
P.cells_empty = c => allEmpty([c, c + 1, c + 0x40, c + 0x41]);
P.monster_cells_free = c => allEmpty(cells(c));
P.monster_unplot = c => { for (const a of cells(c)) W(a, 0); };
P.monster_tile_ptr = i => { M[0xFB] = M[0xFD] = 4 * (M[KIND + i] & 0x3F | 0x40); };
const pointer = z => M[z] | M[z + 1] << 8;
P.monster_draw = c => {
  if (!atEdge()) { P.tile_plot(c); return; }
  const from = pointer(0xFB);
  cells(c).forEach((a, k) => W(a, M[from + k]));
};
// Its colours, all four or one for all. Both look for the right edge alone, so at the bottom edge the
// lower two are written past the colour map's end, over the character map's first row; and at the
// right edge one row in four puts its lower two in the character map, where the pointer is put right
// as if it were that map's
const colourCells = c => {
  const low = c & 0xC0 ^ 0xC0 ? 0x2FFF : 0x3FFF;
  return [wrap(c, 0, 0) & 0x2FFF, wrap(c, 1, 0) & 0x2FFF, wrap(c, 0, 1) & low, wrap(c, 1, 1) & low];
};
P.monster_colour_wrapped = c => {
  if (M[N.cell_pos_x] <= 0x7D) { P.colour_plot(c); return; }
  const from = pointer(0xFD);
  colourCells(c).forEach((a, k) => W(a, M[from + k]));
};
P.monster_colour = c => {
  const from = pointer(0xFD);
  if (M[N.cell_pos_x] > 0x7D) for (const a of colourCells(c)) W(a, M[from + 3]);
  else for (const o of [0, 1, 0x41, 0x40]) W((c & 0x2FFF) + o, M[from]);
};
P.sorcerer_hide = c => { for (const o of [0, 1, 0x40, 0x41]) W(c + o, 0x5B); };

P.monsters_draw_all = () => {
  M[0xFC] = 0xF5; M[0xFE] = 0xF7;
  for (let i = M[N.monster_count]; i !== 0xFF; i = i - 1 & 255) {
    M[N.cell_pos_x] = M[X + i]; M[N.cell_pos_y] = M[Y + i];
    P.monster_tile_ptr(i);
    const c = P.cell_ptrs();
    P.monster_colour_wrapped(c);
    P.monster_draw(c);
  }
};
// The last monster takes the place of i, all but its count of touches
P.monster_take_last = i => {
  const last = M[N.monster_count];
  for (const t of [X, Y, KIND, FLAGS]) M[t + i] = M[t + last];
  M[N.monster_count]--;
};
P.deaths_first = () => {
  const n = M[N.monster_count];
  if (n === 0xFF) return;
  let front = 0;
  for (let i = 0; i <= n; i++) {
    if (kindOf(i) !== DEATH) continue;
    M[DRAIN + front] = 50;
    for (const t of [X, Y, KIND, FLAGS]) { const v = M[t + front]; M[t + front] = M[t + i]; M[t + i] = v; }
    front++;
  }
};

// ---- the generators on screen, every eighth pass
P.generators_run = () => {
  if (!M[N.blast_owner]) {
    if (!(R(N.player_state) | R(N.player2_state)) || M[N.pass_count] & 7) return;
  }
  M[N.teleport_count] = 0;
  M[N.attack_flag] = 0;
  if (M[N.monster_count] >= 0xC0 && M[N.monster_count] !== 0xFF) return;
  M[N.tile_cur_y] = R(N.map_y) >> 1;
  for (let rows = 0; rows < 10; rows++, M[N.tile_cur_y]++) {
    M[N.tile_cur_x] = R(N.map_x) >> 1;
    for (let cols = 0; cols < 16; cols++, M[N.tile_cur_x]++) {
      const a = 0x0C00 + 32 * (M[N.tile_cur_y] & 31) + (M[N.tile_cur_x] & 31), kind = R(a) - 0x20;
      P.count('tile');
      if (kind === 0x10) P.teleport_add();
      if (kind < 0 || kind >= 15) continue;
      M[N.gen_kind] = kind;
      P.carry = 0;
      if (M[N.blast_owner]) P.magic_generator(a, kind, M[N.blast_owner] - 1);
      let s = P.timer(4) + P.timer(5) + P.carry;
      s = (s & 255) + P.timer(6) + (s >> 8);
      s = (s & 255) + P.timer(7) + (s >> 8);
      const d = (s ^ P.timer(5)) & 7, c = P.gen_spot(d);
      if (P.cells_empty(c)) P.monster_spawn(d, c);
    }
  }
  M[N.gen_cols_left] = M[N.gen_rows_left] = 0xFF;
};
P.gen_spot = d => {
  M[N.cell_pos_x] = (M[N.gen_dx + d] + M[N.tile_cur_x] & 31) << 2;
  M[N.cell_pos_y] = (M[N.gen_dy + d] + M[N.tile_cur_y] & 31) << 2;
  return P.cell_ptrs();
};
// The new monster is drawn through $FC and $FE as they stand: after a shot at a generator they still
// point at the tiles' own characters, and it shows as one of those until it moves
P.monster_spawn = (d, c) => {
  const n = M[N.monster_count];
  if (n !== 0xFF && n >= 0xBF) return;
  const i = ++M[N.monster_count] & 255;
  M[N.cell_pos_x] = (M[N.tile_cur_x] + M[N.gen_dx + d] & 31) << 1;
  M[N.cell_pos_y] = (M[N.tile_cur_y] + M[N.gen_dy + d] & 31) << 1;
  M[X + i] = 2 * M[N.cell_pos_x]; M[Y + i] = 2 * M[N.cell_pos_y];
  M[KIND + i] = d | M[N.monster_kinds + M[N.gen_kind]];
  M[FLAGS + i] = 0;
  P.monster_tile_ptr(i);
  P.tile_plot(c); P.colour_plot(c);
};

// ---- the monsters' turn, three passes in four: every second slot from where the last pass stopped,
// until half of them have had it or the next picture is due
P.monsters_run = () => {
  M[0xFC] = 0xF5; M[0xFE] = 0xF7;
  if (!(R(N.player_state) | R(N.player2_state))) return;
  const n = M[N.monster_count];
  M[N.monsters_left] = n >> 1;
  let i = n;
  if (n !== 0xFF) {
    i = M[N.monster_next_slot];
    if (M[N.blast_owner]) { P.blast_hit(); return; }
    if (M[N.pass_count] & 6) {
      if (i > n) i = M[N.pass_count] & 1;
      do {
        i = P.monster_step(i);
        if (R(N.main_go) || M[N.monster_count] >= 0xC0) break;
        if (i > M[N.monster_count]) i = M[N.pass_count] & 1;
        M[N.monsters_left]--;
      } while (!(M[N.monsters_left] & 0x80));
    }
  } else i = 0;
  M[N.monster_next_slot] = i;
};
P.monster_step = i => {
  M[N.monster_cur] = i;
  // a monster gone leaves another in its slot, which has its turn next
  return P.monster_on_screen(i) && P.monster_move(i) ? i : i + 2 & 255;
};
P.monster_on_screen = i =>
  ((M[X + i] >> 1) - R(N.map_x) + 1 & 0x3F) < 0x22 && ((M[Y + i] >> 1) - R(N.map_y) + 1 & 0x3F) < 0x16;

// Monster i's move; true when it is gone, a ghost spent or a fight lost
P.monster_move = i => {
  M[N.attack_flag] = 0;
  M[N.cell_pos_x] = M[X + i]; M[N.cell_pos_y] = M[Y + i];
  let c = P.cell_ptrs();
  P.monster_unplot(c);
  const want = P.monster_aim(i);
  if (want < 0) return true;
  if (M[N.monster_facing] & 1 && !M[N.attack_flag]) P.monster_turn(i, want);
  P.monster_tile_ptr(i);
  let stays = M[N.attack_flag] !== 0;
  if (!stays) {
    P.monster_next(i);
    c = P.cell_ptrs();
    if (!P.monster_cells_free(c)) {
      stays = true;
      M[N.cell_pos_x] = M[X + i]; M[N.cell_pos_y] = M[Y + i];
    }
  }
  let unseen = false;
  if (stays) {
    c = P.cell_ptrs();
    M[KIND + i] = M[KIND + i] & 0xF8 | M[N.monster_facing];
    M[FLAGS + i] &= 0xF7;
    P.monster_tile_ptr(i);
  } else if (kindOf(i) === SORCERER) {
    if (!(M[FLAGS + i] & 0x80)) M[FLAGS + i] ^= 8;
    M[FLAGS + i] += 0x40;
    unseen = (M[FLAGS + i] & 8) !== 0;
  }
  if (unseen) P.sorcerer_hide(c); else { P.monster_draw(c); P.monster_colour(c); }
  P.monster_shoot(i);
  M[X + i] = M[N.cell_pos_x]; M[Y + i] = M[N.cell_pos_y];
  return false;
};
P.monster_next = i => {
  const d = M[KIND + i] & 7;
  M[N.cell_pos_x] = M[X + i] + M[N.mon_dx + d] & 0x7E;
  M[N.cell_pos_y] = M[Y + i] + M[N.mon_dy + d] & 0x7E;
};

// ---- which player, and which way. Returns the way wanted as stick bits, or -1 when the monster went
// in its attack
P.wrap_delta = v => (v & 0x80 ? v >= 0xC0 : v < 0x40) ? v : v ^ 0x80;
P.monster_aim = i => {
  for (let p = 1; p >= 0; p--) {
    const state = R(N.player_state + p);
    if (state === 0 || state & 0x80 || state === 3) continue;
    // folded across the maze's edge, a distance keeps the wrong sign for its length: the flags the
    // game tests are the comparison's, and right only when nothing was folded
    const size = (v, d) => (v >= 0x80 ? 256 - d & 255 : d);
    let v = M[X + i] - (R(N.player_world_x + p) >> 1) & 255, d = P.wrap_delta(v);
    M[N.target_dx + p] = d;
    const far = size(v, d);
    v = M[Y + i] - (R(N.player_world_y + p) >> 1) & 255; d = P.wrap_delta(v);
    M[N.target_dy + p] = d;
    M[N.target_dist + p] = size(v, d) + far;
  }
  const p = P.monster_target();
  M[N.flee_flip] = kindOf(i) === LOBBER && M[N.target_dist + p] < 0x18 ? 4 : 0;
  const dx = M[N.target_dx + p], dy = M[N.target_dy + p];
  let want = 15;
  if (dx) want &= dx & 0x80 ? 7 : 11;
  if (dy) want &= dy & 0x80 ? 13 : 14;
  if (P.monster_attack(i, p, want)) return -1;
  M[N.target_stick] = M[N.stick_dirs + want];
  const f = M[N.monster_facings + want] ^ M[N.flee_flip];
  M[KIND + i] = (M[KIND + i] & 0xF8 | M[N.monster_facings + want]) ^ M[N.flee_flip];
  M[N.monster_facing] = M[N.monster_facing_new] = f;
  return want;
};
P.monster_target = () => {
  M[N.target_far] = M[N.target_dist] < M[N.target_dist_p2] ? 0 : 1;
  let x = 0;
  for (const p of [0, 1]) { const s = R(N.player_state + p); if (s && !(s & 0x80)) x += 1 + p; }
  return M[N.target_player] = M[N.target_of + x];
};
// A way that is blocked to one side: the monster slides along what blocks it
const TURNS = { 0: 'turn_up_right', 2: 'turn_down_right', 4: 'turn_down_left', 6: 'turn_up_left' };
P.monster_turn = (i, want) => {
  const blocked = P[TURNS[M[N.monster_facing] & 6]](i);
  const way = (M[N.flee_flip] ? M[N.target_stick] : want) | blocked;
  M[KIND + i] = M[KIND + i] & 0xF8 | M[N.monster_facings + way];
};
// The cells beside the monster on the two sides it wants, then the corner between: blocked at the
// corner alone, it takes one side or the other, turn about
const side = (alt, dx, dy, v, h, cornerFirst) => i => {
  const x = M[X + i] - (dx < 0 ? 1 : 0) & 255, y = M[Y + i] - (dy < 0 ? 1 : 0) & 255;
  const plain = x <= 0x7B && y <= 0x7B, base = 0x3000 | (y >> 1 & 0x3F) << 6 | x >> 1 & 0x3F;
  const at = (cx, cy) => R(wrap(base, cx, cy));
  // the monster's own cells in the 3 x 3 from base: the two across from each side
  const ox = dx < 0 ? 1 : 0, oy = dy < 0 ? 1 : 0, ex = dx < 0 ? 0 : 2, ey = dy < 0 ? 0 : 2;
  const corner = !plain && cornerFirst ? at(ex, ey) : -1;
  let bits = 0;
  if (at(ox, ey) | at(ox + 1, ey)) bits |= v;
  if (at(ex, oy) | at(ex, oy + 1)) bits |= h;
  if (bits === 0 && (corner < 0 ? at(ex, ey) : corner)) { M[alt] ^= v | h; bits = M[alt]; }
  return bits;
};
P.turn_up_left = side(N.turn_alt_ul, -1, -1, 1, 4, true);
P.turn_up_right = side(N.turn_alt_ur, 1, -1, 1, 8, true);
P.turn_down_left = side(N.turn_alt_dl, -1, 1, 2, 4, false);
P.turn_down_right = side(N.turn_alt_dr, 1, 1, 2, 8, false);

// ---- the attack, when the player is beside it. want is the way to the player. True when the monster
// is gone
P.monster_attack = (i, p, want) => {
  if (kindOf(i) !== GHOST && M[N.monster_facings + want] & 1) return false;
  const dx = M[N.target_dx + p], dy = M[N.target_dy + p];
  if ((dx | dy) === 0) { P.monster_take_last(i); return true; }
  if ((dx + 4 & 255) >= 9 || (dy + 4 & 255) >= 9) return false;
  if (kindOf(i) === GHOST && P.ghost_diagonal(dx, dy)) return false;
  M[N.attack_flag] = 1;
  if (P.monster_hits(i, p)) return true;
  if (kindOf(i) === GHOST) {
    P.ghost_touch(i, p, want);
    P.monster_take_last(i);
    P.sfx_start(0);
    return true;
  }
  if (kindOf(i) !== DEATH) { P.sfx_start(0x0A); return false; }
  M[FLAGS + i] |= 1;
  M[DRAIN + i]--;
  if (M[DRAIN + i] === 0) { P.monster_take_last(i); return true; }
  if (P.lose_health(p, 4)) P.player_leaves(p);
  P.inc(N.panel_dirty);
  P.sfx_start(2);
  return false;
};
P.ghost_diagonal = (dx, dy) => (dx === 4 || dx === 0xFC) && (dy === 4 || dy === 0xFC);
P.monster_hits = (i, p) => {                       // a blow every other time, then the player's
  M[FLAGS + i] ^= 1;
  if (!(M[FLAGS + i] & 1)) {
    if (P.lose_health(p, M[N.monster_damage + (p | (M[KIND + i] >> 6) * 2)])) P.inc(N.dead_p1 + p);
    P.inc(N.panel_dirty);
  }
  return P.fight_back(i, p);
};
// The game means the ghost's level to pick the health a touch takes, but adds the player to the wrong
// work byte: the one that holds the way to the player
P.ghost_touch = (i, p, want) => {
  if (P.lose_health(p, M[N.ghost_damage + (p | want)])) P.inc(N.dead_p1 + p);
  P.inc(N.panel_dirty);
};
P.fight_back = (i, p) => {
  if (kindOf(i) === GHOST || kindOf(i) === DEATH) return false;
  const at = M[N.facing_stick + ((M[KIND + i] & 7) ^ M[N.flee_flip])];
  if (R(N.stick_p1 + p) & 15 & at & 3 && R(N.stick_p1 + p) & at & 12) return false;
  P.fight_score(p);
  const left = M[KIND + i] - M[N.fight_damage + p];
  M[KIND + i] = left;
  if (left < 0) { P.monster_kill(i); return true; }
  M[N.idle_count] = M[N.idle_reload + p];          // by the player, where a shot goes by the stage
  return false;
};
P.monster_kill = i => {
  M[N.cell_pos_x] = M[X + i]; M[N.cell_pos_y] = M[Y + i];
  P.monster_unplot(P.cell_ptrs());
  P.monster_take_last(i);
};

// ---- a potion's blast: every monster on screen
P.blast_hit = () => {
  M[N.d022_colour] = 1;
  IO.vicWrite(0x22, 1);
  for (let i = 0; M[N.monster_count] !== 0xFF && i <= M[N.monster_count];) {
    M[N.monster_cur] = i;
    if (!(P.monster_on_screen(i) && P.blast_monster(i))) i++;
  }
  M[N.blast_owner] = 0;
  M[N.d022_colour] = 11;
};
P.blast_monster = i => {
  const s = M[N.blast_owner] - 1 & 3;
  if (kindOf(i) === DEATH) {
    if (s >= 2) {
      M[N.score_lo + s] = P.addBCD(M[N.score_lo + s], M[N.death_score], 0);
      M[N.score_mid + s] = P.addBCD(M[N.score_mid + s], 0, P.carry);
      P.inc(N.panel_dirty);
    }
  } else {
    const left = M[KIND + i] - M[N.magic_vs_monsters + s];
    M[KIND + i] = left;
    if (left >= 0) return false;
    P.score_generator(s);
  }
  P.monster_kill(i);
  return true;
};

// ---- after its move, a demon in line with its target breathes fire and a lobber may throw a rock,
// one move in four
P.monster_shoot = i => {
  const p = M[N.target_player], kind = kindOf(i);
  if (kind !== DEMON && kind !== LOBBER) return;
  M[FLAGS + i] += 0x40;
  if (M[FLAGS + i] & 0xC0) return;
  if (kind === LOBBER) { P.lobber_shoot(i, p); return; }
  const size = v => (v & 0x80 ? 256 - v : v), dx = M[N.target_dx + p], dy = M[N.target_dy + p];
  if (dx === 0 || dy === 0 || size(dx) === size(dy)) P.fireball_fire(i);
};
P.lobber_shoot = (i, p) => { P.timer(4); P.rock_throw(i, p); };
};
})(typeof window !== 'undefined' ? window : globalThis);
