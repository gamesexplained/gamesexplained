/* amc-core */
// Attack of the Mutant Camels, the Play tab's port: the frame its groups of routines install into.
// The port runs on the game's own 64 KB (P.M) and keeps every variable where the game keeps it;
// registers travel as plain values between routines that pass them, and the stack is not kept. The
// game resets its stack twice (a life starts again with LDX #$F6, TXS) and leaves its stack two
// bytes deep at each game over; each becomes a throw of the address the game goes on at, which
// P.program catches.
// The processor's carry is kept in P.c: the game subtracts and adds without setting it first in a
// dozen places (the camels' left halves, the ship's speed, the hyperwarp's pitch), so every
// routine sets it where the game's instructions do, and an interrupt keeps it as the RTI does.
//
// The KERNAL stays banked in all game. Its interrupt runs every 16,422 cycles from CIA 1's timer,
// through the vector at $0314: on the title page the vector holds $EA34, the KERNAL's own handler
// past its clock, as the loader left it; in play the game's $1AA8, which counts sixteen interrupts
// for its walk and then jumps to the KERNAL's $EA31, clock and all. AmcCore.kernal is that code
// of the KERNAL, from the clock to the keyboard scan, as the ROM runs it (901227-03, $EA31-$EB79
// and $F69B-$F6DC): every read and write in the ROM's order, through env.rd and env.wr, and the
// cycles of the path it took. The scan reads the KERNAL's keyboard decode tables, which are the
// four tables below (the ROM's $EB81, $EBC2, $EC03 and $EC78, 65 bytes each): the game reads the
// key and the shift keys the scan leaves in $C5 and $028D, and the joystick in port 1 reads as
// keys there too.
//
// Chips are reached through P.io (vicRead, vicWrite, sidWrite, colourWrite, ciaRead, read, write...).
// Two kinds of read give a value the port cannot work out by itself: the sprite collisions ($D01E)
// and the raster ($D012). For each the port yields the address of the game's instruction after the
// read, as a checkpoint, and then asks P.io.live(chip): in the lockstep the game has just made the
// same read there and the test hands its value over; on the page, amc-play.js answers from its own
// chips. H.live(cp, chip) does both: v = yield* H.live(...).
// The interrupt writes bytes the main program reads: its counter at $45 (read as the debris's place),
// the jiffy clock's low byte (a bolt's chance), the head's shape, and the keyboard's $C5 and $028D.
// The port reads the first four and the pause's first look at $C5 through H.ib, which in the lockstep
// gives the game's own read at that point. The loops that wait for a key (the title's, the pause's)
// are polled: a bare yield a turn, a raster line of the game's, and $C5 read from P.M, which the
// interrupts the lockstep runs at each yield keep as the game's.
//
// AmcCore.makePort(M, groups) builds P from the group installers (window.AMC_GROUPS on the page, a
// list in node), each install(P, H, K, V).
(function (root) {
  'use strict';
  const hex = (s) => Uint8Array.from(s.match(/../g), (b) => parseInt(b, 16));
  // The KERNAL's keyboard decode tables (ROM 901227-03): the code of each key, by its number
  // (row x 8 + column, 64 for none), with no shift key, with SHIFT, with the Commodore key and with
  // CTRL. In the first, the shift keys read 1 (either SHIFT), 2 (Commodore) and 4 (CTRL), and
  // RUN/STOP 3. $EB79 holds the four tables' addresses, and $028D picks one of them.
  const DECODE = {
    0xEB81: hex('140d1d8885868711335741345a5345013552443643465458375947384248555639494a304d4b4f4e2b504c2d2e3a402c5c2a3b13013d5e2f315f043220025103ff'),
    0xEBC2: hex('948d9d8c898a8b9123d7c124dad3c50125d2c426c3c6d4d827d9c728c2c8d5d629c9ca30cdcbcfcedbd0ccdd3e5bba3ca9c05d93013dde3f215f0422a002d183ff'),
    0xEC03: hex('948d9d8c898a8b9196b3b097adaeb10198b2ac99bcbba3bd9ab7a59bbfb4b8be29a2b530a7a1b9aaa6afb6dc3e5ba43ca8df5d93013dde3f815f0495a002ab83ff'),
    0xEC78: hex('ffffffffffffffff1c17019f1a1305ff9c12041e030614181f19079e0208151612090a920d0b0f0eff100cffff1b00ff1cff1dffff1f1eff9006ff05ffff11ffff'),
  };
  const TABLES = [0xEB81, 0xEB81, 0xEBC2, 0xEBC2, 0xEC03, 0xEC03, 0xEC78, 0xEC78];   // $EB79,X for X = 0, 2, 4, 6
  const decode = (env, y) => {
    const p = env.rd(0xF5) | env.rd(0xF6) << 8, t = DECODE[p];
    if (!t || y > 64) throw new Error('the KERNAL\'s decode table at $' + p.toString(16) + ' is not kept');
    return { v: t[y], cross: (p & 255) + y > 255 };
  };

  // The KERNAL's interrupt code. env is { rd(a), wr(a, v) }: memory and chips at their addresses.
  // Each function returns the cycles the ROM takes over the path it ran.
  const kernal = {
    // UDTIM ($F69B, from JSR $FFEA and its JMP: 9 cycles counted here too): the jiffy clock $A0-$A2
    // one on, back to 0 at 24 hours ($4F1A01), and $91 the keyboard's row read while RUN/STOP is up
    udtim(env) {
      let cy = 6 + 3 + 2 + 5;                                   // JSR $FFEA, JMP $F69B, LDX #0, INC $A2
      const a2 = (env.rd(0xA2) + 1) & 255; env.wr(0xA2, a2);
      if (a2) cy += 3;
      else {
        cy += 2 + 5;
        const a1 = (env.rd(0xA1) + 1) & 255; env.wr(0xA1, a1);
        if (a1) cy += 3; else { cy += 2 + 5; env.wr(0xA0, (env.rd(0xA0) + 1) & 255); }
      }
      cy += 2 + 3 + 2 + 3 + 2 + 3 + 2;                          // SEC, the three LDA and SBC
      const t = env.rd(0xA2) | env.rd(0xA1) << 8 | env.rd(0xA0) << 16;
      if (t < 0x4F1A01) cy += 3;
      else { cy += 2 + 9; env.wr(0xA0, 0); env.wr(0xA1, 0); env.wr(0xA2, 0); }
      let a;
      for (let n = 0; ; n++) {                                  // LDA $DC01, CMP $DC01, BNE
        a = env.rd(0xDC01); const b = env.rd(0xDC01); cy += 8;
        if (a === b) { cy += 2; break; }
        cy += 3;
        if (n > 1000) throw new Error('the keyboard row never read the same twice');
      }
      cy += 2 + 2;                                              // TAX, BMI
      if (a & 0x80) { cy += 1 + 3; env.wr(0x91, a); }           // BMI taken, STA $91
      else {
        cy += 2 + 4; env.wr(0xDC00, 0xBD);                      // RUN/STOP or a key in its column: rows 1 and 6 looked at
        let x;
        for (let n = 0; ; n++) {
          x = env.rd(0xDC01); const b = env.rd(0xDC01); cy += 8;
          if (x === b) { cy += 2; break; }
          cy += 3;
          if (n > 1000) throw new Error('the keyboard row never read the same twice');
        }
        cy += 4 + 2; env.wr(0xDC00, a);                         // STA $DC00, INX
        x = (x + 1) & 255;
        if (x) cy += 3; else { cy += 2 + 3; env.wr(0x91, a); }
      }
      return cy + 6;                                            // RTS
    },
    // The rest of the interrupt, from $EA34 to its RTI: the cursor's blink (skipped while $CC is
    // not 0, as the loader leaves it), the tape's motor, the keyboard scan, CIA 1's interrupt
    // acknowledged and the registers pulled back
    tail(env) {
      let cy = 3 + 2;                                           // LDA $CC, BNE
      if (!env.rd(0xCC)) throw new Error('the cursor blinks ($CC = 0): not ported');
      cy += 1 + 3 + 2 + 2;                                      // BNE taken, LDA $01, AND #$10, BEQ
      if (env.rd(0x01) & 0x10) {                                // no tape button down: the motor off
        cy += 2 + 3 + 3 + 2 + 3; env.wr(0xC0, 0);
        const v = env.rd(0x01) | 0x20;
        cy += 3; env.wr(0x01, v);
      } else {
        cy += 1 + 3 + 2;
        if (env.rd(0xC0)) cy += 1;
        else { cy += 3 + 2 + 3; env.wr(0x01, env.rd(0x01) & 0x1F); }
      }
      cy += 6 + kernal.scnkey(env);                             // JSR $EA87
      env.rd(0xDC0D); cy += 4;                                  // LDA $DC0D
      return cy + 22;                                           // PLA TAY PLA TAX PLA RTI
    },
    // SCNKEY ($EA87 to its RTS): every row of the keyboard read with the joystick in port 1 pulling
    // its columns low in each, the shift keys gathered in $028D, the last other key down in $CB,
    // its table picked by $028D (KEYLOG, $EB48, through the vector at $028F), and the key in $C5,
    // the keyboard buffer and the repeat as the ROM keeps them
    scnkey(env) {
      let cy = 2 + 4 + 2 + 3;
      env.wr(0x028D, 0); env.wr(0xCB, 0x40);
      cy += 4; env.wr(0xDC00, 0);
      let x = env.rd(0xDC01); cy += 4 + 2 + 2;                  // LDX $DC01, CPX #$FF, BEQ
      if (x === 0xFF) { cy += 1 + 4; return cy + kernal.put(env, x); }   // BEQ $EAFB, BEQ $EB26
      let y = 0;
      cy += 2 + 2 + 3 + 2 + 3 + 2 + 4;                          // TAY, $F5/$F6 = $EB81, $DC00 = $FE
      env.wr(0xF5, 0x81); env.wr(0xF6, 0xEB);
      let mask = 0xFE; env.wr(0xDC00, mask);
      rows: for (;;) {
        cy += 2 + 3;                                            // LDX #8, PHA
        let a;
        for (let n = 0; ; n++) {
          a = env.rd(0xDC01); const b = env.rd(0xDC01); cy += 8;
          if (a === b) { cy += 2; break; }
          cy += 3;
          if (n > 1000) throw new Error('the keyboard row never read the same twice');
        }
        for (let col = 8; ;) {
          const bit = a & 1; a >>= 1; cy += 2;                  // LSR
          if (bit) cy += 3;                                     // BCS: no key here
          else {
            cy += 2 + 3;                                        // PHA
            const k = decode(env, y).v; cy += 5 + 2;            // LDA ($F5),Y, CMP #5
            if (k >= 5) { cy += 3 + 3; env.wr(0xCB, y); }
            else {
              cy += 2 + 2;
              if (k === 3) { cy += 3 + 3; env.wr(0xCB, y); }
              else { cy += 2 + 4 + 4 + 3; env.wr(0x028D, k | env.rd(0x028D)); }
            }
            cy += 4;                                            // PLA
          }
          y++; cy += 2 + 2;                                     // INY, CPY #$41
          if (y >= 0x41) { cy += 3; break rows; }
          cy += 2 + 2;                                          // BCS, DEX
          if (--col) { cy += 3; continue; }
          cy += 2 + 2 + 4 + 2 + 4 + 3;                          // BNE, SEC, PLA, ROL, STA $DC00, BNE
          mask = ((mask << 1) | 1) & 255; env.wr(0xDC00, mask);
          continue rows;
        }
      }
      cy += 4 + 5;                                              // PLA, JMP ($028F)
      if ((env.rd(0x028F) | env.rd(0x0290) << 8) !== 0xEB48) throw new Error('KEYLOG is not $EB48: not ported');
      const fl = env.rd(0x028D); cy += 4 + 2 + 2;               // LDA $028D, CMP #3, BNE
      if (fl === 3) {
        cy += 4 + 2;                                            // CMP $028E, BEQ
        if (env.rd(0x028E) === 3) return cy + 1 + kernal.done(env);
        cy += 4 + 2;                                            // LDA $0291, BMI
        if (env.rd(0x0291) & 0x80) cy += 1;
        else { cy += 4 + 2 + 4 + 3; env.wr(0xD018, env.rd(0xD018) ^ 2); }
      } else {
        cy += 1 + 2 + 2 + 2;                                    // BNE taken, ASL, CMP #8, BCC
        let i = (fl << 1) & 255;
        if (i < 8) cy += 1; else { cy += 2; i = 6; }
        cy += 2 + 4 + 3 + 4 + 3;
        env.wr(0xF5, TABLES[i] & 255); env.wr(0xF6, TABLES[i] >> 8);
      }
      cy += 3;                                                  // JMP $EAE0
      y = env.rd(0xCB); cy += 3;
      const d = decode(env, y); x = d.v; cy += 5 + (d.cross ? 1 : 0) + 2 + 3 + 2;   // LDA ($F5),Y, TAX, CPY $C5, BEQ
      if (y !== env.rd(0xC5)) { cy += 2 + 4 + 2 + 2; env.wr(0x028C, 0x10); return cy + kernal.put(env, x); }
      cy += 1;
      const a = x & 0x7F, r = env.rd(0x028A); cy += 2 + 4 + 2;  // AND #$7F, BIT $028A, BMI
      if (r & 0x80) return cy + 2 + kernal.repeat(env, x);
      cy += 2;                                                  // BVS
      if (r & 0x40) return cy + 2 + kernal.done(env);
      cy += 2 + 2;                                              // CMP #$7F, BEQ
      if (a === 0x7F) return cy + 2 + kernal.put(env, x);
      for (const c of [0x14, 0x20, 0x1D]) {
        cy += 2 + 2;
        if (a === c) return cy + 1 + kernal.repeat(env, x);
      }
      cy += 2 + 2;                                              // CMP #$11, BNE
      if (a !== 0x11) return cy + 1 + kernal.done(env);
      return cy + kernal.repeat(env, x);
    },
    // $EB0D: a key held that repeats, after its delay ($028C) and then every fourth scan ($028B),
    // while the buffer is empty
    repeat(env, x) {
      let cy = 4 + 2;                                           // LDY $028C, BEQ
      const d = env.rd(0x028C);
      if (d) {
        cy += 6 + 2; env.wr(0x028C, (d - 1) & 255);
        if ((d - 1) & 255) return cy + 1 + kernal.done(env);
      } else cy += 1;
      cy += 6 + 2;                                              // DEC $028B, BNE
      const r = (env.rd(0x028B) - 1) & 255; env.wr(0x028B, r);
      if (r) return cy + 1 + kernal.done(env);
      cy += 2 + 4 + 3 + 2 + 2;                                  // LDY #4, STY $028B, LDY $C6, DEY, BPL
      env.wr(0x028B, 4);
      if (!(((env.rd(0xC6) - 1) & 255) & 0x80)) return cy + 1 + kernal.done(env);
      return cy + kernal.put(env, x);
    },
    // $EB26: the key taken: $C5 and $028E set, and its code (X) put in the keyboard buffer when
    // it has one and the buffer has room
    put(env, x) {
      let cy = 3 + 3 + 4 + 4 + 2 + 2;                           // LDY $CB, STY $C5, LDY $028D, STY $028E, CPX #$FF, BEQ
      env.wr(0xC5, env.rd(0xCB));
      env.wr(0x028E, env.rd(0x028D));
      if (x === 0xFF) return cy + 1 + kernal.done(env);
      cy += 2 + 3 + 4 + 2;                                      // TXA, LDX $C6, CPX $0289, BCS
      const n = env.rd(0xC6);
      if (n >= env.rd(0x0289)) return cy + 1 + kernal.done(env);
      cy += 5 + 2 + 3;
      env.wr(0x0277 + n, x); env.wr(0xC6, (n + 1) & 255);
      return cy + kernal.done(env);
    },
    // $EB42: row 7 selected again, and RTS
    done(env) { env.wr(0xDC00, 0x7F); return 2 + 4 + 6; },
  };

  // The game's variables, by the listing's names
  const V = {
    cell_column: 0x02, cell_row: 0x03, cell_char: 0x04, cell_colour: 0x05, chip_pointer: 0x06, scratch: 0x07,
    row_pointer: 0x08, row_pointer_hi: 0x09, mountain_start: 0x10, ship_facing: 0x11, place_timer: 0x13,
    ship_speed: 0x14, scroll_delay: 0x15, ship_shape: 0x16, scroll_countdown: 0x17, ship_x: 0x18, ship_y: 0x19,
    stick_bits: 0x1A, thrust_bit: 0x1B, turn_state: 0x1C, pass_step: 0x1D, steer_countdown: 0x1E,
    engine_control: 0x1F, box_x: 0x20, count_21: 0x21, warp_tick: 0x22, camel_on_screen: 0x23,
    warp_step_count: 0x24, warp_step_reload: 0x25, landscape_divider: 0x26, unread_27: 0x27,
    march_countdown: 0x28, march_delay: 0x2B, saved_index: 0x2C, walk_step: 0x2D, march_counter: 0x2E,
    scanner_march_count: 0x2F, fire_latch: 0x30, bullet_direction: 0x31, bullet_x: 0x32, bullet_y: 0x33,
    bullet_cycle: 0x34, bullet_pitch: 0x36, head_shape: 0x38, destroy_countdown: 0x3A, world_step: 0x3C,
    world_page: 0x3D, march_step: 0x3E, march_page: 0x3F, search_page: 0x40, search_step: 0x41, camel_x: 0x42,
    search_divider: 0x43, debris_y: 0x44, irq_divider: 0x45, dying_camel: 0x46, star_index: 0x47,
    twinkle_countdown: 0x48, bolt_pitch: 0x51, homing_reload: 0x52, old_bolt_53: 0x53, old_bolt_54: 0x54,
    bolt_state: 0x55, bolt_x: 0x56, bolt_shape: 0x57, nasty_reload: 0x58, bolt_direction: 0x59,
    old_bolt_timer_count: 0x5A, nasty_countdown: 0x5B, footstep_block: 0x5C, bolt_countdown: 0x5D,
    bolt_delay: 0x5E, homing_countdown: 0x5F, hit_distance: 0x60, ship_shields: 0x61, flash_count: 0x62,
    score_flash_step: 0x63, score_pointer: 0x64, score_pointer_hi: 0x65, score_colour_pointer: 0x66,
    score_colour_pointer_hi: 0x67, bonus_hundreds: 0x68, camels_left: 0x69, rocket_delay: 0x6A,
    lives_player_1: 0x6C, lives_player_2: 0x6D, player_in_play: 0x6E, sector_number: 0x6F,
    count_lives_flag: 0x70, collision_sample: 0x95, jiffy_clock_lo: 0xA2, last_key: 0xC5,
    collisions_option: 0xFD, sample_countdown: 0xFE, unread_ff: 0xFF, shift_flags: 0x028D,
    irq_vector: 0x0314, row_addr_lo: 0x0340, row_addr_hi: 0x0360,
    f_03FF: 0x03FF, f_0412: 0x0412, f_0462: 0x0462, bonus_digits: 0x0463, f_049F: 0x049F, f_04AB: 0x04AB,
    f_04B8: 0x04B8, scanner_end_cell: 0x04C6, f_04F0: 0x04F0, f_0549: 0x0549, f_05B7: 0x05B7, f_05DF: 0x05DF,
    f_0607: 0x0607, f_062F: 0x062F, f_065C: 0x065C, f_06AC: 0x06AC, f_06FC: 0x06FC, players_digit: 0x0706,
    start_sector_tens: 0x071B, start_sector_units: 0x071C, f_074C: 0x074C, collisions_text: 0x0767,
    f_0797: 0x0797, f_079C: 0x079C, p1_jets_digit: 0x079D, sector_tens: 0x07AF, sector_units: 0x07B0,
    p2_jets_digit: 0x07BF, f_07C2: 0x07C2, f_07C5: 0x07C5, sprite_pointers: 0x07F8,
    panel_text_base: 0x1064, high_score_text: 0x1077, mountain_row_1: 0x21FF, mountain_row_2: 0x2227,
    mountain_row_3: 0x224F, mountain_row_4: 0x2277, scroll_delays: 0x22A8, camel_colours_base: 0x22C7,
    camel_columns: 0x22D7, camel_hits: 0x22DF, shield_levels: 0x22E7, star_columns_base: 0x22FF,
    star_columns: 0x2300, star_rows_base: 0x230F, star_rows: 0x2310, head_shapes_base: 0x231F,
    start_columns: 0x2417, start_hits: 0x241F, start_shields: 0x2427, shield_colours: 0x242F,
    score_colours_base: 0x245D, hyperdrive_text_base: 0x2579, rocket_shapes_base: 0x278D,
    turn_text_base: 0x2926, bottom_row_base: 0x29EE, march_delays: 0x2A50, bolt_delays: 0x2A70,
    homing_delays: 0x2A90, rocket_delays: 0x2AB0, nasty_counts: 0x2AD0, title_credit_base: 0x2B6F,
    title_options_base: 0x2C2F, title_name_base: 0x2C4F, title_collisions_base: 0x2C6F,
    title_creator_base: 0x2C8F, title_fire_base: 0x2CAF, penetrated_text_base: 0x2E5E,
    player_1_store: 0x38C0, p1_store_march_step: 0x38F1, p1_store_march_page: 0x38F2,
    p1_store_sector: 0x38F3, p1_store_camels_left: 0x38F4,
  };

  // Every place the port yields as a checkpoint: each call of the main loop's body; the instruction
  // after each read the port takes from the game (H.live: the sprite collisions at $25CC and $2DD1,
  // the raster at $2647, $26AA and $2743); the last instruction before each loop that waits for a
  // key, the title's JMP at $2C2B and the pause's STA at $2EA6, once on the way in; and each step
  // of the debris after the ship's destruction, whose places read the interrupt's counter at $45
  // three times a step.
  const CHECKPOINTS = [
    0x1500, 0x1503, 0x1506, 0x1509, 0x150C, 0x150F, 0x1512, 0x1515, 0x1518, 0x151B, 0x151E, 0x1521,
    0x1524, 0x1527, 0x152A, 0x152D, 0x1530,
    0x25CF, 0x2DD4, 0x264A, 0x26AD, 0x2746,
    0x2C2B, 0x2EA6,
    0x1E2D,
  ];
  function makePort(M, groups) {
    const P = { M, io: {}, irqs: {}, checkpoints: new Set(CHECKPOINTS), waits: [], waited: 0, c: 0 };
    // memory and the chips at their addresses, as the game's LDA and STA reach them (the KERNAL
    // banked in, so $D000-$DFFF is the chips)
    const rd = (a) => {
      a &= 0xFFFF;
      if (a < 0xD000 || a >= 0xE000) return a === 1 ? M[1] | 0x10 : M[a];   // $01: the tape's sense line up
      if (a < 0xD400) return P.io.vicRead(a & 0x3F);
      if (a < 0xD800) return P.io.sidRead(a & 0x1F);
      if (a < 0xDC00) return P.io.colourRead(a - 0xD800) | 0xF0;
      return P.io.read(a);
    };
    const wr = (a, v) => {
      a &= 0xFFFF; v &= 255;
      if (a < 0xD000 || a >= 0xE000) { M[a] = v; return; }
      if (a < 0xD400) P.io.vicWrite(a & 0x3F, v);
      else if (a < 0xD800) P.io.sidWrite(a & 0x1F, v);
      else if (a < 0xDC00) P.io.colourWrite(a - 0xD800, v);
      else P.io.write(a, v);
    };
    const env = { rd, wr };
    const K = {
      udtim: () => kernal.udtim(env),
      tail: () => kernal.tail(env),
    };
    const H = {
      rd, wr,
      // a byte the interrupt writes too, written by the main program (store) or read by it (ib)
      store: (a, v) => { if (P.io.store) P.io.store(a, v & 255); else M[a] = v & 255; },
      ib: (a) => (P.io.irqByte ? P.io.irqByte(a) : M[a]) & 255,
      // a read the port takes from the game (the lockstep) or its own chips (the page)
      live: function* (cp, chip) { yield { cp: H.cp(cp) }; return P.io.live(chip) & 255; },
      // leave from deep inside routines to the place at a (the game's TXS and JMP, or a JMP that
      // leaves its stack behind)
      jump: (a) => { throw { amcJump: a }; },
      cp: (a) => { if (!P.checkpoints.has(a)) throw new Error('$' + a.toString(16).toUpperCase() + ' is not in CHECKPOINTS'); return a; },
      // a delay of the game's: n cycles named for the page's clock (P.clocked); in the lockstep the
      // game runs only to checkpoints and the cycles are added up in P.waited, for test_play.js's costs
      wait: function* (n) { if (P.clocked) yield { cycles: n }; else P.waited += n; },
      // the carry's instructions: each sets P.c as the 6502 does and returns the result
      adc: (a, b) => { const r = a + b + P.c; P.c = r > 255 ? 1 : 0; return r & 255; },
      sbc: (a, b) => { const r = a - b - (1 - P.c); P.c = r >= 0 ? 1 : 0; return r & 255; },
      cmp: (a, b) => { P.c = a >= b ? 1 : 0; return (a - b) & 255; },
      asl: (a) => { P.c = (a >> 7) & 1; return (a << 1) & 255; },
      lsr: (a) => { P.c = a & 1; return a >> 1; },
      ror: (a) => { const r = (a >> 1) | (P.c << 7); P.c = a & 1; return r; },
      rol: (a) => { const r = ((a << 1) | P.c) & 255; P.c = (a >> 7) & 1; return r; },
    };
    P.H = H; P.K = K; P.V = V;
    for (const g of groups) g(P, H, K, V);
    // The program: from $1000, the title page and the game, and from wherever a throw names
    P.program = function* () {
      let at = 0x1000;
      for (;;) {
        const s = P.places[at];
        if (!s) throw new Error('not ported: the place at $' + at.toString(16).toUpperCase());
        try { yield* s(); throw new Error('the place at $' + at.toString(16).toUpperCase() + ' returned'); }
        catch (e) { if (e && e.amcJump !== undefined) at = e.amcJump; else throw e; }
      }
    };
    return P;
  }
  const AmcCore = { makePort, kernal, CHECKPOINTS, V, DECODE };
  if (typeof module !== 'undefined') module.exports = AmcCore;
  root.AmcCore = AmcCore;
})(typeof globalThis !== 'undefined' ? globalThis : this);
