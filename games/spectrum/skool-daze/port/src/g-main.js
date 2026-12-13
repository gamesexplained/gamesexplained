// Skool Daze's port, the group "main": the ROM's interrupt, the keys, the main loop, the start of a
// game and of the demonstration, and the screens before a game (the names question, the control
// choice, the cast), the routines that wait for a key.
//
// The ROM's interrupt (IM 1, $0038) is part of the game as it plays: it counts FRAMES, which the
// main loop waits on, and reads the keyboard into LAST_K and bit 5 of FLAGS, which the game takes
// its keys from. interrupt is its port: KEY-SCAN ($028E), KEYBOARD ($02BF), K-TEST ($031E) and
// K-DECODE ($0333) as the 48K ROM has them, with the system variables at their addresses and the
// ROM's key tables read from M (in the tests M holds the ROM; on the page, the excerpt the game's
// keys need, rom-excerpt.json). K-DECODE is ported for the mode the game leaves the ROM in (MODE 0,
// K or L by FLAGS), the only one it can be in.
(function (root) {
'use strict';
const G = root.SDGroups = root.SDGroups || {};
G.main = function (P) {
  const M = P.M;
  const HL = r => (r.hl !== undefined ? r.hl : ((r.h << 8) | r.l)) & 0xFFFF;
  const DE = r => (r.de !== undefined ? r.de : ((r.d << 8) | r.e)) & 0xFFFF;
  const FRAMES = 0x5C78, LAST_K = 0x5C08, FLAGS = 0x5C3B, JOY = 0x681F, HI = 0x7FC2;

  // ---- the ROM's interrupt -------------------------------------------------------------------
  // KEY-SCAN ($028E): the key held as D (a shift, or $FF) and E (the key, or $FF); NZ when more
  // keys are held than it can tell apart.
  function keyScan() {
    let l = 0x2F, d = 0xFF, e = 0xFF, b = 0xFE;
    for (;;) {
      let h = ~P.io.in(b << 8 | 0xFE) & 0x1F;
      if (h) {
        let a = l;
        for (;;) {
          d = (d + 1) & 255;
          if (d) return { zf: false, d, e };
          let c;
          do { a = (a - 8) & 255; c = h & 1; h >>= 1; } while (!c);
          d = e; e = a;
          if (!h) break;
        }
      }
      l--;
      const c = b >> 7;
      b = ((b << 1) | c) & 255;
      if (!c) break;
    }
    const a = (d + 1) & 255;
    if (!a || a === 0x28 || a === 0x19) return { zf: true, d, e };
    return { zf: e === 0x18, d: e, e: d };
  }
  // K-TEST ($031E): the key's main code from the table at $0205, with B the shift; NC for none.
  function keyTest(d, e) {
    if (e >= 0x27) return { cf: false, b: d };
    if (e === 0x18 && (d & 0x80)) return { cf: false, b: d };
    return { cf: true, b: d, a: M[0x0205 + e] };
  }
  // K-DECODE ($0333) in MODE 0: the code a key gives, E its main code, B the shift, D FLAGS.
  function keyDecode(e, b, mode, d) {
    if (mode !== 0) throw new Error('K-DECODE: MODE ' + mode + ', which the game never sets');
    let a = e;
    if (a < 0x3A) {
      if (a < 0x30) return a;
      b = (b + 1) & 255;
      if (!b) return a;
      if (b & 0x20) return M[0x0230 + e];
      a = (a - 0x10) & 255;
      if (a === 0x22) return 0x40;
      if (a === 0x20) return 0x5F;
      return a;
    }
    if (!(b & 1)) return M[0x0229 + e];
    if (!(d & 8)) return (a + 0xA5) & 255;
    if (M[0x5C6A] & 8) return a;
    return ((b + 1) & 255) ? a : (a + 0x20) & 255;
  }
  // KEYBOARD ($02BF): the two key states at $5C00 and $5C04, each a key, a count of 5 scans it
  // stays known for once let go, the repeat count and its code; a new key, or one held past
  // REPDEL ($5C09) and then every REPPER ($5C0A) frames, goes into LAST_K with bit 5 of FLAGS set.
  function keyboard() {
    const s = keyScan();
    if (!s.zf) return;
    for (const k of [0x5C00, 0x5C04]) {
      if (M[k] & 0x80) continue;
      M[k + 1] = (M[k + 1] - 1) & 255;
      if (!M[k + 1]) M[k] = 0xFF;
    }
    const t = keyTest(s.d, s.e);
    if (!t.cf) return;
    const a = t.a;
    let k;
    if (M[0x5C00] === a) k = 0x5C00;
    else if (M[0x5C04] === a) k = 0x5C04;
    if (k !== undefined) {
      M[k + 1] = 5;
      M[k + 2] = (M[k + 2] - 1) & 255;
      if (M[k + 2]) return;
      M[k + 2] = M[0x5C0A];
      M[LAST_K] = M[k + 3];
      M[FLAGS] |= 0x20;
      return;
    }
    if (M[0x5C04] & 0x80) k = 0x5C04;
    else if (M[0x5C00] & 0x80) k = 0x5C00;
    else return;
    M[k] = a; M[k + 1] = 5; M[k + 2] = M[0x5C09];
    const code = keyDecode(a, t.b, M[0x5C41], M[FLAGS]);
    M[k + 3] = code;
    M[LAST_K] = code;
    M[FLAGS] |= 0x20;
  }
  // interrupt ($0038): FRAMES on by one (its third byte when the first two wrap), then the keys.
  P.def(0x0038, 'interrupt', () => {
    const f = ((M[FRAMES] | M[FRAMES + 1] << 8) + 1) & 0xFFFF;
    M[FRAMES] = f & 255; M[FRAMES + 1] = f >> 8;
    if (!f) M[FRAMES + 2] = (M[FRAMES + 2] + 1) & 255;
    keyboard();
    return {};
  });

  // ---- the keys -------------------------------------------------------------------------------
  // read_joystick ($67D8): with a joystick chosen ($681F not 0), the Kempston stick at port $1F:
  // fire "f", up "Q", right "P", left "O", down "A", returned from read_key itself (up), NZ.
  // Otherwise HL = FLAGS for read_keyboard.
  P.def(0x67D8, 'read_joystick', r => {
    const j = M[JOY];
    if (!j) return { h: 0x5C, l: 0x3B, a: 0, zf: true };
    const v = P.io.in(j << 8 | 0x1F) & 0x1F;
    if (!v) return { h: 0x5C, l: 0x3B, a: 0, zf: true };
    let a = 0x41;
    if (v & 0x10) a = 0x66;
    else if (v & 8) a = 0x51;
    else if (v & 1) a = 0x50;
    else if (v & 2) a = 0x4F;
    return { up: true, h: 0x5C, l: v, a, zf: false };
  });
  // read_keyboard ($673D): HL = FLAGS: a new key (bit 5, cleared) from LAST_K in A, NZ, when it
  // is ENTER or $20-$7F; otherwise Z (A = 0 for another key, as it came when none).
  P.def(0x673D, 'read_keyboard', r => {
    const hl = HL(r);
    const at = a => (a === FLAGS ? P.irqByte(a) : M[a]);
    const was = at(hl);                       // BIT 5,(HL)
    const v = at(hl);                         // RES 5,(HL) reads it again
    if (hl === FLAGS) P.store(hl, v & 0xDF); else M[hl] = v & 0xDF;
    if (!(was & 0x20)) return { a: r.a & 255, zf: true, h: hl >> 8, l: hl & 255 };
    const a = P.irqByte(LAST_K);
    if (a === 0x0D || (a >= 0x20 && a < 0x80)) return { a, zf: false, cf: true, h: hl >> 8, l: hl & 255 };
    return { a: 0, zf: true, cf: false, h: hl >> 8, l: hl & 255 };
  });
  // $6751, the RET of read_keyboard: the routine in the key table at $6800 of the keys that do
  // nothing.
  P.def(0x6751, 'read_keyboard_6751', () => ({}));
  // read_key ($673A): the stick, then the keyboard.
  P.def(0x673A, 'read_key', r => {
    const j = P.read_joystick(r);
    if (j.up) { delete j.up; return j; }
    return P.read_keyboard(Object.assign({}, r, j));
  });
  // A wait for a key: the CALL at `at` to the routine `name` until it gives NZ. Each turn is a
  // checkpoint of its own (MENUS), so that the game and the port read the keys turn by turn.
  function* waitKey(name, r, at) {
    for (;;) {
      yield { cp: at };
      const k = P[name](r);
      if (!k.zf) return k;
    }
  }
  const resFlags = () => P.store(FLAGS, P.irqByte(FLAGS) & 0xDF);

  // ---- the main loop --------------------------------------------------------------------------
  // the main loop's look at FRAMES in its wait, a function of its own so that a test can tell
  // these reads from the rest (../../test_play.js)
  P.frameCount = () => P.irqByte(FRAMES);
  // main_loop ($6767): the lesson clock $7FF7, the characters, Eric's state; Eric's move timer
  // $7FE8 at 0 finishes his move or reads his key and runs its routine from the table at $6800;
  // the marked cells redrawn; then a wait for FRAMES to change.
  P.def(0x6767, 'main_loop', function* () {
    for (;;) {
      yield { cp: 0x6767 };
      const clock = (P.w(0x7FF7) - 1) & 0xFFFF;
      P.setw(0x7FF7, clock);
      yield { cp: 0x6770 };
      if (!clock) P.next_lesson({ h: 0, l: 0, a: 0, zf: true });
      yield { cp: 0x6773 };
      P.move_characters({});
      yield { cp: 0x6776 };
      const s = P.eric_status({});
      let redraw = true;
      if (!s.cf) {
        M[0x7FE8] = (M[0x7FE8] - 1) & 255;
        if (!M[0x7FE8]) {
          if (M[0x7FE9]) {
            yield { cp: 0x6786 };
            P.eric_finish_move({ h: 0x7F, l: 0xE9, a: M[0x7FE9] });
            redraw = false;
          } else {
            M[0x7FE8] = 9;
            yield { cp: 0x678E };
            const k = P.read_eric_key({ h: 0x7F, l: 0xE8 });
            if (!k.zf) {
              if (M[0x7FFB] & 0x20) {
                yield { cp: 0x679A };
                P.eric_writing(Object.assign({}, k, { h: 0x7F, l: 0xFB }));
              } else if (k.a >= 0x20) {
                // the key's entry in the table at $6800: its byte for $7FFC, then the routine
                const t = 0x6800 | M[0x6800 | k.a];
                M[0x7FFC] = M[t];
                const go = M[(t + 1) & 0xFFFF] | M[0x6800 | ((t + 2) & 255)] << 8;
                const c = ((k.c === undefined ? 0 : k.c) - 1) & 255;
                P.jump(go, { a: k.a, b: M[0xAC60], c, d: M[0xAC61], e: M[0xAC62], h: 0xAC, l: 0x62 });
              }
            }
          }
        }
      }
      if (redraw) {
        yield { cp: 0x67BC };
        P.redraw_marked({});
      }
      // LD A,(FRAMES) / CP (HL) / JR Z, 32 T-states a turn
      let f;
      while ((f = P.frameCount()) === M[0x7FFA]) yield { tstates: 32 };
      M[0x7FFA] = f;
    }
  });
  // draw_first_view ($F918): the view scrolled in from the left, 4 x 8 columns, then the main loop
  P.def(0xF918, 'draw_first_view', function* () {
    for (let c = 4; c; c--) P.scroll_left_8({ c });
    yield* P.main_loop();
  });

  // ---- a game ---------------------------------------------------------------------------------
  // start ($6900): the opening tune, then the demonstration with the high score 0 (HL after it).
  P.def(0x6900, 'start', function* () {
    const o = P.play_opening_tune({});
    yield* P.start_demo({ h: o.h, l: o.l });
  });
  // game_over ($6908): the bubble closed, and the demonstration with the higher of the high score
  // (HL, as end_speech gives it) and the score $7FC4.
  P.def(0x6908, 'game_over', function* (r) {
    let hl = HL(P.end_speech(r));
    const score = P.w(0x7FC4);
    if (hl < score) hl = score;
    yield* P.start_demo({ h: hl >> 8, l: hl & 255 });
  });
  P.def(0x6916, 'start_demo', function* (r) { yield* P.new_game({ a: 0xFF, h: r.h, l: r.l }); });
  // start_play ($691A): the names screen, then a game with the high score kept.
  P.def(0x691A, 'start_play', function* () {
    yield* P.names_screen({});
    yield* P.new_game({ a: 0, h: M[HI + 1], l: M[HI] });
  });
  // new_game ($6921): A = $FF for the demonstration, 0 for a game; HL the high score.
  P.def(0x6921, 'new_game', function* (r) {
    const hi = HL(r);
    let e = r.a & 255;
    const d = ((M[0x7FF9] & 0x30) + 0x0F) & 255;
    P.unflash_shields({});
    M[0x7FFD] = 0x97;
    for (let a = 0x7FFC; a >= 0x7F00; a--) M[a] = 0;
    M[0x7FE8] = 0x11;
    M[0x7FF9] = d;
    M[0x7FF7] = (M[0x7FF7] + 1) & 255;
    e = (e + 1) & 255;
    if (e) P.next_phase({ a: e, d, e, h: 0x7F, l: 0xF7, zf: false });
    P.setw(HI, hi);
    let i = 0;
    for (let h = 0x98; ; h = (h + 1) & 255, i++) {
      const base = h << 8;
      M[base | 0x60] = M[0xDB00 + i];
      M[base | 0x61] = 0xA9;
      M[base | 0x62] = M[0xDC00 + i];
      const a = M[0xDD00 + i];
      for (let l = 0x63; l <= 0x7F; l++) M[base | l] = 0;
      M[base | 0x7A] = a;
      M[base | 0x7C] = 0x9F;
      M[base | 0x7D] = 0x62;
      if (a === 0xFF) break;
    }
    P.draw_panel({});
    yield* P.draw_first_view();
  });

  // ---- the screens before a game --------------------------------------------------------------
  // names_screen ($EDE0): yellow border and paper, the names question; N starts the game, Y goes
  // through the control choice to the cast.
  P.def(0xEDE0, 'names_screen', function* () {
    P.io.out(0xFE, 6, P.T);
    M.fill(0, 0x4000, 0x5800);
    M.fill(0x30, 0x5800, 0x5B00);
    const o = yield* P.names_question({});
    if (o.up) return {};
    return yield* P.cast_screen({ b: 0x20, h: o.h, l: o.l });
  });
  // names_question ($FA49): "Do you want to put in your own names Y/N?" at $4040; Y the control
  // choice; N returns from the names screen itself (up).
  P.def(0xFA49, 'names_question', function* () {
    P.print_centred({ d: 0x40, e: 0x40, h: 0xFA, l: 0x6C });
    for (;;) {
      resFlags();
      const k = yield* waitKey('read_keyboard', { h: 0x5C, l: 0x3B }, 0xFA59);
      const a = k.a | 0x20;
      if (a === 0x79) return yield* P.choose_controls({ d: 0x40, e: 0x40 });
      if (a === 0x6E) return { up: true };
    }
  });
  // choose_controls ($68A0): "CONTROL KEYS - Normal/Kempston/Cursor/Int2?"; the key table's ten
  // bytes at $6830 from $688C (N, C, K) or $6896 (I), and $681F the joystick (K's code, or 0).
  P.def(0x68A0, 'choose_controls', function* (r) {
    P.print_centred({ d: r.d, e: r.e, h: 0x68, l: 0xD4 });
    let from, a;
    for (;;) {
      resFlags();
      const k = yield* waitKey('read_keyboard', { h: 0x5C, l: 0x3B }, 0x68AB);
      if (k.a === 0x6E || k.a === 0x63) { from = 0x688C; a = 0; break; }
      if (k.a === 0x6B) { from = 0x688C; a = 0x6B; break; }
      if (k.a === 0x69) { from = 0x6896; a = 0; break; }
    }
    for (let i = 0; i < 10; i++) M[0x6830 + i] = M[from + i];
    M[JOY] = a;
    return { a, h: 0x50, l: 0x00 };
  });
  // cast_screen ($EEE0): a line of 32 bytes at HL, "CAST OF CHARACTERS", the skool's tiles off
  // (XOR A at $611B), every character's column $96, out of sight; then the parade.
  P.def(0xEEE0, 'cast_screen', function* (r) {
    let hl = HL(r);
    for (let b = r.b || 256; b; b--) { M[hl] = 0xFF; hl = (hl + 1) & 0xFFFF; }
    P.print_centred({ d: 0x40, e: 0x40, h: 0xAD, l: 0x68 });
    M[0x611B] = 0xAF;
    for (let h = 0x98; h < 0x98 + 0x15; h++) M[h << 8 | 0x62] = 0x96;
    return yield* P.cast_parade({});
  });
  // cast_parade ($EFE0): the eight members in turn, each asked about with "PRESS'C'TO CHANGE NAME"
  // and changed while C is pressed, then walked off; the skool's tiles back on.
  P.def(0xEFE0, 'cast_parade', function* () {
    for (let b = 8; b; b--) {
      M[0x7F00] = b;
      const m = P.cast_show_member({ b, h: 0x7F, l: 0x00 });
      const hl = { h: m.h, l: m.l };
      let k = yield* P.wait_key_c({});
      while (k.zf) k = yield* P.change_name(hl);
      P.cast_walk({});
    }
    M[0x611B] = 0x7E;
    return {};
  });
  // wait_key_c ($B6E8): "PRESS'C'TO CHANGE NAME", a key: Z for C.
  P.def(0xB6E8, 'wait_key_c', function* () {
    resFlags();
    P.print_press_c({});
    const k = yield* waitKey('read_key', {}, 0xB6F0);
    return { a: k.a, zf: (k.a | 0x20) === 0x63 };
  });
  // change_name ($B868): the name at HL cleared to a space, then typed ($B8E8).
  P.def(0xB868, 'change_name', function* (r) {
    const hl = HL(r);
    M[hl] = 0x20;
    for (let i = 1; i <= 13; i++) M[(hl & 0xFF00) | ((hl + i) & 255)] = 0;
    P.print_at_50A0({ h: 0xAF, l: 0x68 });
    return yield* P.type_name({ h: 0x5C, l: 0x3B, d: hl >> 8, e: hl & 255 });
  });
  // type_name ($B8E8): the keys typed into the name at DE, shown as they come, ENTER to end (twelve
  // letters at most: the thirteenth overwrites the twelfth); then "PRESS'C'TO CHANGE NAME" again.
  P.def(0xB8E8, 'type_name', function* (r) {
    resFlags();
    const l = r.e & 255, h = r.d & 255;
    let e = r.e & 255;
    for (;;) {
      const k = yield* P.type_name_key({ h, l, d: h, e });
      if (k.zf) break;
      e = k.e;
      if (k.a === 0x0D) e = (e - 1) & 255;
    }
    return yield* P.wait_key_c({});
  });
  // type_name_key ($B7E8): the name at HL shown at $5020, a key read: ENTER returns Z; another is
  // put at DE, and A is the name's length, with the flags of SUB L.
  P.def(0xB7E8, 'type_name_key', function* (r) {
    P.print_centred({ d: 0x50, e: 0x20, h: r.h, l: r.l });
    const k = yield* waitKey('read_key', {}, 0xB7F0);
    if (k.a === 0x0D) return { a: 0x0D, zf: true, e: r.e };
    M[(r.d << 8) | r.e] = k.a;
    const e = (r.e + 1) & 255;
    const a = (e - r.l) & 255;
    return { a, zf: a === 0, e };
  });

  // ---- the main program -----------------------------------------------------------------------
  // The game from its start: the tune and the demonstration, and every jump that sets the stack
  // afresh (a Restart) taken where the game goes.
  // fromMain: a game already in its main loop (a moment of play), at the start of a pass.
  P.program = function* (fromMain) {
    let at = fromMain ? 0x6767 : 0x6900, r = {};
    for (;;) {
      try {
        if (at === 0x6767) yield* P.main_loop();
        else if (at === 0x6900) yield* P.start(r);
        else if (at === 0x6908) yield* P.game_over(r);
        else if (at === 0x6916) yield* P.start_demo(r);
        else if (at === 0x691A) yield* P.start_play(r);
        else if (at === 0x6921) yield* P.new_game(r);
        else throw new Error('the main program cannot go on at $' + at.toString(16));
        throw new Error('the main program returned');
      } catch (e) {
        if (!(e instanceof P.Restart)) throw e;
        at = e.a; r = e.r;
      }
    }
  };
  P.CHECKPOINTS = [0x6767, 0x6770, 0x6773, 0x6776, 0x6786, 0x678E, 0x679A, 0x67BC];
  // the turns of the loops that wait for a key before a game: names_question, choose_controls,
  // wait_key_c, type_name_key
  P.MENUS = [0xFA59, 0x68AB, 0xB6F0, 0xB7F0];
  P.CHECKPOINTS.push(...P.MENUS);
};
})(typeof window !== 'undefined' ? window : globalThis);
