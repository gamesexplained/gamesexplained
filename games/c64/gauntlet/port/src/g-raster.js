// The raster interrupts: the side masks' four bands, the panel's split and the work of each frame,
// which scrolls the screen, reads the sticks and moves the players and the shots.
(function (root) {
'use strict';
(root.GauntletGroups = root.GauntletGroups || {}).raster = function (P) {
const { M, R, W } = P, N = root.GauntletNames, IO = P.io;

// ---- the handler at $FFFE, and the chain it goes to through $0314
P.IRQS = { 0x8268: 'irq_entry' };
P.irq_entry = () => {
  P.inIrq = true;
  try {
    P.tick(35);
    if ((IO.vicRead(0x19) & 0x81) === 0x81) P[M[0x0315] === 0x86 ? 'raster_masks' : 'raster_frame']();
    P.tick(18);
  } finally { P.inIrq = false; }
};

P.raster_masks = () => {
  if ((IO.vicRead(0x19) & 0x81) !== 0x81) return;
  let x = M[N.mask_band];
  P.tick(28);
  IO.vicWrite(0x12, M[N.mask_lines + x]);
  P.tick(12);
  IO.vicWrite(0x01, M[N.mask_y + x]);
  IO.vicWrite(0x03, M[N.mask_y + x]);
  P.tick(27);
  M[N.mask_band] = ++x;
  if (x === 4) { M[N.mask_band] = 0; M[0x0314] = 0x79; M[0x0315] = 0x85; }
  IO.vicWrite(0x19, 0x81);
};

// The frame's chain starts again, with the scroll, the screen and the font of the next picture
P.raster_arm = () => {
  P.sei();
  P.W(0x0314, 0x63); P.W(0x0315, 0x86);
  IO.vicWrite(0x12, M[N.mask_first_line]);
  IO.vicWrite(0x11, M[N.d011_copy] | R(N.scroll_fine_y));
  IO.vicWrite(0x16, 0x10 | R(N.scroll_fine_x));
  IO.vicWrite(0x19, 1);
  IO.vicWrite(0x1A, 1 | IO.vicRead(0x1A));
  IO.vicWrite(0x18, M[N.screen_front] | M[N.font_select]);
  P.cli();
};

const until = line => { while (IO.vicRead(0x12) !== line) P.tick(7); };
P.raster_frame = () => {
  if ((IO.vicRead(0x19) & 0x81) !== 0x81) return;
  M[N.raster_toggle] ^= 1;
  P.tick(30);
  if (M[N.raster_toggle]) { panel_split(); return; }
  IO.vicWrite(0x19, 0x81);
  P.inc(N.frame_count);
  P.inc(N.frame_count_2);
  if (M[N.dead_p1] | M[N.dead_p2] || (M[N.frame_count] & 0x3F) === 0) P.health_tick();
  P.deaths();
  P.frame_tasks();
  if (M[N.redraw_due] | M[N.redraw_due_2]) {
    M[N.redraw_due] = M[N.redraw_due_2] = 0;
    M[N.main_go] = 1;
    IO.vicWrite(0x22, M[N.d022_colour]);
  }
  P.inc(N.mask_dummy_1);
  P.inc(N.mask_dummy_2);
  P.exits_animate();
  P.raster_arm();
  P.players_screen_pos();
  P.players_sprites();
  P.sprites_place();
  P.tick(130);
  IO.vicWrite(0x23, 1);
  IO.vicWrite(0x21, 0);
  if (M[N.tune_wanted]) P.tune_tick();
  P.sfx_play();
};
// The maze's last line, and the panel's screen and font under it
function panel_split() {
  until(0xCF);
  P.tick(6);
  IO.vicWrite(0x11, 0x7F);
  P.tick(6); IO.vicWrite(0x1C, 0);
  P.tick(4); IO.vicWrite(0x15, 0);
  for (let r = 0x29; r <= 0x2E; r++) { P.tick(r === 0x29 ? 6 : 4); IO.vicWrite(r, 0); }
  P.tick(6); IO.vicWrite(0x18, 8);
  until(0xD6);
  P.tick(48);
  IO.vicWrite(0x11, 0x1F);
  P.tick(6); IO.vicWrite(0x16, 0x18);
  IO.vicWrite(0x12, 0xF8);
  IO.vicWrite(0x19, 0x81);
}

P.frame_tasks = () => {
  P.panel_flash();
  P.players_walk();
  P.shots_move();
  P.scroll_edges();
  P.scroll_step();
  P.scroll_decide();
  P.scroll_limit();
};

// ---- animation: the maze's font every eighth frame, and each walking hero's step every fourth
P.panel_flash = () => {
  if (M[N.font_select] >= 8) return;
  M[N.font_timer]--;
  if ((M[N.font_timer] & 7) === 0) {
    M[N.font_step]++;
    M[N.font_select] = M[N.font_cycle + (M[N.font_step] & 3)];
  }
  if (M[N.frame_count] & 3) return;
  for (let p = 1; p >= 0; p--) if ((M[N.dir_p1 + p] & 15) !== 15) M[N.player_anim + p] = (M[N.player_anim + p] + 1) & 3;
};

// ---- the scroll. scroll_dir holds stick bits, active low: 1 up, 2 down, 4 left, 8 right
const orDir = v => { M[N.scroll_dir] |= v; };
// The two players pull against each other: neither axis moves that they disagree on
P.scroll_limit = () => {
  const apart = M[N.dir_p1] ^ M[N.dir_p2] ^ 15;
  if ((apart & 3) === 0) orDir(3);
  if ((apart & 12) === 0) orDir(12);
  if ((M[N.scroll_dir] & 3) === 0) orDir(3);
  if ((M[N.scroll_dir] & 12) === 0) orDir(12);
};
P.scroll_edges = () => {
  const flags = M[N.level_flags];
  if (!(flags & 0x80)) {
    if (M[N.map_x_prev] === 0) orDir(4);
    if (M[N.map_x_prev] === 0x20) orDir(8);
  }
  if (!(flags & 0x40)) {
    if (M[N.map_y_prev] === 0) orDir(1);
    if (M[N.map_y_prev] === 0x2E) orDir(2);
  }
};

// A step of 2 pixels. dx and dy say which way the screen moves over the maze
function slide(dx, dy) {
  const x = N.scroll_fine_x, y = N.scroll_fine_y;
  if (dx) { M[x] -= 2 * dx; M[N.scroll_x_units] += dx; }
  if (dy) { M[y] -= 2 * dy; M[N.scroll_y_units] += dy; }
  M[N.scroll_steps]--;
  if (M[N.scroll_steps] === 0) M[N.scroll_done]++;
  const ahead = dx || dy, a = dx ? x : y;
  M[a] &= 6;
  if (dx && dy) M[y] = dx === dy ? M[x] : M[N.diag_y + M[x]];
  if (M[a] !== (ahead > 0 ? 0 : 6)) return;
  M[N.redraw_due] = 1;
  M[N.map_x] += dx;
  M[N.map_y] += dy;
}
P.scroll_up = () => slide(0, -1);
P.scroll_down = () => slide(0, 1);
P.scroll_left = () => slide(-1, 0);
P.scroll_right = () => slide(1, 0);
P.scroll_up_left = () => slide(-1, -1);
P.scroll_up_right = () => slide(1, -1);
P.scroll_down_left = () => slide(-1, 1);
P.scroll_down_right = () => slide(1, 1);
const SCROLLS = { 14: 'scroll_up', 13: 'scroll_down', 7: 'scroll_right', 11: 'scroll_left', 9: 'scroll_down_left',
  5: 'scroll_down_right', 6: 'scroll_up_right', 10: 'scroll_up_left' };
P.scroll_step = () => {
  const way = SCROLLS[M[N.scroll_dir] | M[N.scroll_dir_extra]];
  if (way) P[way]();
  M[N.scroll_fine_y] &= 7;
};

// The sticks are read, and the players moved a step, every eighth frame while the screen stands
// still, or when it has finished scrolling a tile's half
P.scroll_decide = () => {
  const dir = M[N.scroll_dir];
  if (dir === 15) {
    M[N.idle_scroll_count]--;
    if ((M[N.idle_scroll_count] & 3) === 0) M[N.redraw_due]++;
    if (M[N.idle_scroll_count]) return;
    M[N.idle_scroll_count] = 8;
  } else {
    if (!M[N.scroll_done]) return;
    if (dir === 9 || dir === 6) M[N.scroll_fine_y] = (M[N.scroll_fine_y] + 1) & 6;
  }
  M[N.freeze_copy] = M[N.freeze_p1];
  M[N.scroll_steps] = 8;
  M[N.map_x_prev] = M[N.map_x];
  M[N.map_y_prev] = M[N.map_y];
  P.keys_scan();
  const read = (p, stick) => {                     // fire held: the player stands
    M[N.stick_p1 + p] = stick;
    M[N.dir_p1 + p] = (stick < 0x10 ? 15 : stick & 15) | M[N.freeze_p1 + p];
  };
  read(0, M[N.keys_state] & 0x1F);
  read(1, IO.ciaRead(0) & 0x1F);
  P.players_frozen();
  M[N.scroll_dir_extra] = 0;
  P.players_keep_close();
  P.players_move();
  M[N.scroll_dir] = 15;
  P.scroll_follow();
  if ((M[N.dir_p1] & M[N.dir_p2]) !== 15) M[N.scroll_done] = 0;
};
P.keys_scan = () => {
  IO.ciaWrite(2, 0xFF);
  IO.ciaWrite(3, 0);
  for (let row = 7; row >= 0; row--) { IO.ciaWrite(0, M[N.key_rows + row]); M[N.keys_state + row] = IO.ciaRead(1); }
};
P.players_frozen = () => {
  for (let p = 1; p >= 0; p--) if (M[N.exit_wait_p1 + p]) { M[N.stick_p1 + p] = 0x1F; M[N.dir_p1 + p] = 15; }
};

// ---- the players
P.players_walk = () => {
  for (let p = 1; p >= 0; p--) {
    if (!M[N.player_state + p]) continue;
    const d = M[N.dir_p1 + p];
    if (!(d & 4)) { M[N.player_world_x + p]--; M[N.player_screen_x + p]--; }
    if (!(d & 8)) { M[N.player_world_x + p]++; M[N.player_screen_x + p]++; }
    if (!(d & 1)) { M[N.player_world_y + p]--; M[N.player_screen_y + p]--; }
    if (!(d & 2)) { M[N.player_world_y + p]++; M[N.player_screen_y + p]++; }
  }
};
P.players_screen_pos = () => {
  for (let p = 1; p >= 0; p--) {
    M[N.player_screen_x + p] = M[N.player_world_x + p] - M[N.scroll_x_units];
    M[N.player_screen_y + p] = M[N.player_world_y + p] - M[N.scroll_y_units];
  }
};
P.players_sprites = () => {
  for (let p = 1; p >= 0; p--) {
    const state = M[N.player_state + p];
    if (!state) { M[N.player_sprite_x + p] = M[N.player_sprite_y + p] = M[N.player_x_high + p] = 0; continue; }
    const step = state & 0x80 ? 0 : M[N.player_anim + p];
    const facing = M[N.facing_of_dir + ((M[N.facing_hold + p] || M[N.stick_p1 + p]) & 15)];
    if (!(facing & 0x80)) M[N.player_facing + p] = facing;
    M[0x43FE + p] = M[0x47FE + p] = M[N.anim_frames + step] + M[N.player_shapes + p] + M[N.player_facing + p];
    M[N.player_sprite_y + p] = 2 * M[N.player_screen_y + p] + 0x33;
    const x = (2 * M[N.player_screen_x + p] & 255) + 0x34;
    M[N.player_sprite_x + p] = x;
    M[N.player_x_high + p] = x >> 8;
  }
};
P.sprites_place = () => {
  for (let s = 0; s < 6; s++) IO.vicWrite(4 + 2 * s, M[N.sprite_x + s]);
  for (let s = 0; s < 6; s++) IO.vicWrite(5 + 2 * s, M[N.sprite_y + s]);
  let high = 2;
  for (let s = 5; s >= 0; s--) if (M[N.sprite_x_high + s]) high |= M[N.sprite_x_bits + s];
  IO.vicWrite(0x10, high);
  for (let s = 3; s >= 0; s--) M[0x43FA + s] = M[0x47FA + s] = M[N.sprite_ptrs + s];
  IO.vicWrite(0x1D, IO.vicRead(0x1D) & 3);
  IO.vicWrite(0x1C, IO.vicRead(0x1C) | 0xFC);
  IO.vicWrite(0x15, M[N.sprites_on]);
  for (const p of [0, 1]) {
    const c = M[N.hero_sprite_colours + M[N.player_hero + p]];
    IO.vicWrite(0x2B + p, c);
    IO.vicWrite(0x2D + p, c);
  }
  IO.vicWrite(0x29, M[N.shot_colours]);
  IO.vicWrite(0x2A, M[N.shot_colour_1]);
  IO.vicWrite(0x26, 1);
};

// Neither player leaves the other's screen, or the play area's edges
P.players_keep_close = () => {
  const dirOr = (p, v) => { M[N.dir_p1 + p] |= v; };
  if (!(M[N.player_state] | M[N.player2_state])) return;
  for (let p = 1; p >= 0; p--) {
    const o = M[N.player_other + p];
    const dx = (M[N.player_screen_x + p] - M[N.player_screen_x + o]) & 255;
    if (dx === 0x78) { dirOr(p, 8); dirOr(o, 4); } else if (dx === 0x88) { dirOr(p, 4); dirOr(o, 8); }
    const dy = (M[N.player_screen_y + p] - M[N.player_screen_y + o]) & 255;
    if (dy === 0x48) { dirOr(p, 2); dirOr(o, 1); } else if (dy === 0xB8) { dirOr(p, 1); dirOr(o, 2); }
    const edge = (at, far, low, high) => { const v = at === 0 ? low : at === far ? high : 0; if (v) { orDir(v); dirOr(p, v); } };
    edge(M[N.player_screen_x + p], 0x78, 4, 8);
    edge(M[N.player_screen_y + p], 0x48, 1, 2);
  }
};

// The screen follows a player who nears its edge, unless the other would leave it
P.scroll_follow = () => {
  for (let p = 1; p >= 0; p--) {
    const state = M[N.player_state + p];
    if (state === 0 || state & 0x80) continue;
    const o = M[N.player_other + p], d = M[N.dir_p1 + p];
    const x = M[N.player_screen_x + p], y = M[N.player_screen_y + p], ox = M[N.player_screen_x + o], oy = M[N.player_screen_y + o];
    if (!(d & 4)) P.follow(x < 0x41, ox < 0x71, 4);
    if (!(d & 8)) P.follow(x >= 0x38, ox >= 9, 8);
    if (!(d & 1)) P.follow(y < 0x29, oy < 0x39, 1);
    if (!(d & 2)) P.follow(y >= 0x20, oy >= 8, 2);
  }
};
P.follow = (near, free, bit) => { if (near) M[N.scroll_dir] = free ? M[N.scroll_dir] & 15 & ~bit : M[N.scroll_dir] | bit; };

// ---- a player's step: the eight tiles round it, those that block it, what it touches, the move
const tileAddr = (x, y) => 0x0C00 + ((y & 31) << 5) + (x & 31);
const RING = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]];
P.tile_ring = (x, y) => RING.map(([dx, dy]) => tileAddr(x + dx, y + dy));
P.players_move = () => {
  for (let p = 1; p >= 0; p--) {
    M[N.player_moved + p] = 0;
    const state = M[N.player_state + p];
    if (state === 0 || state & 0x80) continue;
    const keys = M[N.keys_held + p];
    const full = ((keys + M[N.potions_held + p]) & 255) >= M[N.carry_limit + p] ? 1 : 0;
    M[N.hands_full] = full;
    M[N.wall_limit] = keys && !(M[N.door_state] | M[N.door_state_p2]) ? 0x11 : 0x13;
    const ring = P.tile_ring(M[N.player_world_x + p] >> 3, M[N.player_world_y + p] >> 3);
    P.block_dirs(ring, M[N.dir_p1 + p]);
    M[N.dir_p1 + p] |= M[N.blocked_dirs];
    P.touch_check(p, ring, M[N.dir_p1 + p]);
    P.player_step(p);
    P.exit_check(p, ring);
  }
};
P.block_dirs = (ring, dir) => {
  M[N.ring_exit] = 0xFF;
  M[N.blocked_dirs] = 0;
  for (let i = 7; i >= 0; i--) {
    const d = M[N.dir_of_ring + i];
    if (d === 0) { P.tile_blocks(ring, i); continue; }
    if (d !== dir) continue;
    // a diagonal: its two sides, and the corner when neither blocks
    P.tile_blocks(ring, (i - 1) & 7);
    P.tile_blocks(ring, (i + 1) & 7);
    if ((dir | M[N.blocked_dirs]) === dir) P.tile_blocks(ring, i);
  }
};
P.tile_blocks = (ring, i) => {
  const t = M[ring[i]] & 0x7F;
  if (t === 0 || t === 0x31 || t === 0x36 || t === 0x2F) return;
  if (t !== 0x30) {
    if (t >= M[N.wall_limit] && t < 0x2F) {
      if (t === 0x1F || t === 0x16 || t === 0x17) { if (!M[N.hands_full]) return; } else if (t < 0x20) return;
      else M[N.ring_exit] = 2 * i;
    }
  } else M[N.ring_exit] = 2 * i;
  M[N.blocked_dirs] |= M[N.ring_dir_bits + i];
};
P.touch_check = (p, ring, dir) => {
  for (let i = 7; i >= 0; i--) {
    if (M[N.ring_stick + i] !== dir) continue;
    const t = M[ring[i]];
    if (t < 0x11) continue;
    M[N.player_under + p] = M[N.level_name + p] = t;
    M[0xC0 + 2 * p] = ring[i];
    M[0xC1 + 2 * p] = ring[i] >> 8;
    return;
  }
};
P.exit_check = (p, ring) => {
  const i = M[N.ring_exit] >> 1;
  if (M[N.ring_exit] & 0x80 || (M[N.stick_p1 + p] & 15) !== M[N.ring_stick + i]) return;
  M[0xC0 + 2 * p] = ring[i];
  M[0xC1 + 2 * p] = ring[i] >> 8;
  if (M[ring[i]] === 0x30) M[N.player_moved + p] = 1;
};

// The character map holds the walls too: a player's four cells are marked in it
P.cell_addr = (x, y) => 0x3000 | (y >> 2) << 6 | x >> 2;
const FOUR = [0, 1, 0x40, 0x41];
P.cells_free = c => FOUR.every(o => R(c + o) <= 0x5A);
P.cell_mark = c => { for (const o of FOUR) W(c + o, 0x5B); };
P.cell_clear = c => { for (const o of FOUR) W(c + o, 0); };
P.player_step = p => {
  const d = M[N.dir_p1 + p], x = M[N.player_world_x + p], y = M[N.player_world_y + p], here = P.cell_addr(x, y);
  if (d === 15) {
    if (!M[N.pass_count]) return;
    P.cell_mark(here);
  } else {
    const there = P.cell_addr((x + M[N.dir_dx + d]) & 255, (y + M[N.dir_dy + d]) & 255);
    if (!P.cells_free(there)) { M[N.dir_p1 + p] = 15; return; }
    if (M[N.player_under + p] !== 0x36) P.cell_mark(there);
    P.cell_clear(here);
  }
  M[N.player_under + p] = 0;
};

// ---- the shots in flight
P.shots_move = () => {
  for (let s = 3; s >= 0; s--) {
    const type = M[N.shot_type + s];
    if (type === 0) continue;
    if (type & 0x80) { P.shot_clear(s); continue; }
    if (type === 6) { P.rock_fly(s); continue; }
    const d = M[N.shot_dir + s];
    if (type === 1 && (M[N.frame_count] & 3) === 0) M[N.sprite_ptrs + s] = ((M[N.sprite_ptrs + s] + M[N.axe_spin + d]) & 7) | M[N.shot_shapes + s];
    M[N.shot_x + s] += M[N.mon_dx + (d | M[N.shot_speed + s])];
    M[N.shot_y + s] += M[N.mon_dy + (d | M[N.shot_speed + s])];
    P.shot_sprite(s);
  }
};
P.rock_fly = s => {
  if (M[N.frame_count] & 3) return;
  M[N.shot_x + s] -= M[N.rock_step_x + s];
  M[N.shot_y + s] -= M[N.rock_step_y + s];
  P.shot_sprite(s);
  const left = --M[N.rock_steps + s];
  if (M[N.rock_steps + s] === 0) { P.shot_clear(s); return; }
  if (M[N.rock_steps + s] >= M[N.rock_half + s]) {
    if (!(M[N.frame_count] & 4) && M[N.sprite_ptrs + s] !== 0xAF) M[N.sprite_ptrs + s]++;
    M[N.shot_y + s] -= 2;
  } else {
    if (M[N.rock_steps + s] < 6) M[N.sprite_ptrs + s] = (left >> 1) + 0xAD;
    M[N.shot_y + s] += 2;
  }
};

// ---- once a second or so: health, and the players who have run out of it
P.health_tick = () => {
  for (let p = 1; p >= 0; p--) {
    const state = M[N.player_state + p];
    if (state === 0 || state & 0x80) continue;
    if (M[N.exit_wait_p1 + p]) M[N.exit_wait_p1 + p]--;
    M[N.health_lo + p] = P.subBCD(M[N.health_lo + p], 1, 1);
    M[N.health_hi + p] = P.subBCD(M[N.health_hi + p], 0, P.carry);
    if (P.carry) continue;
    M[N.dead_p1 + p]++;
    M[N.health_lo + p] = M[N.health_hi + p] = 0;
    P.player_leaves(p);
  }
  M[N.panel_dirty]++;
  if (M[N.magic_debounce]) M[N.magic_debounce]--;
};
P.deaths = () => {
  for (let p = 1; p >= 0; p--) {
    if (!M[N.dead_p1 + p]) continue;
    M[N.dead_p1 + p] = M[N.health_lo + p] = M[N.health_hi + p] = 0;
    P.player_leaves(p);
  }
  M[N.panel_dirty]++;
};
P.player_leaves = p => {
  W(N.player_state + p, 0);
  W(N.exit_wait_p1 + p, 0x3C);
  W(N.player_other, 0);
  W(N.player2_other, 1);
  P.drop_tile(p);
  P.inc(N.panel_dirty);
  P.sfx_start(0x0F);
};
// What a player leaves behind: a key, a treasure in a treasure room, or a ghost generator
P.drop_tile = p => {
  const row = R(N.player_world_y + p) >> 3, col = R(N.player_world_x + p) >> 3;
  const tile = M[N.keys_held + p] ? 0x1F : M[N.level_file] >= 0x76 ? 0x13 : 0x22;
  W(tileAddr(col, row), tile);
  const x = R(N.player_world_x + p) & 0xF8, c = P.cell_addr(x, R(N.player_world_y + p) & 0xF8);
  FOUR.forEach((o, i) => W(c + o, M[N.tile_chars + 4 * tile + i]));
  for (const o of FOUR) W((c & 0x2FFF) + o, M[N.tile_colours + 4 * tile]);
};

// ---- the spin into an exit
P.exits_animate = () => { P.exit_spin(1); P.exit_spin(0); };
P.exit_spin = p => {
  const state = M[N.player_state + p];
  if (!(state & 0x80) || state & 0x40) return;
  M[N.facing_hold + p] = M[N.spin_facings + ((M[N.exit_count + p] >> 1 & 7) ^ 7)];
  M[N.exit_count + p]--;
  if (M[N.exit_count + p] & 0x80) {
    M[N.player_shapes + p] -= 0x18;
    M[N.player_state + p] |= 0x40;
    M[N.sprites_on] &= M[N.bits_table_hi + p];
    M[N.player_other] = 0;
    M[N.player2_other] = 1;
    M[N.facing_hold + p] = 0;
  } else if (M[N.exit_count + p] === 0x0F) M[N.player_shapes + p] += 0x18;
};
};
})(typeof window !== 'undefined' ? window : globalThis);
