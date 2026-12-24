// The main program: the start-up, a game from its first player to its last, a level's start and the
// two play loops; the message screens; the panel; treasure rooms.
(function (root) {
'use strict';
(root.GauntletGroups = root.GauntletGroups || {}).flow = function (P) {
const { M, R, W } = P, N = root.GauntletNames, IO = P.io;
const TREASURE = 0x76;                             // the first of the treasure rooms' level files
const cp = a => ({ cp: a });

// ---- waits
P.wait_raster = function* (line) {                 // for the frame's go-ahead, then for the beam
  while (!M[N.main_go]) yield;
  yield cp(0x8BE5);
  W(N.main_go, 0);
  while (IO.vicRead(0x11) & 0x80) yield;
  while (IO.vicRead(0x12) & 0x80) yield;
  while (IO.vicRead(0x12) !== line) yield;
  yield cp(0x8BFA);
};
P.wait_frame_40 = function* () {
  W(N.main_go, 1);
  yield* P.wait_raster(0x40);
  W(N.frame_count_2, 0);
};
P.wait_64_frames = function* () {
  W(N.frame_count, 0xC0);
  while (M[N.frame_count]) yield;
  yield cp(0xAF4F);
};

// ---- the machine
P.irq_install = function* () {
  P.sei();
  IO.ciaWrite(13, 0x7F); IO.cia2Write(13, 0x7F);
  IO.cia2Read(13); IO.ciaRead(13);
  M[0xFFFE] = 0x68; M[0xFFFF] = 0x82; M[0xFFFA] = 0x7F; M[0xFFFB] = 0x82;
  P.cpuPort = 0x35;
  IO.vicWrite(0x19, 1); IO.vicWrite(0x1A, 1);
  yield* P.sprites_init_masks();
  P.cia_timers_start();
};
P.irq_kernal = () => {                             // for the disk
  P.sei();
  IO.ciaWrite(13, 0x7F); IO.cia2Write(13, 0x7F);
  for (const r of [14, 15]) { IO.ciaWrite(r, 8); IO.cia2Write(r, 8); }
  IO.cia2Write(13, 7);
  IO.ciaWrite(4, 0x25); IO.ciaWrite(5, 0x40);
  IO.vicWrite(0x1A, 0);
  W(N.sprites_on, 0);
  IO.vicWrite(0x15, 0);
  IO.vicWrite(0x19, 0x80);
  W(0x0314, 0x31); W(0x0315, 0xEA);
  P.cpuPort = 0x36;
  P.cli();
};
P.cia_timers_start = () => {
  IO.ciaWrite(4, R(N.frame_count)); IO.ciaWrite(5, R(N.frame_count));
  IO.ciaWrite(13, 3); IO.ciaWrite(14, 1); IO.ciaWrite(15, 0x41);
};
P.sprites_init_masks = function* () {
  IO.vicWrite(0x27, 0); IO.vicWrite(0x28, 0);
  for (const a of [0x43F8, 0x43F9, 0x47F8, 0x47F9]) M[a] = 0xA0;
  IO.vicWrite(0x15, R(N.sprites_on));
  IO.vicWrite(0x17, 3);
  IO.vicWrite(0x00, 0x1F); IO.vicWrite(0x02, 0x38);
  IO.vicWrite(0x10, IO.vicRead(0x10) | 2);
  M[N.mask_band] = 0;
  IO.ciaWrite(13, 3);
  W(N.main_go, 1);
  yield* P.wait_raster(0x10);
  P.raster_arm();
};
P.display_off = () => { M[N.d011_copy] &= 0xEF; IO.vicWrite(0x11, IO.vicRead(0x11) & 0xEF); };
P.display_on = () => { M[N.d011_copy] |= 0x10; IO.vicWrite(0x11, IO.vicRead(0x11) | 0x10); };
P.vic_bank = a => {
  IO.cia2Write(2, IO.cia2Read(2) | 3);
  IO.cia2Write(0, (IO.cia2Read(0) & 0xFC) | ((a & 3) ^ 3));
};
P.vic_screen = a => IO.vicWrite(0x18, (IO.vicRead(0x18) & 15) | (a & 15) << 4);
P.vic_font = a => IO.vicWrite(0x18, (IO.vicRead(0x18) & 0xF1) | (a & 7) << 1);
P.clear_screens = () => {
  for (let i = 0; i < 0x400; i++) { IO.colourWrite(i, 0); M[0x4000 + i] = M[0x4400 + i] = 0; }
};

// ---- the start-up and the game. A game over leaves its loop with true
P.main = function* () {
  yield* P.startup();
  for (;;) {
    yield* P.game_start();
    for (;;) {
      yield* P.level_begin();
      if (yield* (M[N.level_file] < TREASURE ? P.play_loop() : P.treasure_loop())) break;
    }
  }
};
P.startup = function* () {
  M[N.music_on] = 0;
  M[N.level_number] = 1;
  yield* P.irq_install();
  if (!M[N.heroes_loaded]) {
    P.irq_kernal();
    P.display_off();
    P.load_files();
    yield* P.irq_install();
    M[N.level8_file] = (P.random() & 0x3F) + 0x0A + P.carry;
  }
  P.cia_timers_start();
  P.display_off();
  yield* P.wait_frame_40();
  P.heroes_load_shapes();
  P.clear_screens();
  P.tune_start(0, 0xFF);                           // whatever A and X held: nothing plays it
  P.sfx_reset();
  yield* P.sprites_init_masks();
  P.game_reset();
  yield* P.wait_64_frames();
  IO.vicWrite(0x16, (IO.vicRead(0x16) & 0xD0) | 0x10);
  W(N.panel_dirty, 1);
  P.vic_bank(1);
  P.vic_screen(0);
  P.vic_font(8);
  M[N.screen_front] = 0;
  P.panel_colours();
  yield* P.wait_frame_40();
  M[N.rooms_countdown] = 5;
  P.display_on();
  yield* P.wait_frame_40();
  P.clear_screens();
  yield* P.screen_clear();
};
P.game_reset = () => {
  IO.vicWrite(0x20, 0);
  for (const a of [0x02, N.keys_held, N.keys_held_p2, N.potions_held, N.potions_held_p2]) M[a] = 0;
  for (const a of [N.facing_hold, N.facing_hold_p2, N.shot_type, N.shot_type_1, N.shot_type_2, N.shot_type_3,
    N.player_state, N.player2_state, N.health_lo, N.health_lo_p2]) W(a, 0);
  for (let i = 0; i < 6; i++) M[N.score_lo + i] = 0;
  M[N.idle_stage] = 0;
  W(N.player_world_x, 0); W(N.player2_world_x, 0);
  const y = R(N.player_world_y);
  W(N.player2_world_y, y);
  for (const a of [N.player_screen_x, N.player2_screen_x, N.player_screen_y, N.player2_screen_y]) W(a, y);
  M[N.idle_count] = 0x1E;
  W(N.health_hi, 0x20); W(N.health_hi_p2, 0x20);
  M[N.freeze_p1] = M[N.freeze_p2] = 15;
};
P.game_start = function* () {
  P.clear_screens();
  yield* P.screen_clear();
  M[N.level_number] = 1;
  yield* P.wait_first_player();
  P.panel_draw_players();
  P.panel_update();
};
P.wait_first_player = function* () {
  P.panel_press_fire_draw();
  P.panel_colours();
  let p;
  P.waiting = true;                                // for the page and the tests: a game is to begin
  for (;;) {
    p = !(M[N.stick_p2] & 0x10) ? 1 : !(M[N.stick_p1] & 0x10) ? 0 : -1;
    if (p >= 0) break;
    yield;
  }
  P.waiting = false;
  yield cp(0xA535);
  M[0x26] = P.seedLine();
  W(N.player_state + p, 1);
  W(N.player_other + p, p);
  P.player_at_start(p);
  P.player_powers_reset(p);
  P.player_mark(p);
};
P.player_at_start = p => {
  const x = M[N.start_x] << 3 & 255, y = M[N.start_y] << 3 & 255;
  W(N.player_world_x + p, x); W(N.player_screen_x + p, x - R(N.scroll_x_units));
  W(N.player_world_y + p, y); W(N.player_screen_y + p, y - R(N.scroll_y_units));
};
P.player_mark = p => P.cell_mark(P.cell_addr(R(N.player_world_x + p), R(N.player_world_y + p)));

P.level_begin = function* () {
  W(N.scroll_dir, 15);
  M[N.pass_count] = 0;
  yield* P.screen_clear();
  yield cp(0x80B2);
  yield* P.level_start();
  yield cp(0x80B5);
  const full = P.level_build();
  yield cp(0x80B8);
  P.exits_pick_one(full);
  P.deaths_first();
  yield cp(0x80BE);
  P.grid_draw();
  P.exits_special();
  yield cp(0x80C4);
  P.monsters_draw_all();
  P.hidden_potion_place();
  yield cp(0x80CA);
  P.extras_place();
  yield cp(0x80CD);
  P.level_place_players();
  yield cp(0x80D0);
  P.shapes_from_1800();
  W(N.scroll_fine_x, 4); W(N.scroll_fine_y, 4);
  W(N.scroll_steps, 8);
  M[N.screen_front] = 0;
  M[N.font_select] = 2;
  IO.vicWrite(0x11, (IO.vicRead(0x11) & 0x70) | 7);
  M[0xFF] = 4;
  P.sprites_hide_digits();
  yield cp(0x80FB);
  P.maze_draw();
  P.maze_colours();
  yield cp(0x8101);
  P.monsters_run();
  yield cp(0x8104);
  W(N.main_go, 1);
  W(N.scroll_done, 1);
  yield cp(0x810E);
  yield* P.wait_raster(0x70);
  P.sfx_start(3);
  P.level_reset_vars();
};
P.level_reset_vars = () => {
  W(N.sprites_on, 0xFF);
  for (const p of [0, 1]) W(N.player_state + p, R(N.player_state + p) & 0x3F);
  W(N.player_shapes, 0xC0); W(N.player2_shapes, 0xE0);
  for (const a of [N.freeze_p1, N.freeze_p2, N.treasures_got, N.treasures_got_p2, N.door_state, N.door_state_p2, N.escaped, N.escaped_p2, N.idle_stage]) M[a] = 0;
  M[N.idle_count] = M[N.idle_reload];
};

// Does somebody still play this level? Not once each player in the game has left it (bit 6 of the
// state) and no leave timer runs
const playing = () => {
  for (const p of [0, 1]) { const s = R(N.player_state + p); if (s && !(s & 0x40)) return true; }
  return (R(N.exit_wait_p1) | R(N.exit_wait_p2)) !== 0;
};
P.play_loop = function* () {
  do {
    yield cp(0x818B);
    yield* P.wait_raster(0x40);
    yield cp(0x8190); P.maze_draw();
    yield cp(0x8193); P.maze_colours();
    yield cp(0x8196); M[N.pass_count]++;
    yield cp(0x8199); P.shots_fire();
    const dir = R(N.scroll_dir), same = dir === M[N.scroll_dir_last];
    M[N.scroll_dir_last] = dir;
    if (same) {                                    // the slower work waits while the scroll changes
      yield cp(0x81A7); P.shots_hit_tiles();
      yield cp(0x81AA); P.shots_hit_players();
      yield cp(0x81AD); P.shots_hit_monsters();
      yield cp(0x81B0); P.magic_keys();
      yield cp(0x81B3); P.generators_run();
      yield cp(0x81B6); P.monsters_run();
      yield cp(0x81B9); P.trap_wait();
      yield cp(0x81BC); yield* P.pickups();
      yield cp(0x81BF); P.doors_open_step();
      yield cp(0x81C2); P.panel_update();
      yield cp(0x81C5); P.amulet_flash();
      yield cp(0x81C8); P.idle_timer();
      yield cp(0x81CB); P.players_join();
      yield cp(0x81CE); P.leave_timers();
    }
    yield cp(0x81D1);
  } while (playing());
  return P.game_over_check();
};
P.treasure_loop = function* () {
  for (;;) {
    yield cp(0x8120);
    yield* P.wait_raster(0x40);
    yield cp(0x8125); P.maze_draw();
    yield cp(0x8128); P.maze_colours();
    M[N.pass_count]++;
    yield cp(0x812E); P.shots_fire();
    yield cp(0x8131); P.shots_hit_tiles();
    yield cp(0x8134); P.shots_hit_players();
    yield cp(0x8137); P.shots_hit_monsters();
    const dir = R(N.scroll_dir), same = dir === M[N.scroll_dir_last];
    M[N.scroll_dir_last] = dir;
    if (same) {
      yield cp(0x8145); P.treasure_start();
      yield cp(0x8148); yield* P.pickups();
      yield cp(0x814B); P.panel_update();
    }
    yield cp(0x814E); P.players_join(); P.amulet_flash();
    yield cp(0x8154); P.treasure_clock();
    yield cp(0x8157); P.leave_timers();
    yield cp(0x815A);
    if (!M[N.treasure_time]) break;
    if (playing()) continue;
    if (P.game_over_check()) return true;
    break;
  }
  yield* P.treasure_end();
  return false;
};
P.game_over_check = () => {
  P.inc(N.panel_dirty);
  P.panel_update();
  return !(R(N.player_state) | R(N.player2_state) | R(N.exit_wait_p1) | R(N.exit_wait_p2));
};

// ---- the disk. Seven files are in memory from the start (port/test/lib.js, memory); a level's
// comes when its level does
P.load_files = () => { P.load_level_file(1); };
P.load_level_file = n => {
  M.set(P.files[n - 1], 0x0A00);
  M[N.load_status] = 0x70;                         // the KERNAL's flags after a load with no error
};

// ---- the start of a level
P.level_start = function* () {
  yield* P.sound_wait();
  let file = M[N.level_number];
  if (file >= 8) { file = P.level_pick(); M[N.rooms_countdown]--; }
  M[N.level_file] = file;
  P.exit_targets();
  P.level_name_digits();
  P.irq_kernal();
  P.load_level_file(M[N.level_file]);
  yield* P.irq_install();
  M[N.music_on] = 0;
  M[N.level_number]++;
  P.treasure_clock_set();
  if (M[N.level_file] >= TREASURE) yield* P.treasure_intro();
  else {
    yield* P.screen_clear();
    P.text_row(0);
    P.level_digits_sprites();
    P.print_centred(N.str_level);
    P.print_centred(N.str_level_lower);
    P.level_messages();
  }
  P.hidden_potion_roll();
  yield* P.level_intro();
};
P.level_pick = () => {
  if (M[N.rooms_countdown] === 0) {
    M[N.rooms_countdown] = (P.random() & 3) | 4;
    let r;
    do r = P.random() & 15; while (r >= 11);
    M[N.level_number]--;                           // a treasure room is not a level
    return r + TREASURE;
  }
  if (M[N.level_number] === 8) return M[N.level8_file];
  let r;
  do r = P.random() & 0x7F; while (r < 8 || r >= TREASURE);
  M[N.level8_file] = r;
  return r;
};
P.level_name_digits = () => { [M[N.level_digit_1], M[N.level_digit_2], M[N.level_digit_3]] = P.to_digits(M[N.level_file]); };
P.level_digits_sprites = () => {
  const digits = P.to_digits((M[N.level_number] - 1) & 255);
  for (const s of [2, 1, 0]) {
    W(N.sprite_ptrs + s, (digits[s] & 15) + 0xA2);
    W(N.sprite_x + s, [0xD0, 0xE4, 0xF8][s]);
    W(N.sprite_y + s, 0x6E);
  }
  W(N.sprites_on, 0x1C);
  IO.vicWrite(0x15, 0x1C);
  const c = M[N.hero_sprite_colours + M[N.player_hero]];
  M[N.shot_colours] = M[N.shot_colour_1] = M[N.shot_colour_2] = c;
  M[N.str_level_colour] = M[N.str_level_lower_colour] = c | 8;
};
// After levels 1 and 4 an exit in the right place skips ahead, to 4 or 8
P.exit_targets = () => {
  const level = M[N.level_number];
  if (level !== 2 && level !== 5) return;
  for (const x of [2, 0]) M[N.exit_choice + x] = P[level === 2 ? 'exit_choice_l1' : 'exit_choice_l4'](x);
  const to = Math.max(M[N.exit_choice], M[N.exit_choice_p2]);
  M[N.level_number] = to;
  M[N.level_file] = to < 8 ? to : P.level_pick();
};
const tookExit = (x, a) => R(0xC0 + x) === (a & 255) && R(0xC1 + x) === a >> 8;
P.exit_choice_l1 = x => (tookExit(x, 0x0C3F) ? 8 : tookExit(x, 0x0FFF) ? 4 : M[N.level_number]);
P.exit_choice_l4 = x => (tookExit(x, 0x0E3F) ? 8 : M[N.level_number]);
P.level_intro = function* () {
  P.music_init(N.tune_jingle);
  W(N.tune_wanted, 1);
  M[N.music_on] = 1;
  do { yield* P.wait_frame_40(); P.music_play(); } while (M[N.music_on]);
};
P.level_place_players = () => {
  const flags = M[N.level_flags];
  const at = (start, half, last, wraps) => {       // the screen's corner, inside the map unless it wraps
    let v = start - half;
    if (v < 0 && !wraps) v = 0;
    v &= 255;
    return v > last && !wraps ? last : v;
  };
  const x = 2 * at(M[N.start_x], 8, 0x10, flags & 0x80) & 255;
  W(N.map_x, x); W(N.map_x_prev, x); W(N.scroll_x_units, x << 2);
  const y = 2 * at(M[N.start_y], 5, 0x17, flags & 0x40) & 255;
  W(N.map_y, y); W(N.map_y_prev, y); W(N.scroll_y_units, y << 2);
  for (const p of [1, 0]) {
    if (!R(N.player_state + p)) continue;
    if (p === 0 && R(N.player2_state)) { P.join_beside(0); return; }
    P.player_at_start(p);
  }
  W(N.player_other, 0);
  W(N.dead_p1, 0); W(N.dead_p2, 0);
  W(N.player2_other, 1);
  if (R(N.player_state) & 1 && R(N.player2_state) & 1) { W(N.player_other, 1); W(N.player2_other, 0); }
  W(N.player_facing, 4); W(N.player2_facing, 4);
};

// ---- a player joins, in play
P.players_join = () => {
  if (!(R(N.player_state) | R(N.player2_state))) return;
  for (let p = 1; p >= 0; p--) if (!R(N.player_state + p) && !(R(N.stick_p1 + p) & 0x10)) { P.join_beside(p); return; }
};
P.join_beside = p => {
  M[N.freeze_p1] = M[N.freeze_p2] = 15;
  if (!P.join_spot(p)) {
    M[N.freeze_p1] = M[N.freeze_p2] = 0;
    P.sfx_start(0x0D);
    return;
  }
  const x = M[N.tile_cur_x] & 0xF8, y = M[N.tile_cur_y] & 0xF8;
  W(N.player_world_x + p, x); W(N.player_screen_x + p, x - R(N.scroll_x_units));
  W(N.player_world_y + p, y); W(N.player_screen_y + p, y - R(N.scroll_y_units));
  W(N.player_state + p, 1);
  W(N.player_other + p, p ^ 1);
  W(N.player_other + (p ^ 1), p);
  P.player_mark(p);
  P.panel_draw_players();
  M[N.freeze_p1] = M[N.freeze_p2] = 0;
};
P.join_spot = p => {
  for (let i = 3; i >= 0; i--) { M[N.monster_cur] = i; if (P.join_test(p ^ 1, i)) return true; }
  return false;
};
P.join_test = (o, i) => {
  const x = (R(N.player_world_x + o) + M[N.join_offsets_x + i]) & 255, y = (R(N.player_world_y + o) + M[N.join_offsets + i]) & 255;
  M[N.tile_cur_x] = x; M[N.tile_cur_y] = y;
  return R(0x0C00 + ((y >> 3) << 5) + (x >> 3)) === 0;
};
// A player who has gone: its panel empties while the timer runs, then asks for fire again
P.leave_timers = () => {
  for (let p = 1; p >= 0; p--) {
    if (R(N.player_state + p)) continue;
    P.inc(N.panel_dirty);
    if (!R(N.exit_wait_p1 + p)) continue;
    W(N.health_lo + p, 0); W(N.health_hi + p, 0);
    for (let i = 0; i < 4; i++) M[0x437E + M[N.panel_misc + p] + i] = 0x10;
    if (P.dec(N.exit_wait_p1 + p)) continue;
    W(N.dead_p1 + p, 0); W(N.health_lo + p, 0);
    M[N.score_lo + p] = M[N.score_mid + p] = M[N.score_hi + p] = 0;
    W(N.health_hi + p, 0x20);
    P.inc(N.panel_dirty);
    P.player_powers_reset(p);
    P.panel_press_fire_draw();
    P.panel_colours();
  }
};

// ---- the panel, on the screen at $4000 whatever the maze shows
P.panel_draw_players = () => {
  for (let p = 1; p >= 0; p--) {
    if (M[N.keys_held + p] | M[N.potions_held + p]) continue;
    if (!R(N.player_state + p)) continue;
    const name = N.hero_names + 16 * M[N.player_hero + p], col = M[N.panel_columns + p] - 15;
    for (let i = 15; i >= 0; i--) {
      M[0x4324 + col + i] = M[name + i] - 0x20;
      M[0x434C + col + i] = M[N.panel_legend + i] - 0x20;
      M[0x4374 + col + i] = M[N.panel_start_digits + i] - 0x20;
      M[0x439C + col + i] = M[N.panel_blank_row + i] - 0x20;
    }
  }
  M[N.player_cur] = 0xFF;
  for (let a = 0x43FA; a <= 0x43FF; a++) W(a, 0xA1);
};
P.panel_press_fire_draw = () => {
  for (let p = 1; p >= 0; p--) {
    if (R(N.player_state + p)) continue;
    const col = M[N.panel_columns + p] - 15;
    for (let i = 63; i >= 0; i--) M[0x4324 + col + 40 * (i >> 4) + (i & 15)] = M[N.panel_press_fire + i];
  }
  M[N.player_cur] = 0xFF;
};
P.panel_colours = () => {
  IO.vicWrite(0x21, 0); IO.vicWrite(0x22, 11); IO.vicWrite(0x23, 1);
  for (let i = 19; i >= 0; i--) for (const p of [0, 1]) {
    if (R(N.player_state + p)) continue;
    const c = M[N.hero_colours + M[N.player_hero + p]];
    for (let row = 0; row < 4; row++) IO.colourWrite(0x320 + 20 * p + 40 * row + i, c);
  }
  IO.vicWrite(0x26, 1); IO.vicWrite(0x25, 10);
};
P.panel_update = () => {
  if (!R(N.panel_dirty)) return;
  P.panel_digits(1);
  W(N.panel_dirty, 0);
  P.panel_digits(0);
};
P.panel_digits = p => {
  if (!R(N.player_state + p)) return;
  const at = M[N.panel_misc + p];
  const two = (col, a, read) => { M[at + col] = read(a) >> 4 | 0x10; M[at + col + 1] = read(a) & 15 | 0x10; };
  const own = a => M[a];
  two(0x4375, N.score_hi + p, own); two(0x4377, N.score_mid + p, own); two(0x4379, N.score_lo + p, own);
  two(0x437E, N.health_hi + p, R); two(0x4380, N.health_lo + p, R);
};

// ---- the message screens
P.sprites_hide_digits = () => { for (let s = 0; s < 3; s++) { W(N.sprite_x + s, 0); W(N.sprite_y + s, 0); } };
P.screen_clear = function* () {
  W(N.scroll_fine_y, 7); W(N.scroll_fine_x, 0);
  P.sprites_hide_digits();
  yield* P.text_screen();
};
P.text_screen = function* () {
  M[N.freeze_p1] = M[N.freeze_p2] = 15;
  for (let s = 0; s < 4; s++) W(N.shot_type + s, 0);
  for (let s = 2; s < 6; s++) W(N.sprite_y + s, 0);
  for (let s = 0; s < 4; s++) M[N.shot_colours + s] = 6;
  yield* P.wait_frame_40();
  while (M[N.scroll_dir] !== 15) yield;
  yield cp(0xAFAC);
  for (let i = 0; i < 0x300; i++) { IO.colourWrite(i, 0); M[0x4000 + i] = 0; }
  for (let i = 0x1F; i >= 0; i--) { M[0x4300 + i] = 0; IO.colourWrite(0x300 + i, 0); }
  M[N.screen_front] = 0;
  W(N.sprites_on, 0);
  M[N.font_select] = 8;
  yield cp(0xAFDF);
  P.vic_font(8);
  yield* P.wait_frame_40();
  yield* P.wait_frame_40();
};
// Text goes in rows: P.row is the row the next string goes on, as an offset into the screen
P.row = 0;
P.text_row = x => { P.row = (M[N.text_rows_screen + x] | M[N.text_rows_screen_hi + x] << 8) - 0x4000; };
P.text_row_players = () => P.text_row((R(N.player_state) + R(N.player2_state)) & 2);
P.text_next_row = () => { P.row += 40; };
P.text_rows_down = x => { P.row += 40 * (x + 1); };
P.print_centred = a => {                           // a length, a colour and the characters
  const n = M[a], c = M[a + 1], at = P.row + ((40 - n) >> 1);
  M[0xFB] = a + 2; M[0xFC] = (a + 2) >> 8;         // the pointer's high byte is read again: monster_spawn
  M[N.print_colour] = c;
  for (let i = 0; i < n; i++) { M[0x4000 + at + i] = M[a + 2 + i] - 0x20; IO.colourWrite(at + i, c); }
  P.text_next_row();
};
P.hero_name = p => { const i = N.hero_name_ptrs + 2 * M[N.player_hero + p]; return M[i] | M[i + 1] << 8; };
P.print_hero_name = p => { P.print_centred(P.hero_name(p)); P.text_next_row(); };
P.to_digits = n => {
  const h = Math.floor(n / 100), t = Math.floor((n - 100 * h) / 10);
  return [0x30 + h, 0x30 + t, 0x30 + n - 100 * h - 10 * t];
};
P.level_messages = () => {
  P.text_row(2);
  P.text_rows_down(10);
  if (M[N.level_flags] & 1) P.print_centred(N.str_shots_hurt);
  if (M[N.level_flags] & 2) P.print_centred(N.str_shots_stun);
};

// ---- treasure rooms
P.treasure_intro = function* () {
  yield* P.screen_clear();
  P.text_row(0);
  P.text_next_row();
  P.print_centred(N.str_treasure_room);
  P.text_next_row();
  P.print_centred(N.str_treasure_room_top);
  P.print_centred(N.str_treasure_room_bottom);
  P.treasure_clock_set();
  P.level_messages();
  M[N.treasure_tune_due] = 1;
};
P.treasure_clock_set = () => {
  const i = P.timer(4) & 15;
  W(N.sprite3_ptr, M[N.treasure_units + i]);
  W(N.sprite_ptrs, M[N.treasure_tens + i]);
  M[N.treasure_time] = M[N.treasure_times + i];
};
P.treasure_start = () => {
  if (!M[N.treasure_tune_due]) return;
  M[N.treasure_tune_due] = 0;
  P.tune_start(0, N.tune_treasure >> 8);
  P.sfx_reset();
  W(N.tune_wanted, 1);
  W(N.tune_on, 1);
  W(N.sprite_x, 0xA8); W(N.sprite3_x, 0xBC);
  W(N.sprite_y, 0x36); W(N.sprite3_y, 0x36);
};
P.treasure_clock = () => {
  M[N.treasure_tick]--;
  if (!(M[N.treasure_tick] & 0x80)) return;
  M[N.treasure_tick] = 11;
  M[N.treasure_time]--;
  let units = R(N.sprite3_ptr) - 1;
  if (units < 0xA2) {
    const tens = R(N.sprite_ptrs) - 1;
    W(N.sprite_ptrs, tens < 0xA2 ? 0xAB : tens);
    units = 0xAB;
  }
  W(N.sprite3_ptr, units);
};
P.treasure_end = function* () {
  P.sfx_start(0x10);
  for (let p = 1; p >= 0; p--) if (!M[N.escaped + p]) M[N.treasures_got + p] = 0;
  yield* P.screen_clear();
  P.text_row_players();
  P.treasure_result(0);
  P.treasure_result(1);
  yield* P.sfx_wait();
  W(N.tune_on, 0);
  W(N.tune_wanted, 0);
  M[N.treasure_tune_due] = 0;
  P.tune_start(0, N.tune_treasure >> 8);
  P.sfx_reset();
  yield* P.wait_64_frames();
};
P.treasure_result = p => {
  M[N.player_cur] = p;
  if (!R(N.player_state + p)) return;
  const got = M[N.treasures_got + p], c = M[N.hero_colours + M[N.player_hero + p]];
  if (!got) {
    M[N.str_no_bonus_colour] = M[N.str_you_lose_colour] = c;
    P.print_hero_name(p);
    P.print_centred(N.str_no_bonus);
    P.text_next_row();
    P.print_centred(N.str_you_lose);
  } else {
    M[N.str_treasures_colour] = M[N.str_bonus_colour] = c;
    const [, tens, units] = P.to_digits(got);
    M[N.treasures_digit_1] = M[N.bonus_digit_1] = tens;
    M[N.treasures_digit_2] = M[N.bonus_digit_2] = units;
    M[N.score_mid + p] = P.addBCD((tens & 15) << 4 | units & 15, M[N.score_mid + p], 0);
    M[N.score_hi + p] = P.addBCD(M[N.score_hi + p], 0, P.carry);
    W(N.panel_dirty, 1);
    P.print_hero_name(p);
    P.print_centred(N.str_treasures);
    P.text_next_row();
    P.print_centred(N.str_bonus);
  }
  P.text_rows_down(2);
};
};
})(typeof window !== 'undefined' ? window : globalThis);
