// The front end ($73EC, $7690-$77FE, $814F-$81A8, $86A9-$8720, $8A4D-$8B05, $8B77-$8BAD,
// $8BE8-$8C8A, $8CC5-$8CD7, $9269-$93CF, $BF55-$C05C, $FE03-$FEEA): the credits, the level's
// load, the title with its logo and best pilots, the choice of controls and the keys defined, the
// pause, the lost life, the game over, the continue and the name entered for the best pilots.
// The tape is the page's io: tape(ix, de) puts the block the game asks for (the header of 18
// bytes at $6000, the level's bytes at $C4AE) where the game's own loader ($8F1F, a copy of the
// ROM's) would, and says whether it loaded.
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G.front = function (P) {
  const M = P.M, w = P.w, setw = P.setw;

  // find_kempston ($73EC): port $1F read up to 255 times; the first reading with any of its low
  // four bits set is kept at $7A8B (no Kempston interface: the choice of it is not offered), or
  // 0 when none had
  P.def(0x73EC, 'find_kempston', () => {
    let a = 0;
    for (let e = 0xFF; e; e--) { a = P.in(0x001F) & 0x0F; if (a) break; }
    M[0x7A8B] = a;
  });

  // ---- the credits
  // credits ($814F, where the map of characters shown is kept once play begins): the loading
  // screen (kept at $DD18 by the tape, where the level loads over it) shown again, and the text
  // from $81A9 scrolled in along row 22, one character at a time printed in column 31 and moved
  // left two pixels a frame for four frames; the end is the character with bit 7 set (each is
  // given bit 7 while it is printed, which ends the print after it). Then 100 frames
  P.def(0x814F, 'credits', function* () {
    P.out(0x00FE, 0);
    P.ldir(0xDD18, 0x4000, 0x1B00);
    let hl = 0x81A9;
    while (!(M[hl] & 0x80)) {
      M[hl] |= 0x80;
      P.print_tall(hl, 0x16, 0x1F);
      for (let b = 4; b; b--) {
        P.scroll_row_left(0x50DF); P.scroll_row_left(0x50FF);
        P.scroll_row_left(0x50DF); P.scroll_row_left(0x50FF);
        yield { halt: true, at: 0x8189 };
      }
      M[hl] &= 0x7F;
      hl = (hl + 1) & 0xFFFF;
    }
    yield* P.wait_frames(0x64);
  });
  // scroll_row_left ($8198): the eight pixel lines of a character row, from the byte at hl (column
  // 31) back to column 1, one pixel left (column 0 stays)
  P.def(0x8198, 'scroll_row_left', hl => {
    for (let c = 8; c; c--) {
      let cy = 0, a = hl;
      for (let b = 0x1F; b; b--) {
        const v = M[a];
        M[a] = ((v << 1) | cy) & 255; cy = v >> 7;
        a = (a - 1) & 0xFFFF;
      }
      hl = (hl + 0x100) & 0xFFFF;
    }
  });

  // ---- a new game, a new life
  // new_game_setup ($86A9): five lives ($7AA0), the extra-life count ($7A8C) 0, the sound
  // stopped, the score ($71C9) all zeros
  P.def(0x86A9, 'new_game_setup', () => {
    M[0x7AA0] = 5;
    M[0x7A8C] = 0;
    P.silence();
    P.fill_bytes(0x71C9, 6, 0x30);
  });
  // reset_screen ($86C3): the areas listed at $75B7 (address and length, to an address under
  // $0100) cleared; the screen's colours and their buffer ($7800) white on black, the border
  // black; the flash, the title's stripes (slot 4), the shot and life locks, the Force's and the
  // ship's flags cleared; the routine that reads the chosen controls ($74FC) from the table at
  // $778C; and the scroll on
  P.def(0x86C3, 'reset_screen', () => {
    let ix = 0x75B7;
    do {
      P.fill_zero(w(ix), w(ix + 2));
      ix = (ix + 4) & 0xFFFF;
    } while (M[ix + 1]);
    P.fill_bytes(0x5800, 0x0300, 0x47);
    P.fill_bytes(0x7800, 0x0280, 0x47);
    P.out(0x00FE, 0);
    M[0x7A98] = 0; M[0xBE76] = 0; M[0x95A5] = 0; M[0x7A9F] = 0; M[0x83ED] = 0; M[0x91F5] = 0;
    setw(0x74FC, w(0x778C + (((M[0x74FB] - 1) << 1) & 255)));
    P.scroll_on();
  });
  // silence ($8CC5): effect 0 (none) asked for three times: on channel 3 (its low bits 3), then
  // twice with low bits 2 and 1, which take the first silent channel from 3 down, and channel 3
  // has just been made silent: so channels 1 and 2 play on
  P.def(0x8CC5, 'silence', () => { P.play_effect(0x0083); P.play_effect(0x0082); P.play_effect(0x0081); });

  // ---- the title
  // title_stripes ($76CB, also slot 4 of the frame's interrupt): row 0's colours from column 1
  // white, the next 32 in a bright colour that steps through 1-7 ($7A89), and those 64 copied
  // down the whole screen
  P.def(0x76CB, 'title_stripes', () => {
    const r = P.fill_bytes(0x5801, 0x20, 0x47);
    let a = (M[0x7A89] + 1) & 7;
    if (!a) a = 1;
    M[0x7A89] = a;
    P.fill_bytes(r.hl, 0x20, (a + 0x40) & 255);
    P.ldir(0x5800, 0x5840, 0x02C0);
  });
  // logo ($8A4D): the R-TYPE logo's six pieces (sprites $26-$2B) slide in from the right, the
  // stars moving behind, then are drawn again column by column and the lines under them
  // ($2C); during a level's load the logo stops part way (a RET written at $8ABF)
  const drawRow = (b, c) => {
    for (let a = 0x26; a !== 0x2C; a++) { P.draw_noting_plain(a, b, c); c = (c + 5) & 255; }
    P.stars(); P.update_screen(); P.clear_hit_records();
  };
  P.def(0x8AE7, 'logo_row', drawRow);
  P.def(0x8A4D, 'logo', function* () {
    P.stars_for_title();
    let b = 8, c = 0x1F;
    do {
      for (let a = 0x26; a !== 0x2C; a++) P.draw_noting_plain(a, b, c);
      P.stars(); P.update_screen();
      c = (c - 2) & 255;
    } while (c !== 1);
    b = 8; c = 1;
    do {
      for (let e = 0x26; e !== 0x2C; e++) {
        const lim = M[0x7300 | ((0xAD + e - 0x26) & 255)];
        P.draw_noting_plain(e, b, c < lim ? c : lim);
      }
      P.stars(); P.update_screen();
      c = (c + 2) & 255;
    } while (c !== 0x1B);
    b = 0xFF; c = 1;
    do {
      P.draw_noting_plain(0x2C, b, c);
      P.logo_row(8, 1);
      c = (c + 4) & 255; b = (b + 2) & 255;
    } while (b < 0x0E);
    yield* P.wait_frames(4);
    if (M[0x8ABF] === 0xC9) return;
    if (M[0x8ABF] !== 0x00) throw new Error('logo: $8ABF holds ' + M[0x8ABF]);
    for (b = 8; b !== 0x0E; b++) {
      P.draw_noting_plain(0x2C, (b + 5) & 255, 0x1D);
      P.logo_row(b, 1);
    }
    P.fill_bytes(0x7800, 0x0160, 0x45);
  });
  // title ($7796): the screen cleared, the stripes and the logo, the texts from $7480, then 1,024
  // turns of: ENTER to define the keys or the choice of controls (the game starts there), the
  // stars, the colour buffer shown; then the best pilots and 21,508 turns of the choice alone
  // (no frame is waited for: the turns take as long as they take); and again
  P.def(0x7796, 'title', function* () {
    for (;;) {
      P.stars_off();
      P.reset_screen();
      M[0x7A89] = 2;
      P.title_stripes();
      yield* P.logo();
      let hl = 0x7480;
      for (const [b, c] of [[3, 0x0A], [4, 0x0A], [7, 0x0A], [0x0A, 0x0A], [0x14, 0x0B]]) hl = P.print_text(hl, b, c).hl;
      P.fill_bytes(0x78E0, 0x20, 0x43);
      let bc = 0x0400;
      do {
        yield { cp: 0x77D5 };
        yield* P.title_keys();
        P.stars();
        P.ldir(0x7800, 0x5800, 0x0280);
        bc = (bc - 1) & 0xFFFF;
      } while (bc);
      const r = P.best_pilots();
      bc = 0x5400 | r.c;
      do {
        yield { cp: 0x77F2 };
        yield* P.choose_controls();
        bc = (bc - 1) & 0xFFFF;
      } while (bc);
    }
  });
  // best_pilots ($7690): the screen cleared, its edges hidden, the stripes on (slot 4), and the
  // table; show_pilots ($769B): the heading ($7580), then each of the nine places: its number
  // ($73A8 and the digit from $73B3) and the name and score from $7CD8 (17 bytes each). Both return
  // the row and column they leave in BC
  P.def(0x7690, 'best_pilots', () => {
    P.clear_screen(); P.hide_edges();
    M[0xBE76] = 1;
    return P.show_pilots();
  });
  P.def(0x769B, 'show_pilots', () => {
    P.print_tall(0x7580, 0, 6);
    let b = 3, hl = 0x7CD8, de = 0x73B3;
    for (;;) {
      let r = P.print_tall(0x73A8, b, 4);
      r = P.print_tall(de, r.b, r.c);
      r = P.print_tall(hl, r.b, (r.c + 1) & 255);
      hl = r.hl;
      de = (de + 1) & 0xFFFF;
      b = (b + 2) & 255;
      if (b >= 0x15) return { b, c: 4 };
    }
  });

  // ---- the controls
  // choose_controls ($C011): fire on the defined keys (2), on 1-5 (1), on the Kempston joystick
  // (3, only when find_kempston found it) or on 6-0 (4) chooses those controls ($74FB): three
  // sounds, seven frames, and the game starts (two returns dropped: P.PLAY)
  P.def(0xC011, 'choose_controls', function* () {
    let a;
    if (P.keys_defined() & 0x10) a = 2;
    else if (P.keys_1_5() & 0x10) a = 1;
    else if (!M[0x7A8B] && (P.kempston() & 0x10)) a = 3;
    else if (P.keys_6_0() & 0x10) a = 4;
    else return;
    M[0x74FB] = a;
    P.play_effect(0x1983); P.play_effect(0x1D82); P.play_effect(0x1E81);
    yield* P.wait_frames(7);
    throw P.PLAY;
  });
  // title_keys ($BF92): without ENTER, choose_controls; with it, the six keys defined in turn
  // into the table at $7780 (a sound, the table cleared, a prompt for each) and the message row
  // cleared
  P.def(0xBF92, 'title_keys', function* () {
    if (P.in(0xBFFE) & 1) return yield* P.choose_controls();
    P.play_effect(0x0B41);
    const k = { ix: 0x7780 };
    P.fill_zero(0x7780, 0x0C);
    for (const hl of [0x7090, 0x7094, 0x7099, 0x709E, 0x70A2, 0x70A6]) yield* P.define_key(hl, k);
    P.clear_message_rows();
  });
  // define_key ($BFD4): "PRESS KEY FOR" ($7080) and the control's name; all keys let go, then a
  // key that no control has yet goes into the next pair at k.ix (its half-row's port and its bit),
  // with a sound
  P.def(0xBFD4, 'define_key', function* (hl, k) {
    const r = P.print_tall_22(0x7080, 5);
    P.print_tall(hl, r.b, r.c);
    while (P.scan_keys().d !== 0xFF) yield;
    for (;;) {
      const s = yield* P.wait_key();
      const e = s.l, d = s.h;
      let at = 0x7780, used = false;
      for (let b = 6; b; b--) {
        if (M[at] === e && M[at + 1] === d) { used = true; break; }
        at += 2;
      }
      if (used) continue;
      M[k.ix] = e; M[k.ix + 1] = d;
      k.ix = (k.ix + 2) & 0xFFFF;
      P.play_effect(0x0B41);
      return;
    }
  });
  // scan_keys ($BF55): every half-row from $FEFE to $7FFE; d is $FF with no key down, or the key's
  // number counted down from $2F, one per half-row and eight per bit; nz when two keys are down.
  // With one: l its half-row's port, and h its bit (from the table at $72F0)
  P.def(0xBF55, 'scan_keys', () => {
    let d = 0xFF, e = 0x2F, b = 0xFE, l = 0;
    for (;;) {
      const a = (~P.in(b << 8 | 0xFE)) & 0x1F;
      if (a) {
        d = (d + 1) & 255;
        if (d) return { nz: true, d };
        let h = a, v = e, cy;
        do { v = (v - 8) & 255; cy = h & 1; h >>= 1; } while (!cy);
        if (h) return { nz: true, d };
        d = v; l = b;
      }
      e = (e - 1) & 255;
      const top = b >> 7;
      b = ((b << 1) | top) & 255;
      if (!top) break;
    }
    return { nz: false, d, l, h: M[0x72F0 + ((d & 0x38) >> 3)] };
  });
  // wait_key ($BF87): scan_keys until one key alone is down
  P.def(0xBF87, 'wait_key', function* () {
    for (;;) {
      const s = P.scan_keys();
      if (!s.nz && s.d !== 0xFF) return s;
      yield;
    }
  });

  // ---- the pause
  // pause ($8B77): CAPS SHIFT with 1 stops the game (the interrupts off: no sound, no frame count)
  // with "GAME PAUSED" ($C49A) on row 22 until CAPS SHIFT with 2; then the panel drawn again
  const capsAlone = () => ((~P.in(0xFEFE)) & 0x0F) === 1;
  const keys14 = () => (~P.in(0xF7FE)) & 0x0F;
  P.def(0x8B77, 'pause', function* () {
    if (!capsAlone() || keys14() !== 1) return;
    P.ints(false);
    P.clear_message_rows();
    for (;;) {
      if (capsAlone() && keys14() === 2) break;
      P.print_tall_22(0xC49A, 0x0A);
      yield;
    }
    P.clear_message_rows();
    P.ints(true);
    P.draw_panel();
  });

  // ---- a life lost
  // life_lost ($9269): the sound stopped, the stars off, the panel, the message row and the
  // actors cleared. With lives left "GET READY" and the next life; without, the game over, the
  // best pilots, and a continue while any are left ($72CB, '5' down to '1'): the same level from
  // its restart point with a new score. Otherwise the continues back to five, the first life's
  // fly-in again ($71D1), and level 1 loaded unless it is the one in memory; then the title
  P.def(0x9269, 'life_lost', function* () {
    P.silence(); P.stars_off(); P.draw_panel(); P.clear_message_rows(); P.clear_actors();
    if (M[0x7AA0]) { yield* P.get_ready(); throw P.START_LIFE; }
    yield* P.game_over();
    yield* P.wait_frames(0x60);
    yield* P.enter_best_pilot();
    if (M[0x72CB] !== 0x31) {
      M[0x72CB] = (M[0x72CB] - 1) & 255;
      if (yield* P.continue_game()) { P.new_game_setup(); throw P.START_LIFE; }
    }
    M[0x72CB] = 0x35;
    M[0x71D1] = 0;
    if (M[0x719C] !== 0x31) { M[0x719C] = 0x30; yield* P.load_level(); }
    throw P.NEW_GAME;
  });
  // get_ready ($92C5) and game_over ($92CD, with two sounds): a message on row 22, then 80 frames
  const message = function* (hl, c) { P.print_tall(hl, 0x16, c); yield* P.wait_frames(0x50); };
  P.def(0x92C5, 'get_ready', function* () { yield* message(0x70AC, 8); });
  P.def(0x92CD, 'game_over', function* () {
    P.play_effect(0x1B81); P.play_effect(0x1A81);
    yield* message(0x70BD, 9);
  });
  // continue_game ($8BE8): the screen cleared in cyan on black, the texts, and a count from 9
  // down to 0: each digit drawn large by big_digit, with a sound, for 80 frames, row 19's
  // colours cycling; fire (read_controls bit 4) continues (true)
  P.def(0x8BE8, 'continue_game', function* () {
    P.fill_bytes(0x5800, 0x0300, 0x45);
    P.clear_screen();
    P.print_text(0x70CB, 3, 8);
    P.print_text(0x72CD, 0x13, 7);
    P.print_text(0x72BE, 0x16, 9);
    let b = 0x0A;
    M[0x72EB] = 2;
    do {
      P.big_digit(b);
      P.play_effect(0x2281);
      M[0x72EB] = (M[0x72EB] + 2) & 255;
      for (let a = 0x50; a; a--) {
        yield* P.wait_frames(1);
        if (P.read_controls() & 0x10) return true;
        const v = M[0x7A89] = (M[0x7A89] + 1) & 255;
        const colour = ((((v >> 1) | (v << 7)) & 7) + 0x40) ^ 7;
        P.wr(0x5A60, colour);
        P.fill_bytes(0x5A60, 0x20, colour);
      }
      b = (b - 1) & 255;
    } while (b);
    return false;
  });
  // big_digit ($8C5C): the font's character at $7B60 + 8b, which is the digit b - 1 ('0' is at
  // $7B68), eight rows from row 8, each bit a character ($7AFB set, $7AFC clear) from column 11
  // to 18
  P.def(0x8C5C, 'big_digit', b0 => {
    let hl = (0x7B60 + ((b0 << 3) & 255)) & 0xFFFF;
    for (let b = 8; b < 0x10; b++, hl = (hl + 1) & 0xFFFF) {
      let a = M[hl], c = 0x0B;
      for (;;) {
        a = ((a << 1) | (a >> 7)) & 255;
        c = P.print_text(a & 1 ? 0x7AFB : 0x7AFC, b, c).c;
        if (c >= 0x13) break;
      }
    }
  });
  // enter_best_pilot ($92E8): a score that makes the table: the best pilots shown, the name
  // entered, 256 frames, the stripes off
  P.def(0x92E8, 'enter_best_pilot', function* () {
    if (!(yield* P.place_score(0x71C9))) return;
    P.best_pilots();
    yield* P.wait_256();
    M[0xBE76] = 0;
  });
  // place_score ($92FA): the score at de against the nine of the table (scores at $7CE2, 17
  // bytes apart, digit by digit); at the first it beats, the places below move down one
  // (LDDR), the place gets the score and a blank name, and the name is entered: false when it
  // beats none
  P.def(0x92FA, 'place_score', function* (de) {
    let hl = 0x7CE2;
    for (let c = 9; c; c--) {
      let beats = false, x = de, y = hl;
      for (let b = 6; b; b--) {
        const t = M[y], s = M[x];
        if (t < s) { beats = true; break; }
        if (t !== s) break;
        x = (x + 1) & 0xFFFF; y = (y + 1) & 0xFFFF;
      }
      if (beats) {
        const n = (c * 17) & 0xFFFF;
        const r = P.lddr(0x7D70, 0x7D81, n);
        const name = (r.hl + 1) & 0xFFFF;
        M[name] = 0x41;
        M[0x71D2] = 0x41;
        P.fill_bytes(name, 0x0F, 0x20);
        P.ldir(de, hl, 6);
        M[0x71D3] = 0;
        return yield* P.enter_name(name);
      }
      hl = (hl + 0x11) & 0xFFFF;
    }
    return false;
  });
  // enter_name ($9349, from place_score): "ENTER YOUR NAME" ($74E3), then the letter ($71D2, 'A'
  // to ']') at the cursor, the table shown each turn: left and right step the letter (with a sound
  // and 12 frames), fire takes it: '\' rubs out the one before, ']' ends the name, and the ninth
  // letter ends it too
  P.def(0x9349, 'enter_name', function* (hl) {
    P.best_pilots();
    P.print_tall_22(0x74E3, 4);
    for (;;) {
      M[hl] = M[0x71D2];
      P.show_pilots();
      const k = P.read_controls();
      let step = false;
      if (k & 1) {
        let a = (M[0x71D2] - 1) & 255;
        if (a === 0x40) a = 0x5D;
        M[0x71D2] = a; step = true;
      } else if (k & 2) {
        let a = (M[0x71D2] + 1) & 255;
        if (a === 0x5E) a = 0x41;
        M[0x71D2] = a; step = true;
      } else if (k & 0x10) {
        const a = M[0x71D2];
        if (a === 0x5C) {
          if (M[0x71D3]) { M[0x71D3]--; M[hl] = 0x20; hl = (hl - 1) & 0xFFFF; }
        } else if (a === 0x5D) {
          M[hl] = 0x20;
          P.play_effect(0x1621);
          return true;
        } else if (M[0x71D3] === 8) {
          P.play_effect(0x1621);
          return true;
        } else {
          M[0x71D3]++;
          hl = (hl + 1) & 0xFFFF;
        }
        step = true;
      }
      if (step) {
        P.play_effect(0x0C81);
        yield* P.wait_frames(0x0C);
      } else yield;
    }
  });

  // ---- the level's load
  // load_level ($FE03): the title's screen, stripes and logo (cut short); the first time (level
  // '0') "PRESS ANY KEY" and a key; the level's number ($719C) up one; "PRESS PLAY ON TAPE" ... and
  // a key; the tape's header (18 bytes at $6000) until it is this level's ($600D), every 128
  // frames; the level's bytes to $C4AE ($6010 long); the border black, "LEVEL n LOADED", 92
  // frames, "STOP THE TAPE" and a key. A load that fails says so and starts again from the header
  P.def(0xFE03, 'load_level', function* () {
    P.stars_off(); P.reset_screen();
    M[0x7A89] = 2;
    P.title_stripes();
    M[0x8ABF] = 0xC9;
    yield* P.logo();
    M[0x8ABF] = 0;
    if (M[0x719C] === 0x30) {
      P.print_tall_22(0x7280, 0);
      yield* P.wait_key();
      P.clear_message_rows();
    }
    M[0x719C] = (M[0x719C] + 1) & 255;
    let r = P.print_tall_22(0x71B0, 1);
    P.print_tall(0x728D, r.b, r.c);
    yield* P.wait_key();
    for (;;) {
      P.clear_message_rows();
      r = P.print_tall_22(0x72A0, 2);
      P.print_tall(0x718F, r.b, r.c);
      let ok;
      for (;;) {
        ok = P.load_block(0x6000, 0x0012);
        if (!ok) break;
        if (M[0x600D] === M[0x719C]) break;
        yield* P.wait_frames(0x80);
      }
      if (ok) {
        P.clear_message_rows();
        r = P.print_tall_22(0x71BA, 5);
        P.print_tall(0x718F, r.b, (r.c + 1) & 255);
        ok = P.load_block(0xC4AE, w(0x6010));
      }
      if (ok) {
        P.out(0x00FE, 0);
        P.clear_message_rows();
        r = P.print_tall_22(0x718F, 4);
        P.print_tall(0x719E, r.b, r.c);
        yield* P.wait_frames(0x5C);
        r = P.print_tall_22(0x71A7, 2);
        P.print_tall(0x728D, r.b, r.c);
        yield* P.wait_key();
        return;
      }
      // load_failed ($FEC0): the message, 96 frames, "REWIND THE TAPE" ..., 64 frames and a key
      P.clear_message_rows();
      P.print_tall_22(0x72AE, 8);
      yield* P.wait_frames(0x60);
      r = P.print_tall_22(0x76F5, 1);
      P.print_tall(0x728D, r.b, r.c);
      yield* P.wait_frames(0x40);
      yield* P.wait_key();
    }
  });
  // load_block ($8F1F): the game's copy of the ROM's tape loader, for a block with flag $E6. The
  // page has no tape: io.tape(ix, de) puts the block's bytes in place and says whether it loaded
  P.def(0x8F1F, 'load_block', (ix, de) => {
    P.ints(false);
    const ok = P.io.tape ? !!P.io.tape(ix, de) : false;
    P.ints(true);
    return ok;
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
