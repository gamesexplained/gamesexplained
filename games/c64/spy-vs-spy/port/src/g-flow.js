// The game's outer loops: start-up, a new game, a pass, a spy's turn up to what he does with it, the
// waits and the random numbers.
(function (root) {
'use strict';
(root.SpyGroups = root.SpyGroups || {}).flow = P => {
const { M, T, V, RESTART } = P, S = () => M[V.spy];

P.main = function* () {
  yield* P.start_up();
  for (;;) {
    try { yield* P.new_game(); for (;;) yield* P.main_loop(); } catch (e) { if (e !== RESTART) throw e; }
    P.restart_game();
  }
};
P.start_up = function* () {
  M[T.demo_mode_value] = M[T.record_switch];
  yield* P.delay_long(0x18);
  P.sei();
  yield* P.wait_ntsc_sync();
  M[V.opt_players] = M[V.opt_level] = M[V.opt_hide] = M[V.opt_iq] = 1;
};
P.new_game = function* () {
  M[V.irq_mode] = 0;
  P.reset_play_state();
  M[V.irq_mode] = 1;
  // each shape the last game left mirrored is turned back (not before the first game)
  for (let s = 0; s < 0x42; s++) {
    if (M[T.shape_restore_flag] && M[T.shape_facing + s] !== M[V.facing_now + s]) { M[0xBD] = s; P.mirror_shape(s); }
    M[V.facing_now + s] = M[T.shape_facing + s];
  }
  M[T.shape_restore_flag] = 1;
  P.draw_screen();
  yield* P.options_screen();
  yield* P.seed_random();
  P.build_embassy();
  P.place_spies();
  P.store(V.clock_on, 1); P.store(V.clock_on + 1, 1);
  M[V.idle] = 0; M[V.idle + 1] = 0x10;
  M[V.by_computer] = 0;
  M[V.by_computer + 1] = M[V.demo_mode] === 0 && M[V.players] < 2 ? 1 : 0;
  M[V.irq_mode] = 2;
  if (M[V.demo_mode] & 0x80) {
    M[0xE5] = 0;
    for (let x = 0; x < 2; x++) M[V.demo_at + x] = M[V.demo_page + x] = 0;
    for (let x = 0; x < 2; x++) M[V.demo_count + x] = M[P.demo_ptr_count(x)];
  } else if (M[V.demo_mode]) {
    for (let x = 0; x < 2; x++) { M[V.demo_at + x] = M[V.demo_page + x] = 0xFF; M[0xCFF8 + x] = 0; }
  }
};
P.main_loop = function* () {
  yield { cp: 0x66DC };
  if (M[V.finished] && M[V.finished + 1]) throw RESTART;
  if (!M[V.demo_mode]) {
    if ((P.irq(V.sticks) & 0x1F) !== 0x1F || (P.irq(V.sticks + 1) & 0x1F) !== 0x1F) { M[V.idle] = 0; M[V.idle + 1] = 0x10; }
    else if (!P.irq(V.keys) && P.dec(V.idle) === 0 && P.dec(V.idle + 1) === 0) throw RESTART;
  }
  const k = P.irq(V.keys);
  if (k & 0x80) throw RESTART;                     // F5
  if (k & 0x40) yield* P.pause();
  P.next_spy();
  yield* P.spy_turn();
};
// RUN/STOP: both clocks stand until it has been let go, pressed again and let go
P.pause = function* () {
  P.store(V.clock_on, 0); P.store(V.clock_on + 1, 0);
  for (const held of [0x40, 0, 0x40]) {
    for (;;) {
      const k = M[V.keys];
      if (k & 0x80) throw RESTART;
      if ((k & 0x40) !== held) break;
      yield;
    }
  }
  P.store(V.clock_on, M[V.clock_on] + 1); P.store(V.clock_on + 1, M[V.clock_on + 1] + 1);
};
P.restart_game = () => { M[V.held] = M[V.held + 1] = 0xFF; };
P.next_spy = () => { M[V.other] = M[V.spy]; M[V.spy] ^= 1; };

P.spy_turn = function* () {
  let f = M[V.front];
  if (!(f & 0x80) && M[V.depth + f] < M[V.depth + (f ^ 1)]) f ^= 1;
  M[V.front] = f;
  const x = S();
  P.spy_room_ptr(x);
  M[V.first_frame] = 0xFF;
  if (M[V.frozen + x]) M[V.frozen + x]--;
  M[0xE5] = 0;
  if (M[V.demo_mode] & 0x80) {                     // the demo: runs of a control byte and a count
    for (;;) {
      M[V.stick + x] = M[P.demo_ptr_value(x)];
      const n = M[V.demo_count + x];
      if (n) { M[V.demo_count + x] = n - 1; break; }
      if (P.inc(V.demo_at + x) === 0) M[V.demo_page + x]++;
      M[V.demo_count + x] = M[P.demo_ptr_count(x)];
    }
  } else if (M[V.demo_mode]) P.record_move(x);
  yield* P.read_spy_input(x);
};
// The moves written down as the demo reads them, in a game built with the record switch on
P.record_move = x => {
  const v = P.irq(V.sticks + x) & 0x1F;
  M[0x0D] = v;
  if (v === M[0xCFF8 + x]) {
    const a = P.demo_ptr_count(x);
    if (M[a] !== 0xFF) { M[a]++; return; }
  } else M[0xCFF8 + x] = v;
  if (P.inc(V.demo_at + x) === 0) M[V.demo_page + x]++;
  M[P.demo_ptr_value(x)] = v;
  M[P.demo_ptr_count(x)] = 1;
};
P.demo_ptr_value = x => { M[0xE6] = M[T.demo_value_page + x] + M[V.demo_page + x]; return P.ptr(0xE5) + M[V.demo_at + x]; };
P.demo_ptr_count = x => { M[0xE6] = M[T.demo_count_page + x] + M[V.demo_page + x]; return P.ptr(0xE5) + M[V.demo_at + x]; };
P.read_spy_input = function* (x) {
  if (M[V.by_computer + x]) {
    if (!M[V.airport]) P.computer_player(x);
    M[V.stick + x] = M[V.cpu_stick + x];
  } else {
    const v = P.irq(V.sticks + x);
    if (!(M[V.demo_mode] & 0x80)) M[V.stick + x] = v;
  }
  yield* P.spy_state_checks(x);
};
P.spy_state_checks = function* (x) {
  if (M[V.finished + x]) { yield* P.delay(0x10); return yield* P.end_of_turn(); }
  if (M[V.stun + x]) {
    yield* P.stop_climb_wait(x, 0x10);
    if (P.dec(V.stun_left + x)) return;            // straight to the next pass
    for (const v of [V.stun, V.height, V.across, V.upstairs, V.hit_time]) M[v + x] = 0;
    M[V.hit_frame + x] = 0xFF;
    P.clear_trail(x);
    M[V.box_left + x] = M[V.box_right + x] = 0x0E;
    M[V.depth + x] = 0x0C;
    M[V.box_top + x] = M[V.box_bottom + x] = 0x0C + M[V.floor + x];
    M[V.room + x] = M[V.room + M[V.other]] === 0 ? 1 : 0;
    P.draw_room(x);
  }
  yield* P.spy_out_of_time_or_hit(x);
};
P.spy_out_of_time_or_hit = function* (x) {
  const out = P.irq(V.clock_out + x);
  if (out & 0x80) return yield* P.spy_action(x);
  let blast = false;
  if (out) { P.store(V.clock_out + x, 0x81); blast = true; } else {
    // a bomb of his own or of the other's, its fuse burning in this spy's room
    let left = -1;
    if (M[V.fuse + x]) { const f = P.dec(V.fuse + x); if (M[V.bomb_room + x] === M[V.room + x]) left = f; }
    if (left < 0) { const o = M[V.other]; if (M[V.bomb_room + o] === M[V.room + x] && M[V.fuse + o]) left = M[V.fuse + o]; }
    if (left === 1) { P.score_event(4, x); blast = true; } else if (left >= 0) {
      M[0x0D] = left;
      if ((left & 3) === 3) P.sound(x, 0x12 + (left >> 2 & 1));
    }
  }
  if (!blast) return yield* P.map_or_trapulator(x);
  M[V.action + x] = 0xC0; M[V.on_map + x] = 0; M[V.trapulator + x] = 1;
  x = P.drop_object(x);
  P.draw_room(x);
  yield* P.spy_action(x);
};
P.map_or_trapulator = function* (x) {
  if (M[V.on_map + x]) {
    if (M[V.stick + x] & 0x10) { yield* P.delay(0x0B); yield* P.show_map(x); return yield* P.end_of_turn(); }
    M[V.on_map + x] = 0;
    P.draw_room(x);
    P.draw_trail(x);
  }
  if (M[V.trapulator + x] & 0x80) { yield* P.delay(0x0A); return yield* P.trapulator(x); }
  yield* P.spy_action(x);
};
P.end_of_turn = function* () {
  if (!M[V.drawn]) P.count('idle');                // about 9,000 cycles waited when nothing was drawn
  M[V.drawn] = 0;
};

// ---- the waits: Y x 256 turns of an empty loop, and A times 256 of those
P.delay = function* (y) { yield { cp: 0x8DA5 }; yield { cp: 0x8DB9, own: 1284 * (y || 256) + 17 }; };
P.delay_long = function* (a) { yield { cp: 0x8DBA }; yield { cp: 0x8DD5, own: a * (1284 * 256 + 13) + 17 }; };
P.stop_climb_wait = function* (x, y) { M[V.climbing + x] = 0; yield* P.delay(y); };
P.GEN.add('stop_climb_wait'); P.GEN.add('pause');

// ---- the random numbers: a 40-bit state, multiplied by 131,075 each time
P.seed_random = function* () {
  let v = 0xAD;                                    // the demo's: the opcode of the routine's own first LDA
  if (!M[V.demo_mode]) {
    yield { cp: 0x8DE1 };                          // just after the game's read of the raster
    v = P.io.lineRead ? P.io.lineRead() : P.io.vicRead(0x12);
    let c = 0;
    for (let a = 0xFF; a >= 3; a--) { const s = v + (P.IRQ_BYTES.includes(a) ? P.irq(a) : M[a]) + c; v = s & 255; c = s >> 8; }
  }
  for (let i = 0; i < 5; i++) M[V.rnd + i] = v;
  return P.random();
};
P.random = () => {
  const r = V.rnd;
  M[r + 4] = (M[r + 4] & 0xE0) | 0x20;
  let c = 0;
  for (let i = 4; i >= 0; i--) { const s = 2 * M[r + i] + c; M[r + 7 + i] = s; c = s >> 8; }
  c = 0;
  for (let i = 4; i >= 0; i--) { const s = M[r + i] + M[r + 7 + i] + c; M[r + i] = s; c = s >> 8; }
  c = 0;
  for (let i = 2; i >= 0; i--) { const s = M[r + i] + M[r + 9 + i] + c; M[r + i] = s; c = s >> 8; }
  return M[r];
};

// ---- the start-up's checks and vectors. Eleven frames are counted by the raster's latch with the
// interrupts off; the game starts again if one takes longer than an NTSC frame, for ever on a PAL
// machine, which this port never runs as.
P.wait_ntsc_sync = function* () {
  M[V.irq_mode] = 0; M[0x263] = 0;
  P.setup_video();
  yield* P.setup_vectors();
  for (M[0x0D] = 0x0A; ; ) {
    while (P.io.latched && !P.io.latched()) yield;
    P.io.vicWrite(0x19, 0xF1);
    yield { cp: 0x8E66 };
    if (P.dec(0x0D) & 0x80) break;
  }
  P.cli();
};
P.setup_vectors = function* () {
  [0xA5, 0x8F, 0x98, 0x8F, 0xA6, 0x8F].forEach((b, i) => { M[0xFFFA + i] = b; });
  // the processor's port: the computer's spy, after an item somebody carries, takes $01 for the
  // width of a piece of furniture of type 0, whose record's address is $0000
  M[0] = 0x2F; M[1] = P.cpuPort = 0x35;
  while (!(P.io.vicRead(0x11) & 0x80)) yield;      // the top of a frame
  while (P.io.vicRead(0x11) & 0x80) yield;
  M[V.irq_half] = 0;
  P.io.vicWrite(0x12, M[T.raster_lines]);
  P.io.vicWrite(0x11, P.io.vicRead(0x11) & 0x7F);
  P.io.vicWrite(0x19, 0xFF);
  P.io.vicWrite(0x1A, 1);
};
P.setup_video = () => {
  const io = P.io;
  io.cia2Write(2, 3);
  io.cia2Write(0, (io.cia2Read(0) & 0xFC) | 2);
  io.vicWrite(0x18, 0x80);
  io.vicWrite(0x20, 6);
  io.vicWrite(0x11, (io.vicRead(0x11) | 0x20) & 0x7F);
  io.vicWrite(0x16, io.vicRead(0x16) | 0x10);
};
P.reset_play_state = () => {
  const io = P.io;
  P.silence();
  for (let x = 1; x >= 0; x--) {
    M[V.keys] = 0; M[0x284] = 0; M[V.airport] = 0;
    for (const r of [0x15, 0x1D, 0x17, 0x1B, 0x26]) io.vicWrite(r, 0);
    for (const v of [V.finished, V.by_computer, V.clock_on, V.flash, V.items, V.clock_out, V.frames, V.seconds, V.minutes, V.penalty]) M[v + x] = 0;
    M[V.trapulator + x] = 1;
    M[0x25B + x] = 0x0A;
    io.vicWrite(0x1C, 0xFF);
    for (const v of [V.held, V.sprite_class, V.stick, V.cpu_stick, V.sticks]) M[v + x] = 0xFF;
  }
  P.draw_clock(0); P.draw_clock(1);
  M[V.clock_out] = M[V.clock_out + 1] = 0;
  io.vicWrite(0x25, 1);
  M[0x258] = M[0x259] = M[0x25A] = 1;
  for (let n = 3; n >= 0; n--) {                   // the trapulator's four sprites
    io.vicWrite(2 * n, M[T.trapulator_sprite_x + n]);
    M[0x63F8 + n] = M[T.trapulator_sprite_ptrs + n];
    io.vicWrite(0x27 + n, M[T.trapulator_sprite_cols + n]);
  }
  io.vicWrite(0x10, M[T.trapulator_sprite_x9]);
  for (const r of [0x15, 0x16, 0x17]) io.sidWrite(r, 0);
  io.sidWrite(0x18, 0x0F);
  P.restart_music();
};
};
})(typeof window !== 'undefined' ? window : globalThis);
