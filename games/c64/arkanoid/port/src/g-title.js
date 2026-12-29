// The start-up, the title with its drums, the menu, the texts and the escape from the ship: what
// comes before play.
(function (root) {
'use strict';
const N = root.ArkanoidNames;
root.ArkanoidGroups.title = function (P) {
  const M = P.M, io = P.io, t = P.tick;

  // The program, from the loader's jump to $9400. It never ends: a game over, or a key in the
  // attract mode, comes back to main_entry.
  P.main = function* () {
    yield* P.startup();
    for (;;) {
      try { yield* P.main_entry(); } catch (e) { if (!P.isJump(e)) throw e; }
    }
  };
  P.startup = function* () {
    M[1] = 0x35;
    io.ciaWrite(4, 0); io.ciaWrite(5, 0); io.cia2Write(5, 1); io.cia2Write(13, 0x81); io.cia2Read(13); io.ciaWrite(14, 0);
    P.protection_serial_check();
    yield { cp: 0xB9E1 };
    P.mux_init(); P.nmi_timer_init(); P.irq_init();
    M.fill(0x20, N.startup, N.startup + 0x28);       // the start-up wipes itself out
    P.cli();
  };
  // CIA 1's serial port is asked to send bytes until it says it has: a C64 passes, and leaves 9 in
  // protection_status. The check then wipes itself out too, and the plain code at $BA0A is noise
  // from here on.
  P.protection_serial_check = () => {
    io.ciaWrite(4, 1); io.ciaWrite(14, 0xD9);
    P.decrypt_ba0a();
    io.ciaWrite(12, 0);
    M[N.protection_status] = 9;
    M.fill(1, 0x5F40, 0x5F87);
  };
  P.decrypt_ba0a = () => { for (let y = 0x60; y >= 0; y--) M[N.protection_check_plain + y] ^= M[0xA71A + y]; };

  P.main_entry = function* () {
    io.ciaWrite(0, 0x7F); io.ciaWrite(1, 0xFF); io.ciaWrite(2, 0xFF); io.ciaWrite(3, 0);
    io.vicWrite(0x15, 0);
    M[N.current_player] = 0;
    P.sound_reset();
    io.vicWrite(0x16, 0x18);
    P.clear_variables();
    yield* P.title_screen();
    io.sidWrite(0x18, 0x1F);
    yield* P.screen_off_after_tick();
    P.sound_reset();
    P.text_screen_mode();
    yield* P.input_menu();
    P.show_title_picture();
    P.music_start_tune(0x05);
    yield* P.intro_escape_animation();
    yield* P.wait_tune_end();
    M[N.enemy_y] = 0x70; M[N.gate_timer] = 0;
    P.effect(0x22E8);
    P.store(N.frame_ticks, 0);
    do { yield* P.wait_tick(); P.title_sprite_animate(); } while (P.sound_busy());
    yield* P.screen_off_after_tick();
    M[N.mux_ptr_page] = 0xC3; M[N.mux_first_ptr_page] = 0xC3;
    io.vicWrite(0x1C, 0xFF); io.vicWrite(0x15, 0xFF);
    M[N.round_p1] = 0; M[N.round_p2] = 0;
    yield* P.new_game_init();
    yield* P.play('game_loop');
  };

  // ---- the title and its drums
  P.show_title_picture = () => {
    io.vicWrite(0x11, 0x2B); io.cia2Write(0, 0xC2); io.vicWrite(0x18, 0x80); io.vicWrite(0x20, 0); io.vicWrite(0x21, 1);
    for (let y = 0; y < 0x400; y++) P.col(0xD800 + y, M[0x6400 + y]);
    M.fill(M[0x6701], N.obj_y, N.obj_y + 12);       // what the copy's last turn left: the sprites are off
    io.vicWrite(0x11, 0x3B);
  };
  P.title_screen = function* () {
    P.show_title_picture();
    P.sound_reset();
    P.drum_script_init();
    P.store(N.drum_mode, 0xFF);
    P.music_start_tune(0x3D);
    P.start_drums(2, 0x9960);
    yield* P.title_wait_loop();
  };
  // until a key of row 7 or either stick; or, on the title, until its tune ends
  P.title_wait_loop = function* () {
    for (;;) {
      yield* P.drum_play();
      if ((io.ciaRead(1) & io.ciaRead(0)) !== 0x7F) { yield { cp: 0xB4FA }; P.store(N.drum_mode, 0); return; }
      if (!P.busy()) { yield { cp: 0xB4F2 }; P.store(N.drum_mode, 0); yield* P.attract_mode(); }
      yield;
    }
  };
  P.drum_script_init = () => { P.store(N.drum_pending, 0); P.store(N.drum_wait, 0xFF); P.store(N.drum_ptr, 0x71); P.store(N.drum_ptr_hi, 0x9A); };
  P.start_drums = (wait, a) => { P.store(N.drum_wait, wait); P.store(N.drum_ptr, a); P.store(N.drum_ptr_hi, a >> 8); P.store(N.drum_stack_index, 7); };
  // A drum is noise on the volume register, a write a turn of a loop that counts a delay down: the
  // delays (one for each round, from the last), the turns a round, what is added to the noise each
  // turn, the operand the routine patches to aim at the register and away from it again, what it
  // leaves there, and the cycles of a turn: so many a count of the delay, and the rest.
  const DRUMS = {
    0x81: ['drum_81', N.drum_81_delays, 6, 0x0C, 0x01, 0xF623, 0xDD, 7, 24],
    0x82: ['drum_82', N.drum_82_delays, 14, 0x0C, 0x0E, 0xF364, 0x94, 7, 24],
    0x83: ['drum_sample_83', N.bit_masks_f7e5, 6, 0x19, 0x65, 0xAF0E, 0x94, 8, 24],
    0x84: ['drum_84', N.drum_84_delays, 6, 0x19, 0xDD, 0xB51F, 0x94, 7, 24],
    0x85: ['drum_85', N.drum_85_delays, 6, 0x19, 0xDD, 0xB2AF, 0x94, 7, 24],
    0x86: ['drum_sample_86', N.table_fd75, 6, 0x14, 0x98, 0xACF5, 0x94, 5, 26],
  };
  for (const [name, delays, rounds, turns, step, op, rest, count, turn] of Object.values(DRUMS)) {
    P[name] = () => {
      for (let y = rounds - 1; y >= 0; y--) {
        for (let x = turns; x; x--) {
          t(M[delays + y] * count + turn);
          M[N.noise_acc] += step;
          io.sidWrite(0x18, M[N.noise_acc] & 15);
        }
        t(7);
      }
      M[op] = rest;
      t(18);
    };
  }
  P.drum_none = () => {};                          // $87 is a rest: its address is an RTS
  P.drum_play = function* () {
    if (!P.pending()) return;
    yield { cp: 0xFEE4 };
    P.store(N.drum_pending, 0);
    const a = M[N.drum_jsr_lo] | M[N.drum_jsr_hi] << 8, f = DRUM_AT[a];
    if (!f) throw new Error('no drum at $' + a.toString(16));
    P[f]();
    yield { cp: 0xFEEB };
    t(10);
    io.sidWrite(0x18, 0x0F | M[N.sample_filter_bits]);
  };
  P.pending = () => M[N.drum_pending];             // read a turn of the loop at a time
  const DRUM_AT = { 0xF604: 'drum_81', 0xF345: 'drum_82', 0xAEEF: 'drum_sample_83', 0xB500: 'drum_84', 0xB290: 'drum_85', 0xACD6: 'drum_sample_86', 0xF62F: 'drum_none' };
  // The drums' script, a byte a step from the timer's interrupt while drum_mode is set: a drum
  // ($81-$87) and the ticks to wait, or a command.
  const COMMANDS = { 0x20: 'drum_call', 0x40: 'drum_next', 0x60: 'drum_return', 0x49: 'drum_repeat', 0x4C: 'drum_jump' };
  const script = y => M[P.at(N.drum_ptr, y)];
  P.drum_script_step = () => {
    t(12);
    if (--M[N.drum_wait]) return;
    for (;;) {
      const b = script(0);
      t(12);
      if (b & 0x80) {
        M[N.drum_pending] = b; M[N.drum_wait] = script(1);
        P.setWord(N.drum_ptr, P.word(N.drum_ptr) + 2);
        M[N.drum_jsr_lo] = M[N.drum_lo_base + b]; M[N.drum_jsr_hi] = M[N.drum_handler_hi_base + b];
        t(60);
        return;
      }
      let x = 0;
      while (M[N.drum_script_commands + x] !== b) x++;
      M[N.command_jsr_lo] = M[N.drum_command_lo + x]; M[N.command_jsr_hi] = M[N.drum_command_hi + x];
      t(90);
      P[COMMANDS[b]]();
    }
  };
  P.drum_push = n => {
    const x = M[N.drum_stack_index], p = P.word(N.drum_ptr) + n;
    M[N.drum_stack_lo + x] = p; M[N.drum_stack_hi + x] = p >> 8;
    M[N.drum_stack_index]--;
    return x - 1;
  };
  P.drum_call = () => { P.drum_push(3); P.drum_jump(); };
  P.drum_jump = () => P.setWord(N.drum_ptr, script(1) | script(2) << 8);
  P.drum_repeat = () => {
    const x = P.drum_push(2);
    M[N.drum_loops_top + x] = script(1);
    M[N.drum_ptr_hi] = M[N.drum_stack_hi + 1 + x]; M[N.drum_ptr] = M[N.drum_stack_lo_top + x];
  };
  P.drum_return = () => P.drum_reload(++M[N.drum_stack_index]);
  P.drum_reload = x => { M[N.drum_ptr] = M[N.drum_stack_lo + x]; M[N.drum_ptr_hi] = M[N.drum_stack_hi + x]; };
  P.drum_next = () => {
    const x = ++M[N.drum_stack_index];
    if (--M[N.drum_loops + x]) { P.drum_reload(x); M[N.drum_stack_index]--; return; }
    P.setWord(N.drum_ptr, P.word(N.drum_ptr) + 1);
  };

  // ---- the menu
  P.text_screen_mode = () => {
    io.cia2Write(0, 0x90); io.vicWrite(0x18, 2); io.vicWrite(0x11, 0x1B);
    for (let y = 6; y >= 0; y--) io.vicWrite(0x20 + y, M[N.play_screen_colours + y]);
  };
  P.input_menu = function* () {
    P.clear_text_screen();
    P.print_menu_text();
    M[N.fire_prev] = 0; M[N.fire_now] = 0;
    io.vicWrite(0x15, 0);
    M[N.players_left] = M[N.two_players];
    if (M[N.input_device]) while (io.ciaRead(1) !== 0xFF) yield;      // the stick that ended the title let go
    for (;;) {
      yield { cp: 0xB57A };
      yield* P.wait_tick();
      if (P.menu_keys()) break;
      P.draw_menu_choices();
    }
    P.clear_text_screen();
    P.print_story_text();
    for (let x = 0xFA; x; x--) yield* P.wait_tick();
    io.vicWrite(0x15, 0xFF);
  };
  // true when fire has been let go: the game starts
  P.menu_keys = () => {
    let y = 6;
    while (y >= 0 && !P.key_held(M[N.menu_key_codes + y], y)) y--;
    if (y < 0) M[N.menu_key] = 0xFF;
    else if (y !== M[N.menu_key]) {
      M[N.menu_key] = y;
      if (y < 4) M[N.input_device] = y;
      else if (y < 6) M[N.players_left] = M[N.two_players] = y - 4;
      else M[N.two_devices] ^= 1;
      return false;
    }
    P.read_input_move_vaus();
    if (M[N.fire_now] === M[N.fire_prev]) return false;
    M[N.fire_prev] = M[N.fire_now];
    return M[N.fire_now] !== 1;
  };
  P.draw_menu_choices = () => {
    const mark = (x, c) => { M[N.scr_ptr] = M[N.menu_marker_lo + x]; M[N.scr_ptr_hi] = M[N.menu_marker_hi + x]; M[P.word(N.scr_ptr)] = c; };
    for (let x = 3; x >= 0; x--) mark(x, 0x1C);
    mark(M[N.input_device], 0xC7);
    M[0xC1EE] = M[N.players_left] + 0x31; M[0xC19E] = M[N.two_devices] + 0x31;
  };
  // A text: lines two rows apart, each its column and its letters, 0 at a line's end and a byte
  // with bit 7 at the text's
  const print = (text, row) => {
    let x = 0;
    M[N.row_counter] = row;
    for (;;) {
      P.setWord(N.scr_ptr, P.word(N.screen_row_addresses + 2 * M[N.row_counter]));
      let y = M[text + x++];
      for (;;) {
        let c = M[text + x++ % 256];
        if (!c) break;
        if (c & 0x80) return;
        if (c === 0x20) c = 0x1C;
        M[P.at(N.scr_ptr, y++)] = c & 0x3F;
      }
      M[N.row_counter] += 2;
    }
  };
  P.print_menu_text = () => print(N.menu_text, 0);
  P.print_story_text = () => print(N.story_text, 4);
  P.print_ending_text = () => print(N.ending_text, 4);
  P.clear_text_screen = () => {
    for (let k = 0; k < 1000; k++) { M[0xC000 + k] = 0x1C; P.col(0xD800 + k, 3); }
  };

  // ---- the Vaus's escape from the ship, over the title picture
  P.intro_escape_animation = function* () {
    P.intro_sprite_setup();
    yield* P.screen_on_after_tick();
    for (;;) {
      yield* P.wait_tick();
      if (P.intro_attacker_path()) return;
      P.intro_shot();
      P.intro_move_slots();
      P.intro_vaus_frames();
    }
  };
  P.intro_sprite_setup = () => {
    M[N.mux_ptr_page] = 0x63; M[N.mux_first_ptr_page] = 0x63;
    io.vicWrite(0x15, 0xFC); io.vicWrite(0x1C, 0xFC); io.vicWrite(0x10, 0);
    M.fill(0, N.obj_y, N.obj_y + 12);
    io.vicWrite(0x25, 3); io.vicWrite(0x26, 0x0A);
    M[N.slot_colour_10] = 1; M[N.slot_colour_9] = 1; M[N.slot_colour_8] = 1; M[N.slot_colour_2] = 0; M[N.slot_colour_3] = 0;
  };
  P.intro_shot = () => {
    const step = M[N.intro_step];
    if (step < 0x0C) return;
    if (step === 0x0C && !M[N.intro_shot_state]) {
      M[N.obj_y] = 0xA0; M[N.obj_x] = 0x87;
      M[N.intro_shot_state] = 1; M[N.intro_speed + 1] = 2; M[N.slot_shape_8 + 1] = 0xCD;
      M[N.enemy2_x] = M[N.enemy3_x] - 6; M[N.enemy2_y] = M[N.enemy3_y] + 6;
      P.aim_at_vaus(1);
      return;
    }
    if (!M[N.intro_shot_state] || M[N.enemy2_x] >= 0xA0) return;
    M[N.intro_shot_state] = 0; M[N.enemy2_y] = 0;
    P.intro_show_patch();
    M[N.enemy_state] = 1; M[N.intro_speed] = 0; M[N.slot_shape_8] = 0xA2;
    M[N.enemy_x] = 0x87; M[N.enemy_y] = 0xA0; M[N.obj_y] = 0x50; M[N.obj_x] = 0x60;
    P.aim_at_vaus(0);
  };
  // the attacker from waypoint to waypoint: true when its path is over and the Vaus has gone
  P.intro_attacker_path = () => {
    const step = M[N.intro_step], x = 2;
    if (!step) { P.intro_path_start(); return false; }
    if (M[N.enemy_y + x] !== M[N.intro_path_y + step]) return false;
    const y = step + 1;
    if (y === 0x19) {
      M[N.intro_attacker_state] = 0; M[N.slot_shape_10] = 0xD5;
      return !M[N.enemy_state];
    }
    M[N.obj_x] = M[N.intro_path_x + y]; M[N.intro_step] = y; M[N.obj_y] = M[N.intro_path_y + y];
    M[N.intro_speed + x] = M[N.intro_path_speed + y];
    M[N.slot_shape_8 + x] = y + 0xB4;
    P.aim_at_vaus(x);
    return false;
  };
  P.intro_path_start = () => {
    M[N.enemy_x + 2] = 0xF0; M[N.enemy_y + 2] = 0x40; M[N.slot_shape_8] = 0xB4; M[N.slot_shapes] = 0xD5; M[N.enemy_state + 2] = 1;
    M[N.obj_x] = 0x87; M[N.obj_y] = 0xA0;
    P.aim_at_vaus(2);
    M[N.intro_step]++;
  };
  P.intro_move_slots = () => {
    for (let x = 2; x >= 0; x--) {
      if (!M[N.enemy_state + x]) continue;
      if (x === 0) { const f = P.rb(N.frame_counter) & 2; if (f === M[N.gate_timer]) continue; M[N.gate_timer] = f; }
      for (let y = M[N.intro_speed + x] << 24 >> 24; y >= 0; y--) P.move_object(x);
    }
  };
  P.intro_vaus_frames = () => {
    if (!M[N.enemy_state]) return;
    const f = P.rb(N.frame_counter) & 4;
    if (f === M[N.doh_shot_acc]) return;
    M[N.doh_shot_acc] = f;
    const s = M[N.slot_shape_8] + 1 & 255;
    if (s < 0xB4) M[N.slot_shape_8] = s; else { M[N.slot_shape_8] = 0xD5; M[N.enemy_state] = 0; }
  };
  P.intro_show_patch = () => { M[N.laser_x] = 0x87; M[N.laser2_x] = 0x9F; M[N.laser_y] = 0xA0; M[N.laser2_y] = 0xA0; M[N.slot_shape_2] = 0xA0; M[N.slot_shape_3] = 0xA1; };
  P.title_sprite_animate = () => {
    if (P.rb(N.frame_counter) & 1) return;
    const s = M[N.title_sprite_frames + M[N.gate_timer]];
    if (!s) return;
    M[N.slot_shape_8] = s; M[N.gate_timer]++;
  };

  // ---- the waits
  P.wait_tick = function* () {
    while (!M[N.frame_ticks]) yield;
    yield { cp: 0xB477 };
    P.store(N.frame_ticks, P.rb(N.frame_ticks) - 1);
  };
  P.wait_tune_end = function* () {
    while (P.busy()) yield;
    yield { cp: 0xF711 };
  };
  P.screen_off_after_tick = function* () { P.store(N.frame_ticks, 0); yield* P.wait_tick(); io.vicWrite(0x11, 0x0B); };
  P.screen_on_after_tick = function* () { P.store(N.frame_ticks, 0); yield* P.wait_tick(); io.vicWrite(0x11, io.vicRead(0x11) & 0x7F | 0x10); };
  P.clear_variables = () => { for (let a = 0x200; a < 0x300; a++) P.store(a, 0); M.fill(0, N.obj_y, N.obj_y + 12); };
};
})(typeof window !== 'undefined' ? window : globalThis);
