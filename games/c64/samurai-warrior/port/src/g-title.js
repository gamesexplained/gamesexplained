// The title and everything around play that is not the figures or the scrolling: the interrupts
// off and the title's interrupt, the screens cleared, the title menu and its keys, the keyboard and
// the controls, the random numbers, the karma, the high scores and the name entered for one, an
// area's set-up, the panel, and the message window with its words.
(function (root) {
'use strict';
const G = root.SWGroups = root.SWGroups || {};
// $BD, the column steps the raster interrupt's colours_scroll has made, which the message routines
// read before and after copying a row to see whether a step came in between; and the copy of the
// message rows' colours at $2590 that colours_scroll moves along with colour RAM, which
// message_colours_restore puts back
const COPY = 0x2590;
root.SWIrqBytes = (root.SWIrqBytes || []).concat([0xBD], Array.from({ length: 256 }, (_, i) => COPY + i));
G.title = function (P) {
  const M = P.M, B = P.B, io = P.io;
  P.CHECKPOINTS.push(0x5D25,                    // message_colours_save: each byte of a row
    0x3EA3);                                    // name_enter: each turn of the wait for a key
  // the tables and texts, by the listing's names
  const key_columns = 0x3A64, key_rows = 0x3A69, key_bits = 0x3A6E, matrix_bits = 0x3AE4;
  const karma_print_seen = 0x3BCA, menu_text = 0x169B, menu_words = 0x16C2, menu_word_offsets = 0x16E6;
  const rebirth_karma_high = 0x3CF1, rebirth_karma_low = 0x3CF6, rebirth_start_karma = 0x3CFB, rebirth_start_area = 0x3D00;
  const hiscore_table = 0x3D05, name_length = 0x3D41, cursor_char = 0x3D42, name_keys = 0x3F60;
  const hiscore_row_colour = 0x3DAE, row_lo = hiscore_row_colour + 1, row_hi = hiscore_row_colour + 2;
  const message_lines = 0x610B, message_times = 0x6111, message_up = 0x6117, message_low = 0x6624, message_high = 0x664E;
  const random_seed = 0x3A15;
  const health = 0x2714;

  // A byte the title's interrupt counts down ($BF, $C0), read in a loop that waits for it: through
  // P.B until a turn of a wait has read it since the routine that waits was called from the main
  // program, and from M after that, as the interrupts the lockstep replays at each yield keep M as
  // the game's (g-main.js, main_loop).
  let direct = false;
  const rd = a => (direct ? M[a] : B(a));
  const turn = function* () { direct = true; yield; };

  // irqs_off ($3821): every interrupt source stopped: both CIAs' masked and acknowledged, the video
  // chip's raster interrupt off and acknowledged.
  P.irqs_off = function () {
    io.ciaWrite(0x0D, 0x7F); io.cia2Write(0x0D, 0x7F);
    io.ciaRead(0x0D); io.cia2Read(0x0D);
    io.vicWrite(0x1A, 0);
    io.vicWrite(0x19, 0x0F);
    return { a: 0x0F };
  };

  // keys_check ($38DC): F1 restarts the game (game_restart), F7 pauses it (game_pause); in the demo
  // ($DC), fire in either port ends it the same way as F1.
  P.keys_check = function* () {
    direct = false;
    const k = P.keyscan();
    if (k.a === 4) throw P.jump('game_restart');
    if (k.a === 3) return yield* P.game_pause();
    if (!M[0xDC]) return { a: 0, x: k.x, y: k.y };
    const c = P.controls_read({ y: k.y });
    if (c.a & 0x80) throw P.jump('game_restart');
    return c;
  };

  // screen_init ($38F7): the display off, the text offset $C8 = $2F, every interrupt source stopped
  // (irqs_off) and the title's raster interrupt installed (title_irq_install); both keyboard ports
  // input, the scroll and the sprites off, CIA 1's timers stopped; the screens cleared and coloured
  // (video_reset) and the display on again, the interrupts let in.
  P.screen_init = function* () {
    direct = false;
    P.sei();
    io.vicWrite(0x11, 0x0B);
    M[0xC8] = 0x2F;
    P.irqs_off();
    yield* P.title_irq_install();
    io.ciaWrite(0x02, 0); io.ciaWrite(0x03, 0);
    io.vicWrite(0x16, 0); io.vicWrite(0x15, 0);
    io.ciaWrite(0x0E, 0); io.ciaWrite(0x0F, 0);
    P.video_reset();
    const a = io.vicRead(0x11) | 0x10;
    io.vicWrite(0x11, a);
    P.cli();
    return { a, x: 0, y: 0 };
  };

  // game_pause ($3929): the scroll stopped ($B4 = 0); every key let go (keys_released_wait), then
  // F7 pressed, then let go. The interrupts carry on meanwhile.
  P.game_pause = function* () {
    M[0xB4] = 0;
    yield* P.keys_released_wait();
    while (P.keyscan().a !== 3) yield* turn();
    return yield* P.keys_released_wait();
  };

  // karma_clear ($393B): the karma ($C9-$CB) zero.
  P.karma_clear = function () {
    M[0xC9] = 0; M[0xCA] = 0; M[0xCB] = 0;
    return { a: 0 };
  };

  // title_irq_install ($3944): the IRQ vector at title_irq, the NMI and RESET vectors at nmi_ack,
  // the raster interrupt on at line $FA; then $BF = 1, the interrupts let in, and a wait until the
  // first interrupt has counted it down. The interrupt flag goes back to what the caller had (set:
  // screen_init's SEI).
  P.title_irq_install = function* () {
    P.sei();
    M[0xFFFF] = 0x39; M[0xFFFE] = 0x80;
    M[0xFFFB] = 0x39; M[0xFFFD] = 0x39;
    M[0xFFFA] = 0xA9; M[0xFFFC] = 0xA9;
    io.vicWrite(0x1A, 1); io.vicWrite(0x19, 1);
    io.vicWrite(0x12, 0xFA);
    io.vicWrite(0x11, io.vicRead(0x11) & 0x7F);
    P.store(0xBF, 1);
    P.cli();
    while (rd(0xBF)) yield* turn();
    P.sei();
    return { a: 0 };
  };

  // title_irq ($3980): the title's raster interrupt: acknowledged, the frame counters $BF and $C0
  // counted down to zero, a frame of sound (music_tick). Anything else (CIA 1) is acknowledged.
  P.title_irq = function () {
    P.inIrq++;
    try {
      if (!(io.vicRead(0x19) & 0x80)) { io.ciaRead(0x0D); return {}; }
      io.vicWrite(0x19, 1);
      if (M[0xBF]) M[0xBF]--;
      if (M[0xC0]) M[0xC0]--;
      P.music_tick();
      return {};
    } finally { P.inIrq--; }
  };

  // nmi_ack ($39A9): the title's NMI and RESET: CIA 2 acknowledged.
  P.nmi_ack = function () {
    P.inIrq++;
    try { io.cia2Read(0x0D); return {}; } finally { P.inIrq--; }
  };

  // video_reset ($39AF): the sprites off, the video chip's bank 0, every screen cleared and
  // coloured (screens_clear), the panel's screen at $2400 and the font at $2000 shown ($D018 = $98).
  P.video_reset = function () {
    io.vicWrite(0x15, 0);
    io.cia2Write(0x00, (io.cia2Read(0x00) & 0xFC) | 3);
    P.screens_clear();
    io.vicWrite(0x18, 0x98);
    return { a: 0x98, x: 0, y: 0 };
  };

  // screens_clear ($39C7): the two playfield screens ($2800, $2C00) and the panel's ($2400) cleared
  // to character 0, colour RAM filled with 11, the border and background 14.
  P.screens_clear = function () {
    P.pages_clear({ a: 0x28 });
    P.pages_clear({ a: 0x2C });
    P.pages_clear({ a: 0x24 });
    M[0xD3] = 0xD8; M[0xD2] = 0;
    P.fill_pages({ a: 0x0B, y: 0 });
    io.vicWrite(0x20, 0x0E);
    io.vicWrite(0x21, 0x0E);
    return { a: 0x0E, x: 0, y: 0 };
  };

  // pages_clear ($39EF): the four pages from page A cleared (fill_pages with 0).
  P.pages_clear = function (r) {
    M[0xD3] = r.a; M[0xD2] = 0;
    return P.fill_pages({ a: 0, y: 0 });
  };

  // fill_pages ($39F6): A stored from ($D2) + Y to the end of its page and through the three pages
  // after, $D3 moved on a page each time.
  P.fill_pages = function (r) {
    const a = r.a & 255;
    let y = r.y & 255;
    for (let x = 4; x > 0; x--) {
      do { P.wr(P.ind(0xD2, y), a); y = (y + 1) & 255; } while (y);
      M[0xD3] = (M[0xD3] + 1) & 255;
    }
    return { a, x: 0, y: 0 };
  };

  // random_next ($3A03): the 24-bit shift register ($C1, random_seed, $3A16) shifted right one
  // place, the bit entering at the top worked out from the register; A is the bits it returns.
  P.random_next = function () {
    let a = M[random_seed];
    let c = a >> 7; a = (a << 1) & 255;           // ASL
    a ^= M[random_seed + 1];                      // EOR
    let n = a >> 7; a = ((a << 1) | c) & 255; c = n;   // ROL
    n = a >> 7; a = ((a << 1) | c) & 255; c = n;       // ROL
    for (const at of [0xC1, random_seed, random_seed + 1]) {   // ROR, ROR, ROR
      const v = M[at];
      M[at] = (v >> 1) | (c << 7);
      c = v & 1;
    }
    return { a, c };
  };

  // controls_read ($3A17): player 1's controls in $C3 (the stick in port 1 when $C2 is set,
  // otherwise five keys: key_columns, key_rows, key_bits) and the stick in port 2 in $C4, each as up
  // 1, down 2, left 4, right 8, fire 16; fire's history shifted into bit 7 of $C5 and $C6. A is
  // $C5 OR $C6: negative while fire is held in either.
  P.controls_read = function (r = {}) {
    const x = M[0xC2];
    let y = r.y, a;
    if (x) {
      a = (io.ciaRead(0x01) ^ 0xFF) & 0x1F;
      M[0xC3] = a;
    } else {
      M[0xC3] = 0;
      io.ciaWrite(0x02, 0xFF);
      for (y = 4; y >= 0; y--) {
        io.ciaWrite(0x00, M[key_columns + y]);
        if (!(io.ciaRead(0x01) & M[key_rows + y])) M[0xC3] |= M[key_bits + y];
      }
      y = 0;
      io.ciaWrite(0x02, 0);
      a = M[0xC3];
    }
    M[0xC5] = (a >= 0x10 ? 0x80 : 0) | (M[0xC5] >> 1);
    a = (io.ciaRead(0x00) ^ 0xFF) & 0x1F;
    M[0xC4] = a;
    M[0xC6] = (a >= 0x10 ? 0x80 : 0) | (M[0xC6] >> 1);
    a = M[0xC6] | M[0xC5];
    return { a, x, y, n: a >> 7, z: a ? 0 : 1 };
  };

  // keyscan ($3A73): the first key held, the keyboard's lines 0 to 7 driven in turn (the line's
  // value kept in the LDA's operand at $3A81) and each line's keys from bit 7 down; left SHIFT
  // passed over. Its code (line × 8 + bit) in $C7 and A, or $FF for none, checked the other way
  // round (keyscan_verify).
  P.keyscan = function () {
    io.ciaWrite(0x02, 0xFF);
    M[0xC7] = 0xFF;
    let x = 0, y = 0xFF, found = false;
    M[0x3A81] = 0xFE;
    for (;;) {
      P.count('keyscan_line');
      io.ciaWrite(0x00, M[0x3A81]);
      let a = io.ciaRead(0x01);
      for (y = 7; y >= 0; y--) {
        const held = !(a & 0x80);
        a = (a << 1) & 255;
        if (held && !(x === 1 && y === 7)) { found = true; break; }
      }
      if (found) break;
      y = 0xFF;
      x++;
      const c = M[0x3A81] >> 7;
      M[0x3A81] = ((M[0x3A81] << 1) | 1) & 255;
      if (!c) break;
    }
    if (found) M[0xC7] = ((x << 3) & 255) | y;
    P.keyscan_verify({ x, y });
    const a = M[0xC7];
    return { a, x, y, n: a >> 7, z: a ? 0 : 1 };
  };

  // keyscan_verify ($3AC2): the key keyscan found (line X, bit Y) read the other way round, its bit
  // driven low in port B and the lines read in port A; a line other than the key's own (two keys
  // held can make a third appear) makes $C7 $FF.
  P.keyscan_verify = function (r) {
    io.ciaWrite(0x02, 0);
    io.ciaWrite(0x03, 0xFF);
    io.ciaWrite(0x01, M[(matrix_bits + r.y) & 0xFFFF]);
    if (io.ciaRead(0x00) ^ M[(matrix_bits + r.x) & 0xFFFF]) M[0xC7] = 0xFF;
    io.ciaWrite(0x03, 0);
    return { a: 0, z: 1 };
  };

  // text_print ($3AEC): the text record at X (low) and Y (high) printed on the panel's screen: its
  // offset from $2400 (the same from $D800 in colour RAM), its colour (bit 7: colour RAM left alone),
  // then characters, each printed less $C8; a byte with bit 7 moves on that many columns less 128,
  // and one for itself; 0 ends it.
  P.text_print = function (r) {
    M[0xD6] = r.x; M[0xD7] = r.y;
    M[0xD2] = M[P.ind(0xD6, 0)];
    const hi = M[P.ind(0xD6, 1)];
    M[0x05] = (hi + 0xD8) & 255;
    M[0x06] = (hi + 0x24) & 255;
    const x = M[P.ind(0xD6, 2)];
    const s = M[0xD6] + 3;
    M[0xD6] = s & 255;
    if (s > 255) M[0xD7] = (M[0xD7] + 1) & 255;
    let y = 0, a;
    for (;;) {
      M[0xD3] = M[0x06];
      a = M[P.ind(0xD6, y)];
      if (a & 0x80) {
        const t = (a & 0x7F) + M[0xD2];
        a = M[0xD2] = t & 255;
        if (t > 255) {
          M[0x05] = (M[0x05] + 1) & 255;
          M[0x06] = (M[0x06] + 1) & 255;
          if (!M[0x06]) throw new Error('text_print: the screen page wrapped, and the game runs on into karma_add');
        }
      } else if (!a) {
        return { a, x, y, z: 1 };
      } else {
        P.count('text_char');
        a = (a - M[0xC8]) & 255;
        P.wr(P.ind(0xD2, y), a);
        M[0xD3] = M[0x05];
        a = x;
        if (!(x & 0x80)) P.wr(P.ind(0xD2, y), x);
      }
      y = (y + 1) & 255;
      if (!y) return { a, x, y };
    }
  };

  // karma_add ($3B41): A (BCD) added to the karma.
  P.karma_add = function (r) {
    let s = P.adcD(r.a, M[0xC9], 0); M[0xC9] = s.v;
    s = P.adcD(0, M[0xCA], s.c); M[0xCA] = s.v;
    s = P.adcD(0, M[0xCB], s.c); M[0xCB] = s.v;
    return { a: s.v, c: s.c };
  };

  // karma_take ($3B55): A (BCD) taken from the karma; below zero (the top byte $99) is zero. Carry
  // set when the karma is zero.
  P.karma_take = function (r) {
    M[0xD2] = r.a;
    let s = P.sbcD(M[0xC9], r.a, 1); M[0xC9] = s.v;
    s = P.sbcD(M[0xCA], 0, s.c); M[0xCA] = s.v;
    s = P.sbcD(M[0xCB], 0, s.c); M[0xCB] = s.v;
    if (s.v === 0x99) { M[0xC9] = 0; M[0xCA] = 0; M[0xCB] = 0; }
    const a = M[0xC9] | M[0xCA] | M[0xCB];
    return { a, c: a ? 0 : 1 };
  };

  // karma_print ($3B87): the karma as six digits at offset A in page X of the panel's screen ($2400),
  // the digits split into $CC-$D1 first; leading zeros blank, the last digit always shown. The
  // font's digits are characters 1 to 10.
  P.karma_print = function (r) {
    M[0xD2] = r.a;
    M[0xD3] = (r.x + 0x24) & 255;
    let y = 0;
    for (let x = 2; x >= 0; x--) {
      const v = M[0xC9 + x];
      M[0xCC + y++] = v >> 4;
      M[0xCC + y++] = v & 15;
    }
    M[karma_print_seen] = 0;
    let a = 0;
    for (y = 0; y < 6; y++) {
      a = M[0xCC + y] | M[karma_print_seen];
      if (a || y === 5) {
        M[karma_print_seen] = a;
        a = (M[0xCC + y] + 1) & 255;
      }
      P.wr(P.ind(0xD2, y), a);
    }
    return { a, x: 0xFF, y: 6, c: 1 };
  };

  // title_menu ($3BCB): the logo (logo_print) and the menu (menu_print); then steps of three frames
  // (frames3_wait), 200 from the last key, after which the demo starts ($DC = $FF). Fire in either
  // port, F7 or F5 starts a game; F1 changes practice and game ($DE), F3 the joystick and the
  // keyboard ($C2), and any other key draws the menu again.
  P.title_menu = function* () {
    direct = false;
    M[0xDD] = 0xC8; M[0xDC] = 0;
    P.logo_print();
    for (;;) {
      P.menu_print();
      yield* P.keys_released_wait();
      let k;
      for (;;) {
        yield* P.frames3_wait();
        M[0xDD] = (M[0xDD] - 1) & 255;
        if (!M[0xDD]) { M[0xDD] = 0xFF; M[0xDC] = 0xFF; return { a: 0xFF }; }
        const c = P.controls_read({});
        if (c.a & 0x80) return c;
        k = P.keyscan();
        if (!(k.a & 0x80)) break;
      }
      if (k.a === 4) M[0xDE] ^= 1;
      else if (k.a === 5) M[0xC2] ^= 1;
      else if (k.a === 6 || k.a === 3) return k;
    }
  };

  // keys_released_wait ($3C18): until no key is held (keyscan $FF), the title's 200 steps ($DD)
  // started again while one is.
  P.keys_released_wait = function* () {
    for (;;) {
      const k = P.keyscan();
      if (k.a & 0x80) return k;
      M[0xDD] = 0xC8;
      yield* turn();
    }
  };

  // frames3_wait ($3C24): $C0 = 3, and a wait until the title's interrupt has counted it down.
  P.frames3_wait = function* () {
    P.store(0xC0, 3);
    while (rd(0xC0)) yield* turn();
    return { a: 0, z: 1 };
  };

  // menu_print ($3C2D): PRACTICE or GAME ($DE) and JOYSTICK or KEYBOARD ($C2) copied into the menu's
  // text (menu_word_copy), and the menu printed (text_print of menu_text).
  P.menu_print = function () {
    P.menu_word_copy({ x: M[menu_word_offsets + 2 + M[0xDE]], y: 0x07 });
    P.menu_word_copy({ x: M[menu_word_offsets + M[0xC2]], y: 0x14 });
    return P.text_print({ x: 0x9B, y: 0x16 });
  };

  // menu_word_copy ($3C49): the word at menu_words + X copied to menu_text + Y, up to its 0.
  P.menu_word_copy = function (r) {
    let x = r.x & 255, y = r.y & 255, a;
    while ((a = M[menu_words + x])) {
      P.count('menu_letter');
      M[menu_text + y] = a;
      x = (x + 1) & 255; y = (y + 1) & 255;
    }
    return { a: 0, x, y, z: 1 };
  };

  // logo_print ($3C57): the title's logo (the text at $1640) printed with the text offset $C8 at 0,
  // so its bytes are the font's characters; then $C8 = $2F again.
  P.logo_print = function () {
    M[0xC8] = 0;
    const r = P.text_print({ x: 0x40, y: 0x16 });
    M[0xC8] = 0x2F;
    return { a: 0x2F, x: r.x, y: r.y };
  };

  // game_setup ($3C67): the screens cleared (screens_clear) and the first area: the demo clears the
  // karma, rewinds its recorded controls ($E0, $E2) and starts in area 1; practice clears the karma
  // and starts in area 0; a game takes its area and karma from the last game's (karma_rebirth).
  // Usagi's health 9 and his ryo 3.
  P.game_setup = function () {
    let r = P.screens_clear();
    let a;
    if (M[0xDC]) { P.karma_clear(); M[0xE0] = 0; M[0xE2] = 0; a = 1; }
    else if (M[0xDE]) { P.karma_clear(); a = 0; }
    else { r = P.karma_rebirth({ x: r.x }); a = r.a; }
    M[0xAC] = a;
    M[health] = 9;
    M[0xF1] = 3;
    return { a: 3, x: r.x, y: r.y };
  };

  // area_setup ($3C97): area A built with the screen blank: the camera at 0, the message window
  // empty (message_reset), Usagi alone again (figures_reset) with his health kept, the area's record
  // read (area_start), the screens filled (scroll_reset), the panel printed (panel_start), play's
  // interrupts installed (play_irq_install), the frame count cleared and the interrupts let in.
  P.area_setup = function (r) {
    P.sei();
    const area = r.a, kept = M[health];
    io.vicWrite(0x11, 0x0B);
    M[0xA4] = 0; M[0xA5] = 0;
    let q = P.message_reset();
    q = P.figures_reset({ a: q.a, x: r.x, y: r.y });
    M[health] = kept;
    q = P.area_start({ a: area, x: q.x, y: q.y });
    q = P.scroll_reset(q);
    q = P.panel_start(q);
    // PLP: the interrupt flag the caller had, clear (its screen_init let them in)
    P.cli();
    q = P.play_irq_install(q);
    P.store(0x16, 0);
    P.cli();
    return { a: 0, x: q.x, y: q.y };
  };

  // karma_rebirth ($3CC7): the karma left from the last game chooses a band, the first whose
  // threshold it reaches (rebirth_karma_high/low: 190, 130, 100, 50, else the fifth); the new game's
  // karma is the band's (rebirth_start_karma) and A its area (rebirth_start_area).
  P.karma_rebirth = function (r = {}) {
    let y = 0;
    if (!M[0xCB]) {
      for (; y < 4; y++) {
        const hi = M[rebirth_karma_high + y];
        if (M[0xCA] > hi) break;
        if (M[0xCA] === hi && M[0xC9] >= M[rebirth_karma_low + y]) break;
      }
    }
    M[0xCB] = 0; M[0xCA] = 0;
    M[0xC9] = M[rebirth_start_karma + y];
    const a = M[rebirth_start_area + y];
    return { a, x: r.x, y };
  };

  // hiscore_enter ($3D43): at the end of a game, the karma ($C9-$CB, kept in $02-$04) compared with
  // the table from its last record up; each record it beats is moved down one (twelve bytes, from
  // one byte before the record: the byte that starts it follows a step later) and the row's colour
  // address ($3DAF, hiscore_row_colour's operand, from $DA5B) moved up a row. Where it stops, the
  // karma goes in with an empty name, the row white, and, fire let go, the name is taken
  // (name_enter). Then the table stays up for 200 frames ($C0), until fire or an F key; another
  // key cuts the wait to 2 frames.
  P.hiscore_enter = function* () {
    direct = false;
    M[0x02] = M[0xC9]; M[0x03] = M[0xCA]; M[0x04] = M[0xCB];
    M[row_hi] = 0xDA; M[row_lo] = 0x5B;
    P.hiscore_draw();
    let x = 0x3C, enter = true;
    while (x) {
      const t = hiscore_table - 12 + x;
      const beats = M[0x04] !== M[t] ? M[0x04] > M[t] : M[0x03] !== M[t + 1] ? M[0x03] > M[t + 1] : M[t + 2] < M[0x02];
      if (!beats) { enter = x !== 0x3C; break; }
      P.count('hiscore_move');
      for (let y = 11; y >= 0; y--) { M[hiscore_table + x] = M[hiscore_table - 12 + x]; x--; }
      const lo = M[row_lo] - 0x28;
      M[row_lo] = lo & 255;
      if (lo < 0) M[row_hi] = (M[row_hi] - 1) & 255;
    }
    let y;
    if (enter) {
      M[hiscore_table + x] = M[0x04]; M[hiscore_table + 1 + x] = M[0x03]; M[hiscore_table + 2 + x] = M[0x02];
      const row = M[row_lo] | M[row_hi] << 8;
      for (let i = 0x14; i >= 0; i--) P.wr((row + i) & 0xFFFF, 1);
      for (let i = 0; i < 9; i++) M[hiscore_table + 3 + x + i] = 0;
      let q = P.hiscore_draw();
      while ((q = P.controls_read({ y: q.y })).a & 0x80) yield* turn();
      q = yield* P.name_enter({ x });
      y = q.y;
    }
    P.store(0xC0, 0xC8);
    for (;;) {
      let q = P.controls_read({ y });
      if (q.a & 0x80) return q;
      q = P.keyscan();
      y = q.y;
      if (!(q.a & 0x80)) {
        const f = P.f_key_test(q);
        if (f.z) return { a: q.a, x: q.x, y: q.y };
        if (rd(0xC0) < 2) P.store(0xC0, 2);
      }
      const a = rd(0xC0);
      if (!a) return { a, x: q.x, y: q.y };
      yield* turn();
    }
  };

  // hiscore_draw ($3E0B): the table printed: the heading (hiscore_title_text), then for each of the
  // five records its place, its name and its karma, the numbers by karma_print (with $C9-$CB
  // borrowed for them).
  P.hiscore_draw = function () {
    P.text_print({ x: 0xF0, y: 0x3D });
    M[0xD9] = 0x01; M[0xD8] = 0x93;
    M[0xDB] = 1; M[0xDA] = 0;
    for (;;) {
      M[0xCB] = 0; M[0xCA] = 0;
      M[0xC9] = M[0xDB] === 0x0A ? 0x10 : M[0xDB];
      P.karma_print({ a: M[0xD8], x: M[0xD9] });
      let x = M[0xDA];
      for (let y = 9; y < 0x12; y++, x = (x + 1) & 255) P.wr(P.ind(0xD2, y), M[hiscore_table + 3 + x]);
      let s = M[0xD8] + 0x15;
      M[0xD8] = s & 255;
      if (s > 255) M[0xD9] = (M[0xD9] + 1) & 255;
      x = M[0xDA];
      M[0xCB] = M[hiscore_table + x]; M[0xCA] = M[hiscore_table + 1 + x]; M[0xC9] = M[hiscore_table + 2 + x];
      P.karma_print({ a: M[0xD8], x: M[0xD9] });
      x = M[0xDA] = (M[0xDA] + 0x0C) & 255;
      s = M[0xD8] + 0x13;
      M[0xD8] = s & 255;
      if (s > 255) M[0xD9] = (M[0xD9] + 1) & 255;
      M[0xDB] = (M[0xDB] + 1) & 255;
      if (M[0xDB] >= 6) return { a: M[0xDB], x, y: 6, c: 1 };
    }
  };

  // name_enter ($3E89): a name of up to nine letters for the record whose name starts at X, the
  // table drawn again after each key with a blinking cursor (cursor_blink). Each key waits for the
  // keys to be let go first. Letters, digits and the space come through name_keys; INST/DEL takes
  // the last letter off; RETURN, fire, an F key, or 8,000 turns of the wait with no key (counted in
  // $0B-$0C from $E0E0, a turn a checkpoint, so that the lockstep counts the game's turns) ends it.
  // An empty name becomes "?" (character $10); the row coloured back.
  P.name_enter = function* (r) {
    let x = r.x & 255, k;
    M[name_length] = 0;
    M[0x0B] = 0xE0; M[0x0C] = 0xE0;
    let draw = true;
    end: for (;;) {
      if (draw) { M[0x43] = x; P.hiscore_draw(); }
      // the keys let go
      for (;;) {
        P.cursor_blink();
        if (P.keyscan().a === 0xFF) break;
        yield* turn();
      }
      // a key, fire, or the time up: each turn a checkpoint ($3EA3), since the turns are counted
      for (;;) {
        direct = true;
        yield* P.cp(0x3EA3);
        M[0x0B] = (M[0x0B] + 1) & 255;
        if (!M[0x0B]) {
          M[0x0C] = (M[0x0C] + 1) & 255;
          if (!M[0x0C]) { M[0xC7] = 1; break end; }
        }
        if (P.controls_read({}).a & 0x80) break end;
        P.cursor_blink();
        k = P.keyscan();
        if (k.a !== 0xFF) break;
      }
      M[0x0C] = 0xE0; M[0x0B] = 0xE0;
      const key = M[0xC7];
      if (key === 0) {                            // INST/DEL
        x = M[0x43];
        const n = M[name_length];
        if (!n) { draw = false; continue; }
        M[name_length] = n - 1;
        if (n < 9) M[hiscore_table + 3 + x] = 0;
        x = (x - 1) & 255;
        M[hiscore_table + 3 + x] = 0;
        draw = true;
        continue;
      }
      if (key === 1 || P.f_key_test({ a: key }).z) break;
      x = M[0x43];
      const ch = M[name_keys + key];
      if (ch & 0x80) { draw = false; continue; }
      draw = true;
      if (M[name_length] >= 9) continue;
      M[hiscore_table + 3 + x] = ch;
      x = (x + 1) & 255;
      M[name_length]++;
    }
    x = M[0x43];
    const n = M[name_length];
    if (!n) M[hiscore_table + 3 + x] = 0x10;
    else if (n < 9) M[hiscore_table + 3 + x] = 0;
    const q = P.hiscore_draw();
    M[0xD2] = M[row_lo]; M[0xD3] = M[row_hi];
    for (let y = 0x14; y >= 0; y--) P.wr(P.ind(0xD2, y), 0x0B);
    return { a: 0x0B, x: q.x, y: 0xFF };
  };

  // cursor_blink ($3F31): every 15 frames of the title's interrupt ($BF), the cursor (cursor_char)
  // changed between the underline and a blank, put after the name while there is room, and the
  // table drawn again.
  P.cursor_blink = function () {
    const b = rd(0xBF);
    if (b) return { a: b };
    P.store(0xBF, 0x0F);
    const a = M[cursor_char] ^ 0x11;
    M[cursor_char] = a;
    if (M[name_length] < 9) M[hiscore_table + 3 + M[0x43]] = a;
    return P.hiscore_draw();
  };

  // f_key_test ($3F51): Z set for an F key's code in A: F7 (3), F1 (4), F3 (5) or F5 (6).
  P.f_key_test = function (r) {
    const a = r.a & 255;
    if (a >= 3 && a <= 6) return { a, z: 1, c: 1 };
    return { a, z: 0, c: a >= 6 ? 1 : 0 };
  };

  // message_colours_restore ($5CF7): the colours kept at $2590 put back in colour RAM's message
  // rows ($BE bytes, 256 when it is 0), again if a column step ($BD) came meanwhile; $E9 = 0.
  P.message_colours_restore = function () {
    let n, bd;
    do {
      n = M[0xBE] || 256;
      bd = B(0xBD);
      P.count('colour_byte', n);
      for (let y = 0; y < n; y++) P.wr(0xD850 + y, B(COPY + y));
    } while (B(0xBD) !== bd);
    M[0xE9] = 0;
    return { a: 0, x: 0, y: n & 255, z: 1 };
  };

  // row_clear ($5D12): the 40 characters at ($0B) cleared.
  P.row_clear = function () {
    for (let y = 0; y < 0x28; y++) P.wr(P.ind(0x0B, y), 0);
    return { a: 0, y: 0x28, z: 1, c: 1 };
  };

  // message_colours_save ($5D1E): a row of colour RAM (from $D850 + $BE) copied to $2590 + $BE
  // before a message covers it, again if a column step ($BD) came meanwhile; $BE moved on a row and
  // the rows kept ($E9) one more.
  // The interrupt's colour scroll (colours_scroll) moves colour RAM while the row is copied, so
  // each byte is a checkpoint ($5D25): the scroll lands between the bytes it fell between.
  P.message_colours_save = function* () {
    let x, bd;
    do {
      bd = B(0xBD);
      x = M[0xBE];
      for (let y = 0; y < 0x28; y++) { yield* P.cp(0x5D25); M[COPY + x] = P.rd(0xD850 + x); x = (x + 1) & 255; }
    } while (B(0xBD) !== bd);
    M[0xBE] = x;
    M[0xE9] = (M[0xE9] + 1) & 255;
    return { a: bd, x, y: 0x28 };
  };

  // row_next ($5D3B): the row pointers ($0B screen, $0D colour) moved down a row.
  P.row_next = function () {
    const s = M[0x0B] + 0x28;
    M[0x0B] = s & 255; M[0x0D] = s & 255;
    if (s > 255) { M[0x0C] = (M[0x0C] + 1) & 255; M[0x0E] = (M[0x0E] + 1) & 255; }
    return { a: s & 255, c: s > 255 ? 1 : 0 };
  };

  // message_rows_start ($5D4B): the row pointers at the message window's first row ($2428, colour
  // $D828) and the colour copy's place ($BE) at 0.
  P.message_rows_start = function () {
    M[0xBE] = 0;
    M[0x0B] = 0x28; M[0x0D] = 0x28;
    M[0x0C] = 0x24; M[0x0E] = 0xD8;
    return { a: 0xD8 };
  };

  // panel_start ($5FB2): the panel's two texts (panel_text_top, panel_text_bars), the ryo
  // (ryo_print) and the karma (karma_print at $241E).
  P.panel_start = function () {
    P.text_print({ x: 0x25, y: 0x60 });
    P.text_print({ x: 0x32, y: 0x60 });
    P.ryo_print();
    return P.karma_print({ a: 0x1E, x: 0 });
  };

  // ryo_print ($5FCD): Usagi's ryo ($F1) at $2408-$2409: one digit, or from 10 a 1 and the units.
  P.ryo_print = function () {
    let a = M[0xF1], y = 0;
    if (a >= 0x0A) { a = (a - 0x0A) & 255; y = 2; }
    M[0x2408] = y;
    a = (a + 1) & 255;
    M[0x2409] = a;
    return { a, y };
  };

  // health_bar ($5FE4): figure X's health bar as ten colours: Usagi's (bit 7 of $62,X) his health
  // ($2714) in white from $DBC9, the rest blue; any other's, ten less its health in blue from
  // $DBD6, the rest white.
  P.health_bar = function (r) {
    const x = r.x & 255, h = M[health + x];
    let a = 0;
    if (M[(0x62 + x) & 255] & 0x80) {
      for (let y = 0; y < 10; y++) { a = y >= h ? 6 : 1; P.wr(0xDBC9 + y, a); }
    } else {
      let d = (0x0A - h) & 255;
      if (d & 0x80) d = 0;
      M[0xF0] = d;
      for (let y = 0; y < 10; y++) { a = y < d ? 6 : 1; P.wr(0xDBD6 + y, a); }
    }
    return { a, x, y: 10 };
  };

  // message_show ($605A): message A in the message window, the rows under the panel's top from
  // $2428: unless bit 7 of A is set, nothing while a message is up ($EA). The words (word_next) laid
  // out from column 9, a word that would reach column 39 starting a new row; each row's colours
  // kept first (message_colours_save) and the row cleared; letters white, punctuation (below "A")
  // a column back. A row after the last when there is room; then the panel's end ($E8) and the
  // time it stays ($EA) from the rows kept ($E9).
  P.message_show = function* (r) {
    M[0x02] = r.a;
    if (!(r.a & 0x80) && M[0xEA]) return { a: M[0xEA] };
    P.message_find({ a: r.a & 0x7F });
    P.message_clear();
    P.message_rows_start();
    let len = P.word_next().a;
    if (len) {
      M[0xE7] = len;
      let row = true;
      for (;;) {
        if (row) {
          P.row_next();
          yield* P.message_colours_save();
          P.row_clear();
          M[0x03] = 9;
        }
        M[0x04] = 0;
        do {
          P.count('message_letter');
          let a = M[P.ind(0xE5, M[0x04])];
          if (a < 0x41) M[0x03] = (M[0x03] - 1) & 255;
          a = (a - 0x2F) & 255;
          P.wr(P.ind(0x0B, M[0x03]), a);
          P.wr(P.ind(0x0D, M[0x03]), 1);
          M[0x04] = (M[0x04] + 1) & 255;
          M[0x03] = (M[0x03] + 1) & 255;
          M[0xE7] = (M[0xE7] - 1) & 255;
        } while (M[0xE7]);
        M[0x03] = (M[0x03] + 1) & 255;
        len = P.word_next().a;
        if (!len) break;
        M[0xE7] = len;
        row = ((len + M[0x03]) & 255) >= 0x27;
      }
    }
    if (M[0xE9] < 5) {
      P.row_next();
      yield* P.message_colours_save();
      P.row_clear();
    }
    const y = M[0xE9];
    M[0xE8] = M[message_lines + y];
    M[0xEA] = M[message_times + y];
    M[message_up] = 1;
    return { a: 1, y };
  };

  // message_tick ($60E2): the message's time ($EA) counted down a pass; at zero, the message taken
  // away (message_clear).
  P.message_tick = function () {
    const a = M[0xEA];
    if (!a) return P.message_clear();
    M[0xEA] = a - 1;
    return { a };
  };

  // message_clear ($60E9): when a message is up (the panel's end $E8 below its first line), its
  // rows' colours put back (message_colours_restore, while message_up) and the panel's end back at
  // its first line.
  P.message_clear = function () {
    const a = M[message_lines];
    if (a === M[0xE8]) return { a, z: 1 };
    M[0xE8] = a;
    if (M[message_up]) {
      M[message_up] = 0;
      P.message_colours_restore();
    }
    M[0xE8] = M[message_lines];
    return { a: M[0xE8] };
  };

  // message_reset ($6105): the message window empty at an area's start.
  P.message_reset = function () {
    const a = M[message_lines];
    M[0xE8] = a;
    return { a };
  };

  // message_find ($6118): $E3-$E4 at message A's list of word numbers (message_low, message_high).
  P.message_find = function (r) {
    const y = r.a & 255;
    M[0xE3] = M[message_low + y];
    const a = M[0xE4] = M[message_high + y];
    return { a, y };
  };

  // word_next ($6124): the message's next word: word number N (0 ends the message, A = 0) is found
  // by skipping N words of the word list ($6172), each with its alternatives (bit 7 of a word's
  // length: another way of saying it follows); then each alternative but the last is taken on an
  // even chance (random_next) or passed over. A is its length, $E5-$E6 at its letters.
  P.word_next = function () {
    M[0xE5] = 0x72; M[0xE6] = 0x61;
    let a = M[P.ind(0xE3)];
    if (!a) return { a: 0, y: 0, z: 1 };
    let x = a;
    do {
      do { P.count('word_turn'); a = M[P.ind(0xE5)]; P.word_skip({ a }); } while (a & 0x80);
      x = (x - 1) & 255;
    } while (x);
    while ((M[P.ind(0xE5)] & 0x80) && (P.random_next().a & 1)) { P.count('word_turn'); P.word_skip({ a: M[P.ind(0xE5)] }); }
    a = M[P.ind(0xE5)] & 0x7F;
    M[0xE5] = (M[0xE5] + 1) & 255;
    if (!M[0xE5]) M[0xE6] = (M[0xE6] + 1) & 255;
    M[0xE3] = (M[0xE3] + 1) & 255;
    if (!M[0xE3]) M[0xE4] = (M[0xE4] + 1) & 255;
    return { a, x: 0, y: 0 };
  };

  // word_skip ($6163): $E5-$E6 moved past a word: its length (A AND $7F) and the length's byte.
  P.word_skip = function (r) {
    const s = ((r.a & 0x7F) + 1) + M[0xE5];
    M[0xE5] = s & 255;
    if (s > 255) M[0xE6] = (M[0xE6] + 1) & 255;
    return { a: s & 255, c: s > 255 ? 1 : 0 };
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
