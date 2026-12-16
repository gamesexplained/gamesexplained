// The game's start, the title and its attract mode, a game's start and the level's set-up: the
// parts the program jumps between (P.main), the title's raster interrupt (title_interrupt) and the
// routines that build the scene (reset_scene, draw_landscape, set_level and its set_* routines).
(function (root) {
'use strict';
const G = root.PPGroups = root.PPGroups || {};
G.title = function (P) {
  const M = P.M;
  const io = P.io;
  const vic = (r, v) => io.vicWrite(r, v & 255);
  const vr = r => io.vicRead(r);
  const sid = (r, v) => io.sidWrite(r, v & 255);

  // The places the program yields at, beyond the main loop's: each part that writes the chip's
  // registers an interrupt writes too starts at one, so the interrupts the game took before it
  // run in the port before its writes
  // The parts that set another interrupt going (attract_mode, start_game, game_over,
  // reset_to_title, title_vector) start at a checkpoint, so that an interrupt of the one before,
  // taken ahead of their writes to the chips, is run ahead of them in the port too
  P.CHECKPOINTS.push(0x5F60, 0x6029, 0x609D, 0x60B5, 0x621F, 0xCD70, 0xCEC1);

  // A busy loop of INY/BNE inside INX/BNE, from X and Y (0 is 256), with its LDX: the cycles it takes
  P.loopXY = (x0, y0) => { const nx = (256 - x0) || 256, ny = (256 - y0) || 256; return 2 + nx * (5 * ny + 6) - 1; };

  // The program's parts, by the address each starts at; each returns the address it jumps to.
  // An NMI (the RESTORE key, on_restore) takes the program to reset_to_title from wherever it is:
  // its handler sets P.takeover, and the part running is left at its next yield.
  P.takeover = null;
  P.PARTS = {
    0x6499: () => P.entry(),
    0x5E58: () => P.game_start(),
    0x5F2D: () => P.title_screen(),
    0x5F5A: () => P.show_title(),
    0x5F60: function* () { yield { cp: 0x5F60 }; return P.title_vector(); },
    0x6007: () => P.title_loop(),
    0x6029: function* () { return yield* P.title_loop_pass(); },
    0x609D: function* () { yield { cp: 0x609D }; return yield* P.attract_mode(); },
    0x60E9: () => P.attract_end(),
    0x621F: function* () { yield { cp: 0x621F }; return P.start_game(); },
    0x62AE: () => P.start_level(),
    0x62B5: () => P.next_level(),
    0xC000: function* () { return yield* P.main_loop(); },
    0xCD70: function* () { yield { cp: 0xCD70 }; return yield* P.game_over(); },
    0xCEC1: function* () { yield { cp: 0xCEC1 }; return P.reset_to_title(); },
  };
  P.main = function* (o = {}) {
    let at = o.at || 0x6499;
    for (;;) {
      const f = P.PARTS[at];
      if (!f) throw new Error('Potty Pigeon: no part at $' + at.toString(16));
      const g = f();
      if (!g || typeof g.next !== 'function') { at = g; continue; }
      // run the part, passing its yields on, until it ends or an NMI takes the program away
      let r = g.next();
      while (!r.done) {
        yield r.value;
        if (P.takeover !== null) break;
        r = g.next();
      }
      if (P.takeover !== null) { at = P.takeover; P.takeover = null; continue; }
      at = r.value;
    }
  };

  // entry ($6499), the program's SYS target: the cartridge vector at $8000 set to reset_trap
  // ($64B3), and a loop meant to copy the CBM80 signature from the KERNAL ($FD10) to $8004 that
  // only reads it (two LDAs, no STA), so the trap is never armed
  P.entry = function () {
    M[0x8000] = 0xB3; M[0x8001] = 0x64;
    return 0x5E58;
  };
  // game_start ($5E58): the border dark grey and the screen cleared by the KERNAL (CHR$(147))
  P.game_start = function () {
    vic(0x20, 0x0B);
    root.PPPort.clearScreen({ M, colourWrite: (i, v) => io.colourWrite(i, v) });
    return 0x5F2D;
  };
  // title_screen ($5F2D): the panel, the level and the flags cleared
  P.title_screen = function () {
    P.draw_panel();
    M[0x562C] = 0; M[0x5640] = 0; M[0x5652] = 0;
    return 0x5F5A;
  };
  P.draw_panel = function () { P.draw_panel_top(); P.set_level(); };
  // draw_panel_top ($5E65) and draw_time_bar ($5EC9): 40 characters and their colours each
  P.draw_panel_top = function () {
    for (let x = 0; x < 0x28; x++) { M[0x0400 + x] = M[0x5E79 + x]; io.colourWrite(x, M[0x5EA1 + x]); }
  };
  P.draw_time_bar = function () {
    for (let x = 0; x < 0x28; x++) { M[0x0428 + x] = M[0x5EDD + x]; io.colourWrite(0x28 + x, M[0x5F05 + x]); }
  };
  // set_level ($5F41): the time bar full and everything the level starts with
  P.set_level = function () {
    P.draw_time_bar();
    P.set_rival_speed();
    P.set_car_speeds();
    P.set_scenery_sprites();
    P.set_sky_pairs();
    P.set_birds();
    P.set_walker();
    P.set_cat();
  };
  // show_title ($5F5A): the title's figure on the landscape and the play interrupt started
  P.show_title = function () {
    P.title_figure();
    P.start_play_interrupt();
    return 0x5F60;
  };
  // j_5F60: title_setup, the interrupt vector to title_interrupt, and on to the title's loop. The
  // checkpoint there keeps any play interrupt taken before title_setup's SEI ahead of what it writes
  P.title_vector = function () {
    const a = P.title_setup().a;
    M[0x0314] = a; M[0x0315] = 0x5F;
    P.cli();
    return 0x6007;
  };
  // title_setup ($61EB)
  P.title_setup = function () {
    P.draw_press_space();
    P.place_title_letters();
    vic(0x1D, 0); vic(0x17, 0);
    return { a: 0x6F };
  };
  // draw_press_space ($6132)
  P.draw_press_space = function () {
    P.sei();
    for (let x = 0; x < 0x14; x++) { M[0x04D2 + x] = M[0x6148 + x]; io.colourWrite(0xD2 + x, 1); }
  };
  // place_title_letters ($6162): sprites 2-7 spell the title, 24 pixels apart, each 8 lines lower
  P.place_title_letters = function () {
    for (let x = 0; x < 6; x++) M[0x615C + x] = 0;
    for (let x = 0, a = 0x55; x < 0x0C; x += 2, a = (a + 0x18) & 255) { vic(0x04 + x, a); vic(0x05 + x, (x << 2) + 0x60); }
    for (let x = 0; x < 6; x++) M[0x07FA + x] = 0xBF + x;
    for (let x = 0; x < 6; x++) vic(0x29 + x, 3);
  };
  // title_figure ($6985): the scene, and 24 characters of the title's picture in four rows
  P.title_figure = function () {
    P.reset_scene();
    let x = 0xD0;
    for (const a of [0x0678, 0x0679, 0x067A, 0x067B, 0x06A0, 0x06A1, 0x06A2, 0x06A3, 0x06C8, 0x06C9, 0x06CA, 0x06CB,
      0x06EE, 0x06EF, 0x06F0, 0x06F1, 0x06F2, 0x06F3, 0x0716, 0x0717, 0x0718, 0x0719, 0x071A, 0x071B]) M[a] = x++;
  };
  // start_play_interrupt ($1B58): the CIA's timer stopped, the screen on, raster and
  // sprite-to-sprite interrupts on at line 0, the vector to irq_play, then set_restore_vector
  P.start_play_interrupt = function () {
    io.ciaWrite(0x0E, 0);
    vic(0x11, 0x1B);
    vic(0x1A, 0x05);
    vic(0x19, 0x05);
    vic(0x12, 0);
    P.sei();
    M[0x0314] = 0x00; M[0x0315] = 0x10;
    P.set_restore_vector();
  };
  // set_restore_vector ($1379): the NMI vector to on_restore ($1385)
  P.set_restore_vector = function () {
    M[0x0318] = 0x85; M[0x0319] = 0x13;
    P.cli();
  };
  // on_restore ($1385) through restore_to_title ($6305): the RESTORE key's NMI empties the stack,
  // banks BASIC in and goes to reset_to_title
  P.on_restore = function () {
    M[0x01] = 0x37;
    P.takeover = 0xCEC1;
  };

  // title_loop ($6007)
  P.title_loop = function () {
    P.start_title_tune();
    vic(0x10, 0);
    vic(0x03, 0xAA);
    M[0x07F9] = 0xF7;
    vic(0x25, 0x07);
    vic(0x1B, 0x02);
    return 0x6029;
  };
  // title_loop_pass ($6029): a pause of about three frames, the pigeon's wing beat, the sun
  // (sprite 1) up and to the left, the keys, the tune; when the tune ends, the attract mode
  P.title_loop_pass = function* () {
    for (;;) {
      yield { cp: 0x6029 };
      yield { cycles: P.loopXY(0xAA, 0x82) };
      vic(0x03, vr(0x03) - 1);
      vic(0x02, vr(0x02) - 1);
      vic(0x02, vr(0x02) - 1);
      M[0x07F8] = (M[0x07F8] - 1) & 255;
      if (M[0x07F8] < 0x80) M[0x07F8] = 0x85;
      if (vr(0x02) < 0x14) { vic(0x02, 0xFF); vic(0x03, 0xAA); }
      const k = P.check_title_keys();
      if (k !== null) return k;
      if (M[0xDC] >= 0xBA && M[0xDD] >= 0x8C) return 0x609D;
    }
  };
  // start_title_tune ($606E): the title tune's three voices from $8900, $8900 and $8CBD
  P.start_title_tune = function () {
    M[0xDC] = 0; M[0xDE] = 0;
    M[0x5647] = 1; M[0x5648] = 1; M[0x5649] = 1;
    M[0xDD] = 0x89; M[0xDF] = 0x89;
    M[0xE0] = 0xBD; M[0xE1] = 0x8C;
    sid(0x03, 0x05);
    sid(0x11, 0x0B);
    vic(0x02, 0xFF);
  };
  // check_title_keys ($61FC) through choose_level ($64E6): keys 1 to 9 start at levels 1 to 9
  // (the table's tenth entry needs seven keys at once); then check_start ($6201): SPACE (or any
  // key in column 4 with row 1 left out) or fire starts at level 0; else bounce_letters. Returns
  // where the program jumps, or null to go on with the title.
  P.check_title_keys = function () {
    for (let x = 0, y = 0; x < 0x14; x += 2, y++) {
      io.ciaWrite(0, M[0x64CB + x]);
      if (io.ciaRead(1) === M[0x64CC + x]) { M[0x562C] = (y + 1) & 255; return 0x621F; }
    }
    io.ciaWrite(0, 0x02);
    return P.check_start();
  };
  P.check_start = function () {
    if (!(io.ciaRead(1) & 0x10)) return P.start_play();
    io.ciaWrite(0, 0xFF);
    if (!(io.ciaRead(0) & 0x10)) return P.start_play();
    P.bounce_letters();
    return null;
  };
  P.start_play = function () { M[0x562C] = 0; return 0x621F; };
  // bounce_letters ($61A8): each letter goes up to line $50 and down to $70, and left a pixel,
  // coming back on at the right ($FF) past $50; then the tune's step
  P.bounce_letters = function () {
    for (let x = 0, y = 0; y < 6; x += 2, y++) {
      let fallTo = false;
      if (!M[0x615C + y]) {
        vic(0x05 + x, vr(0x05 + x) - 1);
        if (vr(0x05 + x) < 0x50) { P.flip_letter({ y }); fallTo = true; }
      } else fallTo = true;
      if (fallTo) {
        vic(0x05 + x, vr(0x05 + x) + 1);
        if (vr(0x05 + x) >= 0x70) P.flip_letter({ y });
      }
      vic(0x04 + x, vr(0x04 + x) - 1);
      if (vr(0x04 + x) < 0x50) vic(0x04 + x, 0xFF);
    }
    P.play_tune_step();
  };
  P.flip_letter = function (r) { M[0x615C + r.y] = (M[0x615C + r.y] + 1) & 1; };

  // attract_mode ($609D): level 0 played by itself under the play interrupt while the title tune
  // plays again, the level going up one every 95 passes of about two frames each; SPACE or fire
  // starts a game; the tune's end goes back to the title
  P.attract_mode = function* () {
    M[0x562C] = 0;
    P.set_level();
    P.start_play_interrupt();
    P.start_title_tune();
    vic(0x15, 0xFE);
    M[0x564E] = 0;
    for (;;) {
      yield { cp: 0x60B5 };
      M[0x564E] = (M[0x564E] + 1) & 255;
      if (M[0x564E] === 0x5F) P.next_attract_level();
      yield { cycles: P.loopXY(0xBE, 0x82) };
      const k = P.clear_ground_row();
      if (k !== null) return k;
      if (M[0xDC] >= 0xBA && M[0xDD] >= 0x8C) return 0x60E9;
    }
  };
  // next_attract_level ($60DE) through attract_level ($64C2)
  P.next_attract_level = function () {
    M[0x564E] = 0;
    M[0x562C] = (M[0x562C] + 1) & 255;
    P.reset_scene();
    P.set_level();
    P.cli();
  };
  // clear_ground_row ($6485): the ground row cleared to $69 in dark grey, then
  // attract_check_keys ($623A): SPACE or fire start a game, else show_level_text
  P.clear_ground_row = function () {
    for (let x = 0; x < 0x28; x++) { M[0x0748 + x] = 0x69; io.colourWrite(0x348 + x, 0x0B); }
    io.ciaWrite(0, 0x02);
    if (!(io.ciaRead(1) & 0x10)) return P.start_play();
    io.ciaWrite(0, 0xFF);
    if (!(io.ciaRead(0) & 0x10)) return P.start_play();
    P.show_level_text();
    return null;
  };
  // show_level_text ($60F1): LEVEL and its digit, then the tune's step
  P.show_level_text = function () {
    M[0x0489] = 0x0C; M[0x048D] = 0x0C;
    M[0x048A] = 0x05; M[0x048C] = 0x05;
    M[0x048B] = 0x16;
    M[0x048F] = (M[0x562C] + 0x30) & 255;
    for (let x = 0; x < 0x0A; x++) io.colourWrite(0x86 + x, 1);
    io.colourWrite(0x8F, 0x0B);
    P.play_tune_step();
  };
  // attract_end ($60E9) and clear_level_text ($6123)
  P.attract_end = function () {
    vic(0x15, 0xFF);
    for (let x = 0; x < 8; x++) M[0x0489 + x] = 0x20;
    return 0x5F60;
  };

  // j_621F: a game's start: the high score kept, the panel's lower rows cleared, the scene and
  // the level, the play interrupt, two lives, BASIC banked out
  P.start_game = function () {
    P.keep_high_score();
    for (let x = 0; x < 0xDC; x++) M[0x0478 + x] = 0x20;
    P.reset_scene();
    P.set_level();
    P.start_play_interrupt();
    M[0x0415] = 0x32;
    M[0x01] = (M[0x01] - 1) & 255;
    return 0x62AE;
  };
  // keep_high_score ($62CE): the score over the high score when it is higher, digit by digit;
  // then the score set to 000000
  P.keep_high_score = function () {
    let higher = false;
    for (let x = 0; x < 6; x++) {
      const s = M[0x0407 + x], h = M[0x0421 + x];
      if (s === h) continue;
      higher = s > h;
      break;
    }
    if (higher) for (let x = 0; x < 6; x++) M[0x0421 + x] = M[0x0407 + x];
    for (let x = 0; x < 6; x++) M[0x0407 + x] = 0x30;
    P.sei();
  };
  // start_level ($62AE): the time bar full, then the main loop
  P.start_level = function () { P.draw_time_bar(); return 0xC000; };
  // next_level ($62B5)
  P.next_level = function () {
    P.reset_scene();
    P.set_level();
    P.cli();
    return 0xC000;
  };
  // reset_to_title ($CEC1) and back_to_title ($62BF)
  P.reset_to_title = function () {
    M[0x17BF] = 0; M[0x17BB] = 0;
    M[0x07F8] = 0x80;
    vic(0x27, 0x07);
    P.sei();
    for (let x = 0; x < 0xA0; x++) M[0x0478 + x] = 0x20;
    return 0x5F5A;
  };

  // The title's interrupt (title_interrupt, $5F6F): six bands a frame, at lines 0, $50, $78, $96,
  // $AA and $B4, which colour the background in stripes (black, dark grey, grey, light grey,
  // white, black); the top one also scrolls the credits along the bottom row
  P.title_interrupt = function () {
    M[0x0FFF] = (M[0x0FFF] + 1) & 255;
    const b = M[0x0FFF];
    const band = (bg, line) => { vic(0x21, bg); vic(0x12, line); vic(0x19, 1); };
    if (b === 0) {
      vic(0x16, 0x18);
      vic(0x20, 0);
      vic(0x12, 0x50);
      vic(0x19, 1);
      vic(0x21, 0);
      P.scroll_credits();
    } else if (b === 1) {
      vic(0x21, 0x0B); vic(0x12, 0x78); vic(0x19, 1); vic(0x16, 0x10);
    } else if (b === 2) band(0x0C, 0x96);
    else if (b === 3) band(0x0F, 0xAA);
    else if (b === 4) band(0x01, 0xB4);
    else {
      vic(0x21, 0); vic(0x12, 0); vic(0x19, 1);
      M[0x0FFF] = 0xFF;
    }
  };
  // scroll_credits ($6348): a character every ninth frame
  P.scroll_credits = function () {
    let x = (M[0x6347] + 1) & 255;
    M[0x6347] = x;
    if (x >= 9) { P.draw_credits(); x = 0; }
    M[0x6347] = x;
  };
  // draw_credits ($635E): 39 characters of the 256 at $6378 from scroll_position, in cyan
  P.draw_credits = function () {
    const p = M[0x635D] = (M[0x635D] + 1) & 255;
    for (let x = 0; x < 0x27; x++) { M[0x0748 + x] = M[0x6378 + ((p + x) & 255)]; io.colourWrite(0x348 + x, 3); }
  };

  // reset_scene ($586F): a level's scene: the pigeon in the middle, the colours, the twig row
  // ($A000-$A1FF, twelve twigs), the map's window at its start, colour RAM, the sprites on, the
  // landscape drawn, the bottom rows
  P.reset_scene = function () {
    vic(0x22, 0);
    for (const a of [0x17BB, 0x17BC, 0x17BD, 0x17BE, 0x17D0, 0x17C7, 0x5624, 0x17CF]) M[a] = 0;
    M[0x17C8] = 3;
    vic(0x20, 6);
    vic(0x27, 7);
    vic(0x23, 0x0E);
    sid(0x18, 0x0F);
    M[0x17B9] = 0x10;
    vic(0x18, 0x12);
    vic(0x16, 0x18);
    M[0x40BB] = 0x46; M[0x40C9] = 0x47;
    vic(0x01, 0x8C);
    vic(0x00, 0xAC);
    M[0x17A5] = 0xD2;
    M[0x17B9] = 0xE9;
    vic(0x1C, 0xFE);
    for (let a = 0xA000; a < 0xA200; a++) M[a] = 0x69;
    for (let page = 0xA000, y = 0x28; page < 0xA200; page += 0x100) {
      do {
        M[page + y] = 0x71;
        y = (y + 1) & 255;
        M[page + y] = 0x72;
        y = (y + 0x27) & 255;
      } while (y >= 0x1E);
    }
    M[0xFA] = 0x00; M[0xFB] = 0xA2;
    M[0x0341] = 0x1C; M[0x0342] = 0x40; M[0x0343] = 0x30; M[0x0344] = 0x42;
    for (let y = 0; y < 0x8C; y++) for (const o of [0xF0, 0x17C, 0x208, 0x294]) io.colourWrite(o + y, 0x0D);
    for (let y = 0; y < 0xC8; y++) io.colourWrite(0x320 + y, 0x0B);
    M[0x07F8] = 0x82;
    vic(0x15, 0xFF);
    vic(0x1C, 0xFF);
    P.draw_landscape();
    M[0x17BF] = 0;
    for (let x = 0; x < 0xC8; x++) M[0x0720 + x] = M[0x3E80 + x];
  };
  // draw_landscape ($1B7D): 39 columns of 14 characters from the map's left edge, down from $04F0
  P.draw_landscape = function () {
    let src = M[0x0341] | M[0x0342] << 8, cell = 0;
    M[0xFC] = 0xF0; M[0xFD] = 0x04;
    for (let y = 0; y < 0x27; y++) {
      cell = 0x04F0;
      for (let x = 0; x < 0x0E; x++) {
        M[0x0340] = M[src];
        M[(cell + y) & 0xFFFF] = M[0x0340];
        src = (src + 1) & 0xFFFF;
        cell += 0x28;
      }
    }
    M[0xFA] = src & 255; M[0xFB] = src >> 8;
    M[0xFE] = cell & 255; M[0xFF] = cell >> 8;
  };

  // The level's set-up, from set_level
  // set_rival_speed ($5976): the rival's speed caps, level + 1 up to 9, written into steer_rival
  P.set_rival_speed = function () {
    const a = P.level_plus_one().a;
    M[0x1D82] = a; M[0x1D9E] = a;
    M[0x17C9] = 1;
    M[0x1789] = 0; M[0x178A] = 0; M[0x178C] = 0;
    M[0x178B] = 0x85;
  };
  P.level_plus_one = function () { let a = (M[0x562C] + 1) & 255; if (a >= 0x0A) a = 9; return { a }; };
  // set_car_speeds ($5996): level + 1 below level 4, the level from 4 to 8, 8 above; both cars at
  // X $101 and $130
  P.set_car_speeds = function () {
    let a = M[0x562C];
    if (a >= 8) a = 8;
    if (a < 4) a++;
    M[0x17C2] = a; M[0x17C3] = a;
    for (const b of [0x17A6, 0x17AE, 0x17AF, 0x17B0, 0x17B1, 0x17A8]) M[b] = 1;
    M[0x17A7] = 0x30; M[0x17A9] = 0x30;
    M[0x17AA] = 0xA7; M[0x17AB] = 0xA6;
    M[0x17AC] = 0xFE; M[0x17AD] = 0xFE;
    // CMP #0 then BCC: never taken, so the right car is always there
    M[0x17AC] = 0xA4; M[0x17AD] = 0xA5;
  };
  // set_scenery_sprites ($59EA): four pieces of scenery from frame $A8 below level 5, $AC from 5
  P.set_scenery_sprites = function () {
    let x = M[0x562C] >= 5 ? 0xAC : 0xA8;
    for (let i = 0; i < 4; i++) M[0x1797 + i] = x++;
    for (let i = 0; i < 4; i++) M[0x179B + i] = 0;
    M[0x1793] = 0; M[0x1794] = 0x30; M[0x1795] = 0x60; M[0x1796] = 0x90;
  };
  // set_sky_pairs ($5A2B): what the two sky pairs are on each level: clouds, planes one way or
  // the other, balloons
  P.set_sky_pairs = function () {
    M[0x1777] = 0; M[0x1781] = 0; M[0x1782] = 0;
    M[0x1783] = 1; M[0x1784] = 1;
    M[0x1775] = 0x18; M[0x1779] = 0x18;
    M[0x1774] = 0x64; M[0x1776] = 0x64;
    M[0x1778] = 0x5F; M[0x177A] = 0x5F;
    const L = M[0x562C];
    if (L >= 0x0A) { M[0x177B] = 0x98; M[0x177C] = 0x99; }
    if (L === 0x09) { M[0x177B] = 0x9D; M[0x177C] = 0x9C; }
    if (L >= 0x09) { M[0x177D] = 0xC5; M[0x177E] = 0xC5; }
    else if (L >= 0x07) { M[0x177E] = 0xC5; M[0x177D] = 0xFE; }
    else if (L >= 0x01) {
      if (L & 1) { M[0x177D] = 0x9D; M[0x177E] = 0x9C; } else { M[0x177D] = 0x98; M[0x177E] = 0x99; }
    }
    if (L < 0x07) {
      if (L < 0x04) { M[0x177B] = 0xA0; M[0x177C] = 0xA1; }
      else if (L & 1) { M[0x177B] = 0x98; M[0x177C] = 0x99; }
      else { M[0x177B] = 0x9D; M[0x177C] = 0x9C; }
    }
    if (L === 0) { M[0x177D] = 0xA2; M[0x177E] = 0xA3; }
    M[0x1773] = 0x64; M[0x1775] = 0x7C;
    let s = (L + 1) & 255;
    if (s >= 8) s = 7;
    M[0x17C4] = s; M[0x17C5] = s;
    M[0x17C6] = 2;
  };
  // set_birds ($5B15): bird 1 on every level, bird 0 from level 2, bird 2 from 5, bird 3 from 7
  P.set_birds = function () {
    M[0x178D] = 0; M[0x1770] = 0; M[0x178F] = 0; M[0x1792] = 0;
    M[0x178E] = 0xC8;
    M[0x1790] = 0x82; M[0x179F] = 0x82;
    M[0x17A1] = 1; M[0x1772] = 1;
    M[0x17A0] = 0xFE; M[0x1791] = 0xFE; M[0x1771] = 0xFE;
    const L = M[0x562C];
    if (L >= 7) M[0x17A0] = 0xC8;
    if (L >= 5) M[0x1791] = 0xC8;
    if (L >= 2) M[0x1771] = 0xC8;
  };
  // set_walker ($5B62): from level 5
  P.set_walker = function () {
    M[0x17B6] = 0; M[0x17B8] = 0;
    M[0x17B7] = M[0x562C] >= 5 ? 0xB4 : 0xFE;
  };
  // set_cat ($5B7C): from level 2, at X $100
  P.set_cat = function () {
    M[0x17A2] = 0; M[0x17A4] = 1;
    M[0x17A3] = M[0x562C] >= 2 ? 0xBD : 0xFE;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
