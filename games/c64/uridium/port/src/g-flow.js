// The program from its first instruction: the start-up ($0900-$0A1F), the title's round, a game's
// turns and lives ($0A20-$0E22), the launch, the landing, the fuel rod chamber and the take-off
// ($114E-$17F7), the pause and the Manta's end.
(function (root) {
'use strict';
const N = root.UridiumNames;
const RANDOM = 0x0800;                             // the table of random bytes, a page
root.UridiumGroups.flow = function (P) {
  const M = P.M, io = P.io, vic = (r, v) => io.vicWrite(r, v);
  const req = (...n) => n.forEach((x, v) => { if (x !== null) P.store(N.sound_req + v, x); });
  const mode = m => P.store(N.sound_mode, m);
  const print = (...at) => at.forEach(a => P.print_string(a));
  const vector = a => { P.store(0xFFFE, a); P.store(0xFFFF, a >> 8); };
  const print2scores = () => { for (const c of [0x1F, 1]) { M[0xB1B9] = c; P.print_score(); } };

  // --- start-up
  P.game_start = () => {
    P.sei();
    vic(0x11, 0x0B); vic(0x21, 0xF0); vic(0x20, 0xF0);
    P.cpuPort = 0x24;
    M.fill(0, 2, 0x100);
    const copy = (from, to, pages) => { P.setWord(N.copy_src, from); P.setWord(N.copy_dst, to); P.copy_pages(pages); };
    copy(0x8000, 0xE000, 0x20); copy(0xA000, 0xC000, 0x10);
    copy(0x7C00, 0xD200, 2); copy(0x5C00, 0xD400, 12);
    copy(0x4800, 0xA600, 4); copy(0x7400, 0xAA00, 4);
    P.setWord(N.copy_src, 0x1000); P.setWord(N.copy_dst, RANDOM); P.copy_bytes(0);
    P.spread_font();
    P.copy_logo_glyphs();
  };
  // the status font, eight rows a character, to sixteen with every other row blank
  P.spread_font = () => {
    for (let c = 0; c < 128; c++) {
      const top = 0x7000 + 8 * c, g = M.slice(top, top + 8);
      for (let y = 0; y < 8; y++) { M[top + y] = y & 1 ? 0 : g[y >> 1]; M[top + 0x400 + y] = y & 1 ? 0 : g[4 + (y >> 1)]; }
    }
    P.setWord(N.ptr_a, 0x7400); P.setWord(N.ptr_b, 0x7800);
    M[N.count] = 0; M[N.tmp1] = 0xFF; M[N.tmp2] = 0;
  };
  P.copy_logo_glyphs = () => {
    for (const [from, to, n] of [[0x7800, 0x7188, 72], [0x7850, 0x7588, 72], [0x7848, 0x73E8, 8], [0x7898, 0x77E8, 8]]) M.copyWithin(to, from, from + n);
  };
  P.restart = () => {
    P.sei();
    P.cpuPort = 0x25; M[1] = 0x35;
    io.cia2Write(2, io.cia2Read(2) | 3); io.cia2Write(0, io.cia2Read(0) & 0xFC | 2);
    P.init_vars();
    P.setWord(0xFFFE, 0x3F93);
    for (const a of [0x8000, 0x8002, 0xFFFC]) P.setWord(a, 0x099D);
    P.setWord(N.hw_vectors, 0x3FD6);
    vic(0x1A, 1); vic(0x12, 0x80);
    io.ciaWrite(13, 0x7F); io.cia2Write(13, 0x7F); io.ciaRead(13); io.cia2Read(13);
    P.thicken_shapes();
    P.setWord(N.ptr_d, 0x4800); P.fill_rows(4, 0x30);
    print2scores();
    M[N.players] = 1;
    P.cli();
  };
  // the shadows: the Manta's frames with both pixels of a pair set where either is
  P.thicken_shapes = () => {
    let v = 0;
    for (let a = 0x5000; a < 0x5C00; a++) { v = M[a]; M[a + 0xC00] = v | (v & 0xAA) >> 1 | (v & 0x55) << 1; }
    M[N.tmp0] = (v & 0xAA) >> 1;
    P.setWord(N.ptr_c, 0x5C00); P.setWord(N.ptr_d, 0x6800);
  };
  P.main = function* () {
    P.game_start();
    P.restart();
    for (;;) {
      try { yield* P.title(); yield* P.game(); } catch (e) { if (!P.isJump(e)) throw e; }
    }
  };

  // --- the title's round, until fire
  const both = () => { P.setWord(0xB025, 0xDC00); P.setWord(0xB028, 0xDC01); };
  P.title = function* () {
    M[N.playfield_bg] = 0xF0;
    both();
    for (let y = 0x26; y >= 0; y--) {
      const c = M[N.status_colours_1 + y];
      P.wr(0xD800 + y, c); P.wr(0xD828 + y, c & 0xF7);
      P.wr(0xD850 + y, M[N.status_colours_2 + y]); P.wr(0xD878 + y, M[N.status_colours_3 + y]);
    }
    print(N.str_player1_label, N.str_player2_label);
    P.colour_icons();
    P.build_message();
    M[N.status_msg] = 3;
    for (;;) {
      yield* P.use_title_irq();
      vic(0x15, 0); M[N.game_mode] = M[N.difficulty] = 0;
      mode(0x11);
      P.clear_playfield(0x30);
      P.colour_rows(0xD8A0, N.colours_title, 0x14);
      print(N.str_hewson, N.str_presents, N.str_logo_title, N.str_copyright, N.str_designed, N.str_author, N.str_status_blank);
      yield* P.title_page();
      if (!M[N.fire]) return;
      M[N.level] = 0; M[N.tries] = 15;
      yield* P.level_setup();
      M[N.speed] = 0xFC;
      yield* P.message_page();
      if (!M[N.fire]) return;
      yield* P.use_title_irq();
      P.clear_playfield(0x30);
      P.colour_rows(0xD8A0, N.colours_launch, 0x14);
      print(N.str_hall_of_fame, 0x35F0, 0x3606, 0x361C, 0x3632, 0x3648, 0x365E, 0x3674, 0x368A);
      yield* P.title_page();
      if (!M[N.fire]) return;
      print(N.str_demo);
      mode(0x13);
      yield* P.demo();
      if (!M[N.fire]) return;
    }
  };

  // --- a game, until no player has a life left
  P.game = function* () {
    P.new_game();
    while (P.next_turn()) do { yield* P.start_life(); yield* P.play_loop(); } while (yield* P.life_over());
  };
  P.new_game = () => {
    for (let x = 8; x >= 0; x--) M[N.player1_state + x] = M[N.player2_state + x] = M[N.score + x] = M[N.player_template + x];
    mode(0x12);
    M[N.player] = 2; P.print_lives();
    M[0x3F4A] = 0x2F;
    M[N.player] = 1; M[N.game_mode] = 2; M[N.tries] = 9;
    print2scores();
  };
  // whose turn it is; false for the title
  P.next_turn = () => {
    const load = n => {
      for (let x = 8; x >= 0; x--) M[N.score + x] = M[(n === 1 ? N.player1_state : N.player2_state) + x];
      M[0xB1B9] = n === 1 ? 1 : 0x1F;
      return M[N.lives] !== 0;
    };
    const two = M[N.players] !== 1;
    if (two && M[N.player] !== 1) {
      if (!load(2)) { M[N.player]--; if (!M[0x0255]) return false; load(1); }
    } else if (!load(1)) {
      if (!two) return false;
      M[N.player]++;
      if (!M[0x0265]) return false;
      load(2);
    }
    if (!M[N.players]) for (const a of [0xB025, 0xB028]) P.setWord(a, M[N.player] === 1 ? 0xDC01 : 0xDC00);
    return true;
  };
  const whichPlayer = () => print(M[N.player] === 1 ? N.str_player_1 : N.str_player_2);
  P.start_life = function* () {
    yield* P.use_title_irq();
    print(N.str_status_blank);
    P.print_lives();
    P.status_colours();
    vic(0x15, 0);
    P.clear_playfield(0x30);
    P.colour_rows(0xD8A0, N.colours_life, 13);
    print(N.str_game_on);
    whichPlayer();
    M[0x37FB] = M[N.lives] >> 4 || 0x30; M[0x37FC] = M[N.lives] & 15;
    print(N.str_lives_left, N.str_logo_status);
    vic(0x26, 0xF1); vic(0x25, 0xFE);
    P.sprite_from_record(0x32CC);
    yield* P.wait_fire_release();
    P.stir_random();
    req(3, 4, 5);
    M[N.frame] = 0xBF;
    for (;;) {
      yield* P.frame_tick();
      if (!M[N.fire] || !M[N.frame]) break;
      yield* P.pause_check();
      P.sprite_get();                              // the Manta turning over
      if (P.inc(N.spr_shape) >= 0x50) M[N.spr_shape] = 0x40;
      P.sprite_put();
    }
    mode(0x12);
    P.sei();
    yield { cp: 0x0CDC };
    P.sound_frame();
    P.cli();
    yield* P.level_setup();
    P.waves_start();
    yield* P.launch_sequence();
    vic(0x2E, M[N.level_mc2]);
    P.set_limits();
  };
  P.set_limits = () => { for (let y = 7; y >= 0; y--) M[N.vy_min + y] = M[N.manta_limits_table + y]; };
  P.level_setup = function* () {
    P.index_pieces();
    P.setWord(N.map_pos, 0x0040); M[N.playfield_bg] = 0xF1;
    P.build_map();
    P.clear_piece_index();
    P.level_colours();
    P.make_stars();
    P.draw_map(); P.draw_stars(); P.star_rows();
    vic(0x25, 0xFB);
    for (const a of [N.manta_vy, N.speed, N.push, N.anim_climbs, N.manta_request, N.speed_size, N.manta_lost]) M[a] = 0;
    M[N.speed_frac] = 0xFF; M[N.manta_height] = 0x10; M[N.manta_state] = 5; M[N.manta_frame] = 0x59; M[N.manta_y] = 0x98;
    M[N.fire_state] = 1; M[N.fire_hold] = M[0x2936];
    vic(0x2E, M[N.level_mc2]);
    M[0x3F4A] = 0x2F;
    yield* P.use_play_irq();
  };

  // --- play
  const ROTATING = { 0x22D3: 'status_line', 0x1A75: 'wave_control', 0xB1B4: 'print_score', 0x2B6D: 'pause_check', 0x2BBE: null, 0x1F7F: 'spawn_mine', 0x2524: 'port_colour' };
  P.play_loop = function* () {
    do {
      yield* P.flagClear(0x0CFD);
      P.draw_bullets(); P.scroll_step(); P.draw_map(); P.draw_stars(); P.draw_ports(); P.enemies_frame();
      M[N.frame]++;
      P.read_stick();
      const y = M[N.frame] & 7;
      M[0x0D26] = M[N.rotating_lo + y]; M[0x0D27] = M[N.rotating_hi + y];
      const turn = ROTATING[P.word(0x0D26)];
      if (turn === 'pause_check') yield* P.pause_check(); else if (turn) P[turn]();
      P.fire_control(); P.manta_vertical(); P.manta_speed(); P.manta_limits(); P.manta_animate();
      P.landing_check();
      if (M[N.landing] & 0x80) { yield* P.dreadnought_destruct(); M[N.manta_lost] = 0; return; }
    } while (!M[N.manta_lost]);
  };
  // true when the same player goes on, at the next Dreadnought
  P.life_over = function* () {
    if (M[N.next_level] !== M[N.level]) {
      M[N.level] = M[N.next_level];
      if (M[N.level] >= 16) {
        M[N.level] = M[N.next_level] = 1;
        if (M[N.difficulty] + 0x10 < 0x40) M[N.difficulty] += 0x10;
      }
      M[N.wave_index] = 0;
      return true;
    }
    yield* P.manta_explodes();
    M[N.wave_index] = M[N.wave_index] - 4 & 0x80 ? 0 : M[N.wave_index] - 4;
    M[N.lives] -= M[N.lives] & 15 ? 1 : 7;         // in decimal
    if (!M[N.lives]) {
      P.print_lives();
      yield* P.use_title_irq();
      P.clear_playfield(0x30);
      P.colour_rows(0xD8A0, N.colours_game_over, 10);
      whichPlayer();
      print(N.str_game_over, N.str_status_blank);
      req(0x1C, 0x1D, 0x1E);
      M[N.frame] = 0x90;
      do yield* P.frame_tick(); while (M[N.fire] && M[N.frame]);
      yield* P.wait_fire_release();
      yield* P.enter_hiscore();
    }
    P.print_lives();
    const second = M[N.player] !== 1;
    for (let x = 8; x >= 0; x--) M[(second ? N.player2_state : N.player1_state) + x] = M[N.score + x];
    M[N.player] = second || M[N.players] === 1 ? 1 : 2;
    return false;
  };
  P.frame_tick = function* () {
    P.read_stick(); P.status_line();
    yield* P.delay(0x18);
    M[N.frame]++;
  };
  P.wait_frame = function* () {
    yield* P.flagClear(0x291C);
    P.read_stick();
    yield* P.pause_check();
    P.read_keys(); P.status_line();
    M[N.frame]++;
    yield* P.flagSet(0x292E);
  };
  P.use_title_irq = function* () {
    yield* P.flagClear(0x17D0);
    vic(0x21, 0xF0);
    P.sei(); vector(0x3F93); P.cli();
  };
  P.use_play_irq = function* () {
    yield* P.flagClear(0x17E6);
    vic(0x12, 0xFC);
    P.sei(); vector(0x3F00); P.cli();
  };
  P.pause_check = function* () {
    P.read_pause_keys();
    if (M[N.pause_keys] & 0x80) return;
    print(N.str_pause);
    mode(0); M[N.game_mode] = 3;
    do { yield* P.delay(0x1C); P.read_pause_keys(); } while (!(M[N.pause_keys] & 0x80));
    M[N.saved_frame] = M[N.frame]; M[N.frame] = 0;
    do {
      P.read_pause_keys();
      if (!(M[N.pause_keys] & 8)) throw P.jump('title');
      P.read_stick(); P.status_line();
      yield* P.delay(0x18);
      M[N.frame]++;
    } while (M[N.pause_keys] & 0x80 && M[N.fire]);
    do {
      P.read_stick(); P.read_pause_keys();
      print(N.str_status_blank);
      yield* P.delay(0x1C);
    } while (!(M[N.pause_keys] & 0x80) || !M[N.fire]);
    M[N.frame] = M[N.saved_frame];
    mode(0x12); M[N.game_mode] = 2;
  };

  // --- the launch
  const record = i => P.sprite_from_record(M[N.launch_rec_lo + i] | M[N.launch_rec_hi + i] << 8);
  const frames = function* (n) { for (; n > 0; n--) yield* P.wait_frame(); };
  P.launch_sequence = function* () {
    yield* frames(1);
    for (let i = 7; i >= 0; i--) record(i);
    M[N.counter] = 16;
    do yield* frames(1); while (P.dec(N.counter));
    req(6);
    do {                                           // the door
      M[N.spr_num] = 6; P.sprite_get(); M[N.spr_shape]++; P.sprite_put();
      yield* frames(3);
    } while (M[N.spr_shape] < 0x0B);
    yield* frames(1);
    record(8);
    req(null, 7);
    do {                                           // the Manta out of it
      M[N.spr_num] = 6; P.sprite_get(); M[N.spr_x]++; P.sprite_put();
      yield* frames(2);
    } while (M[N.spr_x] < 0xAA);
    P.setWord(N.anim_ptr, 0);
    yield* frames(1);
    req(8, 8, 8);
    do {                                           // and the transporter away, faster and faster
      P.setWord(N.anim_ptr, P.word(N.anim_ptr) - 0x80);
      for (const n of [7, 5, 4, 3, 2, 1, 0]) {
        M[N.spr_num] = n; P.sprite_get();
        const x = M[N.spr_x] + M[N.anim_ptr_hi];
        M[N.spr_x] = x; M[N.spr_xhi] += 0xFF + (x >> 8);
        P.sprite_put();
      }
      M[N.spr_num] = 0xFF;
      yield* frames(1);
    } while (M[N.spr_x] < 0x84);
    vic(0x15, 0x40);
    record(9);
    vic(0x25, M[N.manta_mc]);
  };

  // --- the landing
  P.landing_check = () => {
    const l = M[N.landing];
    if (l === 0) { if (M[P.word(N.wave_list) + M[N.wave_index]] === 0xFF) M[N.landing] = 1; return; }
    if (l !== 1) return;
    if (M[N.under_char] !== 0x6F || M[N.manta_state] !== 1) return P.land_now_flash();
    M[N.landing] = 0x80;
    M[N.fire_hold] = M[0x2936];
    for (let y = 5; y >= 0; y--) if (M[N.enemy_state + y]) { M[N.enemy_state + y] = 6; M[0x4BF8 + y] = 0x14; }
    print(N.str_status_blank);
  };
  P.land_now_flash = () => {
    const f = M[N.frame] & 0x1F;
    if (f === 0) print(N.str_status_blank); else if (f === 0x10) { print(N.str_land_now); req(0x8F); }
  };
  const drawFrame = () => { P.draw_bullets(); P.scroll_step(); P.draw_map(); P.draw_stars(); P.draw_ports(); };
  P.frame_autopilot = function* () {
    yield* P.flagClear(0x13C3);
    drawFrame();
    P.read_stick();
    yield* P.pause_check();
    M[N.stick_h] = M[N.auto_h];
    P.status_line();
    M[N.frame]++;
    P.fire_control(); P.manta_vertical(); P.manta_speed();
  };
  P.frame_coast = function* () {
    yield* P.flagClear(0x13EF);
    drawFrame();
    P.read_stick();
    M[N.stick_v] = M[N.stick_h] = 0;
    M[N.frame]++;
    P.manta_vertical(); P.manta_speed(); P.manta_collide();
  };
  const delays = function* (...ys) { for (const y of ys) yield* P.delay(y); };
  P.dreadnought_destruct = function* () {
    // down onto the runway
    M[N.stick_v] = 0; M[N.auto_h] = 0xFF;
    req(0x92, 0x93);
    do do {
      yield* P.frame_autopilot(); P.manta_animate(); P.enemies_frame();
      M[N.fire_hold] = M[0x2936];
      if (!M[N.speed]) M[N.auto_h] = 0;
    } while (M[N.frame] & 3); while (P.dec(N.manta_height) >= 5);
    M[N.auto_h] = 0; M[N.frame] = 0xA0;
    do { yield* P.frame_autopilot(); P.manta_animate(); } while (M[N.frame]);
    M[N.landing] = io.vicRead(0x15); vic(0x15, 0);
    M[N.tmp0] = 0x1F;
    req(0x14, 6, 0x14);
    do { yield* P.shift_rows_left(); P.shift_rows_right(); } while (P.dec(N.tmp0));
    yield* P.fuel_rod_chamber();
    if (!M[N.countdown]) return yield* P.out_of_time();
    // the bonuses
    yield* P.use_title_irq();
    P.clear_playfield(0x30);
    P.colour_rows(0xD8A0, N.colours_destruct, 0x14);
    print(N.str_destruct);
    req(0x17);
    yield* delays(0, 0, 0);
    print(N.str_formation_bonus);
    req(null, 0x18);
    yield* delays(0, 0);
    const bonus = function* (row, n) { M[N.str_bonus_count] = row; M[N.count] = n; M[N.counter] = 0; yield* P.count_bonus(); };
    yield* bonus(0x0D, M[N.formations]);
    print(N.str_ship_bonus);
    req(null, 0x19);
    yield* delays(0, 0);
    yield* bonus(0x13, M[N.rod_bonus]);
    M[N.frame] = 0xC0;
    do yield* P.frame_tick(); while (M[N.fire] && M[N.frame] & 0x80);
    // the take-off
    M[N.ports] = 0xFF;
    P.copy_tile_set(); P.random_heights(); P.star_rows(); P.level_colours();
    yield* P.use_play_irq();
    vic(0x15, 0xC0);
    req(0x22, 0x23);
    yield* P.frame_autopilot(); P.manta_animate();
    M[N.auto_h] = 1;
    yield* P.delay(0x80);
    for (;;) {
      yield* P.frame_autopilot(); P.manta_animate();
      M[N.fire_hold] = M[0x2936];
      if (M[N.speed] >= 0xFB) continue;
      if (M[N.manta_height] >= 0x18) break;
      M[N.manta_height]++;
    }
    do { yield* P.frame_autopilot(); P.manta_limits(); P.manta_animate(); } while (!(M[N.manta_state] & 4));
    M[N.auto_h] = 0xFF;
    do {
      yield* P.frame_autopilot(); P.manta_limits(); P.manta_animate(); P.print_score();
      if (M[N.map_pos_hi] < 14) P.vaporise_column();
      if (!(P.random() & 0x3F) && M[N.manta_state] === 5) M[N.manta_request] = 0x85;
      if (M[N.speed] >= 7) { M[N.speed] = 7; M[N.speed_frac] = M[N.auto_h] = 0; }
      const r = P.random();
      if (r >= 0xF0) P.store(N.sound_req + (r & 1), 0x1A);
    } while (M[N.map_pos_hi] >= 2);
    M[N.next_level]++; M[N.manta_lost]++;
  };
  P.out_of_time = function* () {
    P.print_lives(); P.star_rows(); P.copy_tile_set(); P.level_colours(); P.draw_map();
    vic(0x15, 0xC0);
    M[N.manta_lost]++;
  };
  // the wipe: the rows drawn off to both sides, a row narrower each time down to nine
  P.shift_rows_left = function* () {
    yield* P.flagClear(0x15D8);
    let s = 0x48A0, c = 0xD8A0, n = 0x1E;
    for (; n >= 9; n--, s += 40, c += 40) {
      for (let y = 1; y < n; y++) { M[s + y - 1] = M[s + y]; P.wr(c + y - 1, P.rd(c + y)); }
      M[s + n - 1] = 0x20; P.wr(c + n - 1, 0xF8);
      P.tick(38 * n + 25);
    }
    P.setWord(N.ptr_c, s); P.setWord(N.ptr_a, c); M[N.count] = n;
  };
  P.shift_rows_right = () => {
    let s = 0x48A0, c = 0xD8A0, n = 0x1D;
    for (; n >= 9; n--, s += 40, c += 40) {
      for (let y = 0x26; y >= n; y--) { M[s + y + 1] = M[s + y]; P.wr(c + y + 1, P.rd(c + y)); }
      P.tick(38 * (0x27 - n) + 47);
    }
    P.setWord(N.ptr_c, s); P.setWord(N.ptr_a, c); M[N.count] = n;
  };
  P.count_bonus = function* () {
    for (;;) {
      const n = M[N.count];
      M[0x3870] = M[0x3875] = Math.floor(n / 10); M[0x3871] = M[0x3876] = n % 10;
      print(N.str_bonus_count);
      if (!M[N.counter]) yield* delays(0, 0, 0);
      M[N.counter]++;
      if (!M[N.count]) return;
      P.add_score(4);
      P.print_score();
      yield* P.delay(0x20);
      M[N.count]--;
    }
  };

  // --- the fuel rod chamber
  const cell = (rows, cols) => {                   // the step's slot on one side
    const s = M[N.rod_step], row = M[rows + s];
    P.setWord(N.ptr_b, (M[N.row_hi + row] << 8 | M[N.row_lo + row]) + M[cols + s]);
    P.setWord(N.ptr_d, (M[N.colour_row_hi + row] << 8 | M[N.row_lo + row]) + M[cols + s]);
  };
  const slot = (at, colour) => {
    const p = P.word(N.ptr_b), d = P.word(N.ptr_d);
    for (let y = 3; y >= 0; y--) { M[p + y] = at === null ? 0x20 : M[at + y]; P.wr(d + y, colour); }
  };
  P.draw_rod_value = () => slot(M[N.rod_lit] === M[N.quit_side] ? N.rod_quit : N.rod_digits, M[N.rod_colours + M[N.rod_step]]);
  P.erase_rod_value = () => slot(null, 0xF0);
  P.two_digits = () => {
    const v = M[N.rod_value];
    M[N.rod_digits] = 0x80 + Math.floor(v / 10); M[0x3929] = 0x80 + v % 10;
  };
  P.fuel_rod_chamber = function* () {
    M[N.playfield_bg] = 0xF0;
    for (const r of [0x21, 0x22, 0x23]) vic(r, 0xF0);
    P.setWord(N.copy_src, 0xA6A0); P.setWord(N.copy_dst, 0x48A0);
    yield* P.flagClear(); yield* P.flagSet(0x1173);
    P.copy_pages(3); P.copy_bytes(0x50);
    P.setWord(N.copy_src, 0xD200); P.setWord(N.copy_dst, 0x7C00);
    P.sei(); P.copy_pages(2); P.cli();
    M[N.count] = 4;
    do {
      yield* P.flagSet(); yield* P.flagClear(0x11A8);
      yield* P.pause_check();
      const y = M[N.count];
      M[N.playfield_bg] = M[N.chamber_fade + y]; vic(0x22, M[0x38E3 + y]); vic(0x23, M[0x38E8 + y]);
      M[N.count]--;
    } while (!(M[N.count] & 0x80));
    yield* delays(0, 0);
    M[N.rod_bonus] = M[N.level];
    M[N.rod_step] = 6; M[N.countdown] = 9;
    M[N.rod_speed] = M[N.frame] = M[N.chamber_speeds + (M[N.difficulty] >> 4) + M[N.level]];
    do {
      yield* P.wait_fire_release();
      M[N.quit_side] = P.random() & 1;
      M[N.rod_value] = M[N.countdown] + M[N.rod_bonus];
      P.two_digits();
      M[N.rod_lit] = P.random() & 1; M[N.rod_flash] = 1;
      do {
        yield* P.flagSet(); yield* P.flagClear(0x120D);
        P.read_stick();
        P.chamber_tick();
        if (!P.dec(N.rod_flash)) {                   // the value and "Quit" change over
          M[N.rod_lit] ^= 1;
          M[N.rod_flash] = M[N.rod_flash_times + M[N.rod_step]];
          M[0x3AFD] = M[N.flash_pitches + M[N.rod_step]] >> (M[N.rod_lit] === M[N.quit_side] ? 1 : 0);
          req(null, 0x16);
        }
        const right = () => cell(N.rod_right_rows, 0x391A), left = () => cell(N.rod_left_rows, 0x390C);
        if (M[N.rod_lit]) { right(); P.draw_rod_value(); left(); } else { left(); P.draw_rod_value(); right(); }
        P.erase_rod_value();
      } while (M[N.countdown] && M[N.fire]);
      if (!M[N.countdown] || M[N.rod_lit] === M[N.quit_side]) break;
      M[N.rod_bonus] = M[N.rod_value];
    } while (P.dec(N.rod_step));
    yield* delays(0, 0, 0);
  };
  P.chamber_tick = () => {
    if (P.inc(N.frame)) return;
    M[N.countdown]--;
    M[0x3AED] = M[N.countdown_pitches + M[N.countdown]];
    req(0x15);
    M[N.frame] = M[N.rod_speed];
    for (const [a, b] of [[0x491C, 0x493A], [0x491D, 0x493B], [0x4944, 0x4962], [0x4945, 0x4963]]) { M[a] -= 2; M[b] = M[a]; }
  };

  // --- the Manta's end: eight pieces thrown out, and the Dreadnought coasting to a stop
  P.manta_explodes = function* () {
    vic(0x15, 0); M[N.push] = 0; M[N.counter] = 6;
    req(0x0C, 0x0C);
    vic(0x26, 0xF8); vic(0x25, 0xF0);
    P.sprite_from_record(0x32E2);
    M[N.spr_y] = M[N.manta_y];
    P.sprite_put();
    for (;;) {
      if (M[N.manta_lost] & 0x80) M[N.speed] = 0;
      if (!(M[N.counter] & 0x80)) {
        M[N.spr_num] = 7; P.sprite_get_all();
        M[N.spr_num] = M[N.counter];
        const x = ((P.random() & 15) - 8 & 255) + M[N.spr_x];
        M[N.spr_x] = x;
        M[N.spr_shape] = 0x30;
        M[N.spr_y] += (P.random() & 15) - 8 - (x > 255 ? 0 : 1);
        P.sprite_put_all();
      }
      yield* P.frame_coast();
      for (let n = 7; n >= 0; n--) {
        M[N.spr_num] = n; P.sprite_get_all();
        if (P.inc(N.spr_shape) >= 0x3B) M[N.spr_on] = 0;
        P.sprite_put_all();
      }
      M[N.spr_num] = 0xFF;
      yield* P.frame_coast(); yield* P.frame_coast();
      const s = M[N.speed];
      if (!s) M[N.speed_frac] = 0;
      else { const v = (s << 8 | M[N.speed_frac]) + (s & 0x80 ? 0x80 : -0x80); M[N.speed_frac] = v; M[N.speed] = v >> 8; }
      if (M[N.game_mode] === 2) P.print_score(); else if (!M[N.fire]) return;
      if (P.dec(N.counter) === 0xF0) return;
    }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
