/* mission-port */
// Impossible Mission, ported routine by routine from the listing (listing.json), for the Play tab
// and for test_play.js, which runs it beside the game's own code in the kit's lockstep. The port
// runs on the game's 64 KB (M) and keeps every variable where the game keeps it: the zero page
// ($10-$EC), the pieces and the object records at $4EF5-$4FB4, the glyphs the pocket computer
// draws at $5C50, the work areas at $C100-$CFFF, the stronghold's map at $FC00, the lifting
// platforms and robot scripts written back into the room records, and the operands the game
// patches in its own code. Each routine is one function on P, named as the listing names it.
//
// MissionPort.create(M, io) gives P. P.program() is the whole program from the loader's hand-over
// ($3855) as a generator, which yields where the game's code has got to: { cp: a } at a place in
// the game's code (wait_ticks at $7F6D, which every wait for a tick goes through; random at $82F0,
// as it reads the raster; the heads of the raster waits), { wait: line } where a loop polls the
// raster until a line, { cycles: 0, pay: n } inside a long busy loop, for a page's clock to charge
// n cycles, and a bare yield for each turn of any other polling loop. The interrupt at $FFFE is
// P.irq() ($82F4) or, while a line is spoken, P.irq_trampoline() ($8396), to be run on its lines
// while P.i (the processor's I flag) is clear.
//
// io is the chips: vicRead(r), vicWrite(r, v), sidWrite(r, v), ciaRead(r), ciaWrite(r, v),
// cia2Read(r), cia2Write(r, v), and read(a), write(a, v) by address. The speech driver's port is
// speech.js, which the Sound tab plays too: P.speak(line) starts a line and P.speaking() says
// whether it is still playing; whoever runs the port gives both.
globalThis.MissionPort = (function () {
  'use strict';
  // The character ROM's bytes the start-up copies ($D008-$D0D7 and $D180-$D1CF): Commodore's
  // chargen 901225-01, the capital letters A-Z and the digits 0-9.
  const FONT_B64 = 'GDxmfmZmZgB8ZmZ8ZmZ8ADxmYGBgZjwAeGxmZmZseAB+YGB4YGB+AH5gYHhgYGAAPGZgbmZmPABmZmZ+ZmZmADwYGBgYGDwAHgwMDAxsOABmbHhweGxmAGBgYGBgYH4AY3d/a2NjYwBmdn5+bmZmADxmZmZmZjwAfGZmfGBgYAA8ZmZmZjwOAHxmZnx4bGYAPGZgPAZmPAB+GBgYGBgYAGZmZmZmZjwAZmZmZmY8GABjY2Nrf3djAGZmPBg8ZmYAZmZmPBgYGAB+BgwYMGB+ADxmbnZmZjwAGBg4GBgYfgA8ZgYMMGB+ADxmBhwGZjwABg4eZn8GBgB+YHwGBmY8ADxmYHxmZjwAfmYMGBgYGAA8ZmY8ZmY8ADxmZj4GZjwA';
  const FONT = Uint8Array.from(typeof atob === 'function' ? atob(FONT_B64) : Buffer.from(FONT_B64, 'base64').toString('binary'), (c) => c.charCodeAt(0));

  // The game's variables, by the listing's names.
  const PTR_A = 0x10, PTR_B = 0x12, PTR_COLOUR = 0x14, PTR_COLOUR_B = 0x16, PTR_DATA = 0x18, IN_ROOM = 0x1A,
    SHAFT_PHASE = 0x1B, SHAFT_STEP = 0x1C, CORRIDOR_BELOW = 0x1D, CORRIDOR_ABOVE = 0x1E, DOOR_RIGHT = 0x1F, DOOR_LEFT = 0x20,
    COLOUR_A = 0x21, COLOUR_B = 0x22, CORRIDOR_COLOUR = 0x23, LIFT_PITCH1 = 0x25, LIFT_PITCH2 = 0x26,
    MARKER_X = 0x27, MARKER_Y = 0x28, MAP_INDEX = 0x2B, AGENT_X = 0x2C, AGENT_Y = 0x2D, AGENT_XBITS = 0x32,
    BOX_TOP = 0x33, BOX_BOTTOM = 0x34, BOX_LEFT = 0x35, BOX_RIGHT = 0x36, BOX_MID_Y = 0x37, BOX_MID_X = 0x38,
    WALK_SPEED = 0x39, PREV_LEFT = 0x3A, PREV_RIGHT = 0x3B, PREV_BOTTOM = 0x3C, PREV_TOP = 0x3D, AGENT_TIMER = 0x3E,
    FRAME_NO = 0x3F, AGENT_SPEED = 0x40, FALLING = 0x41, LANDED = 0x42, DEATH = 0x43, ROBOT_FRAME = 0x44, FLOOR_PTR = 0x45,
    ROBOTS_WAIT = 0x47, ROBOT_NO = 0x48, ROBOT_REG = 0x49, ROBOT_TURNED = 0x4A, ROBOT_COLOUR1 = 0x4B, ROBOT_COLOUR2 = 0x4C,
    ROBOT_TMP = 0x4D, ROBOT_ZAPPING = 0x4E, ZAP_SOUND = 0x4F, FACING = 0x50, FIRE_COUNT = 0x51, FEET_ROW = 0x52,
    FEET_COLUMN = 0x53, LAST_ROBOT = 0x54, R_SCRIPT = 0x55, R_MODE = 0x56, R_COMMAND = 0x57, R_SCREEN = 0x58, R_SUBCELL = 0x5A,
    BALL_OFF = 0x6D, BALL_PC = 0x6E, BALL_COUNTER = 0x6F, BALL_WAIT = 0x70, BALL_TMP = 0x71, CENTRE_Y = 0x72, CENTRE_X = 0x73,
    CODE_LEVEL = 0x74, CODE_LEVEL_11 = 0x75, CODE_LEVEL_1B = 0x76, NOTES_RIGHT = 0x77, LAST_NOTE = 0x78, BIT9 = 0x79,
    CELL_ROW = 0x7A, CELL_PTR = 0x7C, ROOM_NO = 0x7E, ENTRY_SIDE = 0x7F, EXIT_SIDE = 0x80, PLATFORMS = 0x81, PRESS_HELD = 0x83,
    PLATFORM_COLOUR = 0x84, PLATFORM_MOVING = 0x85, OBJECT_INDEX = 0x86, OBJECT_FLAGS = 0x87, FURNITURE = 0x89, TERMINAL_CHOICE = 0x8A,
    WIPE_TOP = 0x8B, WIPE_BOTTOM = 0x8C, ROOM_COLOUR = 0x8D, ROOM_SPRITES = 0x8E, SELECTED = 0x8F, CARRIED = 0x90, UNDO_SLOT = 0x91,
    SLOT_USED = 0x92, SLOT_COLOUR = 0x98, NEW_COLOUR = 0x9E, HAND_MODE = 0x9F, HAND_TOP = 0xA0, HAND_BOTTOM = 0xA1, HAND_LEFT = 0xA2,
    HAND_RIGHT = 0xA3, SOUND_TIMER = 0xA4, HOURS_PASSED = 0xC1, MEMORY_POS = 0xC3, MASKS = 0xC4, SOLVED = 0xC8, CLOCK_TICKS = 0xD1,
    SECONDS = 0xD2, MINUTES = 0xD3, HOURS = 0xD4, CLOCK_STOPPED = 0xD5, PIECES_FOUND = 0xD6, PASSWORDS_FOUND = 0xD7, PUZZLES_SOLVED = 0xD8,
    SCORE = 0xD9, SCORE_HUNDREDS = 0xDA, SCORE_TOP = 0xDB, WON = 0xDC, FIRE_HELD = 0xDE, KEY_HELD = 0xDF, TICK = 0xE0, NOISE = 0xE1,
    RANDOM2 = 0xE3, T1 = 0xE4, T2 = 0xE5, T3 = 0xE6, T4 = 0xE7, T5 = 0xE8, T6 = 0xE9, OBJECT_NO = 0xEA, RANDOM_LO = 0xEB, RANDOM_HI = 0xEC;
  const SCREEN = 0x4000, COLOURS = 0xD800, PIECES = 0x4EF5, PIECE_COLOURS = 0x4F25, OBJECTS = 0x4F55, PANEL_LINE = 0x4376,
    REVERSED = 0xC500, POINTERS = 0x43F8, ROOM_GRID = 0xFF96;
  // the SID's registers
  const V1 = 0, V2 = 7, V3 = 14, FREQ_LO = 0, FREQ_HI = 1, PULSE_LO = 2, PULSE_HI = 3, CONTROL = 4, AD = 5, SR = 6, VOLUME = 0x18;
  // the joystick's bits in $DC00, 0 for pressed
  const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16;

  // decimal-mode arithmetic: the result | the carry << 8
  function adcD(a, b, c) {
    let lo = (a & 15) + (b & 15) + c;
    if (lo > 9) lo += 6;
    let s = (a & 0xF0) + (b & 0xF0) + (lo & 15) + (lo > 15 ? 16 : 0);
    if (s >= 0xA0) s += 0x60;
    return s & 0xFF | (s > 0xFF ? 0x100 : 0);
  }
  function sbcD(a, b) {
    let lo = (a & 15) - (b & 15), hi = (a & 0xF0) - (b & 0xF0);
    if (lo < 0) { lo += 10; hi -= 16; }
    if (hi < 0) hi += 0xA0;
    return (hi | lo) & 0xFF;
  }
  // The 63 bytes of a sprite against a piece's 144: the offset of each byte of the left half, from
  // the sprite's last byte to its first ($3F75-$3FB6, and $8084-$80BA).
  const PIECE_ORDER = [];
  for (let y = 0x74, n = 0; n < 21; n++) {
    PIECE_ORDER.push(y, y - 8, y - 16);
    y = y - 24 + 0x17;
    if (y === 0x6F) y = 0x47;
    if (y === 0x3F) y = 0x17;
  }
  // The places a TXS and a jump take the program back to.
  const TO_LIFT = { to: 'lift' }, TO_ROOM = { to: 'room' }, RESTART = { to: 'restart' };

  function create(M, io) {
    const P = { M, io, i: 1 };
    const V = (r) => P.io.vicRead(r), W = (r, v) => P.io.vicWrite(r, v & 0xFF), sid = (r, v) => P.io.sidWrite(r, v & 0xFF);
    const stick = () => P.io.ciaRead(0);
    const w16 = (p) => M[p] | M[p + 1] << 8;
    const set16 = (p, v) => { M[p] = v; M[p + 1] = v >> 8; };
    const chip = (a) => a >= 0xD000 && a < 0xE000;
    const rd = (a) => (chip(a &= 0xFFFF) ? P.io.read(a) : M[a]);
    const wr = (a, v) => { if (chip(a &= 0xFFFF)) P.io.write(a, v & 0xFF); else M[a] = v; };
    const at = (p, y) => rd(w16(p) + y), put = (p, y, v) => wr(w16(p) + y, v);
    const controls = (v) => { sid(V1 + CONTROL, v); sid(V2 + CONTROL, v); sid(V3 + CONTROL, v); };
    const both = (v) => { sid(V2 + CONTROL, v); sid(V3 + CONTROL, v); };

    // ---------------------------------------------------------------- waiting, random numbers
    P.wait_tick = function* () { yield* P.wait_ticks(1); };
    P.wait_ticks = function* (n) {
      yield { cp: 0x7F6D };
      const t = (M[TICK] + n) & 0xFF;
      while (M[TICK] !== t) yield;
    };
    // the next tick, for a loop that reads the counter and polls it from the address a
    function* next_tick(a) { yield { cp: a }; const t = M[TICK]; while (M[TICK] === t) yield; }
    P.wait_frame_top = function* () {
      yield { cp: 0x7F78 };
      while (V(0x12) <= 0xAB) yield;
      const i = P.i;
      P.i = 1;
      for (;;) {
        const a = V(0x12);
        let r;
        while ((r = V(0x12)) === a) yield;
        if (!((a - r) & 0x80)) break;
      }
      P.i = i;
    };
    // `lda $D012 / cmp #n / bcc`: a loop headed at a, left at a line from n to $FF
    function* until_line(a, n) {
      yield { cp: a };
      const low = V(0x12);
      yield { wait: low >= n ? low : n };
    }
    // The random numbers' shift register, stepped; the caller mixes in the raster line. P.c is the
    // carry it leaves.
    function step_random() {
      const lo = M[RANDOM_LO], a = ((lo >> 2) - lo - (lo & 2 ? 0 : 1)) & 0xFF, hi = M[RANDOM_HI];
      M[RANDOM_HI] = hi << 1 | (a & 1);
      M[RANDOM_LO] = (hi & 0x80) | lo >> 1;
      P.c = lo & 1;
    }
    P.random = function* () {
      step_random();
      yield { cp: 0x82F0 };
      return M[RANDOM_LO] ^ (P.io.beam ? P.io.beam() : V(0x12));     // beam: the line four cycles on, as the instruction reads it
    };
    P.random_irq = function () { step_random(); return M[RANDOM_LO] ^ V(0x12); };          // $82E3
    P.delay = function () {};                                                             // some 16,000 cycles, and nothing else

    // ---------------------------------------------------------------- the start-up
    P.copy_pages = function (from, to, pages, seen) {
      for (let i = 0; i < pages * 256; i++) { if (seen) wr(to + i, M[from + i]); else M[to + i] = M[from + i]; }
      set16(PTR_DATA, from + pages * 256); set16(T1, to + pages * 256);
    };
    P.move_high_tables = function () {
      P.copy_pages(0xC800, 0xD000, 8);
      P.copy_pages(0xC000, 0xF800, 4);
      P.copy_pages(0xC400, 0xDC00, 4);
    };
    P.detect_pal = function* () {
      P.i = 1;
      yield { cp: 0x3FB9 };
      while (V(0x12) <= 0xFC) yield;
      while (V(0x12) !== 3) yield;
      for (;;) {
        const r = V(0x12);
        if (r < 3) return;
        if (r >= 0x20) break;
        yield;
      }
      M[0xAB2B] = M[0xAB39] = M[0xAB49] = 0x6E;
    };
    P.irq_normal = function () { P.i = 1; set16(0xFFFE, 0x82F4); P.nmi_normal(); };
    P.nmi_normal = function () { set16(0xFFFA, 0x388C); };
    P.game_start = function* () {                                    // $3855
      P.io.cia2Write(3, 0x60);                                       // an rts, which wait_ticks calls at $DD03
      set16(0x0318, 0x3854);
      P.move_high_tables();
      M.fill(0xDC, 0xCF00, 0xCF80);
      for (let y = 2; y < 0x80; y += 8) for (let x = 0; x < 3; x++) M[0xCF00 + y - x] = 0;
      yield* P.detect_pal();
    };
    // $388C, the start of a game: after the load, on RESTORE and on RUN/STOP at the end
    P.restart = function* () {                                       // $388C
      P.i = 1;
      M.fill(0, 0x10, 0xEB);
      for (let x = 0x10; x >= 0; x--) { W(2 + x, 0); M[0x3855 + x] = 0; }
      W(0x15, 0xFF);
      for (let x = 0x1C; x >= 0; x--) sid(x, 0);
      M[DOOR_LEFT] = M[DOOR_RIGHT] = 0xFF;
      M[NOISE] = M[RANDOM2] = 1;
      M[CODE_LEVEL_11] = M[CODE_LEVEL_1B] = 2;
      M[AGENT_SPEED] = 3;
      P.io.ciaWrite(0x0D, 0x7F); P.io.ciaRead(0x0D);
      yield* P.wait_frame_top();
      P.irq_normal();
      set16(0xFFFE, 0x8396);
      W(0x12, 0xAA); W(0x11, 0x0B); W(0x1A, 1);
      P.i = 0;
      for (let x = 0; x < 256; x++) { let r = 0; for (let b = 0; b < 8; b++) if (x & 1 << b) r |= 0x80 >> b; M[REVERSED + x] = r; }
      M[T1] = 0;
      W(0x10, 0); M[AGENT_XBITS] = 0;
      P.io.cia2Write(2, P.io.cia2Read(2) | 3);
      P.io.cia2Write(0, P.io.cia2Read(0) & 0xFC | 2);
      W(0x18, 2); W(0x20, 0);
      for (let x = 4; x >= 0; x -= 2) { W(2 + x, 0xAC); M[AGENT_X + x] = 0xAC; const y = M[0x4EF0 + x]; W(3 + x, y); M[AGENT_Y + x] = y; }
      P.agent_reset_sprites();
      M[FRAME_NO] = 0x0E; M[FACING] = 0x80;
      W(0x16, 0x18);
      yield* P.make_map();
      P.reset_counters_text();
      yield* P.draw_shaft_view();
      P.draw_corridor_marker();
      M[COLOUR_A] = 2; M[COLOUR_B] = 0x0A;
      P.lift_car_sprites();
      M[HOURS] = 0x12;
      P.i = 1;
      M.set(FONT.subarray(0, 0xD0), 0x5B30); M.set(FONT.subarray(0, 0xD0), 0x4B88);
      M[BALL_OFF] = 0xFF; M[PIECES] = 0xFF;
      M.set(FONT.subarray(0xD0), 0x5C00); M.set(FONT.subarray(0xD0), 0x4C58);
      P.i = 0;
      yield* P.new_game_setup();
      M.fill(0, 0x5C50, 0x5FB0);
      W(0x15, 0xCF);
      yield* P.draw_rock();
      yield* P.say_line(2);
      P.i = 0;
      yield* P.wait_ticks(0x20);
      yield* P.say_line(3);
      P.i = 0;
      yield* P.wait_tick();
      P.draw_pocket_computer();
      P.clear_message();
      P.irq_normal();
      P.i = 0;
      yield* P.show_map();
    };
    P.program = function* () {
      yield* P.game_start();
      yield* P.games();
    };
    // One game after another: the end of each and RESTORE both start again at $388C.
    P.games = function* () {
      for (;;) {
        try {
          yield* P.restart();
          yield* P.play();
        } catch (e) { if (e !== RESTART) throw e; }
      }
    };
    // The two loops of play, each left for the other with the stack thrown away ($8BAB, $8C41).
    P.play = function* () {
      let loop = 'lift';
      for (;;) {
        try { yield* (loop === 'lift' ? P.lift_loop() : P.room_loop()); } catch (e) { if (e !== TO_LIFT && e !== TO_ROOM) throw e; loop = e.to; }
      }
    };
    P.new_game_setup = function* () {
      yield* P.randomise_robots();
      P.reset_room_platforms();
      yield* P.choose_password();
      yield* P.make_puzzle_images();
      yield* P.make_pieces();
      yield* P.hide_items();
    };

    // ---------------------------------------------------------------- the lift and the corridor
    P.lift_loop = function* () {
      for (;;) {
        yield* P.wait_tick_or_end();
        P.show_map_marker();
        const p = M[LIFT_PITCH1];
        sid(V1 + FREQ_HI, p);
        if (!p) { sid(V1 + CONTROL, 0); sid(V2 + CONTROL, 0); } else {
          M[LIFT_PITCH1] = p - 4;
          if (M[LIFT_PITCH2]) M[LIFT_PITCH2] -= 3;
          sid(V2 + FREQ_HI, M[LIFT_PITCH2]);
        }
        if (stick() & FIRE) M[FIRE_HELD] = 0;
        else if (!M[FIRE_HELD]) {
          M[FIRE_HELD]++;
          if (M[FRAME_NO] === 0x0E) { yield* P.pocket_computer(); continue; }
          if (M[FRAME_NO] < 0x10) M[FIRE_COUNT]++;
        }
        const x = V(2);
        if ((V(0x10) & 2) || x < 0xA2 || x >= 0xB7 || M[FRAME_NO] !== 0x0E) { yield* P.agent_update(); continue; }
        yield* P.ride();
      }
    };
    // $3A36-$3A7E: the car, which keeps moving between corridors with the stick let go
    P.ride = function* () {                                          // $3A36
      let go = 0;                                                    // 0 the stick is read ($3A36), UP or DOWN the car's way
      for (;;) {
        const j = stick();
        if (!(j & UP) && go !== UP) go = go === DOWN || !go ? UP : go;
        else if (!(j & DOWN)) go = DOWN;
        else if (!go) { yield* P.agent_update(); return; }
        if (go === DOWN) { yield { cp: 0x3A45 }; yield* P.lift_up(); } else { yield { cp: 0x3A65 }; yield* P.lift_down(); }
        P.show_map_marker();
        if (M[go === DOWN ? CORRIDOR_ABOVE : CORRIDOR_BELOW]) return;
        if (M[DOOR_RIGHT] === 0x0B || M[DOOR_LEFT] === 0x0B) go = 0;
      }
    };
    P.lift_down = function* () {                                     // $855C: the picture moves down a row
      if (M[CORRIDOR_BELOW]) return;
      while (V(0x12) !== 0xA3) yield;
      const t = (M[TICK] + 2) & 0xFF;
      if (M[SHAFT_STEP]-- === 0) { M[SHAFT_STEP] = 5; M[MARKER_Y]--; }
      M[SHAFT_PHASE] = M[SHAFT_PHASE] ? M[SHAFT_PHASE] - 1 : 2;
      P.scroll_shaft_down();
      P.colour_corridors();
      yield* P.shaft_new_row_bottom();
      yield { cp: 0x8586 };                                          // the hum follows the interrupt's noise byte
      P.lift_sound();
      while (M[TICK] !== t) yield;
    };
    P.lift_up = function* () {                                       // $8592
      if (M[CORRIDOR_ABOVE]) return;
      while (V(0x12) !== 0x3B) yield;
      const t = (M[TICK] + 2) & 0xFF;
      P.scroll_shaft_up();
      yield* P.shaft_new_row_top();
      yield { cp: 0x85A6 };
      P.lift_sound();
      P.shaft_step();
      while (M[TICK] !== t) yield;
    };
    P.lift_sound = function () {
      if (M[LIFT_PITCH1] < 0x20) M[LIFT_PITCH1] += 4;
      if (M[LIFT_PITCH2] < 0x18) M[LIFT_PITCH2] += 3;
      const n = M[NOISE];
      sid(V1 + FREQ_HI, n >> 2 ^ M[LIFT_PITCH1]); sid(V2 + FREQ_HI, n >> 2 ^ M[LIFT_PITCH2]);
      const lo = (n >> 3) | (n & 1) << 6 | (n & 2) << 6;
      sid(V1 + FREQ_LO, lo); sid(V2 + FREQ_LO, lo);
      sid(V1 + AD, 0); sid(V2 + AD, 0); sid(V1 + SR, 0x8F); sid(V2 + SR, 0x8F);
      sid(V1 + CONTROL, 0x21); sid(V2 + CONTROL, 0x81);
    };
    P.shaft_step = function () {
      if (++M[SHAFT_STEP] >= 6) { M[SHAFT_STEP] = 0; M[MARKER_Y]++; }
      M[SHAFT_PHASE] = M[SHAFT_PHASE] >= 2 ? 0 : M[SHAFT_PHASE] + 1;
    };
    P.draw_shaft_view = function* () {
      set16(PTR_A, 0x4241); set16(PTR_COLOUR, 0xDA41);
      for (let x = 0x59; x >= 0;) {
        for (let y = 5; y >= 0; y--, x--) { put(PTR_A, y, M[0x0D00 + x]); put(PTR_COLOUR, y, M[0x0D5A + x]); }
        P.addr_up1();
      }
      M[CORRIDOR_ABOVE] = 0;
      for (let n = 0x10; n >= 0; n--) { P.scroll_shaft_up(); yield* P.shaft_new_row_top(); P.shaft_step(); }
      if (M[CORRIDOR_BELOW]) P.draw_corridor_marker();
      P.draw_pocket_computer();
    };
    P.draw_rock = function* () {
      set16(PTR_A, 0x4258); set16(PTR_COLOUR, 0xDA58);
      W(0x21, 0x0C); W(0x22, M[COLOUR_A]); W(0x23, M[COLOUR_B]);
      for (let x = 4; x >= 0; x--) {
        for (let y = 0x4F; y >= 0; y--) put(PTR_COLOUR, y, 1);
        for (let y = 0x26; y >= 0; y -= 2) { const r = (yield* P.random()) & 0x1C; put(PTR_A, y, r); put(PTR_A, y + 1, r + 2); }
        P.addr_down2();
      }
      P.addr_up6(); P.addr_up4();
      for (let x = 4; x >= 0; x--) {
        set16(PTR_COLOUR, w16(PTR_A) + 0x28);
        for (let y = 0x27; y >= 0; y--) put(PTR_COLOUR, y, at(PTR_A, y) + 1);
        P.addr_down2();
      }
      if (M[CORRIDOR_ABOVE]) return;
      set16(PTR_A, 0x4268); set16(PTR_COLOUR, 0xDA68);
      for (let x = 9; x >= 0; x--) {
        for (let y = 7; y >= 0; y--) { put(PTR_A, y, 0x28); put(PTR_COLOUR, y, 8); }
        put(PTR_A, 0, M[0x73C0 + x]); put(PTR_A, 7, M[0x73C0 + x]);
        P.addr_down1();
      }
      yield* P.wait_frame_top();
      W(0x11, 0x1B);
    };
    P.scroll_shaft_up = function () {
      if (M[CORRIDOR_BELOW]) {
        for (let x = 5; x >= 0; x--) M[0x4011 + x] = M[0x0D00 + x];
        wr(0xD813, 0); wr(0xD814, 0); M[CORRIDOR_BELOW] = 0;
      }
      for (const left of [0, 0x17]) {                                // the two sides of the shaft, 14 rows of 17 cells
        for (let a = left, n = 0; n < 14; n++, a += 0x28) for (let y = 0x10; y >= 0; y--) {
          M[SCREEN + a + y] = M[SCREEN + a + 0x28 + y]; wr(COLOURS + a + y, rd(COLOURS + a + 0x28 + y));
        }
        const a = left + 14 * 0x28;
        set16(PTR_A, SCREEN + a); set16(PTR_COLOUR, COLOURS + a); set16(PTR_B, SCREEN + a + 0x28); set16(PTR_COLOUR_B, COLOURS + a + 0x28);
      }
      M[T1] = 0xFF;
    };
    P.scroll_shaft_down = function () {
      if (M[CORRIDOR_ABOVE]) { for (let x = 5; x >= 0; x--) M[0x4241 + x] = 0x28; M[CORRIDOR_ABOVE] = 0; }
      let a = 0x4230;
      for (let n = 0; n < 14; n++, a -= 0x28) {
        for (let y = 0x27; y > 0x16; y--) M[a + y] = M[a - 0x28 + y];
        for (let y = 0x10; y >= 0; y--) M[a + y] = M[a - 0x28 + y];
      }
      set16(PTR_A, a); set16(PTR_B, a - 0x28);
    };
    P.colour_corridors = function () {
      for (let x = 1; x >= 0; x--) {
        M[T1] = x;
        const s = M[DOOR_RIGHT + x];
        let row = 0x0D;
        if (!(s & 0x80)) {
          if (s < 0x0E) P.colour_row16(s, x, 8);
          if (s < 0x0F && s >= 1) P.colour_row16(s - 1, x, 1);
          if (s < 0x10 && s >= 2) P.colour_row16(s - 2, x, M[CORRIDOR_COLOUR + x]);
          if (s < 0x15 && s >= 7) P.colour_row16(s - 7, x, 9);
          if (s < 8) continue;
          row = s - 8;
        }
        M[0x7607] = M[0x0E5E + row]; M[0x7606] = M[0x0E50 + row];
        const a = w16(0x7606) + M[0x0DD2 + x];
        for (let n = 0; n < 16; n++) wr(a - n, 1);
      }
    };
    P.colour_row16 = function (row, x, colour) {
      M[0x7627] = M[0x0E5E + row]; M[0x7626] = M[0x0E50 + row];
      const a = w16(0x7626) + M[0x0DD4 + x];
      for (let n = 0; n < 17; n++) wr(a - n, colour);
    };
    // A row of the shaft view: n cells leftwards from offset y, the glyphs and one colour.
    function cells(row, y, n, glyph, colour) {
      for (; n > 0; n--, y = (y - 1) & 0xFF) { M[SCREEN + row + y] = glyph(y); wr(COLOURS + row + y, colour); }
      return y;
    }
    // The rock of a new row: pairs of glyphs at random, or the lower halves of the row before.
    function* rock(row, y, odd, or) {
      if (odd) { for (let n = 0; n < 16; n++, y = (y - 1) & 0xFF) M[SCREEN + row + y] = M[SCREEN + row + (row ? -0x28 : 0x28) + y] + (row ? 1 : -1); return; }
      for (let n = 0; n < 8; n++) {
        yield* P.random();
        const r = (yield* P.random()) & 0x1C | or;
        M[SCREEN + row + y] = r; y = (y - 1) & 0xFF;
        M[SCREEN + row + y] = r + 2;
        wr(COLOURS + 1 + row + y, 1); wr(COLOURS + row + y, 1); y = (y - 1) & 0xFF;
      }
    }
    P.shaft_new_row_top = function* () {
      const row = 0x230;
      let y = 0;
      const cap = (x, g) => { y = M[0x0DD0 + x]; M[SCREEN + row + y] = g; wr(COLOURS + row + y, 8); };
      for (let x = 1; x >= 0; x--) {
        y = M[0x0DD2 + x]; M[T1] = x;
        const s = M[DOOR_RIGHT + x];
        let fill = false;
        if (s & 0x80) {
          fill = true;
          if (!M[SHAFT_STEP] && !(P.map_cell_above(y) & M[0x0DD6 + x])) {
            fill = false;
            M[CORRIDOR_COLOUR + x] = P.corridor_colour_above(x);
            M[DOOR_RIGHT + x] = 0x15;
            cells(row, y, 16, (c) => M[0x0E00 + c], 9);
            cap(x, 0x22);
          }
        } else {
          M[DOOR_RIGHT + x]--;
          if (s === 0x15) {
            const c = M[T2] = M[CORRIDOR_COLOUR + x];
            cells(row, y, 16, (n) => M[0x0DD8 + n], c);
            y = M[0x0DD0 + x]; wr(COLOURS + row + y, c); M[SCREEN + row + y] = 0x28;
          } else if (s === 0x10) y = cells(row, M[0x0DD4 + x], 17, (n) => M[0x0E28 + n], 1);
          else if (s === 0x0F) { cells(row, y, 16, () => 0x21, 8); cap(x, 0x23); }
          else if (s < 0x0F) fill = true;
        }
        if (fill) { yield* rock(row, y, M[SHAFT_STEP] & 1, 0); cap(x, M[0x0DBD + M[SHAFT_PHASE]]); }
      }
      if (M[SHAFT_STEP] !== 4) return;
      const m = M[MARKER_Y];
      if (m < 0xE6 && P.map_cell(m - 0xB6, y) !== 0xFF) return;
      for (let x = 7; x >= 0; x--) M[0x4240 + x] = M[0x0DC8 + x];
      M[CORRIDOR_ABOVE]++;
    };
    P.shaft_new_row_bottom = function* () {
      let y = 0;
      const cap = (x, g) => { y = M[0x0DD0 + x]; M[SCREEN + y] = g; wr(COLOURS + y, 8); };
      for (let x = 1; x >= 0; x--) {
        y = M[0x0DD2 + x]; M[T1] = x;
        const s = M[DOOR_RIGHT + x];
        let fill = false;
        if (s & 0x80) {
          fill = true;
          if (M[SHAFT_STEP] === 4 && !(P.map_cell_below(y) & M[0x0DD6 + x])) {
            fill = false;
            M[CORRIDOR_COLOUR + x] = P.corridor_colour_below(x);
            M[DOOR_RIGHT + x] = 0;
            cells(0, y, 16, () => 0x21, 8);
            cap(x, 0x23);
          }
        } else {
          M[DOOR_RIGHT + x] = s + 1 >= 0x16 ? 0xFF : s + 1;
          if (s === 0) y = cells(0, M[0x0DD4 + x], 17, (n) => M[0x0E28 + n], 1);
          else if (s === 1) {
            const c = M[T2] = M[CORRIDOR_COLOUR + x];
            cells(0, y, 16, (n) => M[0x0DD8 + n], c);
            y = M[0x0DD0 + x]; wr(COLOURS + y, c); M[SCREEN + y] = 0x28;
          } else if (s === 6) { cells(0, y, 16, (n) => M[0x0E00 + n], 9); cap(x, 0x22); }
          else if (s > 6) fill = true;
        }
        if (fill) { yield* rock(0, y, M[SHAFT_STEP] & 1, 1); cap(x, M[0x0DBD + M[SHAFT_PHASE]]); }
      }
      if (M[SHAFT_STEP] === 5) P.draw_corridor_bottom(y);
    };
    P.draw_corridor_bottom = function (y) { if (P.map_cell_below(y) === 0xFF) P.draw_corridor_marker(); };
    P.draw_corridor_marker = function () {
      for (let x = 7; x >= 0; x--) M[0x4010 + x] = M[0x0DC0 + x];
      wr(0xD813, 0x0F); wr(0xD814, 0x0F);
      M[CORRIDOR_BELOW]++;
    };
    P.map_cell_below = (y) => P.map_cell(M[MARKER_Y] - 0xBB, y);
    P.map_cell_above = (y) => P.map_cell(M[MARKER_Y] - 0xB8, y);
    P.map_cell = function (a, y) {
      if (a < 0) return 0xFF;
      M[T6] = y; M[T5] = a & 7;
      set16(PTR_DATA, w16(0x78A4 + ((a & 0xF8) >> 2)));
      return at(PTR_DATA, (M[MARKER_X] - 0x6B + M[T5]) & 0xFF);
    };
    P.map_room_index = () => P.map_room_index_a(M[MARKER_Y] - 0xB8);
    P.map_room_index_a = function (a) {
      a = a < 0 ? 0 : a & 0xF8;
      M[T6] = (a >> 3) + a;
      return (((M[MARKER_X] - 0x6B) & 0xFF) >> 4) + M[T6] & 0xFF;
    };
    function corridor_colour(a, x) {
      const y = P.map_room_index_a(a) + (x ? 0 : 1), r = M[ROOM_GRID + y] << 1 & 0xFF;
      M[0x78FE] = M[0x0E70 + r]; M[0x78FF] = M[0x0E71 + r];
      return M[w16(0x78FE)];
    }
    P.corridor_colour_below = (x) => corridor_colour(M[MARKER_Y] - 0xBA, x);
    P.corridor_colour_above = (x) => corridor_colour(M[MARKER_Y] - 0xB6, x);
    P.show_map_marker = function () {
      W(0x0C, M[MARKER_X]); W(0x0D, M[MARKER_Y]);
      W(0x2D, M[0x741F + (M[TICK] >> 2 & 7)]);
      M[T3] = 1;
      const g = P.reveal_map_cell();
      set16(PTR_A, 0x428A);
      for (let x = M[T2] >> 4; x >= 0; x--) P.addr_down1();
      put(PTR_A, M[T1], g);
    };
    P.reveal_room_cell = function () {
      const a = M[ENTRY_SIDE];
      M[T3] = (a === M[EXIT_SIDE] ? a ^ 1 : a) << 1;
      P.reveal_map_cell();
    };
    P.reveal_map_cell = function () {
      M[T1] = ((M[MARKER_X] - 0x68) & 0xFF) >> 3;
      const a = M[T2] = (M[MARKER_Y] - 0xB8 & 0xF8) << 1;
      let s = (M[T2] >> 4) + M[T2];
      s = (s & 0xFF) + M[T1] + (s >> 8);
      s = (s & 0xFF) + M[T3] + (s >> 8);
      const y = s & 0xFF, g = (y + 0x8A + (s >> 8)) & 0xFF;
      M[0xFF30 + y] = g;
      return g;
    };
    // The shaft view, set up as the agent comes out of a room.
    P.enter_shaft = function* () {
      W(0, 0xCA);
      W(3, 0x6A); M[AGENT_Y] = 0x6A; W(5, 0x5E); M[AGENT_Y + 2] = 0x5E; W(7, 0x73); M[AGENT_Y + 4] = 0x73;
      M[ROOM_SPRITES] = 0xCF; M[ROOM_COLOUR] = 0x0C;
      const x = ((M[MARKER_X] - 0x6B) & 0xFF) >> 4;
      M[COLOUR_A] = M[0xB035 + x]; M[COLOUR_B] = M[0xB03D + x];
      yield* P.wait_frame_top();
      W(0x11, V(0x11) & 0xEF);
      W(0x18, V(0x18) & 0xF0 | 2);
      M[DOOR_LEFT] = M[DOOR_RIGHT] = 0xFF;
      M[MARKER_Y] -= 2; M[SHAFT_STEP] = 0;
      yield* P.draw_shaft_view();
      P.draw_corridor_bottom(0xFF);
      P.clear_message();
      P.draw_map_frame();
      for (let y = 0; y < 0x400; y++) { M[0xC100 + y] = M[SCREEN + y]; M[SCREEN + y] = 0x53; }
      P.lift_sprite_pointer();
      P.lift_car_sprites();
      yield* P.wait_frame_top();
      W(0x11, V(0x11) | 0x10);
    };
    P.lift_car_sprites = function () {
      W(0x0E, 0xAC); W(0x0F, 0x4D); M[0x43FF] = 0x11;
      W(0x10, V(0x10) & 0x7E);
      W(0x2E, 1); W(0x27, M[COLOUR_A]); W(0x25, M[COLOUR_B]);
      W(0, 0xA0); W(1, 0x5E); W(0x1D, 0); W(0x17, 1); W(0x1C, 1);
      M[POINTERS] = 0x12;
    };

    // ---------------------------------------------------------------- the cell pointers
    function step_ptr(d) {
      const a = M[PTR_A] + d;
      M[PTR_A] = M[PTR_COLOUR] = a;
      if (a > 0xFF) { M[PTR_A + 1]++; M[PTR_COLOUR + 1]++; } else if (a < 0) { M[PTR_A + 1]--; M[PTR_COLOUR + 1]--; }
    }
    P.addr_up6 = () => step_ptr(-0xF0);
    P.addr_up_page = () => { M[PTR_A + 1]--; M[PTR_COLOUR + 1]--; step_ptr(-0x18); };
    P.addr_up5 = () => step_ptr(-0xC8);
    P.addr_up4 = () => step_ptr(-0xA0);
    P.addr_up1 = () => step_ptr(-0x28);
    P.addr_down6 = () => step_ptr(0xF0);
    P.addr_down1 = () => step_ptr(0x28);
    P.addr_down2 = () => step_ptr(0x50);
    P.add_to_ptr = (n) => set16(PTR_DATA, w16(PTR_DATA) + n);

    // ---------------------------------------------------------------- the pocket computer
    P.reset_counters_text = function () { for (let y = 1; y >= 0; y--) M[0x3439 + M[0xA227 + y]] = 0x80; };
    P.clear_message = function () {
      set16(PTR_A, 0x4286);
      for (let x = 7; x >= 0; x--) { for (let y = 0x15; y >= 0; y--) put(PTR_A, y, 0x53); P.addr_down1(); }
      M[UNDO_SLOT] = 0xFF;
    };
    P.draw_pocket_computer = function () {
      for (let y = 0; y < 0x190; y++) { M[0x4258 + y] = M[0x3313 + y]; wr(0xDA58 + y, M[0x34A3 + y]); }
      set16(PTR_A, 0x4358); set16(PTR_COLOUR, 0xDB58);
      M[SELECTED] = M[UNDO_SLOT] = 0xFF;
    };
    P.paint_slots = function () {
      for (let y = 5; y >= 0; y--) { M[T1] = y; P.paint_slot(y, M[SLOT_COLOUR + y]); }
      for (let a = 0xDA8D; a <= 0xDB55; a += 0x28) wr(a, 7);
    };
    P.pocket_computer = function* () {
      yield* P.wait_tick();
      W(0x10, V(0x10) & 0xCF); W(0x1C, V(0x1C) & 0x8F);
      P.clear_message();
      P.copy_display_chars();
      P.sound_tone(0x64, 0x79);
      P.paint_slots();
      P.show_status_line();
      yield* P.show_hand();
      P.show_slot_frame();
      P.show_memory_frame();
      for (;;) {
        yield* P.wait_tick_or_end();
        if (M[HAND_MODE] < 2) P.draw_clock(); else if (M[HAND_MODE] === 2) P.phone_sound_setup();
        const [x, y] = P.move_hand();
        if (!M[HAND_MODE]) { W(0x0A, V(8) + 0x18); W(0x0B, V(9)); }
        if (stick() & FIRE) { M[FIRE_HELD] = 0; continue; }
        if (M[FIRE_HELD]) continue;
        M[FIRE_HELD]++;
        if (!M[HAND_MODE]) yield* P.pc_drop_piece();
        else if (M[HAND_MODE] >= 2) yield* P.phone_menu_click(y);
        else if (yield* P.pc_button_grid(x, y)) return;
      }
    };
    P.pc_drop_piece = function* () {                                 // $3AFD: fire while a piece is carried
      const h = V(9), x = V(8) >> 1;
      let y = 0;
      if (h >= 0xB8) { if (h < 0xC5) return; y = 3; }
      if (x >= 0x32) {
        y++;
        if (x < 0x44) return;
        if (x >= 0x4E) { y++; if (x < 0x5F) return; }
      }
      if (y === M[CARRIED]) {
        P.sound_tone(0x96, 0x8B);
        P.show_hand_at_slot(y);
        P.show_slot_frame();
        P.show_memory_frame();
      } else if (y === 0 || y === 3) P.sound_tone(0x2C, 0xC1);
      else yield* P.pc_select_slot(y);
    };
    P.pc_select_slot = function* (y) {
      M[0x3B66] = M[0x7A55 + y]; M[0x3B67] = M[0x7A5B + y];
      if (M[SLOT_USED + y]) {
        M[T1] = V(0x2C) & 15;
        const clash = (rd(w16(0x3B66)) & 15) !== M[T1];
        if (clash || P.test_overlap(y)) { M[UNDO_SLOT] = 0xFF; yield* P.show_message(clash ? 0x821E : 0x8234); return; }
        M[SELECTED] = y;
        P.save_undo();
      } else { M[UNDO_SLOT] = 0xFF; M[SELECTED] = y; }
      M[SLOT_USED + y] = 1;
      set16(PTR_DATA, w16(0x3B66));
      const c = V(0x2C);
      M[SLOT_COLOUR + y] = c;
      for (let x = 2; x >= 0; x--) { for (let n = 5; n >= 0; n--) put(PTR_DATA, n, c); P.add_to_ptr(0x28); }
      P.sound_tone(0x96, 0x8B);
      P.draw_piece(M[SELECTED]);
      yield* P.show_hand();
      P.show_slot_frame();
      yield* P.check_solution();
      P.show_memory_frame();
    };
    // Fire on the panel, by the hand's X/2 and Y; true when the computer is switched off.
    P.pc_button_grid = function* (x, y) {
      if (x < 0x84) { yield* P.pc_display_click(x, y); return false; }
      const row = y < 0xB1 ? -1 : y < 0xC1 ? 0 : y < 0xC9 ? -1 : y < 0xD9 ? 1 : y < 0xE1 ? -1 : 2;
      const column = x < 0x8C ? 0 : x < 0x90 ? -1 : x < 0x98 ? 1 : x < 0x9C ? -1 : 2;
      if (row < 0 || column < 0) return false;
      P.sound_click();
      switch (row * 3 + column) {
        case 0: yield* P.flip_piece_v(); yield* P.check_solution(); break;
        case 1: yield* P.flip_piece_h(); yield* P.check_solution(); break;
        case 2: yield* P.clear_slot(); break;
        case 3:
          W(0x15, V(0x15) & 0x8F);
          yield* P.show_map();
          W(0x15, V(0x15) | 0x40);
          return true;
        case 4: yield* P.undo_piece(); break;
        case 5: M[CLOCK_STOPPED]++; yield* P.show_message(0x828C); M[CLOCK_STOPPED] = 0; break;
        case 6: yield* P.recolour_piece(5); break;
        case 7: yield* P.recolour_piece(7); break;
        case 8: yield* P.recolour_piece(3); break;
      }
      return false;
    };
    P.pc_left_keys = function* (x, y) {
      if (x < 0x13 || x >= 0x1C) return;
      if (y < 0xBF) { yield* P.memory_forward(); P.show_memory_frame(); return; }
      if (y < 0xC8) return;
      if (y < 0xD7) { yield* P.memory_back(); P.show_memory_frame(); return; }
      if (y >= 0xE0) yield* P.phone();
    };
    P.pc_display_click = function* (x, y) {
      if (y >= 0xDF) { yield* P.pc_left_keys(x, y); return; }
      if (x >= 0x7A) return;
      if (x < 0x28) { yield* P.pc_left_keys(x, y); return; }
      let slot = y < 0xC7 ? 0 : 3;
      if (x >= 0x40) {
        slot++;
        if (x < 0x48) return;
        if (x >= 0x60) { slot++; if (x < 0x64) return; }
      }
      if (slot !== M[SELECTED]) {
        if (slot !== 0 && slot !== 3) {
          if (!M[SLOT_USED + slot]) { P.sound_tone(0x2C, 0xC1); return; }
          M[SELECTED] = slot; M[UNDO_SLOT] = 0xFF;
          yield* next_tick(0x3CBA);
          P.sound_tone(0x64, 0x79);
          P.show_slot_frame();
          return;
        }
        if (M[PIECES] === 0xFF || (slot && M[PIECES + 1] === 0xFF)) { P.sound_tone(0x2C, 0xC1); return; }
      }
      M[CARRIED] = slot;
      P.sound_tone(0x7E, 0x97);
      W(0x15, V(0x15) & 0xCF);
      P.draw_piece(slot);
      yield* P.wait_tick();
      M[0x43FC] = 0x36; M[0x43FD] = 0x37;
      const sx = M[0x720C + slot], sy = M[0x7212 + slot], c = M[SLOT_COLOUR + slot];
      W(8, sx); W(0x0A, sx + 0x18); W(9, sy); W(0x0B, sy);
      W(0x10, V(0x10) & 0xCF);
      W(0x2B, c); W(0x2C, c);
      W(0x1D, V(0x1D) & 0xCF); W(0x17, V(0x17) & 0xCF); W(0x15, V(0x15) | 0x30);
      M[HAND_TOP] = 0xB3; M[HAND_BOTTOM] = 0xCA; M[HAND_LEFT] = 0x29; M[HAND_RIGHT] = 0x64;
      M[HAND_MODE] = 0;
    };
    P.move_hand = function () {
      let x = V(8) >> 1 | (V(0x10) & 0x10) << 3;
      const y = V(9), j = stick();
      if (!(j & UP) && y >= M[HAND_TOP]) W(9, V(9) - 1);
      if (!(j & DOWN) && y < M[HAND_BOTTOM]) W(9, V(9) + 1);
      if (!(j & LEFT) && x >= M[HAND_LEFT]) x--;
      else if (!(j & RIGHT) && x < M[HAND_RIGHT]) x++;
      else return [x, y];
      W(8, x << 1);
      W(0x10, x & 0x80 ? V(0x10) | 0x10 : V(0x10) & 0xEF);
      return [x, y];
    };
    P.copy_display_chars = function () { M.copyWithin(0x5C50, 0xC690, 0xC9F0); };
    P.show_hand = function* () {
      yield* next_tick(0x3E39);
      for (let y = 0xDE; y > 0; y--) M[0x4285 + y] = M[0x3340 + y];
      if (!(M[SELECTED] & 0x80)) { P.show_hand_at_slot(M[SELECTED]); return; }
      W(9, 0xD1); W(8, 0x10); W(0x10, V(0x10) | 0x10);
      P.show_hand_at_slot(-1);
    };
    P.show_hand_at_slot = function (y) {
      if (y >= 0) { W(9, M[0x7212 + y] + 8); W(8, M[0x720C + y] + 0x16); }
      M[0x43FC] = 0x10; W(0x2B, 1);
      W(0x15, V(0x15) & 0x8F | 0x10);
      M[HAND_TOP] = 0xB0; M[HAND_BOTTOM] = 0xE6; M[HAND_LEFT] = 0x0E; M[HAND_RIGHT] = 0xA2;
      M[HAND_MODE] = 1;
    };
    P.show_slot_frame = function () {
      const y = M[SELECTED];
      if (y & 0x80) return;
      M[0x43FE] = 0x13;
      W(0x10, V(0x10) & 0xBF);
      W(0x0C, M[0x720C + y]); W(0x0D, M[0x7212 + y]);
      W(0x2D, 8); W(0x1D, V(0x1D) | 0x40); W(0x15, V(0x15) | 0x40);
    };
    P.show_memory_frame = function () {
      W(0x15, V(0x15) & 0xDF);
      M.fill(0, 0x4D80, 0x4DC0);
      const x = M[MEMORY_POS];
      if (M[PIECES + x] & 0x80) return;
      if (M[PIECES + x] & 0x40) P.draw_frame_rows(0x1A);
      if (!(M[PIECES + 1 + x] & 0x80) && (M[PIECES + 1 + x] & 0x40)) P.draw_frame_rows(0x38);
      W(0x0B, 0xB4); W(0x0A, 0x36);
      W(0x10, V(0x10) & 0xDF); W(0x17, V(0x17) | 0x20);
      M[0x43FD] = 0x36; W(0x2C, 0x0A);
      W(0x15, V(0x15) | 0x20);
    };
    P.draw_frame_rows = function (y) { for (let x = 7; x >= 0; x--, y -= 3) M[0x4D80 + y] = 0x1F; };
    P.sound_click = function () { P.sound_tone(0xC8, 0xF3); };
    P.sound_tone = function (hi, lo) {
      sid(V3 + FREQ_HI, hi); sid(V3 + FREQ_LO, lo); sid(V3 + AD, 0); sid(V3 + SR, 0xF0);
      M[SOUND_TIMER] = 8;
      sid(V1 + CONTROL, 8); sid(V2 + CONTROL, 8); sid(V3 + CONTROL, 0x11);
    };
    P.draw_piece = function (slot) {                                 // $3F63
      P.slot_address(slot);
      set16(T2, w16(PTR_DATA) + 0x18);
      PIECE_ORDER.forEach((y, n) => {
        const l = w16(PTR_DATA) + y, r = w16(T2) + y, x = 0x3E - n;
        if (M[HAND_MODE]) { M[0x4D80 + x] = M[l]; M[0x4DC0 + x] = M[r]; } else { M[l] |= M[0x4D80 + x]; M[r] |= M[0x4DC0 + x]; }
      });
      M[T1] = 0;
    };
    P.test_overlap = function (slot) {
      M.fill(0, 0xC100, 0xC190);
      for (let x = 7; x >= 0; x--) {
        for (const a of [0xC100, 0xC130, 0xC160]) M[a + x] = 0xC0;
        for (const a of [0xC128, 0xC158, 0xC188]) M[a + x] = 3;
      }
      for (let x = 0x28; x >= 0; x -= 8) M[0xC100 + x] = M[0xC164 + x] = 0xFF;
      M[T3] = slot;
      P.slot_address(slot);
      set16(T1, w16(PTR_DATA) + 0x18);
      for (let n = 0; n < 63; n++) {
        const y = PIECE_ORDER[n], x = 0x3E - n;
        M[T4] = 2 - n % 3;
        if ((M[0x4D80 + x] & at(PTR_DATA, y)) !== M[0xC100 + y] || (M[0x4DC0 + x] & at(T1, y)) !== M[0xC118 + y]) return true;
      }
      return false;
    };
    P.check_solution = function* () {
      P.slot_address(M[SELECTED]);
      set16(T1, 0xC9F0);
      let n = 8, found = false;
      for (; n >= 0; n--) {
        let y = 0x8F;
        while (y >= 0 && at(PTR_DATA, y) === at(T1, y)) y--;
        if (y < 0) { found = true; break; }
        set16(T1, w16(T1) + 0x90);
      }
      M[T3] = n;
      if (!found) return;
      const k = 8 - n;
      if (M[SOLVED + k]) { yield* P.show_message(0x82A2); return; }
      M[SOLVED + k]++; M[PUZZLES_SOLVED]++;
      M[0x345D + k] = M[0x43A2 + k] = M[0x4FB5 + k];
      for (let i = 0; i < 4; i++) { M[T1] = 3 - i; P.remove_piece(k * 4 + i); }
      M[T1] = 0xFF;
      yield* P.wait_tick();
      M.fill(0, 0x5C50, 0x5CE0); M.fill(0, 0x5E00, 0x5E90);
      for (const [i, to] of [[0, 0x5C50], [1, 0x5E00]]) {
        const p = M[PIECES + M[MEMORY_POS] + i];
        if (p & 0x80) break;
        P.build_piece(p);
        M.copyWithin(to, 0x5000, 0x5090);
      }
      for (let y = 4; y >= 0; y--) { P.sound_click(); yield* P.wait_ticks(0x10); }
      yield* P.clear_slot();
      M[UNDO_SLOT] = 0xFF;
    };
    P.remove_piece = function (n) {
      M[T4] = n;
      let x = 0;
      for (;;) {
        if ((M[PIECES + x] & 0x3F) === n) {
          do { M[PIECE_COLOURS + x] = M[PIECE_COLOURS + 1 + x]; M[PIECES + x] = M[PIECES + 1 + x]; } while (!(M[PIECES + x++] & 0x80));
          break;
        }
        if (M[PIECES + x] & 0x80) break;
        x++;
      }
      if (M[MEMORY_POS] && (M[PIECES + M[MEMORY_POS]] & 0x80)) M[MEMORY_POS]--;
      const p = M[MEMORY_POS], c = M[PIECE_COLOURS + 1 + p];
      P.set_slot_colour(0, M[PIECE_COLOURS + p]);
      P.set_slot_colour(3, c);
    };
    P.show_message = function* (a) {
      set16(PTR_DATA, a);
      P.sound_tone(0x2C, 0xC1);
      for (let y = 0; y < 0x16;) {
        yield* next_tick(0x81D2);
        for (let x = 0; x < 2; x++, y++) {
          M[PANEL_LINE + y] = at(PTR_DATA, y); wr(0xDB76 + y, 7);
          M[0x439E + y] = M[0x8208 + y]; wr(0xDB9E + y, 1);
        }
      }
      while (!(stick() & FIRE)) yield;
      while (stick() & FIRE) yield;
      P.show_status_line();
    };
    P.show_status_line = function () { for (let y = 0x3D; y >= 0; y--) { M[PANEL_LINE + y] = M[0x3431 + y]; wr(0xDB76 + y, M[0x35C1 + y]); } };
    P.slot_address = function (a) {
      const hi = a << 7 >> 8 & 0xFF, s = (a << 7 & 0xFF) + (a << 4 & 0xFF);
      M[T1] = s; M[T2] = hi;
      const x = hi + (s >> 8) & 0xFF;
      set16(PTR_DATA, (x << 8 | M[T1]) + 0x5C50);
      return x << 8 | M[T1];
    };
    P.draw_clock = function () {
      P.draw_bcd(M[SECONDS], 6); P.draw_bcd(M[MINUTES], 3); P.draw_bcd(M[HOURS], 0);
      if (!(M[HOURS] & 0xF0)) M[0x43AC] = 0x53;
    };
    P.draw_bcd = function (v, y) { M[0x43AD + y] = 0x80 + (v & 15); M[0x43AC + y] = 0x80 + (v >> 4); };

    // the pieces' keys
    P.flip_piece_v = function* () {
      if (M[SELECTED] & 0x80) { yield* P.show_message(0x824A); return; }
      P.slot_address(M[SELECTED]);
      const p = w16(PTR_DATA);
      set16(0x7939, p); set16(0x793F, p);
      let q = [0x28, 0x8C];
      for (let n = 9; n >= 0; n--) { M[T1] = n; yield* P.wait_ticks(2); q = P.flip_v_step(...q); }
      M[T1] = 0xFF;
    };
    P.flip_v_step = function (x, y) {
      const p = w16(PTR_DATA), q = w16(0x7939);
      for (let n = 0; n < 6; n++, x -= 8, y -= 8) { const v = M[q + x]; M[q + x] = M[p + y]; M[p + y] = v; }
      M[T2] = 0xFF;
      y += 0x2F; x += 0x31;
      return [x === 0x30 ? 0x58 : x, y === 0x87 ? 0x5F : y];
    };
    P.flip_piece_h = function* () {
      if (M[SELECTED] & 0x80) { yield* P.show_message(0x824A); return; }
      P.slot_address(M[SELECTED]);
      const p = w16(PTR_DATA);
      set16(0x799E, p); set16(0x79AC, p);
      let q = [0, 0x28];
      for (let n = 0x14; n >= 0; n--) { M[T2] = n; yield* P.wait_tick(); q = P.flip_h_step(...q); }
      M[T2] = 0xFF;
    };
    P.flip_h_step = function (x, y) {
      const p = w16(PTR_DATA), q = w16(0x799E);
      for (let n = 0; n < 3; n++, x += 8, y -= 8) {
        const v = M[q + x];
        M[q + x] = M[REVERSED + M[p + y]]; M[p + y] = M[REVERSED + v];
        M[T3] = x;
      }
      M[T1] = 0xFF;
      x -= 0x17; y += 0x19;
      if (x === 8) { x = 0x30; y = 0x58; }
      if (x === 0x38) { x = 0x60; y = 0x88; }
      return [x, y];
    };
    P.clear_slot = function* () {
      if (M[SELECTED] & 0x80) { yield* P.show_message(0x824A); return; }
      P.save_undo();
      for (let y = 0x8F; y >= 0; y--) put(PTR_DATA, y, 0);
      let y = M[SELECTED];
      M[SLOT_USED + y] = 0;
      for (;;) {
        if (++y >= 6) y = 1;
        if (y === 3) y++;
        if (y === M[SELECTED]) break;
        if (M[SLOT_USED + y]) { M[SELECTED] = y; P.show_slot_frame(); return; }
      }
      M[SELECTED] = 0xFF;
      W(0x15, V(0x15) & 0xBF);
    };
    P.recolour_piece = function* (c) {
      if (M[SELECTED] & 0x80) { yield* P.show_message(0x824A); return; }
      P.set_slot_colour(M[SELECTED], c);
    };
    P.set_slot_colour = function (y, c) { M[SLOT_COLOUR + y] = c; P.paint_slot(y, c); };          // $7A34
    P.paint_slot = function (y, c) {
      M[PTR_DATA] = M[0x7A55 + y]; M[PTR_DATA + 1] = M[0x7A5B + y];
      for (let x = 2; x >= 0; x--) { for (let n = 5; n >= 0; n--) put(PTR_DATA, n, c); P.add_to_ptr(0x28); }
    };
    P.undo_piece = function* () {
      const y = M[UNDO_SLOT];
      if (y & 0x80) { yield* P.show_message(0x8276); return; }
      M[SLOT_USED + y] = 1; M[SELECTED] = y;
      P.slot_address(y);
      for (let n = 0x8F; n >= 0; n--) put(PTR_DATA, n, M[0xC100 + n]);
      M[UNDO_SLOT] = 0xFF;
      P.show_slot_frame();
    };
    P.save_undo = function () {
      P.slot_address(M[SELECTED]);
      for (let n = 0x8F; n >= 0; n--) M[0xC100 + n] = at(PTR_DATA, n);
      M[UNDO_SLOT] = M[SELECTED];
    };
    // The memory window's five rows of glyphs ($5C50 and $5E00 are the two pieces' slots) and of
    // colours, in the order the window scrolls.
    const MEMORY_GLYPHS = [0x5C50, 0x5C80, 0x5CB0, 0x5E00, 0x5E30, 0x5E60], MEMORY_COLOURS = [0xDA87, 0xDAAF, 0xDAD7, 0xDAFF, 0xDB27, 0xDB4F];
    function* scroll_memory(glyphs, colours, step) {
      for (let x = 2; x >= 0; x--) {
        yield* P.wait_tick();
        for (let y = 0x2F; y >= 0; y--) {
          for (let k = 0; k < 5; k++) M[glyphs[k] + y] = M[glyphs[k + 1] + y];
          M[glyphs[5] + y] = at(PTR_DATA, y);
        }
        set16(PTR_DATA, w16(PTR_DATA) + step);
        for (let y = 5; y >= 0; y--) {
          for (let k = 0; k < 5; k++) wr(colours[k] + y, rd(colours[k + 1] + y));
          wr(colours[5] + y, M[NEW_COLOUR]);
        }
      }
      M[SLOT_COLOUR] = rd(0xDA87); M[SLOT_COLOUR + 3] = rd(0xDAFF);
    }
    P.memory_forward = function* () {
      const y = M[MEMORY_POS];
      if ((M[PIECES + y] | M[PIECES + 1 + y] | M[PIECES + 2 + y]) & 0x80) { yield* P.show_message(0x8260); return; }
      M[MEMORY_POS]++;
      M[NEW_COLOUR] = M[PIECE_COLOURS + 2 + y];
      P.build_piece(M[PIECES + 2 + y]);
      set16(PTR_DATA, 0x5000);
      yield* scroll_memory(MEMORY_GLYPHS, MEMORY_COLOURS, 0x30);
    };
    P.memory_back = function* () {
      if (!M[MEMORY_POS]) { yield* P.show_message(0x8260); return; }
      const y = --M[MEMORY_POS];
      M[NEW_COLOUR] = M[PIECE_COLOURS + y];
      P.build_piece(M[PIECES + y]);
      set16(PTR_DATA, 0x5060);
      yield* scroll_memory(MEMORY_GLYPHS.slice().reverse(), MEMORY_COLOURS.slice().reverse(), -0x30);
    };

    // ---------------------------------------------------------------- the phone
    P.phone = function* () {
      M[HAND_MODE]++;
      yield* P.wait_tick();
      P.clear_message();
      W(0x15, V(0x15) & 0x9F);
      set16(PTR_A, 0x439E); set16(PTR_COLOUR, 0xDB9E);
      for (let x = 0xAF; x >= 0;) {
        for (let y = 0x15; y >= 0; y--, x--) { M[0xC220 + x] = at(PTR_COLOUR, y); put(PTR_A, y, M[0x7C44 + x]); }
        P.addr_up1();
      }
      set16(PTR_A, 0xDA86);
      for (let x = 7; x >= 0; x--) {
        for (let y = 0x15; y > 1; y--) put(PTR_A, y, M[0x7C3C + x]);
        put(PTR_A, 1, 9); put(PTR_A, 0, 9);
        P.addr_down1();
      }
      M[HAND_LEFT] = 0x28; M[HAND_RIGHT] = 0x24; M[HAND_TOP] = 0xB3; M[HAND_BOTTOM] = 0xEF;
      yield* P.wait_ticks(3);
      W(9, 0xEF); W(8, 0x4E);
    };
    P.phone_sound_setup = function () {
      sid(V2 + AD, 0); sid(V3 + AD, 0); sid(V2 + SR, 0xF0); sid(V3 + SR, 0xF0);
      sid(V2 + FREQ_LO, 0x6D); sid(V2 + FREQ_HI, 0x16); sid(V3 + FREQ_LO, 0x31); sid(V3 + FREQ_HI, 0x1C);
      sid(0x16, 0x40); sid(0x15, 0); sid(VOLUME, 0x12);
      both(0x11);
      M[SOUND_TIMER] = 2;
    };
    P.phone_menu_click = function* (y) {
      if (y >= 0xE8) { yield* P.phone_hang_up(); return; }
      if (y >= 0xE1) return;
      if (y >= 0xC8) { yield* P.phone_call(0x7E3D, 0x7FD7, P.phone_answer_enough); return; }
      if (y < 0xC2) yield* P.phone_call(0x7E36, 0x7F8D, P.phone_answer_orient);
    };
    P.phone_call = function* (number, routine, answer) {             // $7D9D and $7DE6
      P.i = 1;
      P.add_minutes(2);
      P.i = 0;
      set16(0x7DCE, number); set16(0x7DE3, routine);
      for (let x = 6; x >= 0; x--) {
        yield* P.wait_ticks(4);
        both(0);
        yield* P.wait_ticks(2);
        P.dial_tone(M[number + x] || 0x0B);
      }
      M[SOUND_TIMER] = 4;
      yield* P.phone_line();
      yield* answer();
    };
    P.phone_hang_up = function* () {
      P.clear_message();
      set16(PTR_A, 0xDB9E);
      for (let x = 0xAF; x >= 0;) { for (let y = 0x15; y >= 0; y--, x--) put(PTR_A, y, M[0xC220 + x]); P.addr_up1(); }
      yield* P.show_hand();
      P.show_status_line();
      P.show_slot_frame();
      P.show_memory_frame();
      sid(VOLUME, 5);
    };
    P.dial_tone = function (y) {
      sid(V2 + FREQ_LO, M[0x7E6D + y]); sid(V2 + FREQ_HI, M[0x7E79 + y]); sid(V3 + FREQ_LO, M[0x7E85 + y]); sid(V3 + FREQ_HI, M[0x7E91 + y]);
      sid(VOLUME, 0x15);
      both(0x11);
      M[SOUND_TIMER] = 8;
    };
    P.phone_line = function* () {
      const r = (yield* P.random()) & 15;
      yield* P.wait_ticks(r + 0x1F + P.c);
      sid(V3 + FREQ_HI, 3);
      for (let x = (yield* P.random()) & 3; x >= 0; x--) yield* P.phone_click();
      yield* P.wait_ticks((yield* P.random()) & 15);
      sid(V2 + FREQ_LO, 0x80); sid(V3 + FREQ_LO, 0x80); sid(V2 + FREQ_HI, 0x28); sid(V3 + FREQ_HI, 0x1E);
      sid(VOLUME, 0x15);
      for (let x = 0x13; x >= 0; x--) { yield* P.wait_tick(); both(0x11); yield* P.wait_ticks(2); both(0); }
      yield* P.wait_ticks((yield* P.random()) & 0x1F);
      sid(V3 + FREQ_HI, 3);
      for (let x = (yield* P.random()) & 1; x >= 0; x--) yield* P.phone_click();
      sid(V3 + FREQ_LO, 0x8D); sid(V3 + FREQ_HI, 0x8E); sid(V2 + FREQ_LO, 0x5E); sid(V2 + FREQ_HI, 0x51);
      sid(V2 + PULSE_LO, 0); sid(V3 + PULSE_LO, 0); sid(V2 + PULSE_HI, 8); sid(V3 + PULSE_HI, 8);
      sid(VOLUME, 2);
      sid(V3 + CONTROL, 0x41);
      yield* P.wait_ticks(0x20);
      sid(V2 + CONTROL, 0x41);
      yield* P.wait_ticks(0x30);
      both(0);
    };
    P.phone_click = function* () {
      sid(V3 + CONTROL, 0x21); sid(VOLUME, 5);
      yield* P.wait_tick();
      sid(V3 + CONTROL, 0);
      yield* P.random();
      yield* P.wait_tick();                                          // the listing's routine runs on into it
    };
    P.phone_answer_orient = function* () {
      const first = M[MEMORY_POS];
      if (M[PIECES + first] & 0x80) { yield* P.show_phone_answer(0x57); return; }
      for (const [i, to] of [[0, 0x5C50], [1, 0x5E00]]) {
        const p = M[PIECES + first + i];
        if (p & 0x80) break;
        M[PIECES + first + i] = p | 0x40;
        const r = 0xBFC3 + ((p | 0x40) << 2 & 0xFF);
        M[T1] = M[r]; M[r] &= 3;
        P.redraw_piece(to);
      }
      yield* P.show_phone_answer(0x41);
    };
    P.phone_answer_enough = function* () {
      const p = M[PIECES + M[MEMORY_POS]];
      if (p & 0x80) { yield* P.show_phone_answer(0x57); return; }
      const k = M[T1] = M[0xBFC0 + (p << 2 & 0xFF)];
      M[T2] = 0;
      for (let x = 0; !(M[PIECES + x] & 0x80); x++) if (M[0xBFC0 + (M[PIECES + x] << 2 & 0xFF)] === k) M[T2]++;
      yield* P.show_phone_answer(M[T2] >= 4 ? 0x15 : 0x2B);
    };
    P.show_phone_answer = function* (x) {
      for (let y = 0x15; y >= 0; y--, x--) M[PANEL_LINE + y] = M[0x7CF4 + x];
      yield* P.wait_ticks(0x40);
      M.fill(0x53, PANEL_LINE, PANEL_LINE + 0x16);
    };

    // ---------------------------------------------------------------- the map on the display
    P.show_map = function* () {
      yield* P.wait_tick();
      P.clear_message();
      yield* P.wait_tick();
      M.copyWithin(0xC690, 0x5C50, 0x5FB0);
      M.copyWithin(0x5C50, 0xFC00, 0xFF30);
      M.copyWithin(0x5F80, 0xB56D, 0xB59D);
      P.draw_map_frame();
    };
    P.draw_map_frame = function () {
      set16(PTR_A, 0x4287); set16(PTR_COLOUR, 0xDA87);
      const cell = (y, g, c) => { put(PTR_A, y, g); put(PTR_COLOUR, y, c); };
      for (let y = 0x14; y >= 0; y--) cell(y, 0xF4, 7);
      put(PTR_A, 0, 0xF0); put(PTR_A, 0x14, 0xF1);
      P.addr_down1();
      for (let n = 5, x = 0; n >= 0; n--) {
        cell(0, 0xF5, 7); cell(1, 0xFC, 5);
        for (let y = 2; y < 0x13; y++) cell(y, M[0xFF30 + x++], 5);
        cell(0x13, 0xFC, 5); cell(0x14, 0xF5, 7);
        P.addr_down1();
      }
      M[T1] = 0xFF;
      for (let y = 0x14; y >= 0; y--) cell(y, 0xF4, 7);
      put(PTR_A, 0, 0xF2); put(PTR_A, 0x14, 0xF3);
      M.fill(0, 0x4D80, 0x4DC0);
      M[0x4D80] = M[0x4D83] = M[0x4D86] = 0xC0;
      W(0x0C, M[MARKER_X]); W(0x0D, M[MARKER_Y]);
      W(0x10, V(0x10) & 0xBF); W(0x2D, 0); W(0x1D, V(0x1D) & 0xBF);
      P.lift_sprite_pointer();
    };
    P.lift_sprite_pointer = function () { M[0x43FE] = 0x36; };

    // ---------------------------------------------------------------- the interrupt and the clock
    P.irq_trampoline = function () { W(0x19, V(0x19)); M[TICK]++; };                                    // while speech plays
    P.irq = function () {
      W(0x19, V(0x19));
      if (V(0x12) < 0xF0) {                                          // line $AA: the panel begins
        W(0x12, 0xFF);
        if (!M[IN_ROOM]) { W(0x22, 0x0E); W(0x23, 6); W(0x21, 0); W(0x18, 6); }
        return;
      }
      if (!M[IN_ROOM]) {
        W(0x12, 0xAA); W(0x21, 0x0C); W(0x22, M[COLOUR_A]); W(0x23, M[COLOUR_B]);
        W(0x18, V(0x18) & 0xF0 | 2);
        if (M[SOUND_TIMER] && --M[SOUND_TIMER] === 0) both(8);
      } else {
        W(0x12, 0xFF);
        const kept = M.slice(CELL_ROW, CELL_PTR + 2), bit9 = M[BIT9];
        P.agent_hit_check();
        P.robots_run();
        P.ball_run();
        M.set(kept, CELL_ROW); M[BIT9] = bit9;
      }
      M[TICK]++; M[AGENT_TIMER]++;
      P.game_clock();
      P.irq_tick_extras();
    };
    P.game_clock = function () {
      if (M[CLOCK_STOPPED] || M[HOURS] === 6) return;
      if (++M[CLOCK_TICKS] === 0x3C) {
        M[CLOCK_TICKS] = 0;
        M[SECONDS] = adcD(M[SECONDS], 1, 0);
        if (M[SECONDS] >= 0x60) { M[SECONDS] = 0; P.add_minutes(1); return; }
      }
      if (M[HOURS] === 6) M[DEATH] = 0xFF;
    };
    P.add_minutes = function (n) {
      const m = adcD(M[MINUTES], n, 0) & 0xFF;
      M[MINUTES] = m;
      if (m >= 0x60) {
        M[MINUTES] = sbcD(m, 0x60);
        const h = adcD(M[HOURS], 1, 0) & 0xFF;
        M[HOURS] = h >= 0x13 ? 1 : h;
        M[HOURS_PASSED]++;
      }
      if (M[HOURS] === 6) M[DEATH] = 0xFF;
    };
    P.irq_tick_extras = function () {
      const c = M[NOISE] & 1;
      M[NOISE] >>= 1;
      M[NOISE] |= (M[NOISE] + c) << 2 & 7;
      if ((V(0x24) & 15) !== 0x0A) throw new Error('the copy protection: $D024 does not hold $0A');     // the game jams the processor ($799A)
      const r = M[RANDOM2];
      return (M[RANDOM2] = (((r >> 2 ^ r) & 1) << 5 | r) >> 1);
    };
    P.wait_tick_or_end = function* () {
      yield* P.wait_tick();
      if (M[DEATH] & 0x80) yield* P.time_up();
    };
    P.time_up = function* () {                                       // $83FC
      yield* P.wait_tick();
      P.i = 1;
      if (!M[IN_ROOM]) { W(0x15, 0x8F); yield* P.draw_rock(); }
      W(0x20, 1);
      yield* P.say_line(5);
      for (let x = 0x7F; x >= 0; x--) {
        M[T1] = (yield* P.random()) & 7;
        W(0x11, V(0x11) & 0xF8 | M[T1]);
        M[T1] = (yield* P.random()) & 7;
        W(0x16, V(0x16) & 0xF8 | M[T1]);
        P.delay();
        M[T1] = x;
        const r = (yield* P.random()) & 0x7F;
        yield { cp: 0x844F };
        W(0x11, V(0x11) & 0xEF | (r < x ? 0x10 : 0));
        while (V(0x12) < 0xFA) yield;
      }
      P.i = 1;
      yield* P.wait_frame_top();
      W(0x11, V(0x11) | 0x10);
      P.delay();
      yield { cp: 0x846B };
      P.delay();
      while (V(0x12) < 0xFA) yield;
      W(0x11, V(0x11) & 0xEF);
      W(0x15, 0); W(0x18, 4);
      P.fill_screen(0x52);
      P.fill_colour_ram();
      W(0x21, 0);
      yield* P.wait_frame_top();
      W(0x11, V(0x11) | 0x10);
      for (let x = 0x7F; x >= 0; x--) {
        P.delay();
        for (let n = 3; n >= 0; n--) for (let p = 0x43; p >= 0x40; p--) { M[T1] = n; M[p << 8 | (yield* P.random())] = 0x53; }
        M[T1] = 0xFF;
      }
      set16(PTR_DATA, 0x3F00);
      W(0x20, 0);
      P.fill_screen(0x53);
      yield* P.end_of_game();
    };
    P.fill_screen = function (g) { M.fill(g, SCREEN, SCREEN + 0x400); };                        // $84D4
    P.fill_colour_ram = function () { for (let i = 0; i < 0x400; i++) wr(COLOURS + i, 9); };
    P.say_line = function* (line) {
      yield* P.wait_frame_top();
      controls(8);
      set16(0xFFFE, 0x8396);
      P.i = 0;
      M[0xBED8] = line;
      P.speak(line);
      yield { cp: 0xBEFA };
      if (line === 4 || line === 5) return;                          // these play on while the game goes on
      while (P.speaking()) yield;
      if (line === 2 || line === 3 || line === 7 || line === 0) return;
      yield* P.wait_frame_top();
      P.irq_normal();
      P.i = 0;
    };

    // ---------------------------------------------------------------- the agent
    P.agent_update = function* () {
      if (M[DEATH]) { yield* P.agent_death(); return; }
      yield* P.wait_below_sprite3();
      if (M[FALLING]) { yield* P.agent_fall(); return; }
      P.footstep_sound();
      if (M[AGENT_TIMER] < M[AGENT_SPEED]) return;
      M[AGENT_TIMER] = 0;
      M[PREV_TOP] = P.agent_top();
      M[PREV_BOTTOM] = P.agent_bottom() - 2;
      M[PREV_LEFT] = P.agent_left() >> 1;
      M[PREV_RIGHT] = P.agent_right() >> 1;
      P.agent_read_stick();
      P.agent_move();
      P.agent_animate();
      P.agent_bounds();
      yield* P.agent_exit_check();
      P.shaft_hide_sprite0();
      yield* P.agent_frame();
    };
    P.wait_below_sprite3 = function* () {
      yield { cp: 0x85FF };
      const y = (V(7) + 0x15) & 0xFF;
      while (V(0x12) <= y) yield;
    };
    const fall_speed = () => Math.min(8, (M[FALLING] >> 3) + 2);
    P.agent_fall = function* () {                                    // $861D
      sid(V3 + CONTROL, 0x80);
      P.agent_shift_down(fall_speed());
      if (!M[LANDED]) {                                              // still drifting: a step, unless a wall stops it
        if (M[FACING] & 0x80) P.agent_step_left(); else P.agent_step_right();
        const wall = () => P.a === 0x47 || P.a === 0x48;
        M[T3] = P.agent_bottom() - 2;
        let x = P.agent_left();
        M[T4] = x;
        let hit = !(x & 0x100) && x < 0x18;
        if (!hit) { P.solid_at(M[T3], x); hit = wall(); }
        if (hit) { P.agent_shift_right(((x & 0xF8) + 8 - x) & 0xFF); M[LANDED]++; } else {
          x = P.agent_right();
          M[T4] = x;
          if (P.solid_at(M[T3], x) && wall()) { M[T1] = (x & 7) + 1; P.agent_shift_left(); M[LANDED]++; }
        }
      }
      P.check_ground_now();
      if (!M[FALLING]) {
        const b = M[T3] = P.agent_bottom();
        M[T1] = b - ((b - 2 & 0xF8) | 3);
        P.agent_shift_up();
        yield* P.agent_sprites_out();
        return;
      }
      yield* P.agent_sprites_out();
      if (P.agent_bottom() < 0xF8) return;
      do {                                                           // out of the bottom of the room
        P.agent_shift_down(fall_speed());
        yield* P.agent_sprites_out();
        yield* P.wait_tick();
      } while (P.agent_top() < 0xF6);
      M[DEATH] = 2; M[FALLING] = 0;
    };
    P.agent_frame = function* () {
      if (collisions_count() && V(0x15) & 0xF1) yield { cp: 0x9521 };                                 // as the check reads the collisions
      P.agent_hit_check();
      if (M[DEATH]) { yield* P.agent_death(); return; }
      yield* P.agent_sprites_out();
      yield { cp: 0x8736 };                                          // and its zap
      let on = V(0x15);
      const f = M[FRAME_NO];
      let p = M[0x8D43 + f];
      if (f >= 0x14 && f < 0x1A) on &= 0xFB; else { M[0x43FA] = p++; on |= 4; }
      M[0x43FB] = p++;
      if (f >= 7 && f < 0x0E) p++;
      M[0x43F9] = p;
      W(0x15, on);
      const a = w16(0x8D5F + 2 * f);
      set16(PTR_DATA, a);
      for (const [n, ...to] of [[0, 0x87AB, 0x87BA], [1, 0x87BD, 0x87C3], [2, 0x87B1, 0x87B4]]) for (const t of to) set16(t, (a & 0xFF00) | (a + n & 0xFF));
      const side = M[a + 0x3F];
      if (side === M[FACING]) return;
      M[a + 0x3F] = M[REVERSED + side];
      for (let y = M[0x8D97 + f]; ;) {                               // turned round in place, three bytes at a time
        const l = M[a + y];
        M[a + y] = M[REVERSED + M[a + y + 2]]; M[a + y + 2] = M[REVERSED + l]; M[a + y + 1] = M[REVERSED + M[a + y + 1]];
        y = (y - 3) & 0xFF;
        if ((y & 0x3F) === 0x3D && (y = (y - 1) & 0xFF) === 0xFC) break;
      }
    };
    P.agent_sprites_out = function* () {
      for (let x = 5; x >= 0; x--) W(2 + x, M[AGENT_X + x]);
      yield { cp: 0x87E1 };                                          // the robots' ninth X bits as the interrupt left them
      W(0x10, V(0x10) & 0xF1 | M[AGENT_XBITS]);
    };
    P.agent_read_stick = function () {
      if (M[FRAME_NO] >= 0x10) return;
      const j = stick() & (LEFT | RIGHT);
      if (j === (LEFT | RIGHT)) { M[FRAME_NO] = 0x0E; M[WALK_SPEED] = 0; return; }
      if (j & LEFT) { M[FACING] = 1; M[WALK_SPEED] = 5; } else { M[FACING] = 0x80; M[WALK_SPEED] = 0xFB; }
    };
    P.agent_animate = function () {
      const f = M[FRAME_NO];
      if (f >= 0x10) { M[FRAME_NO] = f > 0x10 ? f - 1 : (stick() & 0x0C) === 0x0C ? 0x0E : 0x0D; return; }
      if (M[FIRE_COUNT]) { M[FIRE_COUNT] = 0; M[FRAME_NO] = 0x1B; sid(V3 + CONTROL, 0x80); return; }
      if (f === 0x0E) { if (M[WALK_SPEED]) M[FRAME_NO] = 0x0D; return; }
      M[FRAME_NO] = f ? f - 1 : 0x0D;
    };
    P.agent_move = function () {
      const f = M[FRAME_NO] - 0x10;
      if (f < 0) {
        const d = M[WALK_SPEED];
        let c = 0;
        for (let x = 4; x >= 0; x -= 2) { const s = d + M[AGENT_X + x]; c = s >> 8; M[AGENT_X + x] = s; }
        if (d & 0x80) { if (!c) M[AGENT_XBITS] &= 0xF1; } else if (c) M[AGENT_XBITS] |= 0x0E;
        return;
      }
      M[AGENT_Y] += M[0x8D07 + f]; M[AGENT_Y + 2] += M[0x8D13 + f]; M[AGENT_Y + 4] += M[0x8D1F + f];
      const signed = (v) => (M[FACING] & 0x80 ? -v & 0xFF : v);
      const step = (x, d, bit) => { const s = d + M[AGENT_X + x]; M[AGENT_X + x] = s; if ((s > 0xFF) !== (d > 0x7F)) M[AGENT_XBITS] ^= bit; };
      const branch = (d) => (d & 0x80 ? 0xB0 : 0x90);                // bcs or bcc, patched into the code
      const d3 = signed(M[0x8D37 + f]), d = signed(M[0x8D2B + f]);
      M[0x88B6] = branch(d3);
      step(4, d3, 8);
      M[0x88DD] = M[0x88EB] = branch(d);
      step(0, d, 2); step(2, d, 4);
      sid(V3 + CONTROL, 0x80);
    };
    P.agent_bounds = function () {
      if (!M[IN_ROOM]) {                                             // the lift's doors
        if (!(M[FACING] & 0x80)) {
          if (M[DOOR_RIGHT] === 0x0B) return;
          const d = (P.agent_right() & 0xFF) - 0xC7;
          if (d < 0) return;
          M[T1] = d;
          for (let x = 4; x >= 0; x -= 2) M[AGENT_X + x] -= d;
        } else {
          if (M[DOOR_LEFT] === 0x0B) return;
          const a = P.agent_left();
          if (a >= 0xA8) return;
          for (let x = 4; x >= 0; x -= 2) M[AGENT_X + x] += 0xA7 - a;
        }
        return;
      }
      const u8 = (v) => v & 0xFF, x9 = () => M[BOX_MID_X] << 1 | 1;
      M[BOX_TOP] = P.agent_top();
      M[BOX_BOTTOM] = P.agent_bottom() - 2;
      M[BOX_MID_Y] = (u8(M[BOX_BOTTOM] - M[BOX_TOP]) >> 1) + M[BOX_TOP];
      M[BOX_LEFT] = P.agent_left() >> 1;
      M[BOX_RIGHT] = P.agent_right() >> 1;
      M[BOX_MID_X] = (u8(M[BOX_RIGHT] - M[BOX_LEFT]) >> 1) + M[BOX_LEFT];
      // From where an edge was to where it is, a cell at a time, for the first solid one.
      const sweep = (d, by, cell, probe) => {
        if (d < 0) return false;
        M[T3] = d;
        const n = d / cell | 0;
        if (n) for (M[T4] = n; ;) { by(cell); if (probe()) return true; if (--M[T4] === 0) break; }
        by(d % cell, true);
        return probe();
      };
      if (sweep(M[BOX_RIGHT] - M[PREV_RIGHT], (n) => { M[PREV_RIGHT] += n; }, 4, P.probe_right)) {
        M[PREV_RIGHT] = (M[PREV_RIGHT] & 0xFC) - 1;
        M[T2] = M[BOX_RIGHT] - M[PREV_RIGHT];
        M[T1] = M[T2] << 1;
        P.agent_shift_left();
        M[BOX_MID_X] -= M[T2];
      }
      if (sweep(M[PREV_LEFT] - M[BOX_LEFT], (n, last) => { if (last) M[T1] = n; M[PREV_LEFT] -= n; }, 4, P.probe_left)) {
        M[T2] = (M[PREV_LEFT] & 0xFC) + 4 - M[BOX_LEFT];
        P.agent_shift_right(u8(M[T2] << 1) + 1 & 0xFF);
        M[BOX_MID_X] += M[T2];
      }
      if (sweep(M[PREV_TOP] - M[BOX_TOP], (n, last) => { if (last) M[T3] = n; M[PREV_TOP] -= n; }, 8, () => P.solid_at(M[PREV_TOP], x9()))) {
        const y = u8((M[PREV_TOP] + 6 & 0xF8) + 2 - M[BOX_TOP]);
        M[BOX_BOTTOM] += y;
        P.agent_shift_down(y);
        M[BOX_MID_Y] += y;
      }
      if (sweep(M[BOX_BOTTOM] - M[PREV_BOTTOM], (n) => { M[PREV_BOTTOM] += n; }, 8, () => P.solid_at(M[PREV_BOTTOM], x9()))) {
        M[PREV_BOTTOM] = (M[PREV_BOTTOM] - 0x0A | 7) + 2;
        M[T1] = M[BOX_BOTTOM] - M[PREV_BOTTOM];
        P.agent_shift_up();
      }
    };
    function probe(x) {
      if (P.solid_at(M[BOX_MID_Y], x << 1)) return true;
      const f = M[FRAME_NO];
      if (f >= 0x14 && f < 0x19) return false;
      return P.solid_at(M[BOX_MID_Y] - 8 & 0xFF, x << 1);
    }
    P.probe_right = () => probe(M[PREV_RIGHT]);
    P.probe_left = () => probe(M[PREV_LEFT]);
    // Sideways and up or down: the three sprites' positions and their ninth X bits.
    P.agent_shift_left = function () {
      M[0x8AF0] = 0;
      for (let x = 4; x >= 0; x -= 2) { const s = M[AGENT_X + x] - M[T1]; M[AGENT_X + x] = s; if (s < 0) M[AGENT_XBITS] &= ~(2 << (x >> 1)); }
    };
    P.agent_shift_right = function (n) {
      M[0x8B22] = 0;
      for (let x = 4; x >= 0; x -= 2) { const s = M[AGENT_X + x] + n; M[AGENT_X + x] = s; if (s > 0xFF) M[AGENT_XBITS] |= 2 << (x >> 1); }
    };
    P.agent_shift_up = function () { for (let x = 4; x >= 0; x -= 2) M[AGENT_Y + x] -= M[T1]; };
    P.agent_shift_down = function (n) { for (let x = 4; x >= 0; x -= 2) M[AGENT_Y + x] += n; };
    P.agent_step_right = function () {
      for (let x = 4; x >= 0; x -= 2) { W(2 + x, V(2 + x) + 1); M[AGENT_X + x]++; }
      if (V(2)) return;
      M[AGENT_XBITS] = 0x0E;
      W(0x10, V(0x10) | 0x0E);
    };
    P.agent_step_left = function () {
      if (!V(2)) { W(0x10, V(0x10) & 0xF1); M[AGENT_XBITS] = 0; }
      for (let x = 4; x >= 0; x -= 2) { W(2 + x, V(2 + x) - 1); M[AGENT_X + x]--; }
    };
    P.agent_top = () => Math.max(0x33, (M[0x8DB3 + M[FRAME_NO]] + M[AGENT_Y]) & 0xFF);
    P.agent_bottom = () => (M[0x8DCF + M[FRAME_NO]] + M[AGENT_Y]) & 0xFF;
    // The agent's two edges, nine bits.
    P.agent_left = function () {
      const f = M[FRAME_NO], b = (M[AGENT_XBITS] & 2) >> 1;
      if (!(M[FACING] & 0x80)) return edge((0x17 - M[0x8E07 + f] & 0xFF) + M[AGENT_X], b);
      const d = M[0x8DEB + f], s = d + M[AGENT_X];
      if (d & 0x80) { M[BIT9] = 0; return s & 0xFF | (s > 0xFF ? b << 8 : 0); }
      if (s > 0xFF) { M[BIT9] = b; return s; }
      M[BIT9] = 0;
      return b << 8 | s;
    };
    const edge = (s, b) => { M[BIT9] = 0; return s & 0xFF | (s > 0xFF ? 0x100 : b << 8); };
    P.agent_right = function () {
      const f = M[FRAME_NO], b = (M[AGENT_XBITS] & 2) >> 1;
      return edge((M[FACING] & 0x80 ? M[0x8E07 + f] : 0x17 - M[0x8DEB + f] & 0xFF) + M[AGENT_X], b);
    };
    // Is the cell under raster line y and X position x (nine bits) solid? P.a is the byte the
    // routine leaves in A, P.y the cell's column, for the callers that go on with them.
    P.solid_at = function (y, x) {
      M[CELL_ROW + 1] = 0;
      P.y = y; P.a = (y - 0x32) & 0xFF;
      if (y < 0x32) return false;
      const row = P.a & 0xF8, a = row * 5;
      M[CELL_ROW] = row; M[CELL_ROW + 1] = a >> 8;
      set16(CELL_PTR, SCREEN + a);
      P.a = ((x >> 1 & 0xFF) - 0x0C) & 0xFF;
      if ((x >> 1 & 0xFF) < 0x0C) return false;
      P.y = P.a = P.a >> 2;
      if (P.y >= 0x28) return false;
      P.a = M[SCREEN + a + P.y];
      return P.a >= 0x45 && P.a < 0x52;
    };
    P.agent_exit_check = function* () {
      if (!(M[FACING] & 0x80)) {
        if (P.agent_right() >> 1 < 0xB2) return;
        if (M[IN_ROOM]) { M[MARKER_X] += 0x10; yield* P.leave_room(1, 0, 8); } else yield* P.enter_room(0, P.map_room_index() + 1);
      } else {
        if (P.agent_left() >> 1 >= 8) return;
        if (M[IN_ROOM]) yield* P.leave_room(0, 0x0E, 0x51);
        else { const y = P.map_room_index(); M[MARKER_X] -= 0x10; yield* P.enter_room(1, y); }
      }
    };
    P.enter_room = function* (side, y) {                             // $8B96
      M[ENTRY_SIDE] = side;
      const room = M[ROOM_NO] = M[ROOM_GRID + (y & 0xFF)];
      yield* P.room_wipe_out();
      yield* P.draw_room();
      yield* P.wait_ticks(0x0C);
      yield* P.room_wipe_in();
      M[ROBOTS_WAIT] = 0xFF;
      if (![0x11, 0x1B, 0x14, 7].includes(room) && M[HOURS_PASSED]) { M[HOURS_PASSED] = 0; yield* P.say_line(1); }
      throw TO_ROOM;
    };
    P.leave_room = function* (side, bits, x) {                       // $8BF3
      M[EXIT_SIDE] = side;
      yield* P.wait_tick();
      M[AGENT_XBITS] = bits;
      M[AGENT_X] = M[AGENT_X + 2] = M[AGENT_X + 4] = x;
      W(0x15, 0);
      M[MAP_INDEX] = P.map_room_index() + M[ENTRY_SIDE];
      P.reveal_room_cell();
      if (side !== M[ENTRY_SIDE]) {
        const r = M[ROOM_GRID + M[MAP_INDEX]];
        if (r < 0x10 && r >= 8) M[MARKER_Y] += (r & 1) === M[ENTRY_SIDE] ? 4 : -4;                      // a room whose doors are on two levels
      }
      yield* P.room_wipe_out();
      yield* P.enter_shaft();
      yield* P.room_wipe_in();
      throw TO_LIFT;
    };
    P.shaft_hide_sprite0 = function () {
      if (!M[IN_ROOM]) W(0, (M[AGENT_XBITS] & 2) || M[AGENT_X] >= 0xAC ? 0xCA : 0xA0);
    };
    P.footstep_sound = function () {
      if (M[IN_ROOM] && M[ROBOT_ZAPPING]) return;
      sid(VOLUME, 5);
      const f = M[FRAME_NO];
      if (f === 0x0E || f === 0x0A || f === 3) sid(V3 + CONTROL, 0x80);
      if (f !== 0 && f !== 7 && f !== 0x10) return;
      const left = M[FACING] & 0x80;
      sid(V3 + FREQ_HI, left ? 0x86 : 0xC8); sid(V3 + FREQ_LO, left ? 0x1E : 0xF3);
      sid(V3 + AD, 5); sid(V3 + SR, 0x39); sid(V3 + CONTROL, 0x81);
    };
    P.check_ground = function () { if (M[IN_ROOM] && !M[FALLING]) P.check_ground_now(); };
    P.check_ground_now = function () {
      M[T5] = P.agent_bottom() - 1;
      const l = P.agent_left();
      M[T3] = l; M[T4] = l >> 8;
      const f = M[FRAME_NO];
      // the two feet, from the agent's left edge: facing left, facing right
      const feet = f === 0 || f === 7 ? [[5, 8]] : f === 6 || f === 0x0D ? [[9, 3]] : f === 0x0E ? [[5, 6], [9, 2]] : f === 0x10 ? [[7, 8], [0x0D, 2]] : null;
      if (!feet) return;
      let ground = feet.some(([a, b]) => P.ground_at(a, b));
      if (!ground) {                                                 // the doorways have a floor beyond the screen
        if (M[FACING] & 0x80) ground = !M[T4] && M[T3] < 0x18;
        else { const r = P.agent_right(); ground = r > 0xFF && (r & 0xFF) >= 0x60; }
      }
      if (ground) { M[FALLING] = 0; M[LANDED] = 0; } else M[FALLING]++;
    };
    P.ground_at = (left, right) => P.solid_at(M[T5], ((M[FACING] & 0x80 ? left : right) + M[T3] + (M[T4] << 8)) & 0x1FF);
    P.agent_raise4 = function () { for (let y = 4; y >= 0; y -= 2) M[AGENT_Y + y] = setY(y, V(3 + y) - 4); };
    P.agent_lower4 = function () { for (let y = 4; y >= 0; y -= 2) M[AGENT_Y + y] = setY(y, V(3 + y) + 4); };
    const setY = (y, v) => { W(3 + y, v); return v; };
    P.agent_reset_sprites = function () { for (let x = 2; x >= 0; x--) { M[0x43F9 + x] = M[0x9712 + x]; W(0x28 + x, M[0x9715 + x]); } };

    // ---------------------------------------------------------------- the robots and the ball (from the interrupt)
    const msb = (n) => V(0x10) & M[0x0E6C + n];                      // a robot's ninth X bit
    const robotX = (n) => V(8 + 2 * n) >> 1 | (msb(n) ? 0x80 : 0);   // its X, halved
    const agentX = () => V(2) >> 1 | (V(0x10) & 2) << 6;
    P.robots_run = function () {
      M[ROBOT_FRAME]++;
      M[ROBOT_TURNED] = M[ROBOT_ZAPPING] = M[ZAP_SOUND] = 0;
      if (M[ROBOTS_WAIT] !== 0xFF) { if (!(M[TICK] & 3)) M[ROBOTS_WAIT]++; return; }
      if (M[LAST_ROBOT] & 0x80) return;
      P.robot_colours();
      P.sound_robot_hum();
      for (let x = M[LAST_ROBOT]; x >= 0; x -= 6) {
        M[ROBOT_NO] = x / 6; M[ROBOT_REG] = 2 * M[ROBOT_NO];
        P.robot_step(x, M[ROBOT_NO]);
      }
      M[ROBOT_NO] = 0xFF; M[ROBOT_REG] = 0xFE;
      if (!M[ROBOT_TURNED]) sid(V2 + CONTROL, 0);
      if (M[ROBOT_ZAPPING]) return;
      if (!M[ZAP_SOUND] && M[FRAME_NO] === 0x0F) sid(V3 + CONTROL, 0);
      if (M[BALL_OFF] & 0x80) W(0x15, V(0x15) & 0xFE);
    };
    // One robot's command: the script's jumps and tests until one that takes a tick.
    P.robot_step = function (x, n) {                                 // $8EFE
      let fetch = M[R_COMMAND + x] === 0xFF;
      for (;;) {
        if (fetch) M[R_COMMAND + x] = M[0x2112 + M[R_SCRIPT + x]++];
        const c = M[R_COMMAND + x];
        fetch = true;
        if (!(c & 0x80)) { if (c & 0x40) P.robot_turn(x, n, c & 0x20); else P.robot_move(x, n, c & 0x20); return; }
        if (c & 0x40) { M[R_SCRIPT + x] += (c & 0x3F) | (c & 0x20 ? 0xC0 : 0); continue; }
        if (c & 0x20) { if (!(M[ROBOT_FRAME] & 3)) P.command_count(x); return; }                          // robot_wait
        if (!(c & 0x10)) { P.robot_face_agent(x, n); fetch = false; continue; }
        if (c & 8) { if (P.robot_test(x, n, c)) M[R_SCRIPT + x]++; continue; }
        if (c & 4) P.robot_zap(x, n, c); else P.robot_set_mode(x, c);
        return;
      }
    };
    P.command_count = function (x) { if ((M[R_COMMAND + x]-- & 0x1F) === 0) M[R_COMMAND + x] = 0xFF; };
    P.robot_set_mode = function (x, c) { M[ROBOT_TMP] = c & 3; M[R_MODE + x] = M[R_MODE + x] & 0xFC | c & 3; M[R_COMMAND + x] = 0xFF; };
    P.robot_stop = function (x) { M[R_MODE + x] |= 0x80; M[R_COMMAND + x] = 0xFF; };
    P.robot_face_agent = function (x, n) {
      M[ROBOT_TMP] = agentX();
      const right = robotX(n) >= M[ROBOT_TMP];                        // the robot is right of the agent
      M[R_COMMAND + x] = M[R_COMMAND + x] & 0x0F | (right ? 0x20 : 0);
      M[ROBOT_TMP] = M[0x43FC + n];
      if (M[ROBOT_TMP] !== (right ? 0xC6 : 0xC0)) M[R_COMMAND + x] = right ? 0x45 : 0x65;
    };
    P.robot_test = function (x, n, c) {
      if (c & 4) { M[R_COMMAND + x] = 0xFF; P.random_irq(); return (M[RANDOM_LO] & 0x40) !== 0; }
      if (!(c & 2)) return !((c << 7 ^ M[R_MODE + x]) & 0x80);
      const h = robotX(n), ahead = agentX() >= h, right = M[0x43FC + n] >= 0xC3;
      let t = (ahead ? 0x80 : 0) | h >> 1;
      t ^= (right ? 0x80 : 0) | M[0x43FC + n] >> 1;
      const d = Math.abs(V(9 + 2 * n) - V(7));
      t &= (d >= 0x14 ? 0 : 0x80) | d >> 1;
      M[ROBOT_TMP] = t;
      return ((c << 7 ^ t) & 0x80) !== 0;
    };
    P.robot_turn = function (x, n, down) {
      P.sound_robot_turn();
      if (M[ROBOT_FRAME] & 3) return;
      P.command_count(x);
      const p = M[0x43FC + n];
      if (p === (down ? 0xC0 : 0xC6)) M[R_COMMAND + x] = 0xFF; else M[0x43FC + n] = p + (down ? -1 : 1);
    };
    P.robot_move = function (x, n, left) {
      P.command_count(x);
      const floor = w16(R_SCREEN + x), mode = M[R_MODE + x] & 3;
      set16(FLOOR_PTR, floor);
      let d = mode ? mode - 1 : 0;
      if (mode === 1) { if (M[TICK] & 1) return; d = 1; }
      M[ROBOT_TMP] = d;
      M[R_MODE + x] &= 0x7F;
      const tread = (g) => g === 0x45 || g === 0x46;
      let on = tread(M[floor + (left ? -1 : 1) & 0xFFFF]);
      if (!on && M[FRAME_NO] === 0x0F) {                             // the search box may hide the floor
        set16(CELL_PTR, left ? floor - 0x100 : floor);
        on = P.platform_at(left ? 0xFF : 1) && tread(P.a);
      }
      if (!on) { P.robot_stop(x); return; }
      let s = M[R_SUBCELL + x] + (left ? -d : d);
      if (s < 0) { set16(R_SCREEN + x, floor - 1); s += 8; } else if (s >= 8) { set16(R_SCREEN + x, floor + 1); s -= 8; }
      M[R_SUBCELL + x] = s;
      const p = V(8 + 2 * n) + (left ? -d : d);
      W(8 + 2 * n, p);
      if (p < 0 || p > 0xFF) W(0x10, V(0x10) ^ M[0x0E6C + n]);
    };
    P.robot_zap = function (x, n, c) {
      P.sound_zap();
      M[ZAP_SOUND]++;
      const t = M[TICK];
      if (!(t & 0x1F)) { M[R_COMMAND + x] = c - 1; if (c - 1 < 0x94) { M[R_COMMAND + x] = 0xFF; return; } }
      if ((t & 3) !== n) return;
      M[ROBOT_ZAPPING]++;
      const p = M[0x43FC + n];
      if (p !== 0xC0 && p !== 0xC6) { M[R_COMMAND + x] = 0xFF; return; }
      M[ROBOT_TMP] = p === 0xC0 ? 9 : 0xEA;
      const h = robotX(n) + M[ROBOT_TMP] & 0xFF;
      if (h >= 0xC0) { M[R_COMMAND + x] = 0xFF; return; }
      W(0, h << 1 | V(8 + 2 * n) & 1);
      W(0x10, V(0x10) & 0xFE | h >> 7);
      W(1, V(9 + 2 * n));
      M[POINTERS] = (P.random_irq() & 3) + 0x14;
      W(0x27, t & 4 ? 1 : 6);
      W(0x1D, V(0x1D) | 1); W(0x15, V(0x15) | 1); W(0x1C, V(0x1C) & 0xFE);
    };
    P.robot_colours = function () { if (!M[WON]) for (let y = 3; y >= 0; y--) W(0x2B + y, M[M[TICK] & 8 ? ROBOT_COLOUR1 : ROBOT_COLOUR2]); };
    P.sound_robot_turn = function () {
      sid(V2 + FREQ_HI, M[NOISE] << 1 ^ 0x20); sid(V2 + FREQ_LO, 0); sid(V2 + AD, 0); sid(V2 + PULSE_LO, 0);
      sid(V2 + SR, 0x40); sid(V2 + PULSE_HI, 0x0E); sid(V2 + CONTROL, 0x11);
      M[ROBOT_TURNED]++;
      P.sound_robot_hum();
    };
    P.sound_robot_hum = function () {
      sid(V1 + FREQ_HI, M[RANDOM2] >> 1); sid(V1 + FREQ_LO, 0); sid(V1 + AD, 0); sid(V1 + PULSE_LO, 0);
      sid(V1 + PULSE_HI, 8); sid(V1 + SR, 0x40); sid(V1 + CONTROL, 0x41);
    };
    P.sound_zap = function () {
      sid(V3 + AD, 0); sid(V3 + PULSE_LO, 0); sid(V3 + PULSE_HI, M[TICK] >> 4); sid(V3 + SR, 0xC0);
      sid(V3 + FREQ_HI, 4); sid(V3 + FREQ_LO, 4); sid(V3 + CONTROL, 0x41);
    };
    const ballX = () => V(0) >> 1 | (V(0x10) & 1) << 7;
    const setBallX = (h) => { W(0, h << 1); W(0x10, V(0x10) & 0xFE | h >> 7 & 1); };
    P.ball_run = function () {
      if (M[BALL_OFF] & 0x80 || M[ROBOTS_WAIT] !== 0xFF) return;
      if (M[BALL_WAIT]) { M[BALL_WAIT]--; P.ball_walls(); return; }
      for (;;) {
        const x = M[BALL_PC], op = M[0x2232 + x], a = M[0x2233 + x];
        M[BALL_PC] = x + 2;
        if (op === 0 || op > 0x80) { M[BALL_WAIT] = a; P.ball_walls(); return; }
        if (op === 1) {                                              // a step, two signed nibbles
          const s = (v) => (v & 8 ? v - 16 : v), h = ballX();
          M[BALL_TMP] = h;
          setBallX(h + s(a >> 4) & 0xFF);
          W(1, V(1) + s(a & 15));
          P.ball_walls();
          return;
        }
        if (op === 2) { P.ball_home(a); P.ball_walls(); return; }
        if (op === 3) M[BALL_PC] = a;
        else if (op === 4) { if (!M[BALL_COUNTER]) M[BALL_PC] += a; }
        else if (op === 5) M[BALL_COUNTER] = a;
        else if (op === 6) M[BALL_COUNTER] += a;
        else M[BALL_COUNTER] -= a;
      }
    };
    P.ball_home = function (n) {                                     // $9369: n pixels towards the agent's centre
      M[BALL_TMP] = n;
      P.agent_centre();
      const y = V(1) + 9 & 0xFF, below = y >= M[CENTRE_Y], dy = Math.abs(y - M[CENTRE_Y]);
      if (dy >= 2 && dy >= n) W(1, V(1) + (below ? -n : n));
      const h = M[CENTRE_Y] = ballX(), x = h + 6 & 0xFF, right = x >= M[CENTRE_X];
      if (Math.abs(x - M[CENTRE_X]) >= n) setBallX(h + (right ? -n : n) & 0xFF);
    };
    P.ball_walls = function () {
      let y = V(1);
      if (y >= 0xFB) W(1, y = 0x19);
      if (y < 0x33) return;
      const wall = (yy, x, side) => (P.solid_at(yy, x) && !(side && P.a >= 0x4C)) || P.platform_at(P.y);
      const nine = (x) => (x > 0xFF ? 0x100 : (V(0x10) & 1) << 8) | x & 0xFF;
      M[BALL_TMP] = y + 8;
      const x = V(0), mid = M[BALL_TMP];
      if (wall(mid, nine(x), true)) { const n = (x & 0xF8) + 8; W(0, n); if (n > 0xFF) W(0x10, V(0x10) | 1); }
      if (wall(mid, nine(x + 0x18), true)) W(0, V(0) & 0xF8);
      const c = nine(V(0) + 0x0C);
      if (wall(V(1), c)) W(1, (V(1) + 6 & 0xF8) + 2);
      if (wall(V(1) + 0x10 & 0xFF, c)) W(1, (V(1) - 2 & 0xF8) + 1);
    };
    // While the search box is up ($3F = $0F), what the cell at the pointer $7C and column y held
    // before the box covered it: true, with the cell in P.a, when that is solid.
    P.platform_at = function (y) {
      if (M[FRAME_NO] !== 0x0F) return false;
      const c = w16(CELL_PTR) + y & 0xFFFF;
      M[CENTRE_Y] = c; M[CENTRE_X] = c >> 8;
      const d = c - w16(PTR_A);
      M[CENTRE_Y] = d;
      if ((d & 0xFF00) || d & 0x80) return false;
      const row = d / 0x28 | 0, column = d - 0x28 * row;
      if (row < 3 && column >= 8) return false;
      M[CENTRE_Y] = column;
      P.a = M[0xC100 + 8 * row + column];
      return P.a >= 0x45 && P.a < 0x52;
    };
    P.agent_centre = function () {
      const t = P.agent_top();
      M[CENTRE_Y] = P.agent_bottom() + t >> 1;
      const l = P.agent_left() >> 1;
      M[CENTRE_X] = (P.agent_right() >> 1) + l >> 1;
    };
    const collisions_count = () => !M[WON] && M[ROOM_NO] !== 0x11 && M[ROOM_NO] !== 0x1B && M[IN_ROOM];
    P.agent_hit_check = function () {
      if (!collisions_count()) { V(0x1E); return; }
      if (!(V(0x15) & 0xF1)) return;
      let c = V(0x1E);
      if (M[ROBOTS_WAIT] !== 0xFF) c &= 1;
      if (M[BALL_OFF] & 0x80) { if (c & 0xF1) P.agent_killed(); return; }
      if (!(c & 1)) { if (c & 0xF0) P.agent_killed(); return; }
      // the ball touched something: the agent, if he is nearer than any robot
      P.agent_centre();
      const gone = () => { M[BALL_OFF] = 0xFF; W(0x15, V(0x15) & 0xFE); };
      M[CELL_ROW] = V(1) + 8;
      M[CENTRE_Y] = Math.abs(M[CELL_ROW] - M[CENTRE_Y]);
      M[CELL_ROW + 1] = ballX() + 6;
      const near = 2 * Math.abs(M[CELL_ROW + 1] - M[CENTRE_X]) + M[CENTRE_Y];
      if (2 * Math.abs(M[CELL_ROW + 1] - M[CENTRE_X]) > 0xFF || near > 0xFF || near >= 0x40) { gone(); return; }
      M[CENTRE_Y] = near;
      if (!(M[LAST_ROBOT] & 0x80)) for (let n = M[LAST_ROBOT] / 6; n >= 0; n--) {
        M[BALL_TMP] = Math.abs((V(9 + 2 * n) + 9 & 0xFF) - M[CELL_ROW]);
        const dx = 2 * Math.abs((robotX(n) + 6 & 0xFF) - M[CELL_ROW + 1]);
        if (dx <= 0xFF && dx + M[BALL_TMP] <= 0xFF && dx + M[BALL_TMP] < near) { gone(); return; }
      }
      if (!M[PLATFORM_MOVING]) P.agent_killed();
    };
    P.agent_killed = function () { M[DEATH] = 1; M[ROBOTS_WAIT] = 0; M[BALL_OFF] = 0xFF; };          // $95CA

    // ---------------------------------------------------------------- death
    P.agent_death = function* () {
      if (M[DEATH] & 0x80) yield* P.time_up();
      if (!M[IN_ROOM]) { M[DEATH] = 0; return; }
      P.i = 1;
      P.copy_agent_shapes();
      controls(8);
      if (M[DEATH] === 2) {
        W(0x15, V(0x15) & 0xF1);
        yield* P.say_line(7);
        P.irq_normal();
      } else {
        for (let x = 1; x >= 0; x--) for (let y = 0x10; y >= 0; y--) yield* P.death_flash(x);
        for (let y = 0x20; y >= 0; y--) {
          for (let n = 0x30; n >= 0; n--) for (const s of [0x4D80, 0x4DC0, 0x4E00]) { const [mask, x] = yield* P.random_bit_mask(); M[s + x] &= mask; }
          yield* P.death_flash(0);
        }
        M.fill(0, 0x4D80, 0x4E40);
        both(8);
        if (M[DEATH] === 3) P.clear_platform_column();
      }
      P.i = 1;
      W(0x15, V(0x15) & 0xF0);
      P.reset_platforms();
      set16(PTR_DATA, w16(0x0E70 + (M[ROOM_NO] << 1 & 0xFF)));
      let y = 0;
      for (let x = 1; x >= 0; x--) while (at(PTR_DATA, y++) !== 0xFF);
      const entrance = y, platforms = w16(PLATFORMS);
      W(0x10, 0);
      y = P.setup_robots(y + 6);
      set16(PLATFORMS, platforms);
      P.setup_ball(y);
      if (!M[BALL_OFF]) W(0x15, V(0x15) | 1);
      M[ROBOTS_WAIT] = 0xFF;
      const bits = M[T1] = V(0x10) & 0xF0;
      P.place_agent(entrance);
      W(0x10, V(0x10) & 1 | M[AGENT_XBITS] | bits);
      M[FRAME_NO] = 0x0E;
      P.agent_reset_sprites();
      P.delay();
      V(0x1E);
      M[DEATH] = 0; M[FIRE_COUNT] = 0;
      yield* P.wait_frame_top();
      P.add_minutes(0x10);
      P.i = 0;
      W(0x15, V(0x15) | 0x0E);
      sid(VOLUME, 5);
      M[FIRE_HELD] = 1;
    };
    P.copy_agent_shapes = function () {
      for (let x = 2; x >= 0; x--) {
        const a = SCREEN + (M[0x43F9 + x] << 6);
        set16(PTR_DATA, a);
        M.copyWithin(0x4D80 + 0x40 * x, a, a + 0x40);
        M[0x43F9 + x] = 0x36 + x;
      }
    };
    P.death_flash = function* (x) {
      P.delay();
      yield* P.sound_crackle();
      const a = M[0x978D + x], b = M[0x978F + x];
      W(0x29, a); W(0x2A, a); W(0x28, b);
      P.delay();
      W(0x29, b); W(0x2A, b); W(0x28, a);
    };
    P.sound_crackle = function* () {
      sid(V2 + FREQ_LO, 0); sid(V3 + FREQ_LO, 0); sid(V2 + AD, 0); sid(V3 + AD, 0); sid(V2 + PULSE_LO, 0);
      sid(V2 + SR, 0xF0); sid(V2 + PULSE_HI, 0x0F); sid(V3 + SR, 0x70); sid(V2 + FREQ_HI, 4); sid(V3 + FREQ_HI, 0xE0);
      sid(VOLUME, (yield* P.random()) & 7);
      sid(V2 + CONTROL, 0x41); sid(V3 + CONTROL, 0x81);
    };
    P.random_bit_mask = function* () {
      const mask = M[0x97F3 + ((yield* P.random()) & 7)];
      return [mask, (yield* P.random()) & 0x3F];
    };

    // ---------------------------------------------------------------- searching
    P.search_check = function* () {
      const y = P.agent_bottom() - 4 & 0xFF, x = (P.agent_left() >> 1) + 3 << 1 & 0x1FF;
      P.solid_at(y, x);
      if (P.a === 0x53) return;
      set16(PTR_A, w16(CELL_PTR) + P.y);
      yield* P.search_object();
    };
    P.search_object = function* () {
      if (!M[ROBOT_ZAPPING]) sid(V3 + CONTROL, 0x80);
      M[OBJECT_INDEX] = 3;
      const lo = M[PTR_A], hi = M[PTR_A + 1];
      let x = 0;
      // the two bytes of each address compared apart, as the game does it
      while (!(hi >= M[OBJECTS + 1 + x] && lo >= M[OBJECTS + x] && M[OBJECTS + 3 + x] >= hi && M[OBJECTS + 2 + x] >= lo)) {
        x += 6; M[OBJECT_INDEX] += 4;
        if (M[OBJECTS + x] === 0xFF) return;
      }
      P.save_search_area();
      M[FRAME_NO]++;
      yield* P.agent_frame();
      const time = M[OBJECTS + 4 + x];
      M[T1] = x;
      if (!time) { yield* P.search_result(x); return; }
      if (time === 0xFF) { yield* P.security_terminal(); return; }
      for (let n = 0x3F; n >= 0; n--) { M[0x5000 + n] = M[0x9A5E + n]; M[0x5040 + n] = 0xFF; }
      for (let n = 2; n >= 0; n--) M[0x5078 + n] = M[0x9A9E + n];
      const bar = (v) => { for (let y = 2; y >= 0; y--) put(PTR_DATA, y, v); };
      set16(PTR_DATA, 0x5045);
      for (let n = time >> 5; n > 0; n--) { bar(0); M[PTR_DATA] += 8; }
      bar(M[0x99FA + (time >> 3 & 3)]);
      yield* P.show_search_box(0x9A3E);
      for (;;) {
        yield* P.wait_tick();
        if (M[DEATH]) { yield* P.restore_search_area(); yield* P.agent_death(); return; }
        const t = --M[OBJECTS + 4 + x];
        if (!t) { yield* P.search_result(x); return; }
        if (stick() & UP) { yield* P.restore_search_area(); return; }
        if (t & 7) continue;
        const k = t >> 3 & 3;
        if (k === 3 && at(PTR_DATA, 0) === 0xFF) M[PTR_DATA] -= 8;
        bar(M[0x99FA + k]);
      }
    };
    P.search_result = function* (x) {
      M[OBJECT_NO] = x;
      const c = M[OBJECTS + 5 + x];
      let nothing = c === 0xFF;
      if (c === 0xFE) { yield* P.elvin_terminal(); if (!M[0x4D80]) return; nothing = true; }
      if (c === 0xFB) { yield* P.code_room_puzzle(); return; }
      if (nothing) {
        yield* P.show_search_box(0x9A1E);
        M.copyWithin(0x5000, 0x9AA1, 0x9B31);
      } else {
        yield* P.wait_tick();
        for (let n = 3; n >= 0; n--) { for (let y = 7; y >= 0; y--) put(PTR_A, y, 0x52); P.addr_down1(); }
        P.addr_up4();
        if (c >= 0xFC) {                                             // a snooze ($FC) or a lift init ($FD)
          M[PTR_DATA] = M[0x9B31 + c - 0xFC]; M[PTR_DATA + 1] = M[0x9B33 + c - 0xFC];
          for (let y = 0x8F; y >= 0; y--) M[0x5000 + y] = at(PTR_DATA, y);
          M[PASSWORDS_FOUND]++;
          const n = 0x3439 + M[0xA227 + c - 0xFC];
          if (M[n] < 0x89) M[n]++;
          yield* P.invert_picture();
        } else {                                                     // a puzzle piece
          M[PIECES_FOUND]++;
          P.build_piece(c);
          yield* P.invert_picture();
          let n = 0;
          while (M[PIECES + n] !== 0xFF) n++;
          M[PIECES + 1 + n] = 0xFF;
          if (n < 2) {                                               // the memory window has room: into its picture too
            for (let y = 0x8F; y >= 0; y--) M[(n ? 0xC840 : 0xC690) + y] = M[0x5000 + y] ^ 0xFF;
            M[SLOT_COLOUR + 3 * n] = V(0x21); M[SLOT_USED + 3 * n] = 1;
          }
          M[PIECES + n] = c; M[PIECE_COLOURS + n] = V(0x21);
        }
      }
      do {                                                           // shown while the stick is held up
        yield* P.wait_tick();
        if (M[DEATH]) { yield* P.restore_search_area(); P.mark_searched(M[OBJECT_NO]); yield* P.agent_death(); return; }
      } while (!(stick() & UP));
      yield* P.restore_search_area();
      P.mark_searched(M[OBJECT_NO]);
    };
    P.mark_searched = function (x) {
      if (M[OBJECTS + 5 + x] === 0xFE) return;
      M[OBJECTS + 5 + x] = 0xF0;
      put(OBJECT_FLAGS, M[OBJECT_INDEX], 0xF0);
      const a = w16(OBJECTS + x), w = M[OBJECTS + 2 + x] - M[OBJECTS + x] & 0xFF;
      for (let n = 0; n < 4; n++) for (let y = w; y >= 0; y--) M[a - 0x28 * n + y] = 0x53;
      set16(PTR_DATA, a - 0xA0);
      if (a - 0xA0 < SCREEN) return;
      for (let y = w; y >= 0; y--) { const g = at(PTR_DATA, y); if (g >= 0x45 && g < 0x4C) break; put(PTR_DATA, y, 0x53); }
    };
    P.invert_picture = function* () {
      for (let x = 0x8F; x >= 0; x--) M[0x5000 + x] ^= 0xFF;
      yield* P.show_search_box(0x99FE);
    };
    P.show_search_box = function* (layout) {
      set16(0x9BB1, layout);
      yield* P.wait_tick();
      for (let x = 0; x < 0x20;) { for (let y = 7; y >= 0; y--) { put(PTR_A, y, M[layout + x++]); put(PTR_COLOUR, y, 1); } P.addr_down1(); }
      P.addr_up4();
    };
    P.save_search_area = function () {
      let c = P.agent_left() >> 3;
      if (c >= 0x1F) c -= 0x0D;
      M[T1] = c + 1;
      M[T2] = Math.max(0, P.agent_bottom() - 0x60) & 0xF8;
      const s = M[T2] * 5, a = SCREEN + s + M[T1];
      M[T3] = (M[T2] * 4 >> 8) + ((M[T2] * 4 & 0xFF) + M[T2] > 0xFF ? 1 : 0);
      set16(PTR_A, a); set16(PTR_COLOUR, a + 0x9800);
      for (let x = 0; x < 0x20;) { for (let y = 0; y < 8; y++, x++) { M[0xC100 + x] = at(PTR_A, y); M[0xC120 + x] = at(PTR_COLOUR, y); } P.addr_down1(); }
      P.addr_up4();
    };
    P.restore_search_area = function* () {
      yield* P.wait_tick();
      for (let x = 0; x < 0x20;) { for (let y = 0; y < 8; y++, x++) { put(PTR_A, y, M[0xC100 + x]); put(PTR_COLOUR, y, M[0xC120 + x]); } P.addr_down1(); }
    };

    // ---------------------------------------------------------------- the puzzle's pieces
    P.build_piece = function (n) {
      P.piece_pointers(n);
      const f = M[T1] = at(T3, 3), e1 = f & 1 ? 0xFF : 0, e2 = f & 2 ? 0xFF : 0;
      M[0x9C6D] = e1; M[0x9C64] = e2;
      for (let y = 0x8F; y >= 0; y--) M[0x5000 + y] = (e2 ^ at(MASKS + 2, y)) & at(T5, y) & (e1 ^ at(MASKS, y));
      set16(PTR_DATA, 0x5000);
      P.frame_image();
      P.redraw_piece(0x5000);
    };
    P.redraw_piece = function (a) {                                  // $9C8A: the flips the record asks for
      set16(PTR_DATA, a);
      for (const o of [0x7939, 0x793F, 0x799E, 0x79AC]) set16(o, a);
      const f = M[T1];
      if (f & 8) { let q = [0x28, 0x8C]; for (let n = 9; n >= 0; n--) q = P.flip_v_step(...q); M[T1] = 0xFF; }
      if (f & 4) { let q = [0, 0x28]; for (let n = 0x14; n >= 0; n--) q = P.flip_h_step(...q); M[T2] = 0xFF; }
    };
    P.piece_pointers = function (n) {
      set16(T3, 0xBFC0 + (n << 2 & 0xFF));
      set16(T5, P.slot_address(at(T3, 0)) + 0xC9F0);
      set16(MASKS + 2, P.slot_address(at(T3, 1)) + 0x2763);
      const m = P.slot_address(at(T3, 2)) + 0x2763;
      set16(MASKS, m); set16(PTR_DATA, m);
    };
    P.frame_image = function () {
      for (let y = 0x28; y >= 0; y -= 8) put(PTR_DATA, y, 0xFF);
      for (let x = 2; ; x--) {
        for (let y = 7; y >= 0; y--) put(PTR_DATA, y, at(PTR_DATA, y) | 0xC0);
        for (let y = 0x2F; y >= 0x28; y--) put(PTR_DATA, y, at(PTR_DATA, y) | 3);
        if (!x) break;
        P.add_to_ptr(0x30);
      }
      for (let y = 0x2F; y >= 0; y -= 8) { put(PTR_DATA, y, 0); put(PTR_DATA, y - 1, 0); put(PTR_DATA, y - 2, 0); put(PTR_DATA, y - 3, 0xFF); }
    };

    // ---------------------------------------------------------------- the security terminal
    P.security_terminal = function* () {
      yield* P.wait_frame_top();
      W(0x11, V(0x11) & 0xEF);
      P.i = 1;
      controls(8);
      for (let y = 0; y < 0x400; y++) { M[0xC100 + y] = M[SCREEN + y]; M[0x0400 + y] = rd(COLOURS + y); }
      M[T5] = 0xFB;                                                  // the stack pointer, as the game keeps it for the snooze
      // the sprites and the colours, which the game keeps on the stack
      const kept = P.kept = { on: V(0x15), regs: [[0x1D, V(0x1D)], [0x17, V(0x17)], [0x1C, V(0x1C)]] };
      for (let x = 0; x < 0x11; x++) kept.regs.push([x, V(x)]);
      for (let x = 0; x < 0x0F; x++) kept.regs.push([0x20 + x, V(0x20 + x)]);
      M[T4] = V(0x21) & 15 | 8;
      const c = V(0x22) & 15;
      M.fill(c, 0x9EED, 0x9EF1);
      M[0x9EE8] = c; M[0x9EE9] = c === 0x0C ? 0x0B : 0x0C;
      W(0x1D, 0); W(0x17, 0); W(0x1C, 0); W(0x15, 0xFF);
      for (let x = 0x0D; x >= 0; x--) W(0x21 + x, M[0x9EE7 + x]);
      for (let x = 0x10; x >= 0; x--) W(x, M[0x9EF5 + x]);
      for (let x = 7; x >= 0; x--) M[POINTERS + x] = M[0x9F06 + x];
      W(0x18, V(0x18) - 2);
      set16(PTR_A, SCREEN); set16(PTR_COLOUR, COLOURS);
      let glyphs = 0x3633, colours = 0x37A9;                         // run-length coded, a row at a time
      for (let n = 0x18; n >= 0; n--) {
        for (let y = 0; y < 0x28; glyphs += 2) for (let k = M[glyphs]; k >= 0; k--) put(PTR_A, y++, M[glyphs + 1]);
        for (let y = 0; y < 0x28; colours += 2) { const v = M[colours + 1]; for (let k = M[colours]; k >= 0; k--) put(PTR_COLOUR, y++, v & 0x80 ? M[T4] : v); }
        P.addr_down1();
      }
      M[T1] = 0xFF; M[T2] = glyphs - 0x3633; M[T3] = colours - 0x37A9;
      M[0x9E0B] = M[0x9E0F] = 0x36 + (glyphs - 0x3633 >> 8);
      yield* until_line(0x9E4E, 0xFB);
      W(0x11, V(0x11) | 0x10);
      yield* P.terminal_menu();
      yield* until_line(0x9E60, 0xFB);
      W(0x11, V(0x11) & 0xEF);
      for (let y = 0; y < 0x400; y++) { M[SCREEN + y] = M[0xC100 + y]; wr(COLOURS + y, M[0x0400 + y]); }
      W(0x18, V(0x18) + 2);
      for (const [r, v] of kept.regs) W(r, v);
      W(0x15, kept.on);
      yield* until_line(0x9ED3, 0xFB);
      W(0x11, V(0x11) | 0x10);
      V(0x1E);
      P.i = 0;
    };
    P.terminal_menu = function* () {
      const tens = M[ROOM_NO] / 10 | 0;
      M[0xA049] = 0x8B + M[ROOM_NO] % 10; M[0xA048] = 0x8B + tens;
      set16(PTR_A, 0x407E);
      yield { cp: 0x9F2F };
      let y = tens;
      if (V(0x12) >= 0xFB) { for (y = 2; y >= 0; y--) put(PTR_A, y, 0x95); y = 0x0E; M[PTR_A] += 4; }
      for (; y >= 0; y--) { P.draw_terminal_line(M[0x9FFD + y]); P.addr_down1(); yield* until_line(0x9F51, 0xFB); }
      M[TERMINAL_CHOICE] = 2;
      set16(PTR_A, 0x42AE);
      P.draw_pointer();
      M[FIRE_HELD] = stick() & FIRE;
      M[PRESS_HELD] = 1;
      for (;;) {
        if (stick() & FIRE) M[FIRE_HELD] = FIRE;
        else if (M[FIRE_HELD]) {
          const p = w16(PTR_A);
          if (yield* P.terminal_select()) return;
          set16(PTR_A, p);
          M[FIRE_HELD] = 0;
        }
        yield { cp: 0x9F93 };
        P.delay();
        const j = stick() & (UP | DOWN);
        if (j === (UP | DOWN)) { M[PRESS_HELD] = 0; continue; }
        if (M[PRESS_HELD]) continue;
        M[PRESS_HELD]++;
        const x = M[TERMINAL_CHOICE], up = j >= 2;
        if (up ? x === 0 : x >= 2) continue;
        for (let y = 2; y >= 0; y--) put(PTR_A, y, 0x53);
        M[TERMINAL_CHOICE] = up ? x - 1 : x + 1;
        for (let n = M[0x9FED + (up ? x - 1 : x)]; n >= 0; n--) if (up) P.addr_up1(); else P.addr_down1();
        P.draw_pointer();
      }
    };
    P.draw_pointer = function () { for (let y = 2; y >= 0; y--) put(PTR_A, y, M[0x9FFA + y]); };
    P.draw_terminal_line = function (x) { for (let y = 0; y < 0x18; y++) put(PTR_A, y, M[0xA01E + (x + y & 0xFF)]); };
    P.terminal_select = function* () {                               // true to log off
      if (!(yield* P.check_password())) return false;
      const x = M[TERMINAL_CHOICE];
      if (x === 0) { P.reset_platforms(); return false; }
      if (x === 2) return true;
      M[ROBOTS_WAIT] = 0x40;
      if (M[BALL_OFF] & 0x80) P.kept.on &= 0xFE;
      return false;
    };
    P.check_password = function* () {
      const c = M[TERMINAL_CHOICE];
      if (c >= 2) return true;
      M[PTR_A] = M[0xA223 + c]; M[PTR_A + 1] = M[0xA225 + c];
      for (let x = 2; x >= 0; x--) { put(PTR_A, 0x16, 0x53); put(PTR_A, 0x15, 0x53); for (let y = 0x14; y >= 0; y--) put(PTR_A, y, 0xFD); P.addr_down1(); }
      const n = 0x3439 + M[0xA227 + c], good = M[n] >= 0x81;
      if (good) M[n]--;
      P.addr_up1(); P.addr_up1();
      for (let y = 0x13; y > 0; y--) put(PTR_A, y, M[0xA229 + (good ? 0x25 : 0x12) - 0x13 + y]);
      for (let k = 0; k < 256; k++) yield { cycles: 0, pay: 5136 };  // $A1FA: a busy wait of 1.3 seconds
      M[T1] = 0xFF;
      P.addr_up1();
      for (let y = 3 * c + 2, k = 2; k >= 0; k--, y--) { P.draw_terminal_line(M[0xA24F + y]); P.addr_down1(); }
      return good;
    };

    // ---------------------------------------------------------------- the wipes between a room and the corridor
    P.room_wipe_out = function* () {
      M[ROBOTS_WAIT] = 0;
      controls(0);
      set16(PTR_A, 0x41E0); set16(PTR_B, 0x41E0);
      M[WIPE_TOP] = 0x9A; M[WIPE_BOTTOM] = 0x94;
      const c = M[T1] = M[T4] = V(0x21);
      W(0x15, 0);
      let x = M[TICK], first = true;
      for (;;) {
        if (first || x === M[TICK]) {
          first = false;
          x = x + 2 & 0xFF;
          P.clear_two_rows();
          set16(PTR_A, w16(PTR_A) - 0x28); set16(PTR_B, w16(PTR_B) + 0x28);
          M[WIPE_TOP] -= 8; M[WIPE_BOTTOM] += 8;
          if (M[WIPE_BOTTOM] >= 0xFB) { W(0x21, 0); return; }
        } else yield* P.wait_tick();
        yield { cp: 0xA2C4 };
        while (V(0x12) !== M[WIPE_TOP]) yield;
        W(0x21, 0);
        while (V(0x12) !== M[WIPE_BOTTOM]) yield;
        W(0x21, !M[IN_ROOM] && M[WIPE_BOTTOM] >= 0xAA ? 0 : c);
      }
    };
    P.clear_two_rows = function () { for (let y = 0x27; y >= 0; y--) { put(PTR_A, y, 0x53); put(PTR_B, y, 0x53); } };
    P.room_wipe_in = function* () {
      set16(PTR_A, 0x4000); set16(PTR_B, 0xC100); set16(PTR_COLOUR, 0x43C0); set16(PTR_COLOUR_B, 0xC4C0);
      M[WIPE_TOP] = 0x32; M[WIPE_BOTTOM] = 0xFC;
      M[IN_ROOM]--;
      for (let x = M[TICK], first = true; ; x++, first = false) {
        if (first || !(x & 1)) {
          P.copy_buffer_rows();
          set16(PTR_A, w16(PTR_A) + 0x28); set16(PTR_B, w16(PTR_B) + 0x28);
          set16(PTR_COLOUR, w16(PTR_COLOUR) - 0x28); set16(PTR_COLOUR_B, w16(PTR_COLOUR_B) - 0x28);
          M[WIPE_BOTTOM] -= 8; M[WIPE_TOP] += 8;
          if (M[WIPE_TOP] >= M[WIPE_BOTTOM]) {
            M[FRAME_NO] = 0x0E;
            yield* P.agent_frame();
            W(0x15, M[ROOM_SPRITES]);
            return;
          }
        }
        yield { cp: 0xA367 };
        while (V(0x12) !== M[WIPE_TOP]) yield;
        W(0x21, 0);
        while (V(0x12) <= M[WIPE_BOTTOM]) yield;
        W(0x21, !M[IN_ROOM] && M[WIPE_BOTTOM] >= 0xAA ? 0 : M[ROOM_COLOUR]);
      }
    };
    P.copy_buffer_rows = function () { for (let y = 0x27; y >= 0; y--) { put(PTR_A, y, at(PTR_B, y)); put(PTR_COLOUR, y, at(PTR_COLOUR_B, y)); } };

    // ---------------------------------------------------------------- the rooms
    P.draw_room = function* () {
      M[ROBOTS_WAIT] = 0;
      for (let y = 0x0E; y >= 0; y -= 2) W(1 + y, 0);
      V(0x1E);
      M[IN_ROOM] += 2;
      M.fill(0x53, 0xC100, 0xC500);
      yield* P.wait_tick();
      W(0x18, V(0x18) & 0xF0 | 4);
      set16(PTR_DATA, w16(0x0E70 + (M[ROOM_NO] << 1 & 0xFF)));
      let y = 0;
      const next = () => at(PTR_DATA, y++);
      M[ROOM_COLOUR] = next(); W(0x22, next()); W(0x23, next());
      const c = M[T3] = next();
      const cell = (n, g) => { put(PTR_A, n, g); put(PTR_COLOUR, n, c); };
      for (let lo; (lo = next()) !== 0xFF;) {                        // the floors, from the right end
        const hi = next(), n = next();
        set16(PTR_A, hi << 8 | lo); set16(PTR_COLOUR, (hi - 0xC1 + 0xD8) << 8 | lo);
        M[T1] = y;
        for (let k = n, g = 0x46; k >= 0; k--, g ^= 3) cell(k, g);
      }
      set16(PTR_A, 0xC100); set16(PTR_COLOUR, 0xD800);
      M[T1] = y;
      for (let x = 0x18; x >= 0; x--) { cell(0, 0x47); cell(0x27, 0x48); P.addr_down1(); }
      for (let lo; (lo = next()) !== 0xFF;) {                        // the doorways, five rows high
        set16(PTR_A, next() << 8 | lo);
        const g = next();
        M[T1] = y;
        for (let k = 0; k < 5; k++) put(PTR_A, 0x28 * k, 0x53);
        put(PTR_A, 0xC8, g);
      }
      y = P.setup_ball(P.setup_robots(P.place_agent(y)));
      W(0x25, next()); W(0x26, next());
      const r = next();
      for (let n = 0x2B; n < 0x2F; n++) W(n, r);
      M[ROBOT_COLOUR1] = r; M[ROBOT_COLOUR2] = next();
      M[ROOM_SPRITES] = next();
      set16(PLATFORMS, w16(PTR_DATA) + y);
      M[PLATFORM_COLOUR] = M[ROOM_COLOUR] === 7 ? 9 : 0x0F;
      y = 0;
      const item = () => at(PLATFORMS, y++);
      while (!(at(PLATFORMS, y) & 0x80)) {                           // the lifting platforms
        const n = at(PLATFORMS, y + 2);
        y = P.cell_address(y);
        for (let k = n; k >= 0; k--) { P.draw_platform_top(); P.addr_up6(); }
        while (!(at(PLATFORMS, ++y) & 0x80));
        y++;
      }
      M[OBJECT_INDEX] = 0;
      set16(OBJECT_FLAGS, w16(PLATFORMS) + y + 1);
      y++;
      while (!(at(PLATFORMS, y) & 0x80)) {                           // the furniture
        y = P.cell_address(y) + 1;
        const kind = M[FURNITURE] = item(), contents = M[T3] = item(), t = 0x232C + 5 * kind;
        M[T1] = y;
        const count = M[t + 2], w = M[T2] = M[t + 3];
        let colours = w16(t), glyphs = colours + count + 1;
        for (let left = count, n = w; ;) {
          put(PTR_A, n, contents === 0xF0 ? 0x53 : M[glyphs + n]);
          put(PTR_COLOUR, n, M[colours + n]);
          if (--left < 0) break;
          if (--n < 0) { P.addr_down1(); colours += w + 1; glyphs += w + 1; n = w; }
        }
        set16(PTR_COLOUR_B, colours); set16(PTR_B, glyphs);
        if (kind === 0x18 || kind === 0x19) continue;
        const x = M[OBJECT_INDEX], a = w16(PTR_A) - 0x8100 & 0xFFFF;
        set16(OBJECTS + x, a); set16(OBJECTS + 2 + x, a + w);
        M[OBJECTS + 4 + x] = M[t + 4]; M[OBJECTS + 5 + x] = contents;
        M[OBJECT_INDEX] = x + 6;
      }
      M[OBJECTS + M[OBJECT_INDEX]] = 0xFF;
      if (M[ROOM_NO] === 0x11 || M[ROOM_NO] === 0x1B) P.draw_code_room();
    };
    P.draw_code_room = function () {
      M[0xC17B] = 0; M[0xC19C] = 2; M[0xC3AB] = 5; M[0xC3CC] = 7;
      for (let x = 0x1F; x >= 0; x--) {
        M[0xC17C + x] = 1; M[0xC384 + x] = 0x10; M[0xC3AC + x] = 6;
        wr(0xDA84 + x, 0x0C); wr(0xD87C + x, 0x0E); wr(0xDAAC + x, 0x0E);
      }
      M[0xC3BB] = M[0xC3BC] = 0x11;
      set16(PTR_A, 0xC17B); set16(PTR_COLOUR, 0xD87B);
      const edges = () => { put(PTR_COLOUR, 0x21, 0x0E); put(PTR_COLOUR, 0, 0x0E); };
      edges();
      P.addr_down1();
      for (let x = 0x0C; x >= 0; x--) { put(PTR_A, 0, 3); put(PTR_A, 0x21, 4); edges(); P.addr_down1(); }
      edges();
      M.copyWithin(0x5000, 0x3063, 0x30F3);
      for (let x = 3; x >= 0; x--) { M[0x43FC + x] = M[0xA67B + x]; W(0x2B + x, M[0xA687 + x]); }
      for (let x = 7; x >= 0; x--) W(8 + x, M[0xA67F + x]);
      W(0x1C, 0x80);
      M[POINTERS] = 0x1E;
    };
    // The room record's lists, each read from offset y; the offset after it is returned.
    P.place_agent = function (y) {
      const side = M[ENTRY_SIDE] ? 1 : 0;
      y += side;
      const x = at(PTR_DATA, y), t = at(PTR_DATA, y + 2);
      for (const r of [0, 2, 4]) { W(2 + r, x); M[AGENT_X + r] = x; }
      W(5, t); M[AGENT_Y + 2] = t;
      W(3, t + 0x0C); M[AGENT_Y] = t + 0x0C;
      const b = (t + 0x0C & 0xFF) + 9 + (t + 0x0C > 0xFF ? 1 : 0);
      W(7, b); M[AGENT_Y + 4] = b;
      const bits = at(PTR_DATA, y + 4);
      W(0x10, bits); M[AGENT_XBITS] = bits & 0x0E;
      return y + 6 - side;
    };
    P.setup_robots = function (y) {
      M.fill(0xC0, 0x43FC, 0x4400);
      W(0x1C, 0xF0); W(0x1D, 0); W(0x17, 0);
      set16(PLATFORMS, w16(PTR_DATA));
      M[LAST_ROBOT] = 0xFF;
      let n = 0;
      for (; at(PLATFORMS, y) !== 0xFF; n++) {
        const x = 6 * n;
        M[LAST_ROBOT] = x;
        M[R_SCRIPT + x] = at(PLATFORMS, y); M[R_MODE + x] = 1; M[R_COMMAND + x] = 0xFF;
        const row = at(PLATFORMS, y + 1), column = at(PLATFORMS, y + 2);
        W(9 + 2 * n, (row << 3) + 0x1F + (row >> 5 & 1));
        W(8 + 2 * n, column + 2 << 3);
        if (column + 2 & 0x20) W(0x10, V(0x10) | M[0x0E6C + n]);
        y = P.cell_address(y + 1) + 1;
        set16(R_SCREEN + x, M[PTR_A] | (M[T2] + 0x40) << 8);
        M[R_SUBCELL + x] = 3;
      }
      M[T3] = 2 * n;
      return y + 1;
    };
    P.setup_ball = function (y) {
      const pc = at(PTR_DATA, y++);
      M[BALL_OFF] = pc === 0xFF ? 0xFF : 0;
      if (pc === 0xFF) return y;
      M[BALL_PC] = pc;
      W(0, at(PTR_DATA, y++)); W(1, at(PTR_DATA, y++));
      M[POINTERS] = 0x1F; W(0x27, 0); W(0x1C, 0xF1);
      return y;
    };
    P.cell_address = function (y) {
      const row = at(PLATFORMS, y), column = at(PLATFORMS, y + 1), a = (row << 3 & 0xFF) * 5 + column;
      M[T1] = row << 3; M[T2] = a >> 8;
      set16(PTR_A, 0xC100 + a); set16(PTR_COLOUR, COLOURS + a);
      return y + 1;
    };
    P.code_room_flicker = function* () {
      const t = M[TICK] & 15, light = function* () { return (yield* P.random()) & 7 | 8; };
      if (t === 0) {
        W(0x25, (yield* P.random()) & 15); W(0x26, (yield* P.random()) & 15);
        wr(0xDB81, yield* light()); wr(0xDB85, yield* light());
      } else if (t === 8) { wr(0xDB82, yield* light()); wr(0xDB86, yield* light()); }
    };
    P.room_loop = function* () {
      for (;;) {
        yield* P.wait_tick();
        if (M[ROOM_NO] === 0x11 || M[ROOM_NO] === 0x1B) yield* P.code_room_flicker();
        let update = true;
        if (!M[FALLING] && M[FRAME_NO] < 0x10) {
          const j = stick();
          if (!(j & UP) && M[FRAME_NO] === 0x0E) { yield* P.search_check(); update = false; } else if (j & FIRE) M[FIRE_HELD] = 0;
          else if (!M[FIRE_HELD]) { M[FIRE_HELD]++; M[FIRE_COUNT]++; }
        }
        if (update) yield* P.agent_update();
        yield* P.lift_platforms();
        P.check_ground();
      }
    };

    // ---------------------------------------------------------------- the lifting platforms
    P.draw_platform_top = function () { row3(0x0DB4); };
    const row3 = (glyphs) => { for (let y = 2; y >= 0; y--) { put(PTR_A, y, M[glyphs + y]); put(PTR_COLOUR, y, M[PLATFORM_COLOUR]); } };
    P.draw_platform_cap = function () { row3(0x0DBA); P.addr_up1(); row3(0x0DB7); };
    P.lift_platforms = function* () {
      if (M[FRAME_NO] !== 0x0E) return;
      M[FEET_ROW] = (P.agent_bottom() - 0x32 & 0xFF) >> 3;
      M[FEET_COLUMN] = ((P.agent_left() >> 1) - 0x0B & 0xFF) >> 2;
      let y = 0;
      for (;;) {
        let row = at(PLATFORMS, y);
        if (row & 0x80) return;
        let on = false;
        for (let x = at(PLATFORMS, y + 2); x >= 0; x--) { if (row === M[FEET_ROW]) { on = true; break; } row = row - 6 & 0xFF; }
        const c = at(PLATFORMS, y + 1);
        if (on && M[FEET_COLUMN] >= c && c + 1 >= M[FEET_COLUMN]) break;
        while (!(at(PLATFORMS, ++y) & 0x80));
        y++;
      }
      const j = stick();
      if (!(j & UP)) { if (!M[PRESS_HELD]) { yield* P.platform_up(y); return; } }
      else if (!(j & DOWN)) { yield* P.platform_down(y); return; }
      else M[PRESS_HELD] = 0;
      yield* platform_rest();
    };
    function* platform_rest() {                                      // $ACE6
      M[PLATFORM_MOVING] = 0;
      if (M[DEATH]) yield* P.agent_death();
    }
    // A platform's record: its row, column and number of tops less one, the place in its list of
    // heights, and the list, how many cells it moves from each height to the next.
    P.platform_up = function* (y) {
      M[PRESS_HELD]++;
      P.cell_address(y);
      M[PTR_A + 1] += 0x7F;
      M[T1] = y + 3;
      const rec = w16(PLATFORMS) + y, cells = M[rec + 4 + M[rec + 3]];
      if (cells & 0x80) { M[PRESS_HELD] = 0; yield* platform_rest(); return; }
      M[T2] = cells;
      M[rec + 3]++;
      const n = M[T3] = M[rec + 2];
      M[rec] -= cells;
      for (let x = cells; x > 0; x--) {
        yield* P.wait_tick();
        M[T2] = n;
        if (M[DEATH]) { M[DEATH] = 3; yield* P.agent_death(); return; }
        for (let k = n; k >= 0; k--) { P.draw_platform_cap(); P.addr_up5(); }
        for (let k = n; k >= 0; k--) P.addr_down6();
        P.addr_up1();
        P.agent_raise4();
        yield* P.wait_tick();
        for (let k = n; k >= 0; k--) { P.draw_platform_top(); for (let c = 0x2A; c >= 0x28; c--) put(PTR_A, c, 0x53); P.addr_up6(); }
        for (let k = n; k >= 0; k--) P.addr_down6();
        P.agent_raise4();
      }
    };
    P.platform_down = function* (y) {
      if (M[PRESS_HELD]) return;
      M[PRESS_HELD]++;
      P.cell_address(y);
      M[PTR_A + 1] += 0x7F;
      M[T2] = y + 1;
      const rec = w16(PLATFORMS) + y;
      if (!M[rec + 3]) return;
      M[rec + 3]--;
      const cells = M[T1] = M[rec + 4 + M[rec + 3]];
      M[rec] += cells;
      const n = M[T3] = M[rec + 2];
      M[PLATFORM_MOVING] = 0xFF;
      let x = cells;
      do {
        yield* P.wait_tick();
        M[T2] = n;
        if (M[DEATH]) { M[DEATH] = 3; yield* P.agent_death(); return; }
        P.addr_down1();
        for (let k = n; k >= 0; k--) { P.draw_platform_cap(); P.addr_up5(); }
        for (let k = n; k >= 0; k--) P.addr_down6();
        P.addr_up1();
        P.agent_lower4();
        yield* P.wait_tick();
        for (let k = n; k >= 0; k--) { for (let c = 2; c >= 0; c--) put(PTR_A, c, 0x53); P.addr_down1(); P.draw_platform_top(); P.addr_up_page(); }
        for (let k = n; k >= 0; k--) P.addr_down6();
        P.addr_down1();
        P.agent_lower4();
      } while (--x > 0);
      yield* P.wait_ticks(2);
      M[PLATFORM_MOVING] = 0;
    };
    P.clear_platform_column = function () {
      for (; ; M[T2]--) { for (let y = 2; y >= 0; y--) put(PTR_A, y, 0x53); P.addr_up6(); if (!M[T2]) break; }
      M[T2] = 0xFF;
    };
    // The room's platforms back to where they start: on the screen, or in the terminal on the
    // copies of the screen ($C100) and its colours ($0400) that it puts back when it closes.
    P.reset_platforms = function () {
      const buffer = !M[DEATH], next = (y) => { while (at(PLATFORMS, y++) !== 0xFF); return y; };
      let y = 0;
      while (!(at(PLATFORMS, y) & 0x80)) {
        const n = at(PLATFORMS, y + 2);
        P.cell_address(y);
        if (!buffer) M[PTR_A + 1] -= 0x81;
        for (let x = n; x >= 0; x--) { for (let c = 2; c >= 0; c--) put(PTR_A, c, 0x53); P.addr_up6(); }
        y = next(y + 2);
      }
      if (!y) return;
      let t = 0;
      while (w16(0x1FDA + t) !== w16(PLATFORMS)) t += 2;
      set16(PTR_DATA, w16(0x2016 + t));
      for (let n = 0, v = 0, was; ; n++) { was = v; M[T1] = was; v = at(PTR_DATA, n); put(PLATFORMS, n, v); if (v === 0xFF && was === 0xFF) break; }
      for (y = 0; !(at(PLATFORMS, y) & 0x80);) {
        P.cell_address(y);
        if (!buffer) M[PTR_A + 1] -= 0x81; else M[PTR_COLOUR + 1] += 0x2C;
        for (let x = at(PLATFORMS, y + 2); x >= 0; x--) { P.draw_platform_top(); P.addr_up6(); }
        y = next(y + 2);
      }
    };
    P.reset_room_platforms = function () {
      let from = 0x1D64, p = 0x1FDA;
      for (; M[p + 1] !== 0xFF; p += 2) {
        const to = w16(p);
        set16(T1, to);
        for (let y = 0, v = 0, was; ; y++) { was = v; M[T3] = was; v = M[from++]; M[to + y] = v; if (v === 0xFF && was === 0xFF) break; }
      }
      M[0xB079] = from - 0x64 >> 8;
      M[T1] = M[p];
      set16(PTR_DATA, p);
    };

    // ---------------------------------------------------------------- the code rooms' musical puzzle
    P.code_room_puzzle = function* () {
      P.code_room_sound();
      const own = M[ROOM_NO] === 0x11 ? CODE_LEVEL_11 : CODE_LEVEL_1B, TONES = 0xB229, SQUARES = 0xA8BE;
      M[CODE_LEVEL] = M[own];
      for (let x = 7; x >= 0; x--) { M[TONES + x] = x; M[TONES + 8 + x] = x + 9; }
      for (let y = 0x1F; y >= 0; y--) {
        let x;
        do x = (yield* P.random()) & 15; while (x === 15);
        const v = M[TONES + x]; M[TONES + x] = M[TONES]; M[TONES] = v;
      }
      M.fill(0xFF, SQUARES, SQUARES + 0x20);
      for (let y = M[CODE_LEVEL]; y >= 0; y--) {
        let x;
        do x = (yield* P.random()) & 0x1F; while (!(M[SQUARES + x] & 0x80));
        P.draw_square(x);
        M[SQUARES + x] = M[TONES + y];
        yield* P.play_tone(M[TONES + y], x);
      }
      M[HAND_TOP] = 0x53; M[HAND_BOTTOM] = 0xB6; M[HAND_LEFT] = 0x1D; M[HAND_RIGHT] = 0x9A;
      W(9, 0x6D); W(8, 0x9E); W(0x10, V(0x10) & 0xEF);
      W(0x15, V(0x15) & 0xFE | 0x10);
      M[NOTES_RIGHT] = 0xFF;
      for (;;) {
        yield* P.wait_tick();
        const [hx, hy] = P.move_hand();
        if (stick() & FIRE) { M[FIRE_HELD] = 0; continue; }
        if (M[FIRE_HELD]) continue;
        M[FIRE_HELD]++;
        const column = M[T1] = (hx + 1 - M[HAND_LEFT] & 0xFF) >> 4, d = hy + 1 - M[HAND_TOP] & 0xFF;
        const row = d < 0x16 ? 0 : d < 0x2E ? 1 : d < 0x46 ? 2 : d < 0x5E ? 3 : 4;
        if (row === 4) { P.flash_squares(1); break; }                // below the squares: enough
        const x = 8 * row + column, tone = M[SQUARES + x];
        if (tone & 0x80) continue;
        yield* P.play_tone(tone, x);
        if (++M[NOTES_RIGHT] && tone <= M[LAST_NOTE]) { M[LAST_NOTE] = tone; M[NOTES_RIGHT] = 0; continue; }
        M[LAST_NOTE] = tone;
        if (M[NOTES_RIGHT] !== M[CODE_LEVEL]) continue;
        const n = 0x3439 + M[0xA227 + (M[CODE_LEVEL] & 1)];
        if (M[n] < 0x89) M[n]++;
        for (let k = 0x17, a = 0; k >= 0; k--, a ^= 1) { M[T3] = k; P.flash_squares(a); yield* P.wait_ticks(3); }
        M[T3] = 0xFF;
        if (M[CODE_LEVEL] < 0x0E) M[CODE_LEVEL]++;
        break;
      }
      W(0x15, V(0x15) & 0xEF);
      M[own] = M[CODE_LEVEL];
    };
    P.draw_square = function (x) {
      set16(PTR_A, 0xD8A4);
      for (let n = 3 * (x >> 3); n > 0; n--) P.addr_down1();
      set16(PTR_A, w16(PTR_A) + ((x & 7) << 2));
      for (let n = 0; n < 3; n++) { for (let y = 3; y >= 0; y--) put(PTR_A, y, 0x0D); P.addr_down1(); }
      M[T1] = 0xFF;
    };
    P.code_room_sound = function () {
      sid(V1 + AD, 0x5A); sid(V2 + AD, 0x5A); sid(V3 + AD, 0x58);
      for (const v of [V1, V2, V3]) { sid(v + SR, 0); sid(v + PULSE_LO, 0); }
      sid(VOLUME, 5);
    };
    P.play_tone = function* (tone, x) {
      const s = ((x & 7) << 5) + 0x3C;
      W(0, s); W(0x10, V(0x10) & 0xFE | s >> 8);
      W(1, (x & 0x18) * 3 + 0x53);
      const k = tone & 7;
      let f = M[0xA9F8 + k] | M[0xAA00 + k] << 8;
      W(0x27, M[0xAA08 + k]);
      if (!(tone & 8)) f >>= 1;
      for (const v of [V3, V2, V1]) { sid(v + FREQ_LO, f); sid(v + FREQ_HI, f >> 8); f >>= 1; }
      set16(T1, f);
      yield* P.wait_tick();
      W(0x15, V(0x15) | 1);
      controls(0x43);
      for (let n = 0x1F; n >= 0; n--) {
        yield* P.wait_tick();
        const w = M[TICK] & 15 | 8;
        sid(V1 + PULSE_HI, w); sid(V2 + PULSE_HI, w); sid(V3 + PULSE_HI, w);
        P.move_hand();
      }
      W(0x15, V(0x15) & 0xFE);
      controls(0);
    };
    P.flash_squares = function (a) {
      set16(PTR_A, 0xD8A4);
      for (let r = 3; r >= 0; r--, a ^= 1) for (let l = 2; l >= 0; l--) {
        for (let y = 0x1F; y >= 0; y--) put(PTR_A, y, a ^ (0x1F - y >> 2 & 1));
        P.addr_down1();
      }
      M[T1] = M[T2] = 0xFF;
    };

    // ---------------------------------------------------------------- Elvin's control, and the ending
    P.elvin_terminal = function* () {
      for (let y = 8; y >= 0; y--) if (M[0x345D + y] === 0x53) return;
      M[WON]++;
      M.fill(0, 0x4D80, 0x4DC0);
      for (let x = 0x2E; x >= 0; x -= 3) { M[0x4D80 + x] = 0xFF; M[0x4D80 + x - 1] = 0xFF; }
      M[0x43FF] = 0x36; W(0x2E, 6);
      W(0x1D, V(0x1D) | 0x80); W(0x17, V(0x17) | 0x80);
      W(0x0F, 0xCE); W(0x0E, 0x68); W(0x1C, V(0x1C) & 0x7F);
      yield* P.wait_tick();
      W(0x15, V(0x15) | 0x80);
      for (let r = 0, x = 0; r < 5; r++) for (let y = 0; y < 6; y++, x++) { wr(0xDB01 + 0x28 * r + y, M[0x25F3 + x]); M[0x4301 + 0x28 * r + y] = M[0x2611 + x]; }
      M[T1] = 0xFF;
      for (let y = 0x2F; y >= 0;) { yield* P.wait_tick(); for (let x = 0; x < 3; x++) M[0x4D80 + y--] = 0; }
      yield* P.wait_tick();
      P.i = 1;
      W(0x15, 0); W(0x21, 0x0B); W(0x22, 0x0F); W(0x23, 0x0A);
      P.io.cia2Write(0, P.io.cia2Read(0) & 0xFC);
      W(0x18, 4);
      P.copy_pages(0xDC00, 0xC000, 4);
      P.copy_pages(0xF800, 0xD800, 4, true);
      yield* P.say_line(4);
      for (let y = 6; y >= 0; y--) {
        yield* P.end_twinkle(M[w16(0xAB2B) + y]);
        if (y) P.end_mouth(y & 1 ? 0xABA0 : 0xAB93);
      }
      P.nmi_normal();
      P.i = 0;
      yield* P.wait_frame_top();
      W(0x11, 0x0B);
      P.io.cia2Write(0, P.io.cia2Read(0) & 0xFC | 2);
      yield* P.end_of_game();
    };
    P.end_mouth = function (glyphs) { for (let x = 0x0C; x >= 0; x--) M[0xC2B6 + M[0xABAD + x]] = M[glyphs + x]; };          // $AB75, $AB84
    P.end_twinkle = function* (x) {
      for (; x >= 0; x--) {
        yield* P.wait_tick();
        for (let y = 5; y >= 0; y--) {
          let r;
          do r = yield* P.random(); while (r >= 0xF0 || (r >= 0xD6 && r < 0xDF));
          M[0xABD9] = r;
          wr(0xD800 + r, P.irq_tick_extras() & 7 | 8);
        }
      }
    };

    // ---------------------------------------------------------------- a new stronghold
    P.randomise_robots = function* () {
      for (let x = 0x3A; x >= 0; x -= 2) {
        set16(PTR_DATA, w16(0x20D6 + x));
        M[T1] = 0;
        let y = 0;
        while (at(PTR_DATA, y++) !== 0xFF);
        if (at(PTR_DATA, y) !== 0xFF) M[T1] = 0x10;                  // a room with a ball
        for (y = 0; at(PTR_DATA, y) !== 0xFF; y += 3) put(PTR_DATA, y, M[0x2212 + ((yield* P.random()) & 0x1F | M[T1])]);
      }
    };
    P.choose_password = function* () {
      const k = M[T1] = (yield* P.random()) & 7;
      M.copyWithin(0x4FB5, 0x208E + 9 * k, 0x2097 + 9 * k);
      M.fill(0x53, 0x345D, 0x3466);
    };
    P.make_puzzle_images = function* () {
      set16(PTR_DATA, 0xC9F0);
      for (let n = 0xA2; n > 0; n--) {
        M[T1] = n;
        const p = 0x26E3 + 8 * ((yield* P.random()) & 15);
        for (let y = 7; y >= 0; y--) put(PTR_DATA, y, M[p + y]);
        P.add_to_ptr(8);
      }
      set16(PTR_DATA, 0xC9F0);
      for (let n = 8; n >= 0; n--) { P.frame_image(); P.add_to_ptr(0x30); }
      M[T1] = 0xFF;
    };
    P.make_pieces = function* () {
      const TONES = 0xB229, R = 0xBFC0;
      M.fill(0, 0xC100, 0xC200);
      for (let x = 0x0F; x >= 0; x--) M[TONES + x] = x;
      for (let x = 0x3F; x >= 0; x--) {
        let y = (yield* P.random()) & 15;
        if (y < 3) y += 3;
        const v = M[TONES + y]; M[TONES + y] = M[TONES + 2]; M[TONES + 2] = v;
      }
      for (let k = 8, x = 0x8C; k >= 0; k--) {
        M[T1] = k;
        const mask = M[T2] = M[TONES + k];
        for (let y = 3; ; y--, x -= 4) {
          M[R + x] = k; M[R + 1 + x] = mask; M[T3] = y;
          M[R + 3 + x] = (yield* P.random()) & 0x0C | y;
          if (!y) break;
        }
        for (const o of [2, 0x0A]) {
          do M[T4] = (yield* P.random()) & 15; while (M[T4] === mask);
          while (!P.mask_pair_free(x)) M[T4] = M[T4] + 1 & 15;
          M[R + o + x] = M[R + o + 4 + x] = M[T4];
        }
        x -= 4;
      }
      M[T1] = 0xFF;
    };
    P.mask_pair_free = function (x) {
      const a = M[T4], b = M[0xBFC1 + x];
      if (a === b) return false;
      if (M[0xC100 + (a << 4 | b)]) return false;
      M[T5] = a << 4 | b;
      if (M[0xC100 + (b << 4 | a)]) return false;
      M[0xC100 + (a << 4 | b)] = M[0xC100 + (b << 4 | a)] = 0xFF;
      return true;
    };
    P.hide_items = function* () {
      for (let x = 0xFE; x >= 0; x -= 2) { set16(PTR_DATA, w16(0x30F3 + x)); put(PTR_DATA, 0, 0xFF); }
      for (let x = 0x23; x >= 0; x--) { yield* P.random_empty_slot(); put(PTR_DATA, 0, x); }
      for (let x = 8; x >= 0; x--) { yield* P.random_empty_slot(); put(PTR_DATA, 0, 0xFC); yield* P.random_empty_slot(); put(PTR_DATA, 0, 0xFD); }
    };
    P.random_empty_slot = function* () { do set16(PTR_DATA, w16(0x30F3 + ((yield* P.random()) & 0xFE))); while (at(PTR_DATA, 0) !== 0xFF); };

    // The map: the rooms on a grid of nine by six, the shafts and corridors cut between them.
    P.make_map = function* () {
      const ROOMS = 0xFFCC, row = () => P.random_row();
      for (let x = 0x1F; x >= 0; x--) M[ROOMS + x] = x;
      for (let n = 0x0F; n >= 0; n--) {
        M[T1] = n;
        for (let g = 0; g < 0x20; g += 8) { const x = (yield* P.random()) & 7, v = M[ROOMS + g + x]; M[ROOMS + g + x] = M[ROOMS + g]; M[ROOMS + g] = v; }
      }
      M.fill(0xFF, 0xFC00, 0xFF30);
      M.fill(0xFF, ROOM_GRID, 0xFFCC);
      M.fill(0xFC, 0xFF30, 0xFF96);
      const place = function (room, x, y, ways) {
        const [cx, cy] = P.place_room(room, x, y);
        if (ways) { M[T5] = ways; P.join_rooms(cx, cy); }
        return cx;
      };
      for (let x = 1; x < 8; x++) {
        const y = yield* row(), [cx, cy] = P.place_room(M[ROOMS - 1 + x], x, y);
        if (cx >= 2) { M[T5] = 0x40; P.join_rooms(cx, cy); }
        x = cx;
      }
      for (let n = 8; n >= 0; n--) {
        M[T6] = n;
        const room = M[0xFFD3 + n], y = yield* row();
        let x;
        do x = (yield* P.random()) & 7; while (!x);
        place(room, x, y, 0xC0);
      }
      M[T6] = 0xFF;
      place(M[0xFFE4], 0, 0, 0x80);
      place(M[0xFFDC], 8, yield* row(), 0x40);
      for (let n = 7; n > 0; n--) {
        M[T6] = n;
        let x;
        do x = (yield* P.random()) & 15; while (!x || x >= 9);
        place(M[0xFFDC + n], x, yield* row(), 0x40);
        x = (yield* P.random()) & 7;
        place(M[0xFFE4 + n], x, yield* row(), 0x80);
      }
      M[T6] = 0;
      M[MARKER_X] = 0x6B; M[MARKER_Y] = 0xB8;
    };
    P.random_row = function* () { let r; do r = (yield* P.random()) & 7; while (r >= 6); return r; };
    P.place_room = function (room, x, y) {
      [x, y] = P.claim_grid_square(room, x, y);
      P.map_cell_ptr(x, y);
      M[T4] = y; M[T1] = x;
      let last = 0x17, m;                                            // the room's shape: its size, and the masks' last byte
      if (room < 0x10) m = (room & 8 ? 0x47 : 0x17) + (room & 1 ? 0x18 : 0);
      else {
        last = 0x0F;
        m = room < 0x18 ? 0x60 : 0x80;
        if (room >= 0x18 && x) P.add_to_ptr(8);
        m += (room & 1 ? 0x10 : 0) + 0x0F;
      }
      for (let n = last; n >= 0; n--, m--) put(PTR_DATA, n, at(PTR_DATA, n) & M[0xB59D + m]);
      return [x, y];
    };
    P.claim_grid_square = function (room, x, y) {
      for (;;) {
        for (let n = 5; n >= 0; n--) {
          M[T2] = n; M[T1] = x;
          if (M[ROOM_GRID + 9 * y + x] & 0x80) { M[ROOM_GRID + 9 * y + x] = room; return [x, y]; }
          if (++y >= 6) y = 0;
        }
        if (++x >= 8) x = 1;
      }
    };
    P.join_rooms = function (x, y) {
      const ways = M[T5], other = (g) => M[ROOM_GRID + g], open = (g) => !(other(g) & 0x80) && P.may_join(other(g));
      let g = 9 * y + x;
      M[T1] = x;
      if (ways !== 0xC0) { g += ways === 0x40 ? -1 : 1; if (open(g)) return; }
      M[T3] = g; M[T2] = y;
      const cut = (yy) => { P.map_cell_ptr(x, yy); P.cut_corridor(x); };
      for (let u = g - 9, r = y - 1; u >= 0; u -= 9, r--) if (open(u)) { while (++r !== y) cut(r); return; }
      for (let d = g + 9, r = y + 1; d < 0x36; d += 9, r++) if (open(d)) { while (--r !== y) cut(r); return; }
    };
    P.may_join = function (room) {
      const w = M[T5];
      if (!(w & 0x40)) return room < 0x18;
      return (w & 0x80) !== 0 || room < 0x10 || room >= 0x18;
    };
    P.map_cell_ptr = function (x, y) { set16(PTR_DATA, 0xFB78 + 0x88 * (y + 1) + (x ? 16 * x - 8 : 0)); };
    P.cut_corridor = function (x) {
      const w = M[T5];
      if (w & 0x40) for (let y = 7; y >= 0; y--) put(PTR_DATA, y, at(PTR_DATA, y) & M[0xB63D + y]);
      if (!(w & 0x80)) return;
      if (!x) P.add_to_ptr(-8);
      for (let y = 0x17; y >= 0x10; y--) put(PTR_DATA, y, at(PTR_DATA, y) & M[0xB62D + y]);
    };

    // ---------------------------------------------------------------- the end of a game
    P.end_of_game = function* () {
      P.i = 1;
      controls(8);
      W(0x15, 0);
      P.fill_screen(0x53);
      P.fill_colour_ram();
      W(0x18, 2);
      yield* P.wait_frame_top();
      W(0x11, 0x1B); W(0x16, 0x18);
      controls(8);
      W(0x21, 0); W(0x22, 3); W(0x23, 0x0E);
      set16(PTR_A, SCREEN);
      for (const sides of [1, 1, 0, 2]) {
        P.draw_box_top(); P.addr_down1();
        for (let n = 0; n < sides; n++) { P.draw_box_side(); P.addr_down1(); }
        P.draw_box_bottom(); P.addr_down2();
      }
      P.draw_box_top(); P.addr_down1();
      for (let n = 0; n < 6; n++) { P.draw_box_side(); P.addr_down1(); }
      P.draw_box_bottom();
      set16(PTR_A, 0x42D2); set16(PTR_COLOUR, 0xDAD2);
      for (let x = 6; x >= 0; x--) {
        const over = x === 4 && M[HOURS] === 6;                      // MISSION TERMINATED for MISSION COMPLETE
        set16(PTR_DATA, over ? 0xB957 : w16(0xB97A + 2 * x));
        for (let y = over ? 0x22 : M[0xB988 + x]; y >= 0; y--) { put(PTR_COLOUR, y, 7); put(PTR_A, y, at(PTR_DATA, y)); }
        for (let y = M[0xB98F + x]; y >= 0; y--) P.addr_up1();
      }
      if (M[HOURS] !== 6) yield* P.say_line(0);
      P.irq_normal();
      P.compute_score();
      yield* P.hall_of_fame();
      for (let y = 0x23; y >= 0; y--) { M[0x42AA + y] = M[0xBDBD + y]; wr(0xDAAA + y, M[0xBDE1 + y]); }
      do { yield { cp: 0xB89A }; P.delay(); } while (P.read_key() !== 0xF0);
      throw RESTART;
    };
    P.draw_box_top = function () {
      for (let y = 0x25; y > 0; y--) put(PTR_A, y, 0xCA);
      for (let x = 9; x >= 0; x--) put(PTR_A, M[0xB9B7 + x], M[0xB9AD + x]);
    };
    P.draw_box_side = function () { for (let x = 3; x >= 0; x--) put(PTR_A, M[0xB9B7 + x], M[0xB9DD + x]); };
    P.draw_box_bottom = function () {
      for (let y = 0x4D; y >= 0x2A; y--) put(PTR_A, y, 0xD3);
      for (let x = 0x0D; x >= 0; x--) put(PTR_A, M[0xB9C1 + x], M[0xB9FA + x]);
    };
    P.compute_score = function () {
      M[SCORE] = M[SCORE_HUNDREDS] = M[SCORE_TOP] = 0;
      set16(PTR_A, 0x4040); set16(PTR_COLOUR, 0xD840);
      P.draw_tally_line(); P.count_hundreds(M[PIECES_FOUND]); P.print_tally_counts();
      P.addr_down1();
      P.draw_tally_line(); P.count_hundreds(M[PASSWORDS_FOUND]); P.print_tally_counts();
      P.addr_down2(); P.addr_down1();
      P.draw_tally_line(); P.count_five_hundreds(M[PUZZLES_SOLVED]);
      P.print_digit(M[PUZZLES_SOLVED], 1);
      if (M[T1] & 0xF0) P.print_digit(M[T1] >> 4, 9);
      P.print_digit(M[T1] & 15, 0x0A);
      put(PTR_A, 3, 0x90);
      P.addr_down1();
      if (M[HOURS] === 0x12) M[HOURS] = 0;
      if (M[HOURS] === 6) {
        for (let y = 0x0C; y > 9; y--) P.print_digit(0, y);
        P.addr_down6();
      } else {
        M[T2] = M[T3] = 0;
        P.add_score(M[T1] = sbcD(0x60, M[SECONDS]));
        for (let n = sbcD(0x59, M[MINUTES]); n; n = sbcD(n, 1)) { P.add_e4(0x60); P.add_score(0x60); }
        for (let n = sbcD(5, M[HOURS]); n; n = sbcD(n, 1)) { P.add_e5(0x36); P.add_score_hundreds(0x36); }
        P.print_bcd6(7);
        P.addr_down2(); P.addr_down1();
        for (let x = 3; x >= 0; x--) P.print_digit(M[0xBAF4 + x], 9 + x);
        P.add_score_hundreds(0x10);
        P.addr_down2(); P.addr_down1();
      }
      for (let x = 0; x < 3; x++) M[T1 + x] = M[SCORE + x];
      P.print_bcd6(7);
    };
    P.print_bcd6 = function (y) {                                    // six digits from T1, no leading zeros
      M[T4] = 0;
      const digit = (d) => { if (d || M[T4]) { M[T4]++; P.print_digit(d, y); } y++; };
      for (let x = 2; x >= 0; x--) { digit(M[T1 + x] >> 4); digit(M[T1 + x] & 15); }
      if (!M[T4]) P.print_digit(0, y - 1);
    };
    P.print_digit = function (d, y) { put(PTR_A, y, 0x8B + d); put(PTR_COLOUR, y, 1); };
    const add = (a, n) => { const s = adcD(M[a], n, 0); M[a] = s; return s > 0xFF; };
    P.add_score = function (n) { if (add(SCORE, n)) P.add_score_hundreds(1); };
    P.add_score_hundreds = function (n) { if (add(SCORE_HUNDREDS, n)) add(SCORE_TOP, 1); };
    P.add_e4 = function (n) { if (add(T1, n)) P.add_e5(1); };
    P.add_e5 = function (n) { if (add(T2, n)) add(T3, 1); };
    P.draw_tally_line = function () { for (let y = 0x0C; y >= 0; y--) { put(PTR_A, y, M[0xBB8C + y]); put(PTR_COLOUR, y, M[0xBB99 + y]); } };
    P.count_hundreds = function (n) { M[T1] = 0; for (; n > 0; n--) { add(T1, 1); add(SCORE_HUNDREDS, 1); } };
    P.count_five_hundreds = function (n) { M[T1] = 0; for (; n > 0; n--) { add(T1, 5); P.add_score_hundreds(5); } };
    P.print_tally_counts = function () {
      const hi = M[T1] >> 4, lo = M[T1] & 15;
      if (hi) { put(PTR_A, 0, 0x8B + hi); put(PTR_A, 9, 0x8B + hi); }
      put(PTR_A, 1, 0x8B + lo); put(PTR_A, 0x0A, 0x8B + lo); put(PTR_A, 3, 0x8C);
    };
    P.hall_of_fame = function* () {
      let x = 0x0E;
      set16(PTR_DATA, 0xCF70);
      for (; x >= 0 && P.compare_score(); x--) {
        const a = w16(PTR_DATA);
        set16(T1, a);
        for (let y = 7; y >= 0; y--) { M[a + 8 + y] = M[a + y]; M[a + y] = 0x53; }
        for (let y = 2; y >= 0; y--) M[a + y] = M[SCORE + y];
        set16(PTR_DATA, a - 8);
      }
      if (x < 0) {                                                   // the best: the old one is named
        for (let y = 0x1C; y >= 0; y--) { wr(0xDA0A + y, 5); wr(0xDA32 + y, 5); M[0x420A + y] = M[0xB90D + y]; M[0x4232 + y] = M[0xB92A + y]; }
        for (let n = 2; n >= 0; n--) M[T1 + n] = M[0xCF08 + n];
        set16(PTR_A, 0x423A); set16(PTR_COLOUR, 0xDA3A);
        P.print_bcd6(7);
      }
      set16(PTR_A, 0x42F9); set16(PTR_COLOUR, 0xDAF9);
      set16(PTR_DATA, 0xCF00);
      for (let n = 0x0E; n >= 0; n--) {
        for (let y = 2; y >= 0; y--) M[T1 + y] = at(PTR_DATA, y);
        P.print_bcd6(0);
        for (let k = 4; k >= 0; k--) { put(PTR_A, 7 + k, at(PTR_DATA, 3 + k)); put(PTR_COLOUR, 7 + k, 4); }
        P.add_to_ptr(8);
        P.addr_down1();
        if (n === 0x0A || n === 5) {                                 // the next column
          P.addr_up4(); P.addr_up1();
          const c = M[PTR_A] + 0x0C > 0xFF ? 1 : 0;
          M[PTR_A] += 0x0C; M[PTR_COLOUR] = M[PTR_A]; M[PTR_A + 1] += c; M[PTR_COLOUR + 1] += c;
        }
      }
      const rank = x + 1;
      if (rank >= 0x0F) return;
      for (let y = 0x23; y >= 0; y--) { M[0x42AA + y] = M[0xBD99 + y]; wr(0xDAAA + y, 7); }
      const NAME = 0x4300, INK = 0xDB00, cell = (y, g, c) => { M[NAME + y] = g; wr(INK + y, c); };
      M[T2] = M[0xBD8A + rank];
      cell(M[T2], 0xDB, 7);
      M[T3] = 0;
      for (;;) {
        yield { cp: 0xBD18 };
        P.delay();
        const k = P.read_key(), y = M[T2];
        if (k === 0) { M[NAME + y] = 0xAF; break; }
        if (k === 0xFF || k === 0xF0) continue;
        if (k === 1) {                                               // delete
          if (!M[T3]) continue;
          M[T3]--; M[T2]--;
          M[NAME + y] = 0xAF;
          cell(y - 1, 0xDB, 7);
          continue;
        }
        cell(y, k, 4);
        M[T2]++; M[T3]++;
        if (M[T3] >= 5) break;
        cell(y + 1, 0xDB, 7);
      }
      for (let n = 0; n < 5; n++) M[0xCF03 + 8 * rank + n] = M[NAME + M[0xBD8A + rank] + n];
      M[T1] = 0xFF;
    };
    P.compare_score = function () {
      for (let y = 2; y >= 0; y--) { const v = at(PTR_DATA, y); if (M[SCORE + y] !== v) return M[SCORE + y] > v; }
      return false;
    };
    P.read_key = function () {
      P.io.ciaWrite(3, 0); P.io.ciaWrite(2, 0xFF);
      for (let x = 7; x >= 0; x--) {
        P.io.ciaWrite(0, ~(1 << x) & 0xFF);
        const k = P.io.ciaRead(1) ^ 0xFF;
        if (!k) continue;
        P.io.ciaWrite(0, 0x7F);
        if (M[KEY_HELD]) return 0xFF;
        M[KEY_HELD]++;
        let y = 0;
        while (!(k & 1 << y)) y++;
        M[T1] = y;
        return M[0xBE78 + 8 * x + y];
      }
      M[KEY_HELD] = 0;
      P.io.ciaWrite(0, 0x7F);
      return 0xFF;
    };
    return P;
  }
  return { create, FONT, RESTART };
})();
