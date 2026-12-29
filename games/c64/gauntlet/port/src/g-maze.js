// The maze: drawn from the 64 x 64 maps into the two screens, built from a level's file, and changed
// in play by doors, traps and the idle timer.
(function (root) {
'use strict';
(root.GauntletGroups = root.GauntletGroups || {}).maze = function (P) {
const { M, R, W } = P, N = root.GauntletNames, IO = P.io;
const GRID = 0x0C00, FOUR = [0, 1, 0x41, 0x40];    // the order the game copies a tile's cells in

// ---- the picture. Into the screen behind the one on show, a column at a time from the right, as the
// beam may be on the colours meanwhile; the maps wrap
P.maze_draw = () => {
  const x = R(N.map_x) & 0x3F;
  W(N.map_x, x);
  M[N.colour_col_wrap] = x;
  const at = (R(N.map_y) & 0x3F) << 6, to = M[0xFF] ? 0x4400 : 0x4000;
  M[N.colour_src_lo] = at; M[N.colour_src_hi] = 0x20 | at >> 8;
  M[0xFB] = at;
  M[N.screen_front] = M[0xFF] ? 0x10 : 0;
  M[0xFF] ^= 4;
  P.tick(1000);
  for (let col = 0x20; col >= 0; col--) {
    const c = (x + col) & 0x3F;
    for (let row = 0; row < 20; row++) M[to + 3 + 40 * row + col] = R(0x3000 | (at + 64 * row & 0xFC0) | c);
    P.tick(189);
  }
};
P.maze_colours = () => {
  const x = M[N.colour_col_wrap], at = M[N.colour_src_lo] | (M[N.colour_src_hi] & 15) << 8;
  for (let col = 0x20; col >= 0; col--) {
    const c = (x + col) & 0x3F;
    P.tick(4);
    for (let row = 0; row < 20; row++) { P.tick(9); IO.colourWrite(3 + 40 * row + col, R(0x2000 | (at + 64 * row & 0xFC0) | c)); }
    P.tick(5);
  }
};
P.maze_restore = () => {                           // after a message over the maze
  M[N.screen_front] = M[N.freeze_p1] = M[N.freeze_p2] = 0;
  M[N.font_select] = 2;
  IO.vicWrite(0x11, (IO.vicRead(0x11) & 0x70) | 7);
  M[0xFF] = 4;
  P.maze_draw();
  P.maze_colours();
  W(N.sprites_on, 0xFF);
};
P.maze_style = () => {
  const i = (M[N.level_flags] & 0x38) >> 2, src = M[N.maze_style_src + i] | M[N.maze_style_src_hi + i] << 8;
  for (let k = 0x5F; k >= 0; k--) for (const font of [N.font_maze_a_walls, N.font_maze_b_walls, N.font_maze_c_walls]) M[font + k] = M[src + k];
  const c = M[N.maze_style_colours + ((M[N.level_colour] & 0x38) >> 3)];
  M.fill(c, N.tile_colours_walls, N.tile_colours_walls + 0x40);
  M.fill(c, N.tile_colours_cracked, N.tile_colours_cracked + 12);
};

// ---- the heroes' shapes, by the heroes chosen, and what each level puts back of them
P.heroes_load_shapes = () => {
  if (M[N.heroes_loaded]) return;
  M[N.heroes_loaded]++;
  for (const p of [0, 1]) P.hero_copy_shapes(p);
  P.shapes_7400_to_6E00();
  for (const p of [0, 1]) P.hero_copy_chars(p);
  M.copyWithin(0x1C00, 0x7600, 0x7800);
  M.copyWithin(0x1E00, 0x7E00, 0x8000);
};
P.hero_copy_shapes = p => {
  const h = M[N.player_hero + p] = M[N.selected_heroes + p];
  const from = M[N.hero_shape_pages + h] << 8;
  M.copyWithin(M[N.player_shape_pages + p] << 8, from, from + 0x200);
};
P.hero_copy_chars = p => {
  const from = M[N.hero_gfx_pages + M[N.player_hero + p]] << 8;
  M.copyWithin(M[N.player_gfx_pages + p] << 8, from, from + 0x800);
  M[0xFB] = 0; M[0xFC] = (from >> 8) + 8;
};
P.shapes_7400_to_6E00 = () => { M.copyWithin(0x6E00, 0x7400, 0x7600); };
P.shapes_from_1800 = () => { M.copyWithin(0x7600, 0x1800, 0x1A00); M.copyWithin(0x7E00, 0x1A00, 0x1C00); };

// ---- a tile's four cells. The game keeps the pointers to a tile's characters and colours in $FB-$FE
// and sets their high bytes only here and there, so they are kept where it has them
const tileCell = a => 0x3000 | (a & 0x3E0) << 2 | (a & 31) << 1;
P.tileCell = tileCell;
P.cell_blank = a => { const c = tileCell(a); for (const o of [0, 1, 0x40, 0x41]) W(c + o, 0); };
const pointer = z => M[z] | M[z + 1] << 8;
P.tile_draw = (tile, a) => {
  M[0xFB] = 4 * tile; M[0xFC] = 0xF4;
  const c = tileCell(a), from = pointer(0xFB);
  FOUR.forEach((o, i) => W(c + o, M[from + [0, 1, 3, 2][i]]));
};
P.tile_redraw = (tile, a) => {
  M[0xFB] = M[0xFD] = 4 * tile; M[0xFC] = 0xF4; M[0xFE] = 0xF6;
  const c = tileCell(a), chars = pointer(0xFB), colours = pointer(0xFD);
  FOUR.forEach((o, i) => { const k = [0, 1, 3, 2][i]; W(c + o, M[chars + k]); W((c & 0x2FFF) + o, M[colours + k]); });
};
P.tile_plot = c => { const from = pointer(0xFB); FOUR.forEach((o, i) => W(c + o, M[from + [0, 1, 3, 2][i]])); };
P.colour_plot = c => { const from = pointer(0xFD); FOUR.forEach((o, i) => W((c & 0x2FFF) + o, M[from + [0, 1, 3, 2][i]])); };
P.grid_draw = () => {
  for (let row = 31; row >= 0; row--) for (let col = 31; col >= 0; col--) {
    const tile = R(GRID + 32 * row + col) & 0x7F;
    M[N.object_tile] = tile;
    M[0xFB] = M[0xFD] = 4 * tile;
    M[0xFC] = 0xF4 + (tile >> 6); M[0xFE] = 0xF6 + (tile >> 6);
    const c = 0x3000 + 128 * row + 2 * col;
    P.tile_plot(c); P.colour_plot(c);
  }
  M[N.tile_col] = 0x1F; M[N.tile_row] = 0xFF;
};

// ---- a level built from its file at $0A00: a look, an empty grid, the wall commands, the objects.
// Returns whether the objects filled the grid, which leaves the carry exits_pick_one adds in
P.level_build = () => {
  P.maze_style();
  for (let a = GRID; a < 0x1000; a++) W(a, 0);
  for (let i = 0x1F; i >= 0; i--) W(GRID + i, 0x0A);
  P.grid_left_wall();
  let left = M[N.level_wall_bytes], i = 0, at = 0x1000;
  M[N.level_exits] = 0;
  while (left) {
    // two bytes of one kind start a line, unless they are two runs the same way: the pairs
    // after tell which
    const pair = k => P.wall_same_kind(k & 255);
    const starts = left !== 1 && pair(i) && (left === 3 ? !pair(i + 1) : !pair(i + 1) || pair(i + 2));
    if (starts) { at = P.wall_start(i); i = (i + 2) & 255; left = (left - 2) & 255; }
    else { at = P.wall_run(i, at); i = (i + 1) & 255; left--; }
  }
  M[N.wall_bytes_left] = 0;
  return P.objects_place();
};
P.grid_left_wall = () => {
  if (M[N.level_flags] & 0x80) return;
  for (let row = 0; row < 32; row++) W(GRID + 32 * row, row ? 5 : 15);
};
P.wall_same_kind = i => (M[N.level_walls + i] & 0xE0) === (M[N.level_walls_2 + i] & 0xE0);
P.wall_start = i => {
  M[N.wall_kind] = M[N.level_walls + i] & 0xE0;
  const a = GRID + 32 * (M[N.level_walls_2 + i] & 31) + (M[N.level_walls + i] & 31);
  P.wall_plot(a);
  return a;
};
const wrap = a => GRID | a & 0x3FF;
const step = i => (M[N.wall_steps + i] | M[N.wall_steps_hi + i] << 8) << 16 >> 16;
P.wall_run = (i, a) => {
  const b = M[N.level_walls + i], way = b >> 5;
  if (M[N.wall_kind] === 0x80 || M[N.wall_kind] === 0x40) M[N.wall_kind] = M[N.wall_kind_by_dir + (way >> 1)];
  for (let n = b & 31; n >= 0; n--) { a = wrap(a + step(2 * way)); P.wall_plot(a); }
  return a;
};
P.wall_plot = a => {
  W(a, M[N.wall_tiles + (M[N.wall_kind] >> 5)]);
  for (const side of [0, 8, 12, 4]) P.wall_join(a, side);
};
// The tile beside a, by side (0 up, 4 right, 8 down, 12 left), and whether it is a wall
P.wall_neighbour = (a, side) => {
  let n = wrap(a + step(side));
  if (side === 4 && (n & 31) === 0) n = wrap(n - 32);
  if (side === 12 && (n & 31) === 31) n = wrap(n + 32);
  const t = R(n) & 0x7F;
  return [n, t !== 0 && t < 0x11];
};
P.wall_join = (a, side) => {
  const [n, wall] = P.wall_neighbour(a, side);
  if (!wall) return;
  const bit = side >> 1, kind = M[N.wall_kind], t = R(n), kept = t & 0x80;
  if (kind < 0xC0) {                               // not a wall: the wall beside loses its join
    if (t !== 0 && t < 0x10) { R(n); W(n, (t & ~M[N.wall_join_bits + bit] || 0x10) | kept); }
    return;
  }
  W(n, ((M[N.wall_join_bits + bit] | t) & 15) | kept);
  const here = R(a);
  if (here & 0x80 || here < 0x11) W(a, ((here | M[N.wall_join_bits_opp + bit]) & 15) | (kind === 0xC0 ? 0x80 : 0));
};
P.wall_unjoin_side = (a, side) => {
  const [n, wall] = P.wall_neighbour(a, side);
  if (!wall) return;
  const t = R(n), plain = t & 0x7F;
  if (plain && plain < 0x10) R(n);                 // the game reads it again to change it
  if (plain && plain < 0x10) W(n, (t & ~M[N.wall_join_bits + (side >> 1)] || 0x10) | t & 0x80);
};
P.objects_place = () => {
  M[N.monster_count] = 0xFF;
  let from = 0x0A04 + M[N.level_wall_bytes], a = GRID;
  let left = (M[N.level_length] | (M[N.level_colour] >> 7) << 8) - M[N.level_wall_bytes] - 4;
  do {
    const b = M[from];
    if (b & 0x80) a += (b & 0x7F) + 1;
    else {
      M[N.object_tile] = b;
      let times = 1;
      if (left !== 1 && M[from + 1] < 0x13) { from++; left--; times = M[from] + 2; }
      while (times--) P.place_tile(a++, b);
    }
    left--; from++;
  } while (a < 0x1000 && left & 0xFFFF);
  M[N.repeat_count] = 0xFF;
  return a >= 0x1000;
};
P.place_tile = (a, tile) => {
  for (const side of [0, 8, 12, 4]) P.wall_unjoin_side(a, side);
  if (tile === 0x36) M[N.level_exits]++;
  if (tile >= 0x40) { P.monster_from_level(a, tile); tile = 0; }
  if (tile === 0x3F) { P.start_here(a); tile = 0; }
  W(a, tile);
};
P.monster_from_level = (a, tile) => {
  const i = ++M[N.monster_count] & 255, kind = tile & 0x38;
  M[0x0400 + i] = (a & 31) << 2;
  M[0x04C0 + i] = (a >> 5 & 31) << 2;
  M[0x0580 + i] = (kind === 0x28 ? 0xC0 : (tile & 3) << 6) | kind | P.timer(4) & 7;
  M[0x0640 + i] = P.timer(4) & 0xE0;
};
P.start_here = a => {
  for (const z of [0xC0, 0xC2]) { W(z, a & 255); W(z + 1, a >> 8); }
  M[N.start_x] = a & 31;
  M[N.start_y] = a >> 5 & 31;
};
P.exits_pick_one = full => {
  if (!(M[N.level_flags] & 4)) return;
  let c = full ? 1 : 0, pick;
  do {
    let s = P.timer(4) + P.timer(5) + c;
    s = (s & 255) + P.timer(6) + (s >> 8);
    s = (s & 255) + P.timer(7) + (s >> 8);
    pick = (s & 255) ^ P.timer(5);
    c = 1;
  } while (pick >= M[N.level_exits]);
  let n = 0;
  for (let a = GRID; a < 0x1000; a++) if (R(a) === 0x36 && n++ !== pick) W(a, 0);
};
P.exits_special = () => {
  if (M[N.level_number] !== 2 && M[N.level_number] !== 5) return;
  for (let a = GRID; a < 0x1000; a++) { const t = R(a); if (t === 0x37 || t === 0x38) W(a, 0x36); }
};

// ---- things put in random places
P.random = () => {                                 // the carry is left too: the start-up adds it
  let was = 0x29, c = 0;
  for (let z = 0x26; z < 0x2A; z++) { const old = M[z], s = was + old + c; M[z] = s; c = s >> 8; was = old; }
  P.carry = c;
  return M[0x26];
};
P.random_place = () => {
  let c;
  do {
    M[N.attack_flag] = 0;
    IO.vicWrite(0x20, IO.vicRead(0x20) + 1);
    M[N.cell_pos_y] = P.random() & 0x7C;
    M[N.cell_pos_x] = P.random() & 0x7C;
    c = P.cell_ptrs();
  } while (!P.cells_empty(c));
  const tile = M[N.hidden_kind];
  M[0xFB] = M[0xFD] = 4 * tile; M[0xFC] = 0xF4; M[0xFE] = 0xF6;
  P.tile_plot(c); P.colour_plot(c);
  IO.vicWrite(0x20, 0);
  W(GRID + (M[N.cell_pos_y] >> 2) * 32 + (M[N.cell_pos_x] >> 2), tile);
};
P.hidden_potion_roll = () => {
  M[N.hidden_kind] = 0xFF;
  if (M[N.level_file] < 8) return;
  M[N.hidden_kind] = P.random() & 15;
  if (M[N.hidden_kind] >= 6) return;
  P.text_row(2);
  P.print_centred(N.str_hidden_potion);
};
P.hidden_potion_place = () => {
  const kind = M[N.hidden_kind];
  if (kind >= 6 || kind === 4) return;
  const from = 0x6580 + 16 * kind;
  for (let i = 15; i >= 0; i--) M[N.font_maze_a_hidden + i] = M[N.font_maze_b_hidden + i] = M[N.font_maze_c_hidden + i] = M[from + i];
  M[N.hidden_kind] = kind + 0x19;
  P.random_place();
};
P.extras_place = () => {
  const level = M[N.level_number];
  if (M[N.level_file] >= 0x76 || level < 8) return;
  const most = M[N.extras_count] = (level >> 3 & 12) + 4;
  let n;
  do n = P.random() & 15; while (n === 0 || n > most);
  for (; n; n--) {
    let tile = n & 3 ? 0x14 : 0x15;
    if (P.random() < M[N.extras_chance]) tile = 0x31;
    M[N.hidden_kind] = tile;
    P.random_place();
  }
};

// ---- a trap: every trap tile and every wall that goes with one
P.trap_wait = () => {
  if (!M[N.trap_pending]) return;
  if ((R(N.dir_p1) & R(N.dir_p2) & 15) !== 15) return;
  P.trap_spring();
  M[N.freeze_p1] = M[N.freeze_p2] = M[N.trap_pending] = 0;
};
P.trap_set = () => { M[N.trap_pending] = 1; M[N.freeze_p1] = M[N.freeze_p2] = 15; P.sfx_start(0x10); };
P.trap_spring = () => {
  for (let a = GRID; a < 0x1000; a++) {
    const t = R(a);
    if (t === 0x2F) { W(a, 0); P.cell_blank(a); } else if (t & 0x80) P.trap_wall_gone(a, t);
  }
};
P.trap_wall_gone = (a, t) => {
  M[N.wall_kind] = t & 0x7F;
  const along = d => (a & ~31) | ((a + d) & 31);
  if (t & 1) P.wall_unjoin(wrap(a - 32), 0);
  if (t & 2) P.wall_unjoin(along(1), 1);
  if (t & 4) P.wall_unjoin(wrap(a + 32), 2);
  if (t & 8) P.wall_unjoin(along(-1), 3);
  W(a, 0);
  P.cell_blank(a);
};
P.wall_unjoin = (n, side) => {
  const t = R(n);
  if (t === 0 || t >= 0x10) return;
  const left = t & M[N.wall_join_masks + side] || 0x10;
  W(n, left);
  P.tile_draw(left, n);
};

// ---- the doors a key opens: two processes run along the door from where it was touched, each
// trying straight on and then round the corner
const DOOR = { 8: ['door_left', 11, 'door_up'], 9: ['door_up', 8, 'door_right'], 10: ['door_right', 9, 'door_down'], 11: ['door_down', 10, 'door_left'] };
P.doors_open_step = () => { for (const x of [2, 2, 0, 0]) P.door_step(x); };
P.door_step = x => {
  const s = M[N.door_state + x], way = DOOR[s & 0x7F];
  if (!way) return;
  let a = P[way[0]](x);
  if (P.door_is_door(a)) { P.door_clear(x, a); M[N.door_state + x] = way[1]; return; }
  a = P[way[2]](x);
  if (P.door_is_door(a)) { P.door_clear(x, a); return; }
  M[N.door_state + x] = s & 0x80 ? s ^ 0x82 : 0;
};
const doorAt = x => M[N.door_pos + x] | M[N.door_pos_hi + x] << 8;
P.door_left = x => (doorAt(x) & ~31) | (doorAt(x) - 1 & 31);
P.door_right = x => (doorAt(x) & ~31) | (doorAt(x) + 1 & 31);
P.door_up = x => wrap(doorAt(x) - 32);
P.door_down = x => wrap(doorAt(x) + 32);
P.door_is_door = a => { const t = R(a); return t === 0x11 || t === 0x12; };
P.door_clear = (x, a) => {
  W(a, 0);
  M[N.door_pos + x] = a; M[N.door_pos_hi + x] = a >> 8;
  P.cell_unplot(tileCell(a));
};
P.cell_unplot = c => { for (const o of [0, 1, 0x40, 0x41]) W(c + o, 0); };

// ---- the idle timer: with nobody shooting the doors open, and later the walls are exits
P.idle_timer = () => {
  M[N.treasure_tick]--;
  if (!(M[N.treasure_tick] & 0x80)) return;
  M[N.treasure_tick] = 11;
  const stage = M[N.idle_stage];
  if (stage > 1) return;
  M[N.idle_count]--;
  if (M[N.idle_count]) return;
  if (stage === 0) { M[N.idle_count] = M[N.idle_second]; P.idle_doors_open(); } else P.idle_walls_exit();
};
P.idle_doors_open = () => {
  M[N.idle_lo] = 0x11; M[N.idle_hi] = 0x13; M[N.idle_new] = 0;
  M[N.idle_stage]++;
  P.sfx_start(0x0E);
  P.tiles_replace();
};
P.idle_walls_exit = () => {
  M[N.idle_lo] = 1; M[N.idle_hi] = 0x11; M[N.idle_new] = 0x36;
  M[N.idle_stage]++;
  P.sfx_start(0x10);
  P.tiles_replace();
};
P.tiles_replace = () => {
  const to = M[N.idle_new];
  for (let a = GRID; a < 0x1000; a++) {
    const t = R(a) & 0x7F;
    const goes = t === 0x1F || (t & to && t >= 0x33 && t <= 0x35) || (t >= M[N.idle_lo] && t < M[N.idle_hi]);
    if (goes) { W(a, to); P.tile_redraw(to, a); }
  }
};
};
})(typeof window !== 'undefined' ? window : globalThis);
